// Local direct TLS group transport. Operator enrollment stays outside HTTP.
// Synthetic-only; never expose behind a public proxy.
import { createServer } from 'node:https';
import { readFileSync } from 'node:fs';
import { generateKeyPairSync } from 'node:crypto';
import { openGroupSession } from './group-session.mjs';
import { directSource } from './session-https.mjs';
export function createIndependentGroupTls({ mode, tls, browser = false } = {}) {
  if (mode !== 'synthetic-group-local-tls' || !tls?.key || !tls?.cert)
    throw Error('explicit local TLS required');
  const api = openGroupSession(':memory:', {
    journalOptions: { stream: 'group-local-tls', writerKey: generateKeyPairSync('ed25519').privateKey },
  });
  const assets = new Map([
    ['/', 'group-participant-browser.html'],
    ...[
      'group-participant-browser.mjs',
      'group-independent-participant.mjs',
      'group-browser-enrollment.mjs',
      'group-independent-client.mjs',
      'group-binding.mjs',
      'group-metadata-notices.mjs',
      'group-kitty-doorbell.mjs',
      'browser-rehearsal.css',
    ].map((x) => ['/' + x, x]),
  ]);
  const csp =
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";
  let active = 0,
    count = 0;
  const server = createServer(
    {
      key: tls.key,
      cert: tls.cert,
      minVersion: 'TLSv1.2',
      maxHeaderSize: 8192,
      requestTimeout: 5000,
      headersTimeout: 5000,
    },
    (req, res) => {
      const send = (status, value) => {
        if (!res.destroyed && !res.writableEnded) {
          res.writeHead(status, {
            'content-type': 'application/json',
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
            connection: 'close',
          });
          res.end(JSON.stringify(value));
        }
      };
      const host = '127.0.0.1:' + server.address().port,
        origin = 'https://' + host;
      if (
        directSource(req.socket, req.headers) !== '127.0.0.1' ||
        req.headers.host !== host ||
        req.headers['sec-fetch-site'] === 'cross-site' ||
        (req.headers.origin !== undefined && (!browser || req.headers.origin !== origin))
      ) {
        send(403, { ok: false });
        return;
      }
      if (browser && req.method === 'GET' && assets.has(req.url)) {
        const file = assets.get(req.url),
          type = file.endsWith('.html')
            ? 'text/html'
            : file.endsWith('.css')
              ? 'text/css'
              : 'text/javascript';
        res.writeHead(200, {
          'content-type': type + '; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'referrer-policy': 'no-referrer',
          'content-security-policy': csp,
          connection: 'close',
        });
        res.end(readFileSync(new URL('./' + file, import.meta.url)));
        return;
      }
      if (req.method !== 'POST' || !['/challenge', '/execute'].includes(req.url)) {
        send(404, { ok: false });
        return;
      }
      const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization ?? '')?.[1];
      if (
        !token ||
        req.headers['content-type'] !== 'application/json' ||
        req.headers['content-encoding']
      ) {
        send(400, { ok: false });
        return;
      }
      if (active >= 4 || count >= 200) {
        send(429, { ok: false });
        return;
      }
      active++;
      count++;
      let released = false;
      const release = () => {
        if (!released) {
          released = true;
          active--;
        }
      };
      res.once('close', release);
      res.once('finish', release);
      let n = 0,
        done = false;
      const chunks = [];
      const timer = setTimeout(() => {
        done = true;
        req.destroy();
      }, 5000);
      res.once('close', () => clearTimeout(timer));
      req.on('error', () => {
        done = true;
        clearTimeout(timer);
      });
      req.on('data', (b) => {
        if (done) return;
        n += b.length;
        if (n > 32768) {
          done = true;
          send(413, { ok: false });
          return;
        }
        chunks.push(b);
      });
      req.on('end', () => {
        clearTimeout(timer);
        if (done) return;
        try {
          const x = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
          const keys =
            req.url === '/challenge' ? ['binding', 'id'] : ['args', 'id', 'nonce', 'op', 'signature'];
          if (!x || Object.keys(x).sort().join(',') !== keys.join(',')) throw Error();
          const value = api.public[req.url.slice(1)]({ ...x, token });
          send(200, value);
        } catch {
          send(400, { ok: false });
        }
      });
    },
  );
  server.maxConnections = 8;
  server.on('checkContinue', (_req, res) => {
    res.writeHead(417);
    res.end();
  });
  return Object.freeze({
    operator: Object.freeze({
      enroll: (options) => {
        if (!['fictional-alice', 'fictional-bob', 'fictional-eve'].includes(options?.principal))
          throw Error('synthetic principal required');
        return api.admin.enroll(options);
      },
      revoke: api.admin.revoke,
      pendingAppeals: api.admin.pendingAppeals,
      decideAppeal: api.admin.decideAppeal,
    }),
    async start() {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
      });
      return 'https://127.0.0.1:' + server.address().port;
    },
    async close() {
      if (server.listening)
        await new Promise((resolve) => {
          server.close(resolve);
          server.closeAllConnections();
        });
      api.close();
    },
  });
}
export function createGroupTlsTransport(origin, fetcher = fetch) {
  const u = new URL(origin);
  if (
    u.protocol !== 'https:' ||
    u.hostname !== '127.0.0.1' ||
    u.username ||
    u.password ||
    u.origin !== origin
  )
    throw Error('local TLS origin required');
  async function call(method, { token, ...body }) {
    const response = await fetcher(origin + '/' + method, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      cache: 'no-store',
      credentials: 'omit',
    });
    if (response.status !== 200) return { ok: false, code: 'unavailable' };
    return response.json();
  }
  return Object.freeze({ challenge: (q) => call('challenge', q), execute: (q) => call('execute', q) });
}
