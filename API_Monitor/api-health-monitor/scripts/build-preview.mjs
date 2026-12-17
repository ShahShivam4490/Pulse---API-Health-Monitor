import { build } from '../client/node_modules/esbuild/lib/main.js';
import { readFile, writeFile } from 'node:fs/promises';
const bundle = await build({ entryPoints: ['client/src/main.jsx'], bundle:true, write:false, format:'iife', jsx:'automatic', minify:true, define:{'process.env.NODE_ENV':'"production"'}, loader:{'.css':'empty'} });
const css = await readFile('client/src/styles.css','utf8');
const js = bundle.outputFiles[0].text.replaceAll('</script','<\\/script');
await writeFile('preview.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pulse — Sample Preview</title><style>${css}</style></head><body><div id="root"></div><script>window.__PULSE_DEMO__=true;</script><script>${js}</script></body></html>`);
console.log('Built preview.html — open this file directly in your browser.');
