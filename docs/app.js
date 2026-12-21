const $=id=>document.getElementById(id)
let plan='MH',a=36,b=48,wear=1,loss=20.7,timer,lines
const choices=['MH','HM','MHH','MHM','MMH','HHM','HMM','HMH']
function race(s,x,y){
 let t=0,i=0,age=0,out=[0]
 for(let l=1;l<=N;l++){
  let m=s[i]=='M'
  t+=(m?.568:0)+(m?.022:.048)*++age*wear
  if(l==x||s.length==3&&l==y){t+=loss;i++;age=0}
  out.push(t)
 }
 return out
}
function optimize(){
 let min=Infinity
 for(let s of choices)for(let x=10;x<=(s.length==2?N-10:N-20);x++)
 for(let y=x+10;y<=(s.length==2?x+10:N-10);y++){
  let t=race(s,x,y)[N]
  if(t<min-1e-8){min=t;plan=s;a=x;b=s.length==2?N-20:y}
 }
 setup()
}
function slider(id,name,min,max,step,val,unit,change){
 let box=document.createElement('div')
 box.innerHTML='<label for="'+id+'">'+name+'<b></b></label><input type=range id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'">'
 let input=box.lastChild
 function show(){box.querySelector('b').textContent=input.value+unit}
 input.oninput=()=>{show();change(+input.value);update()}
 show();return box
}
function setup(){
 let two=plan.length==3
 $('one').className=two?'':'active';$('two').className=two?'active':''
 $('seq').innerHTML=choices.filter(s=>s.length==plan.length).map(s=>'<option value="'+s+'">'+s.split('').join(' → ')+'</option>').join('')
 $('seq').value=plan
 $('controls').replaceChildren(slider('first','First pit lap',10,two?b-10:N-10,1,a,'',v=>{a=v;if(two)$('second').min=a+10}))
 if(two)$('controls').append(slider('second','Second pit lap',a+10,N-10,1,b,'',v=>{b=v;$('first').max=b-10}))
 $('conditions').replaceChildren(slider('wear','Tyre degradation',.5,3,.1,wear,'×',v=>wear=v),slider('loss','Pit lane loss',12,30,.1,loss,' s',v=>loss=v))
 update()
}
function fmt(v){return (v>.005?'+':'')+(Math.abs(v)<.005?'0.00':v.toFixed(2))+'s'}
function stop(){clearInterval(timer);timer=null;$('play').textContent='▶  Replay'}
function update(){
 stop();$('lap').value=N
 $('details').textContent=N+' laps  •  '+maps[index][2]+' km  •  '+loss+'s pit loss  •  '+wear+'× wear'
 let lengths=plan.length==2?[a,N-a]:[a,b-a,N-b]
 $('bars').innerHTML=lengths.map((n,i)=>'<div style="flex:'+n+';background:'+(plan[i]=='M'?'#ffcf49':'#e1e6ee')+'">'+plan[i]+' '+n+'</div>').join('')
 let ref=race('MH',scale(31)),gap=r=>r.map((t,i)=>t-ref[i])
 lines=[gap(race(plan,a,b)),gap(race('MHH',scale(18),scale(45)))]
 let n=lines[0][N],p=n-lines[1][N]
 $('pos').textContent='P'+(1+(n>1e-7)+(p>1e-7))
 $('pos').style.color=Math.max(n,p)<1e-7?'#c0ff48':'white'
 $('nor').textContent=fmt(n);$('pia').textContent=fmt(p)
 draw()
}
function draw(){
 let l=+$('lap').value,values=lines.flat(),lo=Math.floor(Math.min(...values)/5)*5,hi=Math.ceil(Math.max(...values)/5)*5
 let x=i=>42+i*592/N,y=v=>12+185*(hi-v)/(hi-lo)
 let svg='',line=(u,v,w,z,c)=>'<path d="M'+u+' '+v+' L'+w+' '+z+'" stroke="'+c+'"/>'
 let txt=(u,v,t)=>'<text x="'+u+'" y="'+v+'" fill="#aab3bf" font-size="13" text-anchor="middle">'+t+'</text>'
 for(let i=0;i<=4;i++){let v=lo+i*(hi-lo)/4;svg+=line(42,y(v),634,y(v),'#30353c')+txt(18,y(v)+5,+v.toFixed(1))}
 for(let i=0;i<=N;i+=10)svg+=txt(x(i),222,i)
 svg+=line(42,y(0),634,y(0),'#a3abb7')+line(x(l),10,x(l),198,'#727b88')
 for(let j of [1,0]){
 let c=j?'#ff9845':'#c0ff48',r=lines[j]
 svg+='<polyline fill="none" stroke-width="3" stroke="'+c+'" points="'+r.slice(0,l+1).map((v,i)=>x(i)+','+y(v)).join(' ')+'"/><circle cx="'+x(l)+'" cy="'+y(r[l])+'" r="5" fill="'+c+'"/>'
 }
 $('chart').innerHTML=svg
 $('readout').textContent='Lap '+l+' / '+N+'   ·   You '+fmt(lines[0][l])+'   ·   Piastri '+fmt(lines[1][l])
 let t=$('track'),pt=t.getPointAtLength(t.getTotalLength()*l/N)
 $('car').setAttribute('cx',pt.x);$('car').setAttribute('cy',pt.y)
}
$('lap').oninput=()=>{stop();draw()}
$('play').onclick=()=>{
 if(timer)return stop()
 if(+$('lap').value==N)$('lap').value=1
 draw();$('play').textContent='Ⅱ  Pause'
 timer=setInterval(()=>{if(++$('lap').value>=N)stop();draw()},145)
}
$('one').onclick=()=>{if(plan.length==3){plan='MH';a=scale(36);setup()}}
$('two').onclick=()=>{if(plan.length==2){plan='MHH';a=scale(20);b=scale(45);setup()}}
$('seq').onchange=e=>{plan=e.target.value;update()}
$('best').onclick=optimize
let N,index=0,game,frame
const scale=v=>Math.round(v*N/70)
const lab=document.querySelector('section')
function circuit(i){
 cancelAnimationFrame(frame);stop();game=null;lab.hidden=false;$('game').hidden=true
 index=i
 let [name,n,km,pit,w,path]=maps[i]
 N=n;loss=pit;wear=w;plan='MH';a=scale(36);b=scale(48)
 $('lap').max=N;$('track').setAttribute('d',path)
 $('name').textContent=name
 $('tag').textContent=i?'What-if race · Hungary model':'Hungary 2025 · Notebook model'
 $('details').textContent=N+' laps  •  '+km+' km  •  '+loss+'s pit loss'
 $('tracks').querySelectorAll('button').forEach((btn,j)=>btn.className=i===j?'picked':'')
 $('start').textContent='▶  Race challenge'
 setup()
}
maps.forEach(([name,,,,,path],i)=>{
 let btn=document.createElement('button')
 btn.innerHTML='<svg viewBox="0 0 300 190"><path d="'+path+'" stroke="currentColor" stroke-width="10" fill="none"/></svg>'+name
 btn.onclick=()=>circuit(i);$('tracks').append(btn)
})
$('reset').onclick=()=>circuit(index)
$('bars').onclick=e=>{
 let i=[...$('bars').children].indexOf(e.target)
 if(i<0)return
 let s=plan.split('');s[i]=s[i]=='M'?'H':'M'
 if(new Set(s).size==1)s[(i+1)%s.length]=plan[i]
 plan=s.join('');setup()
}
$('chart').onclick=e=>{
 let rect=$('chart').getBoundingClientRect()
 $('lap').value=Math.round(((e.clientX-rect.left)*650/rect.width-42)*N/592)
 stop();draw()
}
function marker(f){
 let t=$('track'),p=t.getPointAtLength(t.getTotalLength()*f)
 $('car').setAttribute('cx',p.x);$('car').setAttribute('cy',p.y)
}
function begin(){
 stop();cancelAnimationFrame(frame);lab.hidden=true;$('game').hidden=false
 $('start').textContent='↻  Restart challenge'
 game={lap:0,time:0,tyre:'M',age:0,hard:false,stops:0,caution:5*(2+Math.floor(Math.random()*(Math.floor(N/5)-4))),rivals:[race('MH',scale(31)),race('MHH',scale(18),scale(45))]}
 marker(0);render()
}
function render(){
 let g=game,l=g.lap,done=l==N
 let order=[['You',g.time],['Norris',g.rivals[0][l]],['Piastri',g.rivals[1][l]]].sort((a,b)=>a[1]-b[1])
 let rank=1+order.filter(r=>r[1]<g.time-1e-7).length
 $('status').textContent=(done?'Finish · '+(!g.hard?'Disqualified':'P'+rank):'Lap '+l+' / '+N)+'  ·  '+g.tyre+'  ·  '+g.age.toFixed(1)+' wear laps'
 $('board').innerHTML=order.map(([driver,time],i)=>'<div><small>P'+(order.filter(r=>r[1]<time-1e-7).length+1)+'</small> '+(driver=='You'?'<b>You</b>':driver)+'<br>'+ (time-order[0][1]<1e-7?'Leader':fmt(time-order[0][1]))+'</div>').join('')
 let cheap=l==g.caution,cost=loss*(cheap?.55:1),count=Math.min(5,N-l)
 $('radio').textContent=done?(!g.hard?'You needed a stint on Hards.':(rank==1?'Podium top step!':'Try a different pit window.')+' Finished with '+g.stops+' stops.'):
 (cheap?'Yellow flag! Pit now for 45% less time. ':'')+(g.hard?'Both compounds used. ':'Use Hards before the finish. ')+(l?'Pit costs '+cost.toFixed(1)+'s. ':'')+'Next turn covers '+count+' laps.'
 $('actions').replaceChildren()
 function action(title,fn,disabled=false){
 let btn=document.createElement('button');btn.textContent=title;btn.onclick=fn;btn.disabled=disabled;$('actions').append(btn)
 }
 if(done){action('Race again',begin);action('Back to lab',leave);return}
 for(let [label,mode] of [['Hold pace',0],['Push',1],['Conserve',-1]])action(label,()=>turn(mode))
 for(let tyre of ['H','M'])action('Pit → '+(tyre=='H'?'Hard':'Medium'),()=>turn(0,tyre),!l)
 function turn(mode,tyre){
 if(tyre){g.tyre=tyre;g.age=0;g.time+=cost;g.hard||=tyre=='H';g.stops++}
 for(let j=0;j<count;j++){
 g.age+=mode==1?1.65:mode==-1?.6:1
 g.time+=(g.tyre=='M'?.568:0)+(g.tyre=='M'?.022:.048)*wear*g.age-mode*.25
 g.lap++
 }
 $('actions').querySelectorAll('button').forEach(btn=>btn.disabled=true)
 let start=performance.now()
 function animate(now){
 let f=Math.min(1,(now-start)/650)
 marker((l+f*count)/N)
 if(f<1)frame=requestAnimationFrame(animate)
 else render()
 }
 frame=requestAnimationFrame(animate)
 }
}
function leave(){
 cancelAnimationFrame(frame);game=null;lab.hidden=false;$('game').hidden=true;$('start').textContent='▶  Race challenge';draw()
}
$('start').onclick=begin;$('exit').onclick=leave
circuit(0)
