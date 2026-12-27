import { expedition } from './expedition.ts'
import { nightWatch } from './waterHours.ts'
import { polar } from './zenith.ts'
import { metal, formedTube, milled } from '../../port/metalwork'
import { type Axes, type V, X, Y, Z, add, cross, mul, tau, unit } from '../../vessel/geometry'
import { arc, forward, type Job, radial, signs, slab, vertical } from './fabrication.ts'
import { bleacher, sweep } from './seating.ts'
import {
  ash, blackened, bolt, cable, chalk, cord, fastener, oxide, rubber, stamp, tint, zinc,
} from './joinery.ts'

const dark=metal.carbon(0x252e32)
const copper=metal.satin(0x825537)
const titanium=metal.turned(0x929f9e)
const brass=metal.satin(0x887353)
const stone=metal.grit(0x747370)
const porcelain=metal.ceramic(0xb6b9b4)
const observatory=metal.enamel(0x2a454b)
const phosphor=metal.optic(0xb6c0ae)

function floor(job:Job) {
  const {g,m,fine}=job
  const n=fine?96:48,origin:V=[0,0,0]
  const aggregate=metal.grit(0x66635b)
  // Paving begins at the survey datum, not the outer face of the instrument.
  // Each ring has a bond of its own. The joints at the blue-stone transition
  // form a continuous capillary break under the brass azimuth scale.
  g.turn(m.tread,origin,[[0,0],[0,4.899],[.006,4.892],[.026,4.603],[.026,0]],n,vertical)
  const radii=fine?[.859,1.348,1.893,2.507,2.924,3.187,3.683,4.166,4.48,4.624]:
    [.835,1.893,2.924,3.187,4.166,4.624]
  for(let i=1;i<radii.length;i++) {
    const outer=radii[i]-.009,inner=radii[i-1]+.006
    const channel=Math.abs(radii[i]-3.187)<.001
    const tiles=fine?Math.ceil(outer*.96)*8:8,segments=fine?3:5
    const finish=channel?metal.grit(0x454b4d):i===radii.length-1?stone:aggregate
    const d=tau/tiles
    for(let j=0;j<tiles;j++) {
      const a=(j+.51*(i%2))*d
      const r=inner/outer
      const tile=tint(finish,1+.047*Math.cos(j*3.66+i*1.723)+.026*Math.sin(.31*j))
      sweep(g,tile,origin,
        [[inner,.024],[outer,.024],[outer,.033],[outer-.007,.04],[inner+.007,.04],[inner,.034]],
        a+.0019/r,a+d-.002,segments)
    }
  }
  for(const r of [2.95,3.148,4.452])g.band(r>4?zinc:brass,origin,.034,.045,r+.017,r-.012,0,n,vertical)
  // A winding line carries the angular hour marks past the seats, with
  // larger cardinal keys and a single red index pointing to local noon.
  const ticks=fine?120:24
  for(let i=0;i<ticks;i++) {
    const a=tau*i/ticks,isMajor=i%(ticks/12)===0
    const head=isMajor?2.981:3.054
    g.beam(i===0?m.accent:isMajor?brass:zinc,radial(a,head,.043),radial(a,3.122,.043),.009,isMajor?.049:.013)
  }
  for(const s of signs) {
    // The slot drain remains outboard of the seat feet. Hairline breaks
    // are interrupted by removable, separately bolted clean-out covers.
    const a=s*1.551,b=a+.863
    arc(g,rubber,[0,.04,0],4.261,.124,.00967,a-.793,b,n/3)
    for(const d of signs)arc(g,zinc,[0,.041,0],4.261+.064*d,.016,.011,a-.791,b-.004,n/3)
    const bars=fine?86:21
    for(let j=0;j<bars;j++) {
      const t=a-.781+(b-a+.769)*(j+.5)/bars
      g.beam((j+1)%12?m.frame:bolt,radial(t,4.199,.045),radial(t,4.321,.045),.008,fine?.023:.067)
    }
    if(fine) {
      const p=radial(a*.317,3.411,.04)
      g.band(blackened,p,-.006,.009,.209,0,.005,18,vertical)
      g.band(zinc,p,.006,.014,.192,0,0,18,vertical)
      g.band(m.frame,p,.012,.017,.163,0,0,18,vertical)
      stamp(g,s>0?'A2':'A1',add(p,[0,.0164,0]),.081,chalk,X,mul(Z,-1))
      for(const d of signs)fastener(g,add(p,[d*.142,.017,0]),.011,true)
    }
  }
  // An inlaid compass rose in the clear approach ahead of the controls.
  const star:V=[0,.04,3.781]
  g.band(blackened,star,-.006,.004,.493,0,0,n/2,vertical)
  g.band(brass,star,.003,.007,.448,.428,0,n/2,vertical)
  for(let j=0;j<8;j++) {
    const a=j*tau/8,r=j%2?.269:.413
    for(const s of signs) {
      const b=add(star,radial(a+s*.392,.097,.003))
      const tip=add(star,radial(a,r,.0039))
      g.face([add(star,[0,.014,0]),b,tip],s<0?brass:porcelain,Y)
    }
  }
  g.pipe(m.accent,add(star,[0,.002,0]),add(star,[0,.016,0]),.037,10)
  for(const s of signs) {
    const a=Math.PI+.571*s
    bleacher(job,origin,3.72,a-.403,a+.403,5)
  }
}

function base(job:Job) {
  const {g,m,fine}=job
  const at:V=[0,0,-.241]
  const n=fine?48:24
  g.turn(stone,at,[[.019,0],[.019,1.13],[.041,1.193],[.129,1.193],[.17,1.139],[.171,0]],n,vertical)
  g.band(dark,at,.153,.224,1.097,0,.014,n,vertical)
  g.turn(m.panel,at,[[.216,1.076],[.263,1.059],[.287,.936],[.344,.932],[.369,.887],[.369,0]],n,vertical)
  g.band(copper,at,.291,.326,.958,.919,.008,n,vertical)
  g.band(titanium,at,.357,.414,.819,0,.019,n,vertical)
  const block=observatory
  g.turn(block,at,[[.401,.717],[.459,.637],[.591,.462],[.679,.422],[.721,.409],[.806,.376],[.816,0]],n,vertical)
  // Curved bearing shoe narrows to the lower edge of the fixed wheel.
  g.box(blackened,[0,.738,-.241],[.731,.137,.45],.033)
  for(const s of signs) {
    g.box(zinc,[s*.261,.823,-.24],[.141,.187,.404],.026)
    g.pipe(m.trim,[s*.261,.842,-.055],[s*.261,.842,-.022],.049,10)
  }
  if(!fine)return
  for(let i=0;i<24;i++) {
    const a=tau*i/24
    fastener(g,add(at,radial(a,1.118,.17)),.019,true)
    g.beam(i%3?zinc:brass,add(at,radial(a,.663,.451)),add(at,radial(a,.436,.649)),.041,.057)
  }
  for(const s of signs) {
    const x=s*.481
    const p:V=[x,.262,.632]
    g.pipe(m.frame,p,add(p,[0,0,.067]),.061,10)
    g.pipe(s<0?m.signal:m.glow,add(p,[0,0,.061]),add(p,[0,0,.073]),.038,8)
  }
}

const centre:V=[0,2.857,-.241]
const point=(axes:Axes,a:number,r:number,z=0) =>
  add(centre,add(mul(axes[0],z),add(mul(axes[1],r*Math.cos(a)),mul(axes[2],r*Math.sin(a)))))

function bearing(job:Job,s:number) {
  const {g,m,fine}=job
  const x=s*2.236
  const p=(u:number,h:number,z:number):V=>[x+s*u,h,centre[2]+z]
  const y=centre[1]
  // Below frost level the frame is removable in halves. The anchors
  // remain in the street even if the instrument is lifted out for service.
  slab(g,stone,p(0,.107,0),.811,.15,1.591,.214)
  slab(g,rubber,p(0,.188,0),.716,.047,1.439,.161)
  slab(g,zinc,p(0,.229,0),.688,.069,1.397,.131)
  g.beam(m.panel,p(.157,.231,0),p(0,y,0),.344,.294)
  for (const d of signs) {
    g.beam(m.inlay,p(-.199,.214,d*.441),p(0,2.302,0),.146,.129)
    g.beam(tint(ash,d<0?.84:1),p(-.118,.263,d*.497),p(.069,2.437,0),.141,.091)
    if(fine) {
      g.beam(copper,p(-.209,.633,d*.409),p(-.051,2.119,d*.071),.031,.028)
      for(const f of [.171,.386,.649,.817]) {
        const h=.234+f*2.13
        const b=p(-.203+.221*f,h,d*.493*(1-f))
        g.pipe(blackened,add(b,[-.098,0,0]),add(b,[.148,0,0]),.039,8)
      }
    }
  }
  // Independent journal and oil seal. The inner end engages the moving
  // brass dial and the outer flange retains its own end-of-travel stop.
  const origin=p(0,y,0)
  const axis:Axes=[mul(X,s),Y,mul(Z,s)]
  const sides=fine?22:10
  g.turn(blackened,origin,[[-.481,0],[-.481,.137],[-.371,.151],[-.294,.193],[-.023,.219],
    [.061,.26],[.216,.26],[.242,.236],[.242,0]],sides,axis)
  g.band(m.trim,origin,.228,.273,.206,0,.011,sides,axis)
  g.turn(m.panel,origin,[[.265,.149],[.304,.14],[.327,.119],[.327,0]],sides,axis)
  g.band(m.signal,origin,.319,.338,.086,.069,0,sides,axis)
  g.pipe(dark,p(0,2.577,0),p(0,2.816,0),.198,10)
  if(!fine)return
  for(const side of signs) {
    for(const d of signs)fastener(g,p(.239*d,.263,.553*side),.029,true)
    g.box(blackened,p(.047,.328,.551*side),[.335,.177,.143],.028)
  }
  for(let j=0;j<10;j++) {
    const a=j*tau/10
    g.pipe(bolt,p(.267,y+.174*Math.cos(a),.174*Math.sin(a)),
      p(.291,y+.174*Math.cos(a),.174*Math.sin(a)),.018,6)
  }
  const x1=x+s*.075
  cord(g,cable,[x1,.373,centre[2]-.528],[x1+s*.314,1.371,centre[2]-.601],
    [x1+s*.231,2.377,centre[2]-.317],p(.126,y,-.218),.018)
}

function rotor(job:Job) {
  const {g,m,fine,w}=job
  const n=fine?80:32
  const angle=.604
  const axis:V=[0,Math.sin(angle),Math.cos(angle)]
  const tilt:Axes=[axis,X,cross(axis,X)]
  // Rolled fixed annulus with a front dial and a recessed rear gear track.
  g.turn(blackened,centre,[[-.166,1.966],[-.166,2.066],[-.127,2.116],
    [-.097,2.121],[.096,2.121],[.158,2.091],[.159,1.961],
    [.137,1.924],[-.121,1.924],[-.166,1.966]],n,forward)
  g.band(m.trim,centre,.152,.189,2.079,1.948,.009,n,forward)
  g.band(m.panel,centre,-.177,-.153,2.043,1.985,0,n,forward)
  g.band(titanium,centre,.113,.147,2.112,2.087,0,n,forward)
  g.band(zinc,centre,-.109,-.062,1.947,1.912,0,n,forward)
  g.turn(oxide,centre,[[-.064,1.757],[-.069,1.869],[-.047,1.899],[.017,1.898],
    [.072,1.857],[.073,1.771],[.046,1.732],[-.042,1.734],[-.064,1.757]],n,tilt)
  g.band(copper,centre,.066,.079,1.851,1.819,0,n,tilt)
  const divisions=fine?144:24
  for(let j=0;j<divisions;j++) {
    const a=j*tau/divisions
    const major=j%(divisions/12)===0
    g.beam(major?porcelain:dark,point(forward,a,major?1.907:1.973,.194),point(forward,a,2.054,.194),
      major?.047:.012,major?.03:.014)
  }
  if(fine) {
    for(let j=0;j<24;j++) {
      const a=(j+.5)*tau/24
      const p=point(forward,a,2.095,0)
      const frame:Axes=[[Math.cos(a),Math.sin(a),0],[-Math.sin(a),Math.cos(a),0],Z]
      g.box(j%3===0?m.panel:titanium,p,[.097,.157,.157],.017,frame)
      fastener(g,point(forward,a,2.01,.188),.014)
      const r=point(tilt,a,1.876,0)
      g.box(j%6===0?m.accent:dark,r,[.042,.051,.151],.009,frame)
      for(const d of signs)
        g.pipe(brass,point(forward,a+.043*d,1.968,-.141),point(forward,a+.043*d,1.968,-.193),.014,6)
    }
  }
  // A transverse declination ring has its own captive pivots. The inner
  // ring carries a pair of weights on a calibrated arm.
  const polar=unit(add(mul(axis,.473),mul(X,.881)))
  const inner:Axes=[polar,tilt[2],cross(polar,tilt[2])]
  g.band(brass,centre,-.043,.043,1.316,1.247,.017,n,inner)
  g.pipe(m.frame,point(tilt,-Math.PI/2,1.817),point(tilt,Math.PI/2,1.817),.041,8)
  for(const s of signs) {
    const a=s*Math.PI/2
    g.pipe(m.trim,point(tilt,a,1.191),point(tilt,a,1.372),.085,12)
    g.pipe(m.accent,point(tilt,a,1.684),point(tilt,a,1.821),.077,12)
  }
  for(const [a,r,size] of [[.912,1.418,.163],[3.925,.937,.129]]) {
    g.pipe(titanium,centre,point(tilt,a,1.811),.028,8)
    const moon=point(tilt,a,r)
    // Front-facing slide weights on the declination scale. A relieved
    // centre and the witness pin register the latest transit reading.
    const dia=size
    g.turn(copper,moon,[[-size,0],[-size,dia*.711],[-size*.792,dia],[-size*.124,dia],
      [size*.11,dia*.923],[size*.791,dia*.911],[size,dia*.711],[size,0]],10,tilt)
    g.band(titanium,moon,-.016,.016,dia*1.053,dia*.901,.005,10,tilt)
    g.band(dark,moon,size*.942,size*1.076,size*.597,0,.006,9,tilt)
    g.band(titanium,moon,size*1.052,size*1.13,size*.352,0,.003,6,tilt)
    if(fine)for(const k of signs){
      g.pipe(blackened,add(moon,mul(tilt[2],size*k*.861)),add(moon,mul(tilt[2],size*k*1.184)),.019,6)
    }
  }
  g.turn(observatory,centre,[[-.411,0],[-.373,.169],[-.32,.26],[-.16,.361],
    [0,.404],[.192,.363],[.347,.218],[.394,.117],[.407,0]],fine?32:16,tilt)
  g.band(brass,centre,-.046,.046,.423,.372,.012,fine?32:14,tilt)
  if(fine) {
    for(let i=0;i<18;i++) {
      const a=i*tau/18
      g.beam(phosphor,point(tilt,a,.401,.064),point(tilt,a,.356,.213),.013,.015)
      g.beam(brass,point(tilt,a,.365,.192),point(tilt,a,.221,.348),.014,.012)
    }
    g.band(titanium,centre,.231,.258,.354,.294,.007,28,tilt)
    g.band(copper,centre,.359,.389,.208,.101,.006,28,tilt)
    g.band(phosphor,centre,.371,.406,.141,0,.009,20,tilt)
    g.pipe(dark,point(inner,0,1.301),point(inner,Math.PI,1.301),.029,8)
  }
  w.lamp(add(centre,mul(axis,.422)),m.glow[0],1.143,-.618)
}

function console(job:Job) {
  const {g,m,fine}=job
  const x=1.664
  const p=(u:number,h:number,z:number):V=>[u,h,x+z]
  slab(g,dark,p(0,.088,0),.796,.111,.644,.132)
  g.loft(m.frame,[[.127,.222,.321,.092],[.327,.16,.181,.073,-.086],[.617,.131,.137,.051,-.143],
    [.721,.266,.43,.084]],p(0,0,0),vertical)
  slab(g,m.panel,p(0,.756,0),1.221,.13,.687,.119)
  slab(g,rubber,p(0,.819,0),1.163,.061,.622,.092)
  slab(g,blackened,p(0,.842,0),1.107,.028,.577,.086)
  const dial=p(.321,0,.059)
  g.band(zinc,dial,.851,.911,.183,0,.008,20,vertical)
  g.band(dark,dial,.903,.935,.142,0,.007,18,vertical)
  g.band(m.trim,dial,.918,.941,.098,0,.006,16,vertical)
  g.pipe(oxide,p(.407,.928,.109),p(.407,1.034,.109),.021,9)
  g.pipe(rubber,p(.407,.987,.109),p(.407,1.063,.109),.032,10)
  g.box(m.glass,p(-.189,.857,-.007),[.52,.022,.408],.008)
  g.box(oxide,p(0,.756,.342),[.668,.061,.024],.011)
  stamp(g,'ARC',p(0,.751,.353),.041,chalk)
  if(!fine)return
  for(let j=0;j<16;j++) {
    const a=tau*j/16
    const from=add(dial,radial(a,.148,.912))
    const to=add(dial,radial(a,.173,.912))
    g.beam(j%4===0?quartzStock:dark,from,to,.007,.008)
  }
  const up=mul(Z,-1)
  stamp(g,'A1',p(-.341,.867,-.132),.057,m.signal,X,up)
  stamp(g,'R12',p(-.069,.867,-.132),.047,m.glow,X,up)
  const clock=p(-.198,.867,.054)
  g.band(zinc,clock,0,.006,.101,.094,0,24,vertical)
  g.beam(m.signal,add(clock,[-.066,.003,.056]),add(clock,[.076,.003,-.041]),.007,.008)
  for(const s of signs) {
    for(const d of signs)fastener(g,p(s*.495,.856,d*.189),.018,true)
    g.box(m.trim,p(s*.45,.773,.337),[.056,.052,.036])
  }
  milled(g,rubber,p(0,.267,.113),.233,.146,.119,.037,.011,3)
  let z=.139
  for(let j=0;j<3;j++) {
    g.box(zinc,p(0,.239+j*.03,z+.031),[.138,.011,.019])
    z+=.0004
  }
  formedTube(g,cable,[p(0,.463,-.213),p(0,.107,-.297),p(0,.059,-.413),p(0,.057,-.793)],.029,.083,8)
}
const quartzStock=metal.optic(0xf4cf83)

export function orrery(job: Job) {
  if(job.dry)return nightWatch(job)
  if(job.ice)return polar(job)
  floor(job)
  base(job)
  for(const s of signs)bearing(job,s)
  rotor(job)
  expedition(job)
  console(job)
}
