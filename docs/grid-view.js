'use strict'
// The centreline is the same arclength lookup used by the physics and replay.
const points=circuit.points
const scaleM=L/points.reduce((s,[x,z],i)=>s+Math.hypot(x-points[(i+1)%720][0],z-points[(i+1)%720][1]),0)
function centre(d){
 const u=wrap(d)*720/L,i=Math.floor(u),t=u-i,a=points[i],b=points[(i+1)%720]
 return [(a[0]+t*(b[0]-a[0])-150)*scaleM,(a[1]+t*(b[1]-a[1])-95)*scaleM]
}
function pose(d,lane=0){
 let [x,z]=centre(d),[a,b]=centre(d-5),[c,e]=centre(d+5)
 let yaw=Math.atan2(a-c,b-e)
 return {x:x+Math.cos(yaw)*lane,z:z-Math.sin(yaw)*lane,yaw}
}
function drawMap(ctx,r,watch,large){
 const w=ctx.canvas.width,h=ctx.canvas.height,s=Math.min(w/180,h/201)
 ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(s,s)
 if(large){
 ctx.fillStyle='#12252b';ctx.fillRect(-w,-h,2*w,2*h)
 ctx.strokeStyle='#ffffff08';ctx.lineWidth=.3
 for(let i=-300;i<300;i+=10){ctx.beginPath();ctx.moveTo(i,-110);ctx.lineTo(i,110);ctx.moveTo(-300,i);ctx.lineTo(300,i);ctx.stroke()}
 }
 ctx.lineJoin='round';ctx.beginPath()
 points.forEach(([x,y])=>ctx.lineTo(x-150,y-95));ctx.closePath()
 for(let [color,width] of [['#050b10',large?9:6],['#94a5b0',large?7.5:3],['#394953',large?6:1]]){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 }
 if(large){ctx.strokeStyle='#eee';ctx.lineWidth=.25;ctx.setLineDash([2,2]);ctx.stroke();ctx.setLineDash([])}
 for(const c of [...r.cars.filter(c=>c!==watch),watch]){
 if(c.out&&r.incident?.car!==c)continue
 let p=pose(c.d,c.lane),x=p.x/scaleM,z=p.z/scaleM,k=c===watch
 ctx.save();ctx.translate(x,z)
 if(large&&(k||c===r.me||r.cars.indexOf(c)<3)){
 ctx.font='bold 4px monospace';ctx.fillStyle='white';ctx.fillText(c.code,4,-3)
 }
 if(large&&r.incident?.car===c){ctx.beginPath();ctx.arc(0,0,8+2*Math.sin(r.t*4),0,7);ctx.strokeStyle='#ff683a';ctx.lineWidth=1;ctx.stroke()}
 ctx.rotate(p.yaw+c.spin)
 ctx.beginPath();ctx.arc(0,0,k?4.6:2.6,0,7);ctx.fillStyle=c.color;ctx.fill();ctx.lineWidth=k?1.3:.6;ctx.strokeStyle=k?'white':'#071018';ctx.stroke()
 if(large){ctx.fillStyle='#0b1620';ctx.fillRect(-1,-1.8,2,3.6);ctx.fillRect(-1.8,1.3,3.6,.6)}
 ctx.restore()
 }
 ctx.restore()
}
function scene3d(canvas){
 const T=THREE,renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.09,1500)
 scene.background=new T.Color(0xb7d5e2);scene.fog=new T.FogExp2(0xd5d7c8,.0029)
 const sky=new T.TextureLoader().load('sky.webp',tex=>{tex.colorSpace=T.SRGBColorSpace;scene.background=tex;window.dispatchEvent(new Event('resize'))})
 scene.add(new T.HemisphereLight(0xe1efff,0xb3a287,1.95))
 const sun=new T.DirectionalLight(0xffe7c1,2.35);sun.position.set(-85,88,-52);scene.add(sun)
 const M=new T.MeshStandardMaterial({vertexColors:true,roughness:.59,metalness:.22})
 const basic=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(.5,.5,1,16),sphere=new T.SphereGeometry(.5,12,8),cone=new T.ConeGeometry(.5,1,7)
 const toColor=(c)=>new T.Color(c)
 // Batch static parts into one vertex buffer per model.
 function batch(){
 const pos=[],rgb=[],norm=[],ind=[],u=new T.Vector3(),node=new T.Object3D(),normal=new T.Matrix3()
 function add(geo,x,y,z,w,h,d,c,ax=0,ay=0,az=0){
 let start=pos.length/3,attr=geo.attributes,col=toColor(c)
 node.position.set(x,y,z);node.scale.set(w,h,d);node.rotation.set(ax,ay,az,'YXZ');node.updateMatrix()
 normal.getNormalMatrix(node.matrix)
 for(let i=0;i<attr.position.count;i++){
 u.fromBufferAttribute(attr.position,i).applyMatrix4(node.matrix);pos.push(u.x,u.y,u.z)
 u.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normal);norm.push(u.x,u.y,u.z)
 rgb.push(col.r,col.g,col.b)
 }
 for(let j of geo.index.array)ind.push(start+j)
 }
 function mesh(mat=M){
 let geo=new T.BufferGeometry()
 for(let [k,v] of Object.entries({position:pos,color:rgb,normal:norm}))geo.setAttribute(k,new T.Float32BufferAttribute(v,3))
 geo.setIndex(ind);return new T.Mesh(geo,mat)
 }
 return {add,mesh,box:(...v)=>add(cube,...v)}
 }
 const dark=0x121722,carbon=0x242837
 function chassis(col,accent){
 let {add,box,mesh}=batch()
 box(0,.12,0,1.75,.095,3.72,dark)
 add(sphere,0,.36,-.15,1.02,.65,4.6,col)
 add(sphere,0,.49,.6,.61,.94,2.64,col)
 add(sphere,0,.64,-.38,.63,.5,.94,dark)
 add(sphere,0,.79,-.36,.395,.41,.43,accent)
 add(sphere,0,.86,.14,.4,.39,.46,col)
 add(sphere,0,.87,.27,.31,.27,.36,dark)
 box(0,.7,.93,.048,.57,1.34,col,.21)
 box(0,.24,-2.08,.27,.18,1.18,col,.06)
 for(let i=0;i<3;i++)box(0,.105+i*.059,-2.58+i*.12,1.94,.047,.18,i===2?col:carbon,-.2)
 box(0,.89,2.06,1.29,.145,.31,dark,.19)
 box(0,1.002,2.17,1.28,.055,.13,col,.55)
 box(0,.62,1.96,1.16,.06,.26,carbon,.16)
 box(0,.28,1.98,.14,.19,.13,0xff2525)
 add(cyl,0,.54,1.84,.17,.36,.17,dark,Math.PI/2)
 for(let n=-4;n<=4;n++)box(n*.145,.17,1.85,.02,.18,.55,dark,-.14)
 for(let s of [-1,1]){
 add(sphere,.49*s,.37,.26,.78,.55,2.48,col)
 add(sphere,.49*s,.405,.5,.8,.18,2.22,accent)
 add(sphere,.49*s,.375,-.71,.61,.36,.38,dark)
 box(s*.65,.74,2.04,.05,.58,.45,col)
 box(s*.16,.67,1.98,.037,.51,.085,carbon)
 box(s*.955,.165,-2.42,.034,.24,.58,col)
 box(s*.29,.86,-.37,.03,.03,.75,dark)
 box(s*.15,.86,-.76,.34,.03,.03,carbon,0,s*.35)
 box(s*.5,.63,-.8,.25,.1,.17,col)
 for(let z of [-1.55,1.5]){
 for(let level of [.21,.44])for(let k of [-1,1])box(s*.53,level,z+k*.14,.75,.038,.045,carbon,0,k*s*.47)
 add(cyl,s*.81,.36,z,.726,z>0?.39:.32,.726,0x101215,0,0,Math.PI/2)
 add(cyl,s*(z>0?1.009:.975),.36,z,.45,.02,.45,0x383d44,0,0,Math.PI/2)
 add(cyl,s*(z>0?1.023:.989),.36,z,.16,.023,.16,accent,0,0,Math.PI/2)
 }
 }
 box(0,.755,-.74,.03,.23,.03,carbon,-.18)
 return mesh()
 }
 // Road edges follow the measured centreline. All distances in world metres.
 function ribbon(start,end,height,color,period=0,other=color){
 const pos=[],idx=[],cols=[]
 for(let i=0;i<720;i++){
 const c=toColor(period&&Math.floor(i/period)%2?other:color)
 for(let [q,offset] of [[i,start],[i,end],[i+1,end],[i+1,start]]){
 let p=pose(q*L/720,offset);pos.push(p.x,height,p.z);cols.push(c.r,c.g,c.b)
 }
 const k=i*4;idx.push(k,k+1,k+2,k,k+2,k+3)
 }
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.setIndex(idx)
 geo.computeVertexNormals()
 scene.add(new T.Mesh(geo,basic))
 }
 let grass=new T.Mesh(new T.PlaneGeometry(3600,3600),new T.MeshLambertMaterial({color:0x66834c}))
 grass.rotation.x=-Math.PI/2;grass.position.y=-.05;scene.add(grass)
 ribbon(-8,-5.9,0,0x397777)
 ribbon(5.9,8,0,0x397777)
 ribbon(-5.95,5.95,.018,0x484c54)
 for(let sign of [-1,1]){
 ribbon(5.46*sign,5.62*sign,.029,0xf2eddb)
 ribbon(5.8*sign,6.62*sign,.032,0xf0eadf,1,0xcd4538)
 ribbon(1.04*sign,1.46*sign,.021,0x42454d)
 }
 let env=batch()
 function block(d,lane,y,w,h,len,col){
 let p=pose(d,lane);env.box(p.x,y,p.z,w,h,len,col,0,p.yaw)
 }
 for(let i=0;i<360;i++){
 let d=i*L/360
 for(let s of [-1,1]){
 let pad=d>L-430||d<255
 block(d,10*s,.58,.48,1.18,13.2,i%5<2?0xe6ece8:0x22475c)
 block(d,10*s,1.99,.09,1.9,.1,0x384557)
 block(d,10*s,2.84,.06,.06,13.2,0x697982)
 if(pad&&s===1){
 block(d,17,3.25,9,6.5,12.35,0xadb4b6)
 block(d,12.36,4.6,.25,2,12.1,0x344653)
 block(d,12.24,2.2,.36,.4,12,i%2?0xe9463a:0x192530)
 block(d,16.5,6.62,10.8,.2,12.5,0xe5e3d5)
 for(let k=-4;k<=4;k+=4)block(d+k,12.32,1.1,.4,2,3.55,0x212732)
 }else if((pad||i%87<14)&&s<0){
 for(let j=0;j<6;j++){
 block(d,s*(14+j*1.3),1+j*.77,1.4,.72,12.3,0x55626c)
 for(let k=0;k<6;k++)block(d+k*2-5,s*(14+j*1.3),1.74+j*.77,1,.68,1.8,[0x788da7,0xe66b30,0x2d3c4a,0xe5daba,0xb62b3c][(i+j*4+k*3)%5])
 }
 block(d,s*17,8.3,11,.27,12.8,0xb5bdba)
 block(d,s*21,4.2,.3,8.4,.3,0x526471)
 }else{
 let p=pose(d,s*(17+5*Math.sin(i*17.4))),h=5+3*Math.sin(i*3.7)
 env.add(cone,p.x,h*.5,p.z,h*.86,h,h*.86,i%3===0?0x2e5039:0x426447)
 }
 if(i%8===0){block(d,s*9.7,4.4,.12,8.8,.12,0x444853);block(d,s*9.6,8.85,.52,.35,1.85,0xf4ece1)}
 }
 if(i%60===0){
 for(let s of [-1,1])block(d,9*s,3.6,.35,7.2,.55,dark)
 block(d,0,7,18.6,1.8,.9,0x182433)
 block(d,0,6.18,18.6,.12,.95,0xc0ff48)
 }
 }
 for(let i=0;i<20;i++){
 let z=-i*8,s=i%2?-1.6:1.6
 block(z+3,s,.042,2.6,.016,.13,0xf5f4e3)
 }
 for(let j=0;j<36;j++)for(let k=0;k<2;k++)block(k*.32,j*.31-5.45,.05,.31,.018,.32,(j+k)%2?0xffffff:0x161619)
 scene.add(env.mesh(basic))
 const textCanvas=document.createElement('canvas');textCanvas.width=512;textCanvas.height=64
 let tx=textCanvas.getContext('2d');tx.font='italic 900 53px Arial';tx.fillStyle='#f9faff';tx.textAlign='center';tx.fillText('///   PITWALL',256,51)
 let tex=new T.CanvasTexture(textCanvas);tex.colorSpace=T.SRGBColorSpace
 let banner=new T.Mesh(new T.PlaneGeometry(14,1.55),new T.MeshBasicMaterial({map:tex,transparent:true}))
 for(let i=0;i<6;i++){let p=pose(L*i/6-.5),o=banner.clone();o.position.set(p.x,7,p.z);o.rotation.y=p.yaw;scene.add(o)}
 let shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64
 let sh=shadowCanvas.getContext('2d'),shade=sh.createRadialGradient(32,32,8,32,32,32)
 shade.addColorStop(0,'#000000d0');shade.addColorStop(1,'#00000000');sh.fillStyle=shade;sh.fillRect(0,0,64,64)
 let shadow=new T.Mesh(new T.PlaneGeometry(3.65,7.8),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.056
 const cars=new Map(),rings=new T.TorusGeometry(.283,.014,5,36)
 for(let c of GP_DATA.drivers){
 let o=chassis(c.color,c.grid%2?0xffe346:0xd3f4ff)
 let plate=document.createElement('canvas')
 plate.width=384;plate.height=64
 let ink=plate.getContext('2d')
 ink.fillStyle='#101720';ink.fillRect(0,0,384,64)
 ink.fillStyle=c.color;ink.fillRect(0,0,88,64)
 ink.fillStyle='#ffffff';ink.font='italic 900 47px Arial';ink.textAlign='center'
 ink.fillText(c.no,44,49);ink.fillText(c.team.replace(' F1 Team','').toUpperCase(),233,49,270)
 let lettering=new T.CanvasTexture(plate);lettering.colorSpace=T.SRGBColorSpace
 let badge=new T.Mesh(new T.PlaneGeometry(1.24,.19),new T.MeshBasicMaterial({map:lettering}))
 badge.position.set(0,.899,2.24);badge.rotation.x=-.16;o.add(badge)
 o.add(shadow.clone());o.trim=new T.MeshBasicMaterial()
 for(let s of [-1,1])for(let z of [-1.55,1.5]){
 let band=new T.Mesh(rings,o.trim);band.rotation.y=Math.PI/2;band.position.set(s*(z>0?1.011:.98),.36,z);o.add(band)
 }
 scene.add(o);cars.set(c.code,o)
 }
 const sc=batch()
 sc.box(0,.55,0,2,.77,4.4,0xc6ced1);sc.box(0,1.05,.1,1.7,.62,2.54,0x1b333f)
 for(let s of [-1,1])for(let z of [-1.47,1.47])sc.add(cyl,s*.9,.32,z,.61,.32,.61,dark,0,0,Math.PI/2)
 let safety=sc.mesh(),beacon=new T.Mesh(new T.BoxGeometry(1.5,.18,.37),new T.MeshBasicMaterial({color:0xff9416}));beacon.position.y=1.45;safety.add(beacon);scene.add(safety)
 let smoke=[]
 for(let k=0;k<18;k++){
 let o=new T.Mesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xd7dce0}))
 scene.add(o);smoke.push(o)
 }
 let size=''
 const fragments=[]
 const shard=new T.BoxGeometry(.19,.045,.12),mat=new T.MeshLambertMaterial({color:0x1b1e25})
 for(let n=0;n<21;n++){
  let o=new T.Mesh(shard,mat);scene.add(o);fragments.push(o)
 }
 return function render(r,watch,view,cut){
 let w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 let dim=w+','+h
 if(dim!==size){
 size=dim;renderer.setPixelRatio(Math.min(2,1920/w,Math.max(1.45,window.devicePixelRatio||1)))
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
 }
 let e=r.incident
 for(let c of r.cars){
 let o=cars.get(c.code),p=pose(c.d,c.lane)
 if(c.done&&r.ended)p=pose(-8*r.cars.indexOf(c),r.cars.indexOf(c)%2===0?-1.5:1.5)
 o.visible=(!c.out&&!c.done||c===watch||r.ended&&!c.out||c===e?.car&&r.t-e.at<28)&&!(view===1&&c===watch&&!cut)
 o.position.set(p.x,.045,p.z);o.rotation.y=p.yaw+c.spin;o.trim.color.set(rubber[c.tyre].col)
 }
 safety.visible=r.flag===2
 if(safety.visible){
 let p=pose(r.leader.d+23);safety.position.set(p.x,.04,p.z);safety.rotation.y=p.yaw;beacon.material.color.set(Math.floor(r.t*4)%2?0xff7800:0xffec67)
 }
 smoke.forEach((o,i)=>{
 let t=e?r.t-e.at-i*.095:-1
 o.visible=!!e&&t>0&&t<4
 if(o.visible){let p=pose(e.origin+e.speed*(.4+i*.035),e.lane+(7-e.lane)*i/18);o.position.set(p.x+Math.sin(i*40)*t,.15+t*.78,p.z+Math.cos(i*26)*t);o.scale.setScalar(.3+t*.56);o.material.opacity=.27*(1-t/4)}
 })
 fragments.forEach((o,i)=>{
 let t=e?r.t-e.at-1.72:-1
 o.visible=t>0&&t<7&&e.kind!=='spin'
 if(!o.visible)return
 let p=pose(e.origin+e.speed*1.05+(i%5-2)*Math.min(3,t*3),8.4-Math.min(1.8,t)*(i%7)*.49)
 o.position.set(p.x,.08+Math.max(0,(1+i%4)*t-4*t*t),p.z)
 o.rotation.set(.4,Math.min(t,1.5)*(3+i),.2)
 })
 let d=r.ended&&!watch.out?-8*r.cars.indexOf(watch):watch.d,l=r.ended&&!watch.out?(r.cars.indexOf(watch)%2===0?-1.5:1.5):watch.lane,cam=pose(d-8.4,l*.88),look=pose(d+11,l*.4),height=2.55,y=.45
 if(view===1){cam=pose(d-.6,l);look=pose(d+19,l);height=1.09;y=.91}
 if(view===2){cam=pose(d-22,1);look=pose(d+8);height=20;y=0}
 if(cut&&e){cam=pose(e.car.d+13,-5);look=pose(e.car.d,e.car.lane);height=3.6;y=.7}
 camera.position.set(cam.x,height,cam.z);camera.lookAt(look.x,y,look.z)
 if(r.ended){let end=pose(-36,4);camera.position.set(end.x,34,end.z);let grid=pose(-48);camera.lookAt(grid.x,0,grid.z)}
 renderer.render(scene,camera)
 }
}
