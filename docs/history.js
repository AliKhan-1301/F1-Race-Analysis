const el=id=>document.getElementById(id),put=(id,v)=>el(id).textContent=v
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length
function median(a){let s=a.slice().sort((x,y)=>x-y);return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2}
const fuel=3.3/70,points={M:[],H:[]},losses=[],drivers=Object.values(raceData)
function stint(pits,i){let start=pits.filter(p=>p<i).at(-1)||0;return [start?'H':'M',i-start]}
for(let d of drivers){
 let cutoff=median(d.ms)*1.07
 d.ms.forEach((t,i)=>{
 let l=i+1,[c,age]=stint(d.pit,l)
 if(i&&t<cutoff&&!d.pit.includes(l)&&!d.pit.includes(i))points[c].push([age,t/1000+i*fuel])
 })
 for(let l of d.pit)losses.push((d.ms[l-1]+d.ms[l]-2*median([l-3,l-2,l+1,l+2].map(k=>d.ms[k])))/1000)
}
function fit(rows){
 let x=avg(rows.map(r=>r[0])),y=avg(rows.map(r=>r[1]))
 let slope=avg(rows.map(([a,b])=>(a-x)*(b-y)))/avg(rows.map(([a])=>(a-x)**2))
 return [y-slope*x,slope]
}
const reg={M:fit(points.M),H:fit(points.H)},loss=avg(losses)
function run(s,a,b,w=1,p=loss){
 let i=0,age=0
 return Array.from({length:70},(_,j)=>{
 let [base,k]=reg[s[i]],t=base+k*w*(++age)-fuel*j
 if(j+1===a||s.length===3&&j+1===b){i++;age=0;t+=p}
 return t
 })
}
function gaps(x,y){let t=0;return [0,...x.map((v,i)=>t+=v-y[i])]}
let [n,p]=drivers.map(d=>d.ms.map(v=>v/1000)),mn=run('MH',31),mp=run('MHH',18,45),real=gaps(p,n),sim=gaps(mp,mn)
const signed=v=>(v>1e-7?'+':'')+(Math.abs(v)<1e-7?0:v).toFixed(3)+'s'
put('actual',signed(real[70]));put('model',signed(sim[70]));put('error',Math.abs(real[70]-sim[70]).toFixed(3)+'s')
put('fit','Linear fits on '+(points.M.length+points.H.length)+' of 140 laps after excluding lap 1, pit in/out laps and times at or above 107% of each driver’s median. Add 0.04714s per completed lap to correct for fuel. Fitted lap seconds = intercept + slope × tyre age − fuel correction. '+['M','H'].map(c=>c+' intercept '+reg[c][0].toFixed(4)+'s, slope '+reg[c][1].toFixed(4)+'s/lap').join('. ')+'. Mean pit loss '+loss.toFixed(3)+'s.')
el('track').setAttribute('d',maps[0][5])
const orders=['MH','HM','MHH','MHM','MMH','HHM','HMH','HMM']
for(let s of orders)el('seq').add(new Option(s.split('').join(' → '),s))
let best,custom,show=false,timer
function rank(w,cost){
 let winners=[null,null]
 for(let s of orders){
 let two=+(s.length===3)
 for(let a=10;a<=(two?50:60);a++)for(let b=a+10;b<=(two?60:a+10);b++){
 let age=0,t=0
 for(let j=0;j<s.length;j++){
 let k=(j===0?a:j===1&&two?b:70)-age,[base,slope]=reg[s[j]]
 t+=k*base+w*slope*k*(k+1)/2;age+=k
 }
 t+=cost*(1+two)-fuel*70*69/2
 if(!winners[two]||t<winners[two].t-1e-8)winners[two]={s,a,b,t}
 }
 }
 return winners
}
let original=rank(1,loss)
put('analysis','The fitted model favours a one-stop by '+(original[1].t-original[0].t).toFixed(1)+'s over the fastest two-stop. It identifies the winner but overstates the margin by '+(sim[70]-real[70]).toFixed(3)+'s.')
function choose(s,a,b=45){
 el('seq').value=s;el('a').max=60;el('a').value=a;el('b').min=20;el('b').value=b
}
function change(){
 let s=el('seq').value,two=s.length===3
 el('second').hidden=!two;el('a').max=two?50:60
 let a=+el('a').value;el('b').min=two?a+10:20
 let b=Math.max(a+10,+el('b').value);if(two)el('b').value=b
 let w=+el('wear').value,cost=Math.abs(+el('loss').value-loss)<1e-8?loss:+el('loss').value
 put('av',a);put('bv',b);put('wv',w.toFixed(1)+'×');put('lv',cost.toFixed(3)+'s')
 let lens=two?[a,b-a,70-b]:[a,70-a]
 el('stints').innerHTML=lens.map((l,i)=>'<div style="flex:'+l+';background:'+(s[i]==='M'?'#ffd355':'#ecf2ff')+'">'+s[i]+l+'</div>').join('')
 let you=run(s,a,b,w,cost),ref=run('MH',31,0,w,cost),rival=run('MHH',18,45,w,cost)
 custom=gaps(you,ref)
 let win=rank(w,cost);best=win[0].t<=win[1].t?win[0]:win[1]
 put('result',signed(custom[70])+' vs Norris')
 put('other',signed(gaps(you,rival)[70])+' vs Piastri. Negative means faster.')
 put('best','Fastest plan · '+best.s.split('').join(' → ')+' · Pit '+best.a+(best.s.length===3?' & '+best.b:'')+' · '+(you.reduce((a,b)=>a+b)-best.t+1e-8).toFixed(2)+'s quicker than your plan.')
 show=s!=='MH'||a!==31||w!==1||cost!==loss
 el('yourKey').hidden=!show
 put('note','Only your scenario uses these settings. The recorded gap and original fitted model stay fixed.')
 let csv=['lap,norris_s,piastri_s,norris_tyre,piastri_tyre,norris_pit,piastri_pit,model_norris_s,model_piastri_s,actual_gap_s,model_gap_s,scenario_s,scenario_gap_vs_scenario_norris_s,wear_multiplier,pit_loss_s']
 n.forEach((v,i)=>csv.push([i+1,v,p[i],...drivers.map(d=>stint(d.pit,i+1).join('')),...drivers.map(d=>+d.pit.includes(i+1)),mn[i],mp[i],real[i+1],sim[i+1],you[i],custom[i+1],w,cost].join(',')))
 el('csv').href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv.join('\n'))
 draw()
}
function draw(){
 let l=+el('lap').value,series=[[real,'#c0ff48',''],[sim,'#ffac63','7 5']]
 if(show)series.push([custom,'#79c7ff',''])
 let all=series.flatMap(r=>r[0]),lo=Math.floor(Math.min(...all)/5)*5,hi=Math.ceil(Math.max(...all)/5)*5
 let x=i=>45+620*i/70,y=v=>15+214*(hi-v)/(hi-lo)
 let line=(a,b,c,d,color)=>'<path stroke="'+color+'" d="M'+a+' '+b+'L'+c+' '+d+'"/>',label=(x,y,t)=>'<text x="'+x+'" y="'+y+'" fill="#b8c4d3" font-size="14" text-anchor="middle">'+t+'</text>',svg=''
 for(let i=0;i<=5;i++){let v=lo+(hi-lo)*i/5;svg+=line(45,y(v),665,y(v),'#303c49')+label(21,y(v)+5,Math.round(v))}
 for(let i=0;i<=70;i+=10)svg+=label(x(i),253,i)
 svg+=line(45,y(0),665,y(0),'#98a3ac')+line(x(l),12,x(l),231,'#8198ad')
 for(let [arr,color,dash] of series){
 let pts=arr.map((v,i)=>x(i)+','+y(v))
 for(let [data,opacity] of [[pts,.22],[pts.slice(0,l+1),1]])svg+='<polyline fill="none" stroke="'+color+'" stroke-width="3" stroke-dasharray="'+dash+'" opacity="'+opacity+'" points="'+data.join(' ')+'"/>'
 svg+='<circle r="5" fill="'+color+'" cx="'+x(l)+'" cy="'+y(arr[l])+'"/>'
 }
 el('graph').innerHTML=svg;put('counter','Lap '+l+' / 70')
 put('read','Recorded '+signed(real[l])+' · Model '+signed(sim[l])+(show?' · Your plan '+signed(custom[l]):''))
 el('rows').innerHTML=drivers.map((d,j)=>'<tr><td>'+['Norris','Piastri'][j]+(d.pit.includes(l)?' · PIT':'')+'</td><td>'+stint(d.pit,l).join(' ')+'</td><td>'+([n,p][j][l-1]).toFixed(3)+'s</td><td>'+([mn,mp][j][l-1]).toFixed(3)+'s</td></tr>').join('')
}
function pause(){clearInterval(timer);timer=null;put('play','▶ Replay')}
el('play').onclick=()=>{if(timer)return pause();if(+el('lap').value===70)el('lap').value=1;draw();put('play','Ⅱ Pause');timer=setInterval(()=>{if(++el('lap').value>=70)pause();draw()},350)}
el('lap').oninput=()=>{pause();draw()}
el('jump').onchange=e=>{if(e.target.value){pause();el('lap').value=e.target.value;e.target.value='';draw()}}
el('graph').onclick=e=>{pause();let r=e.currentTarget.getBoundingClientRect();el('lap').value=Math.round(((e.clientX-r.left)*680/r.width-45)*70/620);draw()}
for(let id of ['seq','a','b','wear','loss'])el(id).oninput=change
el('nor').onclick=()=>{choose('MH',31);change()}
el('pia').onclick=()=>{choose('MHH',18,45);change()}
el('optimal').onclick=()=>{choose(best.s,best.a,best.b);change()}
el('reset').onclick=()=>{pause();el('lap').value=70;el('wear').value=1;el('loss').value=loss;el('nor').click()}
el('reset').click()
