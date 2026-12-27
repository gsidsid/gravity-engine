import { formedTube, metal, milled } from '../../port/metalwork'
import { type V, add } from '../../vessel/geometry'
import { type Job, forward, place, signs, slab, vertical } from './fabrication.ts'
import { blackened, bolt, cable, cord, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { noise, rust, seep, stepWear, strike } from './wear.ts'
import { shard } from './botany.ts'

const plate=metal.satin(0x606868)
const lead=metal.satin(0x464747)
const base=metal.grit(0x595852)
const sand=metal.grit(0x625446)
const green=metal.enamel(0x405448)
const valve=metal.enamel(0x884936)
const brass=metal.satin(0x755444)
const paper=metal.grit(0xb4a482)
const wax=metal.grit(0xaaa392)
const shell=metal.enamel(0x5c7273)

function spent({g}:Job,number:number) {
  g.box(number===1?paper:wax,[0,0,0],[.151,.004,.096])
  g.box(lead,[-.019,.002,.023],[.094,.003,.017])
  for(let i=0;i<7;i++)g.box(rubber,[-.061+.008*i,.002,-.019],
    [noise(number+i*.534)>.52?.003:.005,.002,.026])
  g.beam(number===2?paper:valve,[.068,.003,.009],[.091,.019,.009],.004,.066)
}

function relay(job:Job) {
  const {g,m,ice,dry,fine}=job
  const x=2.296
  for(const d of signs) {
    const u=x+.243*d
    g.pipe(iron,[u,.226,.193],[u,1.147,.193],.014,9)
    for(const h of [.365,.86,1.111])g.pipe(zinc,[u,h-.061,.193],[u,h+.053,.193],.022,10)
  }
  // Manual line isolator and twin porcelain feeds. The lid leaks around
  // the split catch, below the cable layer and above the service face.
  g.box(blackened,[x,.552,.202],[.418,.154,.048],.011)
  g.box(plate,[x,.556,.226],[.354,.128,.027],.007)
  g.pipe(oxide,[x-.083,.544,.233],[x-.083,.544,.287],.041,9)
  g.beam(dry?brass:valve,[x-.103,.551,.272],[x+.011,.601,.293],.041,.041,.008)
  g.box(m.signal,[x+.105,.569,.241],[.078,.019,.017])
  if(ice) {
    g.box(shell,[x,1.341,-.099],[.841,.186,.761],.041)
    for(const s of signs) {
      g.pipe(plate,[x+.291*s,1.291,-.091],[x+.277*s,1.678,-.122],.049,10)
      for(let j=0;j<4;j++)g.pipe(damp,[x+.287*s,1.413+j*.052,-.096],[x+.287*s,1.441+j*.052,-.096],.067,8)
    }
    g.box(iron,[x,1.63,-.086],[.617,.097,.116])
    g.pipe(m.glow,[x-.263,1.314,.271],[x+.267,1.314,.271],.019,8)
  } else if(dry) {
    g.beam(brass,[x-.287,1.12,-.231],[x-.561,2.704,-.473],.103,.091)
    g.beam(iron,[x+.271,1.113,-.224],[x+.603,2.422,-.579],.073,.097)
    for(let j=0;j<9;j++) {
      const y=1.339+j*.144
      g.box(j===2?valve:tint(brass,.826+.217*noise(j)),[x+.017,y,-.237-(y-1.211)*.242],
        [.784+.067*j,.089,.116],.024)
    }
  } else {
    const p:V=[x,1.571,-.099]
    g.box(green,p,[.443,.627,.267],.038)
    g.band(blackened,p,.094,.161,.191,0,.021,16,forward)
    g.band(paper,p,.139,.176,.146,0,.004,16,forward)
    g.pipe(lead,add(p,[0,0,.176]),add(p,[0,0,.198]),.021,8)
    g.pipe(blackened,add(p,[.019,-.024,.186]),add(p,[-.061,.091,.186]),.006,6)
    for(const s of signs)g.pipe(plate,[x+.241*s,1.219,-.187],[x+.169*s,1.789,-.129],.033,9)
    if(fine)for(let j=0;j<11;j++) {
      const a=(j-5)*.407
      const point=(r:number):V=>add(p,[Math.sin(a)*r,Math.cos(a)*r,.177])
      g.pipe(ink,point(.117),point(.137),.006,5)
    }
  }
  if(!fine)return
  for(const d of signs) {
    fastener(g,[x+.146*d,.521,.239],.013)
    fastener(g,[x+.149*d,1.156,.195],.015)
  }
  strike(job,[x+.157,.539,.2395],.074,.036,.637)
  seep(job,[x+.084,.302,.1955],.093,.071,.416,rust)
  for(let i=0;i<4;i++) {
    const z=-.184+i*.071
    cord(g,i===2?oxide:cable,[1.69,.443,z-.19],[1.746,.036,z-.134],[2.073,.092,z],[2.141,.359,z],.021,14)
  }
}
const damp=metal.grit(0x75746b)
const iron=metal.carbon(0x383d3c)
const ink=metal.satin(0x323935)

function fareHood(job:Job) {
  const {g,m,fine,dry,ice}=job
  slab(g,base,[-2.963,.119,.087],.349,.169,.407,.067)
  if(dry) {
    g.pipe(brass,[-2.956,.173,.087],[-3.21,3.149,.09],.073,10)
    const anchor:V=[-1.916,3.679,-.639]
    g.pipe(iron,[-3.209,3.129,.106],anchor,.044,8)
    g.pipe(oxide,[-3.071,1.67,.063],[-2.274,2.821,-.221],.039,8)
    for(let j=0;j<6;j++) {
      const z=-.392+j*.197
      g.beam(j===3?brass:sand,[-3.233,3.102,z],[-1.941,3.59,z-.314],.058,.168,.014)
    }
    for(const x of [-3.192,-1.99])g.pipe(brass,[x,x< -3?3.115:3.55,-.713],[x,x< -3?3.119:3.557,.604],.083,10)
  } else if(ice) {
    g.loft(shell,[[.169,.142,.119,.036],[1.413,.067,.061,.017],
      [2.611,.237,.123,.059,.124]],[ -2.959,0,.109],vertical)
    g.box(m.glass,[-2.264,1.473,-.326],[1.346,2.111,.074],.01)
    for(const u of [-2.924,-2.761,-1.77])g.box(lead,[u,1.611,-.308],[.074,2.299,.141])
    g.box(plate,[-2.229,2.582,.11],[1.663,.213,1.15],.079)
    g.box(iron,[-2.247,2.531,.673],[1.424,.139,.087],.017)
    for(let k=0;k<4;k++)g.box(m.glow,[-2.713+k*.31,2.508,.718],[.216,.036,.012])
    if(fine)for(let j=0;j<7;j++) {
      const x=-2.87+j*.213
      g.box(shell,[x,2.688,.117],[.046,.051,.974],.009)
      g.box(lead,[x,2.646,.679],[.041,.099,.079])
    }
  } else {
    g.pipe(plate,[-2.973,.157,.069],[-2.932,2.721,.037],.074,11)
    g.pipe(oxide,[-2.936,2.704,.03],[-1.447,2.613,-.246],.079,10)
    formedTube(g,iron,[[-2.956,1.534,.014],[-2.939,2.43,.036],[-2.223,2.661,-.133]],.043,.118,8)
    for(const x of [-2.837,-1.908])g.box(lead,[x,2.638,.093],[.091,.091,1.104],.014)
    for(let j=0;j<6;j++)g.box(j===2?plate:green,[-2.383,2.708,-.347+.181*j],[1.392,.092,.17],.011)
    g.box(lead,[-2.928,1.224,.113],[.189,.389,.197],.017)
    if(fine)for(const h of [1.053,1.249,1.367])g.box(steel,[-2.933,h,.201],[.166,.031,.053])
  }
  for(const s of signs) {
    const x=-2.199+s*.273
    g.pipe(iron,[x,2.112,.031],[x,dry?3.656:ice?2.6:2.741,.083],.026,9)
  }
  g.box(iron,[-2.209,2.327,.181],[.816,.261,.239],.039)
  g.box(ink,[-2.208,2.34,.301],[.687,.166,.051],.017)
  stamp(g,'B12',[-2.276,2.341,.326],.111,m.glow)
  if(!fine)return
  g.box(m.accent,[-1.974,2.337,.329],[.049,.123,.021])
  milled(g,plate,[-2.771,2.271,.09],.126,.161,.171,.016,.004)
  cord(g,rubber,[-2.579,2.316,.101],[-2.804,2.494,.119],[-2.916,2.339,.137],[-2.796,2.316,.069],.014)
}
const steel=metal.satin(0x6a706c)

export function queue(job:Job) {
  const {g,fine}=job
  fareHood(job)
  relay(job)
  if(!fine)return
  spent(place(job,[-2.446,.04,1.139],.411),1)
  spent(place(job,[-2.301,.04,1.26],-.313),2)
  spent(place(job,[1.431,.04,1.363],1.471),3)
  for(const s of signs) {
    const x=s*1.818
    for(let i=0;i<17;i++) {
      const z=1.757+.063*Math.cos(i*2.036+s)
      const u=x+.698*(noise(i+.117*s)-.5)
      shard(job,[u,.044,z],.017+.019*noise(i+.758),i*1.173,noise(i)>.488?base:sand,.633)
    }
    for(const d of signs)g.pipe(bolt,[x+d*.479,.037,1.677],[x+d*.479,.05,1.677],.012,7)
    stepWear(job,[x,.0397,1.036],.413,.383,1.493*s)
  }
}
