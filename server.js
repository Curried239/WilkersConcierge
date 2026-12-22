const http = require('node:http')
const fs = require('node:fs')
const key = process.env.OPENAI_API_KEY
const localModel='qwen2.5:1.5b'
const local='http://127.0.0.1:11434'
async function available(){
  if(key)return true
  try{
    const r=await fetch(local+'/api/tags',{signal:AbortSignal.timeout(2500)})
    return (await r.json()).models.some(m=>m.name===localModel)
  }catch{return false}
}
const files = {'/style.css':'style.css','/alpine.jpg':'alpine.jpg','/':'index.html','/app.js':'app.js','/lake.svg':'lake.svg'}
http.createServer(async (req,res)=>{
  const json=(status,obj)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(obj))
  if(req.method==='GET' && Object.hasOwn(files,req.url)){
    res.setHeader('Content-Type',({'/style.css':'text/css','/alpine.jpg':'image/jpeg','/':'text/html; charset=utf-8','/app.js':'text/javascript','/lake.svg':'image/svg+xml'})[req.url])
    return res.end(fs.readFileSync(require('path').join(__dirname,files[req.url])))
  }
  if(req.url==='/mode') return json(200,{live:await available(),provider:key?'OpenAI':'Local AI'})
  if(req.url!=='/chat'||req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json') return json(404,{})
  if(!await available()) return json(503,{})
  try{
    let body=''
    req.setEncoding('utf8')
    for await(const chunk of req){body+=chunk;if(body.length>64000)return json(413,{})}
    const messages=JSON.parse(body)
    if(!Array.isArray(messages)||!messages.every(m=>['user','assistant'].includes(m.role)&&typeof m.content==='string'))return json(400,{})
    const response=await fetch((key?'https://api.openai.com':local)+'/v1/chat/completions',{
      method:'POST',headers:{Authorization:'Bearer '+(key||'local'),'Content-Type':'application/json'},
      body:JSON.stringify({model:key?(process.env.OPENAI_MODEL||'gpt-4o-mini'):localModel,max_tokens:260,temperature:0.45,messages:[
        {role:'system',content:'You are the Wilkers luxury travel concierge. Today is '+new Date().toISOString().slice(0,10)+'. Offer tailored hotel, air, villa, transfer and itinerary ideas. Answer the latest question directly. Remember earlier preferences and apply corrections. Never ask again for details already given. Suggest one or two specific options and explain why. Ask at most one relevant question. Respond in under 90 words. Use concise plain text. No live inventory, pricing, reservations or sending requests. Never imply actions taken. Do not request payment or passport details. Users can save a draft locally via Save trip.'},
        ...messages.slice(-20).map(({role,content})=>({role,content}))]}),signal:AbortSignal.timeout(120000)})
    const reply=(await response.json()).choices?.[0]?.message.content
    if(!reply)throw Error()
    json(200,{reply})
  }catch{json(502,{})}
}).listen(Number(process.env.PORT)||4173,'127.0.0.1',function(){console.log('http://127.0.0.1:'+this.address().port)})

