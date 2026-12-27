import { type V,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,clock,dark,die,gun,mix,nickel,oxide,rect,rivet,screw,
  shade,side,steel,top } from './machining.ts'
import { gauge,stamp } from './waybill.ts'
import { bleed,fretting } from './yardwear.ts'

const fleet=metal.enamel(0x42524d)
const clinker=metal.satin(0x715647), lamp=metal.optic(0xdb733c)

// The locking shoulders are 226 mm apart. A free bay keeps both 30 mm
// plungers recessed behind that plane. Each occupied pin enters the eye
// of its matching hinge without bottoming in the centre pivot.
export function receiver(a:Yard,x:number,loaded:boolean) {
  const {g,m,fine,dust,ice}=a,n=fine?22:8
  const unit=ice?m.frame:dust?clinker:fleet
  const c:V=[x,.58,-.094]
  const match=loaded?lamp:m.signal
  g.loft(gun,[[-.438,.114,.085,.019],[-.288,.17,.084,.022],
    [-.211,.167,.081,.018],[-.196,.108,.066,.008]], [x,.58,0],nose)
  for(const d of pair) {
    const b=side(d)
    const u=x+.147*d
    g.loft(unit,[[-.264,.04,.077,.017],[-.205,.034,.074,.018],
      [-.097,.034,.055,.01],[-.045,.032,.04,.009],[-.031,.026,.024,.007]],
      [u,.58,0],nose)
    const base:V=[u,.58,-.094]
    g.band(shade,c,.114,.192,.044,.019,.003,n,b)
    g.band(nickel,c,.119,.161,.024,.015,.002,n,b)
    g.turn(steel,c,[[loaded?.057:.121,0],[loaded?.057:.121,.011],
      [loaded?.064:.128,.015],[.21,.015],[.21,0]],n,b)
    g.band(cast,c,.187,.223,.035,0,.004,n,b)
    if(!fine)continue
    g.band(dust?oxide:m.trim,c,.199,.205,.036,.026,.0014,18,b)
    g.turn(gun,c,[[.218,.016],[.227,.023],[.231,.021],[.231,0]],8,b,0,tau,true)
    screw(a,at(c,b,0,0,.231),b,.023)
    // Fasten the latch keeper to the upper rib. The black dot projects
    // through both walls so it is visible on approach from either end.
    g.pipe(cast,[u,.563,-.059],[u,.604,-.059],.016,16)
    g.pipe(steel,[u,.556,-.068],[u,.637,-.068],.011,12)
    screw(a,[u,.637,-.068],top,.013)
    die(a,dark,[u,.58,-.027],nose,rect(.039,.033),.018,.007,3)
    g.turn(match,base,[[.064,.01],[.068,.01],[.07,.008],[.07,0]],12,nose)
    const patch:V=[x+.182*d,.57,-.18]
    die(a,cast,patch,b,rect(.094,.053),.008,.004,2)
    for(const sign of pair)screw(a,at(patch,b,.035*sign,0),b,.011)
    fretting(a,at(patch,b,0,-.017),b,.078,.004,5,(d+8)*199)
    a.tube(wire,[at(c,b,0,0,.203),[x+d*.201,.552,-.117],
      [x+d*.189,.45,-.163],[x+d*.126,.417,-.264],[x+d*.078,.398,-.355]],.009,.027)
    a.tube(steel,[[u,.49,-.266],[u,.489,-.183],[u,.551,-.089]],.012,.026)
  }
  // Blind green/red indicators are backed by a mechanical legend so the
  // availability of the slot is readable even with the power isolated.
  g.box(unit,[x,.699,-.277],[.272,.091,.161],fine?.009:.004)
  g.box(dark,[x,.702,-.194],[.209,.061,.014],fine?.004:0)
  if(fine) {
    stamp(a,[x-.025,.704,-.187],nose,loaded?'HOLD':'FREE',.029,loaded?nickel:match)
    g.box(match,[x+.069,.701,-.186],[.024,.025,.005],.001)
    bleed(a,[x-.114,.724,-.1965],nose,.041,.013,131)
    for(const s of pair)screw(a,[x+s*.123,.692,-.1965],nose,.011)
    const pad=ice?shade:m.tread
    die(a,pad,[x,.582,-.183],nose,rect(.174,.104),.024,.016)
    for(let i=-3;i<=3;i++)g.box(i===-2?m.trim:steel,[x+.02*i,.582,-.182],[.009,.059,.005],.001)
  } else g.box(match,[x,.704,-.186],[.128,.026,.004])
}

export function pedestal(a:Yard,x:number) {
  const {g,m,fine,dust,ice}=a
  if(ice) {
    g.loft(m.frame,[[.072,.169,.212,.041,-.491],[.29,.137,.19,.031,-.462],
      [.561,.144,.17,.044,-.416],[.853,.127,.168,.023,-.52]],
      [x,0,0],[[0,1,0],[0,0,1],[1,0,0]])
    g.box(m.inlay,[x,.37,-.313],[.353,.259,.138],fine?.039:.016)
    g.box(gun,[x,.38,-.237],[.29,.181,.027],fine?.008:.003)
    if(fine) {
      for(let i=-4;i<=4;i++) {
        const u=x+i*.03
        g.box(nickel,[u,.38,-.222],[.016,.165,.011],.002)
        g.box(m.accent,[u,.427,-.218],[.009,.014,.009])
      }
      for(const s of pair){
        const u=x+s*.208
        a.tube(m.trim,[[u,.1,-.542],[u,.379,-.542],[u,.501,-.414],[x+s*.144,.544,-.403]],.024,.047)
        for(let j=0;j<5;j++)g.band(cast,[u,.172,-.542],.029*j,.029*j+.014,.029,.023,.002,12,top)
      }
    }
    return
  }
  const post=dust?clinker:fleet
  for(const d of pair) {
    const u=x+d*.096
    if(dust)g.pipe(post,[u,.077,-.541],[u,.623,-.34],.042,fine?14:6)
    else g.beam(post,[u,.08,-.57],[u,.703,-.327],.089,.102,fine?.009:0)
    g.pipe(steel,[u,.151,-.328],[u,.577,-.375],.023,fine?14:7)
    g.box(cast,[u,.118,-.479],[.174,.076,.349],fine?.012:0)
    if(fine) {
      const b=side(d)
      g.pipe(m.trim,[u,.524,-.358],[u+d*.104,.524,-.358],.031,14)
      screw(a,[u+d*.104,.524,-.358],b,.022)
      for(const k of pair)screw(a,[u+.051*d,.156,-.468+.117*k],top,.017)
    }
  }
  g.box(shade,[x,.411,-.381],[.208,.206,.144],.008)
  if(!fine)return
  if(dust) {
    gauge(a,[x,.418,-.276],nose,.069)
    for(let j=0;j<3;j++) {
      const u=x-.048+.048*j
      g.pipe(gun,[u,.124,-.458],[u,.331,-.41],.016,12)
      g.pipe(nickel,[u,.283,-.421],[u,.318,-.416],.019,10)
    }
  } else {
    die(a,mix(m.frame,m.trim,.123),[x,.414,-.303],nose,rect(.203,.18),.034,.009,2)
    for(let j=0;j<6;j++)g.box(steel,[x,.453-j*.02,-.302],[.143,.009,.012],.002)
    g.box(oxide,[x-.049,.48,-.298],[.049,.01,.012])
    g.box(nickel,[x+.024,.48,-.298],[.047,.006,.012])
    bleed(a,[x+.089,.464,-.303],nose,.074,.011,88)
    for(const d of pair)rivet(a,[x+d*.09,.479,-.303],nose,.0054)
  }
  // Feed and isolator stay accessible at the back of the bay.
  const c:V=[x,.241,-.571]
  g.box(m.frame,c,[.167,.227,.089],.008)
  g.pipe(cast,[x,.212,-.558],[x,.263,-.446],.023,12)
  die(a,m.tread,[x,.242,-.621],back,rect(.131,.175),.019,.009)
  stamp(a,[x,.286,-.621],back,'48V',.027,nickel)
  const angle=clock(back,-.73)
  die(a,post,[x,.219,-.629],angle,rect(.079,.039),.021,.008)
  screw(a,[x,.219,-.629],angle,.02)
}
