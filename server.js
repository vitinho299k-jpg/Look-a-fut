const c=require('crypto'),z=require('zlib'),e=process.env,n=+e.APP_N||0;let s='',bad=[];
for(let i=1;i<=n;i++){const p=e['APP_'+i]||'';if(c.createHash('sha1').update(p).digest('hex').slice(0,8)!==e['APP_H'+i])bad.push(i);s+=p}
if(bad.length||!n){console.log('ERRO partes:',bad.join(',')||'nenhuma');process.exit(1)}
const d=JSON.parse(z.brotliDecompressSync(Buffer.from(s,'base64')));
global.APP_HTML=d.html;new Function('require','__dirname',d.server)(require,__dirname);
