import type { V } from '../../../vessel/geometry'
import { type Car, down, iron, seal } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import type { Frame, Rib } from '../motor/monocoque'
import { black, lining, panel, rubber } from '../motor/die'
import { press } from '../motor/pressingDie'
import { drawnWing } from '../motor/pressingWing'

const mark=metal.cord(0x242929)

type Section=(f:Frame,z:number)=>Rib

// Vesper keeps its wide pressed shoulders but folds the actual opening
// back towards the wheel. A straight-through flare shows too much empty
// barrel at the far end and eclipses the shoulder on the near end.
export function vesperWing(b:Car,f:Frame,s:number,section:Section){
  drawnWing(b,f,s,section,returnWell)
}

function returnWell(b:Car,f:Frame,s:number,z:number,section:Section,
                    side:(row:Rib,p:V,recess:number)=>void){
  const {fine,mid,r}=b
  const n=fine?32:mid?16:10,outer=f.arch+f.welt
  const wall=b.track-b.halfTyre-.53*r
  const rows:V[][]=[]
  const ring=(i:number,drop:number)=>{
    const angle=Math.PI*i/n
    const u=-Math.cos(angle),v=Math.sin(angle)
    const rib=section(f,z+outer*u)
    const [,low,x,ledge,h]=rib
    // The start tangent matches the adjoining sill. Near the crown the
    // profile blends into the narrower reveal below the belt crease.
    const tangent=(ledge-x)*outer/(h-r)
    const crown=z<0?.924:.918
    const root=x+v*(tangent*(1-v)+(crown-x)*v)
    const spring=Math.min(x-.009,z<0?.834:.829)
    const mouth=spring+v*v*((z<0?.852:.844)-spring)-drop*.009
    const span=root-mouth
    const inside=u*z<0
    // At the bottom a formed splash dog turns into the full-width
    // jacking rail at the inboard end, and kicks up under each apron.
    const toe=drop*drop*(inside?-.016:z>0?.011:.023)
    const pitch=drop*drop*(inside?-.003:.007)
    const seat=(w:number,d:number,k=0):V=>{
      const radius=f.arch+d+pitch*k
      return [s*w,r+(low-r)*drop+radius*v+toe*k,z+radius*u]
    }
    const out=seat(root,f.welt)
    const strip=[seat(wall,0)]
    if(fine){
      // Captive liner. Two shallow stiffeners running beside the tyre
      // turn out before reaching the underside of the stone guard.
      // Four stiffening ribs feed the outboard gutter, with a wider
      // landing beside each formed tab. Both edges of the gutter stay
      // at the original radial stop, outside the steering envelope.
      const tie=!drop&&i%8===4?1:0
      strip.push(seat(.619,-.006),seat(.691,-.008),seat(.701,-.008+.004*v),
        seat(.711,-.008),seat(.75,-.011),seat(.769,-.011+.0037*v+.003*tie),
        seat(.782-.005*tie,-.011+.005*tie))
    }else if(mid)strip.push(seat(.75,-.011))
    if(fine){
      const edge=span*.072
      strip.push(seat(.797,-.005,.22),seat(mouth-.012-edge,-.009,.65))
    }
    strip.push(seat(mouth,0,1))
    if(fine)strip.push(seat(mouth+span*.066,.0027,.96),seat(mouth+span*.17,.006,.89))
    if(mid)strip.push(seat(mouth+span*.52,.011,.69))
    if(fine)strip.push(seat(mouth+span*.913,.021,.26))
    strip.push(out)
    rows.push(strip)
    if(i>0&&!drop)side(rib,out,0)
  }
  ring(0,1)
  if(mid)ring(0,.713)
  for(let i=0;i<=n;i++)ring(i,0)
  if(mid)ring(n,.713)
  ring(n,1)

  if(fine){
    press(b,lining,rows,-s,0,5)
    press(b,black,rows,-s,5,7)
    press(b,panel,rows,-s,7,8)
    press(b,mark,rows,-s,8,9)
    press(b,rubber,rows,-s,9,10)
    press(b,iron,rows,-s,10,11)
    press(b,b.ink,rows,-s,11)
  }else{
    const rolled=mid?2:1
    press(b,seal,rows,-s,0,rolled)
    press(b,b.ink,rows,-s,rolled)
  }
  for(const row of [rows[0],rows.at(-1)!]){
    const foot:V=[s*wall,row[0][1],row.at(-1)![2]]
    for(let i=1;i<row.length;i++)b.t.face([foot,row[i-1],row[i]],rubber,down)
  }
}
