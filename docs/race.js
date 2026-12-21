const $=id=>document.getElementById(id),N=18
const tyres={S:['Soft','#ff606b',10,-.95],M:['Medium','#ffd24b',14,0],H:['Hard','#eef3ff',21,.72]}
const modes=[['Save tyres','30% less wear',.65,.7],['Normal','Standard wear',0,1],['Go faster','40% more wear',-.52,1.4]]
const colors=['#baff45','#ff9746','#5bc6ff'],names=['You','Norris','Piastri']
let timingDue=0,mapDue=0,field,player,time,base,pitCost,wear,mode,next,running,started,finished,pathLen,last=0,refresh=0
const fmt=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')
function prepare(c,m){
 c.adjust=null; c.mode=m
 let ty=tyres[c.type],used=100*wear*modes[m][3]/ty[2]
 c.endLife=Math.max(0,c.life-used)
 let fraction=(100-c.life+used/2)/100
 c.duration=base+(c.lap===0?3.5+c.id*.15:0)+(c.id===1?.16+.22*Math.cos(c.lap):c.id===2?.04:0)+ty[3]+modes[m][2]+2.3*fraction**2+Math.min(8,Math.max(0,fraction-.75)**2*145)-.045*c.lap
}
function finishLap(c){
 let dt=c.duration+(c.box?pitCost:0)
 c.start+=dt;c.lap++;c.life=c.endLife
 c.history.push({time:c.start,life:c.life,dt})
 if(c.box){c.type=c.box;c.life=100;c.stops++;c.box=null;c.entry=0}
 if(c.id===1&&c.lap===9)c.box='S'
 if(c.id===2&&c.lap===6)c.box='M'
 if(c.lap<N)prepare(c,c.id?1:mode)
}
function predict(c,box=c.box){
 let copy={...c,box,history:c.history.slice()}
 while(copy.lap<N)finishLap(copy)
 return copy.history
}
// Uniform samples of the centreline in metres. The braking pass looks ahead
// to the next corner, then the acceleration pass limits the exit speed.
let track
function profile(m){
 const length=m[2]*1000,n=720,ds=length/n
 let pts=m[5].slice(1,-1).trim().split(/\s+/).map(v=>v.split(',').map(Number))
 pts.push(pts[0])
 let sum=[0]
 for(let j=1;j<pts.length;j++)sum.push(sum[j-1]+Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]))
 let j=1
 const points=Array.from({length:n},(_,i)=>{
 let s=i*sum.at(-1)/n
 while(sum[j]<=s)j++
 return pts[j-1].map((v,k)=>v+(pts[j][k]-v)*(s-sum[j-1])/(sum[j]-sum[j-1]))
 })
 const at=i=>points[(i+n)%n]
 let turn=points.map(([x,y],i)=>{
 let [a,b]=at(i-4),[c,d]=at(i+4)
 return Math.atan2((x-a)*(d-y)-(y-b)*(c-x),(x-a)*(c-x)+(y-b)*(d-y))/(4*ds)
 })
 let curve=turn.map((v,i)=>(turn[(i+n-1)%n]+2*v+turn[(i+1)%n])/4)
 let speeds=curve.map(k=>Math.min(92,Math.sqrt(26/Math.max(.0001,Math.abs(k)))))
 for(let pass=0;pass<3;pass++){
 for(let i=n-1;i>=0;i--)speeds[i]=Math.min(speeds[i],Math.sqrt(speeds[(i+1)%n]**2+2*38*ds))
 for(let i=0;i<n;i++){
 let v=speeds[(i+n-1)%n]
 speeds[i]=Math.min(speeds[i],Math.sqrt(v*v+2*ds*Math.max(1.5,14-.145*v)))
 }
 }
 let times=[0]
 for(let i=0;i<n;i++)times.push(times[i]+2*ds/(speeds[i]+speeds[(i+1)%n]))
 const total=times[n]
 times=times.map(v=>v/total)
 function position(f){
 if(f>=1)return 1
 let a=0,b=n
 while(b-a>1){let mid=(a+b)>>1;if(times[mid]<=f)a=mid;else b=mid}
 return (a+(f-times[a])/(times[b]-times[a]))/n
 }
 function sample(arr,f){
 let x=(f%1+1)%1*n,i=Math.floor(x)
 return arr[i%n]+(arr[(i+1)%n]-arr[i%n])*(x-i)
 }
 return {length,position,curve:f=>sample(curve,f),speed:f=>sample(speeds,f)*total,points,total}
}
function launch(c){
 if(c.lap)return {elapsed:time-c.start,rate:1}
 const ramp=7+c.id*.3, t=Math.max(0,time-c.start)
 const scale=c.duration/(c.duration-ramp/2)
 return {elapsed:(t<ramp?t*t/(2*ramp):t-ramp/2)*scale,rate:Math.min(1,t/ramp)*scale}
}
function fraction(c){
 if(c.lap===N)return 1
 let elapsed=time-c.start
 if(!c.box)return Math.min(1,launch(c).elapsed/c.duration)
 let entry=Math.max(.955,c.entry||0),start=entry*c.duration
 let initial=c.lap?entry:1-(1-entry)*(1-(3.5+c.id*.15)/c.duration)
 if(elapsed<start)return launch(c).elapsed/c.duration
 let travel=(c.duration-start+pitCost-2.4)/2
 return initial+(1-initial)*.5*(Math.min(1,(elapsed-start)/travel)+Math.max(0,Math.min(1,(elapsed-start-travel-2.4)/travel)))
}
function distance(c){
 return c.lap===N?N:c.lap+track.position(fraction(c))
}
function inPit(c){return c.lap<N&&c.box&&time>=c.start+c.duration*Math.max(.955,c.entry||0)}
function speed(c){
 if(!started||c.lap===N)return 0
 let ratio=launch(c).rate
 if(inPit(c)){
 let span=c.duration*(1-Math.max(.955,c.entry||0)),half=(span+pitCost-2.4)/2
 let elapsed=time-c.start-c.duration+span
 ratio=elapsed>=half&&elapsed<half+2.4?0:span/(2*half)
 }
 return track.speed(distance(c))*3.6*ratio/c.duration
}
function order(){return [...field].sort((a,b)=>distance(b)-distance(a)||a.start-b.start)}
function showCars(){
 field.forEach((c,i)=>{
 let t=distance(c)%1*720,j=Math.floor(t),a=track.points[j],b=track.points[(j+1)%720],p={x:a[0]+(b[0]-a[0])*(t-j),y:a[1]+(b[1]-a[1])*(t-j)},q={x:b[0],y:b[1]}
 let angle=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI
 $('car'+i).setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+angle+') translate('+(started?0:-i*8)+' '+(inPit(c)?10:(i-1)*4.4)+')')
 })
}
function timing(){
 let sorted=order(),leader=sorted[0]
 $('clock').textContent=fmt(time)
 $('board').innerHTML=sorted.map((c,i)=>{
 let ref=leader.history[c.lap]?.time||0, duration=leader.history[c.lap+1]?.dt||leader.duration
 let gap=c.lap===N?c.start-leader.start:Math.max(0,time-ref-fraction(c)*duration)
 return '<div class=timing><span>'+(i+1)+'</span><span style="color:'+colors[c.id]+'"><i class=dot style="background:currentColor"></i>'+names[c.id]+'</span><span>'+(inPit(c)?'PIT':!i?'Leader':'+'+gap.toFixed(1)+'s')+'</span><span style="color:'+tyres[c.type][1]+'">'+c.type+'</span><span>'+(c.lap?fmt(c.history[c.lap].dt):'—')+'</span></div>'
 }).join('')
 let life=player.lap===N?player.life:player.life+(player.endLife-player.life)*Math.min(1,(time-player.start)/player.duration)
 $('health').textContent=Math.round(life)+'% · ~'+Math.max(0,Math.round(life*span(player.type)/100))+' laps left'
 $('life').value=life;$('life').style.accentColor=life<25?'#ff6565':'#baff45'
}
function plot(title,series,note,unit,range){
 let all=series.flatMap(s=>s[0]),lo=range?0:Math.floor(Math.min(...all)),hi=range?100:Math.ceil(Math.max(...all))
 if(hi===lo)hi++
 let x=i=>37+i*17.5,y=v=>115-98*(v-lo)/(hi-lo)
 let svg='<svg viewBox="0 0 365 143" role="img" aria-label="'+title+'">'
 for(let j=0;j<=2;j++){
 let v=lo+(hi-lo)*j/2
 svg+='<path stroke="#2c3643" d="M37 '+y(v)+'H352"/><text x="1" y="'+(y(v)+4)+'" fill="#b3bfce" font-size="11">'+(+v.toFixed(1))+unit+'</text>'
 }
 for(let i=0;i<=18;i+=3)svg+='<text x="'+x(i)+'" y="134" text-anchor="middle" fill="#a7b4c6" font-size="11">'+i+'</text>'
 for(let [arr,color,offset=0] of series){
 let split=Math.max(0,player.lap-offset)
 for(let [a,b,dash] of [[0,split,''],[split,arr.length-1,'5 4']]){
 let pts=arr.slice(a,b+1).map((v,i)=>x(i+a+offset)+','+y(v)).join(' ')
 svg+='<polyline points="'+pts+'" fill="none" stroke="'+color+'" stroke-width="2.4" stroke-dasharray="'+dash+'"/>'
 }
 if(player.lap>=offset)svg+='<circle cx="'+x(player.lap)+'" cy="'+y(arr[split])+'" r="3.5" fill="'+color+'"/>'
 }
 return '<figure><h3>'+title+'</h3>'+svg+'</svg><p>'+note+'</p></figure>'
}


let stopLap,decision=false
const span=k=>tyres[k][2]/(wear*modes[mode][3])
function project(l,type){
 let sim={...player,history:player.history.slice()}
 if(sim.box)l=N
 while(sim.lap<N){
 if(sim.lap+1===l&&!sim.box)sim.box=type
 finishLap(sim)
 }
 return sim.history
}
function update(){
 let c=player,lap=Math.min(N,c.lap+1),locked=!!inPit(c)||lap>=N
 let chosen=project(stopLap,next)
 let rivals=field.slice(1).map(r=>predict(r))
 let pos=1+rivals.filter(r=>r[N].time<chosen[N].time).length
 let gap=chosen[N].time-Math.min(...rivals.map(r=>r[N].time))
 $('lap').textContent='Lap '+lap+' / '+N
 $('state').textContent=finished?'Finished':decision?'Pit decision':running?'Racing':started?'Paused':'Ready'
 $('run').hidden=decision
 $('run').textContent=finished?'New strategy':running?'Pause':'Start race'
 if(started&&!running&&!finished)$('run').textContent='Resume'
 let slot=$(started&&!finished?'top':'launch')
 if($('run').parentNode!==slot)slot.append($('run'))
 $('reset').hidden=!started||running||decision||finished
 $('venue').disabled=started&&!finished
 $('decision').hidden=!started||locked
 $('wait').hidden=!decision
 $('strategy').hidden=started;$('compound').hidden=stopLap===N
 $('paceRow').hidden=finished||lap===N
 $('compounds').hidden=locked
 $('compounds').style.display=locked?'none':'flex'
 document.body.classList.toggle('setup',!started)
 document.body.classList.toggle('call',decision)
 $('rubber').textContent=tyres[c.type][0]+' tyres'
 $('forecast').textContent='P'+pos+' · '+fmt(chosen[N].time)
 $('summary').textContent=Math.abs(gap).toFixed(2)+'s '+(gap<=0?'ahead of':'behind')+' the fastest rival.'
 $('forecast').previousElementSibling.textContent=finished?'Result':'Projected finish'
 for(let k of Object.keys(tyres)){
 let btn=$('pick'+k),selected=(started?next:c.type)===k
 btn.className=selected?'selected':''
 btn.setAttribute('aria-pressed',selected)
 btn.lastChild.textContent='~'+Math.round(span(k))+' laps'
 }
 $('plan').textContent=finished?'Finished P'+pos:locked?inPit(c)?'Changing tyres':'Final lap':started?'Choose next tyres':'Choose starting tyres'
 $('pit').textContent=c.box?'Cancel pit stop':'Pit for '+tyres[next][0]+'s on lap '+lap
 $('wait').textContent=lap===N-1?'Skip stop':'Wait one lap'
 let planned=stopLap<N?'Lap '+stopLap+' → '+tyres[next][0]:'No stop planned'
 let msg=planned+'. A stop costs about '+pitCost.toFixed(1)+'s. Grip drops below 25%.'
 if(started){
 let delta=project(N,null)[N].time-project(lap,next)[N].time
 msg=planned+'. '+(decision?'Race paused. ':'')+'Pitting now '+(delta>=0?'saves ':'costs ')+Math.abs(delta).toFixed(1)+'s versus staying out to the finish.'
 if(c.box)msg='Pit crew ready. Fitting '+tyres[c.box][0]+' tyres at the end of this lap.'
 if(locked)msg=inPit(c)?'Changing to '+tyres[c.box][0]+' tyres.':'Pit lane closed.'
 if(finished)msg='Race complete · '+c.stops+' stops. Choose New strategy to race again.'
 else if(!locked)msg+=' '+['Save uses 30% less tyre life.','Normal balances speed and wear.','Attack uses 40% more tyre life.'][mode]+' Pace changes apply next lap.'
 }
 $('tip').textContent=msg
 $('plots').innerHTML=plot('Lead over fastest rival',[[chosen.map((v,i)=>Math.min(...rivals.map(r=>r[i].time))-v.time),colors[0]]],'Above zero means you are ahead.','s')+
 plot('Tyre life remaining',[[chosen.map(r=>r.life),'#ffd24b']],'Grip falls quickly below 25%. Fresh tyres take effect on the next lap.','%',true)+
 plot('Lap times · seconds',[chosen,...rivals].map((r,i)=>[r.slice(1).map(v=>v.dt),colors[i],1]),'Lower is faster. Spikes include pit stops. Colours match the standings.','s')

 timing();showCars()
}
function reset(){
 let i=+$('venue').value,m=maps[i]
 time=0;running=started=finished=false;mode=1;next='S'
 base=[83,86,95,113,96,75,76][i];wear=.85+.12*m[4];pitCost=m[3]*.55
 for(let id of ['border','kerb','road','lane','stripe'])$(id).setAttribute('d',m[5])
 track=profile(m);pathLen=$('road').getTotalLength()
 $('cars').innerHTML=colors.map((color,i)=>'<g id="car'+i+'" fill="'+color+'" stroke="#070a0f" stroke-width=".45"><rect x="-5" y="-2.5" width="1.4" height="5"/><path d="M-4 -1.6H1L4 -.5V.5L1 1.6H-4Z"/><rect x="4" y="-2" width="1" height="4"/><path stroke="#03060a" stroke-width="1.4" d="M-3 -1.9h2m-2 3.8h2M2 -1.7h1.5M2 1.7h1.5"/><ellipse rx="1.2" ry=".75" fill="#10141b"/></g>').join('')
 field=['M','M','S'].map((type,id)=>{
 let c={type,id,life:100,lap:0,start:0,box:null,stops:0,history:[{time:0,life:100,dt:0}]}
 prepare(c,1);return c
 })

 player=field[0];initDuel()
 decision=false;stopLap=10;$('when').value='10';$('compound').value='S';$('pace').value=1
 update()
}
function advance(dt){

 time+=dt
 for(let c of field)while(c.lap<N&&time>=c.start+c.duration+(c.box?pitCost:0)){
 if(c===player&&c.box)stopLap=N
 finishLap(c);refresh=0
 }
 if(!player.box&&player.lap+1===stopLap&&stopLap<N){decision=true;running=false;update()}
 if(field.every(c=>c.lap===N)){running=false;finished=true;time=Math.max(...field.map(c=>c.start));update()}
}
function frame(now){
 if(running){
 advance(Math.min(.1,(now-last)/1000)*base/9)
 if(now>=mapDue){showCars();mapDue=now+30}
 if(!refresh||inPit(player)&&!$('decision').hidden){update();refresh=1}
 else if(now>=timingDue){timing();timingDue=now+180}
 }
 window.renderDrive?.(now);last=now;requestAnimationFrame(frame)
}
maps.forEach(([name],i)=>$('venue').add(new Option(name,i)))
function initDuel(){

 let p=$('road').getPointAtLength(0),q=$('road').getPointAtLength(1)
 $('flag').setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI+')')
}


for(let [k,[name,color]] of Object.entries(tyres)){
 let btn=document.createElement('button')
 btn.id='pick'+k;btn.style.setProperty('--tyre',color);btn.innerHTML=name+'<span></span>'
 btn.onclick=()=>{
 if(!started){player.type=k;prepare(player,mode)}
 else if(!inPit(player)){next=k;if(player.box)player.box=k}
 update()
 }
 $('compounds').append(btn)
}
$('when').add(new Option('No stop',18))
for(let l=1;l<N;l++)$('when').add(new Option('Lap '+l,l))
$('when').onchange=e=>{stopLap=+e.target.value;update()}
$('compound').onchange=e=>{next=e.target.value;update()}
$('pace').onchange=e=>{mode=+e.target.value;if(!started)prepare(player,mode);update()}
$('run').onclick=()=>{
 if(finished)return reset()
 started=true;running=!running
 if(player.lap+1===stopLap&&!player.box&&stopLap<N){decision=true;running=false}
 update()
}
$('reset').onclick=$('venue').onchange=reset
$('pit').onclick=()=>{
 if(inPit(player)||player.lap>=N-1)return
 player.entry=(time-player.start)/player.duration;player.box=player.box?null:next
 if(decision){decision=false;running=true;stopLap=N}
 update()
}
$('wait').onclick=()=>{decision=false;stopLap++;running=true;update()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){running=false;update()}})
reset();requestAnimationFrame(frame)
