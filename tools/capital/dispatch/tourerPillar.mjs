// Hosted only. Sample the connecting tissue between the actual glazing
// rail and the exposed outside wall of each rear light post from both
// sides and different camera heights. The full production car is used.
import {Works,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const point=(v,n)=>v.slice(3*n,3*n+3)
const {abs,min,max}=Math
const at=(a,b,k)=>a.map((x,j)=>x+(b[j]-x)*k)
const post=[[.822,1.023,-2.151,.064],[.789,1.156,-2.069,.069],
  [.739,1.364,-1.927,.079],[.694,1.471,-1.836,.066]]
function perspective(g,eye,target){
  const f=unit(sub(target,eye)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  function project(p){
    const q=sub(p,eye),z=dot(q,f)
    return [dot(q,right)/z,dot(q,up)/z,1/z]
  }
  const panels=[]
  for(let j=0;j<g.idx.length;j+=3){
    const positions=g.idx.slice(j,j+3).map(i=>point(g.pos,i))
    if(positions.every(q=>q[2]>-1.638)||positions.every(q=>q[1]<.961))continue
    const [p,q,r]=positions.map(project)
    const b=sub(q,p),c=sub(r,p),det=b[0]*c[1]-b[1]*c[0]
    if(abs(det)<1e-12)continue
    panels.push({p,b,c,det,l:min(p[0],q[0],r[0]),h:max(p[0],q[0],r[0]),
      k:min(p[1],q[1],r[1]),j:max(p[1],q[1],r[1])})
  }
  return function shoot(pt){
    const [s,t,d]=project(pt)
    let back=false
    for(const {l,h,k,j,p,b,c,det} of panels){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[0])*c[1]-(t-p[1])*c[0])/det,w=((t-p[1])*b[0]-(s-p[0])*b[1])/det
      if(i< -1e-7||w< -1e-7||i+w>1.0000001)continue
      if(1/(p[2]+b[2]*i+c[2]*w)>1/d+.26)continue
      // A front-facing triangle has negative signed area here because
      // our second projected coordinate is positive **up**.
      if(det<0)return 2
      back=true
    }
    return +back
  }
}
let issues=0
for(const theme of (process.env.THEMES??'alpine').split(','))for(const lod of [0,1,2]){
  const work=new Works()
  fleet(work,theme,4,lod)
  for(const [j,eye] of [[.183,1.137,-4.79],[2.542,1.216,-4.719],[-2.542,1.216,-4.719],
    [2.087,.649,-3.816],[2.817,1.804,-3.942]].entries()){
    const shoot=perspective(work.g,eye,[0,1.22,-1.951])
    for(const s of [-1,1]){
      let probes=0,misses=0,inverted=0,longest=0,peak
      for(let k=0;k<post.length-1;k++)for(let u=0;u<24;u++){
        const [x,y,z,w]=at(post[k],post[k+1],(u+.17)/24)
        const t=(y-.978)/(1.481-.978),window=[s*(.841+(.694-.841)*t-.146),y,-2.103+(.337*t)]
        const guide=[s*x,y,z-w]
        let run=0
        for(let i=0;i<=48;i++){
          const h=shoot(at(window,guide,i/48))
          probes++
          if(h===2){run=0;continue}
          if(++run>longest){peak=[k,u,i,window.map(x=>+x.toFixed(4)),guide.map(x=>+x.toFixed(4))];longest=run}
          if(h)inverted++
          else misses++
        }
      }
      if(inverted||misses)issues++
      console.log(theme,lod,j,s,{probes,misses,inverted,longest},peak?JSON.stringify(peak):'')
    }
  }
}
console.log({issues})
if(issues)process.exitCode=1
