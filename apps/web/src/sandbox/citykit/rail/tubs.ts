import { type V, tau, add, sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, clock, die, gun,
  screw, side, steel, top } from '../mobility/machining.ts'
import { docket, scale } from '../mobility/fleet.ts'
import { bleed, chip, fretting, rand, rust } from '../mobility/yardwear.ts'
import { sector, skin } from '../mobility/sectors.ts'
import { gauge, stamp } from '../mobility/waybill.ts'
import { ram } from '../mobility/machining.ts'
import { dog, zinc, brass, blacking, darkRust, safety, rime } from './track.ts'
import { slate, porcelain, cotton, umber, ochre, grate } from './stock.ts'

const coldStock=metal.ceramic(0x76878f),ox=metal.grit(0x714535)

// Heated side dump. The left-hand hinge bears the whole skip. The short
// cylinders on the right lift the saddle and sealed upper pod as one.
export function insulated(a:Yard) {
  const {g,fine,tube}=a
  g.box(slate,[0,.64,0],[1.107,.107,2.519],.018)
  g.box(gun,[0,.717,0],[.814,.057,2.212],.009)
  g.loft(coldStock,[[.728,.366,1.072,.058],[.863,.522,1.159,.102],
    [1.138,.646,1.218,.13],[1.642,.646,1.218,.13],[1.849,.513,1.165,.093],
    [1.957,.319,1.084,.081]],[0,0,0],top)
  // A raised ridge between the two vented roof leaves.
  g.box(slate,[0,1.977,0],[.397,.102,2.321],.024)
  for(const s of pair) {
    const sideAxis=side(s),p:V=[s*.695,1.406,0]
    const q=(x:number,y:number,d=0)=>at(p,sideAxis,x,y,d)
    die(a,slate,p,sideAxis,[[-1.115,-.19],[-1.019,-.315],[.972,-.315],
      [1.116,-.143],[1.116,.195],[1.035,.304],[-1.055,.304],[-1.115,.216]],.095,.032,fine?3:1)
    for(let i=0;i<3;i++) {
      const x=(i-1)*.7
      const m=i===1?porcelain:metal.ceramic(i===0?0xa9b4b7:0x909da1)
      const center=q(x,0,.027)
      const path:[number,number][]=[[-.321,-.184],[-.267,-.261],[.247,-.261],
        [.317,-.198],[.317,.201],[.26,.264],[-.274,.264],[-.321,.187]]
      die(a,m,center,sideAxis,path,.049,.023,fine?3:1)
      g.box(gun,q(x,-.173,.028),[.018,.492,.053],.005,sideAxis)
      g.box(i===0?safety:zinc,q(x,-.174,.04),[.009,.397,.023],.003,sideAxis)
      for(const k of pair){
        const z=.685*(i-1)+k*.237
        g.beam(zinc,[.294*s,1.966,z],[.587*s,1.748,z],.035,.058,.005)
        g.box(slate,[.625*s,1.718,z],[.118,.091,.097],.011)
      }
      if(!fine)continue
      for(const k of pair){
        dog(a,q(x+.254*k,.194,.027),sideAxis,.012)
        dog(a,q(x+.237*k,-.118,.027),sideAxis,.009)
        bleed(a,q(x+.238*k,-.19,.027),sideAxis,.053,.023,652+i+k)
      }
      const band=q(x,.19,.027)
      fretting(a,band,sideAxis,.384,.021,16,318+i+s)
      chip(a,q(x+.15,.099,.027),sideAxis,.122,.048,609+i+s)
      if(i===1) {
        stamp(a,q(0,.049,.027),sideAxis,'R 082',.122,slate)
        stamp(a,q(0,-.081,.027),sideAxis,'HOT WATER',.034,slate)
      } else for(let k=0;k<9;k++){
        const y=k*.021-.038
        g.box(steel,q(x,y,.026),[.008,.419,.013],0,sideAxis)
        g.box(cast,q(x,y+.004,.031),[.006,.438,.006],.001,sideAxis)
      }
    }
    const front=s>0?nose:back,z=s*1.257
    const v=(x:number,y:number,d=0)=>at([0,0,z],front,x,y,d)
    die(a,slate,v(0,1.367),front,[[-.498,-.231],[-.327,-.433],[.348,-.433],
      [.498,-.242],[.498,.178],[.32,.472],[-.285,.472],[-.498,.196]],.109,.049,fine?3:1)
    die(a,porcelain,v(0,1.401,.032),front,[[-.404,-.222],[-.257,-.314],
      [.32,-.314],[.404,-.141],[.404,.106],[.246,.358],[-.188,.358],[-.404,.164]],.046,.028,fine?3:1)
    // Pivot and lift both sit below the lid and clear its latches.
    g.box(gun,[-.407,.75,s*1.157],[.216,.196,.249],.027)
    g.band(steel,[-.423,.775,s*1.184],-.087,.159,.104,0,.008,fine?24:10,front)
    g.band(safety,[-.423,.775,s*1.184],.148,.18,.078,.025,.005,fine?20:8,front)
    const foot:V=[-.086,.682,s*1.263],eye:V=[.429,1.147,s*1.281]
    if(fine)ram(a,foot,eye,.061,slate,7)
    else g.beam(slate,foot,eye,.097,.087,.007)
    for(const c of [foot,eye]) {
      g.band(cast,c,-.069,.074,.076,0,.007,fine?18:8,front)
      dog(a,at(c,front,0,0,.074),front,.025)
    }
    g.box(gun,v(0,1.392,.054),[.095,.362,.298],.024,front)
    gauge(a,v(0,1.398,.145),front,.114)
    docket(a,v(0,1.662,.047),front,.375,.084,s===1?'THAW 6':'VENT')
    // Flexible supply elbows from the valve pack to each heating panel.
    for(const k of pair) {
      tube(k===1?cotton:zinc,[v(.152*k,1.419,.076),v(.311*k,1.408,.098),
        v(.326*k,1.553,.107),v(.408*k,1.583,.034)],.018,.052)
      const p=v(.334*k,1.563,.072)
      g.band(brass,p,-.062,.035,.039,0,.004,fine?14:7,front)
      if(fine){
        screw(a,v(k*.221,1.623,.032),front,.024)
        g.box(steel,v(k*.226,1.418,.095),[.054,.023,.088],.004,front)
      }
    }
    if(!fine)continue
    // Snow ledge and the drain below each service joint.
    for(const k of [-1,0,1]){
      const u=k*.697
      g.box(rime,[s*.681,1.705,u],[.051,.019,.29+.073*k],.005)
      g.box(gun,[s*.654,1.103,u],[.084,.094,.192],.007)
      g.box(cast,[s*.677,1.061,u],[.062,.013,.143],.003)
      tube(zinc,[[.651*s,1.065,u],[.651*s,.892,u],[.53*s,.849,u]],.011,.032)
    }
  }
  for(let k=-2;k<=2;k++){
    const z=k*.414
    g.box(gun,[0,2.029,z],[.319,.02,.302],.006)
    if(fine)for(let j=-3;j<=3;j++)
      g.box(j===2?zinc:cast,[0,2.04,z+.038*j],[.264,.012,.017],.002)
  }
  // Offset return stack and the smaller relief valve sit downstream of
  // the roof joint. Their insulated U-pipe is clipped over the end vent.
  const flue:V=[-.317,1.917,.707]
  const n=fine?21:9
  g.band(gun,flue,-.074,.204,.084,0,.007,n,top)
  g.band(safety,flue,.074,.107,.088,.074,.003,n,top)
  g.band(steel,flue,.15,.25,.098,.071,.004,n,top)
  g.turn(slate,flue,[[.196,.08],[.204,.126],[.23,.13],[.246,.096],[.246,.072],[.228,.074]],n,top)
  g.band(darkRust,flue,.193,.211,.074,0,.005,n,top)
  tube(cotton,[[-.282,2.045,.707],[-.227,2.083,.813],[-.23,2.061,1.073],[-.239,1.876,1.203],[-.24,1.746,1.243]],.022,.052)
  g.box(steel,[-.245,1.814,1.165],[.091,.094,.126],.01)
  if(fine) {
    for(let j=0;j<9;j++){
      const b=clock(top,j*tau/9)
      g.box(j===4?brass:cast,at(flue,b,.085,0,.038),[.073,.012,.021],.002,b)
    }
    tube(zinc,[[.34,1.245,1.274],[.378,1.253,1.375],[.411,1.452,1.375],[.407,1.526,1.246]],.013,.036)
    dog(a,[.315,1.248,1.289],nose,.014)
    chip(a,[.239,1.349,1.289],nose,.109,.071,159)
    bleed(a,[.211,1.26,1.289],nose,.109,.063,59)
  }
  if(fine)for(const s of pair){
    g.box(gun,[s*.464,.731,0],[.102,.096,1.991],.008)
    g.box(safety,[s*.52,.733,0],[.022,.043,1.843],.006)
    for(const d of pair)g.box(zinc,[s*.52,.745,d*.816],[.049,.112,.071],.008)
  }
}

function halfDrum(a:Yard,s:number) {
  const {g,fine}=a
  const z=.549*s,p:V=[0,1.216,z],R=.477
  sector(a,umber,p,nose,[[-.488,R-.022],[-.488,R],[.488,R],[.488,R-.022]],Math.PI,tau,28)
  for(const k of pair) {
    const end=k>0?nose:back,face:V=[0,1.216,z+.511*k]
    const curve:[number,number][]=[]
    for(let i=0;i<=12;i++)curve.push([-.474*Math.cos(i*Math.PI/12),-.479*Math.sin(i*Math.PI/12)])
    curve.push([.474,.262],[-.474,.262])
    die(a,k===s?ochre:darkRust,face,end,curve,.04,.017,fine?3:1)
    g.box(umber,[k*.465,1.345,z],[.028,.268,.986],.004)
    g.box(cast,[k*.46,1.478,z],[.088,.061,1.047],.008)
    const sideAxis=side(k)
    for(const t of pair) {
      const u=.327*t
      if(k>0)sector(a,cast,p,nose,[[u-.028,.469],[u-.028,.512],[u+.028,.512],[u+.028,.469]],Math.PI-.012,tau+.012,22)
      g.box(cast,[k*.487,1.334,z+u],[.05,.261,.054],.004)
      if(fine){
        const q:V=[k*.512,1.352,z+u]
        dog(a,q,sideAxis,.016)
        chip(a,[k*.479,1.351,z+u-.081],sideAxis,.08,.097,818+s+t)
      }
    }
    docket(a,[.491*k,1.343,z],sideAxis,.427,.139,s<0?'LOT 8':'LOT 9')
    if(!fine)continue
    fretting(a,[k*.504,1.466,z],sideAxis,.852,.018,17,913+k)
    rust(a,[k*.479,1.269,z-.184],sideAxis,.146,.051,861+s+k)
  }
  const m=metal.grit(0x4a3935),ore=metal.grit(0x6c5142)
  g.loft(m,[[.974,.373,.437,.031],[1.21,.462,.48,.038],
    [1.414,.454,.479,.036],[1.492,.267,.339,.092]],[0,0,z],top)
  if(fine){
    const roll=rand(616+s)
    // Fracture faces meet on an irregular belt below an off-axis peak.
    // The lower point is buried in the sloping bed. Keep all hard edges.
    for(let i=0;i<117;i++){
      const x=(roll()-.5)*.749,u=(roll()-.5)*.789,t=roll()
      const h=.021+.126*t*t*(s<0?1:.72)
      const p:V=[x,1.49-.019*Math.hypot(x,u),z+u]
      const tint=i%3===0?ox:i%4===0?m:i%5===0?darkRust:ore
      const low=add(p,[0,-.097,0]),peak=add(p,[h*(roll()-.5)*.62,h,h*(roll()-.5)*.67])
      const count=4+Math.floor(roll()*4),sc=.035+.066*t
      const ring=Array.from({length:count},(_,k)=>{
        const d=tau*(k+.417*roll())/count
        return add(p,[sc*Math.cos(d),h*(.1+roll()*.52),sc*.753*Math.sin(d)])
      })
      for(let k=0;k<count;k++){
        const left=ring[k],right=ring[(k+1)%count]
        g.face([left,right,peak],tint,[0,1,0])
        g.face([right,left,low],i%3?m:ox,sub(add(left,right),add(p,p)))
      }
    }
  }
}

export function splitTubs(a:Yard) {
  const {g,fine,tube}=a
  halfDrum(a,-1)
  halfDrum(a,1)
  g.box(steel,[0,.618,0],[1.065,.092,.116],.009)
  // Separate pivots pass either side of the divider. Each skip is held
  // by a hook over its outer wale, released from the grated footboard.
  for(const s of pair) {
    g.beam(gun,[.443*s,.638,0],[.542*s,1.166,0],.087,.073,.006)
    g.beam(umber,[.543*s,1.164,0],[.075*s,1.166,0],.078,.053,.005)
    if(s>0)g.band(cast,[0,1.163,0],-.064,.065,.083,0,.004,fine?16:8,nose)
    g.box(gun,[s*.539,.601,0],[.332,.066,.143],.011)
    grate(a,[.619*s,.721,0],.192,2.492,scale)
    for(const k of pair){
      g.beam(cast,[.417*s,.543,k*1.133],[.662*s,.693,k*1.127],.049,.063,.005)
      g.beam(steel,[.541*s,.679,k*.681],[.579*s,1.405,k*.562],.054,.042,.004)
      g.band(cast,[.562*s,1.358,k*.569],-.047,.063,.066,0,.005,fine?18:8,side(s))
      g.beam(ochre,[.559*s,1.359,k*.57],[.611*s,1.514,k*.396],.027,.038,.004)
      tube(gun,[[.562*s,1.388,k*.575],[.566*s,1.521,k*.575],[.447*s,1.521,k*.575],[.434*s,1.487,k*.575]],.018,.03)
      if(fine)dog(a,[.625*s,1.358,k*.569],side(s),.019,brass)
    }
  }
  // Pulsating dust cover held off the forward load. A rolled rear sheet
  // and keeper loops are carried along the opposite tub.
  const cover=metal.grit(0x916648),strop=metal.cord(0x4f4036)
  const point=(u:number,v:number):V=>{
    const r=2*u-1,t=2*v-1
    return [.482*r,1.496+.224*(1-r*r)*(.73+.27*(1-t*t))+.013*Math.sin(18*v+7*r)*(1-r*r),
      .549+.477*t]
  }
  skin(a,cover,strop,point,17,16,.014)
  for(const k of [.18,.8]) {
    skin(a,strop,cover,(u,v)=>add(point(u,k+.043*v),[0,.009,0]),17,2,.016)
    for(const s of pair) {
      const q=point((s+1)/2,k)
      g.box(steel,q,[.039,.057,.091],.007)
      dog(a,[q[0]+s*.0195,q[1],q[2]],side(s),.013)
    }
  }
  g.band(cover,[.43,1.556,-.555],-.496,.495,.087,0,.012,fine?22:9,nose)
  for(const s of pair)g.band(strop,[.43,1.556,-.555+s*.327],-.028,.029,.096,.073,.004,fine?18:9,nose)
  const latch:V=[.238,1.367,1.089]
  g.box(gun,latch,[.216,.114,.081],.012)
  g.pipe(steel,[.185,1.369,1.097],[.185,1.369,1.17],.04,fine?12:8)
  g.beam(steel,[.185,1.37,1.158],[.439,1.255,1.166],.031,.037,.003)
  g.pipe(blacking,[.418,1.265,1.164],[.547,1.204,1.168],.023,fine?14:8)
  g.box(darkRust,[-.093,1.461,1.054],[.604,.046,.061],.006)
  docket(a,[-.241,1.33,1.075],nose,.315,.108,'TILT 2')
  if(!fine)return
  for(const s of pair) {
    const z=-.555+s*.498
    const b=s>0?nose:back
    for(let i=0;i<3;i++)g.band(i%2?cover:scale,[.43,1.556,z],-.008,.001+.001*i,.069-.019*i,.054-.019*i,.001,16,b)
  }
}

