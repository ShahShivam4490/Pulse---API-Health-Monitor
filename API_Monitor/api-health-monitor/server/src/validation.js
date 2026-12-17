const { z } = require('zod');
const { parseStatusSpec } = require('./services/evaluator');
const { isReference, SENSITIVE_HEADER } = require('./services/envSecrets');
const rules = z.object({
  expectedStatus: z.string().max(100).refine(v => !!parseStatusSpec(v), 'Use HTTP codes such as 200,204 or 200-299').default('200-299'),
  maxResponseMs: z.number().int().min(1).max(60000).default(1000),
  bodyContains: z.string().max(10000).default(''),
  failuresToOpen: z.number().int().min(1).max(10).default(3),
});
const httpUrl = z.string().url().max(2048).refine(v => {
  const u = new URL(v);
  return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password;
}, 'Use an HTTP(S) URL without embedded credentials');
const monitor = z.object({
  name: z.string().trim().min(1).max(100),
  url: httpUrl,
  method: z.enum(['GET','HEAD','POST','PUT','PATCH','DELETE']).default('GET'),
  headers: z.array(z.object({
    key: z.string().regex(/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/, 'Invalid header name').max(100),
    value: z.string().max(8000).refine(v => !/[\r\n]/.test(v), 'Invalid header value'),
  }).refine(h => !SENSITIVE_HEADER.test(h.key) || isReference(h.value) || h.value === '••••••••', 'Sensitive headers must reference a server environment variable, e.g. Bearer {{API_KEY}}')).max(30).default([]),
  body: z.string().max(100000).default(''),
  intervalSec: z.number().int().min(60).max(3600).default(300),
  timeoutMs: z.number().int().min(1000).max(30000).default(10000),
  rules: rules.default({}),
}).strict();
const settings = z.object({
  webhookUrl: z.string().refine(v => v === '' || /^\{\{[A-Z][A-Z0-9_]*\}\}$/.test(v), 'Use an environment variable such as {{ALERT_WEBHOOK_URL}}').optional(),
  notifyOnOpen: z.boolean().optional(), notifyOnRecovery: z.boolean().optional(),
  notifyOnDegraded: z.boolean().optional(),
  defaultIntervalSec: z.number().int().min(60).max(3600).optional(),
  defaultMaxResponseMs: z.number().int().min(1).max(60000).optional(),
  retentionDays: z.union([z.literal(30), z.literal(90)]).optional(),
}).strict();
module.exports = { monitor, settings, z };
