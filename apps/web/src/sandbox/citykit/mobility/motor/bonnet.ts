import { X, Y, Z, type V } from '../../../vessel/geometry'
import { type Car, iron, seal } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { sheet } from './die'
import { type Landing, blend, press } from './pressingDie'

type Course = { top: V[], low: V[] }
const nickel=metal.satin(0x968c7a)
const anodised=metal.turned(0xd1ba91)
const lacquer=metal.enamel(0x22282b)

// The hire lid includes the demister risers in the actual crown. The
// estate draws a ridged centre around the bonnet stay instead. A narrow
// trough in each stamping empties into the cut edge ahead of the lamp.
export function bonnet(b: Car, ribs: Landing[]) {
  if (!b.mid) {
    b.t.loft(b.ink, ribs, [0,0,0], [Z,X,Y])
    return
  }
  const estate = b.model === 4
  const fine=b.fine
  const gutter=(fine?4:2)+(estate?3:0)
  function form([z,w,h,r,x,y]: Landing): Course {
    const along=(z-ribs[0][0])/(ribs.at(-1)![0]-ribs[0][0])
    const fold=estate?.424+.043*along:.654+.117*along
    const slot=Math.min(.0045,w*.008)
    const bend=Math.min(r*.87,h*.93,.018)
    const fall=estate?.0063:.0058
    const spine=estate?.015*Math.min(1,.36+along*3,3.77-along*3.55):
      .018*Math.min(1,.43+along*6,2.03-along*2)
    const crown=y+h
    const t=(u:number,v:number):V=>[x+u,crown+v,z]
    const land:V[]=[t(0,fall+(estate?.0065:0))]
    if(estate){
      // Form the blade and its dark plinth in the actual press. A
      // straight rail through the same hard points dives under the
      // double curvature of the lid near the optical pack.
      const tip=.0167-.0062*along
      land.push(t(tip,fall+.0055),t(tip+.004,fall+.0021),t(tip+.018,fall+.0008))
    }
    if(fine)land.push(t(.23*w,fall*.85),t((fold-.068)*w,.0013))
    land.push(t((fold-.022)*w,-.0016),t(fold*w-slot,-.0048),t(fold*w+slot,-.0048))
    if(fine)land.push(t((fold+.021)*w,-.0011))
    // A wide, low twin power bead continues under the slotted covers.
    // On the estate the reveal is inboard of the two nickel runners.
    const peak=estate?.693+.16*along:.869
    if(fine)land.push(t(.5*(fold+peak)*w,.49*spine))
    if(estate)land.push(t(peak*w-.006,spine),t(peak*w+.006,spine))
    else land.push(t(peak*w,spine))
    if(fine)land.push(t((peak+.052)*w,spine*.866))
    land.push(t(.962*w,spine*.395-.002))
    if(fine)land.push(t(.989*w,-.33*bend))
    land.push(t(w,-bend))
    const top=[...land.slice(1).reverse().map(([p,q]):V=>[2*x-p,q,z]),...land]
    return {top,low:top.map(([p]):V=>[p,y-h+.0007,z])}
  }
  const curves: Course[] = []
  for (let i=0;i<ribs.length-1;i++) {
    curves.push(form(ribs[i]))
    if (b.fine) for (const f of [1/3,2/3]) curves.push(form(blend(ribs,i,f)))
  }
  curves.push(form(ribs.at(-1)!))
  const last=curves.length-1,n=curves[0].top.length-1
  const skin=curves.map(c=>c.top)
  const c=n/2
  const fore=estate?3:0
  if(estate)press(b,anodised,skin,1,c-1,c+1)
  else press(b,b.ink,skin,1,c-gutter,c+gutter)
  for(const sign of [-1,1]){
    const span=(m:typeof iron,a:number,q:number)=>press(b,m,skin,1,
      c+(sign>0?a:-q),c+(sign>0?q:-a))
    if(estate){
      span(lacquer,1,fore)
      span(b.ink,fore,gutter)
    }
    span(iron,gutter,gutter+1)
    if(estate){
      const blade=gutter+(fine?4:2)
      span(b.ink,gutter+1,blade)
      span(nickel,blade,blade+1)
      span(b.ink,blade+1,c)
    }else span(b.ink,gutter+1,c)
  }
  for (let i=0;i<last;i++) {
    const a=curves[i], c=curves[i+1]
    for (const j of [0,n])
      sheet(b,iron,a.top[j],c.top[j],c.low[j],a.low[j],[j?1:-1,0,0])
    sheet(b,seal,a.low[0],a.low[n],c.low[n],c.low[0],[0,-1,0])
  }
  for (const i of [0,last]) {
    const {top,low}=curves[i]
    for(let k=0;k<n;k++)
      b.t.face([low[k],low[k+1],top[k+1],top[k]],i?b.ink:seal,[0,0,i?1:-1])
  }
}
