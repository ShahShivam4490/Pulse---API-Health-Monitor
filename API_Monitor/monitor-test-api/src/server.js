import http from 'node:http';
import { createApp } from './app.js';
const port = Number(process.env.PORT || 4100);
const host = process.env.HOST || '127.0.0.1';
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT in .env must be between 1 and 65535');
if (!['127.0.0.1','localhost','::1'].includes(host)) throw new Error('This practice server uses localhost only. Use HOST=127.0.0.1 in .env.');
const baseUrl = `http://${host.includes(':') ? `[${host}]` : host}:${port}`;
const app = createApp({ baseUrl, apiKey:process.env.DEMO_API_KEY || '' });
const server = http.createServer(app);
server.requestTimeout = 20000;
server.headersTimeout = 10000;
server.on('error', err => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${port} is busy. Stop the other test API or set another PORT in .env.` : `Cannot start practice APIs: ${err.code || err.message}`);
  process.exitCode = 1;
});
server.listen(port,host,()=>console.log(`\nPractice APIs are running.\nOpen ${baseUrl} for copy-and-paste monitor details and outage controls.\nKeep this terminal open. Press Ctrl+C to stop.\n`));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>{server.close();server.closeAllConnections();});
