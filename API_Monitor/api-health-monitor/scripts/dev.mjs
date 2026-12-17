import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../server/node_modules/dotenv').config({ path: new URL('../server/.env', import.meta.url).pathname, quiet: true });
const memory = !process.env.MONGO_URI;

const children = [spawn('cmd.exe', ['/d', '/s', '/c', `npm --prefix server run ${memory ? 'dev:memory' : 'dev'}`], { stdio: 'inherit' })];

let stopped = false;
function stop(code = 0) { if (stopped) return; stopped = true; children.forEach(c => c.kill('SIGTERM')); process.exitCode = code; }
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
children.forEach(c => c.on('exit', code => { if (!stopped) stop(code || 0); }));
