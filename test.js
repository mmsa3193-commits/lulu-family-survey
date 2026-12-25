import {localEnv} from './local.js'
import worker from './dist/server/index.js'
import assert from 'node:assert/strict'
const env=localEnv(),base='https://example.invalid'
env.ADMIN_PIN=crypto.randomUUID()
const call=(path,data,extra={})=>worker.fetch(new Request(base+path,{headers:{origin:base,'content-type':'application/json',...extra},...(data?{method:'POST',body:JSON.stringify(data)}:{})}),env)
for(const a of [{0:2,6:1},{0:1,1:0,2:1,3:1,4:0}]){let id=crypto.randomUUID();for(let i=0;i<2;i++)assert.equal((await call('/submit',{a,id})).status,200)}
let auth={'oai-authenticated-user-id':'local','oai-authenticated-user-email':env.ADMIN_EMAIL}
assert.equal((await call('/results',{pin:env.ADMIN_PIN})).status,401)
assert.equal((await call('/results',{pin:'wrong'},auth)).status,422)
assert.equal((await (await call('/results',{pin:env.ADMIN_PIN},auth)).json()).length,2)
for(const file of ['welcome.mp3','exam-v1.mp4'])assert.equal((await call('/'+file,null,{range:'bytes=0-3'})).status,206)
let page=await (await call('/')).text()
assert(page.includes('إرسال الإجابات')&&page.includes('helpLulu'))
new Function(page.split('<script>')[1].split('</script>')[0])
console.log('Passed')
