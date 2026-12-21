(()=>{
const canvas=$('world'),g=canvas.getContext('2d')

let side=0,previous=0,velocity=0
const playCar=raceAudio($('sound'),true)
function poly(c,...p){g.fillStyle=c;g.beginPath();for(let [x,y] of p)g.lineTo(x,y);g.closePath();g.fill()}
function rect(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
function disc(c,x,y,r){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
let bend,cam,F,H,W,horizon
const roadOffsets=new Float32Array(200)
function shapeRoad(d){
 let slope=0
 for(let z=1;z<roadOffsets.length;z++){
 let curve=track.curve(d+(z-6)/track.length)
 slope+=Math.max(-.014,Math.min(.014,curve))*.67
 roadOffsets[z]=roadOffsets[z-1]+.65*Math.tanh(slope/.65)
 }
}
function point(x,y,z){
 let k=F/z,j=Math.floor(z),offset=roadOffsets[j]+(roadOffsets[j+1]-roadOffsets[j])*(z-j)
 return [W/2+(x-cam+offset)*k,horizon+(2.65-y)*k]
}
function strip(c,x1,x2,z,t){poly(c,point(x1,0,z),point(x2,0,z),point(x2,0,t),point(x1,0,t))}
function car(x,z,color,tyre,glow){
 let black='#10111a',grey='#343849'
 function box(dx,y,d,w,h,len,c){
 let a=x+dx-w/2,b=a+w,t=z+d,u=t+len
 poly(c,point(a,y,t),point(b,y,t),point(b,y+h,t),point(a,y+h,t))
 poly(c,point(a,y+h,t),point(a,y+h,u),point(b,y+h,u),point(b,y+h,t))
 poly('#ffffff28',point(a,y+h,t),point(a,y+h,u),point(b,y+h,u),point(b,y+h,t))
 let e=x>cam?a:b
 poly('#171923',point(e,y,t),point(e,y+h,t),point(e,y+h,u),point(e,y,u))
 }
 poly('#09091588',point(x-1.32,0,z-.36),point(x+1.3,0,z-.36),point(x+1.16,0,z+4.8),point(x-1.2,0,z+4.7))
 box(0,.09,3.95,2.32,.12,.55,color)
 for(let s of [-1,1])box(s*.94,0,3,.4,.71,.73,black)
 box(0,.12,.18,1.75,.18,3.8,black)
 box(0,.28,.38,1.43,.36,2.7,color)
 box(0,.57,.8,.64,.25,2.25,black)
 let [hx,hy]=point(x,.93,z+2.25);disc('#ecf8ff',hx,hy,F*.204/(z+2.25))
 box(0,.64,.73,.39,.47,1.18,color);box(0,1.08,1.1,.47,.08,.2,black)
 for(let s of [-1,1]){
 box(s*.93,.015,.22,.49,.83,.89,black)
 box(s*.93,.05,.208,.035,.73,.016,tyre)
 box(s*.29,.23,.05,.08,.66,.17,grey)
 box(s*.86,.66,-.04,.06,.47,.47,color)
 }
 box(0,.76,0,1.72,.29,.32,black);box(0,1.05,0,1.76,.055,.4,color)
 for(let i=-3;i<=3;i++)box(i*.14,.045,0,.044,.2,.39,grey)
 let [a,b]=point(x,.42,z);g.shadowBlur=glow?26:9;g.shadowColor=glow?'#57ffff':'#ff283e'
 rect(glow?'#9effff':'#ff2044',a-F*.076/z,b,F*.152/z,F*.126/z);g.shadowBlur=0
 g.fillStyle=color;g.textAlign='center';g.font='italic 900 '+F*.195/z+'px Arial';g.fillText('PITWALL',a,point(x,.84,z)[1])
}
function sky(dist){
 let grad=g.createLinearGradient(0,0,0,horizon)
 ;['#182048','#64447b','#ee756d','#ffcb82'].forEach((c,i)=>grad.addColorStop(i/3,c))
 rect(grad,0,0,W,horizon+2)
 let sun=W*.68-11000*bend
 g.shadowColor='#ffbe64';g.shadowBlur=36;disc('#ffe8a6',sun,horizon-66,41);g.shadowBlur=0
 for(let j=0;j<3;j++){
 let path=[[0,horizon+1]]
 for(let x=0;x<=W+10;x+=10){
 let q=x+dist*.16+j*207
 path.push([x,horizon-52+j*17+18*Math.sin(q*.014)+10*Math.sin(q*.035)+4*Math.cos(q*.11)])
 }
 poly(['#a65369','#623e62','#302940'][j],...path,[W+10,horizon+1])
 }
}

const images=[new Image(),null,null,new Image()]
images[0].onload=()=>{
 for(let i of [1,2]){
 let layer=document.createElement('canvas');layer.width=768;layer.height=512
 let ctx=layer.getContext('2d')
 ctx.drawImage(images[0],0,0,768,512)
 let pixels=ctx.getImageData(0,0,768,512),a=pixels.data
 for(let j=0;j<a.length;j+=4){
 let r=a[j],v=a[j+1],b=a[j+2]
 if(v>b+20&&v>r*.93){
 a[j]=i===1?v:b;a[j+1]=b+(v-b)*(i===1?.43:.69);a[j+2]=i===1?b:v
 }
 }
 ctx.putImageData(pixels,0,0);images[i]=layer
 }
}
images[0].src='lime.webp';images[3].src='sky.webp'
function line(c,w,a,b){
 g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()
}
function wall(x,y,h,z,t,color){
 poly(color,point(x,y,z),point(x,y+h,z),point(x,y+h,t),point(x,y,t))
}
const crowd=document.createElement('canvas')
crowd.width=crowd.height=160
{
 let c=crowd.getContext('2d')
 for(let j=0;j<7;j++){
 let y=12+22*j
 c.fillStyle='#87949e';c.fillRect(0,y+7,160,4)
 for(let m=0;m<13;m++){
 let r=(m*17+j*13)%31,x=m*12+6
 c.fillStyle=['#223042','#f5d4aa','#e95936','#98a8af','#bc914c','#232537'][r%6]
 c.beginPath();c.ellipse(x,y,4,6,0,0,7);c.fill()
 c.fillStyle=r%2?'#bd9579':'#262631';c.beginPath();c.arc(x,y-6,3,0,7);c.fill()
 }
 }
}
function scenery(s,z,t,i){
 let x=s*8.2,k=F/z
 if(z<3)return
 if(z>68){wall(x,0,3,z,t,"#46534f");return}
 if((i+10)%48<25){
 let a=s*11
 wall(a,0,5,z,t,'#3d4550')
 let [u,v]=point(a,4.75,z),[r,h]=point(a,4.75,t)
 if(z<68&&Math.abs(r-u)>1){
 g.save()
 g.transform((r-u)/160,(h-v)/160,0,4*k/160,u,v)
 g.drawImage(crowd,0,0)
 g.restore()
 }
 wall(a,4.85,.4,z,t,'#101d2c')
 poly('#273446',point(a,5.25,z),point(s*9,5.8,z),point(s*9,5.8,t),point(a,5.25,t))
 wall(s*9,5.8,.17,z,t,'#d4d9d7')
 line('#182534',k*.09,point(a,3.4,z),point(s*9,5.8,z))
 }else{
 let [a,b]=point(s*11,0,z)
 for(let m=0;m<7;m++){
 let r=1.2+.55*Math.cos(i*3+m)
 disc(['#243e38','#405331','#586335','#293e2e'][m%4],a+s*k*(m*.55),b-k*(1.6+Math.sin(i+m*.7)*.9),k*r)
 }
 }
 wall(x,0,1.06,z,t,i%8<4?'#173344':'#dfecda')
 wall(x,.95,.09,z,t,'#f3f4ea')
 wall(x,0,.14,z,t,'#141b20')
 wall(x,1.06,2.56,z,t,'#25334228')
 for(let h=1.2;h<3.7;h+=z>32?1:.4)line('#25344185',.55,point(x,h,z),point(x,h,t))
 line('#283139',Math.max(.5,k*.045),point(x,1,z),point(x,3.65,z))
 if(i%6===0){
 let a=point(x,7,z),b=point(s*7.45,7.4,z)
 line('#35404a',k*.075,point(x,1,z),a);line('#35404a',k*.07,a,b)
 rect('#262d33',b[0]-.5*k,b[1],k,.24*k)
 rect('#fff9df',b[0]-.46*k,b[1]+k*.05,k*.92,.14*k)
 }
}
function racer(c,x,z){
 let im=images[c.id]
 if(!im?.width||im.complete===false)return car(x,z,colors[c.id],tyres[c.type][1],false)
 let [a,b]=point(x,0,z),w=F*2.92/z,h=w*im.height/im.width
 g.save();g.translate(a,b-w*.04);g.scale(1,.19);disc(shadowColor(),0,0,w*.68);g.restore()
 function shadowColor(){let p=g.createRadialGradient(0,0,0,0,0,w*.68);p.addColorStop(0,'#000000ef');p.addColorStop(.7,'#030509bf');p.addColorStop(1,'#0000');return p}
 g.drawImage(im,a-w/2,b-h,w,h)
}
function scene(d){
 const travel=d*768,offset=travel%4,skyline=images[3]
 if(skyline.complete&&skyline.width)g.drawImage(skyline,-W*.13-bend*W*12,0,W*1.26,horizon+5)
 else sky(travel)
 rect('#85898d',0,horizon,W,H)
 for(let n=42;n>=0;n--){
 let z=4*n+4.1-offset,t=z+4,i=n+Math.floor(travel/4),odd=i%2
 if(n===0)z=Math.min(z,3.7)
 strip(odd?'#6d8439':'#768b40',-400,400,z,t)
 strip('#16796e',-6.8,6.8,z,t)
 strip(odd?'#575b60':'#565a5f',-5.6,5.6,z,t)
 for(let s of [-1,1]){
 strip(odd?'#df443d':'#f7f4e9',s*5.55,s*6.23,z,t)
 strip('#faf9ec',s*5.34,s*5.47,z,t)
 for(let j of [.9,2.85]){
 strip('#171f261a',s*j,s*(j+.5),z,t)
 strip('#10181f12',s*(j+.1),s*(j+.32),z,t)
 }
 if(i%64<12&&i%3===0){
 strip('#ecebe8bb',s*1.7,s*3.6,z,z+.1)
 strip('#ecebe8bb',s*1.7,s*1.8,z,z+.95)
 strip('#ecebe8bb',s*3.5,s*3.6,z,z+.95)
 }
 scenery(s,z,t,i)
 }
 }
 let haze=g.createLinearGradient(0,horizon,0,horizon+95)
 haze.addColorStop(0,'#ffecd355');haze.addColorStop(1,'#ffffff00')
 rect(haze,0,horizon,W,95)
 let objects=[]
 for(let c of field){
 let z=c.id?5.75+(distance(c)-d)*512:5.75
 if(z<4.2||z>150)continue
 let x=c.id?(c.id===1?-3.55:3.55):side
 if(c.id&&inPit(player))x=c.id===1?-3:0
 objects.push([z,()=>racer(c,x,z)])
 }
 objects.sort((a,b)=>b[0]-a[0]).forEach(o=>o[1]())
}
let drawnKey
window.renderDrive=now=>{
 let dt=Math.min(.08,(now-previous)/1000);previous=now

 let d=distance(player),fx=0
 let i=+$('venue').value
 bend=Math.max(-.006,Math.min(.006,track.curve(d)*.42))
 velocity=speed(player)
 side=inPit(player)?3.7:bend*140;cam=side*.7
 playCar((!started||running)&&!finished)
 let width=canvas.clientWidth,height=canvas.clientHeight
 if(!width||!height)return
 let key=[width,height,time,i,started,running,images[0].complete,images[3].complete,!!images[1],player.type].join("-")
 if(drawnKey===key)return
 drawnKey=key
 H=540;W=H*width/height;F=510-fx*50;horizon=188
 let scale=Math.min(2.5,Math.max(2,width*(window.devicePixelRatio||1)/W))
 if(canvas.width!==Math.round(W*scale)||canvas.height!==Math.round(H*scale)){canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale)}
 g.setTransform(scale,0,0,scale,0,0);g.imageSmoothingQuality='low'
 shapeRoad(d)
 scene(d,fx)
 let gear=velocity<1?'N':driveGear(velocity)
 let hud=Math.round(velocity)+' <small>km/h · '+(gear==='N'?'N':'Gear '+gear)+'</small>'
 if($('hud').dataset.text!==hud){$('hud').innerHTML=hud;$('hud').dataset.text=hud}

 let msg=inPit(player)?(velocity<1?'CHANGING TYRES':'PIT LANE'):player.lap===N?'FINISH':''
 if($('notice').textContent!==msg)$('notice').textContent=msg
}
})()
