import { metal } from '../../port/metalwork'
import { type Yard, sides, bronze, ink, rib, zinc } from '../../urban/admiralty/works'
import { lift } from '../interline/portalFixtures'
import { slab } from '../fabric/armour'

const porcelain=metal.ceramic(0xc7c6b5)
const conduit=metal.satin(0x756652)
const gasket=metal.elastic(0x1d292b)
const jade=metal.enamel(0x295d56)
const amber=metal.optic(0xd4944b)
const opal=metal.optic(0xb2c3b7)

// Retain the station lift, including the threshold, push button and
// factory glazing. Map the two separate leaves in the SAME cabin frame.
// This also keeps the door seals in front of the apparent interior.
export function passengerCar(d:Yard,x:number,y:number,z:number,down:boolean){
  const {box,t,mid,fine}=d
  const start=t.pos.length/3
  lift(d,x,y,z,down,'DOWN')
  if(!mid)for(const s of sides)box(d.glass,x+s*.674,y+1.751,z+.337,1.032,1.392,.062)
  const {pos,norm,finish,uv}=t.content()
  const band=d.ice?14:d.dry?15:13
  for(let i=start;i<pos.length/3;i++){
    if(finish[i*2+1]!==71||norm[3*i+2]<.999)continue
    uv[2*i]=-7-(pos[3*i]-x)*.3
    uv[2*i+1]=band+.5+(pos[3*i+1]-y-1.751)*.545
  }
  // Flush outer drip moulding, deep scuff rail and laminated glass
  // retainer. The lip on each leaf terminates before its meeting stile.
  for(const s of sides){
    const q=x+s*.674
    box(d.lip,q,y+.758,z+.335,1.211,.207,.095)
    if(!mid)continue
    for(const k of sides)
      box(d.ice?porcelain:zinc,q,y+1.751+k*.697,z+.369,1.118,.068,.083)
    if(!fine)continue
    for(const k of sides){
      box(ink,q+k*.532,y+1.754,z+.354,.045,1.373,.063)
      box(gasket,q+k*.468,y+.755,z+.379,.108,.133,.039)
      t.pipe(zinc,[q+k*.468,y+.755,z+.389],[q+k*.468,y+.755,z+.409],.028,8)
    }
  }
}

// The two inside mullions land between the pressings of neighbouring
// lift doors. Outboard service bays have more room for the vertical runs.
function column(d:Yard,q:number,y:number,z:number,s:number,outer:boolean){
  const {box,t,dry,ice,mid,fine}=d
  const w=outer?1.752:.967
  const foot=outer?1.109:1.337
  box(dry?rib:d.lip,q,y+2.363,z+foot,w,4.847,outer?1.396:.796,.144)
  box(d.service,q,y+.432,z+1.803,w+.086,.747,.457,.105)
  box(d.lip,q,y+4.386,z+1.741,w+.123,.732,.623,.119)
  if(dry){
    // A pair of hard pipes with bronze unions, boxed shutoff and
    // removable kick plate on the freight-rated shafts.
    const r=outer?.217:.121
    for(const k of sides){
      const a=q+k*w*.227
      t.pipe(k>0?bronze:conduit,[a,y+.757,z+1.865],[a,y+4.101,z+1.865],r,fine?12:7)
      if(mid)for(const h of [1.084,3.727])
        t.pipe(d.spine,[a,y+h-.079,z+1.865],[a,y+h+.089,z+1.865],r*1.273,8)
    }
    box(d.hull,q,y+2.701,z+1.987,w*.945,.702,.411,.083)
    if(mid){
      box(gasket,q,y+2.719,z+2.149,w*.734,.441,.217)
      box(amber,q,y+2.734,z+2.262,w*.472,.133,.043)
    }
    if(fine&&outer){
      const a=q-s*.381
      t.pipe(rib,[a,y+1.915,z+1.869],[a,y+1.915,z+2.13],.37,12)
      t.pipe(bronze,[a,y+1.915,z+2.078],[a,y+1.915,z+2.207],.246,12)
      box(ink,a,y+1.915,z+2.196,.348,.076,.062)
    }
  }else if(ice){
    // Air-knife heating from a sealed lower plenum. Extract through a
    // high grille so snow from boots never blows back into the lift.
    slab(d,[q,y+2.405,w*.927,3.38,.148],z+1.558,z+2.064,d.alum,.073,d.lip)
    box(ink,q,y+1.501,z+2.044,w*.712,1.194,.211)
    box(amber,q,y+2.592,z+2.061,w*.682,.087,.069)
    if(mid){
      box(d.lip,q,y+3.464,z+2.066,w*.759,.738,.172)
      for(let j=0;j<6;j++)
        box(j===2?d.dim:conduit,q,y+1.122+j*.157,z+2.153,w*.574,.082,.096)
      if(fine)for(let j=0;j<5;j++)
        box(gasket,q,y+3.212+j*.119,z+2.141,w*.556,.061,.068)
    }
  }else{
    // Stone-clad reveal with a slender bronze guard. The polished
    // centreline catches the rising car light below the deep soffit.
    slab(d,[q,y+2.384,w*.847,3.492,.084],z+1.617,z+1.993,porcelain,.069,jade)
    box(jade,q,y+2.417,z+1.987,w*.566,3.067,.164)
    box(opal,q-s*w*.149,y+2.898,z+2.068,w*.093,1.503,.064)
    if(mid){
      const a=q+s*w*.097
      t.pipe(bronze,[a,y+1.059,z+2.162],[a,y+3.795,z+2.162],.053,fine?12:7)
      for(const h of [1.103,2.246,3.741])
        box(rib,a,y+h,z+2.116,.143,.128,.247)
    }
    if(fine&&outer)for(let j=-1;j<=1;j++)
      box(bronze,q+j*.361,y+.517,z+2.022,.061,.361,.064)
  }
}

export function stationReturns(d:Yard,x:number,y:number,z:number){
  for(const s of sides){
    column(d,x+s*2.7465,y,z,s,false)
    column(d,x+s*8.828,y,z,s,true)
  }
  // Each downlight washes a separate pair of leaves. The existing
  // coloured station board stays in its own optical housing above it.
  for(const k of [-1,0,1]){
    const q=x+k*5.493
    d.box(d.lip,q,y+3.924,z+1.897,4.202,.283,1.228,.107)
    d.box(ink,q,y+3.796,z+2.069,3.696,.118,.663)
    d.box(d.ice?amber:opal,q,y+3.724,z+2.145,3.104,.086,.235)
    d.g.lamp([q,y+3.652,z+2.193],d.dry?0xffc792:d.ice?0xffdbaf:0xd5ece3,1.88,-1)
    if(d.fine)for(const s of sides)
      d.box(d.hull,q+s*1.661,y+3.766,z+2.123,.161,.179,.528)
  }
}
