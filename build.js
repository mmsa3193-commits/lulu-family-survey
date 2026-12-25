import fs from 'node:fs'
const read=p=>fs.readFileSync('src/'+p,'utf8')
const embed=s=>s.replace(/@([\w.-]+\.(?:jpg|mp3|mp4))@/g,(_,file)=>fs.readFileSync('media/'+file).toString('base64'))
let html=embed(read('index.html').replace('@style.css@',()=>read('style.css')).replace('@survey.js@',()=>read('survey.js')))
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js','const html='+JSON.stringify(html)+';\n'+embed(read('worker.js')))
