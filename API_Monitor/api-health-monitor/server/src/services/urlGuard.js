/**
 * SSRF protection.
 *
 * Users give us URLs and our *server* calls them. Without a guard, someone could point a
 * monitor at http://169.254.169.254 (cloud metadata) or http://localhost:27017 (our own DB)
 * and read internal data through the health-check results.
 *
 * Two layers:
 *  1. assertPublicUrl()  – validates when a URL is saved and before each request/redirect hop.
 *  2. safeLookup()       – plugged into the HTTP client's DNS step, so the IP that is actually
 *                          connected to is checked too (defeats DNS-rebinding tricks).
 */
const dns = require('dns');
const net = require('net');
const config = require('../config');
const { BlockedTargetError } = require('../utils/AppError');

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||            // link-local / cloud metadata
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||  // carrier-grade NAT
      a >= 224                               // multicast / reserved
    );
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    if (l === '::' || l === '::1') return true;
    if (l.startsWith('::ffff:')) {
      const v4 = l.slice(7);
      return net.isIPv4(v4) ? isPrivateIp(v4) : true; // hex form: be conservative
    }
    return /^f[cd]/.test(l) || /^fe[89ab]/.test(l); // unique-local, link-local
  }
  return true; // not a valid IP -> treat as unsafe
}

async function assertPublicUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedTargetError('Invalid URL');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new BlockedTargetError('Only http:// and https:// URLs are allowed');
  }
  if (url.username || url.password) throw new BlockedTargetError('Put credentials in server environment variables and use request headers');
  if (config.allowPrivateTargets()) return url;

  const host = url.hostname.replace(/^\[|\]$/g, '');
  const blocked = () => new BlockedTargetError('This address is private or internal and cannot be monitored');

  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw blocked();
    return url;
  }
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) {
    throw blocked();
  }
  try {
    const addrs = await dns.promises.lookup(host, { all: true });
    if (addrs.some((a) => isPrivateIp(a.address))) throw blocked();
  } catch (err) {
    if (err instanceof BlockedTargetError) throw err;
    // Domain doesn't resolve right now. That is a valid thing to monitor (it will report a DNS error).
  }
  return url;
}

/** DNS lookup used by the HTTP client: resolves, then refuses private addresses. */
function safeLookup(hostname, options, callback) {
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return callback(err);
    if (!config.allowPrivateTargets() && addrs.some((a) => isPrivateIp(a.address))) {
      return callback(new BlockedTargetError('Resolved to a private or internal address'));
    }
    if (options.all) return callback(null, addrs);
    return callback(null, addrs[0].address, addrs[0].family);
  });
}

module.exports = { isPrivateIp, assertPublicUrl, safeLookup };
