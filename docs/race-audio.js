function driveGear(kmh,previous=0){
 const shifts=[0,103,137,174,210,246,280,311,400]
 let gear=previous||1
 while(gear<8&&kmh>shifts[gear])gear++
 while(gear>1&&kmh<shifts[gear-1]-9)gear--
 return gear
}

// Race speed never changes the recordings' pitch or playback rate.
function raceAudio(button,sprint=false){
 const cars={
  Ferrari:{name:'Ferrari 812',file:'ferrari-812'},
  McLaren:{name:'McLaren P1',file:'mclaren-p1'},
  'Aston Martin':{name:'Aston Martin Valkyrie',soundcloud:'2109855204'},
  Mercedes:{name:'Mercedes-Benz CLK GTR GT1',youtube:'D4P3GhhFDIE'},
  Porsche:{name:'Porsche 911 GT3 · Straight pipes',youtube:'vqZWjKg93JQ'}
 }
 const deck=document.getElementById('soundDeck')
 deck.innerHTML='<div class="recording-info"><small>Car recording</small>'+
  (sprint?'<select aria-label="Car recording"></select>':'<h3></h3>')+
  '<p role="status"></p><a href="audio-credits.html" target="_blank" rel="noopener">Sound credits</a>'+
  '<button type="button">Use local audio</button><input type="file" accept="audio/*" hidden></div>'+
  '<div class="recording-player"></div>'
 const title=deck.querySelector('h3'),choice=deck.querySelector('select')
 const note=deck.querySelector('p'),frameBox=deck.querySelector('.recording-player')
 const pick=deck.querySelector('button'),input=deck.querySelector('input')
 let car=cars.Porsche,live=false,enabled=false,playing=false,player=null,serial=0
 let widgetApi,widget,uploadFor
 if(sprint){
  for(const [key,c] of Object.entries(cars))choice.add(new Option(c.name,key))
  choice.value='Porsche'
  choice.onchange=()=>follow(live,choice.value)
 }

 // Only request third-party content after the sound toggle is enabled.
 // Keep the original hosting player's controls available for mobile autoplay restrictions.
 function stream(){
  const frame=document.createElement('iframe')
  frame.title=car.name+' recording'
  frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.referrerPolicy='strict-origin-when-cross-origin'
  if(car.youtube){
   const id=car.youtube
   frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&playsinline=1&loop=1&playlist='+id
  }else{
   frame.dataset.sc=''
   frame.src='https://w.soundcloud.com/player/?url='+encodeURIComponent('https://api.soundcloud.com/tracks/'+car.soundcloud)+'&auto_play=true&show_comments=false&show_related=false&visual=false'
  }
  frameBox.replaceChildren(frame)
  note.textContent=(car.youtube?'YouTube':'SoundCloud')+' · Tap play in the player if needed.'
  if(car.soundcloud){
   if(!widgetApi){
    widgetApi=new Promise((resolve,reject)=>{
     const api=document.createElement('script')
     api.src='https://w.soundcloud.com/player/api.js'
     api.onload=resolve
     api.onerror=reject
     document.head.append(api)
    })
   }
   widgetApi.then(()=>{
    if(!frame.isConnected)return
    widget=window.SC.Widget(frame)
    widget.bind(window.SC.Widget.Events.FINISH,()=>{
     if(frame.isConnected&&playing){widget.seekTo(0);widget.play()}
    })
   }).catch(()=>{
    widgetApi=null
    if(frame.isConnected)note.textContent='Use the SoundCloud player to replay this recording.'
   })
  }
 }
 function stop(discard){
  playing=false
  serial++
  if(player){
   player.pause()
   if(discard){player.removeAttribute('src');player.load();player=null}
  }
  if(widget){widget.unbind(window.SC.Widget.Events.FINISH);widget=null}
  // Removing an external player also stops it if its API is blocked or still loading.
  frameBox.replaceChildren()
 }
 function local(){
  if(!player){
   player=new Audio()
   player.loop=true
   player.src=car.local||car.file+(player.canPlayType('audio/ogg; codecs="opus"')?'.ogg':'.m4a')
  }
  const token=++serial
  note.textContent=car.local?'Local file · This tab only':'Original recording · 1× speed'
  player.play().catch(()=>{
   if(token!==serial)return
   playing=false
   note.textContent=car.local?'This file could not play. Restore the original to try another file.':'Playback failed. Toggle sound to retry or select a local recording.'
   pick.hidden=false
   player=null
  })
 }
 function update(){
  button.textContent=enabled?'Sound on':'Sound off'
  button.setAttribute('aria-pressed',String(enabled))
  button.title=car.name+(sprint?'':' · Follows the driver you select')
  deck.hidden=!enabled
  if(title)title.textContent=car.name
  pick.textContent=car.local?'Restore original':'Use local audio'
  pick.hidden=!!car.file&&!car.local
  const play=enabled&&live&&!document.hidden
  if(!play){
   if(playing)stop(false)
   note.textContent='Recording paused'
  }else if(!playing){
   playing=true
   if(car.file||car.local)local()
   else stream()
  }
 }
 // A local recording can replace a blocked stream without uploading a file.
 pick.onclick=()=>{
  if(!car.local){uploadFor=car;input.click();return}
  stop(true)
  URL.revokeObjectURL(car.local)
  delete car.local
  update()
 }
 input.onchange=()=>{
  const file=input.files[0]
  input.value=''
  if(!file||uploadFor!==car)return
  stop(true)
  car.local=URL.createObjectURL(file)
  update()
 }
 button.setAttribute('aria-controls',deck.id)
 button.onclick=()=>{enabled=!enabled;update()}
 document.addEventListener('visibilitychange',update)
 window.addEventListener('pagehide',()=>stop(true))
 window.addEventListener('pageshow',update)
 function follow(active,team){
  const next=cars[team]||cars.Porsche
  if(next===car&&live===active)return
  if(next!==car)stop(true)
  car=next
  live=active
  update()
 }
 update()
 return (active,team)=>follow(active,sprint?choice.value:team)
}
