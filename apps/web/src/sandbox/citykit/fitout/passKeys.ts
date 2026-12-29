import { metal } from '../../port/metalwork'
import { X, Y, Z, type Coating, type V } from '../../vessel/geometry'
import { brass, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit'
import type { Bay } from './courtBay'

const dust=metal.satin(0x7a5e47),slate=metal.satin(0x515c61)
const jade=metal.enamel(0x35605a),mineral=metal.enamel(0x465b67)
const clamp=metal.enamel(0x232e36),flame=metal.enamel(0xb0532c)
const ceramic=metal.ceramic(0xddd1ad),ink=metal.carbon(0x1b2125)
const alloy=metal.turned(0xabb5b0),gold=metal.turned(0xd7a756)
const crest=metal.ceramic(0xdbc180)

// The rails span the hardened jambs, the clips lap the sides of the
// cartridge. Keep their cut edges inside the receiving metal.
export function locker(r:Bay){
  const {b,t,at}=r
  const skin=b.dry?dust:b.ice?mineral:jade
  const trim=b.dry?oxide:b.ice?steel:brass
  const accent=b.ice?flame:b.dry?ceramic:gold
  // A rolling line on a pressed face. The rear edge crosses into the
  // seat and the exposed edge tilts toward the overhead task light.
  const ridge=(m:Coating,x:number,y:number,z:number,w:number,h:number,d=.011)=>{
    const l=x-w*.5,u=x+w*.5,k=y-h*.5,q=y+h*.5
    t.face([at(l,k,z+d),at(u,k,z+d),at(u,q,z-.002),at(l,q,z-.002)],m,Z)
  }
  const front=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,vertical=false)=>{
    const l=x-w*.5,u=x+w*.5,k=y-h*.5,q=y+h*.5,v=z-d
    const a=at(l,k,z),f=at(u,k,z),g=at(u,q,z),e=at(l,q,z)
    t.face([a,f,g,e],m,Z)
    if(vertical){
      t.face([a,e,at(l,q,v),at(l,k,v)],slate,[-1,0,0])
      t.face([f,g,at(u,q,v),at(u,k,v)],m,X)
    }else{
      t.face([a,f,at(u,k,v),at(l,k,v)],iron,[0,-1,0])
      t.face([e,g,at(u,q,v),at(l,q,v)],m,Y)
    }
  }
  return {r,skin,trim,accent,ridge,front}
}

type Safe=ReturnType<typeof locker>
export const stop=-4.017

// Hinges are paired at the heavy side of each door. A return of
// folded steel covers the top of the narrow blade slot. Each release
// flag has a real detent behind it; only one position is open.
function leaves(k:Safe){
  const {r:{b,box},skin,trim,accent,ridge,front}=k
  const cuts=b.ice?[.984,1.107,1.319]:b.dry?[.873,.92,1.505]:[.951,1.36,1.094]
  const left=-5.881,right=-.791
  for(const [j,w] of cuts.entries()){
    const a=j===0?left+w*.5:j===1?right-cuts[2]-.046-w*.5:right-w*.5
    const s=j===1?-1:1
    const y=j===1?1.963:1.819
    const h=j===1?.796:1.186
    const m=j===1?(b.ice?gun:ink):skin
    front(m,a,y,-.687,w,h,.159,true)
    // Split brushed strike plate, sweep seal and a recessed keyway.
    const p=a+s*w*.084
    front(ink,p,y+.038,-.638,w*.537,.238,.079)
    ridge(steel,p,y+.111,-.638,w*.509,.061,.022)
    ridge(j===1?accent:trim,p-.041,y+.012,-.638,w*.246,.044)
    ridge(trim,a,y+h*.441,-.687,w-.108,.031)
    const u=a-s*(w*.5-.061)
    for(const dir of hands)
      front(slate,u,y+h*.279*dir,-.626,.054,.162,.077)
    if(j===1){
      // Folded bottom drawer is slightly open on its slides.
      box(skin,a,1.422,-.679,w-.026,.228,.331)
      ridge(alloy,a+.031,1.474,-.5135,w-.145,.051,.043)
    }
  }
  // Felt fingers shield the carriage travel. The warm vertical
  // catches at the sides show which chamber can be opened.
  for(const s of hands){
    const a=stop+s*.561
    front(slate,a,1.845,-.649,.284,.861,.202,true)
    front(clamp,a,1.877,-.573,.157,.57,.107,true)
    ridge(s<0?steel:trim,a,1.947,-.573,.082,.185)
    ridge(s<0?iron:accent,a,1.763,-.573,.106,.058)
  }
}

function rack(k:Safe){
  const {r:{b,box},front,ridge,trim}=k
  const x=-3.329
  for(const y of [1.227,2.384]){
    box(iron,x,y,-.401,5.409,.161,.228)
    front(alloy,x,y+.028,-.254,5.271,.067,.058)
    ridge(nickel,x,y+.042,-.254,5.205,.019)
    front(y<2?trim:ink,x,y-.043,-.249,5.302,.047,.068)
  }
  // Straight rack with a real pitch and an open return to clear
  // the meshing side of the travelling carriage.
  const pitch=b.ice?.137:.117
  for(let u=-5.796;u<-.899;u+=pitch){
    if(Math.abs(u-stop)>.437)ridge(steel,u,2.344,-.249,pitch*.592,.042,.024)
  }
  for(const s of hands){
    const a=x+s*2.508
    box(k.skin,a,2.379,-.284,.141,.218,.236)
    ridge(brass,a,2.371,-.166,.074,.098)
  }
}

// The same sealed tag is held upright by the steel spindle in the
// retrieval machine and lies flat on its back at the handoff. The
// ceramic toe, lock bar and chisel nose can all be distinguished from
// the darker moulded grip. The blade runs down the local -V axis.
function accessKey(k:Safe,x:number,y:number,z:number,flat:boolean){
  const {r:{t,at,b},trim}=k
  const u:V=flat?[0,0,-1]:X,v:V=flat?[-1,0,0]:Y,d=flat?Y:Z
  const p=(a:number,h:number,q:number)=>flat?at(x-h,y+q,z-a):at(x+a,y+h,z+q)
  const metalwork=b.ice?alloy:b.dry?gold:brass
  const facing=b.ice?ceramic:b.dry?flame:crest
  t.loft(metalwork,[[-.018,.092,.074,.023],[.015,.092,.074,.023],
    [.023,.082,.064,.018]],p(0,0,0),[d,v,u])
  t.loft(alloy,[[-.234,.013,.006,0],[-.214,.031,.01,0],
    [-.084,.031,.01,0]],p(0,0,0),[v,u,d])
  t.turn(ink,p(0,.046,.02),[[-.001,.027],[.007,.024],[.007,0]],8,[d,u,v])
  // Recessed release bar and a high-contrast ceramic tab, both keyed
  // into the stepped face. A fine spring strip runs along the blade.
  const lip=(m:Coating,w:number,a:number,h:number,l:number,q:number)=>{
    t.face([p(a-w,h-l,q+.006),p(a+w,h-l,q+.006),
      p(a+w,h+l,q-.001),p(a-w,h+l,q-.001)],m,d)
  }
  lip(clamp,.067,0,-.027,.037,.021)
  lip(facing,.043,.004,-.014,.011,.022)
  lip(trim,.032,.001,-.055,.006,.024)
  lip(ink,.006,-.014,-.143,.056,.009)
  for(const q of [.115,.138,.17,.198])lip(ink,.009,.018,-q,.005,.009)
}

function token(k:Safe,x:number,y:number,z:number){
  const {r:{t,at},front,ridge}=k
  const a=x+.011,h=y-.03,d=z+.035
  front(slate,x,1.797,.162,.116,.099,.068)
  ridge(ink,x+.014,1.799,.162,.059,.055)
  accessKey(k,a,h,d,false)
  t.turn(nickel,at(a,h+.046,d-.059),[[0,.016],[.088,.016],[.092,0]],9,[Z,X,Y])
}

// Lift body and roller carriages. The dark recess behind the tool
// is open at its lower end, above the inward run of the lower rail.
function lift(k:Safe){
  const {r:{box,b},skin,trim,accent,front,ridge}=k
  const a=stop
  box(clamp,a,1.811,-.229,.584,1.217,.227)
  for(const s of hands){
    const x=a+s*.277
    front(trim,x,1.836,.053,.061,1.016,.214,true)
    ridge(alloy,x,1.787,.053,.023,.751,.009)
  }
  for(const y of [1.312,2.359]){
    box(iron,a,y,-.229,.807,.235,.347)
    front(skin,a,y,.012,.747,.193,.097)
    ridge(y>2?trim:steel,a-.038,y+.031,.012,.589,.048,.019)
    ridge(nickel,a+.241,y-.041,.012,.112,.034)
  }
  const x=a-.047
  box(slate,a,1.875,-.014,.503,.722,.218)
  front(ink,x,1.878,.112,.338,.513,.063,true)
  for(const s of hands){
    const u=x+s*.171
    box(trim,u,2.031,.124,.058,.332,.133)
    ridge(steel,u,2.116,.1905,.029,.094)
  }
  box(b.ice?ceramic:accent,x+.012,2.194,.126,.387,.096,.098)
  front(steel,x-.011,1.643,.179,.393,.104,.124)
  token(k,x,2.023,.124)
  ridge(accent,a+.207,1.774,.095,.046,.181)
}

export function carousel(k:Safe){
  leaves(k)
  rack(k)
  lift(k)
}

// A single key die on the sliding leaf. The sloped facets of the
// bright lip enter the face at their inner edge, leaving the centre
// unprinted. No painted words compete with the tenant's sign.
function bow(k:Safe,x:number,y:number,z:number){
  const {r:{at,t},ridge}=k
  const edge=(step:number,outer:boolean)=>{
    const a=step*Math.PI/7.5,w=outer?.117:.066
    return at(x+w*Math.cos(a),y+w*Math.sin(a),z+(outer?.008:-.002))
  }
  for(let i=0;i<15;i++)t.face([edge(i,false),edge(i,true),
    edge(i+1,true),edge(i+1,false)],crest,Z)
  ridge(crest,x+.261,y-.013,z,.334,.041,.009)
  for(const [u,h] of [[.296,.058],[.349,.039],[.402,.082]])
    ridge(crest,x+u,y-.006-h*.5,z,.037,h,.008)
}

export function pickup(k:Safe,x:number){
  const {r:{box,b},skin,front,ridge}=k
  // A tongue-and-groove shutter runs behind both jambs. Its back
  // casing sits behind the full depth of the existing cold lamp.
  box(ink,x,1.887,-.428,2.804,.843,.338)
  front(skin,x-.073,1.883,-.197,2.361,.683,.087)
  const u=x-.434
  front(clamp,u,1.877,-.134,1.181,.376,.079,true)
  bow(k,u-.178,1.91,-.134)
  for(const s of hands)front(alloy,u+s*.61,1.884,-.117,.043,.422,.096,true)
  box(seal,x-.071,1.579,-.128,2.341,.119,.161)
  front(nickel,x-.071,1.604,-.033,2.316,.021,.044)
  // Rack drive and actual hinged pull on the free end of the shutter.
  const a=x+.817
  front(iron,a,1.861,-.16,.462,.411,.095)
  ridge(brass,a-.013,1.824,-.16,.24,.087,.017)
  ridge(ink,a+.01,1.982,-.16,.364,.049)
  for(let i=0;i<(b.dry?3:5);i++)
    ridge(i===1?k.accent:slate,a-.083+i*.051,1.982,-.159,.036,.024,.0125)
}

// The ceramic fob is captured in its slotted alloy tray so only the
// assigned key slides toward the customer. The rest of the queue
// remains behind the steel leaf.
export function collection(k:Safe,x:number){
  const {r:{box},ridge}=k
  const u=x-.381
  box(slate,x-.317,1.134,.103,.62,.032,.329)
  accessKey(k,u,1.167,.136,true)
  ridge(nickel,x-.326,1.136,.2675,.476,.017,.012)
}
