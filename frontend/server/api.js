import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { seed, apply } from '../src/domain.js';

export function commandApi(directory) {
  mkdirSync(directory, { recursive: true });
  const file = join(directory, 'stock.json');
  function persist(next) {
    writeFileSync(file + '.tmp', JSON.stringify(next), { encoding: 'utf8', mode: 0o600 });
    renameSync(file + '.tmp', file);
  }
  let state;
  try {
    state = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = seed();
    persist(state);
  }
  const peers = new Set();
  const packet = () => 'data: ' + JSON.stringify(state) + '\n\n';
  const json = (res, code, body) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  return async function api(req, res, next) {
    const url = (req.url || '').split('?')[0];
    if (!url.startsWith('/api/')) return next();
    if (req.method === 'GET' && url === '/api/state') return json(res, 200, state);
    if (req.method === 'GET' && url === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(packet());
      peers.add(res);
      const pulse = setInterval(() => res.write(': heartbeat\n\n'), 20000);
      res.on('close', () => {
        clearInterval(pulse);
        peers.delete(res);
      });
      return;
    }
    if (req.method !== 'POST' || url !== '/api/commands')
      return json(res, 404, { error: 'Unknown endpoint.' });
    if (req.headers.origin) {
      let host;
      try {
        host = new URL(req.headers.origin).host;
      } catch {}
      if (host !== req.headers.host) return json(res, 403, { error: 'Origin mismatch.' });
    }
    if (!req.headers['content-type']?.startsWith('application/json'))
      return json(res, 415, { error: 'Use application/json.' });
    let body = '';
    try {
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16384) return json(res, 413, { error: 'Request too large.' });
      }
      const { version, command } = JSON.parse(body);
      if (version !== state.version)
        return json(res, 409, {
          error: 'Stock changed. Review the refreshed record before retrying.',
          state,
        });
      const updated = apply(state, command);
      try {
        persist(updated);
      } catch {
        return json(res, 503, { error: 'Storage unavailable. The change was not saved.' });
      }
      state = updated;
      for (const peer of peers) peer.write(packet());
      return json(res, 200, state);
    } catch (error) {
      return json(res, 400, { error: error.message });
    }
  };
}
