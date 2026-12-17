import { createHash, timingSafeEqual } from 'node:crypto';
import { homePage } from './home.js';

export const MODES = ['healthy', 'slow', 'down'];
export const MAX_BODY_BYTES = 16 * 1024;
const GET_METHODS = ['GET', 'HEAD'];
const routes = new Map([
  ['/', ['GET']], ['/api/healthy', GET_METHODS], ['/api/slow', GET_METHODS],
  ['/api/down', GET_METHODS], ['/api/wrong-body', GET_METHODS],
  ['/api/timeout', GET_METHODS], ['/api/switchable', GET_METHODS],
  ['/api/protected', GET_METHODS], ['/api/echo', ['POST']],
  ['/control/state', ['GET', 'POST']],
]);
class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function waitForResponse(ms, res) {
  return new Promise(resolve => {
    const closed = () => { clearTimeout(timer); resolve(false); };
    const timer = setTimeout(() => { res.off('close', closed); resolve(true); }, ms);
    res.once('close', closed);
  });
}
function json(req, res, status, data, headers = {}) {
  if (res.destroyed || res.writableEnded) return;
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Content-Length':Buffer.byteLength(body), ...headers });
  res.end(req.method === 'HEAD' ? undefined : body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let bytes = 0;
    const cleanup = () => { req.off('data', data); req.off('end', end); req.off('error', error); req.off('aborted', aborted); };
    const error = err => { cleanup(); reject(err); };
    const aborted = () => error(new RequestError(400, 'Request was interrupted'));
    const data = chunk => {
      const buf = Buffer.from(chunk); bytes += buf.length;
      if (bytes > MAX_BODY_BYTES) { error(new RequestError(413, 'Body is too large (maximum 16 KiB)')); req.resume(); }
      else chunks.push(buf);
    };
    const end = () => { cleanup(); resolve(Buffer.concat(chunks).toString('utf8')); };
    req.on('data', data); req.once('end', end); req.once('error', error); req.once('aborted', aborted);
  });
}
function parseJSON(text) {
  try { const data = JSON.parse(text); if (data === null || typeof data !== 'object') throw new Error(); return data; }
  catch { throw new RequestError(400, 'Send a valid JSON object or array'); }
}
function authorized(received, key) {
  const hash = text => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(received || ''), hash(`Bearer ${key}`));
}
export function createApp({ baseUrl = 'http://127.0.0.1:4100', apiKey = '', wait = waitForResponse } = {}) {
  let mode = 'healthy';
  return async function app(req, res) {
    try {
      const path = new URL(req.url, baseUrl).pathname;
      const allowed = routes.get(path);
      if (!allowed) return json(req,res,404,{status:'error',message:'Endpoint not found'});
      if (!allowed.includes(req.method)) return json(req,res,405,{status:'error',message:'Method not allowed'},{Allow:allowed.join(', ')});
      if (path === '/') {
        const html = homePage(baseUrl, mode);
        res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" });
        return res.end(html);
      }
      if (path === '/control/state') {
        if (req.method === 'GET') return json(req,res,200,{mode});
        const origin = req.headers.origin;
        if (origin && origin !== new URL(baseUrl).origin) return json(req,res,403,{status:'error',message:'Open controls at the server address printed in your terminal'});
        const type = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        if (!['application/json','application/x-www-form-urlencoded'].includes(type)) throw new RequestError(415,'Use JSON or the control-page form');
        const body = await readBody(req);
        const input = type === 'application/json' ? parseJSON(body) : Object.fromEntries(new URLSearchParams(body));
        if (!MODES.includes(input.mode)) throw new RequestError(400,'Mode must be healthy, slow, or down');
        mode = input.mode;
        if (type === 'application/x-www-form-urlencoded') { res.writeHead(303,{Location:'/', 'Cache-Control':'no-store'}); return res.end(); }
        return json(req,res,200,{mode});
      }
      if (path === '/api/echo') {
        if ((req.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/json') throw new RequestError(415,'Use Content-Type: application/json');
        return json(req,res,200,{status:'ok',received:parseJSON(await readBody(req))});
      }
      if (path === '/api/protected') {
        if (!apiKey) return json(req,res,503,{status:'disabled',message:'Set DEMO_API_KEY in this project’s .env and restart to enable this optional endpoint'});
        if (!authorized(req.headers.authorization, apiKey)) return json(req,res,401,{status:'unauthorized',message:'A valid Bearer token is required'},{'WWW-Authenticate':'Bearer'});
        return json(req,res,200,{status:'ok',message:'Authentication passed'});
      }
      if (path === '/api/down' || (path === '/api/switchable' && mode === 'down')) return json(req,res,503,{status:'error',message:'Practice outage: this service is unavailable'});
      if (path === '/api/wrong-body') return json(req,res,200,{status:'maintenance',message:'HTTP 200, but the expected healthy content is missing'});
      const delayMs = path === '/api/timeout' ? 15000 : path === '/api/slow' || (path === '/api/switchable' && mode === 'slow') ? 2000 : 0;
      if (delayMs && !(await wait(delayMs, res))) return;
      return json(req,res,200,{status:'ok',service:path.slice(5),...(delayMs ? {delayMs} : {}),message:'Practice endpoint responded successfully'});
    } catch (err) {
      json(req,res,err.status || 500,{status:'error',message:err.status ? err.message : 'Unexpected server error'});
    }
  };
}
