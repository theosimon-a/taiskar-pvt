'use strict';

const { createHash, randomBytes, randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { validate, lookup, controls, isMutation, canonical, failure, code, largeRequests, largeLimit, rawTool, rawLimit } = require('./mcp_contract.cjs');
const PREFIX = '/__pvt/mcp/v1/';
const PAIR_TTL = 180_000;
const SESSION_TTL = 8 * 60 * 60_000;
const HEARTBEAT = 12_000;
const ACK_WAIT = 18_000;
const newCode = () => randomBytes(32).toString('hex');
const validCode = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

async function read(req, limit = 512 * 1024) {
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > limit) throw Error('Bridge message exceeds the permitted size.');
    chunks.push(chunk);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('Expected a bridge object.');
  return body;
}

function createBridge() {
  const sessions = new Map();
  function revoke(key) {
    const session = sessions.get(key);
    if (session?.job) {
      session.job.complete(failure('session_closed', 'Pairing closed before confirmation. Read live state before making another edit.'));
    }
    sessions.delete(key);
  }
  function prune() {
    for (const [key, session] of sessions) if (session.expires <= Date.now()) revoke(key);
  }
  function hello(mapId, control, base) {
    if (!sessions.has(control) && sessions.size >= 12) return failure('busy', 'Maximum number of open pairings reached.');
    revoke(control);
    const claim = newCode();
    sessions.set(control, { claim, mapId, expires: Date.now() + PAIR_TTL, operations: new Map() });
    const url = new URL('/adm.html', base);
    if (mapId) url.searchParams.set('map', mapId);
    url.hash = 'pvt-mcp=' + claim;
    return { ok: true, pairingUrl: url.href, expiresInSeconds: PAIR_TTL / 1000 };
  }
  function register(body) {
    const session = [...sessions.values()].find(entry => entry.claim === body.claim);
    if (!validCode(body.claim) || !session) return failure('invalid_pairing', 'Pairing expired or already used.');
    if (session.mapId && body.mapId !== session.mapId) return failure('wrong_session', 'The page is on a different map.');
    if (typeof body.mapId !== 'string' || !/^map-[a-z0-9-]{1,60}$/.test(body.mapId)) return failure('invalid_input', 'Invalid ADM map.');
    session.claim = null;
    session.tab = newCode();
    session.id = randomUUID();
    session.mapId = body.mapId;
    session.lastSeen = Date.now();
    session.expires = Date.now() + SESSION_TTL;
    return { ok: true, tab: session.tab, sessionId: session.id };
  }
  function tick(tab, body) {
    const session = [...sessions.values()].find(entry => entry.tab === tab);
    if (!validCode(tab) || !session) return failure('session_closed', 'The ADM pairing was revoked or expired.');
    const job = session.job;
    if (job && !job.offered && job.expires <= Date.now()) {
      job.complete(failure('session_unavailable', 'The runtime did not pick up the command.'));
      session.job = null;
    }
    session.lastSeen = Date.now();
    if (session.job && body.receipt?.id === job.id && typeof body.receipt.result?.ok === 'boolean') {
      job.complete(body.receipt.result);
      job.args = undefined;
      session.job = null;
    }
    const pending = session.job;
    if (pending) pending.offered = true;
    return { ok: true, job: pending ? { id: pending.id, name: pending.name, args: pending.args } : null };
  }
  async function call(control, body, base, signal) {
    const { name, args } = body;
    const tool = lookup.get(name);
    if (!tool) return failure('unknown_tool', 'Unknown ADM operation.');
    try { validate(tool.inputSchema, args); }
    catch (error) { return failure('invalid_input', error.message); }
    if (name === 'pvt_pair') return hello(args.mapId, control, base);
    if (name === 'pvt_disconnect') {
      revoke(control);
      return { ok: true, disconnected: true };
    }
    if (controls.has(name)) return failure('unknown_tool', 'Unknown bridge control.');
    const session = sessions.get(control);
    if (!session?.id) return failure('not_connected', 'Pair with an ADM tab and wait for the map to load.');
    if (name !== 'pvt_session' && (args.sessionId !== session.id || args.mapId !== session.mapId)) {
      return failure('wrong_session', 'Expected the paired ADM session and map.');
    }
    const key = args.operationId;
    let recorded = args;
    if (name === rawTool) {
      const { base64, files, ...metadata } = args;
      const hash = value => createHash('sha256').update(value).digest('hex');
      const valid = value => typeof value === 'string' && value.length % 4 === 0 &&
        !/[^A-Za-z0-9+/=]/.test(value) && !/=.+[^=]/.test(value) &&
        Buffer.from(value.slice(-4), 'base64').toString('base64') === value.slice(-4) &&
        !value.slice(0,-4).includes('=');
      if (files !== undefined) {
        if (base64 !== undefined || args.filename !== undefined || args.type !== 'stage' ||
            files.filter(f=>/\.json$/i.test(f.filename)).length !== 1 ||
            new Set(files.map(f=>f.filename)).size !== files.length ||
            files.some(f=>!valid(f.base64))) return failure('invalid_input','Invalid stage files.');
        const size = f => f.base64.length / 4 * 3 - (f.base64.endsWith('==')?2:f.base64.endsWith('=')?1:0);
        if (files.some(f=>size(f) > (/\.json$/i.test(f.filename)?32:16)*1024*1024) ||
            files.reduce((n,f)=>n+size(f),0)>64*1024*1024) return failure('invalid_input','Stage files exceed size limits.');
        recorded = { ...metadata, files: files.map(f=>({filename:f.filename,hash:hash(f.base64)})) };
      } else {
        if (!args.filename || !valid(base64)) return failure('invalid_input','Supply filename and canonical base64.');
        recorded = { ...metadata, bytesHash: hash(base64) };
      }
    }
    const signature = key && createHash('sha256').update(canonical({ name, args: recorded })).digest('hex');
    let job = key && session.operations.get(key);
    if (job && job.signature !== signature) return failure('operation_id_reused', 'Use a new operationId for different arguments.');
    if (!job) {
      if (Date.now() - session.lastSeen > HEARTBEAT) return failure('session_unavailable', 'The paired ADM tab stopped responding.');
      if (session.job) return failure('busy', 'Wait for the current ADM operation to finish.');
      if (isMutation(name) && session.operations.size >= 2048) return failure('session_limit', 'Re-pair to renew the session operation budget.');
      let complete;
      const result = new Promise(resolve => { complete = resolve; });
      job = { id: randomUUID(), name, args, signature, complete, result, expires: Date.now() + ACK_WAIT };
      if (key) session.operations.set(key, job);
      session.job = job;
    }
    return Promise.race([
      job.result,
      delay(ACK_WAIT, failure('confirmation_pending', 'Awaiting ADM confirmation. Retry the identical operationId or read live state when available.'), { signal, ref: false })
    ]);
  }

  return async function bridge(req, res, url, headers) {
    if (!url.pathname.startsWith(PREFIX)) return false;
    const send = (status, result) => {
      if (res.destroyed) return;
      res.writeHead(status, { ...headers, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
    };
    const abort = new AbortController();
    res.once('close', () => abort.abort());
    try {
      const host = req.headers.host || '';
      const base = 'http://' + host;
      const route = url.pathname.slice(PREFIX.length);
      const browser = route === 'claim' || route === 'tick' || route === 'permit';
      if (!/^127\.0\.0\.1:\d{1,5}$/.test(host) || req.method !== 'POST' ||
          req.headers['content-type'] !== 'application/json' ||
          (browser ? req.headers.origin !== base : req.headers.origin !== undefined)) {
        send(403, failure('forbidden', 'Bridge restricted to its local transport and same-origin ADM.'));
        return true;
      }
      prune();
      const control = req.headers['x-pvt-mcp-control'];
      const large = route === 'call' && sessions.get(control)?.id && req.headers['x-pvt-mcp-large'];
      const limit = large === 'raw' ? rawLimit : large === '1' ? largeLimit : undefined;
      const body = await read(req, limit);
      if ((large === 'raw' && body.name !== rawTool) || (large === '1' && !largeRequests.has(body.name))) {
        send(400, failure('invalid_bridge_request', 'Large transport is reserved for Mapping imports.'));
        return true;
      }
      if (route === 'claim') send(200, register(body));
      else if (route === 'tick') send(200, tick(req.headers['x-pvt-mcp-tab'], body));
      else if (route === 'permit') {
        const tab = req.headers['x-pvt-mcp-tab'];
        const allowed = validCode(tab) && [...sessions.values()].some(entry => entry.tab === tab && entry.job?.id === body.id);
        send(200, allowed ? { ok: true } : failure('session_closed', 'The placement is no longer authorized.'));
      } else if (route === 'call' && validCode(req.headers['x-pvt-mcp-control'])) {
        validate(code, req.headers['x-pvt-mcp-control'], 'control');
        send(200, await call(req.headers['x-pvt-mcp-control'], body, base, abort.signal));
      } else send(403, failure('forbidden', 'Invalid bridge transport.'));
    } catch (error) {
      if (error.name !== 'AbortError') send(400, failure('invalid_bridge_request', error.message));
    } finally {
      abort.abort();
    }
    return true;
  };
}

module.exports = { createBridge };
