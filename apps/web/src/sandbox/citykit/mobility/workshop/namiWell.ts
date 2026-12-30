import type { V } from '../../../vessel/geometry'
import { type Car, down, iron } from '../../../urban/fleet/schedule'
import { type Frame, type Rib } from '../motor/monocoque'
import { lining, rubber, panel } from '../motor/die'
import { press } from '../motor/pressingDie'
import { drawnWing } from '../motor/pressingWing'

type Section=(frame:Frame,z:number)=>Rib

// The door outer closes onto the two spring stations. Between them the
// inner pressing steps inward to clear the pull recess and the sill lip.
// Preserve the glazing ledges and both end pressings at every distance.
export function namiWing(b:Car,f:Frame,s:number,section:Section){
  const end=f.arch+f.welt,lo=b.axles[0]+end,hi=b.axles[1]-end
  const ribs:Rib[]=[]
  for(const row of f.ribs){
    const z=row[0]
    if(z<lo+.0001||z>hi-.0001)ribs.push(row)
    else if(z<-.86||z>.86){
      const [,,,,h,w,y]=row
      ribs.push([z,.25,.86,.883,h,w,y,.016])
    }
  }
  drawnWing(b,{...f,ribs},s,section,arch)
}

function arch(b:Car,f:Frame,s:number,z:number,section:Section,
              side:(row:Rib,p:V,recess:number)=>void){
  const {r,mid,fine}=b
  const wall=b.track-b.halfTyre-.53*r
  const n=fine?32:mid?16:10
  const rows:V[][]=[]
  for(let j=-1;j<=n+1;j++){
    const angle=Math.PI*Math.max(0,Math.min(n,j))/n
    const u=-Math.cos(angle),v=Math.sin(angle),drop=j<0||j>n
    const rib=section(f,z+u*(f.arch+f.welt))
    const [,low,x,ledge,h]=rib
    const root=x+(ledge-x)*v*(f.arch+f.welt)/(h-r)+.009*v*v
    const lip=(z>0?.843:.851)+.017*v*v-(drop?.005:0)
    const gap=root-lip
    const p=(w:number,radius:number):V=>[s*w,drop?low:r+v*radius,z+u*radius]
    // A non-painted wheel arch liner with an undercut rubber bead.
    // The silver shoulder dies into the hem before the metal sweeps
    // back to the two pressed corners of the battery box.
    const row=[p(wall,.386),p(.757,mid?.371:.376)]
    if(fine)row.push(p(.79,.371),p(lip-.014,.376))
    row.push(p(lip,.386))
    if(mid)row.push(p(lip+gap*.27,.392))
    if(fine)row.push(p(lip+gap*.68,.411))
    row.push(p(root,f.arch+f.welt))
    rows.push(row)
    if(j>0&&!drop)side(rib,row.at(-1)!,0)
  }
  if(fine){
    press(b,lining,rows,-s,0,2)
    press(b,rubber,rows,-s,2,4)
    press(b,iron,rows,-s,4,5)
    press(b,b.ink,rows,-s,5)
  }else{
    press(b,rubber,rows,-s,0,2)
    press(b,b.ink,rows,-s,2)
  }
  for(const row of [rows[0],rows.at(-1)!]){
    const p:V=[s*wall,row[0][1],row.at(-1)![2]]
    for(let i=1;i<row.length;i++)b.t.face([p,row[i-1],row[i]],panel,down)
  }
}
