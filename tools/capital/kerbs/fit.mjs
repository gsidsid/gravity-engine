import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {setTimeout as pause} from 'node:timers/promises'
const load=name=>library('../urban/'+name+'.ts')
const {paving}=await load('pavement/courts')
const {line,mast,lenses,signalPost,signalLight}=await load('signals/post')
const {across,way}=await load('pavement/surface')
const themes=process.argv[2]?[process.argv[2]]:['alpine','ice','badlands']
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
let rays=0,signals=0,courts=0
// Lens-to-eye occlusion against the actual mounting triangles.
function sight(g,eye,light) {
  const d=sub(eye,light), vertex=j=>g.pos.slice(3*g.idx[j],3*g.idx[j]+3)
  for(let j=0;j<g.idx.length;j+=3) {
    const axis=light[1]>4?0:2
    if(g.pos[g.idx[j]*3+axis]>=light[axis]&&g.pos[g.idx[j+1]*3+axis]>=light[axis]&&g.pos[g.idx[j+2]*3+axis]>=light[axis])continue
    const a=vertex(j),b=vertex(j+1),c=vertex(j+2)
    const e=sub(b,a),f=sub(c,a),h=cross(d,f),q=dot(e,h)
    if(Math.abs(q)<1e-11)continue
    const s=sub(light,a),u=dot(s,h)/q
    if(u<0||u>1)continue
    const t=cross(s,e),v=dot(d,t)/q
    if(v<0||u+v>1)continue
    const r=dot(f,t)/q
    assert(!(r>.000001&&r<1),'sight blocked '+eye+' '+light+' '+a+' '+b+' '+c)
  }
  rays++
}
function mastFit(theme,close) {
  const w=new Works()
  const bounds=capture(w)
  signalPost(w,theme,close)
  const g=w.g, base=bounds(), n=g.idx.length
  for(let i=0;i<g.pos.length;i+=3) {
    const x=g.pos[i],y=g.pos[i+1],z=g.pos[i+2]
    if(y<4.9)assert(Math.abs(x)<=.35701&&z+mast[1]>way+.24&&z<.356)
    if(y<.114)assert(z+mast[1]>way+.155)
    assert(y<=6.38)
  }
  const check=new Works()
  signalPost(check,theme,close)
  assert.deepEqual(check.g.idx,g.idx);assert.deepEqual(check.g.pos,g.pos);assert.deepEqual(check.g.shades,g.shades)
  for(const z of lenses)for(const x of [-12.09,-24,-65])for(const h of [1.09,3.21])for(const offset of [-.85,.85]) {
    const eye=[x-mast[0],h,2.35+offset-mast[1]]
    for(const k of [-1,0,1])sight(g,eye,[-.222,line+k*.061,z-.057*k])
  }
  for(const x of [-3.88,0,3.88])for(const h of [.93,1.72])for(const dy of [-.13,.13]) {
    sight(g,[x-mast[0],h,-way-mast[1]],[-.072,2.223+dy,-.349])
    sight(g,[x-mast[0],h,-way-mast[1]],[.072,2.223+dy,-.349])
  }
  // Reuse the stationary mask while cycling all four removable diffusers.
  // Only triangle pairs near the two cavities can touch the signal plates.
  for(const state of [0,1,2,3]) {
    const live=new Works(),snap=capture(live)
    signalLight(live,state)
    const active=snap(),id=state===3?0:state
    assert(Math.abs(live.g.pos[2]-lenses[id])<1e-8)
    assert(live.g.uv.every((v,i)=>i%2?v<-10:v>0))
    const parts=[...base.filter(p=>p.low[0]<-.16&&p.high[1]>5||p.low[2]<-.24&&p.high[1]>2&&p.low[1]<2.45)]
    // Each end of the housing is independent so test the two groups separately.
    for(const head of [true,false]){
      const stat=parts.filter(p=>head?p.low[1]>5:p.high[1]<3)
      const activeEnd=active.filter(p=>head?p.low[1]>5:p.high[1]<3)
      const m={pos:[],idx:[]},ranges=[]
      for(const [set,source] of [[stat,g],[activeEnd,live.g]])for(const p of set){
        const start=m.pos.length/3
        m.pos.push(...source.pos.slice(p.start*3,p.end*3))
        for(const v of source.idx)if(v>=p.start&&v<p.end)m.idx.push(v+start-p.start)
        ranges.push({start,end:m.pos.length/3,low:p.low.slice(),high:p.high.slice(),method:p.method})
      }
      const gaps=islands(m,ranges)
      assert(!gaps.some(group=>group.some(p=>p.start>=ranges[stat.length].start)), 'active lens disconnected')
      assert.equal(skins(m,ranges).length,0)
    }
    console.log('signal triangles',(n+live.g.idx.length)/3)
    signals++
  }
}
function footFit(theme,u,v,mask,lots) {
  const w=new Works()
  paving(w,theme,u,v,mask,false,2,lots,11)
  const {pos:p,idx,norm}=w.g
  let area=0,highest=0
  for(let i=0;i<idx.length;i+=3) {
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const patch=(p[b]-p[a])*(p[c+2]-p[a+2])-(p[b+2]-p[a+2])*(p[c]-p[a])
    assert(patch>1e-12&&norm[a+1]>0,'inverted walk or transition triangle '+[a,...p.slice(a,a+3),patch])
    area+=patch/2
  }
  for(let i=0;i<p.length;i+=3) {
    const x=Math.abs(p[i]),z=Math.abs(p[i+2]),y=p[i+1]
    if(!y)continue
    highest=Math.max(highest,y)
    const link=(mask>>(p[i]<0?2:0))&3
    assert(x>across+.035&&z>=way&&z<way+.155)
    assert(x<u-(link===2?14.36:link===1?33.1:20.16))
    if(p[i]*p[i+2]<0)assert(Math.abs(x-14.84)>=.364)
    assert(x<7.143||x>7.857||z<mast[1]-.355)
    assert(x<5.91||x>6.38||z<6.61-.27)
    assert(x<24.26||x>25.14||z<6.89-.44)
  }
  assert(highest>.085&&highest<=.112)
  assert(Math.abs(area-4*u*v+2*(u/28)*(v/17))<.00001,'surface area '+area)
  console.log('street triangles',idx.length/3)
  courts++
}
for(const t of themes) {
  for(const close of [false,true]) {
    mastFit(t,close)
    await pause(44)
  }
  footFit(t,128,93,0x12,[])
  footFit(t,158,106,0x51,[{x:39.5,z:32.3,u:21,v:23}])
  footFit(t,94,84,0x08,[{x:21,z:26,u:13,v:19.79}])
  console.log({theme:t,rays,signals,courts})
}
