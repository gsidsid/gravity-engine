import type { V, Coating } from '../../../vessel/geometry'
import { type Car, iron } from '../../../urban/fleet/schedule'
import { press } from '../motor/pressingDie'
import type { Section } from './form'

// Drawn steel returns. Preserve the measured tangent planes and seat the
// base on the original folded flange. Large dies take a second bend either
// side of the crown. Neither end face extends past its mounting plane.
export function formed(b:Car,m:Coating,ribs:Section[],origin:V=[0,0,0],sense=1,
  under:Coating=iron,cap:Coating=m){
  const deep=b.fine&&ribs.some(r=>r[5]>.061)
  const rows=ribs.map(([z,w,lo,hi,k,r,x=0])=>{
    const crown=Math.min(.0085,(hi-lo)*.046,r*.19)
    const at=(u:number,y:number):V=>[origin[0]+sense*(x+u),origin[1]+y,origin[2]+sense*z]
    const side=(s:number):V[]=>{
      const p=(u:number,v:number):V=>at(s*(w-u),v)
      const land=hi-crown
      const a=[p(k,lo),p(.261*k,lo+.268*k),p(0,lo+k),p(0,hi-r)]
      const arc=(q:number,f:number)=>p(q*r,land-f*(r-crown))
      if(deep)a.push(arc(.103,.562),arc(.327,.214))
      else a.push(arc(.256,.229))
      a.push(arc(1,0))
      return a
    }
    const row=[...side(-1),at(0,hi),...side(1).reverse()]
    row.push(row[0])
    return row
  })
  const n=rows[0].length-2,shoulder=n/2-1
  press(b,under,rows,1,0,1)
  if(cap===m)press(b,m,rows,1,1,n-1)
  else {
    press(b,m,rows,1,1,shoulder)
    press(b,cap,rows,1,shoulder,n-shoulder)
    press(b,m,rows,1,n-shoulder,n-1)
  }
  press(b,under,rows,1,n-1,n+1)
  for(const i of [0,rows.length-1])b.t.face(rows[i].slice(0,-1),m,[0,0,i?sense:-sense])
}
