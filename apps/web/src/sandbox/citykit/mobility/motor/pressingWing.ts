import type { V } from '../../../vessel/geometry'
import { type Car, down, seal, iron } from '../../../urban/fleet/schedule'
import { sheet, rubber, panel, edge } from './die'
import type { Frame, Rib } from './monocoque'
import { press } from './pressingDie'
import { fareWell } from './fareWell'

type Section=(frame:Frame,z:number)=>Rib

export function hireWing(b:Car,f:Frame,s:number,section:Section) {
  drawnWing(b,f,s,section,fareWell)
}

// Wheel wells, door skins and shoulders share a single set of station
// normals. The lower edge follows the arch all the way to the kick plate.
// At the top it meets the same belt line used for the doors and glazing.
export function drawnWing(b:Car,f:Frame,s:number,section:Section,well?:typeof fareWell) {
  const {r,fine,axles,t}=b
  const wagon=b.model===4
  const wall=b.track-b.halfTyre-.53*r
  const reach=f.arch+f.welt
  const out:V=[s,0,0]
  const at=(x:number,y:number,z:number):V=>[x*s,y,z]
  const rows:V[][]=[]
  const side=(rib:Rib,foot:V,recess:number)=>{
    const [z,,,x,y,w,h]=rib
    const p=(u:number,v:number)=>at(u,v,z)
    const d=foot[0]*s,l=foot[1],rise=y-l
    const point=(a:number,press:number)=>p(d+(x-d)*a-press,l+a*rise)
    // The recess dies out at both flanges. Its upper lip is tangent to
    // the crown, broad on the wagon and tighter on the low commuter.
    const rail=[foot,point(.524,recess)]
    if(fine)rail.push(point(.869,recess*.121-Math.min(.0026,rise*.018)))
    rail.push(p(x,y))
    if(fine)rail.push(p(x-(wagon?.0042:.0027),y+(wagon?.013:.0104)))
    rail.push(p(x-(wagon?.018:.021),y+(wagon?.023:.0207)),p(w,h))
    rows.push(rail)
  }
  const span=(from:number,to:number,first=false,last=false)=>{
    const ribs=[section(f,from),...f.ribs.filter(q=>q[0]>from+.0001&&q[0]<to-.0001),section(f,to)]
    let previous:V[]=[]
    for(let i=0;i<ribs.length;i++){
      const row=ribs[i], [z,h,x,,,,,cut]=row
      const well=(!first&&!i)||(!last&&i===ribs.length-1)
      const lower=[at(x-(well?0:.043),h,z),at(x,h+.034,z),at(x,r,z)]
      if(i||first)side(row,lower[2],well?0:cut)
      if(i){
        const a=previous[0],c=lower[0]
        sheet(b,iron,a,c,at(wall,c[1],c[2]),at(wall,a[1],a[2]),down)
        sheet(b,rubber,a,c,lower[1],previous[1],out)
        sheet(b,wagon?panel:iron,previous[1],lower[1],lower[2],previous[2],out)
      }
      if((first&&!i)||(last&&i===ribs.length-1)){
        const profile=[lower[0],lower[1],...rows.at(-1)!]
        for(let j=1;j<profile.length;j++){
          const a=profile[j-1],c=profile[j]
          t.face([a,c,[0,c[1],z],[0,a[1],z]],seal,[0,0,first?-1:1])
        }
      }
      previous=lower
    }
  }
  const arch=(center:number)=>{
    if(well)return well(b,f,s,center,section,side)
    const n=fine?32:16, rim:V[][]=[]
    for(let i=-1;i<=n+1;i++){
      const angle=Math.PI*Math.min(n,Math.max(0,i))/n
      const u=-Math.cos(angle),v=Math.sin(angle)
      const rib=section(f,center+reach*u)
      const [,low,x,w,h]=rib
      // Keep the certified inside radius through the full steering sweep.
      // The first few millimetres turn under the rolled outside edge.
      const lip=(raise:number,k:number,liner=false)=>{
        const radius=f.arch+k*f.welt
        const y=i<0||i>n?low:r+radius*v
        const camber=(wagon?.014:center>0?.026:.023)*v*v
        const p=x+(w-x)*Math.max(y-r,0)/(h-r)+camber*(1-.31*k)
        return at(liner?wall:Math.min(b.half-.003,p+raise),y,center+radius*u)
      }
      const fold=[lip(0,0,true),lip(-.011,0)]
      if(fine)fold.push(lip(.002,0),lip(.009,.073))
      fold.push(lip(.012,.253),lip(.011,.579),lip(0,1))
      rim.push(fold)
      if(i>0&&i<=n)side(rib,fold.at(-1)!,0)
    }
    // Exposed steel on the commuter at the turned edge. The estate has
    // a much broader replaceable stone guard with a dark inner flange.
    press(b,seal,rim,-s,0,1)
    if(fine){
      press(b,iron,rim,-s,1,2)
      press(b,wagon?rubber:edge,rim,-s,2,3)
    }
    press(b,wagon?panel:b.ink,rim,-s,fine?3:1)
    for(const row of [rim[0],rim.at(-1)!]){
      const back=at(wall,row[0][1],row.at(-1)![2])
      for(let j=1;j<row.length;j++)t.face([back,row[j-1],row[j]],iron,down)
    }
  }
  span(f.ribs[0][0],axles[0]-reach,true)
  arch(axles[0])
  span(axles[0]+reach,axles[1]-reach)
  arch(axles[1])
  span(axles[1]+reach,f.ribs.at(-1)![0],false,true)
  press(b,b.ink,rows,-s)
}
