import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const cwd = fileURLToPath(new URL('../../api-health-monitor/',import.meta.url));
if (!existsSync(new URL('../../api-health-monitor/package.json',import.meta.url))) throw new Error('Keep monitor-test-api beside api-health-monitor inside RohitPlacement.');
console.log('Starting Pulse for local practice. Local/private endpoint checks are allowed in this process only.');
console.log('No files in api-health-monitor are changed. Stop any existing Pulse process first.');
// Deliberately do not load this project’s .env: its PORT belongs to the practice API.
const child = spawn('npm',['run','dev'],{cwd,stdio:'inherit',env:{...process.env,ALLOW_PRIVATE_TARGETS:'true'}});
child.on('error',err=>{console.error('Cannot start Pulse:',err.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code || 0;});
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal));
