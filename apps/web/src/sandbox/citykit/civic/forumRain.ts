import { formedTube, metal } from '../../port/metalwork'
import { add, type V, tau, Y, Z, mul, unit } from '../../vessel/geometry'
import { type Job, forward, signs, vertical } from './fabrication.ts'
import { blackened, bolt, cable, cord, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { level } from './shelter.ts'
import { noise, rust, scar, seep } from './wear.ts'

const copper=metal.satin(0x965c38)
const verdigris=metal.grit(0x3e7466)
const ceramic=metal.enamel(0xd6bc87)
const bronze=metal.turned(0xc79157)
const moss=metal.grit(0x485436)

// A railway minute clock on the downstream side of the carrying truss.
// The minute and hour hands share the hollow shaft through the dial.
function regulator({g,m,fine}:Job) {
  const c:V=[2.547,2.89,1.826]
  const at=(angle:number,r:number,z:number):V=>add(c,[Math.sin(angle)*r,Math.cos(angle)*r,z])
  const n=fine?36:16
  g.band(blackened,c,-.163,.038,.518,0,fine?.039:0,n,forward)
  g.band(copper,c,.021,.117,.503,.414,fine?.019:0,n,forward)
  g.band(ceramic,c,.029,.056,.437,0,0,n,forward)
  g.band(m.glow,c,.091,.121,.436,.422,0,n,forward)
  for(const s of signs) {
    const p=add(c,[.301*s,.314,0]),q=add(c,[.47*s,.692,.155])
    g.beam(m.frame,p,q,.078,.074)
    g.box(m.trim,q,[.169,.073,.217])
    if(fine) {
      g.pipe(bronze,add(p,[0,0,-.196]),add(p,[0,0,.149]),.034,8)
      g.pipe(blackened,add(q,[0,0,.139]),add(p,[0,0,.123]),.021,7)
    }
  }
  const ticks=fine?60:12
  for(let i=0;i<ticks;i++) {
    const a=tau*i/ticks,minor=i%(ticks/12)!==0
    const wide=i%(ticks/4)===0
    g.beam(wide?m.frame:rubber,at(a,minor?.363:wide?.275:.316,.057),
      at(a,.392,.057),minor?.009:wide?.037:.019,.015)
  }
  const hand=(a:number,r:number,z:number,w:number)=>g.beam(blackened,at(a,-.066,z),at(a,r,z),w,.023)
  hand(5.326,.24,.078,.057)
  hand(1.151,.352,.104,.036)
  g.band(m.accent,c,.051,.146,.048,0,.006,10,forward)
  if(fine) {
    g.beam(m.accent,at(3.731,-.104,.125),at(3.731,.369,.125),.011,.012)
    g.band(bronze,c,.14,.157,.023,0,0,9,forward)
    stamp(g,'R1',add(c,[0,-.174,.055]),.054,blackened)
    for(let k=0;k<12;k++) {
      const a=(k+.5)*tau/12
      g.pipe(bolt,at(a,.466,.112),at(a,.466,.128),.012,6)
    }
    cord(g,cable,add(c,[-.22,0,-.127]),[1.758,2.583,1.721],[2.026,3.114,1.087],[1.686,2.714,1.132],.017)
  }
}

// A replaceable first-flush pot sits beside the pier. The clear column
// taps above and below the settling chamber. The lower elbow returns to
// the drain casting and the upper line comes down from the roof trough.
function separator(job:Job) {
  const {g,m,fine}=job
  const foot:V=[-3.887,0,-.85]
  const p=(x:number,y:number,z:number):V=>add(foot,[x,y,z])
  const n=fine?18:8
  g.turn(blackened,foot,[[.034,0],[.034,.294],[.18,.274],[.219,.185],[.219,0]],n,vertical)
  g.turn(verdigris,foot,[[.148,0],[.148,.166],[.398,.267],[1.698,.267],
    [1.833,.219],[1.879,.106],[1.879,0]],n,vertical)
  for(const y of [.458,1.546]) {
    g.band(copper,foot,y-.074,y+.061,.298,.244,fine?.017:0,n,vertical)
    g.beam(blackened,p(.181,y,-.051),[-3.327,y,-.912-y*.177],.118,.074)
    g.pipe(m.trim,p(0,y,.236),p(0,y,.361),.057,8)
    if(fine) {
      g.box(blackened,p(0,y,.35),[.107,.094,.092],.013)
      g.pipe(bolt,p(0,y,.396),p(0,y,.421),.027,6)
    }
  }
  g.pipe(m.glass,p(0,.449,.348),p(0,1.56,.348),.049,n)
  g.pipe(m.signal,p(0,.518,.391),p(0,1.137,.391),.014,6)
  g.pipe(copper,p(.112,.183,.038),[-3.319,.177,-.891],.071,8)
  const neck=p(0,1.817,0),top=p(0,3.239,0),junction:V=[-3.31,3.239,-.85]
  if(fine) formedTube(g,copper,[neck,top,junction],.068,.182,10)
  else {
    g.pipe(copper,neck,top,.068,7)
    g.pipe(copper,top,junction,.068,7)
  }
  g.box(m.frame,[-3.324,3.345,-.85],[.291,.367,.264],.026)
  g.band(bronze,foot,1.878,2.064,.127,.044,.012,n,vertical)
  if(!fine)return
  g.box(blackened,p(.105,1.003,.284),[.097,1.068,.119],.017)
  for(let i=0;i<22;i++) {
    g.box(i===14?m.accent:ceramic,p(.096,.568+.041*i,.344),[i%5===0?.074:.038,.009,.013])
  }
  for(const y of [.263,1.752,2.793])g.band(oxide,foot,y,y+.047,y<2?.254:.093,y<2?.112:.062,0,n,vertical)
  const valve=p(-.107,.953,.311)
  g.pipe(zinc,p(-.107,.953,.191),valve,.035,9)
  g.band(m.accent,valve,.011,.038,.12,.092,.005,15,forward)
  for(let i=0;i<3;i++) {
    const a=tau*i/3
    g.beam(oxide,valve,add(valve,[.109*Math.sin(a),.109*Math.cos(a),.026]),.019,.024)
  }
  for(const a of [-.691,.179,.611,1.138]) {
    const axis:V=[Math.cos(a),0,-Math.sin(a)]
    scar(job,p(.265*Math.sin(a),1.48,.265*Math.cos(a)),axis,mul(Y,-1),.084,.626,a,rust)
  }
}

// Wet leaves slide inwards along the butterfly roof into two removable
// screens. An open section exposes the bottom of the throat for cleaning.
function rake(job:Job) {
  const {g,m,fine}=job
  const hub:V=[0,3.39,-1.213],n=fine?21:9
  g.turn(blackened,hub,[[-.238,0],[-.238,.242],[-.124,.398],[.083,.394],[.09,0]],n,vertical)
  g.band(copper,hub,.048,.253,.438,.336,.018,n,vertical)
  g.band(verdigris,hub,.207,.274,.371,.327,.008,n,vertical)
  g.band(rubber,hub,.071,.139,.357,0,0,n,vertical)
  for(const s of signs) {
    g.box(copper,[.211*s,3.286,.588],[.092,.159,2.757],.019)
    g.box(verdigris,[.231*s,3.369,.583],[.073,.036,2.739])
    g.pipe(m.trim,[.195*s,3.364,-.746],[.193*s,3.471,-1.237],.061,7)
    const x=.491*s
    g.beam(m.frame,[x,3.272,-1.214],[s*.381,3.524,-1.214],.088)
    if(!fine)continue
    for(const z of [-1.886,-.24,.842,1.751]) {
      // Corrosion collects beneath standing seams, following their slope.
      for(const t of [.097,.287,.731,.884]) {
        const slope=s*(level(t+.001)-level(t-.001))/.008152
        const normal=unit([s,slope*s,0])
        scar(job,[s*(.078+4.076*t),level(t)-.001,z],mul(Z,-s),normal,.316,.31,t*8+z+s,
          t<.19?moss:verdigris,9)
      }
    }
    for(const z of [-.452,.546,1.823])g.box(oxide,[.192*s,3.373,z],[.162,.067,.055])
    const brg:V=[s*.372,3.496,-1.206]
    g.pipe(bronze,brg,[s*.564,3.489,-1.206],.078,8)
  }
  for(let i=0;i<(fine?29:10);i++) {
    const z=-.662+(i+.5)*2.54/(fine?29:10)
    if(z>.644&&z<1.023)continue
    g.box(i%4===1?verdigris:bronze,[0,3.333,z],[.414,.036,fine?.038:.113])
  }
  if(!fine)return
  for(let j=-5;j<=5;j++) {
    const z=.054*j,r=Math.sqrt(.356**2-z*z)
    g.box(zinc,add(hub,[0,.234,z]),[2*r,.029,.018])
  }
  g.pipe(copper,add(hub,[0,.24,-.41]),add(hub,[0,.24,.41]),.026,8)
  for(let i=0;i<23;i++) {
    const x=noise(i)*.286-.143,z=-.662+(Math.floor(noise(i+4)*28)+.5)*2.54/29
    if(z>.59&&z<1.102)continue
    const a:V=[x,3.331,z], b:V=[x+.083*noise(i+2),3.383+.039*noise(i+9),z+.091]
    const c:V=[x-.007,3.374,z+.078],d:V=[x+.033,3.363,z+.024]
    const pigment=tint(i%4===0?moss:oxide,.71+.49*noise(i+1))
    g.face([a,c,b],pigment,Y)
    g.face([a,d,b],tint(pigment,.834),Y)
  }
  for(let i=0;i<2;i++) {
    const at:V=[0,3.267+i*.039,1.926]
    g.pipe(i?bolt:copper,add(at,[-.268,0,0]),add(at,[.261,0,0]),.019,8)
  }
  seep(job,[0,3.16,2.1415],.196,.197,3.27,rust)
}

export function rainStation(job:Job) {
  regulator(job)
  separator(job)
  rake(job)
}
