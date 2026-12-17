/** Browser-only sample workspace. No network calls or credentials are used. */
const KEY='pulse-sample-workspace-v1', MIN=60000,DAY=86400000;
const items=[
 ['JSONPlaceholder – Posts','https://jsonplaceholder.typicode.com/posts','up',300,182,1000,'GET'],
 ['GitHub REST API','https://api.github.com/zen','up',900,214,1500,'GET'],
 ['Orders Service','https://api.shopfront.example/orders/health','down',60,390,800,'GET'],
 ['Weather API','https://api.weather.example/v1/current?city=Delhi','degraded',300,1240,1000,'GET'],
 ['Webhook Receiver','https://hooks.example.com/ingest','up',600,96,500,'POST'],
 ['Company Website','https://www.example.com','up',300,128,2000,'GET'],
 ['Legacy Reports API','https://reports.old.example.com/v1/ping','paused',1800,600,3000,'GET'],
];
const iso=t=>new Date(t).toISOString();
function initial(){const now=Date.now();const monitors=items.map(([name,url,status,intervalSec,base,maxResponseMs,method],i)=>({id:String(i+1).padStart(24,'0'),name,url,status,paused:status==='paused',method,intervalSec,timeoutMs:10000,headers:i===0?[{key:'Accept',value:'application/json'}]:[],body:method==='POST'?'{}':'',rules:{expectedStatus:'200-299',maxResponseMs,bodyContains:i===0?'"userId"':'',failuresToOpen:3},lastCheckedAt:iso(now-(i+1)*MIN),lastResponseMs:base,lastStatusCode:status==='down'?503:200,lastReason:status==='down'?'Expected 200, got 503':status==='degraded'?'Response time exceeds threshold':'All rules passed',createdAt:iso(now-30*DAY),base,uptime24h:status==='down'?96.8:status==='degraded'?99.6:status==='paused'?null:100,avgMs24h:status==='down'||status==='paused'?null:base}));const incidents=[{id:'inc1',monitor:{id:monitors[2].id,name:monitors[2].name},status:'open',startedAt:iso(now-22*MIN),resolvedAt:null,cause:'HTTP 503 Service Unavailable'},{id:'inc2',monitor:{id:monitors[3].id,name:monitors[3].name},status:'resolved',startedAt:iso(now-DAY-15*MIN),resolvedAt:iso(now-DAY),cause:'Slow response (> 1000 ms)'},{id:'inc3',monitor:{id:monitors[2].id,name:monitors[2].name},status:'resolved',startedAt:iso(now-3*DAY-38*MIN),resolvedAt:iso(now-3*DAY),cause:'HTTP 500'},{id:'inc4',monitor:{id:monitors[4].id,name:monitors[4].name},status:'resolved',startedAt:iso(now-5*DAY-10*MIN),resolvedAt:iso(now-5*DAY),cause:'DNS lookup failed'}];return {monitors,incidents,settings:{webhookUrl:'',notifyOnOpen:true,notifyOnRecovery:true,notifyOnDegraded:false,defaultIntervalSec:300,defaultMaxResponseMs:1000,retentionDays:90}};}
let memory;
function load(){if(memory)return memory;try{memory=JSON.parse(localStorage.getItem(KEY))||initial();}catch{memory=initial();}return memory;}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(memory));}catch{}}
function points(m,count=48,range=DAY){if(m.status==='pending')return [];return Array.from({length:count},(_,i)=>({t:Date.now()-range+(i+1)*range/count,ms:m.status==='down'&&i>count-4?null:Math.round((m.base||150)*(.8+((i*13+17)%40)/100))}));}
const incidentDTO=i=>({...i,durationMs:new Date(i.resolvedAt||Date.now())-new Date(i.startedAt)});
const fail=message=>{throw new Error(message);};
export async function demoApi(path,options={}){
  const db=load(), url=new URL(path,'http://sample.local'),parts=url.pathname.split('/').filter(Boolean),method=options.method||'GET',body=options.body?JSON.parse(options.body):{};
  const monitor=db.monitors.find(m=>m.id===parts[1]);let result;
  if(parts[0]==='overview'){
    const counts={total:db.monitors.length,up:0,down:0,degraded:0,paused:0,pending:0};db.monitors.forEach(m=>counts[m.status]++);
    const active=db.monitors.filter(m=>m.uptime24h!=null&&!m.paused),times=active.filter(m=>m.avgMs24h!=null);
    result={counts,uptime24h:active.length?Math.round(active.reduce((n,m)=>n+m.uptime24h,0)/active.length*100)/100:null,uptimeDelta:null,avgMs24h:times.length?Math.round(times.reduce((n,m)=>n+m.avgMs24h,0)/times.length):null,avgMsDelta:null,openIncidents:db.incidents.filter(i=>i.status==='open').length,incidents30d:db.incidents.length,series:db.monitors.length?points({base:312,status:'up'}):[]};
  } else if(parts[0]==='settings'){if(method==='PUT')Object.assign(db.settings,body);result=db.settings;
  } else if(parts[0]==='incidents'){result=db.incidents.filter(i=>(!url.searchParams.get('status')||i.status===url.searchParams.get('status'))&&(!url.searchParams.get('monitorId')||i.monitor.id===url.searchParams.get('monitorId'))).map(incidentDTO);
  } else if(parts[0]==='test-request'){
    if(!/^https?:\/\//.test(body.url))fail('Use a valid HTTP(S) URL');
    result={status:'up',statusCode:200,responseTimeMs:164,checks:[{name:'Simulated request — no HTTP request was sent',passed:true,detail:'Run the full app for real health checks.'}]};
  } else if(parts[0]==='monitors'){
    if(parts.length===1){if(method==='POST'){if(!body.name?.trim()||!/^https?:\/\//.test(body.url))fail('Enter a name and valid HTTP(S) URL');const created={...body,id:Date.now().toString(16).padStart(24,'0'),status:'pending',paused:false,createdAt:iso(Date.now()),lastCheckedAt:null,uptime24h:null,avgMs24h:null,base:150};db.monitors.unshift(created);result=created;}else result=db.monitors.map(m=>({...m,spark:points(m)}));
    }else{if(!monitor)fail('Monitor not found');if(parts.length===2){if(method==='DELETE'){db.monitors=db.monitors.filter(m=>m.id!==monitor.id);db.incidents=db.incidents.filter(i=>i.monitor.id!==monitor.id);result=null;}else if(method==='PUT'){Object.assign(monitor,body);result=monitor;}else result=monitor;
    }else if(parts[2]==='pause'){monitor.paused=body.paused;monitor.status=body.paused?'paused':'pending';result=monitor;
    }else if(parts[2]==='check'){if(monitor.paused)fail('Resume this monitor before running a check');monitor.status='up';monitor.lastCheckedAt=iso(Date.now());monitor.lastStatusCode=200;monitor.lastResponseMs=164;monitor.avgMs24h=164;monitor.uptime24h=100;monitor.lastReason='Sample check — no HTTP request was sent';db.incidents.forEach(i=>{if(i.monitor.id===monitor.id&&i.status==='open'){i.status='resolved';i.resolvedAt=iso(Date.now());}});result={status:'up'};
    }else if(parts[2]==='series'){const range=url.searchParams.get('range');result={points:points(monitor,48,range==='1h'?3600000:range==='7d'?7*DAY:DAY)};
    }else if(parts[2]==='stats'){result={uptime24h:monitor.uptime24h,uptime30d:monitor.uptime24h==null?null:99.31,avgMs24h:monitor.avgMs24h,p95Ms24h:monitor.avgMs24h==null?null:Math.round(monitor.avgMs24h*1.7),checks24h:monitor.status==='pending'?0:Math.round(DAY/(monitor.intervalSec*1000)),failed24h:monitor.status==='down'?3:0,errorsByType:monitor.status==='down'?{http_5xx:14,timeout:3,connection:1}:{},daily:Array.from({length:90},(_,i)=>({date:iso(Date.now()-(89-i)*DAY).slice(0,10),status:i<30?'none':monitor.status==='down'&&i===89?'down':monitor.status==='degraded'&&i===89?'degraded':'up',uptime:i<30?null:100}))};
    }else if(parts[2]==='checks'){result=monitor.status==='pending'?[]:Array.from({length:6},(_,i)=>({_id:`sample-${i}`,checkedAt:iso(Date.now()-i*monitor.intervalSec*1000),status:monitor.status==='down'&&i<3?'down':monitor.status==='degraded'?'degraded':'up',statusCode:monitor.status==='down'&&i<3?503:200,responseTimeMs:Math.round((monitor.base||150)*(.9+i*.04)),reason:monitor.status==='down'&&i<3?'Expected 200, got 503':monitor.status==='degraded'?'Over response time threshold':'All rules passed'}));}
    }
  }
  persist();return structuredClone(result);
}
