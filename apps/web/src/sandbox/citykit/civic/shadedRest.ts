import { seep, rust } from './wear.ts'
import { metal, formedTube, milled } from '../../port/metalwork'
import { type V, add, mul, unit, X } from '../../vessel/geometry'
import { type Job, signs, slab, vertical } from './fabrication.ts'
import { cushion } from './upholstery.ts'
import { blackened, cable, cord, fastener, fold, oxide, rubber, stamp, tint, zinc } from './joinery.ts'

const weave=metal.grit(0x847054)
const indigo=metal.cord(0x3c465d)
const warm=metal.cord(0x704938)
const saddle=metal.elastic(0x714b33)
const straw=metal.cord(0x927f62)
const brass=metal.satin(0xb79358)
const fired=metal.grit(0x59453b)
const pad=metal.elastic(0x385559)
const felt=metal.grit(0x465766)
const frost=metal.enamel(0x708080)
const porcelain=metal.ceramic(0x91938f)

// A locally plaited bench, strung wet between turned transverse poles and
// tightened on the end drums. Seats run the full length, with the ends
// rolled partly up into a low arm at either transfer point.
export function ropeSeat(job:Job,at:V) {
  const {g,m,fine}=job
  const p=(x:number,y:number,z:number):V=>add(at,[x,y,z])
  const span=.949
  const tension=(x:number)=>.435+.101*(x/span)**4
  const profile=(z:number)=>.04*(z/.273)**2
  const pole=(x:number,z:number)=>p(x,tension(x)+profile(z),z)
  for(const s of signs) {
    const x=s*.79
    // Kiln-fired brackets spread the load onto a recessed anchor plate.
    slab(g,blackened,p(x,.017,0),.374,.034,.718,.095)
    g.loft(fired,[[.026,.317,.128,.06],[.079,.311,.134,.054],[.122,.288,.117,.058],
      [.214,.173,.071,.021]],p(x,0,0),vertical)
    slab(g,brass,p(x,.097,0),.265,.035,.643,.074)
    // The side trestles cross at the barrel through-bolt.
    for(const d of signs) {
      const a=p(x-s*.067,.123,-d*.206)
      const b=p(.963*s,.576,d*.299)
      g.beam(m.trim,a,b,.081,.077,fine?.019:0)
      g.pipe(oxide,p(.88*s,.559,.29*d),p(1.037*s,.559,.29*d),.071,12)
      g.pipe(brass,p(1.027*s,.559,.29*d),p(1.059*s,.559,.29*d),.05,10,.043)
      if(fine) {
        g.pipe(blackened,p(1.051*s,.559,.29*d),p(1.066*s,.559,.29*d),.023,6)
        fastener(g,p(x,.116,.29*d),.023,true)
        g.pipe(brass,p(x+s*.049,.361,.048*d),p(x+s*.154,.361,.048*d),.036,8)
      }
      g.pipe(m.inlay,p(s*.907,.347-.014*d,.061*d),p(s*.991,.534,.291*d),.031,9)
    }
    const pole=p(.957*s,.567,0)
    g.pipe(m.panel,add(pole,[0,0,-.332]),add(pole,[0,0,.332]),.048,fine?16:9)
    g.pipe(blackened,p(s*.911,.342,-.019),p(s*.998,.342,-.019),.052,8)
    // Replaceable elbow cuff with a wound grip.
    formedTube(g,oxide,[p(s*.967,.559,.279),p(s*.986,.714,.222),
      p(s*.991,.714,-.228),p(.967*s,.559,-.279)],.026,.078,fine?10:6)
    g.pipe(saddle,p(s*.988,.714,.149),p(s*.989,.714,-.149),.037,10)
    if(fine)for(let j=0;j<9;j++)g.pipe(j%4===0?brass:warm,p(s*.989,.714,.124-.031*j),
      p(s*.989,.714,.143-.031*j),.039,10)
  }
  const width=.528
  const strips=fine?14:6
  const steps=fine?24:9
  for(let j=0;j<strips;j++) {
    const height=width/strips
    const z=height*(j+.5)-width*.5
    const rows=Array.from({length:steps+1},(_,i)=>{
      const x=(i/steps*2-1)*span
      const n=unit([-4*.101*x**3/span**4,1,-.08*z/.273**2])
      const q=add(pole(x,z),mul(n,.0021*Math.cos(Math.PI*(j+i))))
      return {a:add(q,[0,0,-height*.493]),b:add(q,[0,0,height*.493]),n}
    })
    const stock=j%7===1||j%7===5?indigo:j%7===2?warm:tint(weave,.982+.039*Math.sin(j*3.982))
    fold(g,stock,warm,rows,.012)
    if(!fine)continue
    // Warp threads vanish at the underside, and fold back over the
    // neighbouring strip on the return. Edge rows have double cordage.
    const edges=[0,strips-1].includes(j)
    for(const s of signs) {
      const x=s*span
      const t=add(rows[s<0?0:steps].a,[0,0,height*.493])
      cord(g,edges?indigo:straw,add(t,[-s*.041,0,0]),p(x+.154*s,.686,z),p(x+.044*s,.426,z),add(t,[-s*.031,-.013,0]),.006,8,5)
    }
  }
  for(const d of signs) {
    const z=d*.263
    const points=(x:number)=>pole(x,z)
    const n=steps
    for(let i=0;i<n;i++) {
      const x=(i/n*2-1)*span,next=((i+1)/n*2-1)*span
      g.pipe(indigo,points(x),points(next),.016,7)
    }
  }
  if(fine)for(let i=1;i<steps;i++) {
    const x=(i/steps*2-1)*span
    const r:number=((-1)**i)*.0064
    const rows=Array.from({length:strips+1},(_,j)=>{
      const z=width*(j/strips-.5)
      const n=unit([-4*.101*x**3/span**4,1,-.08*z/.273**2])
      const q=add(pole(x,z),mul(n,r*(-1)**j-.0036))
      return {a:add(q,mul(X,-.016)),b:add(q,mul(X,.016)),n}
    })
    fold(g,i===1||i===steps-1?indigo:i%4===0?warm:straw,indigo,rows,.009)
  }
  // Tension tie below the sling. Substituting a seat beam here would
  // defeat the cooling air flow that dries the woven seat after washdown.
  g.pipe(blackened,p(-.891,.322,-.026),p(.891,.322,-.026),.029,10)
  g.pipe(brass,p(-.179,.322,-.026),p(.179,.322,-.026),.049,10,.046)
  for(const s of signs) {
    g.pipe(oxide,p(s*.155,.322,-.026),p(s*.219,.322,-.026),.059,6)
    if(fine)for(let j=0;j<7;j++)g.pipe(zinc,p(s*(.216+.017*j),.322,-.026),p(s*(.226+.017*j),.322,-.026),.034,8)
  }
}

function padPair(job:Job,at:V,side:number) {
  const {g,m,fine}=job
  const o=(x:number,y:number,z:number):V=>add(at,[x*side,y,z])
  const x=.577
  const point=o(x,0,0)
  const colour=side>0?pad:metal.elastic(0x456362)
  // Broad cushions and separate head rolls stand clear of the heated
  // ceramic shell. A side bolter extends around one shoulder.
  cushion(job,colour,point,[
    [-.213,.295,.016,.427],[-.137,.381,.057,.429],
    [-.031,.406,.065,.421],[.091,.408,.067,.425],
    [.209,.398,.061,.443],[.294,.366,.052,.439],[.341,.298,.021,.425],
  ],false)
  cushion(job,m.inlay,point,[
    [.462,.325,.033,-.156],[.551,.358,.067,-.143],[.641,.383,.073,-.17],
    [.803,.383,.068,-.217],[.881,.346,.046,-.247],[.901,.294,.027,-.251],
  ],true)
  cushion(job,colour,point,[
    [.827,.26,.038,-.226],[.863,.306,.081,-.204],[.943,.281,.074,-.211],
    [.991,.196,.035,-.226],
  ],true)
  const edge=x+.41
  g.loft(m.panel,[[.334,.269,.058,.039],[.619,.173,.062,.047,-.127],
    [.799,.126,.058,.044,-.19],[.949,.082,.039,.032,-.226]],o(edge,0,0),vertical)
  g.box(frost,o(x,.603,-.287),[.831,.336,.104],.031)
  g.beam(blackened,o(x,.623,-.286),o(x,.874,-.324),.087,.594)
  for(const i of signs)g.pipe(nickel,o(x+i*.189,.746,-.306),o(x+i*.189,.924,-.24),.02,8)
  const end=o(edge,.709,0)
  g.pipe(blackened,add(end,[.027,0,-.183]),add(end,[-.027,0,-.183]),.113,14)
  g.pipe(oxide,o(edge,.716,-.154),o(edge,.656,.206),.031,8)
  g.beam(pad,o(edge,.709,-.121),o(edge,.667,.203),.074,.097,.029)
  if(fine) {
    g.pipe(zinc,o(edge+.038,.708,-.198),o(edge+.076,.708,-.198),.074,14,.059)
    g.pipe(m.accent,o(edge+.067,.708,-.198),o(edge+.081,.708,-.198),.029,10)
    g.box(felt,o(x,.669,-.347),[.543,.147,.077],.021)
    for(let j=-4;j<=4;j++)g.box(frost,o(x+j*.051,.669,-.377),[.019,.116,.031],.007)
    g.box(blackened,o(x,.338,.341),[.417,.068,.011])
    g.box(m.glow,o(x,.335,.348),[.338,.013,.008])
    for(const i of signs)fastener(g,o(x+i*.181,.336,.347),.014)
  }
}
const nickel=metal.turned(0x9dabae)

export function thermalSeat(job:Job,at:V) {
  const {g,m,fine}=job
  const p=(x:number,y:number,z:number):V=>add(at,[x,y,z])
  // Deep thermal reservoir, visible from the north side behind baffle
  // plates. The longer central support leaves both corners cantilevered.
  slab(g,blackened,p(0,.025,0),1.861,.05,.607,.151)
  slab(g,zinc,p(0,.056,.016),1.682,.035,.463,.108)
  g.loft(m.panel,[[.062,.202,.787,.113],[.134,.182,.729,.108,-.017],
    [.232,.216,.811,.121,-.021],[.321,.279,.914,.144]],at,vertical)
  g.loft(blackened,[[.247,.244,.869,.119],[.295,.299,1.003,.116,.027],
    [.386,.316,1.05,.111,.025],[.413,.291,1.049,.143,.008]],at,vertical)
  g.box(lead,p(0,.321,-.319),[1.773,.181,.126],.056)
  for(const s of signs)padPair(job,at,s)
  if(fine)for(const d of signs)seep(job,p(.374*d,.213,.207),.392,.039,d*3.147,rust)
  slab(g,frost,p(0,.496,-.052),.287,.293,.593,.085)
  slab(g,m.inlay,p(0,.657,-.057),.273,.074,.591,.064)
  g.box(blackened,p(0,.668,.182),[.208,.093,.146],.024)
  g.box(m.glass,p(0,.711,.193),[.162,.016,.093])
  for(const s of signs)g.pipe(s<0?m.signal:m.glow,p(.042*s,.713,.191),p(.042*s,.724,.191),.024,8)
  if(!fine)return
  for(const s of signs) {
    const x=.79*s
    fastener(g,p(x,.05,.151),.024,true)
    fastener(g,p(x,.05,-.151),.024,true)
    g.pipe(oxide,p(x,.319,-.375),p(.487*s,.319,-.375),.032,8)
    cord(g,cable,p(.491*s,.319,-.377),p(.34*s,.319,-.404),p(.492*s,.478,-.406),p(.535*s,.599,-.319),.013)
    g.box(m.inlay,p(.374*s,.181,.179),[.457,.088,.056],.013)
    for(let j=-4;j<=4;j++)g.box(rubber,p(s*.374+j*.041,.178,.209),[.019,.059,.016],.006)
  }
  milled(g,porcelain,p(0,.494,.239),.188,.143,.031,.029,.008,3)
  stamp(g,'B2',p(0,.492,.254),.062,lead)
}
const lead=metal.satin(0x525d5f)
