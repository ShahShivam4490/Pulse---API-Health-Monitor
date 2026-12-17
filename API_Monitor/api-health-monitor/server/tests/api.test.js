/** Exercise Express routing and validation without opening a listening socket. */
const http = require('http');
const { Duplex } = require('stream');
const app = require('../src/app');
const monitorService = require('../src/services/monitorService');
const overviewService = require('../src/services/overviewService');

function inject(method, url, payload, headers = {}) {
  return new Promise((resolve, reject) => {
    const socket = new Duplex({ read() {}, write(chunk, encoding, next) { next(); } });
    socket.remoteAddress='127.0.0.1';
    const req = new http.IncomingMessage(socket);
    const body = payload === undefined ? '' : JSON.stringify(payload);
    req.method=method;req.url=url;req.headers={host:'localhost:5000', ...(body?{'content-type':'application/json','content-length':Buffer.byteLength(body)}:{}), ...headers};
    const res = new http.ServerResponse(req);
    const chunks=[];
    res.write = chunk => { chunks.push(Buffer.from(chunk));return true; };
    res.end = chunk => {if(chunk)chunks.push(Buffer.from(chunk));const text=Buffer.concat(chunks).toString();socket.destroy();resolve({status:res.statusCode,body:text?JSON.parse(text):null});};
    app.handle(req,res,reject);
    if(body)req.push(body);req.push(null);
  });
}
afterEach(()=>jest.restoreAllMocks());
test('invalid IDs return structured 400 without reaching database',async()=>expect(await inject('GET','/api/monitors/not-an-id')).toMatchObject({status:400,body:{error:'Invalid monitor ID'}}));
test('invalid monitor inputs are rejected before persistence',async()=>expect(await inject('POST','/api/monitors',{name:'',url:'ftp://example.com'})).toMatchObject({status:400,body:{error:expect.any(String)}}));
test('unknown fields cannot set monitor runtime state',async()=>expect(await inject('POST','/api/monitors',{name:'API',url:'https://example.com',status:'up'})).toMatchObject({status:400}));
test('pause requires a boolean',async()=>expect(await inject('PATCH','/api/monitors/507f1f77bcf86cd799439011/pause',{paused:'true'})).toMatchObject({status:400}));
test('invalid series range rejected',async()=>expect(await inject('GET','/api/monitors/507f1f77bcf86cd799439011/series?range=all')).toMatchObject({status:400}));
test('invalid check limit rejected',async()=>expect(await inject('GET','/api/monitors/507f1f77bcf86cd799439011/checks?limit=99999')).toMatchObject({status:400}));
test('unknown routes return JSON 404',async()=>expect(await inject('GET','/api/unknown')).toMatchObject({status:404,body:{error:'Route not found'}}));
test('cross-origin mutations rejected',async()=>expect(await inject('POST','/api/monitors',{name:'Test',url:'https://example.com'},{origin:'https://untrusted.example'})).toMatchObject({status:403}));
test('a valid monitor is normalized and returns 201',async()=>{const spy=jest.spyOn(monitorService,'createMonitor').mockResolvedValue({id:'507f1f77bcf86cd799439011',name:'Test'});const r=await inject('POST','/api/monitors',{name:' Test ',url:'https://example.com'});expect(r.status).toBe(201);expect(spy).toHaveBeenCalledWith(expect.objectContaining({name:'Test',intervalSec:300,rules:expect.objectContaining({failuresToOpen:3})}));});
test('private targets rejected in test-request before network access',async()=>expect(await inject('POST','/api/test-request',{name:'Test',url:'http://127.0.0.1'})).toMatchObject({status:400}));
