import http from 'node:http'
import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from './dist/server/index.js'
import {Readable} from 'node:stream'
export function localEnv(){
 const db=new DatabaseSync(':memory:')
 db.exec(fs.readFileSync('drizzle/0000_feedback.sql','utf8'))
 return {DB:{prepare(sql){return {bind(...args){return {run(){db.prepare(sql).run(...args);return {success:true}}}},all(){return {results:db.prepare(sql).all()}}}}},ADMIN_PIN:process.env.ADMIN_PIN,ADMIN_EMAIL:'owner@example.invalid',TRUST_SITES_IDENTITY:'yes'}
}
if(process.argv[1].endsWith('local.js')){
 const base='http://127.0.0.1:4173',env=localEnv()
 http.createServer(async(req,res)=>{
 try{
 if(req.headers.host!=='127.0.0.1:4173'){res.writeHead(403);return res.end()}
 const headers=new Headers(req.headers)
 headers.set('oai-authenticated-user-id','local')
 headers.set('oai-authenticated-user-email',env.ADMIN_EMAIL)
 const r=await worker.fetch(new Request(base+req.url,{headers,method:req.method,...(req.method==='POST'?{body:req,duplex:'half'}:{})}),env)
 res.writeHead(r.status,Object.fromEntries(r.headers));if(r.body)Readable.fromWeb(r.body).pipe(res);else res.end()
 }catch{res.writeHead(500);res.end()}
 }).listen(4173,'127.0.0.1',()=>console.log(base))
}
