import assert from 'node:assert/strict';
const base=`http://127.0.0.1:${Number(process.env.PORT || 4100)}`;
async function request(path, options={}) { return fetch(base+path,{...options,signal:AbortSignal.timeout(20000)}); }
try {
  for(const [path,status,marker] of [['healthy',200,'ok'],['down',503,'error'],['wrong-body',200,'maintenance']]){const r=await request(`/api/${path}`);assert.equal(r.status,status);assert.equal((await r.json()).status,marker);console.log(`PASS ${path}`);}
  const start=performance.now();const slow=await request('/api/slow');assert.equal(slow.status,200);await slow.json();assert.ok(performance.now()-start>=1900);console.log('PASS slow response (2 seconds)');
  const started=performance.now();await assert.rejects(()=>fetch(base+'/api/timeout',{signal:AbortSignal.timeout(1000)}),e=>e.name==='TimeoutError');assert.ok(performance.now()-started>=900);console.log('PASS caller timeout (1 second)');
  const echo=await request('/api/echo',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:'Hello from Pulse'})});assert.equal(echo.status,200);assert.deepEqual((await echo.json()).received,{message:'Hello from Pulse'});console.log('PASS JSON echo');
  const previous=(await (await request('/control/state')).json()).mode;
  try{for(const [mode,status]of [['down',503],['healthy',200]]){const change=await request('/control/state',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode})});assert.equal(change.status,200);await change.json();const check=await request('/api/switchable');assert.equal(check.status,status);await check.json();console.log(`PASS switchable ${mode}`);}}
  finally{const reset=await request('/control/state',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:previous})});await reset.json();}
  console.log('\nAll 8 live checks passed. Original switchable state restored.');
}catch(err){console.error(`Live check failed: ${err.message}. Keep npm start running in another terminal.`);process.exitCode=1;}
