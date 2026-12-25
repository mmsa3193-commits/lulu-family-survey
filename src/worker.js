export default {async fetch(req,env){
const path=new URL(req.url).pathname
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}})
if(path==='/lulu.jpg')return new Response(Uint8Array.from(atob("@lulu.jpg@"),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=86400'}})
if(path==='/')return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})
if(path==='/welcome.mp3'||path==='/exam-v1.mp4'){
 const data=atob(path==='/welcome.mp3'?'@welcome.mp3@':'@exam-v1.mp4@'),len=data.length,range=req.headers.get('range')
 const m=range&&/^bytes=(\d*)-(\d*)$/.exec(range)
 let a=0,b=len-1
 if(m){a=m[1]?Number(m[1]):Math.max(0,len-Number(m[2]));if(m[1]&&m[2])b=Math.min(b,Number(m[2]))}
 if(a>b)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+len}})
 const headers={'Content-Type':path==='/welcome.mp3'?'audio/mpeg':'video/mp4','Accept-Ranges':'bytes','Content-Length':String(b-a+1),'Cache-Control':'public,max-age=86400'}
 if(m)headers['Content-Range']='bytes '+a+'-'+b+'/'+len
 let bytes=null
 if(req.method!=='HEAD'){bytes=new Uint8Array(b-a+1);for(let i=0;i<bytes.length;i++)bytes[i]=data.charCodeAt(i+a)}
 return new Response(bytes,{status:m?206:200,headers})
}
if(path==='/results'){
 if(!env.TRUST_SITES_IDENTITY || env.TRUST_SITES_IDENTITY!=='yes'||!env.ADMIN_EMAIL||!req.headers.get('oai-authenticated-user-id'))return json({},401)
 if(req.headers.get('oai-authenticated-user-email')?.toLowerCase()!==env.ADMIN_EMAIL.toLowerCase())return json({},403)
}
if(path==='/results'&&req.method==='POST'){
 if(req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('application/json'))return json({},403)
 const v=await req.json().catch(()=>null)
 if(!env.ADMIN_PIN||v?.pin!==env.ADMIN_PIN)return json({},422)
 const rows=await env.DB.prepare('SELECT answers FROM feedback WHERE trial=1 ORDER BY created DESC').all()
 return json(rows.results.map(x=>JSON.parse(x.answers)))
}
if(path!=='/submit'||req.method!=='POST')return json({},404)
if(req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('application/json'))return json({},403)
let data=await req.json().catch(()=>null),a=data?.a,id=data?.id
if(!a||typeof id!=='string'||!/^[-a-f0-9]{36}$/.test(id))return json({},400)
let clean={},limits=[3,3,4,4,5,0,4]
for(let k of a[0]===2?[0,6]:[0,1,2,3,4]){
 if(!Number.isInteger(a[k])||a[k]<0||a[k]>=limits[k])return json({},400)
 clean[k]=a[k]
}
if(typeof a[5]==='string')clean[5]=a[5].trim().slice(0,300)
let result=await env.DB.prepare('INSERT INTO feedback(id,answers,trial) VALUES (?,?,1) ON CONFLICT(id) DO NOTHING').bind(id,JSON.stringify(clean)).run()
return json({saved:result.success},result.success?200:500)
}}
