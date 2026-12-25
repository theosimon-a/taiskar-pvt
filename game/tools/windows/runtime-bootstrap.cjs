'use strict';
const net=require('node:net');
const token=process.env.SCAR_DESKTOP_START||'';
const pipeName=process.env.TAISKAR_RUNTIME_SHUTDOWN||'';
if(!/^[0-9a-f]{48}$/.test(token)||!pipeName)process.exit(30);
let app;let control;let stopping=false;
try{app=require('../rave-server.cjs').nativeDesktop(token);}catch(_){process.exit(31);}
app.server.on('error',()=>process.exit(32));
control=net.createServer(socket=>{
  let data='';socket.on('data',chunk=>{data+=chunk.toString('utf8');if(!stopping&&data.includes('STOP')){stopping=true;socket.end('OK');control.close(()=>{});app.server.close(()=>process.exit(0));}});
  socket.on('error',()=>{});
});
control.on('error',()=>process.exit(33));
app.server.listen(app.port,'127.0.0.1',()=>{
  control.listen(pipeName,()=>process.stdout.write('PVT_RUNTIME_READY '+app.origin+'\n'));
});