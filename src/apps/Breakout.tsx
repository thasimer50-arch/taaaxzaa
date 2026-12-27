import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { playSound } from '../os/audio';

const W = 480;
const H = 520;
const PADDLE_W = 86;
const PADDLE_H = 12;
const PADDLE_Y = H - 34;
const BALL_R = 6;
const COLS = 7;
const ROWS = 5;
const BRICK_W = 56;
const BRICK_H = 18;
const BRICK_GAP = 8;
const BRICK_TOP = 52;
const BRICK_LEFT = (W - (COLS * BRICK_W + (COLS - 1) * BRICK_GAP)) / 2;
const ROW_COLORS = ['#ff7a2f', '#f59e0b', '#fb7185', '#a855f7', '#38bdf8'];
const BEST_KEY = 'fenix:breakout:best';

type Status = 'idle' | 'running' | 'paused' | 'over' | 'won';

interface Brick {
  x: number;
  y: number;
  row: number;
  alive: boolean;
}

function makeBricks(): Brick[] {
  const list: Brick[] = [];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      list.push({ x: BRICK_LEFT + c * (BRICK_W + BRICK_GAP), y: BRICK_TOP + r * (BRICK_H + BRICK_GAP), row: r, alive: true });
    }
  }
  return list;
}

function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function BreakoutApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paddleXRef = useRef((W - PADDLE_W) / 2);
  const ballRef = useRef({ x: W / 2, y: PADDLE_Y - BALL_R - 2, vx: 0, vy: 0 });
  const bricksRef = useRef<Brick[]>(makeBricks());
  const livesRef = useRef(3);
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const keysRef = useRef({ left: false, right: false });
  const statusRef = useRef<Status>('idle');
  const lastRef = useRef(0);

  const [status, setStatus] = useState<Status>('idle');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [best, setBest] = useState(readBest);

  const setPhase = useCallback((next: Status) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const launchBall = useCallback(() => {
    const speed = 300 + (levelRef.current - 1) * 40;
    const angle = (Math.random() * 0.5 - 0.25) + -Math.PI / 2;
    ballRef.current = {
      x: paddleXRef.current + PADDLE_W / 2,
      y: PADDLE_Y - BALL_R - 2,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed
    };
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1120');
    bg.addColorStop(1, '#111a30');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    for (const b of bricksRef.current) {
      if (!b.alive) continue;
      ctx.fillStyle = ROW_COLORS[b.row % ROW_COLORS.length];
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, BRICK_W, BRICK_H, 5);
      ctx.fill();
    }
    const paddle = paddleXRef.current;
    const pg = ctx.createLinearGradient(paddle, 0, paddle + PADDLE_W, 0);
    pg.addColorStop(0, '#ff7a2f');
    pg.addColorStop(1, '#ff4d6d');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.roundRect(paddle, PADDLE_Y, PADDLE_W, PADDLE_H, 6);
    ctx.fill();
    const ball = ballRef.current;
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
  }, []);

  const resetGame = useCallback(() => {
    paddleXRef.current = (W - PADDLE_W) / 2;
    bricksRef.current = makeBricks();
    livesRef.current = 3;
    scoreRef.current = 0;
    levelRef.current = 1;
    setScore(0);
    setLives(3);
    launchBall();
    draw();
  }, [draw, launchBall]);

  const start = useCallback(() => {
    resetGame();
    setPhase('running');
  }, [resetGame, setPhase]);

  const pause = useCallback(() => {
    if (statusRef.current === 'running') setPhase('paused');
    else if (statusRef.current === 'paused') {
      lastRef.current = performance.now();
      setPhase('running');
    }
  }, [setPhase]);

  const nudgePaddle = useCallback((dir: number) => {
    paddleXRef.current = Math.min(W - PADDLE_W, Math.max(0, paddleXRef.current + dir * 34));
    const ball = ballRef.current;
    if (ball.vy === 0 && ball.vx === 0) ball.x = paddleXRef.current + PADDLE_W / 2;
    draw();
  }, [draw]);

  useEffect(() => {
    if (status !== 'running') {
      draw();
      return;
    }
    let raf = 0;
    lastRef.current = performance.now();
    const step = (ts: number) => {
      const dt = Math.min(0.032, (ts - lastRef.current) / 1000);
      lastRef.current = ts;
      if (keysRef.current.left) paddleXRef.current = Math.max(0, paddleXRef.current - 420 * dt);
      if (keysRef.current.right) paddleXRef.current = Math.min(W - PADDLE_W, paddleXRef.current + 420 * dt);

      const ball = ballRef.current;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (ball.x - BALL_R < 0) {
        ball.x = BALL_R;
        ball.vx = Math.abs(ball.vx);
      } else if (ball.x + BALL_R > W) {
        ball.x = W - BALL_R;
        ball.vx = -Math.abs(ball.vx);
      }
      if (ball.y - BALL_R < 0) {
        ball.y = BALL_R;
        ball.vy = Math.abs(ball.vy);
      }

      const paddle = paddleXRef.current;
      if (ball.vy > 0 && ball.y + BALL_R >= PADDLE_Y && ball.y - BALL_R <= PADDLE_Y + PADDLE_H && ball.x >= paddle - BALL_R && ball.x <= paddle + PADDLE_W + BALL_R) {
        const rel = (ball.x - (paddle + PADDLE_W / 2)) / (PADDLE_W / 2);
        const speed = Math.hypot(ball.vx, ball.vy) * 1.01;
        const angle = rel * 1.05;
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.cos(angle) * speed;
        ball.y = PADDLE_Y - BALL_R - 0.5;
        playSound('toggle');
      }

      for (const b of bricksRef.current) {
        if (!b.alive) continue;
        if (
          ball.x + BALL_R > b.x &&
          ball.x - BALL_R < b.x + BRICK_W &&
          ball.y + BALL_R > b.y &&
          ball.y - BALL_R < b.y + BRICK_H
        ) {
          b.alive = false;
          scoreRef.current += 10 * (ROWS - b.row);
          setScore(scoreRef.current);
          const overlapX = Math.min(ball.x + BALL_R - b.x, b.x + BRICK_W - (ball.x - BALL_R));
          const overlapY = Math.min(ball.y + BALL_R - b.y, b.y + BRICK_H - (ball.y - BALL_R));
          if (overlapX < overlapY) ball.vx = -ball.vx;
          else ball.vy = -ball.vy;
          playSound('click');
          break;
        }
      }

      if (ball.y - BALL_R > H) {
        livesRef.current -= 1;
        setLives(livesRef.current);
        if (livesRef.current <= 0) {
          if (scoreRef.current > readBest()) {
            try {
              localStorage.setItem(BEST_KEY, String(scoreRef.current));
            } catch {
              /* ignora */
            }
          }
          setBest(readBest());
          setPhase('over');
          playSound('error');
        } else {
          launchBall();
        }
      }

      if (bricksRef.current.every((b) => !b.alive)) {
        levelRef.current += 1;
        bricksRef.current = makeBricks();
        scoreRef.current += 100;
        setScore(scoreRef.current);
        launchBall();
        playSound('install');
      }

      draw();
      if (statusRef.current === 'running') raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [status, draw, launchBall, setPhase]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      if (e.key === ' ') {
        if (statusRef.current === 'idle' || statusRef.current === 'over') start();
        else pause();
      }
      if (e.key === 'Enter' && statusRef.current === 'over') start();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [pause, start]);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    paddleXRef.current = Math.min(W - PADDLE_W, Math.max(0, x - PADDLE_W / 2));
    const ball = ballRef.current;
    if (statusRef.current !== 'running') ball.x = paddleXRef.current + PADDLE_W / 2;
    draw();
  }, [draw]);

  const title = status === 'idle' ? 'Prepare-se' : status === 'paused' ? 'Pausado' : status === 'over' ? 'Fim de jogo' : '';

  return (
    <div className="game-wrap">
      <div className="game-top">
        <span className="chip accent">Pontos: {score}</span>
        <span className="chip">Vidas: {lives}</span>
        <span className="chip">Nível: {levelRef.current}</span>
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
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerMove={onPointerMove}
          aria-label="Área do jogo Fênix Blocos"
        />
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
      <div className="game-pad" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <button className="btn ghost" onPointerDown={() => nudgePaddle(-1)} aria-label="Mover para a esquerda">◀ Mover</button>
        <button className="btn ghost" onPointerDown={() => nudgePaddle(1)} aria-label="Mover para a direita">Mover ▶</button>
      </div>
    </div>
  );
}
