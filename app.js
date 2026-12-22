const $=s=>document.querySelector(s)
const input=$('textarea'), log=$('article'), note=$('#notice'), modal=$('dialog')
let historyItems=[],live=false,id=null,voice=false,busy=false,listener
const ready=fetch('/mode').then(r=>r.json()).then(data=>{
 live=data.live
 if(live)$('#mode').textContent=data.provider+' concierge'
}).catch(()=>{})
const options=[
 ['Luxury hotels','M2 19V6m0 10h20v3m0-3v-5H10v5M6 10a2 2 0 1 0 .01 0','Find a luxury hotel'],
 ['Flights','M21 3Q19 1 14 7L3 5 1 7l10 5-5 6-4-1-1 1 5 4 2-1 6-6 4 8 2-2-3-10Q23 5 21 3Z','Arrange a flight'],
 ['Private villas','M2 11 12 3l10 8M5 9v12h14V9M10 21v-8h4v8','Find a private villa'],
 ['Plan a trip','M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16M15 5v16','Plan a bespoke trip']
]
for(const [name,path,prompt] of options){
 const b=document.createElement('button')
 b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'+name
 b.onclick=()=>{input.value=prompt;$('form').requestSubmit()}
 $('#choices').append(b)
}
function render(){
 const active=!!historyItems.length
 document.body.classList.toggle('active',active)
 log.hidden=$('#save').hidden=!active
 $('#choices').style.display=active?'none':''
 log.replaceChildren()
 for(const {role,content} of historyItems){
  const p=document.createElement('p')
  p.className=role
  p.textContent=role==='assistant'?content.replaceAll('**',''):content
  log.append(p)
 }
 log.scrollTop=log.scrollHeight
}
function demo(){
 const requests=historyItems.filter(m=>m.role==='user')
 const travel=/flight|fly|airline/i.test(requests[0].content)
 const questions=[travel?'Where will you fly from and to?':'Which destination or region do you have in mind?',
 'What dates and how many travelers should I plan for?',
 travel?'Which cabin, departure time and airline do you prefer?':'What would make this stay special? Mention any preferred amenities, transfers and budget.']
 return questions[requests.length-1]||'Your draft includes the following requests. Use Save trip to keep them on this device.\n\n'+requests.map(m=>'• '+m.content).join('\n')
}
input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('form').requestSubmit()}}
$('form').onsubmit=async e=>{
 e.preventDefault()
 if(busy||!input.value.trim())return
 busy=true
 listener?.abort()
 historyItems.push({role:'user',content:input.value.trim()})
 input.value=''
 render()
 note.textContent='Thinking…'
 document.querySelectorAll('button').forEach(b=>b.disabled=true)
 try{
  await ready
  let reply
  if(live){
   const r=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(historyItems.slice(-20))})
   reply=(await r.json()).reply
   if(!reply)throw Error()
  }else reply=demo()
  historyItems.push({role:'assistant',content:reply})
  note.textContent=''
  if(voice){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(reply))}
 }catch{
  input.value=historyItems.pop().content
  note.textContent='Unable to connect. Check the server and try again.'
 }finally{
  busy=false
  document.querySelectorAll('button').forEach(b=>b.disabled=false)
  render()
 }
}
function reset(items=[],key=null){
 listener?.abort()
 window.speechSynthesis?.cancel()
 historyItems=items
 id=key
 input.value=note.textContent=''
 modal.close()
 render()
 input.focus()
}
$('#fresh').onclick=()=>reset()
const read=()=>JSON.parse(localStorage.getItem('wilkers')||'{}')
$('#save').onclick=()=>{
 try{
  const trips=read()
  id??=crypto.randomUUID()
  trips[id]=historyItems
  localStorage.setItem('wilkers',JSON.stringify(trips))
  note.textContent='Draft saved in My trips on this device.'
 }catch{note.textContent='Could not save. Check browser storage.'}
}
$('#trips').onclick=()=>{
 const list=$('aside')
 list.textContent='No saved trips yet.'
 try{
  const trips=read()
  if(Object.keys(trips).length)list.replaceChildren()
  for(const [key,items] of Object.entries(trips)){
   const row=document.createElement('div'),open=document.createElement('button'),del=document.createElement('button')
   row.className='row'
   open.textContent=items.filter(m=>m.role==='user').map(m=>m.content).join(' · ').slice(0,85)
   open.onclick=()=>reset(items,key)
   del.textContent='Delete'
   del.onclick=()=>{
    if(!confirm('Delete this saved draft?'))return
    const current=read()
    delete current[key]
    localStorage.setItem('wilkers',JSON.stringify(current))
    row.remove()
    if(key===id)id=null
   }
   row.append(open,del)
   list.append(row)
  }
 }catch{list.textContent='Browser storage unavailable.'}
 modal.showModal()
}
$('#sound').onclick=()=>{
 if(!window.speechSynthesis){note.textContent='Speech playback unavailable.';return}
 voice=!voice
 $('#sound').setAttribute('aria-pressed',voice)
 speechSynthesis.cancel()
 note.textContent=voice?'Spoken replies on. Microphone messages send automatically.':'Spoken replies off'
}
$('#mic').onclick=()=>{
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Recognition){note.textContent='Voice input unavailable in this browser. Please type your request.';return}
 if(listener){listener.stop();return}
 window.speechSynthesis?.cancel()
 listener=new Recognition()
 listener.lang='en-US'
 listener.onresult=e=>{input.value=(input.value+' '+e.results[0][0].transcript).trim();if(voice){$('form').requestSubmit()}else note.textContent='Review your message and press send.'}
 listener.onerror=e=>{if(e.error!=='aborted')note.textContent='Voice input failed. Check microphone access or type instead.'}
 listener.onend=()=>{listener=null;$('#mic').setAttribute('aria-pressed',false);if(note.textContent==='Listening…')note.textContent=''}
 listener.start()
 $('#mic').setAttribute('aria-pressed',true)
 note.textContent='Listening…'
}

