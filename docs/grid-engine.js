'use strict'
const circuit=profile(maps[0]),L=circuit.length,wrap=d=>(d%L+L)%L,clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const rubber={S:{name:'Soft',life:23,col:'#ff575e',offset:-.42,slope:.082},M:{name:'Medium',life:40,col:'#ffda54',offset:.568,slope:.02204},H:{name:'Hard',life:49,col:'#ecf0f7',offset:0,slope:.04762}}
const plans={save:[.52,.78],race:[0,1],attack:[-.42,1.36]}
const lights=['Green','Yellow','Safety car','Red flag','Restart','Finish']
const elapsed=(t)=>{const ms=Math.round(t*1000);return Math.floor(ms/60000)+':'+(Math.floor(ms/1000)%60).toString().padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')}
function raceCar(d){
 let end=[0]
 for(let ms of d.ms)end.push(end.at(-1)+ms)
 return {...d,end,d:-8*(d.grid-1),v:0,lane:d.grid%2?1.6:-1.6,lap:0,age:d.stints[0][2],tyre:d.stints[0][1],pit:false,box:'',stopped:0,stops:0,mode:'race',last:0,line:0,history:[],out:false,done:false,spin:0,used:new Set([d.stints[0][1]]),penalty:0,plan:d.stints.slice(1).map(([l,t])=>[l-1,t])}
}
class GrandPrix{
 constructor(code,mode){
  this.mode=mode;this.replay=mode==='replay';this.cars=GP_DATA.drivers.map(raceCar)
  this.me=this.cars.find(c=>c.code===code);this.t=0;this.flag=0;this.events=[];this.incident=null;this.winner=null;this.next=0
  this.limit=Math.max(...this.cars.map(c=>c.end.at(-1)))/1000
  this.cars.sort((a,b)=>a.grid-b.grid)
  this.schedule=mode==='drill'?[[.14,'red'],[4.45,'safety'],[10.65,'spin']]:mode==='race'?[[.3,'spin'],[3.1+Math.random()*6,'safety'],[13.2+Math.random()*14,'red'],[41.35,'spin'],[54.1,'safety']]:[]
  if(this.replay)this.seek(0)
  else this.log('Grid ready. You control '+code+'. The other cars follow simulated strategies.')
 }
 log(text){this.events.unshift({lap:Math.min(70,this.leader.lap+1),t:this.t,text})}
 get leader(){return this.cars.find(c=>!c.out)||this.cars[0]}
 get ended(){return this.flag===5}
 get weather(){return GP_DATA.weather.findLast(row=>row[0]<=this.t)||GP_DATA.weather[0]}
 sort(){
  this.cars.sort((a,b)=>Number(a.out)-Number(b.out)||Number(b.done)-Number(a.done)||(a.done&&b.done?b.lap-a.lap||a.line+a.penalty-b.line-b.penalty:b.d-a.d)||a.grid-b.grid)
 }
 seek(seconds){
  this.t=clamp(seconds,0,this.limit)
  let ms=Math.round(this.t*1000)
  for(let c of this.cars){
   let l=c.end.findLastIndex(t=>t<=ms),end=l===c.ms.length
   c.lap=l;c.out=end&&c.status==='Retired';c.done=end&&!c.out
   c.line=c.end[l]/1000;c.last=c.ms[l-1]/1000||0
   c.history=c.ms.slice(0,l).map(t=>t/1000)
   let stint=c.stints.findLastIndex(([n])=>n<=Math.min(l+1,c.ms.length))
   let [start,tyre,age]=c.stints[stint]
   c.stops=stint;c.tyre=tyre;c.age=age+l+1-start
   let f=end?0:(ms-c.end[l])/c.ms[l],grid=l===0?(c.grid-1)*8:0
   c.d=(l+circuit.position(f))*L-grid*(1-f)
   c.pit=!end&&((c.plan.some(([p])=>p===l+1)&&f>.91)||(c.stops>0&&start===l+1&&f<.12))
   c.v=end?0:c.pit?20:circuit.speed(c.d/L)*1000/c.ms[l]
   c.lane=c.pit?6:(c.grid%2?1.4:-1.4)
   c.penalty=c.code==='LEC'&&this.t>=5635?5:c.code==='GAS'&&this.t>=5468?10:0
  }
  this.sort()
  this.flag=this.t>=this.limit?5:0
  if(this.ended)this.cars.sort((a,b)=>a.finish-b.finish)
  this.events=GP_DATA.events.filter(e=>e[0]<=this.t).map(([t,lap,text])=>({t,lap,text}))
  let bea=this.cars.find(c=>c.out)
  if(bea)this.events.push({t:bea.line,lap:bea.lap,text:'BEA retired after 48 completed laps.'})
  if(!this.events.length)this.events.push({t:0,lap:1,text:'Race underway. Historical timing • interpolated track positions.'})
  this.events.sort((a,b)=>b.t-a.t)
 }
 accident(kind){
  // Follow a car near the viewer so the incident cutaway has context.
  const active=this.cars.filter(c=>!c.done&&!c.out&&!c.pit&&!c.box&&c!==this.me)
  if(!active.length)return
  const near=active.filter(c=>wrap(c.d)<L-260&&c.d>0)
  const pool=near.length?near:active
  const pick=pool.reduce((a,b)=>Math.abs(b.d-this.me.d)<Math.abs(a.d-this.me.d)?b:a)
  // Contact damages the trailing car. It can limp to the pits for a wing change.
  if(kind==='safety'){
   const trailing=active.find(c=>c!==pick&&pick.d>c.d&&pick.d-c.d<50)
   if(trailing){
    trailing.damage=true;trailing.box=trailing.tyre==='H'?'M':'H'
    this.log('Contact between '+pick.code+' and '+trailing.code+'. '+trailing.code+' needs a front wing.')
   }
  }
  this.incident={kind,car:pick,at:this.t,origin:pick.d,lane:pick.lane,speed:pick.v}
  this.flag=1;this.flagTime=this.t
  this.log(pick.code+(kind==='spin'?' spun wide. Local yellow · slow down.':' hit the barrier. Yellow flags · debris on track.'))
 }
 control(){
  let age=this.t-this.flagTime,e=this.incident
  if(this.flag===1&&age>6){
   if(e.kind==='spin'){this.flag=0;this.log('Track clear. Green flag.');this.incident=null}
   else if(e.kind==='red'){
    this.flag=3;this.log('Red flag. Barrier repairs required. Clock suspended.');this.cars.forEach(c=>c.v=0)
   }else{this.flag=2;this.flagTime=this.t;this.log('Safety car deployed. No overtaking. Pit lane open.')}
  }else if(this.flag===2&&age>=175){this.flag=4;this.flagTime=this.t;this.incident=null;this.log('Safety car in. Prepare for a rolling restart.')}
  else if(this.flag===4&&age>=9){this.flag=0;this.log('Green flag. Racing resumed.')}
  else if(this.flag===0&&this.next<this.schedule.length&&this.leader.d>=L*this.schedule[this.next][0])this.accident(this.schedule[this.next++][1])
 }
 restart(tyre){
  if(this.flag!==3)return
  let i=0,head=this.leader.d
  for(let c of this.cars){
   if(c.out||c.done)continue
   const newTyre=c===this.me?tyre:(70-c.lap<17?'S':c.tyre==='H'?'M':'H')
   if(newTyre){c.tyre=newTyre;c.used.add(newTyre);c.age=0}
   c.box='';c.pit=false;c.stopped=0;c.spin=0;c.v=0;c.lane=0
   // Compress the gaps without giving a lapped car its lap back.
   let target=head-14*i++-Math.max(0,Math.floor((head-c.d)/L))*L
   c.d=Math.min(target,(c.lap+1)*L-.01)
  }
  this.sort();this.flag=4;this.flagTime=this.t;this.incident=null;this.log('Rolling restart. '+(tyre?'New '+rubber[tyre].name+' tyres fitted.':'Current tyres retained.'))
 }
 step(dt){
  if(this.ended||this.flag===3)return
  if(this.replay){this.seek(this.t+dt);return}
  this.control()
  if(this.flag===3)return
  this.t+=dt
  let front=null,neutral=this.flag!==0
  for(let c of this.cars){
   if(c.done||c.out)continue
   let e=this.incident
   if(e&&c===e.car&&this.flag===1){
    let age=this.t-e.at,f=Math.min(1,age/2.1)
    c.v=e.speed*(1-f);c.d=e.origin+e.speed*2.1*(f-f*f/2)
    c.lane=e.lane+((e.kind==='spin'?6.4:8.25)-e.lane)*f;c.spin=f*(e.kind==='spin'?Math.PI*2:2.18)
    if(age>2.15&&e.kind!=='spin'){c.out=true;c.v=0;c.line=this.t}
    continue
   }
   let local=wrap(c.d),gap=front?front.d-c.d:Infinity,ty=rubber[c.tyre]
   if(c!==this.me&&!c.box&&!c.pit&&c.lap<69){
    let planned=c.plan.find(q=>q[0]===c.lap+1)
    if(planned&&c.age>6)c.box=planned[1]
    else if((c.age>ty.life*.94||(this.flag===2&&c.age>ty.life*.48))&&70-c.lap>3)c.box=70-c.lap<18?'S':c.tyre==='H'?'M':'H'
   }
   // 420 m lane at 80 km/h, plus service and entry/exit losses.
   if(c.box&&c.d>0&&local>L-420&&!c.pit){c.pit=true;c.stopped=0;c.serviced=false}
   let desiredLane=clamp(circuit.curve(c.d/L)*115,-1.65,1.65)
   if(this.t<6)desiredLane=c.grid%2?1.6:-1.6
   let speedCost=(c.damage?6:0)+plans[c.mode][0]+ty.offset+ty.slope*c.age+Math.min(9,Math.max(0,c.age/ty.life-.82)**2*95)
   let target=circuit.speed(c.d/L)/(c.pace-1.1-.04714*c.lap+speedCost)
   if(neutral){
    let cap=this.flag===1?34:front&&gap>33?48:29
    target=Math.min(target,cap)
    if(gap<19)target=Math.min(target,Math.max(0,front.v+(gap-14)*.35))
   }else if(front&&gap<55&&c.d>0){
    let straight=Math.abs(circuit.curve(c.d/L))<.0025
    if(straight&&c.lap>=1)target+=3.5
    if(gap<22){
     desiredLane=front.lane>0?-2.25:2.25
     if(!straight&&gap<10&&Math.abs(c.lane-front.lane)<2)target=Math.min(target,front.v)
    }
   }
   if(c.pit){
    desiredLane=6
    target=19.8
    if(local>L-170&&!c.serviced){c.serviced=true;c.stopped=2.2+(c.no%7)*.11+(c.damage?6:0)}
    if(c.stopped>0){c.stopped=Math.max(0,c.stopped-dt);target=0}
    c.v=target
   }else c.v=clamp(target,Math.max(0,c.v-42*dt),c.v+dt*Math.max(2,13-c.v*.14))
   c.lane+=clamp(desiredLane-c.lane,-dt*4,dt*4)
   let move=c.v*dt
   if(front&&!c.pit&&(neutral||Math.abs(c.lane-front.lane)<1.97))move=Math.min(move,Math.max(0,gap-5.6))
   c.d+=move
   c.age+=move/L*plans[c.mode][1]*(neutral?.54:1)
   if(c.d>=(c.lap+1)*L){
    c.last=this.t-c.line;c.line=this.t;c.lap++;c.history.push(c.last)
    if(c.pit){
     if(c.damage){this.log(c.code+' front wing replaced · six extra seconds in the box.');c.damage=false}
     c.tyre=c.box;c.used.add(c.tyre);c.box='';c.age=0;c.pit=false;c.stops++
     if(c===this.me)this.log('Pit stop complete. Fresh '+rubber[c.tyre].name+' tyres.')
    }
    if(c.lap===70||this.winner){
     if(!this.winner)this.winner=c
     c.done=true;c.v=0
     if(c.used.size<2){c.penalty=30;this.log(c.code+' used one compound only. Game penalty +30s.')}
    }
   }
   if(!c.pit&&!c.done)front=c
  }
  this.sort()
  if(this.cars.every(c=>c.done||c.out)){this.flag=5;this.log('Chequered flag. '+this.leader.code+' wins the race.')}
 }
}
