import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { playSound } from '../os/audio';

const COLS = 24;
const ROWS = 24;
const CELL = 20;
const SIZE = COLS * CELL;
const BEST_KEY = 'fenix:snake:best';

type Point = { x: number; y: number };
type Status = 'idle' | 'running' | 'paused' | 'over';

function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function randomFood(snake: Point[]): Point {
  const free: Point[] = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (!snake.some((p) => p.x === x && p.y === y)) free.push({ x, y });
    }
  }
  return free[Math.floor(Math.random() * free.length)] ?? { x: 0, y: 0 };
}

export function SnakeApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snakeRef = useRef<Point[]>([{ x: 8, y: 12 }, { x: 7, y: 12 }, { x: 6, y: 12 }]);
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const foodRef = useRef<Point>({ x: 15, y: 12 });
  const scoreRef = useRef(0);
  const accRef = useRef(0);
  const lastRef = useRef(0);
  const statusRef = useRef<Status>('idle');

  const [status, setStatus] = useState<Status>('idle');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(readBest);

  const setPhase = useCallback((next: Status) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i < COLS; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * CELL + 0.5, 0);
      ctx.lineTo(i * CELL + 0.5, SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL + 0.5);
      ctx.lineTo(SIZE, i * CELL + 0.5);
      ctx.stroke();
    }
    const food = foodRef.current;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.34, 0, Math.PI * 2);
    ctx.fill();
    const snake = snakeRef.current;
    snake.forEach((seg, idx) => {
      const t = idx / Math.max(1, snake.length - 1);
      ctx.fillStyle = idx === 0 ? '#fdba74' : `rgb(${Math.round(255 - t * 30)}, ${Math.round(122 - t * 60)}, ${Math.round(47 + t * 90)})`;
      const pad = idx === 0 ? 1 : 2;
      ctx.beginPath();
      ctx.roundRect(seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, idx === 0 ? 7 : 5);
      ctx.fill();
    });
  }, []);

  const reset = useCallback(() => {
    snakeRef.current = [{ x: 8, y: 12 }, { x: 7, y: 12 }, { x: 6, y: 12 }];
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    foodRef.current = randomFood(snakeRef.current);
    scoreRef.current = 0;
    accRef.current = 0;
    setScore(0);
    draw();
  }, [draw]);

  const start = useCallback(() => {
    reset();
    setPhase('running');
  }, [reset, setPhase]);

  const turn = useCallback((dx: number, dy: number) => {
    const cur = dirRef.current;
    if (dx === -cur.x && dy === -cur.y) return;
    nextDirRef.current = { x: dx, y: dy };
    if (statusRef.current === 'idle' || statusRef.current === 'over') {
      start();
      nextDirRef.current = { x: dx, y: dy };
    } else if (statusRef.current === 'paused') {
      setPhase('running');
    }
  }, [setPhase, start]);

  const pause = useCallback(() => {
    if (statusRef.current === 'running') setPhase('paused');
    else if (statusRef.current === 'paused') setPhase('running');
  }, [setPhase]);

  useEffect(() => {
    if (status !== 'running') {
      draw();
      return;
    }
    let raf = 0;
    lastRef.current = performance.now();
    const loop = (ts: number) => {
      const dt = Math.min(120, ts - lastRef.current);
      lastRef.current = ts;
      accRef.current += dt;
      const interval = Math.max(70, 150 - Math.floor(scoreRef.current / 4) * 8);
      while (accRef.current >= interval && statusRef.current === 'running') {
        accRef.current -= interval;
        dirRef.current = nextDirRef.current;
        const snake = snakeRef.current;
        const dir = dirRef.current;
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS || snake.some((p) => p.x === head.x && p.y === head.y)) {
          const finalScore = scoreRef.current;
          if (finalScore > readBest()) {
            try {
              localStorage.setItem(BEST_KEY, String(finalScore));
            } catch {
              /* ignora */
            }
          }
          setBest(readBest());
          setPhase('over');
          playSound('error');
          break;
        }
        snake.unshift(head);
        if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
          scoreRef.current += 1;
          setScore(scoreRef.current);
          foodRef.current = randomFood(snake);
          playSound('toggle');
        } else {
          snake.pop();
        }
      }
      draw();
      if (statusRef.current === 'running') raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [status, draw, setPhase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) e.preventDefault();
      if (k === 'ArrowUp' || k === 'w' || k === 'W') turn(0, -1);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') turn(0, 1);
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') turn(-1, 0);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') turn(1, 0);
      else if (k === ' ') {
        if (statusRef.current === 'idle' || statusRef.current === 'over') start();
        else pause();
      } else if (k === 'Enter' && statusRef.current === 'over') start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn, start, pause]);

  const title = status === 'idle' ? 'Pronto para jogar' : status === 'paused' ? 'Pausado' : status === 'over' ? 'Fim de jogo' : '';

  return (
    <div className="game-wrap">
      <div className="game-top">
        <span className="chip accent">Placar: {score}</span>
        <span className="chip">Recorde: {best}</span>
        <span className="grow" />
        <button className="btn small ghost" onClick={pause} disabled={status === 'idle' || status === 'over'}>
          <Icon name={status === 'paused' ? 'play' : 'minimize'} size={13} /> {status === 'paused' ? 'Continuar' : 'Pausar'}
        </button>
        <button className="btn small primary" onClick={start}>
          <Icon name="play" size={13} /> {status === 'over' ? 'Jogar de novo' : 'Iniciar'}
        </button>
      </div>
      <div className="game-stage">
        <canvas ref={canvasRef} width={SIZE} height={SIZE} aria-label="Tabuleiro do Fênix Cobra" />
        {title ? (
          <div className="game-overlay">
            <h3>{title}</h3>
            {status === 'over' ? <p className="small-text">Pontuação: {score}</p> : null}
            <button className="btn primary" onClick={start}>
              <Icon name="play" size={13} /> Jogar
            </button>
          </div>
        ) : null}
      </div>
      <div className="game-pad">
        <button className="btn ghost" onPointerDown={() => turn(-1, 0)} aria-label="Esquerda">◀</button>
        <button className="btn ghost" onPointerDown={() => turn(0, -1)} aria-label="Cima">▲</button>
        <button className="btn ghost" onPointerDown={() => turn(0, 1)} aria-label="Baixo">▼</button>
        <button className="btn ghost" onPointerDown={() => turn(1, 0)} aria-label="Direita">▶</button>
      </div>
    </div>
  );
}
