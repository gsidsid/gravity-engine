import { stepWear, seep, rust } from './wear.ts'
import { formedTube, metal } from '../../port/metalwork'
import { add, type V } from '../../vessel/geometry'
import { ropeSeat, thermalSeat } from './shadedRest.ts'
import { type Job, signs, slab, vertical } from './fabrication.ts'
import {
  ash, bentRail, blackened, bolt, fastener, oxide, rubber, stamp, tint, umber, zinc,
} from './joinery.ts'

const hide=metal.elastic(0x42352e)
const gunmetal=metal.satin(0x4e5557)
const lip=metal.satin(0x9e8767)

// The plane of contact is measured along the centrelines of the sprung
// laths. The differing rates of change at the shoulder and knee establish
// the rake and the waterfall edge without a crease at the lumbar support.
const mould:[number,number][]=[
  [.935,-.293],[.931,-.271],[.909,-.252],[.858,-.245],[.774,-.232],
  [.696,-.211],[.619,-.181],[.561,-.156],[.519,-.132],[.488,-.104],
  [.467,-.062],[.458,-.009],[.456,.059],[.463,.136],[.477,.226],
  [.481,.257],[.477,.282],[.464,.303],[.441,.317],[.414,.319],
]
const sparse=mould.filter((_,i)=>[0,2,5,8,10,12,15,17,19].includes(i))

function foot(job:Job,at:V) {
  const {g,m,fine}=job
  const p=(x:number,y:number,z:number)=>add(at,[x,y,z])
  g.loft(blackened,[[0,.27,.149,.048],[.041,.27,.149,.048],[.059,.247,.127,.037]],at,vertical)
  g.loft(m.panel,[[.047,.162,.11,.027],[.082,.146,.103,.033],[.175,.096,.081,.027,-.032],
    [.319,.149,.087,.029,-.019]],at,vertical)
  g.box(gunmetal,p(0,.299,-.001),[.237,.121,.314],.019)
  if (!fine)return
  for(const s of signs) {
    for(const d of signs)fastener(g,p(s*.086,.058,d*.201),.021,true)
    g.beam(zinc,p(s*.092,.073,.051),p(s*.087,.249,.091),.037,.019)
    g.pipe(gunmetal,p(.097*s,.147,-.032),p(.118*s,.147,-.032),.041,8)
    g.pipe(bolt,p(.111*s,.147,-.032),p(.129*s,.147,-.032),.026,6)
  }
  g.box(rubber,p(0,.3,.157),[.138,.064,.013],.005)
  g.box(zinc,p(0,.31,.164),[.093,.017,.009])
  g.beam(m.trim,p(0,.063,.127),p(0,.249,.096),.023,.051)
}

function arm({g,m,fine}:Job,at:V) {
  const p=(y:number,z:number):V=>add(at,[0,y,z])
  const a=p(.327,-.117), b=p(.694,-.173), c=p(.678,.211),d=p(.329,.097)
  if(fine) {
    formedTube(g,m.trim,[a,b,c,d],.018,.074,10)
    g.beam(hide,p(.679,-.099),p(.671,.137),.041,.068,.015)
    g.beam(gunmetal,p(.695,-.087),p(.687,.124),.029,.059,.011)
    // Compression jaws lock the arm to the underside, avoiding a wide
    // flange between the three independently replaceable seat pans.
    for (const z of [-.119,.103]) {
      g.box(gunmetal,p(.357,z),[.041,.062,.085],.007)
      g.pipe(zinc,add(p(.349,z),[-.035,0,0]),add(p(.349,z),[.035,0,0]),.014,6)
    }
  } else {
    g.beam(m.trim,a,b,.037)
    g.beam(hide,b,c,.043,.061)
    g.beam(m.trim,c,d,.035)
  }
}

function openSeat(job:Job,at:V) {
  const {g,m,fine}=job
  const p=(x:number,y:number,z:number):V=>add(at,[x,y,z])
  const count=fine?6:1
  const pitch=.586/count
  const source=fine?mould:sparse
  for(let i=0;i<count;i++) {
    const x=(i-(count-1)/2)*pitch
    const k=2*x/.586
    const grain=Math.sin(3.72*i+8.69*at[0])
    const stock=tint(i%3===1?m.inlay:ash,.971+.071*grain)
    const rows=source.map(([y,z]):[number,number]=>[
      at[1]+y+.011*k*k,
      at[2]+z+.014*k*k*Math.max(0,(y-.513)/.42),
    ])
    bentRail(g,stock,umber,at[0]+x,pitch-.008,rows,.028)
    if (!fine)continue
    if(i%3===1)stepWear(job,p(x,.476+.011*k*k,.214),pitch*.794,.041,x+at[0])
    // Only the outer face has the slightly proud countersink. The hidden
    // shoulder terminates at the underside carrier rather than in midair.
    const shoulder=p(x,.858+.011*k*k,-.245+.011*k*k)
    g.pipe(zinc,add(shoulder,[0,0,-.011]),add(shoulder,[0,0,.003]),.009,7)
    const knee=p(x,.477+.011*k*k,.226)
    g.pipe(zinc,add(knee,[0,-.007,0]),add(knee,[0,.002,0]),.008,6)
  }
}

function carriage(job:Job,at:V) {
  const {g,m,fine}=job
  const p=(x:number,y:number,z:number):V=>add(at,[x,y,z])
  slab(g,blackened,p(0,.38,.034),.628,.064,.458,.062)
  for(const s of signs) {
    const x=s*.231
    const root=p(x,.349,-.113), top=p(x,.904,-.298)
    if(fine) {
      formedTube(g,gunmetal,[p(x,.391,.241),p(x,.372,-.108),p(x,.571,-.216),top],.023,.073,8)
      g.pipe(zinc,p(x,.393,.16),p(x,.414,.221),.029,8)
    } else g.beam(gunmetal,root,top,.056,.037)
  }
  const bars=[
    [.838,-.281],[.576,-.216],[.395,.21],[.393,-.059],
  ]
  for(const [y,z] of bars) {
    g.box(gunmetal,p(0,y,z),[.592,.049,.057],fine?.008:0)
  }
  if(fine) {
    // The exposed clips and heel provide maintenance access from behind.
    for(const s of signs) {
      g.box(m.frame,p(s*.231,.575,-.232),[.077,.079,.068],.011)
      g.pipe(bolt,p(s*.231,.575,-.259),p(s*.231,.575,-.279),.023,7)
      g.pipe(zinc,p(s*.231,.841,-.29),p(s*.231,.841,-.334),.027,8)
    }
    g.pipe(lip,p(-.291,.911,-.285),p(.291,.911,-.285),.035,12)
  }
  openSeat(job,at)
}

// Anthropometric centre spacing is independent of the arm and bracket
// widths. An outboard loop sits below elbow level at each transfer end.
export function bench(job:Job,z=0,y=0) {
  const {g,m,ice,dry,fine}=job
  const p=(x:number,h:number,d:number):V=>[x,y+h,z+d]
  if(ice)return thermalSeat(job,p(0,0,0))
  if(dry)return ropeSeat(job,p(0,0,0))
  for(const s of signs)foot(job,p(s*.79,0,0))
  g.box(gunmetal,p(0,.332,0),[2.093,.108,.292],fine?.016:0)
  if(fine) {
    g.box(rubber,p(0,.324,.143),[1.989,.046,.013])
    g.box(zinc,p(0,.341,.151),[1.967,.014,.009])
    for(const x of [-1.016,-.338,.338,1.016]) {
      g.box(m.panel,p(x,.337,0),[.062,.112,.331],.012)
      fastener(g,p(x,.332,.166),.018)
      seep(job,p(x,.317,.1655),.032,.034,x,rust)
    }
    for(let i=0;i<3;i++) {
      const x=(i-1)*.678
      g.box(blackened,p(x,.323,.148),[.136,.051,.021])
      stamp(g,'A'+(i+1),p(x,.323,.158),.029,m.trim)
    }
  }
  for(const x of [-.678,0,.678])carriage(job,p(x,0,0))
  for(const x of [-1.017,-.339,.339,1.017])arm(job,p(x,0,0))
  if(fine)for(const s of signs) {
    const x=.789*s
    g.box(oxide,p(x,.276,.165),[.094,.021,.023])
  }
}
