import { metal } from '../../port/metalwork'
import { X, Y, Z, type Coating, type V } from '../../vessel/geometry'
import { hands, gun, nickel, brass, seal, iron, steel, oxide } from './supportsKit'
import type { Bay } from './courtBay'
import { strips } from './filmCurtain'
import { servingTray } from './trolley'
import { service } from './dinnerware'

const chrome=metal.turned(0xd2cdbc),tarnish=metal.satin(0x796654)
const black=metal.carbon(0x202528),rib=metal.satin(0x656e6c)
const lake=metal.enamel(0x396462)
const ink=metal.enamel(0x55392c)
const brassLip=metal.turned(0xc29557)
const pewter=metal.satin(0x909a96)

// Most small returns are bent sheet, not separate solid extrusions.
// Keep the line which catches the strip light and let the hem turn
// down into shadow. Both leaves bear on the folded joint at the nose.
function foldOver(r:Bay,m:Coating,x:number,y:number,z:number,w:number,d:number,h:number){
  const {t,at}=r
  const a=x-w*.5,b=x+w*.5
  const p=at(a,y,z),q=at(b,y,z)
  t.face([at(a,y+.018,z-d),at(b,y+.018,z-d),q,p],m,Y)
  t.face([p,q,at(b,y-h,z-.008),at(a,y-h,z-.008)],rib,Z)
}

export function extractor(r:Bay,x:number){
  const {b}=r
  const n=b.dry?6:b.ice?4:5
  for(let j=0;j<n;j++){
    const m=b.ice?steel:b.dry?tarnish:rib
    foldOver(r,j===0?nickel:m,x,2.376+j*.452/(n-1),.211,3.188,.089,.041)
  }
}

// Only the exposed half of each drum is drawn. The rest of its
// circumference and the bearings are inside the rubber lined bed.
function drums(r:Bay,x:number,axis:number,load:number){
  const {at,box,t}=r
  const n=10
  for(let j=0;j<7;j++){
    const z=.179-j*.147
    for(let i=0;i<n;i++){
      const a=Math.PI*(i/n-.5),c=Math.PI*((i+1)/n-.5)
      const p:V=[0,Math.cos(a),Math.sin(a)],q:V=[0,Math.cos(c),Math.sin(c)]
      const end=(u:number,k:V)=>at(u,1.091+.062*k[1],z+.062*k[2])
      const turn=(l:number,h:number)=>t.face([end(l,p),end(h,p),end(h,q),end(l,q)],
        j%3?steel:nickel,[0,p[1]+q[1],p[2]+q[2]],[p,p,q,q])
      // A shared sample in the umbra of the tray darkens only
      // the rollers the tray bears on. No overlaid shadow decal.
      if(Math.abs(z-load)<.266){
        turn(x-.948,axis)
        turn(axis,x+.948)
      }else turn(x-.948,x+.948)
    }
  }
  for(const s of hands){
    const u=x+.963*s
    box(iron,u,1.131,-.338,.105,.152,1.225)
    foldOver(r,chrome,u,1.211,.277,.079,.118,.039)
  }
}

// The joint is deliberately staggered. Steam escaping the shorter
// centre strips is caught by the outer strips just inside the hood.
function curtain(r:Bay,x:number){
  const {box,b}=r
  box(black,x,1.566,-1.074,1.967,.991,.113)
  box(b.ice?lake:b.dry?oxide:gun,x,1.91,-.763,1.981,.288,.558)
  box(steel,x+.003,1.793,-.463,1.949,.102,.107)
  foldOver(r,chrome,x,1.78,-.367,1.81,.092,.029)
  strips(r,x)
}

// The deposited tray bears on three rollers. All articles stand on
// its flat inner floor. The common fixture pass lights the whole load.
function crockery(r:Bay,a:number,z:number){
  servingTray(r,a,z)
  service(r,a,z)
}

// Domed index head with a real metal shoulder. Only the first
// millimetres leave the seat so the edge catches one small highlight.
function index(r:Bay,x:number,y:number,z:number){
  r.t.turn(chrome,r.at(x,y,z),[[-.005,.022],[.01,.019],[.014,0]],7,[Z,X,Y])
}

// Ice. The side-loaded liner receives used mugs below an insulated
// steam hood. The twin slots are a low drain and a warmer grip.
function steriliser(r:Bay,x:number){
  const {box}=r
  // Keep the entire 2.231 m diffuser above the steam box clear
  // of the casing and its latches, including the return at the end.
  box(steel,x,1.473,-.489,.757,.821,1.128)
  box(black,x+.007,1.523,.07,.619,.68,.082)
  box(lake,x-.002,1.774,.112,.716,.217,.203)
  box(pewter,x+.024,1.554,.102,.532,.272,.081)
  box(seal,x+.016,1.504,.144,.418,.142,.063)
  box(brass,x+.004,1.633,.181,.481,.053,.091)
  box(rib,x,1.257,.131,.703,.189,.263)
  for(let j=0;j<4;j++)
    foldOver(r,chrome,x,1.356,.268-j*.053,.551,.043,.024)
  box(iron,x,1.224,.255,.548,.056,.037)
  box(brassLip,x-.133,1.754,.213,.22,.038,.029)
  for(const s of hands)index(r,x+.285*s,1.811,.2135)
}

// Copper. A water-saving line scrapes the ceramic first. A slotted
// inclined bed catches chips, held clear of a wet sump and crumb cup.
function separator(r:Bay,x:number){
  const {t,at,box}=r
  box(tarnish,x,1.579,-.772,.82,1.043,.631)
  box(iron,x-.002,1.498,-.459,.705,.648,.151)
  box(oxide,x,1.826,-.279,.793,.105,.852)
  box(brass,x-.011,1.811,.134,.631,.04,.076)
  for(const s of hands){
    box(tarnish,x+.364*s,1.491,-.066,.076,.781,.877)
    box(gun,x+.356*s,1.607,.371,.089,.168,.056)
    index(r,x+.356*s,1.64,.399)
  }
  t.turn(rib,at(x,1.627,.048),[[-.368,.138],[.37,.138]],16,[X,Y,Z])
  for(let j=0;j<5;j++){
    const a=x-.259+.129*j
    t.turn(tarnish,at(a,1.627,.048),[[-.023,.135],[-.009,.153],[.008,.153],[.021,.135]],12,[X,Y,Z])
  }
  box(black,x,1.269,-.058,.767,.364,.646)
  for(let i=0;i<8;i++){
    const u=x-.283+.079*i
    t.beam(nickel,at(u,1.44,-.126),at(u,1.334,.346),.061,.038)
  }
  box(steel,x,1.333,.342,.718,.056,.062)
  box(gun,x-.018,1.194,.235,.643,.201,.181)
  box(ink,x-.005,1.187,.318,.503,.172,.084)
  box(brassLip,x+.016,1.231,.362,.317,.043,.059)
  for(const s of hands)index(r,x+.221*s,1.194,.359)
  foldOver(r,chrome,x,1.809,.197,.512,.066,.034)
}

// Range. Clean tools go through a removable perforated rinse basket.
// The valve, high bridge and jets are clear of the return direction.
function bath(r:Bay,x:number){
  const {t,at,box}=r
  box(lake,x,1.589,-.928,.811,1.016,.36)
  box(pewter,x+.019,1.297,-.336,.721,.412,1.034)
  box(black,x,1.48,-.331,.629,.069,.861)
  box(iron,x,1.286,.181,.619,.231,.131)
  box(brass,x-.119,1.338,.248,.266,.044,.047)
  const wash=at(x,1.507,-.261)
  t.turn(rib,wash,[[0,.211],[.026,.219],[.194,.236],[.221,.236],
    [.225,.216],[.023,.201],[.021,0]],16,[Y,Z,X])
  t.turn(chrome,wash,[[.176,.225],[.201,.245],[.217,.228]],16,[Y,Z,X])
  // Slotted vents in the pressed basket lie on the sixteen real
  // flats of the wall. The lower lip of each slot rolls in.
  for(let j=-4;j<4;j++){
    const a=j*Math.PI/8,b=(j+1)*Math.PI/8
    const edge=(y:number,q:number,d:number)=>{
      const r=.219+.017*(y-.026)/.168+d
      return at(x+r*((1-q)*Math.sin(a)+q*Math.sin(b)),1.507+y,
        -.261+r*((1-q)*Math.cos(a)+q*Math.cos(b)))
    }
    for(const h of [.064,.099,.134])
      t.face([edge(h,.21,.003),edge(h,.79,.003),
        edge(h+.016,.79,-.001),edge(h+.016,.21,-.001)],black,[Math.sin(a),0,Math.cos(a)])
  }
  for(const s of hands){
    const u=x+s*.277
    t.pipe(nickel,at(u,1.447,-.477),at(u,1.874,-.477),.029,10)
    box(iron,u,1.851,-.464,.091,.11,.137)
    t.pipe(tarnish,at(u,1.512,-.477),at(u,1.585,-.477),.047,9)
  }
  t.pipe(nickel,at(x-.303,1.851,-.449),at(x+.307,1.851,-.449),.026,10)
  t.pipe(rib,at(x,1.85,-.465),at(x,1.85,-.208),.035,10)
  t.turn(tarnish,at(x,1.862,-.213),[
    [-.069,.018],[-.069,.054],[-.046,.054],[-.039,.044],[.012,.04],[.025,0]
  ],12,[Y,Z,X])
  for(const s of hands){
    box(steel,x+s*.252,1.387,.247,.071,.079,.057)
    index(r,x+s*.252,1.382,.274)
  }
}

export const rinseCenter=-3.63
export function returnPlan(b:Bay['b']){
  const side=b.ice?1:-1
  const drive=rinseCenter-side*.412,washer=rinseCenter+side*1.023
  const a=drive+(b.ice?.217:b.dry?.313:-.269),z=b.ice?-.079:b.dry?-.318:-.208
  return {drive,washer,a,z,hood:b.ice?1.665:b.dry?1.775:1.511,depth:b.ice?.216:b.dry?.145:-.153}
}

export function washReturn(r:Bay){
  const {b}=r
  const {drive,washer,a,z}=returnPlan(b)
  drums(r,drive,a,z)
  curtain(r,drive)
  crockery(r,a,z)
  // The sprung gutter laps the black apron and falls into the sump.
  foldOver(r,pewter,drive,1.061,.314,1.853,.062,.038)
  for(let i=0;i<9;i++){
    const u=drive-.848+i*.192
    r.t.face([r.at(u,1.088,.265),r.at(u+.123,1.088,.265),
      r.at(u+.111,1.072,.298),r.at(u-.012,1.072,.298)],black,Y)
  }
  if(b.ice)steriliser(r,washer)
  else if(b.dry)separator(r,washer)
  else bath(r,washer)
}


// Project the receiving point up to each horizontal obstruction toward
// the closest part of the strip light. The penumbra broadens with the
// distance between blocker and receiver. Applied to the direct term only.
const clip=(n:number)=>Math.max(0,Math.min(1,n))
export function washShadow(plan:ReturnType<typeof returnPlan>,
  x:number,y:number,z:number,dx:number,dy:number,dz:number){
  if(x<rinseCenter-1.49||x>rinseCenter+1.49||y<1||y>1.783||dy<=0)return 1
  const {drive,washer,hood,depth}=plan
  let lost=0
  if(y<1.153){
    const t=(1.153-y)/dy,r=.014+t*.37
    const ox=Math.abs(x+t*dx-plan.a)-.412,oz=Math.abs(z+t*dz-plan.z)-.268
    lost=.93*clip(.5-Math.max(ox,oz)/r)
  }
  if(y<hood){
    const t=(hood-y)/dy,r=.043+t*.42
    const gap=Math.abs(x+t*dx-washer)-.367
    lost=Math.max(lost,.82*clip(.5-gap/r)*clip(.5+(depth-z-t*dz)/(.058+t*.15)))
  }
  if(z<-.315&&y<1.766){
    const t=(1.766-y)/dy
    const side=clip(.5+(.966-Math.abs(x+t*dx-drive))/(.036+t*.33))
    const rear=clip(.5+(-.431-z-t*dz)/(.049+t*.158))
    lost=Math.max(lost,.86*side*rear)
  }
  return 1-lost
}
