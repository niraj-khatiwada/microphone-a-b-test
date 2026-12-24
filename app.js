import {matchGains} from './loudness.mjs'
const $=s=>document.querySelector(s)
const record=$('#record'), play=$('#play'), seek=$('#seek'), status=$('#status')
const micIcon='M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v3M9 21h6'
const cards=['A','B'].map(letter=>{
  const card=document.createElement('article')
  card.innerHTML='<button class="listen"><span class="badge">'+letter+'</span><span class="name">Microphone</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+micIcon+'"/></svg></button><select aria-label="Input '+letter+'"><option value="">Choose after allowing access</option></select><div class="scope"><canvas></canvas></div><div class="row"><span></span><kbd>'+letter+'</kbd></div>'
  $('section').append(card)
  card.onclick=e=>{if(!e.target.closest('select')) choose(cards.indexOf(card))}
  return card
})
const menus=cards.map(c=>c.querySelector('select'))
const media=navigator.mediaDevices
let ctx,moduleReady,streams=[],sources=[],capture,chunks=[],peaks=[[],[]],frames=0
let busy=false,recording=false,buffer,player,gains=[],origin=0,selected=0,issue=''
function note(message,error=false){
  status.textContent=message
  status.classList.toggle('error',error)
}
const match=$('#match')
function volume(i){
  if(i!==selected) return 0
  return match.checked&&buffer?.adjustments?buffer.adjustments[i]:1
}
function showLevels(){
  const adjustments=buffer?.adjustments
  $('#levels').textContent=!match.checked?'Original levels':
    !buffer?'Adjusts playback only':
    !adjustments?'Too quiet to match · Original levels':
    adjustments.map((gain,i)=>'AB'[i]+' '+(20*Math.log10(gain)).toFixed(1)+' dB').join('  ·  ')
}
match.onchange=()=>choose(selected)
function choose(index){
  showLevels()
  selected=index
  cards.forEach((c,i)=>{
    const active=i===index
    const name=c.querySelector('.name')
    name.textContent=name.title=menus[i].value?menus[i].selectedOptions[0].text:'Microphone'
    c.classList.toggle('active',active)
    c.querySelector('button').setAttribute('aria-pressed',active)
    c.querySelector('.row span').textContent=buffer&&buffer.names[i]!==menus[i].selectedOptions[0]?.text?'Recorded · '+buffer.names[i]:recording?'Recording':active?'Selected':'Click title to select'
    if(player) gains[i].gain.setTargetAtTime(volume(i),ctx.currentTime,.003)
  })
}
function update(){
  record.disabled=busy
  record.classList.toggle('stop',recording)
  record.textContent=busy?'Connecting…':recording?'Stop':'Record'
  menus.forEach(m=>m.disabled=busy||recording||!m.value)
  play.disabled=seek.disabled=busy||!buffer||recording
  play.setAttribute('aria-label',player?'Pause':'Play')
  play.querySelector('path').setAttribute('d',player?'M5 3h5v18H5ZM14 3h5v18h-5Z':'M6 3L21 12 6 21Z')
  choose(selected)
}
function draw(){
  cards.forEach((c,i)=>{
    const canvas=c.querySelector('canvas'), w=canvas.clientWidth,h=canvas.clientHeight
    canvas.width=w*2;canvas.height=h*2
    const g=canvas.getContext('2d')
    g.scale(2,2)
    g.fillStyle=getComputedStyle(c).color
    const n=Math.floor(w/5), list=peaks[i]
    for(let k=0;k<n;k++){
      let level=0
      const scale=recording?1:list.length/n
      const start=recording?list.length-n+k:k*scale
      for(let j=Math.floor(start);j<start+scale;j++) level=Math.max(level,list[j]||0)
      const size=Math.max(3,Math.min(h-8,level*h*2))
      g.globalAlpha=level?1:.6
      g.fillRect(k*5+2,(h-size)/2,3,size)
    }
  })
}
window.addEventListener('resize',draw)
async function devices(){
  const all=(await media.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.label&&d.deviceId&&!['default','communications'].includes(d.deviceId))
  const ids=menus.map(m=>m.value)
  menus.forEach((m,i)=>{
    m.replaceChildren(...all.map(d=>new Option(d.label,d.deviceId)))
    const wanted=all.find(d=>d.deviceId===ids[i]&&(!i||d.deviceId!==menus[0].value))||(i?all.find(d=>d.deviceId!==menus[0].value):all[0])
    if(wanted&&(!i||wanted.deviceId!==menus[0].value)) m.value=wanted.deviceId
    else m.add(new Option(all.length?'Connect another microphone':'Choose after allowing access','',true,true))
  })
  update()
  return all.length
}
menus.forEach((m,i)=>m.onchange=()=>{
  if(m.options.length<2||!menus[1-i].value) return
  if(m.value===menus[1-i].value) menus[1-i].value=[...m.options].find(o=>o.value!==m.value)?.value||''
  note(buffer?'New inputs apply to your next recording.':'Ready to record.')
  choose(selected)
})
const audio={autoGainControl:false,noiseSuppression:false,echoCancellation:false,channelCount:1}
function release(){
  sources.forEach(s=>s.disconnect())
  streams.forEach(s=>s.getTracks().forEach(t=>t.stop()))
  streams=[];sources=[]
  capture?.disconnect()
  capture=null
}
async function start(){
  pause()
  busy=true;update()
  note('Allow microphone access in your browser.')
  try{
    ctx??=new AudioContext()
    await ctx.resume()
    moduleReady??=ctx.audioWorklet?.addModule('capture.js').then(()=>true,()=>false)
    const worklet=await Promise.race([moduleReady,new Promise(resolve=>setTimeout(()=>resolve(false),900))])
    if(!menus[0].value){
      const probe=await media.getUserMedia({audio:true})
      try{await devices()}finally{probe.getTracks().forEach(t=>t.stop())}
    }else await devices()
    if(!menus[1].value||menus[0].value===menus[1].value)
      throw Error('Connect two different mics, then press Record again.')
    note('Opening both microphones…')
    for(const m of menus){
      const stream=await media.getUserMedia({audio:{...audio,deviceId:{exact:m.value}}})
      streams.push(stream)
    }
    const tracks=streams.map(s=>s.getAudioTracks()[0])
    const ids=tracks.map(t=>t.getSettings().deviceId)
    if((ids[0]&&ids[0]===ids[1])||tracks.some(t=>t.readyState==='ended'||t.muted))
      throw Error('Both mics must be available at once. Try a Chromium browser.')
    sources=streams.map(s=>ctx.createMediaStreamSource(s))
    if(worklet){
      capture=new AudioWorkletNode(ctx,'pair-recorder',{numberOfInputs:2,channelCount:1,channelCountMode:'explicit'})
      sources.forEach((s,i)=>s.connect(capture,0,i))
    }else{
      const merger=ctx.createChannelMerger(2)
      sources.forEach((s,i)=>s.connect(merger,0,i))
      capture=ctx.createScriptProcessor(2048,2,1)
      merger.connect(capture)
    }
    capture.connect(ctx.destination) // Worklet output stays silent.
    tracks.forEach(t=>t.onended=t.onmute=()=>{if(recording) stop('A microphone disconnected or muted.')})
    chunks=[];peaks=[[],[]];frames=0;issue='';buffer=null;seek.value=0
    const receive=data=>{
      if(!data) return finish()
      chunks.push(data);frames+=data[0].length
      data.forEach((channel,i)=>{
        let peak=0
        for(const sample of channel) peak=Math.max(peak,Math.abs(sample))
        peaks[i].push(peak)
      })
      draw();clock(frames/ctx.sampleRate)
      if(recording&&frames>=ctx.sampleRate*300) stop('Reached the 5-minute limit.')
    }
    if(worklet) capture.port.onmessage=e=>receive(e.data)
    else capture.onaudioprocess=e=>{
      if(recording) receive([0,1].map(i=>e.inputBuffer.getChannelData(i).slice()))
    }
    recording=true
    note('Recording both mics · Stop when you’re done.')
    draw();clock(0)
  }catch(e){
    release()
    note(e.name==='NotAllowedError'?'Allow microphone access in browser and Mac settings, then retry.':e.message,true)
  }finally{busy=false;update()}
}
function stop(reason=''){
  recording=false;busy=true;issue=reason
  record.disabled=true
  if(capture.port) capture.port.postMessage('stop')
  else finish()
}
function finish(){
  release()
  if(frames){
    buffer=ctx.createBuffer(2,frames,ctx.sampleRate)
    buffer.names=menus.map(m=>m.selectedOptions[0].text)
    let offset=0
    for(const pair of chunks){
      pair.forEach((channel,i)=>buffer.copyToChannel(channel,i,offset))
      offset+=pair[0].length
    }
    chunks=[]
    if(peaks.some(p=>!p.some(v=>v>0.00001))) issue='One track is silent. Check both inputs.'
    buffer.adjustments=matchGains(buffer)
    seek.max=buffer.duration
  }else issue='No audio captured. Try another browser or check your inputs.'
  busy=false;update();draw()
  note(issue||'Press Play, then tap A or B. Record replaces this take.',!!issue)
}
function clock(t){
  $('time').textContent=[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')
}
function pause(){
  if(!player)return
  seek.value=ctx.currentTime-origin
  player.onended=null;player.stop();player.disconnect();player=null
  gains.forEach(g=>g.disconnect())
  update()
}
function listen(){
  if(+seek.value>=buffer.duration) seek.value=0
  ctx.resume()
  player=ctx.createBufferSource()
  player.buffer=buffer
  const split=ctx.createChannelSplitter(2)
  player.connect(split)
  gains=cards.map((_,i)=>{
    const gain=ctx.createGain()
    gain.gain.value=volume(i)
    split.connect(gain,i);gain.connect(ctx.destination)
    return gain
  })
  player.onended=()=>{pause();seek.value=0;clock(buffer.duration)}
  origin=ctx.currentTime-Number(seek.value)
  player.start(0,Number(seek.value))
  update()
  const current=player
  function tick(){
    if(player!==current)return
    seek.value=ctx.currentTime-origin;clock(+seek.value)
    requestAnimationFrame(tick)
  }
  tick()
}
seek.oninput=()=>{
  const pos=seek.value
  if(player){pause();seek.value=pos;listen()}
  clock(+pos)
}
record.onclick=()=>recording?stop():start()
play.onclick=()=>player?pause():listen()
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||e.target.tagName==='SELECT')return
  if(e.code==='Space'&&e.target!==match&&!play.disabled){e.preventDefault();play.click()}
  if(/^Key[AB]$/.test(e.code))choose(+(e.code==='KeyB'))
})
media?.addEventListener('devicechange',async()=>{
  if(!busy&&!recording&&!buffer&&menus[0].value&&await devices()>=2) note('Ready to record.')
})
update();draw()
if(media) devices().then(count=>{if(count>=2&&!busy&&!recording)note('Ready to record.')})
else note('Open this app on localhost to enable microphones.',true)
