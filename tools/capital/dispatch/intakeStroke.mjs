// Node 24 hosted proof. Check the actual grip and counterweight spaces
// on the three fronts. The wheel plane is perpendicular to street +Z.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {yard}=await library('garages/yard.ts')
const {intake}=await library('garages/intake.ts')
const {rampX,rampHalf}=await library('garages/plan.ts')
const cutoff=rampX-rampHalf,edge=cutoff-.396
const tally={draws:0,grips:0,window:0,forks:0,reach:0}
const problems=new Map()
const identify=(tag,name,sample)=>{
  const key=tag+' '+name
  if(!problems.has(key))problems.set(key,sample)
}
function projection(g,v){
  const {pos,idx}=g
  const p=i=>pos.slice(i*3,i*3+3)
  const faces=[]
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=[p(idx[i]),p(idx[i+1]),p(idx[i+2])]
    if(Math.min(a[1],b[1],c[1])>2.3||Math.max(a[2],b[2],c[2])<v-.51)continue
    const x=a[0],y=a[1],r=b[0]-x,t=b[1]-y,u=c[0]-x,w=c[1]-y
    const d=r*w-t*u
    if(Math.abs(d)<1e-12)continue
    faces.push({x,y,r,t,u,w,d,z:v-a[2],zb:a[2]-b[2],zc:a[2]-c[2],
      low:Math.min(x,b[0],c[0]),hi:Math.max(x,b[0],c[0])})
  }
  return (x,y,from=-1)=>{
    let best=Infinity
    for(const f of faces){
      if(x<f.low-1e-8||x>f.hi+1e-8)continue
      const a=x-f.x,b=y-f.y
      const s=(a*f.w-b*f.u)/f.d,t=(b*f.r-a*f.t)/f.d
      if(s< -1e-8||t< -1e-8||s+t>1.00000001)continue
      const k=f.z+s*f.zb+t*f.zc
      if(k>=from&&k<best)best=k
    }
    return best
  }
}
for(const level of [1,2])for(const family of [99,100,101]){
  const tag=family+'/'+level
  const w=new Works(),b=yard(w,'badlands',family,level)
  intake(b,cutoff)
  const ray=projection(w.g,b.v)
  const x=edge-1.831-.264,h=1.512
  tally.draws++
  let space=1,bore=1
  for(let i=0;i<128;i++){
    const d=(i+.233)*Math.PI/64,cs=Math.cos(d),sn=Math.sin(d)
    const a=x+.27*cs,y=h+.27*sn
    const front=ray(a,y)
    if(!(front>=.0239&&front<.035))identify(tag,'rim',[a,y,front])
    // The clearance cylinder is sampled from just behind the grip.
    for(const rad of [.238,.254,.269,.284,.296]){
      const behind=ray(x+rad*cs,h+rad*sn,.071)
      if(!(behind>=.131&&behind<.27))identify(tag,'hand',[i,rad,behind])
      space=Math.min(space,behind-.069)
      tally.grips++
    }
    if(y<1.2||y>1.84)identify(tag,'reach',[a,y])
    tally.reach++
  }
  // A dry blade 220 by 96 should have a clear path on every paired skid.
  // Central shell is the depth stop, not an unbounded air pocket.
  const n=family===99?1:family===100?2:4,first=-b.u+.584
  const step=(edge-first-3.769)/n
  const pitch=.226*Math.min(2.76,step-1.749)
  for(let i=0;i<n;i++)for(const sign of [-1,1]){
    const centre=first+step*(i+.5)+sign*pitch
    for(let j=-11;j<=11;j++)for(let k=-4;k<=4;k++){
      const x=centre+j*.01,y=.672+k*.012,back=ray(x,y)
      if(!(back>.396&&back<.407))identify(tag,'tine',[i,x,y,back])
      bore=Math.min(bore,back)
      tally.forks++
    }
    for(const s of [-1,1])for(const [r,a] of [[.195,0],[0,.112]]){
      const lip=ray(centre+s*r,.672+s*a)
      if(!(lip>.139&&lip<.207))identify(tag,'skirt',[i,s,r,lip])
      tally.window++
    }
  }
  console.log({tag,space,bore})
}
console.log(tally,[...problems])
assert.equal(tally.draws,6)
assert.equal(problems.size,0)
