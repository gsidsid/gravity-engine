import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, mul, Y } from '../../vessel/geometry'
import { roll } from '../mobility/abrasion/places'
import type { Fairing } from './fairing'

const rubber=metal.elastic(0x202323),iron=metal.carbon(0x41474a)
const bronze=metal.satin(0x887563),zinc=metal.satin(0x9da29a),worn=metal.satin(0x77796f)
const gun=metal.carbon(0x51595b),flint=metal.grit(0x615849),edge=metal.satin(0xafb3a8)
const lining=metal.enamel(0xd5d7cb),white=metal.ceramic(0xcfd1c3),ochre=metal.amber(0xe0ac42)
const amber=metal.optic(0xe89c41),milk=metal.optic(0xcde3d7)
const enamel=metal.enamel(0x71868b),salt=metal.grit(0x8c9390),tape=metal.carbon(0x364043)
const oxide=metal.enamel(0x944b30),scale=metal.grit(0x693f2c),red=metal.enamel(0x80442e)
const sides=[-1,1] as const

// The datum is the finished road, not a global horizontal plane. Keep the
// stanchion vertical and follow the surveyed tangent through the bends.
// w is the unsigned distance to the road axis. Traffic approaches from -x.
function socket(g:Works['g'],work:Fairing,f:number,s:number,seed:number,splice:boolean) {
  const u=work.basis(f),n:V=[-u[2]*s,0,u[0]*s]
  const p=work.position(f,6.22*s,0)
  const at=(x:number,h:number,w:number):V=>[
    p[0]+x*u[0]+(w-6.22)*n[0],p[1]+h,p[2]+x*u[2]+(w-6.22)*n[2],
  ]
  const box=(m:Coating,x:number,h:number,w:number,l:number,y:number,d:number)=>
    g.box(m,at(x,h,w),[l,y,d],0,[u,Y,n])
  const bolt=(x:number,h:number,w:number,r:number,m:Coating)=>
    g.turn(m,at(x,h,w),[[-.016,r],[.024,.916*r],[.024,0]],6,[mul(n,-1),Y,mul(u,s)],0,Math.PI*2,true)

  // A folded reflector cantilevered from the leading end of the clamp.
  // The inner lip is set back so the amber/white prism faces the driver,
  // not the opposite rail. Its broad end sits inside the clamp casting.
  const catseye=(x:number,h:number,w:number,width:number,height:number)=>{
    const row=(t:number,a:number,b:number,slope:number)=>{
      const q=(j:number,k:number)=>at(x-t+slope*j,h+b*k*height,w+a*j*width)
      return [q(-1,-1),q(1,-1),q(1,1),q(-1,1)]
    }
    const face=mul(u,-1)
    const shoulder=row(.079,.46,.412,-.027)
    const glass=row(.073,.329,.301,-.019)
    const join=(a:V[],b:V[],m:Coating)=>{
      for(let i=0;i<4;i++){
        const j=(i+1)%4
        g.face([a[i],a[j],b[j],b[i]],m,face)
      }
    }
    join(row(-.017,.50,.5,0),shoulder,gun)
    join(shoulder,glass,rubber)
    g.face(glass,splice?(s>0?amber:milk):(s>0?ochre:white),face)
  }
  return {g,s,seed,splice,u,n,at,box,bolt,catseye}
}
type Seat=ReturnType<typeof socket>

// Range. Open forged stirrup, neoprene sole and silver strap. A second
// rolled bar catches a separating upper beam. A dark gap remains visible
// between the feet from the carriageway and the mountain side.
function stirrup(q:Seat,frame:Coating){
  const {g,u,n,at,box,bolt,catseye,splice,seed}=q
  box(rubber,0,1.281,6.232,.428,.069,.268)
  g.loft(frame,[[1.304,.199,.133,0],[1.362,.166,.115,0]],
    at(0,0,6.225),[Y,u,n])
  for(const d of sides) {
    g.loft(d<0?frame:gun,[[1.345,.039,.088,0],[1.988,.027,.073,0]],
      at(d*.084,0,6.239),[Y,u,n])
  }
  // A full-depth strap seats both cheeks. The pin goes through the
  // lower cable seat, not into the narrow gap between the uprights.
  box(iron,0,1.633,6.155,.302,.149,.305)
  box(roll(seed,17)<.22?worn:zinc,0,1.645,6.0075,.264,.094,.043)
  bolt(0,1.645,5.986,.032,gun)
  catseye(-.151,1.636,6.078,.144,.129)
  if(!splice)return

  // Sliding, staggered lap. The black boot underneath the brighter
  // cover projects past one end. Two shoulder bolts key the inner leaf.
  box(rubber,-.023,2.017,6.218,.588,.213,.274)
  g.loft(zinc,[[-.229,.113,.152,.027],[.265,.113,.152,.027]],
    at(0,2.026,6.214),[u,Y,n])
  box(iron,.016,2.002,6.077,.426,.091,.05)
  for(const x of [-.129,.162])bolt(x,2.002,6.052,.031,edge)
  box(roll(seed,64)<.7?lining:worn,-.093,2.134,6.213,.06,.029,.233)
}

// Frost. A sealed, insulated post supports the ice interceptor. The
// heater return is accessible below the beam through a removable boot
// with a rolled compression lip and a small lock on the roadward side.
function jacket(q:Seat,frame:Coating){
  const {g,u,n,at,box,bolt,catseye,splice,seed}=q
  box(salt,0,1.307,6.226,.429,.145,.339)
  g.loft(frame,[[1.356,.189,.151,0],[1.471,.151,.118,0],[1.84,.136,.118,0],
    [1.921,.169,.144,0]],at(0,0,6.226),[Y,u,n])
  box(rubber,0,1.398,6.219,.396,.048,.327)
  g.loft(roll(seed,44)<.13?salt:lining,[[1.512,.163,.101,.016],[1.767,.163,.101,.016]],
    at(0,0,6.177),[Y,u,n])
  box(tape,0,1.694,6.081,.332,.031,.029)
  bolt(.074,1.594,6.076,.027,gun)
  catseye(-.163,1.625,6.18,.16,.159)
  if(!splice)return

  // Insulated union. Its cover extends over the rear downstand and the
  // lower shell protects an exposed section of heater supply hose.
  box(tape,0,2.012,6.208,.702,.401,.338)
  g.loft(lining,[[1.886,.308,.184,0],[2.177,.308,.184,0],[2.239,.257,.167,0]],
    at(0,0,6.203),[Y,u,n])
  for(const d of sides){
    box(enamel,.19*d,2.047,6.201,.038,.411,.382)
    bolt(.19*d,2.03,6.01,.026,zinc)
  }
}

// Copper. The bracket is short and open below the deep folded beam.
// Its wide backplate carries shear bolts down the recessed W, keeping
// the strike ribs and the heads of the fasteners at different depths.
function saddle(q:Seat,frame:Coating){
  const {g,u,n,at,box,bolt,catseye,splice,seed}=q
  box(iron,0,1.297,6.229,.469,.133,.304)
  for(const d of sides)
    g.loft(frame,[[1.338,.049,.136,0],[1.649,.037,.091,0]],at(d*.116,0,6.228),[Y,u,n])
  box(roll(seed,5)<.32?scale:red,0,1.501,6.222,.419,.117,.288)
  catseye(-.2095,1.501,6.209,.165,.091)
  box(flint,0,1.853,6.168,.327,.122,.123)
  for(const d of sides)bolt(d*.093,1.853,6.1065,.041,d<0?bronze:gun)
  if(!splice)return

  // A replacement plate follows the two folds of the W. Its ends turn
  // back into the original pressing instead of filling the whole groove.
  const jacket=[
    [6.342,2.095],[6.302,2.147],[6.131,2.147],[6.025,2.043],
    [6.025,1.991],[6.141,1.872],[6.141,1.832],[6.025,1.706],
    [6.025,1.651],[6.131,1.548],[6.293,1.548],[6.342,1.611],
  ]
  // Fan each crosscut from the back web to leave the groove open.
  const skin=roll(seed,19)<.28?zinc:oxide
  const front=at(-.316,1.851,6.272),rear=at(.316,1.851,6.272)
  for(let i=0;i<jacket.length;i++){
    const [w,h]=jacket[(i+jacket.length-1)%jacket.length],[v,y]=jacket[i]
    const cap:V=[(y-h)*n[0],w-v,(y-h)*n[2]]
    const a=at(-.316,h,w),b=at(-.316,y,v)
    const c=at(.316,y,v),d=at(.316,h,w)
    g.face([a,b,c,d],i===6?iron:skin,cap)
    g.face([a,front,b],bronze,mul(u,-1))
    g.face([c,rear,d],bronze,u)
  }
  for(const d of sides)bolt(d*.238,1.846,6.141,.04,edge)
}

export function stanchion(g:Works,theme:PortTheme,lod:number,work:Fairing,s:number,
                          f:number,pitch:number,station:number,key:number){
  const ice=theme==='ice',dry=theme==='badlands'
  const seed=key^Math.imul(Math.floor(station*2),0x5c13ba1)
  const patina=roll(seed,12)
  const frame=ice?(patina<.26?enamel:tape):
    dry?(patina<.27?scale:patina<.88?red:bronze):(patina<.16?worn:gun)
  // Keep the intermediate and distant runs to one closed casting per
  // seat. The detailed shoe replaces that exact seat without moving it.
  const splice=pitch>1.47&&Math.floor(station/(ice?4.9:dry?5.7:6.8))%4===0
  const q=socket(g.g,work,f,s,seed,splice)
  if(lod!==2||pitch<1.47){
    if(ice)q.box(frame,0,1.577,6.226,.303,.703,.261)
    else if(dry)q.box(frame,0,1.444,6.227,.271,.406,.229)
    else q.box(frame,0,1.613,6.236,.184,.784,.169)
    if(lod&&splice)q.box(ice?lining:dry?oxide:zinc,0,ice?2.02:dry?1.848:2.024,6.215,
      ice?.64:dry?.622:.494,ice?.427:dry?.588:.228,ice?.385:dry?.358:.309)
    return
  }
  if(ice)jacket(q,frame)
  else if(dry)saddle(q,frame)
  else stirrup(q,frame)
}
