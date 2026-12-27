// Portable hot patch shoe. The lower face stays at the published height.
// A deflated length of tube passes between the platen and a vulcanising
// patch, then hangs slack around the arm of the casting.
import { add, mul, type Coating, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, brass, burnish, cast, charcoal, dark, gun, nickel, oxide,
  rivet, screw, side, steel, top } from '../mobility/machining.ts'
import { docket } from '../mobility/fleet.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, crocus, frame, hose, linen, winding } from './tooling.ts'
import { chippedEdge, ferric, stain, union, wetBolt } from './repairWear.ts'

const centre:V=[.256,.522,.154], redRubber=metal.elastic(0x884731)
const hot=metal.turned(0x9d7456), tired=metal.elastic(0x242425)

// The inner profile has a 92 mm flat, a tight return around the hot
// plate and a deeper radius below the anvil. Seam tape lies on each
// rolled outer edge. The central 72 mm of the patch seat remain flat.
function workpiece(a:Yard) {
  const {g,fine}=a
  type Row={p:V,n:V,drift:number}
  const rail:Row[]=[],n=fine?8:3
  const addArc=(cx:number,cy:number,r:number,start:number,count:number)=>{
    for(let i=0;i<=count;i++){
      const t=start-i*Math.PI/(2*n)
      const x=Math.cos(t),y=Math.sin(t)
      const d=Math.max(0,(.522-(cy+y*r))/.117)
      rail.push({p:[cx+x*r,cy+y*r,.154],n:[x,y,0],drift:d*d})
    }
  }
  addArc(.302,.484,.038,Math.PI/2,n)
  addArc(.296,.449,.044,0,n)
  addArc(.216,.449,.044,-Math.PI/2,n)
  addArc(.21,.484,.038,Math.PI,n)
  const q=(row:Row,x:number,z:number)=>add(add(row.p,mul(row.n,x)),
    [0,0,z+row.drift*(.013-.12*z)] as V)
  const rim=(s:number):V=>[0,0,s]
  for(let j=0;j<rail.length;j++){
    const u=rail[j],v=rail[(j+1)%rail.length],out=add(u.n,v.n)
    const wall=(m:Coating,h:number,z0:number,z1:number,d:number)=>{
      const nu=mul(u.n,d),nv=mul(v.n,d)
      g.face([q(u,h,z0),q(v,h,z0),q(v,h,z1),q(u,h,z1)],m,mul(out,d),[nu,nv,nv,nu])
    }
    wall(tired,0,-.038,.038,-1)
    wall(charcoal,.0065,-.038,.038,1)
    for(const s of pair){
      g.face([q(u,0,s*.038),q(u,.0065,s*.038),q(v,.0065,s*.038),q(v,0,s*.038)],dark,rim(s))
      if(!fine)continue
      const z0=.033*s,z1=.036*s
      wall(j===5&&s===1?redRubber:dark,.0072,z0,z1,1)
      for(const z of [z0,z1]){
        g.face([q(u,.0065,z),q(u,.0072,z),q(v,.0072,z),q(v,.0065,z)],tired,rim(z===z0?-s:s))
      }
    }
  }
  // The old valve protrudes from the loose return, canted so that the
  // boss sits on the tangent. Its core, thread and flat form the open end.
  const p:V=[.346,.459,.167],b=side(1)
  g.band(dark,p,-.009,.005,.012,0,.003,fine?18:7,b)
  g.turn(brass,p,[[.003,.006],[.008,.006],[.01,.004],[.035,.004],[.036,.0034],[.036,.002],
    [.031,.002],[.031,0]],fine?12:6,b)
  if(fine){
    g.band(steel,p,.028,.035,.0009,0,0,8,b)
    winding(a,p,b,.019,.034,.004,.0004,9,nickel)
    g.band(stain,p,.003,.009,.008,.005,.0006,6,b)
  }
}

// Heat shield seated on the spindle and a captive T bar. The 3 mm
// repair patch is trapped underneath the pressure spreader at 531.5 mm.
function clamp(a:Yard) {
  const {g,fine}=a,p=centre,n=fine?28:10
  g.turn(cast,p,[[-.055,0],[-.055,.031],[-.044,.036],[-.023,.052],[-.02,.059],
    [-.011,.059],[-.007,.056],[-.007,0]],n,top)
  g.turn(hot,p,[[-.009,0],[-.009,.057],[-.007,.061],[-.001,.061],[0,.06],[0,0]],n,top)
  g.band(redRubber,p,.0065,.0095,.0335,0,.0008,n,top)
  g.turn(nickel,p,[[.0095,0],[.0095,.031],[.01,.032],[.0135,.032],[.016,.026],
    [.022,.026],[.022,0]],n,top)
  g.turn(coat(a),p,[[.017,.025],[.017,.043],[.022,.047],[.033,.047],
    [.038,.044],[.04,.026],[.049,.017],[.05,.009]],n,top)
  g.band(steel,p,.014,.181,.0095,0,0,fine?18:7,top)
  g.band(brass,p,.072,.132,.027,.009,.003,fine?18:8,top)
  g.pipe(burnish,[.157,.694,.154],[.36,.694,.154],.0075,fine?12:6)
  g.band(gun,p,.156,.185,.016,0,.003,fine?16:7,top)
  for(const s of pair){
    const q:V=[.256,.694,.154],b=side(s)
    g.turn(s<0?steel:ferric,q,[[.08,.007],[.084,.011],[.095,.014],
      [.106,.014],[.11,.011],[.11,0]],fine?14:6,b)
    if(fine)rivet(a,at(q,b,0,0,.11),b,.006)
  }
  if(!fine)return
  winding(a,p,top,.044,.155,.0096,.0015,17,nickel)
  g.band(stain,p,.067,.077,.021,.009,.001,20,top)
  g.band(gun,p,.126,.135,.023,.012,.001,6,top)
  g.band(charcoal,p,.032,.035,.048,.045,.0005,28,top)
  screw(a,at(p,top,0,0,.185),top,.017)
  for(const s of pair){
    const q:V=[.256+.031*s,.562,.154]
    rivet(a,q,top,.005,steel)
  }
}
// The spigot is integral to the lower arm. The upper arm and temperature
// lead live behind the tube, leaving a clear throat when the ram backs off.
function casting(a:Yard) {
  const {g,fine,tube}=a
  const x=.256
  const mount:V=[x,.461,.027]
  g.loft(frame(a),[[-.035,.026,.043,.009],[-.017,.028,.047,.009],
    [.093,.019,.032,.005,0,.006],[.142,.021,.032,.007,0,.007]],mount,nose)
  g.loft(coat(a),[[.428,.039,.049,.013],[.468,.041,.048,.009],
    [.581,.027,.034,.01],[.623,.034,.035,.007],[.651,.032,.031,.011]], [x,0,.032],top)
  g.loft(coat(a),[[.022,.029,.022,.007],[.045,.036,.026,.006],
    [.138,.029,.022,.005],[.17,.026,.021,.008],[.189,.017,.017,.008]], [x,.624,0],nose)
  const post:V=[x,.581,.027]
  for(const s of pair) {
    const y=side(s)
    g.band(cast,post,.022,.039,.017,0,.002,fine?16:7,y)
    if(!fine)continue
    wetBolt(a,at(post,y,0,0,.039),y,.012,0,315+s)
    const q:V=[x+s*.048,.457,.03]
    cover(a,gun,q,y,.054,.045,.009,.006)
    screw(a,q,y,.022,brass)
    const p:V=[x+s*.03,.624,.119]
    g.beam(frame(a),at(p,y,-.05*s,0,-.008),at(p,y,.061*s,0,.002),.011,.011,.0015)
  }
  // Covered cable from a cartridge in the lower heating plate to an
  // armoured contact box. The Ice unit has a ceramic insulated ferrule.
  const plug:V=[.256,.506,.098]
  tube(a.ice?metal.cord(0x765236):hose,[plug,[.256,.506,.079],[.326,.494,.081],
    [.359,.53,.065],[.333,.538,.027],[.29,.538,.027]],.0058,.018)
  union(a,plug,back,.006,a.ice?linen:steel)
  const p:V=[.32,.533,.027]
  cover(a,frame(a),p,side(1),.075,.06,.038,.008)
  if(!fine)return
  g.box(crocus,[.321,.544,.035],[.004,.006,.031],.001)
  for(const k of pair)rivet(a,[.32,.513,.027+k*.022],side(1),.004)
  chippedEdge(a,[x,.624,.189],nose,.025,.022,883)
  g.box(stain,[x,.651,.033],[.031,.004,.029],.001)
  screw(a,[x,.653,.033],top,.019)
  g.beam(nickel,[x,.638,.07],[x,.64,.132],.012,.009,.002)
}

// An open tin and a buffing roll occupy the left wing of the press. A
// removable spent plug sticks to the lip. No tools hang from the hose.
function consumables(a:Yard){
  const {g,fine}=a,p:V=[.115,.48,.188]
  cover(a,frame(a),[.105,.48,.113],top,.106,.31,.046,.021)
  g.beam(gun,[.154,.454,.031],[.233,.454,.031],.038,.05,fine?.006:0)
  g.band(nickel,p,-.003,.047,.04,0,.002,fine?22:9,top)
  g.band(a.dust?stain:a.ice?cast:oxide,p,.006,.039,.041,.037,.001,fine?22:9,top)
  g.band(cast,p,.043,.05,.042,.034,.001,fine?22:9,top)
  g.band(charcoal,p,.044,.049,.034,0,.001,fine?20:8,top)
  g.band(hot,p,.046,.051,.031,.024,0,fine?20:8,top)
  g.band(gun,[.12,.48,.085],-.004,.014,.039,0,.002,fine?18:7,top)
  if(!fine)return
  const roll:V=[.12,.495,.085]
  g.turn(ferric,roll,[[-.004,.021],[-.004,.034],[.017,.034],[.023,.027],[.023,.014],
    [.012,.012],[-.004,.012],[-.004,.021]],18,top)
  for(let j=0;j<4;j++)g.band(j===2?hot:gun,roll,.017+j*.0006,.024+j*.0004,.027-.003*j,.025-.003*j,0,20,top)
  g.band(dark,p,.048,.053,.019,0,.001,18,top)
  g.band(redRubber,[.133,.527,.172],0,.007,.012,0,.0006,16,top)
  cover(a,cast,[.115,.504,.23],nose,.031,.018,.005,.002)
  stamp(a,[.115,.504,.23],nose,'VL',.012,linen)
  chippedEdge(a,[.104,.48,.243],top,.084,.024,391)
  docket(a,[.105,.456,.28],nose,.106,.036,'PATCH')
}

export function patch(a:Yard) {
  casting(a)
  clamp(a)
  workpiece(a)
  consumables(a)
}
