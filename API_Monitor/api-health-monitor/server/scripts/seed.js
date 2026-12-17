/** Optional, explicitly generated demonstration history. Never overwrites a workspace. */
const mongoose = require('mongoose');
const Monitor = require('../src/models/Monitor');
const CheckResult = require('../src/models/CheckResult');
const Incident = require('../src/models/Incident');
const Settings = require('../src/models/Settings');
async function seed() {
  if (await Monitor.countDocuments()) { console.log('Workspace already contains monitors; skipping demo seed.'); return; }
  const now = Date.now(), MIN = 60000, DAY = 86400000;
  const rows = [
    ['JSONPlaceholder – Posts','https://jsonplaceholder.typicode.com/posts','GET','up',300,182,1000,'200-299','"userId"'],
    ['GitHub REST API','https://api.github.com/zen','GET','up',900,214,1500,'200',''],
    ['Orders Service','https://api.shopfront.example/orders/health','GET','down',60,390,800,'200','"status":"ok"'],
    ['Weather API','https://api.weather.example/v1/current?city=Delhi','GET','degraded',300,1240,1000,'200','"temp"'],
    ['Webhook Receiver','https://hooks.example.com/ingest','POST','up',600,96,500,'200-299',''],
    ['Company Website','https://www.example.com','GET','up',300,128,2000,'200',''],
    ['Legacy Reports API','https://reports.old.example.com/v1/ping','GET','up',1800,600,3000,'200',''],
  ];
  for (const [idx,row] of rows.entries()) {
    const [name,url,method,status,intervalSec,base,maxResponseMs,expectedStatus,bodyContains] = row;
    const paused=idx===6;
    const m=await Monitor.create({name,url,method,status,paused,intervalSec,timeoutMs:10000,headers:[],body:method==='POST'?'{}':'',rules:{expectedStatus,maxResponseMs,bodyContains,failuresToOpen:3},lastCheckedAt:new Date(now-2*MIN),lastResponseMs:base,lastStatusCode:status==='down'?503:200,lastReason:status==='down'?'Expected 200, got 503':status==='degraded'?'Response time exceeds threshold':'All rules passed',consecutiveFailures:status==='down'?3:0,failingSince:status==='down'?new Date(now-22*MIN):null,nextCheckAt:new Date(now+5*MIN)});
    const checks=[];
    for(let i=0;i<96;i++) {
      const fail=idx===2&&i>=93;
      const ms=Math.round(base*(.86+((i*17+idx*7)%31)/100));
      checks.push({monitor:m._id,checkedAt:new Date(now-(96-i)*15*MIN),status:fail?'down':status==='degraded'?'degraded':'up',statusCode:fail?503:200,responseTimeMs:ms,errorType:fail?'http_5xx':null,reason:fail?'Expected 200, got 503':status==='degraded'?`Response time ${ms} ms exceeds ${maxResponseMs} ms`:'All rules passed'});
    }
    for(let i=1;i<30;i++)checks.push({monitor:m._id,checkedAt:new Date(now-i*DAY-10*MIN),status:'up',statusCode:200,responseTimeMs:base,reason:'All rules passed'});
    if(!paused)await CheckResult.insertMany(checks);
    if(idx===2)await Incident.create({monitor:m._id,startedAt:new Date(now-22*MIN),cause:'HTTP 503 Service Unavailable',errorType:'http_5xx'});
    if([2,3,4].includes(idx))await Incident.create({monitor:m._id,startedAt:new Date(now-(idx+1)*DAY-38*MIN),resolvedAt:new Date(now-(idx+1)*DAY),open:false,cause:idx===2?'HTTP 500':idx===3?'Slow response (> 1000 ms)':'DNS lookup failed',errorType:idx===2?'http_5xx':'dns'});
  }
  await Settings.updateOne({key:'default'},{$setOnInsert:{key:'default'}},{upsert:true});
  console.log('Added 7 sample monitors with generated history. Scheduled checks will use real HTTP requests.');
}
if(require.main===module){require('../src/config');mongoose.connect(process.env.MONGO_URI||'mongodb://127.0.0.1:27017/api-health-monitor').then(seed).then(()=>mongoose.disconnect()).catch(e=>{console.error(e.message);process.exit(1);});}
module.exports={seed};
