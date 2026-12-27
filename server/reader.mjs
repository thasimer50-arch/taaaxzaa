import dns from 'node:dns/promises';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';

/**
 * Leitor de páginas do Fênix Browser (modo texto).
 *
 * Busca somente HTTP(S) públicos, valida o IP resolvido (bloqueia faixas privadas,
 * loopback, link-local e metadata), conecta pelo IP validado (evita DNS rebinding),
 * limita tamanho/tempo e devolve apenas texto — sem executar scripts no cliente.
 */

export class ReaderError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

function ipv4ToInt(ip) {
  return ip.split('.').reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;
}

function isPrivateIpv4(ip) {
  const n = ipv4ToInt(ip);
  const ranges = [
    ['0.0.0.0', 8],
    ['10.0.0.0', 8],
    ['100.64.0.0', 10],
    ['127.0.0.0', 8],
    ['169.254.0.0', 16],
    ['172.16.0.0', 12],
    ['192.0.0.0', 24],
    ['192.0.2.0', 24],
    ['192.168.0.0', 16],
    ['198.18.0.0', 15],
    ['198.51.100.0', 24],
    ['203.0.113.0', 24],
    ['224.0.0.0', 4],
    ['240.0.0.0', 4]
  ];
  return ranges.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return (n & mask) === (ipv4ToInt(base) & mask);
  });
}

export function isPrivateAddress(address) {
  if (!address) return true;
  if (net.isIPv4(address)) return isPrivateIpv4(address);
  if (net.isIPv6(address)) {
    const lower = address.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fe80') || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('ff')) return true;
    // IPv4 mapeado (::ffff:a.b.c.d)
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIpv4(mapped[1]);
    const mappedHex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      return isPrivateIpv4([hi >> 8, hi & 255, lo >> 8, lo & 255].join('.'));
    }
    return false;
  }
  return true;
}

function normalizeUrl(raw) {
  const input = String(raw || '').trim();
  if (!input) throw new ReaderError('missing_url', 400);
  let candidate = input;
  const schemeMatch = candidate.match(/^([a-z][a-z0-9+.-]*):/i);
  if (schemeMatch && !/^https?$/i.test(schemeMatch[1])) throw new ReaderError('unsupported_scheme', 400);
  if (!/^https?:\/\//i.test(candidate)) {
    const schemeHost = candidate.split('/')[0];
    if (schemeHost.includes('.') && !schemeHost.includes(' ')) candidate = `https://${candidate}`;
    else candidate = `https://duckduckgo.com/html/?q=${encodeURIComponent(candidate)}`;
  }
  let url;
  try {
    url = new URL(candidate);
  } catch {
    throw new ReaderError('invalid_url', 400);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new ReaderError('unsupported_scheme', 400);
  if (url.username || url.password) throw new ReaderError('invalid_url', 400);
  return url;
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&hellip;/g, '…')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function extractReadable(html, contentType) {
  if (/^(text\/plain|application\/json)/.test(contentType)) {
    return { title: '', text: html.replace(/\r/g, '').slice(0, 20000) };
  }
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, ' ').trim()).slice(0, 200) : '';
  let body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const main = body.match(/<main[\s\S]*?<\/main>/i) || body.match(/<article[\s\S]*?<\/article>/i);
  if (main && main[0].replace(/<[^>]+>/g, '').trim().length > 400) body = main[0];
  body = body
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section)[^>]*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<h([1-6])[^>]*>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ');
  const text = decodeEntities(body)
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter((line, i, arr) => line.length > 0 || (i > 0 && arr[i - 1].length > 0))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .slice(0, 20000);
  return { title, text };
}

function requestOnce(url, address, family, { timeoutMs, maxBytes }) {
  return new Promise((resolve, reject) => {
    const isHttps = url.protocol === 'https:';
    const port = url.port ? Number(url.port) : isHttps ? 443 : 80;
    const options = {
      host: address,
      family,
      port,
      path: `${url.pathname}${url.search}`,
      method: 'GET',
      headers: {
        Host: url.host,
        'User-Agent': 'FenixGamerOS/0.1 (+leitor de texto)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7',
        'Accept-Encoding': 'identity'
      }
    };
    if (isHttps) options.servername = url.hostname;
    const lib = isHttps ? https : http;
    let settled = false;
    const req = lib.request(options, (res) => {
      const status = res.statusCode || 0;
      if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
        res.resume();
        settled = true;
        resolve({ redirect: new URL(res.headers.location, url.href).href });
        return;
      }
      const contentType = String(res.headers['content-type'] || 'text/html').toLowerCase();
      if (status >= 400) {
        res.resume();
        settled = true;
        reject(new ReaderError(`http_${status}`, 502));
        return;
      }
      const chunks = [];
      let total = 0;
      res.on('data', (chunk) => {
        total += chunk.length;
        if (total > maxBytes) {
          res.destroy();
          if (!settled) {
            settled = true;
            reject(new ReaderError('page_too_large', 413));
          }
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => {
        if (settled) return;
        settled = true;
        resolve({ status, contentType, body: Buffer.concat(chunks).toString('utf8') });
      });
      res.on('error', (err) => {
        if (settled) return;
        settled = true;
        reject(new ReaderError('read_failed:' + err.message, 502));
      });
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('timeout'));
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(new ReaderError(err.message === 'timeout' ? 'timeout' : `request_failed:${err.code || err.message}`, 502));
    });
    req.end();
  });
}

export async function fetchReader(rawUrl, { timeoutMs = 9000, maxBytes = 600000, maxRedirects = 3 } = {}) {
  let url = normalizeUrl(rawUrl);
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const hostname = url.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(hostname) && isPrivateAddress(hostname)) throw new ReaderError('blocked_host', 403);
    let addresses;
    try {
      addresses = await dns.lookup(hostname, { all: true, verbatim: true });
    } catch {
      throw new ReaderError('host_not_found', 404);
    }
    if (!addresses.length) throw new ReaderError('host_not_found', 404);
    for (const entry of addresses) {
      if (isPrivateAddress(entry.address)) throw new ReaderError('blocked_host', 403);
    }
    const picked = addresses[0];
    const result = await requestOnce(url, picked.address, picked.family, { timeoutMs, maxBytes });
    if (result.redirect) {
      let next;
      try {
        next = new URL(result.redirect);
      } catch {
        throw new ReaderError('invalid_redirect', 502);
      }
      if (next.protocol !== 'http:' && next.protocol !== 'https:') throw new ReaderError('unsupported_scheme', 400);
      url = next;
      continue;
    }
    if (!/^(text\/html|text\/plain|application\/xhtml\+xml|application\/json)/.test(result.contentType)) {
      throw new ReaderError('unsupported_content', 415);
    }
    const readable = extractReadable(result.body, result.contentType);
    return {
      url: url.href,
      title: readable.title,
      text: readable.text,
      length: readable.text.length
    };
  }
  throw new ReaderError('too_many_redirects', 502);
}
