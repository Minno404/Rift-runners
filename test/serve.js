const http=require('http'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
module.exports=()=>new Promise(ok=>{const s=http.createServer((q,r)=>{const f=path.join(root,q.url==='/'?'index.html':q.url.split('?')[0]);fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html'});r.end(d)})}).listen(0,()=>ok({url:'http://localhost:'+s.address().port,close:()=>s.close()}))});
module.exports.args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
