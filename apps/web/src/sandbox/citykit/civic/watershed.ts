import { metal } from '../../port/metalwork'
import { type V, add, mul, tau, X, Z } from '../../vessel/geometry'
import { arc, type Job, place, radial, signs, slab, vertical } from './fabrication.ts'
import { sweep } from './seating.ts'
import { blackened, cable, chalk, cord, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { crown, fern, herb, loam, reed, scatter, shard, soil, spiral, wetStone } from './botany.ts'
import { noise, rust, seep, stepWear } from './wear.ts'
import { patina, saltRime } from './mineral.ts'

const concrete=metal.grit(0x645f56)
const timber=metal.grit(0x72533d)
const bead=metal.satin(0x635447)
const cast=metal.carbon(0x333735)
const leafLitter=metal.grit(0x574d38)
const porcelain=metal.ceramic(0x8c9394)
const cover=metal.enamel(0x617477)
const earth=metal.grit(0x684d38)
const brush=metal.satin(0x636d6b)
const heat=metal.optic(0xe09857)
const liner=metal.grit(0x45382f)

// A replaceable collar covered by a perforated grate. Knurled jaws hold
// the removable centre below the walking surface of the surrounding ledge.
export function strainer({g,m,fine}:Job,at:V,r:number,code=false) {
  const n=fine?20:10
  g.band(cast,at,-.034,.023,r,0,.008,n,vertical)
  g.band(zinc,at,.014,.036,r*.958,r*.763,.004,n,vertical)
  g.band(rubber,at,.021,.029,r*.824,0,0,n,vertical)
  const bars=fine?5:2
  for(let i=-bars;i<=bars;i++) {
    const x=(i/bars)*r*.68
    const d=Math.sqrt((r*.807)**2-x*x)
    g.box(brush,add(at,[x,.031,0]),[r*(fine?.056:.164),.012,2*d])
  }
  if(!fine)return
  for(let j=0;j<6;j++)fastener(g,add(at,radial(j*tau/6,r*.863,.036)),r*.055,true)
  if(code) {
    g.box(m.frame,add(at,[0,.042,0]),[.833*r,.014,.422*r],.006)
    stamp(g,'C3',add(at,[0,.048,0]),.206*r,chalk,X,mul(Z,-1))
  }
}

function rainTree(job:Job,at:V) {
  const {g,m,fine}=job
  const n=fine?56:24
  g.turn(cast,at,[[0,0],[0,1.55],[.011,1.608],[.044,1.524],[.078,1.386],[.078,0]],n,vertical)
  g.turn(concrete,at,[[.064,1.302],[.133,1.341],[.292,1.389],[.39,1.349],
    [.421,1.301],[.386,1.157],[.061,1.166]],n,vertical)
  g.band(soil,at,.063,.335,1.213,0,.015,n,vertical)
  g.band(loam,at,.321,.384,1.183,0,.009,n,vertical)
  g.band(rubber,at,.299,.359,1.397,1.333,.011,n,vertical)
  g.band(zinc,at,.313,.351,1.411,1.385,.006,n,vertical)
  // An intake covers the bay between each pair of seat supports.
  for(const t of [.971,2.569,4.602]) {
    const start=t-.193,end=t+.193
    arc(g,blackened,[0,.422,0],1.248,.286,.062,start,end,fine?7:4)
    for(const sign of signs)arc(g,zinc,[0,.456,0],1.248+.136*sign,.023,.021,start+.009,end-.007,5)
    const teeth=fine?17:8
    for(let j=0;j<teeth;j++) {
      const a=start+.019+(end-start-.038)*j/(teeth-1)
      g.beam(j%5===2?oxide:brush,radial(a,1.114,.457),radial(a,1.377,.457),.021,fine?.011:.024)
    }
    if(fine)for(const d of signs)fastener(g,radial(t+.196*d,1.287,.416),.022,true)
  }
  // Interrupted seats leave room for a maintenance worker to lift the
  // wet basket between them. The wood has been replaced board by board.
  for(const [a,b,count] of [[-.99,.676,6],[1.328,2.283,4],[2.936,4.274,5]]) {
    const n=fine?16:8
    for(const d of signs)arc(g,m.frame,[0,.381,0],1.536+.127*d,.07,.101,a,b,n)
    arc(g,blackened,[0,.394,0],1.539,.067,.076,a+.021,b-.021,n)
    for(const t of [a+.116,(a+b)*.5,b-.116]) {
      g.beam(blackened,radial(t,1.304,.121),radial(t,1.689,.396),.089,.117)
      g.beam(m.frame,radial(t,1.294,.389),radial(t,1.741,.398),.079,.107)
      if(fine) {
        g.beam(oxide,radial(t,1.452,.198),radial(t,1.723,.371),.044,.059)
        g.pipe(zinc,radial(t,1.664,.367),radial(t,1.734,.409),.039,7)
      }
    }
    // A shielded lamp and its conduit tuck under the centre bracket.
    // The bolt heads and drain marks stay on the vertical lip, leaving
    // the seat boards clear for the full length of each bay.
    const q=place(job,[0,0,0],(a+b)*.5)
    q.g.box(blackened,[0,.355,1.685],[.337,.116,.078],.013)
    q.g.box(m.glow,[0,.357,1.727],[.207,.023,.014])
    if(fine) {
      q.g.box(bead,[0,.398,1.713],[.344,.029,.066],.006)
      for(const d of signs) {
        fastener(q.g,[d*.138,.35,1.724],.015)
        seep(q,[d*.138,.336,1.724],.041,.033,a+d,rust)
      }
      cord(q.g,cable,[.134,.349,1.658],[.303,.281,1.621],[.234,.241,1.452],[.114,.289,1.372],.015)
    }
    const boards=fine?3:1
    for(let j=0;j<count;j++) {
      const step=(b-a)/count
      for(let k=0;k<boards;k++) {
        const inner=1.338+k*.421/boards,outer=inner+.421/boards-.009
        const top=.485+(j%2)*.001
        const stock=tint(j===1&&k===1?m.inlay:timber,.869+.234*noise(a+5.374*j+3.433*k))
        const u=a+step*j+.004,v=u+step-.008
        sweep(g,stock,at,[[inner,.423],[outer-.007,.423],[outer,.435],[outer,top-.014],
          [outer-.009,top],[inner+.011,top],[inner,top-.012]],u,v,fine?4:2)
        if(fine&&k!==1)for(const t of [u+.021,v-.021])
          g.pipe(zinc,radial(t,(inner+outer)*.5,top-.003),radial(t,(inner+outer)*.5,top+.004),.011,6)
      }
    }
  }
  for(const u of [1.24,4.782]) {
    strainer(job,radial(u,.933,.384),.163,true)
    if(fine) {
      const end=radial(u-.039,.81,.388)
      cord(g,rubber,radial(u,.942,.414),radial(u,.836,.537),radial(u-.273,.751,.417),end,.014)
    }
  }
  if(fine) {
    for(let i=0;i<6;i++) {
      const a=i*spiral
      fern(job,radial(a,.498,.381),.378,.311,a+.743)
    }
    stepWear(job,radial(.094,1.624,.485),.121,.049,3.79)
  }
}

function winterTree(job:Job,at:V) {
  const {g,m,fine}=job
  const n=fine?40:18
  // A lower square precast sump and four heated quadrants. The front
  // segment is flat and can still be used when the rest is under snow.
  slab(g,blackened,[0,.054,0],3.179,.108,3.172,.471)
  g.loft(cover,[[.083,1.523,1.527,.586],[.149,1.51,1.519,.601],[.306,1.406,1.438,.511]],
    at,vertical)
  slab(g,zinc,[0,.311,0],2.943,.044,2.902,.54)
  g.band(soil,at,.277,.384,1.149,0,0,n,vertical)
  g.band(lead,at,.28,.422,1.379,1.132,.021,n,vertical)
  g.band(porcelain,at,.397,.468,1.369,1.178,.021,n,vertical)
  // Three independent slow heaters are fed by paired rubber-jacketed lines.
  for(const a of [Math.PI*.5,Math.PI,Math.PI*1.5]) {
    for(const s of signs)g.beam(zinc,radial(a+s*.338,1.267,.301),radial(a+s*.338,1.565,.564),.107,.139)
    sweep(g,blue,at,[[1.316,.369],[1.649,.431],[1.593,.612],[1.411,.666],[1.279,.429]],
      a-.541,a+.541,fine?12:6)
    arc(g,heat,[0,.491,0],1.639,.031,.036,a-.427,a+.427,fine?16:7)
    for(const t of [a-.371,a-.136,a+.131,a+.367]) {
      arc(g,m.panel,[0,.643,0],1.514,.271,.071,t-.108,t+.108,fine?5:2)
      if(fine) {
        for(const d of signs)g.pipe(zinc,radial(t+d*.039,1.441,.671),radial(t+d*.039,1.441,.683),.016,7)
        arc(g,blackened,[0,.681,0],1.576,.023,.009,t-.083,t+.083,3)
      }
    }
    if(!fine)continue
    const foot=radial(a-.633,1.286,.289)
    const elbow=radial(a-.567,1.391,.631)
    const high=radial(a-.476,1.474,.643)
    cord(g,cable,foot,add(foot,[0,.271,0]),elbow,high,.041)
  }
  for(const s of signs) {
    g.beam(lead,[.618*s,.249,1.361],[.619*s,.443,1.661],.123,.138)
    const foot=radial(s*.732,1.422,.326)
    strainer(job,foot,.207,s>0)
    if(fine) {
      const p:V=[s*.987,.326,1.08]
      g.box(lead,p,[.173,.123,.117],.019)
      g.box(m.glow,add(p,[0,.013,.058]),[.118,.019,.024])
    }
  }
  slab(g,m.frame,[0,.396,1.535],1.77,.114,.496,.101)
  slab(g,rubber,[0,.456,1.549],1.719,.047,.466,.107)
  slab(g,m.inlay,[0,.471,1.563],1.693,.028,.444,.084)
  g.box(m.accent,[0,.389,1.782],[.449,.031,.026])
  if(fine) {
    for(let i=-8;i<=8;i++) {
      const x=i*.086
      g.box(lead,[x,.484,1.611],[.011,.007,.249])
    }
    // Two short return vents keep the leading edge free of ice.
    for(const s of signs) {
      g.box(blackened,[.489*s,.399,1.777],[.279,.063,.036],.007)
      for(let i=-4;i<=4;i++) {
        const x=.489*s+i*.027
        g.box(i===-2&&s>0?heat:porcelain,[x,.396,1.794],[.012,.046,.017],.003)
      }
      for(const d of signs)fastener(g,[.489*s+d*.128,.398,1.795],.009)
      seep(job,[.478*s,.382,1.795],.196,.011,1.718*s,saltRime)
    }
    seep(job,[.135,.414,1.783],.196,.051,2.214,rust)
  }
}

const lead=metal.satin(0x464e52)
const blue=metal.enamel(0x414c53)

function cistern(job:Job,a:number,r:number) {
  const {g,m,fine}=job
  const o=radial(a,1.333,.14)
  const p=(h:number,d:number,v=0)=>add(o,add(radial(a,d,h),radial(a+Math.PI/2,v)))
  const n=fine?20:10
  g.turn(tint(earth,.91+.119*Math.sin(a*2.21)),o,
    [[-.081,0],[-.079,r*.694],[.073,r*.911],[.277,r],[.489,r*.969],[.564,r*.768],
      [.608,r*.531],[.664,r*.516],[.672,0]],n,vertical)
  g.band(blackened,o,.183,.226,r+.012,.847*r,.009,n,vertical)
  g.band(bead,o,.454,.507,r*1.031,r*.91,.017,n,vertical)
  g.band(m.frame,o,.639,.708,r*.571,0,.011,n,vertical)
  g.band(zinc,o,.698,.723,r*.461,0,.008,n,vertical)
  g.pipe(m.frame,p(.189,r*.91),p(.199,r+.093),.051,9)
  g.pipe(rubber,p(.218,r+.069),p(.119,r+.071),.034,7)
  const high=p(.703,0),low=p(.196,-.541)
  cord(g,rubber,high,p(.813,-.228),p(.649,-.517),low,.024,fine?12:7,7)
  if(fine) {
    g.pipe(brass,p(.179,r+.031),p(.31,r+.031),.014,8)
    g.pipe(m.accent,p(.304,r-.039),p(.31,r+.097),.027,7)
    for(const d of signs)g.pipe(bead,p(.692,.081,d*.044),p(.753,.079,d*.044),.016,7)
    g.pipe(lead,p(.748,.079,-.064),p(.748,.079,.064),.016,7)
    g.pipe(brass,p(.668,0),p(.752,0),.056,7)
    // The refill cock sweats through the upper clay wall. Track the
    // runs on the actual facets between the two reinforcing bands.
    patina(job,o,.449,.975*r,.284,.999*r,n,a,1.641,a+.533,saltRime)
    const q=place(job,o,a)
    q.g.box(bead,[.019,.482,r],[.147,.109,.049],.011)
    q.g.box(m.inlay,[.019,.482,r+.026],[.089,.068,.017],.005)
    for(const d of signs)fastener(q.g,[.019+.056*d,.481,r+.0245],.012)
    for(let j=0;j<3;j++)q.g.box(j===1?m.accent:zinc,[-.008+.027*j,.484,r+.036],[.012,.034,.007])
    for(let j=0;j<9;j++) {
      const b=tau*j/9
      g.beam(liner,add(o,radial(b,r*.911,.067)),add(o,radial(b,.987*r,.269)),.027,.031)
      g.beam(liner,add(o,radial(b,.986*r,.262)),add(o,radial(b,.944*r,.506)),.031,.033)
    }
  }
}
const brass=metal.satin(0x927357)

function desertTree(job:Job,at:V) {
  const {g,m,fine}=job
  const n=fine?40:18
  // Former separation drum converted to a deep, slowly fed rain bed.
  g.turn(cast,at,[[0,0],[0,1.631],[.057,1.628],[.091,1.583],[.104,0]],n,vertical)
  g.turn(earth,at,[[.079,.937],[.117,1.071],[.379,1.141],[.442,1.119],
    [.451,1.071],[.387,.997],[.228,.914]],n,vertical)
  g.band(soil,at,.071,.356,1.033,0,.01,n,vertical)
  g.band(loam,at,.343,.384,1.049,0,0,n,vertical)
  g.band(oxide,at,.261,.312,1.161,1.093,.011,n,vertical)
  for(const a of [1.348,2.443,4.139,4.936])cistern(job,a,.314+.041*Math.cos(4.731*a))
  // A salvaged steel step sits astride the front rim, opposite the
  // rear filter access. The top remains flush with the adjacent seat socket.
  arc(g,concrete,[0,.198,0],1.381,.589,.234,-.822,.842,n/2)
  arc(g,blackened,[0,.338,0],1.418,.549,.092,-.784,.788,n/2)
  arc(g,earth,[0,.411,0],1.463,.631,.118,-.812,.801,n/2)
  const k=fine?9:4
  for(let i=0;i<k;i++) {
    const start=-.793+i*1.556/k
    arc(g,tint(i===1?m.inlay:liner,.91+.123*noise(i+.355)),[0,.463,0],1.494,.508,.044,start,start+1.556/k-.008,3)
    if(fine)fastener(g,radial(start+.071,1.662,.485),.022,true)
  }
  strainer(job,[0,.099,-1.363],.229,true)
  if(fine) {
    for(let j=0;j<13;j++) {
      const a=tau*j/13
      g.pipe(m.frame,radial(a,1.091,.174),radial(a,1.146,.331),.026,7)
      g.pipe(oxide,radial(a,1.152,.331),radial(a,1.071,.449),.024,7)
    }
    for(const s of signs)g.beam(zinc,radial(s*2.927,1.491,.094),radial(s*2.947,1.174,.091),.036,.117)
  }
}

export function stormwater(job:Job) {
  const o:V=[0,0,0],{ice,dry,fine}=job
  if(ice)winterTree(job,o)
  else if(dry)desertTree(job,o)
  else rainTree(job,o)
  const height=.384
  const radius=dry?.917:1.021
  scatter(job,[0,height,0],radius,2.919,fine?163:66)
  for(let j=0;j<(fine?13:7);j++) {
    const a=spiral*j+.784
    const p=radial(a,.592+.189*noise(a),height-.007)
    if((j+1)%3===0||ice)reed(job,p,.203+.201*noise(a+1.173),a,fine?13:8)
    else herb(job,p,.149+.132*noise(a+.199),a,10,1.177)
    if(!fine)continue
    shard(job,radial(a+.32,.643,height),.058+.106*noise(j+.237),a,j%2===0?wetStone:leafLitter)
  }
  crown(job,[0,height-.011,0],.959,.3)
}
