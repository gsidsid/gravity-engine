import { oldCoat, oxideScale, patina, peatStain, saltRime, stains, verdigris } from './mineral.ts'
import { formedTube, metal } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { type Job, forward, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, tint, zinc } from './joinery.ts'
import { fern, herb, reed, scatter, shard, soil, spiral, stalk, wetStone } from './botany.ts'
import { dial, handwheel, spigot, tag } from './millwork.ts'
import { noise, rust, seep, stepWear } from './wear.ts'

const concrete=metal.grit(0x595551)
const peat=metal.grit(0x372f26)
const moss=metal.grit(0x414832)
const slag=metal.grit(0x4a4542)
const lead=metal.satin(0x414749)
const face=metal.satin(0x595f5e)
const alloy=metal.satin(0x616c6e)
const bronze=metal.satin(0x73543d)
const heat=metal.satin(0x69513a)
const iron=metal.enamel(0x374841)
const timber=metal.grit(0x624733)
const plank=metal.grit(0x775844)
const tar=metal.grit(0x3b332a)
const frost=metal.enamel(0x546970)
const brine=metal.glass(0x303f3c)
const ceramic=metal.grit(0x77583c)
const crock=metal.grit(0x643f2c)
const sisal=metal.cord(0x73593b)
const gasket=metal.elastic(0x2a2c2c)
const dark=metal.carbon(0x303334)

// A millrace settler retained between two railway sleepers. A coarse
// debris comb swings out of the upstream chamber on a geared pivot before
// the root mats are pulled. There is a separate access drain below it.
function mill(job:Job) {
  const {g,fine}=job
  const n=fine?24:12
  for(const s of signs) {
    const x=s*.476
    slab(g,concrete,[x,.053,-.016],.541,.106,.912,.075)
    g.box(lead,[x,.109,.067],[.407,.059,.698],.013)
    for(const d of signs) {
      const z=.321*d
      g.box(iron,[x,.16,z],[.137,.106,.171],.019)
      if(fine)fastener(g,[x,.213,z],.022,true)
    }
  }
  // Lead plug at the physical water return, beside the old foundations.
  g.pipe(lead,[.26,.033,0],[.26,.147,0],.071,9)
  for(const d of signs) {
    const z=.247*d
    g.box(tar,[-.008,.152,z],[1.674,.104,.152],.013)
    for(const x of [-.708,-.083,.683])g.box(lead,[x,.168,z],[.077,.131,.181],.012)
  }
  slab(g,blackened,[.307,.232,.019],1.043,.134,.774,.066)
  slab(g,soil,[.317,.308,.029],.926,.113,.628,.067)
  slab(g,brine,[.292,.369,.022],.884,.038,.596,.061)
  for(const s of signs) {
    const z=.349*s+.023
    for(const j of [0,1])g.box(j===1?timber:plank,[.314,.281+j*.097,z],[1.039,.089,.076],.009)
    g.box(lead,[.314,.419,z],[1.083,.048,.094],.008)
    g.box(iron,[.314+.486*s,.318,.02],[.073,.237,.716],.011)
    for(const x of [-.081,.478,.733]) {
      g.box(iron,[x,.321,z],[.056,.273,.106],.009)
      if(fine&&s>0) {
        fastener(g,[x,.278,z+.053],.013)
        fastener(g,[x,.391,z+.053],.017)
      }
    }
  }
  const pivot:V=[-.472,.487,.011]
  slab(g,iron,[-.464,.301,.012],.639,.259,.658,.096)
  g.pipe(lead,[-.473,.281,-.201],[-.479,.691,-.244],.097,11)
  g.pipe(oxide,[-.472,.487,-.293],[-.472,.487,.344],.051,9)
  for(const s of signs) {
    g.band(face,pivot,.211*s-.031,.211*s+.031,.297,.252,.009,n,forward)
    g.band(iron,pivot,.207*s-.026,.207*s+.026,.104,0,.011,12,forward)
    g.beam(blackened,[-.711,.218,.267*s],[-.474,.495,.239*s],.069,.073,.011)
    for(let j=0;j<6;j++) {
      const a=j*tau/6+.087
      const p=(r:number):V=>add(pivot,[r*Math.sin(a),r*Math.cos(a),s*.211])
      g.pipe(j%3===2?oxide:lead,p(.074),p(.271),.019,7)
    }
  }
  const num=fine?17:11
  for(let i=0;i<num;i++) {
    const a=tau*i/num
    const p=(r:number,z:number)=>add(pivot,[r*Math.sin(a),r*Math.cos(a),z])
    const stock=tint(i===9?zinc:i%3===0?timber:iron,.953+.114*noise(a))
    g.pipe(stock,p(.264,-.226),p(.264,.237),fine?.018:.027,7)
    if(!fine)continue
    g.pipe(plate,p(.275,-.202),p(.297,-.208),.013,6)
    g.pipe(zinc,p(.275,.213),p(.296,.214),.012,6)
    if(i%4===0)g.pipe(moss,p(.271,.113),p(.268,.196),.023,6)
  }
  g.band(bronze,pivot,.232,.331,.074,0,.009,11,forward)
  handwheel(job,[-.472,.487,.363],.171,5)
  // A timber crosshead and two keyed brackets allow the comb to be
  // raised without clearing the bed. Chain stubs remain in the eyes.
  for(const s of signs) {
    const x=-.462+.321*s
    g.beam(lead,[x,.279,-.183],[x+.036*s,.871,-.106],.063,.059,.009)
    g.beam(iron,[x,.267,.232],[x+.011*s,.696,-.118],.042,.047)
    g.box(face,[x+.033*s,.837,-.089],[.091,.161,.172],.014)
    if(fine)fastener(g,[x+.033*s,.84,-.003],.019)
  }
  g.box(timber,[-.464,.856,-.117],[.789,.091,.081],.011)
  g.pipe(lead,[-.84,.938,-.103],[-.097,.938,-.103],.031,9)
  for(let i=0;i<3;i++) {
    const x=-.607+i*.137
    g.pipe(bronze,[x-.034,.938,-.103],[x+.041,.938,-.103],.048,10)
    cord(g,cable,[x,.939,-.121],[x-.049,.855,-.176],[x+.062,.789,-.181],[x,.714,-.182],.009)
  }
  // Split roots occupy the slower eddies. There is no planting in the
  // throat of the lifting comb or around its inspection plate.
  for(let j=0;j<8;j++) {
    const u=.077+.168*(j%4)
    const p:V=[u,.364,j<4?.146:-.119]
    const h=.266+.32*noise(j+.371)
    if(j===3||j===6) {
      for(let k=0;k<3;k++)fern(job,p,.15,h*.746,k*spiral+j)
    } else {
      reed(job,p,h,spiral*j,14,.363)
      stalk(job,p,.436+h*.21,j*.673,.039,false)
    }
    if(fine) {
      scatter(job,[u,.388,p[2]],.094,j*.342,17)
      shard(job,p,.092,j+.37,j%3===1?moss:wetStone,.77)
    }
  }
  // The overflow has lifted bark from the lower lip. The adjacent
  // strake was changed more recently than the one under the plug.
  stains(job,[.312,.418,.42],.33,.027,.313,oldCoat)
  stains(job,[.349,.321,.411],.235,.077,.833,peatStain)
  stains(job,[.618,.412,.411],.127,.073,.419,verdigris)
  stains(job,[-.521,.421,.341],.208,.189,.544,oxideScale)
  if(fine) {
    const clean=[-.676,-.214]
    for(const x of clean) {
      g.box(lead,[x,.312,.343],[.053,.123,.021],.009)
      fastener(g,[x,.324,.3535],.014)
    }
    for(let k=0;k<6;k++) {
      const z=-.13+k*.049
      g.pipe(lead,[-.646,.469,z],[-.713,.417,z+.061],.013,6)
      g.pipe(iron,[-.722,.426,z],[-.266,.427,z],.018,8)
    }
  }
  spigot(job,[.313,.311,.383],.091,false)
  tag(job,[.071,.325,.412],'B12',.188)
  if(fine) {
    seep(job,[.623,.413,.419],.211,.031,1.176,rust)
    stepWear(job,[.327,.443,-.36],.174,.059,.974)
  }
}
const plate=metal.satin(0x777971)

// Heated cross-flow cassette with a three-quarter clamshell. The far
// face houses a de-froster and an exchange line outside the wet cassette.
// The two planted wells drop out through different front inspection doors.
function caisson(job:Job) {
  const {g,m,fine}=job
  const base:V=[0,0,-.061]
  g.loft(lead,[[0,.33,.609,.189],[.067,.393,.726,.173],[.154,.417,.771,.196],
    [.197,.423,.737,.157]],base,vertical)
  g.loft(frost,[[.153,.415,.749,.183],[.247,.459,.853,.213],[.388,.446,.837,.186],
    [.486,.403,.723,.121]], [0,0,-.012],vertical)
  slab(g,blackened,[0,.492,-.032],1.459,.059,.769,.131)
  slab(g,alloy,[0,.526,-.027],1.374,.047,.72,.119)
  slab(g,peat,[0,.531,-.041],1.295,.077,.594,.083)
  for(const d of signs) {
    const x=.341*d
    g.box(d===1?lead:gasket,[x,.328,.418],[.574,.248,.083],.027)
    if(d<0) {
      g.box(plate,[x,.311,.461],[.499,.154,.031],.013)
      for(let k=0;k<9;k++) {
        const u=x+.049*(k-4)
        g.box(blackened,[u,.316,.477],[.031,.104,.013],.004)
        if(fine)g.box(k===4?m.glow:alloy,[u,.346,.484],[.019,.027,.007])
      }
    } else {
      g.box(blue,[x,.317,.466],[.499,.166,.021],.023)
      tag(job,[x-.074,.331,.474],'C10',.193)
      for(let j=0;j<2;j++)g.pipe(heat,[x+.103+j*.059,.265,.474],[x+.103+j*.059,.377,.474],.016,8)
    }
    for(const s of signs) {
      g.pipe(gasket,[.654*d,.201,.242*s-.029],[.733*d,.447,.243*s-.029],.059,9)
      g.pipe(oxide,[.696*d,.315,.241*s-.029],[.724*d,.393,.241*s-.029],.069,8)
    }
    // Forward-raking snow ribs shelter the roots without blocking the
    // collection side. The thermal edges are tapped into a common return.
    const u=d*.657
    formedTube(g,alloy,[[u,.322,.264],[u,.681,.194],[u,.809,.058],[u,1.027,-.196],
      [u,.988,-.375],[u,.412,-.341]],.039,.067,9)
    g.box(lead,[u,.687,.173],[.107,.136,.121],.013)
    g.pipe(heat,[u,.693,.12],[u,.952,-.208],.027,8)
    g.box(blue,[u,.784,-.304],[.103,.432,.211],.031)
    for(let i=0;i<4;i++) {
      const x=d*(.056+.146*i)
      g.box(tint(i===1?lead:frost,.863+.12*noise(i+.418)),[x,.967,-.29],[.137,.17,.284],.027)
      if(fine) {
        fastener(g,[x,1.051,-.202],.014,true)
        for(let j=0;j<4;j++)g.box(blackened,[x,.987-j*.021,-.145],[.093,.009,.016])
      }
    }
    g.pipe(dark,[d*.061,.871,-.348],[d*.608,.871,-.348],.072,11)
    for(let j=0;j<4;j++) {
      const x=d*(.109+.137*j)
      const p:V=[x,.558,-.12+.201*(j%2)]
      reed(job,p,.197+.129*noise(j+.862*d),spiral*j+1.078*d,17,.474)
      herb(job,add(p,[.037*d,.009,.081]),.106,j*.519+d,11,1.817)
      if(fine)scatter(job,[x,.5695,p[2]],.08,j+d,18)
    }
    if(fine) {
      for(const h of [.243,.407])for(const s of signs)fastener(g,[x+s*.254,h,.4595],.013)
      seep(job,[x+.147,.433,.4595],.121,.061,d*.433)
    }
  }
  for(const s of signs) {
    // Split heat-trace conduits feed individual frost pockets. One is
    // still wrapped in the old foil sleeve.
    const x=.702*s
    g.pipe(heat,[x,.453,-.049],[x,.793,-.272],.023,8)
    for(let j=0;j<5;j++) {
      const y=.583+.039*j
      const z=-.049-.656*(y-.453)
      g.pipe(j===2?zinc:lead,[x,y,z],[x,y+.022,z-.017],.036,7)
    }
    g.box(iron,[.682*s,.351,.285],[.119,.146,.155],.013)
    fastener(g,[.682*s,.367,.3625],.022)
    stains(job,[s*.667,.381,.3625],.061,.067,.446+s,oldCoat)
    if(fine) {
      const x=.713*s
      g.box(lead,[x,.53,-.238],[.083,.116,.289],.017)
      for(let j=0;j<3;j++)fastener(g,[x,.588,-.154-.066*j],.015,true)
    }
  }
  stains(job,[.238,.376,.4765],.29,.102,.748,saltRime)
  stains(job,[-.325,.446,.4595],.37,.05,2.647,oxideScale)
  stains(job,[.322,1.001,-.0665],.373,.081,.421,peatStain)
  g.box(blue,[0,.938,-.218],[1.334,.149,.303],.023)
  g.box(dark,[0,.882,-.171],[1.161,.071,.161],.011)
  g.box(m.glow,[0,.851,-.103],[1.09,.029,.067])
  g.box(lead,[0,.689,-.341],[1.394,.317,.181],.039)
  if(fine)for(let j=0;j<18;j++) {
    const x=(j-8.5)*.069
    g.box(j===2?heat:plate,[x,.692,-.428],[.031,.258,.047],.009)
  }
}
const blue=metal.enamel(0x4b606a)

// Recovered kiln flasks and a suspended grit cyclone. The dropped
// conical end is intentionally visible beneath the lifting ring. Water
// runs from the vortex through the high line to two shaded reed pockets.
function kiln(job:Job) {
  const {g,fine}=job
  const n=fine?19:10
  const bowl=(x:number,z:number,r:number,h:number,seed:number)=>{
    const at:V=[x,0,z]
    g.band(lead,at,0,.073,r*.744,0,.013,9,vertical)
    g.turn(tint(ceramic,.867+noise(seed)*.237),at,[[.051,0],[.051,r*.631],[.246*h,r*.777],
      [h*.671,r*1.023],[h*.859,r*.947],[h*.882,r*.984],[h,r*.934],[h,r*.767],
      [h*.747,r*.733],[h*.634,0]],n,vertical)
    g.band(sisal,at,h*.581,h*.719,r*1.047,r*.937,.007,n,vertical)
    g.band(peat,at,h*.591,h*.888,r*.829,0,0,n,vertical)
    for(let j=0;j<6;j++) {
      const t=spiral*j+seed
      const p=add(at,radial(t,r*(.211+.367*noise(t)),h*.871))
      const h1=.254+.259*noise(t-.416)
      if(j%3===1)herb(job,p,r*.491,t,18,1.261)
      else {
        reed(job,p,h1,t,15,.309)
        if(j%2)stalk(job,p,.36+.107*noise(t+.017),t,.036,false)
      }
    }
    patina(job,at,h,r*.934,.882*h,r*.984,n,.137,3.849,seed,oldCoat)
    patina(job,at,h*.578,r*(.777+(.578-.246)/(.671-.246)*.246),.246*h,r*.777,n,
      .267,3.056,seed+1.378,peatStain)
    if(!fine)return
    scatter(job,[x,h*.888,z],r*.641,seed,76)
    for(let i=0;i<3;i++)g.band(i===1?bronze:tar,at,h*(.608+i*.043),h*(.631+i*.043),
      r*1.061,r*1.029,0,n,vertical)
    g.pipe(tar,[x,h*.639,z+.804*r],[x,h*.651,z+r*1.113],r*.149,7)
    g.pipe(heat,[x,h*.657,z+r*1.091],[x,h*.651,z+r*1.158],r*.095,7)
  }
  bowl(.333,-.102,.342,.535,1.721)
  bowl(-.034,.231,.181,.307,.312)
  bowl(.599,.214,.176,.247,2.457)
  const axis:V=[-.474,0,-.041]
  slab(g,slag,[-.498,.044,-.094],.641,.088,.666,.126)
  g.pipe(lead,[-.474,.029,0],[-.474,.364,-.042],.076,10)
  g.turn(crock,axis,[[.148,.061],[.29,.126],[.642,.231],[.681,.224],
    [.725,.266],[.862,.263],[.898,.232],[.941,.161],[.959,0]],n,vertical)
  patina(job,axis,.642,.231,.29,.126,n,-.19,3.917,3.669,oxideScale)
  patina(job,axis,.862,.263,.725,.266,n,.131,3.13,.881,verdigris)
  g.band(lead,axis,.699,.775,.283,.216,.011,n,vertical)
  g.band(heat,axis,.862,.924,.291,.18,.014,n,vertical)
  g.band(bronze,axis,.924,.987,.157,0,.011,12,vertical)
  g.band(blackened,axis,.974,1.041,.106,.06,.009,n,vertical)
  for(let i=0;i<3;i++) {
    const a=i*tau/3+.447
    const foot=add(axis,radial(a,.307,.055)),top=add(axis,radial(a,.243,.774))
    g.pipe(oxide,foot,top,.037,9)
    slab(g,lead,[foot[0],.044,foot[2]],.151,.086,.151,.023)
    if(fine)fastener(g,[foot[0]-.049,.087,foot[2]-.043],.017,true)
  }
  formedTube(g,bronze,[[-.413,.819,-.211],[-.363,.819,-.402],[-.083,.818,-.416],
    [.206,.729,-.327],[.242,.431,-.301]],.038,.051,9)
  formedTube(g,lead,[[-.472,.279,-.04],[-.327,.199,.057],[.243,.178,.038],[.27,.201,-.071]],.037,.056,8)
  g.pipe(oxide,[-.319,.166,.073],[-.034,.147,.252],.028,8)
  g.pipe(heat,[.227,.129,-.079],[.641,.113,.243],.039,9)
  g.pipe(brass,[-.504,.419,.037],[-.53,.397,.233],.081,11)
  spigot(job,[-.527,.399,.235],.112,true)
  dial(job,[-.532,.561,.217],.064)
  g.band(plate,axis,.519,.573,.223,.175,.012,n,vertical)
  g.pipe(heat,[-.503,.47,-.083],[-.622,.663,.141],.031,8)
  g.pipe(lead,[-.628,.626,.133],[-.692,.766,.166],.022,8)
  if(fine) {
    for(let i=0;i<10;i++)fastener(g,add(axis,radial(tau*i/10,.251,.925)),.018,true)
    g.box(lead,[-.506,.746,.237],[.193,.107,.031],.012)
    tag(job,[-.506,.737,.257],'C2',.137)
    cord(g,cable,[-.52,.469,.21],[-.642,.727,.298],[-.444,.643,.422],[-.316,.721,.119],.011)
  }
}
const brass=metal.satin(0x6e5741)

export function filter(job:Job) {
  if(job.dry)kiln(job)
  else if(job.ice)caisson(job)
  else mill(job)
}
