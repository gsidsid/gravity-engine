import type { V } from '../../../vessel/geometry'
import { type Car, down, iron, seal } from '../../../urban/fleet/schedule'
import { type Frame, type Rib } from '../motor/monocoque'
import { lining, rubber, panel, sheet } from '../motor/die'
import { press } from '../motor/pressingDie'

type Section=(frame:Frame,z:number)=>Rib

// Turn the same folded shoulder across the two wings and both doors.
// Keeping this part of the die continuous gives the upper catchlight
// one unbroken line from the rear light to the bonnet.
export function shoulder(b:Car,s:number,[z,,,x,y,w,h]:Rib):V[]{
  const p=(u:number,v:number):V=>[s*u,v,z]
  const crest=p(x,y),fold=p(x-.013,y+.016),land=p(w,h)
  if(!b.mid)return [crest,fold,land]
  return b.fine?[crest,p(x-.002,y+.007),p(x-.006,y+.012),fold,
    p(x-.039,y+.024),p(w+.018,h-.004),land]:
    [crest,p(x-.003,y+.009),fold,p(x-.039,y+.024),land]
}

// Body skin above the pressure fold and at each wheel. Stop the pressing
// at the two inner spring points. The doors and sill close that span on
// the exact same section, with no second shell showing under the cuts.
export function namiWing(b:Car,f:Frame,s:number,section:Section){
  const {r,t,fine,mid}=b
  const wall=b.track-b.halfTyre-.53*r
  const end=f.arch+f.welt
  for(const z of b.axles){
    const q=z>0?1:-1
    const rows:V[][]=[]
    const skin=(rib:Rib,p:V)=>{
      const [,,,x,y]=rib
      const at=(u:number):V=>[p[0]+(x*s-p[0])*u,p[1]+(y-p[1])*u,p[2]]
      const face=fine?[p,at(.55),at(.87)]:mid?[p,at(.62)]:[p]
      rows.push([...face,...shoulder(b,s,rib)])
    }
    arch(b,f,s,z,section,skin)
    const seam=z+q*end
    const rest=f.ribs.filter(a=>q*(a[0]-seam)>.0001)
    if(q<0){rows.reverse();rest.reverse()}
    let previous:V[]|undefined
    for(const [i,rib] of [section(f,seam),...rest].entries()){
      const [u,y,x]=rib
      const toe:V[]=[[s*x,y,u],[s*x,y+.036,u],[s*x,r,u]]
      if(previous){
        const [a,c,v]=previous,[d,e,w]=toe
        sheet(b,iron,a,d,[s*wall,y,u],[s*wall,a[1],a[2]],down)
        sheet(b,panel,a,c,e,d,[s,0,0])
        sheet(b,b.ink,c,v,w,e,[s,0,0])
      }
      if(i)skin(rib,toe[2])
      if(i===rest.length){
        const edge=[toe[0],toe[1],...rows.at(-1)!]
        for(let j=1;j<edge.length;j++){
          const a=edge[j-1],d=edge[j]
          t.face([a,d,[0,d[1],u],[0,a[1],u]],seal,[0,0,q])
        }
      }
      previous=toe
    }
    if(q<0)rows.reverse()
    const crest=fine?3:mid?2:1,fold=crest+(fine?3:mid?2:1)
    press(b,b.ink,rows,-s,0,crest)
    press(b,b.ink,rows,-s,crest,fold)
    press(b,b.ink,rows,-s,fold)
  }
}

// The hem carries a dark elastomer return and a short painted bevel.
// Its inset stays independent of the track, leaving a real steering
// pocket behind each forward tyre. The last row shares both arch toes.
function arch(b:Car,f:Frame,s:number,z:number,section:Section,
              side:(row:Rib,p:V)=>void){
  const {r,mid,fine}=b
  const wall=b.track-b.halfTyre-.53*r
  const n=fine?32:mid?16:10
  const rows:V[][]=[]
  for(let j=-1;j<=n+1;j++){
    const angle=Math.PI*Math.max(0,Math.min(n,j))/n
    const u=-Math.cos(angle),v=Math.sin(angle),drop=j<0||j>n
    const rib=section(f,z+u*(f.arch+f.welt))
    const [,low,x,ledge,h]=rib
    const root=x+(ledge-x)*v*(f.arch+f.welt)/(h-r)+.012*v*v
    const lip=root-.019-.008*v*v
    const p=(w:number,radius:number):V=>[s*w,drop?low:r+v*radius,z+u*radius]
    const row=[p(wall,f.arch),p(.757,mid?.371:.376)]
    if(fine)row.push(p(lip-.012,.376))
    row.push(p(lip,f.arch))
    if(mid)row.push(p(lip+.007,.391))
    if(fine)row.push(p(root-.003,.405))
    row.push(p(root,f.arch+f.welt))
    rows.push(row)
    if(j>=0&&!drop)side(rib,row.at(-1)!)
  }
  if(fine){
    press(b,lining,rows,-s,0,1)
    press(b,rubber,rows,-s,1,3)
    press(b,iron,rows,-s,3,4)
    press(b,b.ink,rows,-s,4)
  }else{
    press(b,rubber,rows,-s,0,2)
    press(b,b.ink,rows,-s,2)
  }
  for(const row of [rows[0],rows.at(-1)!]){
    const p:V=[s*wall,row[0][1],row.at(-1)![2]]
    for(let i=1;i<row.length;i++)b.t.face([p,row[i-1],row[i]],panel,down)
  }
}
