import { formedTube, metal } from '../../port/metalwork'
import { type V, X, Z, add, mul, tau } from '../../vessel/geometry'
import { type Job, arc, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cord, fastener, oxide, stamp, tint, zinc } from './joinery.ts'
import { herb, loam, reed, scatter, soil, spiral, stalk } from './botany.ts'
import { noise, stepWear } from './wear.ts'
import { cloth } from './membranes.ts'
import { spigot, tag } from './millwork.ts'
import { patina, saltRime, stains } from './mineral.ts'

const ash=metal.grit(0x815e42)
const end=metal.grit(0xa48761)
const coir=metal.grit(0x755d45)
const peat=metal.grit(0x44352a)
const steel=metal.satin(0x495053)
const band=metal.satin(0x5d6363)
const string=metal.cord(0x94825e)
const blue=metal.enamel(0x496c78)
const suede=metal.cord(0x714937)
const earth=metal.grit(0x945f44)
const fired=metal.ceramic(0x9a6748)
const wet=metal.glass(0x414839)
const label=metal.grit(0xb9ae92)

// Wooden carrier with individual biodegradable plugs. A folding bale
// pivots at the centre of mass, clear of the tall stock in the rear row.
function carrier(job:Job) {
  const {g,fine,m}=job
  for(let j=0;j<7;j++) {
    const x=(j-3)*.144
    g.box(tint(ash,.836+.211*noise(j)),[x,.021,.003],[.137,.042,.683],.007)
  }
  for(const s of signs) {
    g.box(ash,[s*.501,.104,0],[.054,.156,.711],.009)
    g.box(m.panel,[0,.092,s*.326],[1.059,.114,.044],.009)
    for(const d of signs) {
      g.box(steel,[s*.499,.098,d*.322],[.092,.137,.081],.013)
      if(fine&&d===1)fastener(g,[s*.504,.121,.3625],.014)
    }
    g.pipe(band,[s*.477,.143,-.043],[s*.579,.143,-.043],.053,10)
    formedTube(g,oxide,[[s*.557,.139,-.043],[s*.539,.521,-.135],[s*.037,.532,-.113]],.021,.089,8)
  }
  g.pipe(blackened,[-.219,.532,-.123],[.217,.528,-.121],.038,10)
  if(fine)for(let j=-6;j<=6;j++)g.pipe(coir,[.031*j-.013,.531,-.121],[.031*j+.011,.53,-.121],.041,7)
  for(let i=0;i<4;i++)for(const d of signs) {
    const x=.226*(i-1.5)
    const v=i+.437*d
    const h=.216+.037*noise(v)
    const c:V=[x,0,.143*d]
    const n=fine?12:8
    g.turn(tint(i===2?peat:coir,.881+.209*noise(v*2.617)),c,[[.037,0],[.038,.074],
      [.122,.093],[h,.112],[h+.009,.091],[h-.054,.084],[h-.066,0]],n,vertical,0,tau,true)
    g.band(string,c,h-.051,h-.031,.113,.094,.004,n,vertical)
    g.band(soil,c,h-.057,h-.013,.094,0,.003,n,vertical)
    const p=add(c,[0,h-.018,0])
    if(i!==2||d===-1)herb(job,p,.096+.039*noise(v),v,13,1.628)
    if(d===-1&&i%2===1)stalk(job,p,.237,v,.043,false)
    if(fine) {
      scatter(job,add(c,[0,h-.013,0]),.083,v,23)
      for(let j=0;j<6;j++) {
        const a=tau*j/6
        g.pipe(string,add(c,radial(a,.078,.041)),add(c,radial(a+.081,.107,h-.019)),.005,5)
      }
    }
    if(d<0) {
      const tip:V=[x+.031,.357+.041*noise(i),-.264]
      g.beam(end,add(p,[0,-.034,-.016]),tip,.017,.033)
      g.box(label,tip,[.118,.076,.012],.005)
      stamp(g,'A'+i,add(tip,[0,.003,.005]),.039,steel)
    }
  }
  for(const s of signs) {
    g.band(steel,[s*.557,.143,-.043],-.029,.029,.068,.034,.006,11)
    g.pipe(oxide,[s*.571,.143,-.043],[s*.593,.143,-.043],.041,7)
    if(fine)for(const h of [.211,.243,.275])g.band(band,[s*.552,0,-.066],h,h+.024,.029,0,.004,9,vertical)
  }
  tag(job,[-.177,.097,.349],'A12',.209)
  if(fine)stains(job,[.212,.136,.348],.344,.082,.318)
}

// Roots of the cold varieties start on an indexed heated ring. Light
// returns off the underside of the insulated crescent. The open quadrant
// is the service side where a single cell can be lifted vertically.
function carousel(job:Job) {
  const {g,m,fine}=job
  const n=fine?32:16
  const c:V=[-.069,0,.007]
  g.turn(m.frame,c,[[0,0],[0,.301],[.041,.344],[.089,.376],[.135,.367],[.145,0]],n,vertical)
  g.band(m.inlay,c,.095,.181,.383,.119,.014,n,vertical)
  g.band(m.panel,c,.169,.207,.36,0,.009,n,vertical)
  g.band(steel,c,.185,.241,.134,0,.008,n,vertical)
  g.band(m.glass,c,.219,.247,.11,0,.006,n,vertical)
  stamp(g,'B2',add(c,[0,.246,0]),.068,m.signal,X,mul(Z,-1))
  for(let j=0;j<8;j++) {
    const a=tau*j/8+.161
    const p=add(c,radial(a,.245,.197))
    g.band(blue,p,0,.079,.094,0,.011,12,vertical)
    g.band(zinc,p,.047,.069,.098,.076,.004,10,vertical)
    g.band(loam,p,.068,.083,.077,0,0,9,vertical)
    const root=add(p,[0,.078,0])
    reed(job,root,.128+.079*noise(a),a,11,.437)
    if(j%3===2)stalk(job,root,.171,a,.041,false)
    if(fine) {
      scatter(job,add(p,[0,.083,0]),.061,a,14)
      fastener(g,add(c,radial(a+.354,.321,.207)),.011,true)
    }
  }
  for(const s of signs) {
    const x=.461*s
    g.box(m.frame,[x,.082,-.004],[.187,.107,.181],.031)
    formedTube(g,m.trim,[[x,.099,.041],[s*.575,.174,.124],[s*.575,.167,-.174],[x,.109,-.073]],.019,.046,7)
  }
  const top=add(c,[0,.551,0])
  for(const a of [1.846,3.22,4.339]) {
    const p=add(c,radial(a,.349,.122))
    g.pipe(steel,p,add(top,radial(a,.325)),.029,8)
    g.band(blue,p,.154,.201,.042,0,.009,9,vertical)
  }
  arc(g,blue,top,.293,.162,.093,1.601,4.601,n)
  arc(g,m.panel,add(top,[0,.039,0]),.292,.154,.041,1.564,4.644,n)
  arc(g,m.glow,add(top,[0,-.043,0]),.229,.051,.023,1.644,4.566,n)
  for(let i=0;i<14;i++) {
    const a=1.76+.201*i
    g.beam(steel,add(top,radial(a,.237,.058)),add(top,radial(a,.346,.058)),.017,.021)
  }
  g.box(blue,[.412,.19,.012],[.213,.229,.246],.039)
  g.box(m.glass,[.413,.217,.124],[.173,.091,.041],.017)
  for(let i=0;i<5;i++)g.box(i===3?m.accent:m.signal,[.349+.03*i,.219,.145],[.015,.041,.009])
  cord(g,blackened,[.39,.196,-.077],[.347,.49,-.183],[.199,.314,-.093],add(top,radial(1.918,.319)),.019,11)
  for(let j=0;j<8;j++) {
    const a=tau*(j+.27)/8
    arc(g,j===5?m.accent:steel,add(c,[0,.146,0]),.378,.027,.024,a-.206,a+.201,4)
  }
  if(fine)patina(job,c,.149,.383,.114,.383,n,.436,1.44,.833,saltRime)
}


// Portable capillary stair. Water reaches each partition across the
// porous riser and collects in a test gutter in front of the low row.
function wick(job:Job) {
  const {g,m,fine}=job
  slab(g,blackened,[0,.036,0],1.126,.072,.757,.089)
  for(let j=0;j<3;j++) {
    const y=.104+.081*j,z=.19-.231*j
    g.loft(tint(earth,.917+.143*noise(j)),[[.041,.082,.459,.033],[y+.011,.113,.527,.042],
      [y+.042,.108,.517,.029]],[0,0,z],vertical)
    slab(g,soil,[0,y+.033,z],.946,.034,.171,.024)
    for(let i=0;i<5;i++) {
      const x=.181*(i-2)
      const p:V=[x,y+.047,z]
      const a=j*spiral+i
      g.band(fired,p,-.027,.036,.084,0,.008,10,vertical)
      g.band(loam,p,.024,.042,.071,0,0,9,vertical)
      if(j!==2||i%2===1)herb(job,add(p,[0,.036,0]),.068+.024*noise(a),a,11,1.469)
      if(fine) {
        scatter(job,add(p,[0,.042,0]),.058,a,11)
        for(const s of signs)g.pipe(oxide,[x+.072*s,y+.031,z],[x+.076*s,y+.051,z+.091],.007,5)
      }
    }
    for(const s of signs)g.box(m.inlay,[s*.484,y+.031,z],[.073,.061,.191],.011)
  }
  g.box(fired,[.011,.071,.31],[.921,.066,.114],.016)
  g.box(wet,[.011,.106,.315],[.839,.011,.081])
  for(let i=-4;i<5;i++)g.box(steel,[.098*i,.112,.314],[.051,.017,.113],.004)
  spigot(job,[.277,.072,.364],.041,false)
  // A shaded area for the unsprouted row, tied into the lifting frame.
  const shade=(u:number,v:number):V=>[u,.537+.092*u*u-.11*(v+.169)+.027*u,v]
  for(const s of signs) {
    const x=s*.491
    g.beam(oxide,[x,.073,-.263],shade(x,-.293),.037,.041)
    g.pipe(band,[x,.071,.212],shade(x,-.061),.017,8)
    g.pipe(steel,shade(x,-.348),shade(x,.016),.023,7)
    g.pipe(copper,[x,.163,-.096],[x+.087*s,.146,-.096],.032,8)
    formedTube(g,bronze,[[x,.084,.24],[s*.569,.14,.217],[s*.564,.169,-.08],[x,.146,-.111]],.017,.041,7)
  }
  for(let i=0;i<7;i++) {
    const z=-.314+i*.043
    cloth(job,(x,v)=>shade(x,z+v),-.522,.517,.021,i===1?m.inlay:i%3===0?suede:string,.011,fine?15:7)
  }
  tag(job,[-.205,.076,.368],'C3',.129)
  if(fine) {
    stepWear(job,[-.071,.072,.357],.263,.016,.32)
    for(let i=0;i<5;i++)stains(job,[.169*i-.321,.139,.303],.082,.031,i+1.7,saltRime)
  }
}
const copper=metal.satin(0x886346)
const bronze=metal.satin(0x796452)

export function flat(job:Job) {
  if(job.ice)carousel(job)
  else if(job.dry)wick(job)
  else carrier(job)
}
