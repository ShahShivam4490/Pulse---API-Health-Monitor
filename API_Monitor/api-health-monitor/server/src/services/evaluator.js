/**
 * Decides whether a check passed. Pure functions: no network, no database.
 * That makes the most important logic of the app trivial to unit-test.
 */

/** "200" | "200-299" | "200,204,301-302"  ->  [[200,200],[204,204],[301,302]]  (null if invalid) */
function parseStatusSpec(spec) {
  const parts = String(spec).split(',').map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return null;
  const ranges = [];
  for (const part of parts) {
    const m = /^(\d{3})(?:-(\d{3}))?$/.exec(part);
    if (!m) return null;
    const lo = Number(m[1]);
    const hi = m[2] ? Number(m[2]) : lo;
    if (lo > hi || lo < 100 || hi > 599) return null;
    ranges.push([lo, hi]);
  }
  return ranges;
}

function statusMatches(code, spec) {
  const ranges = parseStatusSpec(spec);
  return !!ranges && ranges.some(([lo, hi]) => code >= lo && code <= hi);
}

/**
 * outcome: { error: {type, message} | null, statusCode, responseTimeMs, body }
 * rules:   { expectedStatus, maxResponseMs, bodyContains }
 *
 * Returns:
 *   status  'up'        every rule passed
 *           'degraded'  reachable and correct, but slower than maxResponseMs
 *           'down'      network error, wrong status code, or wrong content
 *   checks  one entry per rule (used by the UI's "Health rules" list)
 */
function evaluate(outcome, rules) {
  const statusName = `Status code is ${rules.expectedStatus}`;
  const speedName = `Response time under ${rules.maxResponseMs} ms`;
  const bodyName = `Body contains "${rules.bodyContains}"`;
  const hasBodyRule = Boolean(rules.bodyContains);

  if (outcome.error) {
    const checks = [
      { name: statusName, passed: false, detail: outcome.error.message },
      { name: speedName, passed: null, detail: 'Not evaluated' },
    ];
    if (hasBodyRule) checks.push({ name: bodyName, passed: null, detail: 'Not evaluated' });
    return { status: 'down', errorType: outcome.error.type, reason: outcome.error.message, checks };
  }

  const { statusCode, responseTimeMs, body } = outcome;
  const statusOk = statusMatches(statusCode, rules.expectedStatus);
  const bodyOk = !hasBodyRule || (body || '').includes(rules.bodyContains);
  const speedOk = !rules.maxResponseMs || responseTimeMs <= rules.maxResponseMs;

  const checks = [
    { name: statusName, passed: statusOk, detail: `Got ${statusCode}` },
    { name: speedName, passed: speedOk, detail: `Took ${responseTimeMs} ms` },
  ];
  if (hasBodyRule) checks.push({ name: bodyName, passed: bodyOk, detail: bodyOk ? 'Found in response' : 'Not found in response' });

  if (!statusOk) {
    const errorType = statusCode >= 500 ? 'http_5xx' : statusCode >= 400 ? 'http_4xx' : 'status_mismatch';
    return { status: 'down', errorType, reason: `Expected ${rules.expectedStatus}, got ${statusCode}`, checks };
  }
  if (!bodyOk) {
    return { status: 'down', errorType: 'content', reason: `Response body does not contain "${rules.bodyContains}"`, checks };
  }
  if (!speedOk) {
    return { status: 'degraded', errorType: null, reason: `Response time ${responseTimeMs} ms exceeds ${rules.maxResponseMs} ms`, checks };
  }
  return { status: 'up', errorType: null, reason: 'All rules passed', checks };
}

module.exports = { parseStatusSpec, statusMatches, evaluate };
