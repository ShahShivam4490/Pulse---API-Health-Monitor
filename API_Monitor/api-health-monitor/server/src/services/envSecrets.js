const { AppError } = require('../utils/AppError');
const ENV_REFERENCE = /\{\{([A-Z][A-Z0-9_]*)\}\}/g;
const SENSITIVE_HEADER = /authorization|cookie|token|secret|key|password/i;
const isReference = value => /\{\{[A-Z][A-Z0-9_]*\}\}/.test(value);
function resolveValue(value = '') {
  return value.replace(ENV_REFERENCE, (_, key) => {
    const secret = process.env[key];
    if (!secret) throw new AppError(400, `Set ${key} in server/.env before making this request`);
    return secret;
  });
}
function resolveHeaders(headers = []) {
  return headers.map(h => ({ key: h.key, value: resolveValue(h.value) }));
}
module.exports = { resolveValue, resolveHeaders, isReference, SENSITIVE_HEADER };
