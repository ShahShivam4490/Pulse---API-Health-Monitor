/**
 * Performs one health check: send the HTTP request, judge it with the evaluator,
 * store the result, and let the incident service react.
 */
const Monitor = require('../models/Monitor');
const CheckResult = require('../models/CheckResult');
const { safeFetch } = require('./safeFetch');
const { assertPublicUrl } = require('./urlGuard');
const { evaluate, statusMatches } = require('./evaluator');
const { applyResult } = require('./incidentService');
const { BlockedTargetError } = require('../utils/AppError');
const { resolveHeaders, resolveValue } = require('./envSecrets');

const MAX_REDIRECTS = 5;
const MAX_BODY_BYTES = 1_000_000;
const REDIRECT_CODES = [301, 302, 303, 307, 308];

function buildHeaders(cfg) {
  const headers = { 'user-agent': 'PulseMonitor/1.0' };
  for (const { key, value } of resolveHeaders(cfg.headers)) headers[key.toLowerCase()] = value;
  if (cfg.body && !headers['content-type']) headers['content-type'] = 'application/json';
  return headers;
}

async function readLimited(res) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    text += decoder.decode(value, { stream: true });
    if (bytes >= MAX_BODY_BYTES) {
      await reader.cancel();
      break;
    }
  }
  return text;
}

/** Turns the many shapes of network errors into a small, user-friendly set of types. */
function classifyError(err, timeoutMs) {
  const code = err?.cause?.code || err?.code;
  const timeoutCodes = ['UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT', 'ETIMEDOUT'];

  if (err instanceof BlockedTargetError || err?.cause instanceof BlockedTargetError) {
    return { type: 'blocked', message: (err.cause || err).message };
  }
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError' || timeoutCodes.includes(code)) {
    return { type: 'timeout', message: `Timed out after ${timeoutMs} ms` };
  }
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return { type: 'dns', message: 'DNS lookup failed (host not found)' };
  if (['ECONNREFUSED', 'ECONNRESET', 'EPIPE', 'UND_ERR_SOCKET'].includes(code)) {
    return { type: 'connection', message: code === 'ECONNREFUSED' ? 'Connection refused' : 'Connection reset' };
  }
  if (/CERT|TLS|SSL|UNABLE_TO_VERIFY|DEPTH_ZERO/i.test(String(code))) {
    return { type: 'ssl', message: `TLS/certificate error (${code})` };
  }
  return { type: 'connection', message: err?.cause?.message || err?.message || 'Request failed' };
}

/**
 * Sends the request described by cfg. Never throws: failures are returned as `error`.
 * cfg: { url, method, headers, body, timeoutMs, expectedStatus, needBody }
 */
async function runRequest(cfg) {
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  let url = cfg.url;
  let method = cfg.method;
  let body;

  try {
    url = resolveValue(cfg.url);
    body = cfg.body ? resolveValue(cfg.body) : undefined;
    const signal = AbortSignal.timeout(cfg.timeoutMs);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicUrl(url); // checked again on every redirect hop
      const res = await safeFetch(url, {
        method,
        headers: buildHeaders({ ...cfg, body }),
        body: ['GET', 'HEAD'].includes(method) ? undefined : body,
        redirect: 'manual',
        signal,
      });

      const location = res.headers.get('location');
      const follow = REDIRECT_CODES.includes(res.status) && location && !statusMatches(res.status, cfg.expectedStatus);
      if (follow) {
        await res.body?.cancel();
        if (hop === MAX_REDIRECTS) throw new Error('Too many redirects');
        const nextUrl = new URL(location, url).toString();
        if (new URL(nextUrl).origin !== new URL(url).origin) {
          if (body && !['GET', 'HEAD'].includes(method)) throw new Error('Cannot follow a cross-origin redirect with a request body');
          cfg = { ...cfg, headers: (cfg.headers || []).filter(h => /^(accept|accept-language|content-type|user-agent)$/i.test(h.key)) };
        }
        url = nextUrl;
        if (res.status === 303 || ((res.status === 301 || res.status === 302) && method === 'POST')) {
          method = 'GET';
          body = undefined;
        }
        continue;
      }

      let text = '';
      if (cfg.needBody) text = await readLimited(res);
      else await res.body?.cancel();
      return { statusCode: res.status, responseTimeMs: elapsed(), body: text, error: null };
    }
    throw new Error('Too many redirects');
  } catch (err) {
    return { statusCode: null, responseTimeMs: elapsed(), body: '', error: classifyError(err, cfg.timeoutMs) };
  }
}

function requestConfigFor(monitor) {
  return {
    url: monitor.url,
    method: monitor.method,
    headers: monitor.headers,
    body: monitor.body,
    timeoutMs: monitor.timeoutMs,
    expectedStatus: monitor.rules.expectedStatus,
    needBody: Boolean(monitor.rules.bodyContains),
  };
}

const runningChecks = new Set();
async function checkMonitor(monitor) {
  const id = String(monitor._id);
  if (runningChecks.has(id)) throw new (require('../utils/AppError').AppError)(409, 'A check is already running');
  runningChecks.add(id);
  try {
    return await performCheck(monitor);
  } finally {
    runningChecks.delete(id);
  }
}

async function performCheck(monitor) {
  const outcome = await runRequest(requestConfigFor(monitor));
  const verdict = evaluate(outcome, monitor.rules);

  // The monitor may have been deleted while the request was in flight.
  if (!(await Monitor.exists({ _id: monitor._id }))) return null;

  const result = await CheckResult.create({
    monitor: monitor._id,
    checkedAt: new Date(),
    status: verdict.status,
    statusCode: outcome.statusCode,
    responseTimeMs: outcome.responseTimeMs,
    errorType: verdict.errorType,
    reason: verdict.reason,
  });
  await applyResult(monitor._id, result);
  return result;
}

module.exports = { runRequest, checkMonitor, classifyError };
