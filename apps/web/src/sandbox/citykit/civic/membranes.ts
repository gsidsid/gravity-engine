import { seep, strike, rust } from './wear.ts'
import { metal } from '../../port/metalwork'
import { type V, type Coating, add, cross, unit, sub, mul, tau, Z } from '../../vessel/geometry'
import { type Job, forward, signs, vertical } from './fabrication.ts'
import { blackened, bolt, cable, cord, fastener, fold, oxide, rubber, stamp, tint, zinc } from './joinery.ts'

const chalk=metal.enamel(0x839099)
const cold=metal.satin(0x5b737b)
const duct=metal.satin(0x626c75)
const blue=metal.enamel(0x2e505b)
const sun=metal.grit(0x877967)
const palm=metal.grit(0x665740)
const sail=metal.cord(0x613e30)
const brass=metal.satin(0x705a46)
const salt=metal.grit(0xb0a792)
const hide=metal.elastic(0x413936)

// Insulated railway cut. The lower jambs have return lips to turn snow
// away from the opening. Ducts and glass end at independent drip seals.
export function thermalVault(job:Job) {
  const {g,m,fine}=job
  const q=Math.PI*.5
  const spans=fine?8:4
  const height=1.603
  const mid=-.102
  const position=(a:number,z:number,d=0):V=>[(3.863+d)*Math.sin(a),height+(2.337+d)*Math.cos(a),mid+z]
  const stock=(z:number,half:number,offset:number,depth:number,paint:Coating,
    a0=-q+depth*.081,a1=q-depth*.081,inside=m.inlay,n=fine?32:18)=>{
    const rows=Array.from({length:n+1},(_,i)=>{
      const a=a0+(a1-a0)*i/n
      return {a:position(a,z-half,offset),b:position(a,z+half,offset),n:unit([Math.sin(a)*2.337,Math.cos(a)*3.863,0])}
    })
    fold(g,paint,inside,rows,depth)
  }
  for(let i=0;i<spans;i++) {
    const pitch=3.928/spans
    const z=(i-(spans-1)/2)*pitch
    stock(z,pitch*.5-.007,.005,.202,tint(m.panel,.94+.051*Math.cos(i*4.1)))
    stock(z-pitch*.5,.029,.031,.273,duct)
    if(fine) {
      stock(z-pitch*.5,.011,.053,.043,zinc)
      // Ice anchors at the roof shoulder retain a guard net. Narrow
      // daylight ports occupy every other bay behind the frontal visor.
      for(const s of signs) {
        const u=.562*s
        if(i%2===1) {
          stock(z,pitch*.421,.039,.061,rubber,u-.246,u+.246,blue,6)
          stock(z,pitch*.371,.061,.051,m.glass,u-.198,u+.198,blue,5)
        }
        g.pipe(cold,position(.834*s,z,.004),position(.834*s,z,.119),.049,9)
        g.pipe(m.accent,position(.834*s,z,.091),position(.834*s,z,.143),.029,6)
      }
    }
  }
  for(const s of signs) {
    const z=1.962*s
    stock(z,.118,.074,.443,blue)
    stock(z+.126*s,.051,.045,.343,chalk)
    stock(z+.17*s,.027,-.046,.052,zinc)
    stock(z+.169*s,.034,-.216,.033,s===1?m.glow:m.accent)
    const x=s*3.692
    g.loft(cold,[[.034,2.063,.216,.066],[.179,2.119,.281,.129],
      [.864,2.097,.237,.092],[1.666,2.086,.169,.081]], [x,0,mid],vertical)
    g.box(blackened,[x,1.614,mid],[.436,.137,4.311],.037)
    g.box(m.panel,[s*3.851,.869,mid],[.212,1.287,4.068],.073)
    g.box(blue,[s*3.54,.719,mid],[.237,1.317,4.097],.063)
    for(let j=0;j<4;j++) {
      const v=(j-1.5)*.939+mid
      g.box(tint(chalk,.88+.079*Math.cos(j*3)),[s*3.945,.742,v],[.108,.949,.912],.041)
      g.box(rubber,[s*3.37,.709,v],[.124,.536,.798],.039)
      g.box(m.inlay,[s*3.311,.683,v],[.079,.479,.741],.043)
      if(fine)for(let k=0;k<6;k++) {
        g.box(zinc,[s*3.264,.502+k*.071,v],[.049,.029,.651])
        g.box(duct,[s*4.001,.621+k*.059,v],[.027,.031,.547])
      }
    }
    g.box(blue,[x,.888,2.012],[.508,1.509,.172],.061)
    g.box(m.panel,[x,.974,2.108],[.426,1.157,.106],.051)
    g.box(blackened,[x,.992,2.164],[.337,.797,.072],.029)
    seep(job,[x,.449,2.161],.306,.126,7.22*s)
    if(fine) {
      strike(job,[x+.084,.714,2.222],.119,.044,s)
      seep(job,[x,1.174,2.2],.247,.167,s*6.197,rust)
    }
    g.box(m.signal,[x,1.268,2.197],[.249,.032,.019])
    stamp(g,'R1',[x,1.013,2.199],.146,chalk)
    if(fine) {
      for(const d of signs) {
        for(const h of [.519,1.471])fastener(g,[x+.153*d,h,2.161],.026)
        const p=position(.834*s,0,.109)
        g.pipe(zinc,add(p,[0,0,d*1.869]),p,.021,8)
      }
      for(let j=0;j<12;j++) {
        const a=s*(j+.561)*q/12
        const p=position(a,2.142,-.116)
        // Short locating pins bridge between the outer extrusion and
        // the stamped service washers, accommodating the varying radius.
        g.pipe(blue,add(p,[0,0,-.064]),add(p,[0,0,.031]),.033,10)
        fastener(g,add(p,[0,0,.029]),.018)
      }
      g.box(zinc,[x,.721,2.206],[.21,.083,.033],.014)
      for(let j=0;j<4;j++)g.box(blue,[x-.066+j*.043,.719,2.216],[.023,.047,.027])
    }
  }
  const p:V=[0,3.731,2.059]
  g.box(blackened,p,[2.362,.527,.189],.117)
  g.box(m.glass,add(p,[0,0,.092]),[2.201,.391,.059],.082)
  stamp(g,'RAIL',add(p,[-.313,-.002,.121]),.267,chalk)
  stamp(g,'R1',add(p,[.683,-.003,.121]),.257,m.glow)
  for(const x of [-2.491,2.491]) {
    const y=height+2.337*Math.cos(Math.asin(x/3.863))
    g.pipe(zinc,[x,2.493,1.112],[x,y,1.112],.043,9)
    g.box(blackened,[x,2.683,1.112],[.912,.154,.25],.033)
    if(fine) {
      g.box(m.panel,[x,2.758,1.113],[.297,.077,.276],.031)
      cord(g,cable,[x,2.609,1.083],[x+.131,2.971,.637],[x+.127,2.813,.323],[x,y-.127,.148],.024)
    }
  }
}

type Point=(u:number,v:number)=>V

// Cut a doubly curved skin into strips. Normal and thickness are measured
// from the same textile surface on both sides of every seam.
export function cloth(job:Job,at:Point,a:number,b:number,width:number,
  stock:Coating,thickness:number,steps:number) {
  const rows=Array.from({length:steps+1},(_,i)=>{
    const u=a+(b-a)*i/steps
    const tangent=sub(at(u+.0001,0),at(u-.0001,0))
    const left=at(u,-width),right=at(u,width)
    const normal=unit(cross(sub(right,left),tangent))
    return {a:left,b:right,n:normal}
  })
  fold(job.g,stock,tint(stock,.734),rows,thickness)
}

const roofAt=(x:number,z:number):V=>{
  const u=x/3.67,v=z/1.903
  const ripple=.021*Math.cos(2.6*Math.PI*u)*Math.sin(2.2*Math.PI*v)
  return [x,3.093+.239*u*u+.204*v*v+.394*u*v+.137*v+ripple,z-.069]
}

function canopy(job:Job) {
  const {g,m,fine}=job
  const bays=fine?26:11
  const depth=3.84
  // Skew-cut cotton warps and two deep diagonal tension cables carry
  // the skin. The curved free edges keep it tight between the masts.
  const point=(x:number,z:number)=>roofAt(
    x*(1-.067*(1-(z/1.92)**2)),
    z*(1-.061*(1-(x/3.73)**2)))
  for(let i=0;i<bays;i++) {
    const pitch=depth/bays,z=(i-(bays-1)/2)*pitch
    const stock=i===2||i===bays-3?m.inlay:i%5===1?sail:tint(sun,1+.061*Math.sin(i*2.97))
    cloth(job,(x,v)=>point(x,z+v),-3.729,3.729,pitch*.488,stock,.014,fine?25:12)
    if(fine)cloth(job,(x,v)=>add(point(x,z+v+pitch*.5),[0,.004,0]),-3.723,3.726,.008,i%2?sail:palm,.024,24)
  }
  for(const s of signs) {
    const steps=fine?26:12
    for(let i=0;i<steps;i++) {
      const a=i/steps*2-1,b=(i+1)/steps*2-1
      const p=point(a*3.726,1.921*s),q=point(b*3.726,1.921*s)
      const r=point(s*3.731,a*1.923),t=point(s*3.731,b*1.923)
      g.pipe(hide,p,q,.036,7)
      g.pipe(hide,r,t,.039,7)
      if(!fine)continue
      const height=.059+.037*Math.sin(i*3.981+s)
      if(s===1&&i%3===1) {
        // Leftover loop ties on the replaceable leading hem.
        const end=add(p,[.049,-height,.066])
        g.pipe(m.frame,p,end,.013,6,.017)
        g.pipe(oxide,add(end,[0,.018,0]),add(end,[.014,-.022,.011]),.021,7,.022)
      }
      g.pipe(brass,add(r,[0,-.041,0]),add(r,[0,.052,0]),.024,7)
    }
    for(const x of [-2.388,-.81,.91,2.488]) {
      const v=(z:number)=>point(x,z)
      const n=fine?16:8
      for(let i=0;i<n/2;i++) {
        const a=i*3.824/n*s,b=(i+1)*3.824/n*s
        g.pipe(m.inlay,add(v(a),[0,-.023,0]),add(v(b),[0,-.023,0]),.027,6)
      }
    }
  }
}

function mast(job:Job,x:number,z:number) {
  const {g,m,fine}=job
  const tip=roofAt(x*3.73,z*1.923)
  const foot:V=[3.487*x,0,1.447*z-.031]
  const body=add(foot,[0,.42,0])
  const shoulder=add(tip,[0,-.177,0])
  const n=fine?16:8
  g.turn(metal.grit(0x8d6351),foot,[[.031,0],[.031,.303],[.143,.292],
    [.181,.227],[.307,.211],[.382,.261],[.428,.241],[.439,0]],n,vertical)
  g.band(brass,foot,.359,.405,.273,.228,.012,n,vertical)
  g.pipe(oxide,body,tip,.093,n,.068)
  g.pipe(m.inlay,shoulder,add(tip,[0,.079,0]),.106,n,.093)
  g.pipe(brass,add(tip,[0,.071,0]),add(tip,[0,.127,0]),.069,9,.037)
  for(const s of signs) {
    const a=add(body,[s*.141,-.049,.097*z]),b=add(shoulder,[.061*s,-.117,-.034*z])
    g.pipe(palm,a,b,.036,7)
    if(fine) {
      for(const f of [.086,.422,.793]) {
        const p=add(a,mul(sub(b,a),f))
        g.pipe(hide,add(p,[0,-.033,0]),add(p,[0,.039,0]),.052,8)
      }
    }
  }
  g.pipe(blackened,shoulder,add(tip,[-.516*x,-.009,-.142*z]),.041,8)
  if(!fine)return
  const ring=add(tip,[-.083*x,-.091,-.137*z])
  g.band(brass,ring,-.037,.047,.104,.063,.007,14,forward)
  cord(g,m.inlay,ring,add(ring,[0,-.499,0]),add(tip,[-.144*x,-1.991,.021*z]),add(body,[0,.123,0]),.012)
  for(let j=0;j<12;j++) {
    const a=tau*j/12
    const p=(r:number,h:number):V=>add(foot,[r*Math.cos(a),h,r*Math.sin(a)])
    g.pipe(j%3===0?m.inlay:brass,p(.236,.172),p(.22,.322),.016,6)
  }
}

export function shade(job:Job) {
  const {g,m,fine}=job
  for(const x of signs)for(const z of signs)mast(job,x,z)
  canopy(job)
  for(const s of signs) {
    const r=roofAt(3.73*s,-1.923)
    const p=roofAt(3.73*s,1.923)
    g.pipe(brass,add(r,[0,-.154,0]),add(p,[0,-.149,0]),.036,8)
    const x=2.491*s
    g.pipe(oxide,[x,2.529,1.107],[x,roofAt(x,1.16)[1]+.033,1.107],.049,8)
    g.box(m.panel,[x,2.686,1.109],[.709,.123,.174],.027)
    // Half-height cooling screen, kept open in the middle for the view
    // across the rail. The louvers pivot together on two copper bars.
    const u=s*2.871
    for(const h of [.41,2.263])g.pipe(oxide,[u,h,-1.794],[s*3.697,h,-1.794],.044,9)
    g.pipe(m.frame,[u,.034,-1.795],[u,2.302,-1.795],.053,10)
    g.band(brass,[u,0,-1.795],.035,.176,.139,0,.018,fine?16:8,vertical)
    for(const h of [.427,2.286])g.beam(m.trim,[s*3.667,h,-1.794],[s*(3.461+.064*h),h,-1.501-.132*h],.089,.079)
    const bars=fine?11:6
    for(let j=0;j<bars;j++) {
      const x=s*(2.894+.77*(j+.5)/bars)
      g.beam(tint(j%4===0?m.inlay:palm,.89+.114*Math.sin(j*.78)),[x,.389,-1.821],[x,2.274,-1.733],.119,.651/bars)
      if(fine)g.pipe(brass,[x,2.24,-1.841],[x,2.322,-1.779],.019,6)
    }
    if(fine) {
      g.pipe(brass,[x-.109,2.686,1.119],[x-.109,2.962,1.119],.011,6)
      g.pipe(brass,[x+.109,2.686,1.119],[x+.109,2.962,1.119],.011,6)
    }
  }
  // A perforated oval identifies the route on the leading post. The
  // central opening under the fabric remains free of rigid trusswork.
  const p:V=[-3.582,2.186,1.866]
  g.band(m.inlay,p,-.119,.057,.463,0,.037,fine?36:18,forward)
  g.band(brass,p,.034,.081,.447,.397,.011,fine?28:16,forward)
  g.pipe(oxide,add(p,[0,0,-.279]),add(p,[0,0,-.081]),.101,9)
  stamp(g,'R1',add(p,[0,0,.056]),.313,salt)
  seep(job,add(p,[.038,-.164,.057]),.263,.212,.25,rust)
  if(fine)for(let i=0;i<16;i++) {
    const a=i*tau/16
    const pin=add(p,[.337*Math.cos(a),.337*Math.sin(a),.047])
    g.pipe(bolt,pin,add(pin,mul(Z,.028)),.017,7)
  }
}
