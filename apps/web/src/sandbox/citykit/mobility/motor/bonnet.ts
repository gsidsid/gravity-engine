import { X, Y, Z, type V } from '../../../vessel/geometry'
import { type Car, iron, seal } from '../../../urban/fleet/schedule'
import { sheet } from './die'
import { type Landing, blend, press } from './pressingDie'

type Course = { top: V[], low: V[] }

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
  const gutter=fine?4:2
  function form([z,w,h,r,x,y]: Landing): Course {
    const along=(z-ribs[0][0])/(ribs.at(-1)![0]-ribs[0][0])
    const fold=estate?.424+.043*along:.654+.117*along
    const slot=Math.min(.0045,w*.008)
    const bend=Math.min(r*.87,h*.93,.018)
    const fall=estate?.0063:.0058
    const spine=estate?.0057:.018*Math.min(1,.43+along*6,2.03-along*2)
    const crown=y+h
    const t=(u:number,v:number):V=>[x+u,crown+v,z]
    const land:V[]=[t(0,fall)]
    if(fine)land.push(t(.23*w,fall*.85),t((fold-.068)*w,.0013))
    land.push(t((fold-.022)*w,-.0016),t(fold*w-slot,-.0048),t(fold*w+slot,-.0048))
    if(fine)land.push(t((fold+.021)*w,-.0011))
    // A wide, low twin power bead continues under the slotted covers.
    // On the estate the reveal is inboard of the two nickel runners.
    const peak=estate?.694:.869
    if(fine)land.push(t(.5*(fold+peak)*w,.49*spine))
    land.push(t(peak*w,spine))
    if(fine)land.push(t(.921*w,spine*.866))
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
  const l=n/2-gutter-1,r=n/2+gutter
  press(b,b.ink,skin,1,0,l)
  press(b,iron,skin,1,l,l+1)
  press(b,b.ink,skin,1,l+1,r)
  press(b,iron,skin,1,r,r+1)
  press(b,b.ink,skin,1,r+1,n)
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
