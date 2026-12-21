'use strict'
const $=id=>document.getElementById(id),put=(id,v)=>{let x=$(id);if(x.textContent!==v)x.textContent=v}
const list=GP_DATA.drivers,flags=['#baff45','#ffe45d','#ffbd43','#ff615f','#75cdff','#fff']
let gp,focusCar,nextType='H',playing=false,view=0,renderer=null,staticMap,raceStart=false,previous=0,uiAt=0,chartKey='',paint=true,logKey='',lastFlag=-1
const mapCtx=$('map').getContext('2d')
try{if(typeof THREE!=='undefined'&&window.WebGLRenderingContext)renderer=scene3d($('world'))}catch(err){console.warn('3D is unavailable',err)}
function fallback(){
 let canvas=document.createElement('canvas');canvas.id='world';$('world').replaceWith(canvas);canvas.width=1600;canvas.height=900
 staticMap=canvas.getContext('2d');renderer=null;view=3;$('map').hidden=true;$('view').hidden=true
}
if(!renderer)fallback()
else $('world').addEventListener('webglcontextlost',()=>{fallback();paint=true})
const cams=['Chase','Onboard','Aerial','Circuit']
function changeCamera(){
 if(!renderer)return
 view=(view+1)%cams.length
 if(view===3){
 let canvas=document.createElement('canvas');canvas.id='largeMap';canvas.width=1600;canvas.height=900
 canvas.style.cssText='width:100%;height:100%;position:absolute;inset:0;z-index:-1'
 $('stage').append(canvas);staticMap=canvas.getContext('2d')
 }else $('largeMap')?.remove()
 $('world').style.visibility=view===3?'hidden':'visible'
 $('map').hidden=view===3;put('view',cams[view]+' ↻');paint=true
}
$('view').onclick=changeCamera;put('view','Chase ↻')
const playCar=raceAudio($('audio'))
function soundscape(){
 playCar((!raceStart||playing)&&!gp.ended&&gp.flag!==3&&!focusCar.out&&!focusCar.done,focusCar.team)
}
for(let c of list.slice().sort((a,b)=>a.grid-b.grid))$('driver').add(new Option(c.code+' · '+c.team,c.code))
$('driver').value='NOR'
$('moments').add(new Option('Jump to event',''))
for(let [label,t] of [['Start',0],['HUL penalty',720],['PIA pits · L18',list[1].ms.slice(0,18).reduce((a,b)=>a+b)/1000-3],['NOR pits · L31',list[0].ms.slice(0,31).reduce((a,b)=>a+b)/1000-3],['PIA pits · L45',list[1].ms.slice(0,45).reduce((a,b)=>a+b)/1000-3],['BEA retirement',4039.749],['GAS penalty',5468],['Final lap',5644],['Classification',6000]])$('moments').add(new Option(label,t))
for(let [code,t] of Object.entries(rubber)){
 let btn=document.createElement('button')
 btn.innerHTML=t.name+'<span></span>';btn.style.setProperty('--t',t.col)
 btn.onclick=()=>{
 if(!raceStart){gp.me.tyre=code;gp.me.age=0;gp.me.used=new Set([code]);nextType=code==='M'?'H':'M'}
 else {nextType=code;if(gp.me.box&&!gp.me.pit)gp.me.box=code}
 sync()
 }
 $('tyres').append(btn)
}
function reset(){
 gp=new GrandPrix($('driver').value,$('session').value)
 playing=raceStart=false;focusCar=gp.me;nextType=gp.me.tyre==='M'?'H':'M';lastFlag=-1
 $('pace').value='race';$('slider').max=gp.limit;$('rate').value=gp.replay?'40':'15'
 $('seek').hidden=!gp.replay;$('strategy').hidden=gp.replay;logKey=chartKey=''
 $('board').replaceChildren()
 for(let i=0;i<20;i++){
 let row=document.createElement('button');row.className='line';row.innerHTML='<span></span><span></span><span></span><span></span><span></span>'
 row.onclick=()=>{focusCar=gp.cars[i];sync()}
 $('board').append(row)
 }
 put('context',gp.replay?'Recorded race · 3 August 2025 · All 1,368 timed laps. Positions between crossings are reconstructed.':
 gp.mode==='drill'?'Simulated drill · An opening-lap crash triggers a red flag. Choose tyres and manage the restart.':
 gp.mode==='clear'?'Simulation · Real grid and driver pace. No scripted accidents.':
 'Simulation · Hungary 2025 grid and pace. Spins, crashes and flags are fictional. Choose a driver and start racing.')
 sync()
}
$('session').onchange=$('driver').onchange=$('reset').onclick=reset
function start(){
 if(gp.ended){reset();return}
 if(gp.flag===3){
 gp.restart(nextType);playing=true
 }else{
 raceStart=true;playing=!playing
 }
 previous=performance.now();sync()
}
$('go').onclick=start
$('mine').onclick=()=>{focusCar=gp.me;sync()}
$('pace').onchange=()=>{gp.me.mode=$('pace').value;sync()}
$('box').onclick=()=>{
 let c=gp.me
 if(gp.flag===3){gp.restart('');playing=true;previous=performance.now()}
 else if(!c.pit&&!c.done){c.box=c.box?'':nextType;gp.log(c.box?'Box this lap for '+rubber[nextType].name+' tyres.':'Pit call cancelled.')}
 sync()
}
function seek(v){
 playing=false;raceStart=true;gp.seek(+v);sync()
}
$('slider').oninput=e=>seek(e.target.value)
$('moments').onchange=e=>{if(e.target.value!==''){seek(e.target.value);e.target.value=''}}
$('help').onclick=()=>{playing=false;sync();$('guide').showModal()}
$('close').onclick=()=>$('guide').close()
document.addEventListener('visibilitychange',()=>{if(document.hidden){playing=false;sync()}})
function standing(c){
 if(c.out)return 'OUT'
 let leader=gp.leader
 if(c===leader)return 'Leader'
 if(c.pit)return 'PIT'
 if(c.done&&leader.done&&leader.lap>c.lap)return '+'+(leader.lap-c.lap)+'L'
 if(c.done&&leader.done&&leader.lap===c.lap)return '+'+(c.line+c.penalty-leader.line-leader.penalty).toFixed(3)
 if(leader.d-c.d>=L)return '+'+Math.floor((leader.d-c.d)/L)+'L'
 if(!raceStart)return 'P'+c.grid
 if(c.lap&&leader.lap===c.lap)return '+'+Math.max(0,c.line-leader.line).toFixed(2)
 return '~'+Math.max(0,(leader.d-c.d)/54).toFixed(1)
}
function timing(){
 gp.cars.forEach((c,i)=>{
 let row=$('board').children[i],cells=row.children
 if(row.dataset.code!==c.code){
 row.dataset.code=c.code;row.style.setProperty('--team',c.color)
 cells[0].textContent=i+1;cells[1].innerHTML=c.code+'<i>'+c.team.replace(' F1 Team','')+'</i>'
 row.title=c.name+' · '+c.team
 }
 row.className='line'+(c===focusCar?' focus':'')+(c===gp.me?' me':'')
 let gap=standing(c),lap=c.last?elapsed(c.last):'—'
 if(cells[2].textContent!==gap)cells[2].textContent=gap
 if(cells[3].textContent!==c.tyre){cells[3].textContent=c.tyre;cells[3].style.color=rubber[c.tyre].col}
 if(cells[4].textContent!==lap)cells[4].textContent=lap
 })
}
let previousTeams=''
function teamStandings(){
 const id=gp.cars.map(c=>c.no+(c.out?'x':'')).join('.')+gp.ended
 if(previousTeams===id)return
 previousTeams=id
 const squads=new Map()
 gp.cars.forEach((c,i)=>{
 if(!squads.has(c.team))squads.set(c.team,{team:c.team,col:c.color,drivers:[],pts:0})
 let squad=squads.get(c.team)
 squad.drivers.push(c.code)
 if(!c.out)squad.pts+=[25,18,15,12,10,8,6,4,2,1][i]||0
 })
 put('teamKey',gp.ended?'Race points':'Projected points')
 $('teams').innerHTML=[...squads.values()].sort((a,b)=>b.pts-a.pts).map(t=>'<div style="border-color:'+t.col+'">'+t.team+' <span>'+t.drivers.join(' · ')+'</span><b>'+t.pts+'</b></div>').join('')
}
function chart(){
 let c=focusCar,vals=c.history,key=c.code+'-'+vals.length+'-'+c.stops+'-'+c.penalty
 if(key===chartKey)return
 chartKey=key
 put('chartKey',c.code+' · '+(gp.replay?'Recorded':'Simulated'))
 let data=vals.length?vals:c.ms.map(x=>x/1000)
 if(!vals.length)put('chartKey',c.code+' · 2025 reference')
 let lo=Math.floor(Math.min(...data))-1,hi=Math.ceil(Math.max(...data))+1
 let x=i=>48+654*i/Math.max(1,data.length-1),y=v=>120-(v-lo)*105/(hi-lo),html=''
 for(let j=0;j<=3;j++){
 let v=Math.round(lo+(hi-lo)*j/3)
 html+='<path stroke="#344353" d="M45 '+y(v)+'H706"/><text x="2" y="'+(y(v)+4)+'">'+v+'s</text>'
 }
 html+='<polyline fill="none" stroke-width="2.6" stroke="'+c.color+'" points="'+data.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>'
 for(let j=0;j<data.length;j++){
 if(j%Math.max(1,Math.ceil(data.length/10))===0)html+='<text x="'+x(j)+'" y="144" text-anchor="middle">'+(j+1)+'</text>'
 html+='<circle cx="'+x(j)+'" cy="'+y(data[j])+'" r="2.6" fill="'+c.color+'"><title>Lap '+(j+1)+' · '+elapsed(data[j])+'</title></circle>'
 }
 $('laps').innerHTML='<g fill="#a5b6c8" font-size="13">'+html+'</g>'
 $('stintBars').innerHTML=c.stints.map(([l,k],i)=>{
 let len=(c.stints[i+1]?.[0]||c.ms.length+1)-l
 return '<span style="background:'+rubber[k].col+';flex:'+len+'">'+k+' '+len+'</span>'
 }).join('')
 put('record','Recorded 2025 stints · '+c.ms.length+' laps · '+c.stints.slice(1).map(([l])=>'pit lap '+(l-1)).join(' and ')+' · '+(c.status==='Retired'?'Retired':'Finished P'+c.finish))
 put('detail',c.name+' · '+c.team+' · Grid P'+c.grid+' · Best '+elapsed(Math.min(...data))+' · '+c.stops+' stops'+(c.penalty?' · +'+c.penalty+'s penalty':''))
}
function sync(){
 paint=true
 const c=gp.me,red=gp.flag===3,done=gp.ended,watch=focusCar
 let state=done?'Chequered':!raceStart?'Grid':red?'Red flag':!playing?'Paused':lights[gp.flag]
 document.body.style.setProperty('--active',flags[gp.flag])
 $('tag').style.setProperty('--car',watch.color)
 put('signal',state);put('lap','Lap '+Math.min(70,gp.leader.lap+1)+' / 70')
 put('clock',elapsed(gp.t).slice(0,-4))
 let weather=gp.weather;put('weather','Track '+weather[2].toFixed(1)+'°C · '+(weather[3]?'Wet':'Dry'))
 put('go',done?'New session':red?'Restart on '+rubber[nextType].name+'s':playing?'Pause':raceStart?'Resume':gp.replay?'Play replay':'Start race')
 $('session').disabled=$('driver').disabled=raceStart&&!done
 $('slider').value=gp.t
 put('tag','P'+(gp.cars.indexOf(watch)+1)+'  '+watch.code+'  #'+watch.no)
 put('speed',watch.out?'OUT':watch.done?'FIN':Math.round(watch.v*3.6)+' km/h')
 $('mine').hidden=focusCar===gp.me
 const cut=gp.incident&&gp.flag===1
 if(cut){put('tag','INCIDENT  /  '+gp.incident.car.code);put('speed',Math.round(gp.incident.car.v*3.6)+' km/h');$('tag').style.setProperty('--car',gp.incident.car.color)}
 put('incident',cut?'SIMULATED · '+gp.incident.car.code+(gp.incident.kind==='spin'?' spin':' barrier impact'):red?'Red flag · tyre change available':gp.flag===2?'Safety car · no passing':gp.flag===4?'Rolling restart':gp.replay?'Recorded timing':c.pit?'Pit lane':'')
 put('action',done?'P'+(gp.cars.indexOf(c)+1)+' · '+c.code+'   /   '+gp.leader.code+' wins':red?'Session suspended':!raceStart?'Ready · '+c.code+' starts P'+c.grid:!playing?'Paused':'')
 put('heading',gp.replay?watch.name:c.code+' · '+c.team)
 put('position','P'+(gp.cars.indexOf(gp.replay?watch:c)+1)+' / 20')
 let active=gp.replay?watch:c,ty=rubber[active.tyre]
 let metrics=[['Tyre',ty.name],['Age',Math.floor(active.age)+' laps'],['Stops',active.stops],['Last lap',active.last?elapsed(active.last):'—']]
 if(!gp.replay)metrics[1]=['Life left','~'+Math.max(0,Math.round((ty.life-c.age)/plans[c.mode][1]))+' laps']
 let markup=metrics.map(([title,v])=>'<div><small>'+title+'</small>'+v+'</div>').join('')
 if($('metrics').dataset.key!==markup){$('metrics').dataset.key=markup;$('metrics').innerHTML=markup}
 $('strategy').hidden=gp.replay||done||c.done
 $('pace').disabled=red
 put('tyreLabel',!raceStart?'Starting tyres':red?'Restart tyres':'Next pit stop')
 for(let [i,k] of Object.keys(rubber).entries()){
 let btn=$('tyres').children[i],selected=k===(raceStart?nextType:c.tyre)
 btn.className=selected?'on':'';btn.disabled=c.pit&&!red
 btn.setAttribute('aria-pressed',selected)
 let estimate='~'+Math.round(rubber[k].life/plans[c.mode][1])+' laps'
 if(btn.lastChild.textContent!==estimate)btn.lastChild.textContent=estimate
 }
 $('box').hidden=!raceStart
 $('box').disabled=!red&&(c.pit||c.lap>=69||wrap(c.d)>L-420&&c.d>0)
 put('box',red?'Keep tyres & restart':c.pit?'In pit lane':c.box?'Cancel stop':'Pit for '+rubber[nextType].name+'s')
 put('advice',red?'Use the restart button above to change tyres for free, or keep this set.':c.box?'Stop reserved for '+rubber[c.box].name+' tyres.':gp.flag===2?'Field slowing. A stop under the safety car may cost fewer places.':c.age>ty.life*.83?'Grip is falling. Consider fresh tyres.':c.used.size<2?'Use two different compounds before the finish.':'Two compounds used. You can run to the finish if grip lasts.')
 put('summary',done?'Winner '+gp.leader.name+' · '+elapsed(gp.leader.line+gp.leader.penalty)+' · '+gp.cars.filter(v=>v.out).length+' retired.':gp.replay?'Grid P'+watch.grid+' · Official result '+(watch.status==='Retired'?'Retired':'P'+watch.finish)+(watch.penalty?' · Penalty +'+watch.penalty+'s':''):watch!==c?'Watching '+watch.code+'. Your calls still apply to '+c.code+'.':'')
 put('eventKind',gp.replay?'Recorded':'Simulation')
 let log=gp.events.length+'-'+gp.events[0]?.text
 if(log!==logKey){logKey=log;$('events').innerHTML=gp.events.map(e=>'<div><b>L'+e.lap+'</b>'+e.text+'</div>').join('')}
 timing();chart();teamStandings();soundscape()
}
function frame(now){
 let dt=clamp((now-previous)/1000,0,.12);previous=now
 if(playing){
 let remaining=dt*(gp.flag===1?1.6:+$('rate').value)
 if(gp.replay)gp.step(remaining)
 else while(remaining>1e-6&&!gp.ended&&gp.flag!==3){
 let step=Math.min(.1,remaining),f=gp.flag
 gp.step(step);remaining-=step
 if(gp.flag!==f)break
 }
 if(gp.ended||gp.flag===3)playing=false
 paint=true
 }
 if((playing&&now>=uiAt)||lastFlag!==gp.flag){sync();uiAt=now+200;lastFlag=gp.flag}
 if(paint){
 soundscape()
 let cut=gp.incident&&gp.flag===1
 if(renderer&&view!==3){
 try{renderer(gp,focusCar,view,cut)}catch(err){console.warn(err);fallback()}
 }
 if(view===3)drawMap(staticMap,gp,focusCar,true)
 else drawMap(mapCtx,gp,focusCar,false)
 paint=false
 }
 requestAnimationFrame(frame)
}
window.addEventListener('resize',()=>paint=true)
reset();requestAnimationFrame(frame)
