const {resolveValue,resolveHeaders}=require('../src/services/envSecrets');
const {monitor,settings}=require('../src/validation');
afterEach(()=>{delete process.env.PULSE_TEST_SECRET;});
test('resolve secret references only on the server',()=>{process.env.PULSE_TEST_SECRET='private-test-value';expect(resolveValue('Bearer {{PULSE_TEST_SECRET}}')).toBe('Bearer private-test-value');expect(resolveHeaders([{key:'Authorization',value:'Bearer {{PULSE_TEST_SECRET}}'}])).toEqual([{key:'Authorization',value:'Bearer private-test-value'}]);});
test('missing secrets name the variable without exposing values',()=>expect(()=>resolveValue('{{PULSE_TEST_SECRET}}')).toThrow('Set PULSE_TEST_SECRET in server/.env'));
test('sensitive headers cannot store raw credentials',()=>{const base={name:'API',url:'https://example.com'};expect(monitor.safeParse({...base,headers:[{key:'Authorization',value:'Bearer raw-secret'}]}).success).toBe(false);expect(monitor.safeParse({...base,headers:[{key:'Authorization',value:'Bearer {{PULSE_TEST_SECRET}}'}]}).success).toBe(true);});
test('webhook settings contain references rather than credential-bearing URLs',()=>{expect(settings.safeParse({webhookUrl:'{{ALERT_WEBHOOK_URL}}'}).success).toBe(true);expect(settings.safeParse({webhookUrl:'https://hooks.example.com/secret'}).success).toBe(false);});
