import { formedTube, metal } from '../../port/metalwork'
import { type V, add, tau, unit } from '../../vessel/geometry'
import { type Job, forward, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, chalk, cord, fastener, fold, oxide, stamp, tint, zinc } from './joinery.ts'
import { noise, rust, seep } from './wear.ts'
import { pot, returnHead } from './grow.ts'

const duct=metal.satin(0x475457)
const frost=metal.enamel(0x68797a)
const shroud=metal.satin(0x43494a)
const alabaster=metal.grit(0x817c71)
const iron=metal.satin(0x595d5c)
const sand=metal.cord(0x74624b)
const felt=metal.grit(0x524b41)
const valve=metal.enamel(0x87543b)
const brass=metal.satin(0x745c48)
const wood=metal.grit(0x6b5441)

// Fixed impeller, deep circular throat and opened return shutter. Each
// blade is bent through three stations and turns towards the air gap.
function extractor(job:Job,at:V,r:number) {
  const {g,fine,dry}=job
  const p=(x:number,y:number,z:number):V=>add(at,[r*x,r*y,r*z])
  const n=fine?24:12
  const paint=dry?brass:duct
  g.band(paint,at,-.104*r,.096*r,r,0,.032*r,n,forward)
  g.band(blackened,at,.071*r,.148*r,.947*r,0,.012*r,n,forward)
  g.band(dry?brass:frost,at,.04*r,.274*r,.953*r,.84*r,.029*r,n,forward)
  g.band(zinc,at,.241*r,.278*r,.963*r,.921*r,.011*r,n,forward)
  g.pipe(iron,p(0,0,.136),p(0,0,.384),r*.231,n)
  g.pipe(oxide,p(0,0,.333),p(0,0,.397),r*.164,n)
  const count=dry?7:11
  for(let i=0;i<count;i++) {
    const a=tau*i/count
    const u=(d:number,t:number,h:number)=>p(d*Math.sin(a+t),d*Math.cos(a+t),h)
    const side=dry?.216:.149
    fold(g,i===1?oxide:iron,shroud,Array.from({length:fine?6:3},(_,j)=>{
      const k=j/(fine?5:2)
      const radius=.141+.678*k
      const angle=.371*k+.131*k*k
      return {a:u(radius,angle-side,.169+.034*k),b:u(radius,angle+side,.299-.024*k),
        n:unit([-.13*Math.cos(a),.13*Math.sin(a),1])}
    }),r*.019)
    if(fine)fastener(g,u(.889,0,.274),r*.031)
  }
  for(const d of signs) {
    g.pipe(shroud,p(.738*d,-.447,.251),p(-.731*d,.449,.368),r*.027,7)
    g.pipe(shroud,p(.729*d,.462,.219),p(-.741*d,-.468,.363),r*.024,7)
  }
}

function headstock(job:Job) {
  const {g,m,fine,dry,ice}=job
  slab(g,alabaster,[-2.877,.122,-.633],.589,.171,.872,.077)
  const p:V=[-2.876,.186,-.701]
  g.turn(dry?brass:ice?frost:shroud,p,[[0,0],[0,.221],[.24,.253],[.918,.251],[1.003,.173],[1.061,0]],
    fine?14:9,vertical)
  for(const y of [.336,.979])g.band(iron,[-2.876,0,-.701],y,y+.081,.268,.228,.009,12,
    vertical)
  returnHead(job,[-2.874,.736,-.428],.094)
  formedTube(g,oxide,[[-2.881,1.062,-.694],[-2.854,1.364,-.653],[-2.769,1.681,-1.237],
    [-2.681,2.686,-1.471]],.036,.091,9)
  cord(g,cable,[-2.716,.744,-.412],[-2.597,.319,-.323],[-2.27,.109,-.494],[-2.127,.167,-.732],.019,13)
  g.box(lead,[-2.812,.379,-.439],[.177,.142,.064],.009)
  if(fine) {
    stamp(g,'C1',[-2.811,.383,-.408],.057,chalk)
    for(const s of signs)fastener(g,[-2.877+.196*s,.206,-.374],.023,true)
    seep(job,[-2.806,.35,-.407],.083,.047,.127,rust)
  }
  g.box(iron,[-2.962,.894,-.463],[.067,.097,.053],.006)
  g.box(m.signal,[-2.96,.897,-.431],[.041,.051,.019])
}
const lead=metal.satin(0x414746)

export function laboratory(job:Job) {
  const {g,m,ice,dry,fine}=job
  headstock(job)
  if(ice) {
    extractor(job,[1.964,2.149,-1.465],.659)
    extractor(job,[.941,2.42,-1.469],.297)
    for(let j=0;j<5;j++) {
      const x=-2.438+.493*j
      g.box(j===2?iron:duct,[x,1.996,-1.435],[.446,1.213,.183],.033)
      g.box(m.glass,[x,2.192,-1.339],[.372,.726,.041],.017)
      for(let k=0;k<6;k++)g.box(iron,[x,1.776-k*.057,-1.337],[.318,.024,.052],.007)
      g.box(j===1?valve:m.glow,[x,2.37,-1.317],[.054,.276,.019])
    }
    for(const s of signs) {
      const x=s*2.704
      // Swept corner screens turn the opening away from the lateral
      // blast. The lighting gantry remains serviceable from the middle.
      const a:V=[x,3.342,-.054]
      const b:V=[x+.191*s,2.73,.433]
      const c:V=[x+.269*s,1.833,.453]
      g.beam(duct,a,b,.117,.146,.017)
      g.beam(iron,b,c,.124,.117)
      g.beam(lead,c,[x,2.52,-1.449],.081,.083,.014)
      g.beam(panel,[x,2.52,-1.342],[x+.061*s,2.548,.369],1.119,.077,.021)
      for(const z of [-1.173,-.441,.217])g.pipe(zinc,[x+.066*s,2.099,z],[x+.06*s,2.996,z],.023,9)
      g.box(blue,[x+.137*s,2.847,.374],[.26,.179,.31],.024)
      g.box(m.glow,[x+.132*s,2.813,.531],[.163,.041,.024],.006)
    }
  } else if(dry) {
    extractor(job,[1.92,1.903,-1.51],.839)
    for(const s of signs) {
      const x=1.92+.618*s
      g.beam(brass,[x,.19,-1.796],[x,2.869,-1.487],.084,.117,.016)
      g.beam(lead,[x,.418,-1.759],[x+.139*s,1.732,-1.454],.067,.083)
    }
    g.pipe(oxide,[-2.794,2.694,-1.412],[.739,2.681,-1.381],.084,9)
    for(let j=0;j<8;j++) {
      const x=-2.426+.369*j
      const stock=tint(j===4?felt:sand,.867+.211*noise(j))
      const drop=1.032+.411*Math.cos(j*.692)
      g.beam(oxide,[x,2.709,-1.394],[x,2.691,-1.331+.063*Math.cos(j)],.071,.083)
      fold(g,stock,felt,Array.from({length:fine?9:4},(_,i)=>{
        const t=i/(fine?8:3)
        const y=2.703-drop*t,z=-1.349+.064*Math.cos(t*7.38+j)
        return {a:[x-.179,y,z] as V,b:[x+.169,y-.027,z+.043] as V,n:unit([-.11,.187*Math.sin(t*7.38+j),1])}
      }),.018)
      if(fine)g.pipe(rope,[x-.072,2.572,-1.348],[x-.071,2.774,-1.37],.013,7)
    }
  } else {
    for(let j=0;j<4;j++) {
      const x=-2.423+j*1.594
      g.box(iron,[x,1.489,-1.731],[.113,2.807,.156],.016)
      g.beam(steel,[x,2.276,-1.733],[x,3.081,-1.341],.087,.073)
      if(fine)for(let i=0;i<4;i++)fastener(g,[x,1.7+i*.279,-1.653],.019)
    }
    for(let j=0;j<2;j++) {
      const y=1.866+j*.483
      g.box(wood,[-.119,y,-1.613],[5.141,.083,.312],.014)
      for(let i=0;i<7;i++) {
        const x=-2.249+i*.671
        if((i+j)%4===0)continue
        const size=.122+.048*noise(3.7*j+i)
        pot(job,[x,y+.036+size*1.186,-1.57],size,i*1.721+j*.74,.29+.471*noise(i))
      }
    }
    formedTube(g,brass,[[-2.761,2.367,-1.576],[-2.741,2.783,-1.209],[2.643,2.747,-1.209],
      [2.677,1.216,-1.566]],.029,.109,8)
  }
}
const steel=metal.satin(0x717573)
const panel=metal.glass(0x35474a)
const blue=metal.enamel(0x4c5f63)
const rope=metal.cord(0x473f35)
