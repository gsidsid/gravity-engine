// Running gear of the dock tractor. A ribbed non-marking industrial tyre
// runs on the canal walk. The sand train trades speed for six fluted,
// low-pressure casings. On the freeze line the rear sill carries two tracks.
import { type Axes,type V,X,Y,Z,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,pair } from './coachwork.ts'
import { at,cast,charcoal,clock,dark,gun,mix,nickel,rivet,screw,shade,side,steel } from './machining.ts'
import { amber,ash,scale,tar,tin } from './fleet.ts'
import { sector } from './sectors.ts'
const gum=metal.elastic(0x242427), raw=metal.grit(0x655443), paint=metal.enamel(0x4b5651)
const axle:Axes=[X,Y,Z]
function wheel(a:Yard,s:number,z:number) {
  const {g,dust,fine}=a
  const r=dust?.327:.259,h=dust?.142:.107,x=s*(dust?.636:.597)
  const p:V=[x,r,z],b=side(s)
  const n=fine?36:12
  const tire=dust?mix(gum,raw,.34):gum
  const rim=dust?scale:paint
  // The mould rolls in under the rim. A broad central belt defines the
  // rolling radius rather than the edge lugs or the wheel nut.
  if(fine){
    const profile:[number,number][]=dust?
      [[-.982,.581],[-1,.686],[-.961,.792],[-.84,.879],[-.624,.93],[-.48,.957],
        [-.312,.966],[-.085,.976],[-.061,1],[.061,1],[.085,.976],[.312,.966],
        [.48,.957],[.624,.93],[.84,.879],[.961,.792],[1,.686],[.982,.581],[-.982,.581]]:
      [[-.976,.636],[-1,.715],[-.94,.895],[-.796,.964],[-.612,.993],[-.368,.993],
        [-.302,.96],[-.242,1],[.242,1],[.302,.96],[.368,.993],[.612,.993],[.796,.964],
        [.94,.895],[1,.715],[.976,.636],[-.976,.636]]
    g.turn(tire,p,profile.map(([a,b])=>[a*h,b*r]),n,b)
    for(const k of pair){
      g.band(dark,p,k*h-.003,k*h+.003,r*.747,r*.683,.001,n,b)
      if(!dust)g.band(charcoal,p,k*h*.583-.016,k*h*.583+.016,r*.998,r*.97,.003,n,b)
    }
    for(let i=0;i<(dust?26:34);i++){
      const q=clock(b,tau*i/(dust?26:34))
      if(dust){
        for(const d of pair) {
          // The contact surface of the lug falls away at the shoulder.
          const u=at(p,q,.953*r,.013*d,.112*h*d)
          const v=at(p,q,.902*r,-.027*d,.871*h*d)
          g.beam(i===19?raw:tire,u,v,.021,.023)
        }
      }else{
        g.box(i===6?ash:charcoal,at(p,q,.878*r,0,.943*h),[.012,.029,.017],0,q)
      }
    }
    for(const k of [-.209,.209]) {
      g.turn(shade,p,[[h-.026,r*(.767+k*.27)],[h+.001,r*(.793+k*.27)],
        [h-.026,r*(.814+k*.27)]],n,b)
    }
  } else {
    g.turn(tire,p,[[-h,r*.591],[-h,r*.838],[-.613*h,r],[.612*h,r],
      [h,r*.838],[h,r*.591],[-h,r*.591]],n,b)
  }
  g.turn(rim,p,[[-.961*h,.218*r],[-.961*h,.623*r],[-.712*h,.663*r],[.751*h,.662*r],[1.012*h,.641*r],
    [1.022*h,.567*r],[.697*h,.49*r],[.756*h,.281*r],[.886*h,.195*r],[.897*h,0]],n,b)
  g.band(nickel,p,h*.916,1.043*h,.637*r,.601*r,.003,n,b)
  g.pipe(steel,[s*.214,r,z],at(p,b,0,0,h*1.12),r*.174,fine?19:7)
  g.band(gun,p,.672*h,1.035*h,r*.283,0,.008,fine?21:7,b)
  if(!fine)return
  g.band(cast,p,h,1.181*h,r*.196,.117*r,.006,14,b)
  g.band(hard,p,h*.996,1.207*h,r*.121,0,.004,8,b)
  for(let i=0;i<8;i++) {
    const part=clock(b,i*tau/8)
    const c=at(p,part,r*.233,0,1.035*h)
    screw(a,c,b,.023)
    const q=clock(part,.197)
    g.beam(i===2?ash:rim,at(p,q,.602*r,.008,h*.939),at(p,q,.274*r,-.041,h*.884),.021,.033,.003)
    const v=at(p,part,.417*r,0,.733*h)
    g.band(dark,v,-.019,.011,r*.077,0,.004,12,b)
    if(dust||i%2)rivet(a,at(p,q,.617*r,0,1.043*h),b,.006)
  }
  const valve=at(p,clock(b,-.47),r*.552,0,h*.867)
  g.pipe(gun,at(valve,b,0,0,-.021),at(valve,b,0,0,.033),.009,9)
  g.band(amber,valve,.018,.037,.011,0,.001,8,b)
}
const hard=metal.turned(0x68675c)

export function tyres(a:Yard){
  const {g,dust,fine}=a,r=dust?.327:.259
  for(const z of (dust?[-.862,-.112,.783]:[-.842,.804])){
    for(const s of pair)wheel(a,s,z)
    g.pipe(steel,[-.576,r,z],[.579,r,z],.083,fine?20:7)
    g.band(ash,[0,r,z],-.119,.124,.14,0,.013,fine?22:8)
    for(const s of pair) {
      g.box(gun,[s*.317,r+.073,z],[.219,.249,.238],.019)
      g.beam(tin,[s*.314,r,z],[s*.319,.412,z+(z<0?.284:-.261)],.086,.087,.008)
      if(fine) {
        g.band(tar,[s*.445,r,z],-.068,.061,.106,.073,.006,19)
        g.pipe(steel,[s*.391,r-.013,z-.038],[s*.389,.456,z+.144],.033,13)
        g.beam(gun,[s*.414,r+.042,z],[s*.413,.426,z+.214],.049,.043,.004)
      }
    }
  }
}

function roller(a:Yard,p:V,s:number,r:number,drive:boolean){
  const {g,fine,m}=a,n=fine?(drive?24:16):8,b=side(s)
  g.turn(gun,p,[[-.126,0],[-.122,r*.794],[-.103,r],[.088,r],
    [.119,r*.914],[.125,r*.83],[.107,r*.676],[.101,r*.36],[.138,r*.27],[.138,0]],n,b)
  g.pipe(steel,at(p,b,0,0,-.427),at(p,b,0,0,.156),.049,fine?14:7)
  g.band(m.inlay,p,.104,.133,r*.867,r*.713,.003,n,b)
  if(!fine)return
  g.band(steel,p,.121,.154,r*.38,r*.235,.003,16,b)
  g.band(nickel,p,.139,.162,r*.211,0,.004,8,b)
  for(let j=0;j<(drive?9:5);j++){
    const q=clock(b,j*tau/(drive?9:5))
    g.beam(m.frame,at(p,q,.294*r,0,.114),at(p,q,r*.766,.016,.12),.018,.021,.002)
    rivet(a,at(p,q,.794*r,0,.133),q,.008)
  }
  if(drive) {
    for(let j=0;j<18;j++) {
      const q=clock(b,tau*j/18)
      g.box(j===4?ash:cast,at(p,q,r*.985,0,-.046),[.072,.019,.042],.003,q)
    }
  }
}

function belt(a:Yard,s:number){
  const {g,m,fine}=a
  const x=.576*s,h=.162,r=.254,y=.269,l=.881
  const base:V=[x,y,0]
  for(const d of pair){
    const p:V=[x,y,l*d]
    roller(a,p,s,.204,true)
    sector(a,charcoal,p,axle,[[-h,r-.061],[-h,r-.009],[-.129,r],[.129,r],
      [h,r-.009],[h,r-.061]],d===1?0:Math.PI,d===1?Math.PI:tau,28)
    g.box(gum,[x,y+d*(r-.027),0],[2*h,.054,2*l])
    g.box(m.frame,[s*.363,.329,d*.618],[.182,.193,.601],.027)
    g.beam(steel,[s*.358,y,d*l],[s*.413,.438,d*.596],.079,.066,.007)
  }
  for(let i=0;i<4;i++) {
    const z=-.514+.344*i
    roller(a,[x,.221,z],s,.163,false)
    if(fine) {
      const b=side(s)
      g.beam(m.frame,[s*.711,.235,z],[s*.722,.399,z+.112],.058,.072,.006)
      g.band(cast,[x,.221,z],.142,.177,.036,0,.002,14,b)
    }
  }
  // Link length is chosen for an integral number around the pitch path.
  // A shoe lies flat on the floor. The remainder turn with the sprockets.
  const L=4*l+tau*r,n=fine?54:26,pitch=L/n
  for(let i=0;i<n;i++){
    let u=i*pitch
    let z:number,phi:number
    if(u<2*l){z=l-u;phi=Math.PI}
    else if((u-=2*l)<Math.PI*r){z=-l;phi=Math.PI+u/r}
    else if((u-=Math.PI*r)<2*l){z=u-l;phi=0}
    else{u-=2*l;z=l;phi=u/r}
    const b=clock(axle,phi),p=at(base,axle,0,z)
    const arc=phi!==0&&phi!==Math.PI
    const pitchRadius=arc?Math.sqrt(y*y-(pitch*.4265)**2):y
    const c=at(p,b,pitchRadius-(fine?.014:.013),0)
    g.box(i===37?ash:tar,c,[.341,fine?.021:.026,pitch*.853],0,b)
    if(!fine)continue
    g.box(i===12?m.inlay:steel,at(p,b,pitchRadius-.004,0),[.239,.008,pitch*.33],0,b)
    g.pipe(m.trim,at(p,b,r-.022,0,.142*s),at(p,b,r-.022,0,.183*s),.017,8)
  }
  g.box(m.frame,[x,.428,0],[.273,.111,1.537],.017)
  if(fine) {
    g.box(steel,[s*.705,.411,0],[.055,.046,1.374],.006)
    for(let i=-4;i<=4;i++)screw(a,[s*.7325,.412,i*.146],side(s),.022)
  }
}

export function tracks(a:Yard) {
  for(const s of pair)belt(a,s)
}
