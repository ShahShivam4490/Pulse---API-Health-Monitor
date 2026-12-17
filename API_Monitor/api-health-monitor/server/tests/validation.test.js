const { monitor,settings } = require('../src/validation');
const base={name:'API',url:'https://example.com/health'};
test('safe defaults for a new monitor',()=>expect(monitor.parse(base)).toMatchObject({method:'GET',intervalSec:300,rules:{expectedStatus:'200-299',failuresToOpen:3}}));
test.each([{url:'file:///etc/passwd'},{url:'https://user:pass@example.com'},{name:' '},{intervalSec:0},{timeoutMs:60000},{rules:{expectedStatus:'oops'}},{headers:[{key:'X-Test',value:'value\r\nInjected: true'}]},{headers:[{key:'bad key',value:'test'}]},{status:'up'}])('reject invalid configuration %j',overrides=>expect(monitor.safeParse({...base,...overrides}).success).toBe(false));
test('settings reject arbitrary retention and invalid webhook schemes',()=>{expect(settings.safeParse({retentionDays:31}).success).toBe(false);expect(settings.safeParse({webhookUrl:'ftp://example.com'}).success).toBe(false);expect(settings.safeParse({retentionDays:30,webhookUrl:''}).success).toBe(true);});
