import { type V, add, mul, sub } from '../../vessel/geometry'
import { type Exhibition, polar, route, tone } from './exhibition'

// Marlowe. Two lengths of translucent botanical tissue share a luminous
// basal seam. The capillary beds and the rolled edge follow the *same*
// surface parametrisation as the membrane, including under animation.
const pearl=0xffead9, warm=0xeaced0, coral=0xdf8d80, wine=0x873c51, moss=0x8b9991
const pi=Math.PI
const path=(n:number,at:(t:number)=>V)=>Array.from({length:n+1},(_,i)=>at(i/n))
const bell=(t:number)=>Math.sin(pi*t)
const mix=(a:V,b:V,t:number)=>add(a,mul(sub(b,a),t))

function leaf(e: Exhibition, hand:number) {
  const {theme,film,line}=e
  const frost=theme==='ice',dry=theme==='badlands'
  const spiral=frost?1.27:dry?1.99:1.63
  const rise=hand===1?737:687
  const group=route.outer+(hand===1?.13:.61)
  const tip=hand===1?pearl:coral
  function point(u:number,t:number,d=0):V {
    const f=Math.max(0,bell(t)),shape=Math.pow(f,.801),width=.033+shape
    const crease=1-Math.abs(u)
    const r=33+(270+28*hand)*shape+55*t+width*(45*u*u+11*Math.cos(u*14.8+t*9)*crease)
    const angle=hand*(pi*.5+.11)+spiral*(t-.5)+u*width*(dry?.872:1.04)
    const y=215+rise*t+width*(hand*u*56-37*u*u+15*Math.sin(6*t+u*3.2))
    return polar(r-d*width,y,angle)
  }
  // Split soffit. Viewed through the outer film, the underside appears
  // pearly at oblique angles and copper in the thicker central crease.
  for(const skin of [0,1])film(group,skin?13:18,24,(q,t)=>{
    const u=2*q-1
    const edge=Math.abs(u)
    const tone0=tone(skin?moss:wine,skin?warm:coral,.18+t*.74)
    const colour=tone(tone0,tip,.15+.6*edge*edge)
    return {p:point(u,t,skin*(18+43*(1-u*u))),rgb:colour,
      weight:(skin?.114:.326)*(.68+.38*t+.861*edge*edge)}
  })
  line(group,coral,8.3,path(37,t=>point(0,t)))
  line(group,pearl,3.7,path(37,t=>point(.009,t)))
  for(const side of [-1,1]){
    line(group,tip,5.2,path(34,t=>point(side,t)))
    line(group,pearl,2.3,path(22,t=>point(side,.19+.81*t,21)))
    const n=frost?10:dry?7:9
    for(let j=0;j<n;j++){
      const t0=.028+(j+.25*(side+1))*.86/n
      const span=Math.min(.217,.97-t0)
      const branch=(s:number,delta=0)=>point(side*(.011+.962*s**1.32),t0+span*Math.pow(s,.71)+delta*(1-.7*t0))
      line(group,j%3?warm:pearl,j%3?2.64:4.53,path(9,s=>branch(s)))
      if(j+1<n)for(const f of [.36,.631,.838]){
        line(group,tone(warm,tip,f),1.33,path(4,t=>branch(f+.116*t,.059*t*(.52+.48*bell(t0)))))
      }
    }
    // Interrupted polygonal cells in the upper blade. Nonuniform scale,
    // curvature and partial junctions keep the tissue out of a regular grid.
    for(let j=0;j<5;j++)for(let i=0;i<3;i++){
      if((i*5+j+(side+1))%7===2)continue
      const q=.159+.163*i+.066*(j%2)
      const t=.339+.091*j+.014*Math.sin(i*2.3+j)
      const ring=path(6,v=>{
        const a=v*2*pi+.17*j
        return point(side*(q+(.094+.011*Math.cos(2*i+j))*Math.cos(a)),
          t+.049*Math.sin(a)+.029*Math.cos(a),7)
      })
      line(group,i===0?pearl:warm,i===0?1.78:1.17,ring)
    }
  }
}

// A single cell, optically doubled. Its interior stays open when the
// seam appears edge-on. The vein folds inwards to the illuminated wall.
function seed(e:Exhibition,a:number,b:number,w:number,z:number,hand:number){
  const {film,line}=e
  const group=route.inner+(hand>0?.32:.92)
  const point=(u:number,v:number):V=>{
    const f=bell(v),t=u*2*pi
    const p=polar(2+w*f**.731*(.83+.13*Math.cos(3*t+5*v)),a+(b-a)*v,t+1.31*v)
    return add(p,[hand*(z+27*Math.cos(3*v)),0,21*Math.sin(v*4.2)])
  }
  film(group,16,18,(u,v)=>({p:point(u,v),rgb:tone(coral,pearl,v),weight:.186+.062*Math.cos(u*2*pi)}))
  for(let j=0;j<7;j++)line(group,j%3===0?pearl:coral,j%3?1.731:3.346,path(24,t=>point(j/7,t)))
  for(const t of [.204,.43,.72])line(group,warm,1.761,path(22,u=>point(u,t+.057*Math.cos(6.283*u))))
  const top=point(.12,1),bottom=point(.73,0)
  for(let i=0;i<4;i++)line(group,i%2?coral:pearl,2.7,path(15,t=>
    mix(mix(bottom,top,t),point(t*.61+.25*i,t),.41+.17*Math.cos(4.23*t))))
}

export function* serevin(e:Exhibition){
  const {feed,film,line}=e
  feed(warm,wine,36,223)
  for(const hand of [-1,1]){
    leaf(e,hand)
    yield
  }
  seed(e,292,708,137,31,1)
  seed(e,492,861,84,52,-1)
  for(let i=0;i<4;i++){
    const a=2*pi*i/4
    const group=route.filament+i*.239
    const vein=(u:number,t:number)=>polar(26+76*bell(t),173+634*t,a+3.1*t+u*.51)
    film(group,3,17,(u,t)=>({p:vein(u,t),weight:.16,rgb:tone(pearl,coral,t)}))
    line(group,coral,2.721,path(23,t=>vein(0,t)))
  }
  // Tiny bright glints follow the receding edge of the membrane.
  for(let j=0;j<41;j++){
    const t=(j+.48)/41,a=2.39996*j,r=111+212*bell(.12+.65*t)
    const q=polar(r,546+t*409,a)
    line(route.filament+t*.967,j%3?warm:pearl,2.29+Math.sin(a*4),
      [q,add(q,[3.6*Math.cos(a),7.39+3.97*Math.cos(a*3.71),3.6*Math.sin(a)])])
  }
}
