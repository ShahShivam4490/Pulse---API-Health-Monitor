const {isPrivateIp,assertPublicUrl}=require('../src/services/urlGuard');
beforeEach(()=>{delete process.env.ALLOW_PRIVATE_TARGETS;});
test.each(['127.0.0.1','10.0.0.1','172.16.1.2','172.31.255.1','192.168.1.1','169.254.169.254','100.64.1.1','224.0.0.1','::1','::','fc00::1','fe80::1','::ffff:127.0.0.1'])('block private/reserved %s',ip=>expect(isPrivateIp(ip)).toBe(true));
test.each(['8.8.8.8','1.1.1.1','172.32.0.1','2606:4700:4700::1111'])('accept public %s',ip=>expect(isPrivateIp(ip)).toBe(false));
test.each(['http://localhost','http://127.0.0.1','http://[::1]','http://0x7f000001','http://2130706433','file:///etc/passwd','http://service.internal'])('reject unsafe URL %s',url=>expect(assertPublicUrl(url)).rejects.toThrow());
