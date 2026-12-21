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
