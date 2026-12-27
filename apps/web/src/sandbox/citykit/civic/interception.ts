import { formedTube, metal } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { type Job, arc, place, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, tint, zinc } from './joinery.ts'
import { fern, herb, reed, scatter, shard, spiral, stalk, wetStone } from './botany.ts'
import { oldCoat, oxideScale, patina, saltRime, stains, verdigris } from './mineral.ts'
import { handwheel, spigot, tag } from './millwork.ts'
import { noise, stepWear } from './wear.ts'
import { strainer } from './watershed.ts'

const frame=metal.carbon(0x343a3b)
const damp=metal.grit(0x3a372b)
const basket=metal.enamel(0x435147)
const willow=metal.grit(0x574734)
const moss=metal.grit(0x364332)
const husk=metal.grit(0x745642)
const rust=metal.satin(0x75563e)
const bronze=metal.satin(0x6a553e)
const sleeve=metal.enamel(0x58696b)
const shell=metal.enamel(0x46545c)
const steel=metal.satin(0x687471)
const iron=metal.satin(0x484e4e)
const lead=metal.satin(0x595b55)
const mortar=metal.grit(0x45382b)
const silt=metal.grit(0x644837)
const worn=metal.grit(0x7c6250)
const soot=metal.grit(0x423f36)
const drainage=metal.glass(0x38403e)
const o:V=[0,0,0]

// Recovered lift-out basket. Three detachable shoes key the twisted
// radial ribs to an exposed bolt ring. The bail stays upright at the
// back when folded, keeping hands clear of the collection throat.
function leafCage(job:Job) {
  const {g,fine}=job
  const n=fine?30:15
  g.band(frame,o,0,.052,.375,0,.011,n,vertical)
  g.band(steel,o,.025,.103,.322,.153,.013,n,vertical)
  g.pipe(basket,[0,.036,0],[0,.245,0],.174,14,.25)
  g.band(blackened,o,.181,.248,.47,0,.009,n,vertical)
  g.band(iron,o,.186,.257,.523,.466,.013,n,vertical)
  g.band(damp,o,.239,.281,.496,.229,.007,n,vertical)
  g.band(lead,o,.233,.272,.274,.226,.006,n,vertical)
  g.band(willow,o,.264,.301,.497,.405,.009,n,vertical)
  g.band(iron,o,.319,.364,.598,.556,.009,n,vertical)
  g.band(steel,o,.378,.403,.644,.576,.008,n,vertical)
  for(let i=0;i<3;i++) {
    const a=tau*i/3+.691
    const b=place(job,o,a)
    const v=b.g
    slab(v,soot,[0,.033,.407],.28,.046,.389,.033)
    v.box(frame,[0,.012,.498],[.176,.024,.119],.006)
    v.box(frame,[0,.131,.484],[.127,.214,.113],.019)
    v.beam(basket,[0,.065,.404],[0,.379,.609],.097,.084,.011)
    v.box(iron,[0,.343,.584],[.179,.137,.14],.021)
    if(fine) {
      for(const s of signs)fastener(v,[s*.087,.056,.535],.019,true)
      fastener(v,[0,.359,.654],.023)
      stains(b,[0,.358,.654],.112,.076,.879+i,oxideScale)
    }
  }
  const bars=fine?27:16
  for(let i=0;i<bars;i++) {
    const a=tau*i/bars
    const p=radial(a,.286,.068)
    const q=radial(a+.176,.483,.226)
    const t=radial(a+.217,.608,.386)
    g.pipe(i%4===1?rust:basket,p,q,.017,7,.024)
    g.pipe(i%9===4?zinc:iron,q,t,.021,7,.015)
    if(fine) {
      g.pipe(i%5===4?husk:willow,radial(a+.287,.419,.189),radial(a+.361,.586,.37),.012,6)
      fastener(g,radial(a+.217,.604,.403),.011,true)
      if(i%3===0)shard(job,radial(a+.097,.381,.271),.068,i*.187,i%2?wetStone:husk,.68)
    }
  }
  for(const s of signs) {
    const x=.548*s
    g.pipe(iron,[x,.331,-.129],[x,.484,-.139],.052,10)
    g.pipe(bronze,[x-.073,.458,-.136],[x+.071,.458,-.136],.044,9)
    g.beam(plate,[x,.469,-.137],[s*.319,.745,-.433],.039,.043,.009)
    g.pipe(blackened,[s*.316,.738,-.419],[s*.199,.738,-.419],.041,9)
  }
  formedTube(g,steel,[[-.546,.459,-.124],[-.392,.739,-.413],[.39,.739,-.413],[.549,.457,-.129]],.021,.076,10)
  g.pipe(willow,[-.224,.739,-.413],[.221,.739,-.413],.039,10)
  for(let j=0;j<10;j++) {
    const a=j*tau/10+.217
    const p=radial(a,.337,.266)
    const h=.132+noise(a-.53)*.196
    if(j%3===1)reed(job,p,h,a,10,.317)
    else for(let k=0;k<3;k++)fern(job,p,.112+.063*noise(a+k),h,a+.621*k)
    if(fine) {
      scatter(job,radial(a,.339,.281),.067,a+.341,11)
      if(j%2===0)shard(job,p,.074,1.69*a,moss,.774)
    }
  }
  patina(job,o,.363,.598,.32,.598,n,.318,3.677,7.118,verdigris)
}
const plate=metal.satin(0x656d6c)

// Meltwater must stay in motion. Two heated runners either side of the
// throat divert material under a removable wedge comb. Its rear leaf
// is pinned open to expose the service side of the return manifold.
function defrost(job:Job) {
  const {g,m,fine}=job
  slab(g,frame,[0,.032,-.073],1.27,.064,.987,.241)
  g.loft(shell,[[.035,.421,.567,.167],[.124,.51,.638,.19],[.202,.498,.587,.153]],
    [0,0,-.076],vertical)
  slab(g,blackened,[0,.201,-.054],1.106,.081,.813,.116)
  slab(g,drainage,[0,.231,-.022],1.023,.051,.707,.111)
  for(const s of signs) {
    const x=.481*s
    g.loft(sleeve,[[.146,.397,.129,.064],[.249,.47,.147,.069,.026],
      [.347,.419,.134,.046,.059],[.423,.289,.094,.03,-.051]],[x,0,-.068],vertical)
    g.box(iron,[x,.257,.404],[.211,.157,.063],.017)
    spigot(job,[x,.271,.431],.073)
    g.pipe(oxide,[x,.387,-.338],[x,.334,.369],.044,9)
    for(let k=0;k<8;k++) {
      const z=-.273+.077*k
      g.box(k===5?lead:shell,[x,.422,z],[.149,.058,.047],.009)
      if(fine)fastener(g,[x+.038*s,.451,z],.011,true)
    }
    g.box(plate,[s*.402,.373,-.424],[.119,.34,.157],.027)
    g.pipe(steel,[s*.411,.255,-.412],[s*.411,.699,-.596],.03,9)
    g.pipe(blackened,[s*.368,.596,-.567],[s*.462,.596,-.567],.049,9)
    g.beam(steel,[s*.372,.281,-.08],[s*.421,.555,-.552],.041,.043)
    g.box(blue,[s*.571,.171,.274],[.134,.221,.106],.016)
    if(fine) {
      for(const d of signs)fastener(g,[x+.079*d,.209,.4355],.012)
      stains(job,[x,.299,.4355],.149,.103,s*.417,saltRime)
    }
  }
  const pivot:V=[0,.363,-.422]
  g.pipe(lead,add(pivot,[-.497,0,0]),add(pivot,[.496,0,0]),.079,12)
  g.pipe(frame,[-.374,.741,-.595],[.371,.741,-.595],.037,11)
  const count=fine?14:9
  for(let j=0;j<count;j++) {
    const x=.706*((j+.5)/count-.5)
    const width=.531/count
    g.beam(j===1?alloy:tint(sleeve,.921+.145*noise(j+.526)),[x,.374,-.414],
      [x,.738,-.607],.053,width,.008)
    if(fine)g.pipe(zinc,[x,.423,-.406],[x,.68,-.532],.009,7)
  }
  for(const s of signs)g.pipe(zinc,[s*.311,.721,-.538],[s*.429,.722,-.598],.044,8)
  g.box(iron,[0,.738,-.563],[.466,.079,.093],.011)
  g.box(m.glow,[0,.736,-.515],[.381,.021,.019])
  g.box(steel,[0,.329,-.327],[.581,.103,.129],.021)
  tag(job,[0,.333,-.255],'R1',.178)
  // Sparse wind-sheltered fissures. The comb folds over the rear
  // runner, leaving the front pebbles and upper inspection glass clear.
  slab(g,lead,[0,.136,.451],.839,.196,.372,.084)
  slab(g,blackened,[0,.211,.463],.731,.099,.287,.063)
  slab(g,damp,[0,.255,.476],.644,.061,.19,.051)
  for(let i=0;i<5;i++) {
    const x=.128*(i-2)
    reed(job,[x,.276,.45],.185+.147*noise(x+.279),i*.939,12,.27)
    if(fine)scatter(job,[x,.2855,.471],.068,.917*i,17)
  }
  for(let i=0;i<9;i++)g.box(i===3?zinc:alloy,[.069*(i-4),.221,.622],[.036,.093,.067],.009)
  g.box(frame,[.021,.118,.624],[.387,.087,.051],.013)
  for(let i=0;i<6;i++)g.box(lead,[(i-2.5)*.053,.116,.651],[.023,.047,.019])
  tag(job,[.558,.189,.317],'B3',.102)
  if(fine) {
    stains(job,[-.233,.17,.637],.161,.102,.162,saltRime)
    stains(job,[.226,.166,.637],.176,.091,.983,oxideScale)
    stepWear(job,[-.231,.234,.605],.099,.037,.759)
    cord(g,cable,[-.44,.327,-.382],[-.348,.177,-.676],[.37,.169,-.672],[.461,.376,-.379],.014,21)
  }
}
const blue=metal.enamel(0x40545d)
const alloy=metal.satin(0x757970)

// Sediment must settle before the water goes back underground. Three
// cast baffles leave deep slots between replaceable clay pockets. A
// side gate can be cracked open without dismantling the centre throat.
function scour(job:Job) {
  const {g,fine}=job
  g.band(mortar,o,0,.141,.416,0,.019,10,vertical)
  g.turn(silt,o,[[.117,0],[.117,.313],[.177,.378],[.219,.387],[.241,.293],[.246,0]],10,vertical)
  g.band(lead,o,.193,.264,.279,.223,.011,12,vertical)
  for(let j=0;j<3;j++) {
    const a=tau*j/3+Math.PI
    const section=place(job,o,a)
    const b=section.g,h=j===0?.527:j===1?.229:.344
    const mount:V=[0,0,.467]
    slab(b,mortar,[0,.058,.451],.537,.08,.438,.113)
    slab(b,frame,[0,.018,.518],.258,.036,.166,.046)
    b.turn(j===1?worn:silt,mount,[[.078,0],[.078,.152],[.52*h,.173],[.724*h,.221],[.933*h,.227],
      [h,.182],[h,.171],[.786*h,.143],[.732*h,0]],9,vertical)
    b.band(iron,mount,.587*h,.684*h,.217,.166,.009,9,vertical)
    b.band(damp,mount,.651*h,.89*h,.165,0,0,9,vertical)
    arc(g,j===1?rust:worn,[0,h*.416,0],.378,.097,.147,a-.611,a+.639,5)
    for(const s of signs) {
      b.beam(silt,[s*.119,.061,.26],[s*.141,.607*h,.397],.079,.107,.013)
      b.pipe(bronze,[.197*s,.069,.448],[.139*s,h-.028,.527],.022,8)
      if(fine)b.pipe(iron,[s*.172,.069,.34],[s*.113,.651*h,.399],.013,7)
    }
    // One capillary line per bay, with a swaged union at either end.
    // The main pipe runs up the outer face, leaving the lifting sockets
    // clear on the opposite side of the pot.
    const s=j===0?-1:1
    formedTube(b,bronze,[[s*.126,.078,.207],[s*.206,.184,.398],
      [s*.198,h+.042,.441],[s*.106,h+.069,.439],[s*.047,h-.05,.441]],.014,.041,7)
    b.pipe(iron,[s*.195,h+.061,.442],[s*.158,h+.071,.441],.024,9)
    b.pipe(plate,[s*.203,.133,.371],[s*.197,.198,.407],.029,7)
    b.band(bronze,mount,h*.794,h*.854,.231,.208,.004,9,vertical)
    b.pipe(blackened,[0,h*.636,.581],[0,h*.624,.687],.034,9)
    b.pipe(zinc,[0,h*.622,.684],[0,h*.622,.707],.021,7)
    if(fine) {
      for(let u=0;u<4;u++) {
        const q=add(mount,radial(-.839+.526*u,.21,h*.808))
        b.pipe(iron,add(q,[0,-.036,-.006]),add(q,[0,.028,.007]),.013,6)
      }
      patina(section,mount,h*.925,.227,h*.724,.221,9,.219,3.971,j*.332,saltRime)
    }
    for(let k=0;k<(j===0?4:6);k++) {
      const p=add(mount,radial(k*spiral,.069,.867*h))
      if(j===0||k%2===1)herb(section,p,.103+.031*noise(k+.213),j+1.592*k,14,1.396)
      else reed(section,p,.127+.133*noise(k+.273*j),k*1.27,11,.326)
    }
    if(j===2)stalk(section,[0,.281,.472],.337,.812,.043,false)
    if(fine) {
      scatter(section,[0,.89*h,.467],.133,j,21)
      patina(section,mount,h,.182,h*.933,.227,9,-.52,3.09,j*1.311,oldCoat)
    }
  }
  // Side channel, slide stem, gland and threaded hand nut.
  arc(g,lead,[0,.097,0],.454,.123,.13,-1.309,-.171,6)
  arc(g,iron,[0,.109,0],.427,.116,.119,.231,1.484,7)
  g.beam(silt,[.036,.093,.229],[.173,.241,.409],.107,.172)
  slab(g,worn,[.073,.113,.46],.366,.17,.461,.076)
  slab(g,soot,[.073,.026,.583],.291,.052,.139,.033)
  slab(g,frame,[.073,.207,.476],.272,.066,.383,.042)
  g.box(iron,[.081,.286,.492],[.166,.233,.184],.029)
  tag(job,[.068,.124,.692],'A2',.129)
  g.box(lead,[.069,.297,.594],[.096,.062,.027],.009)
  g.pipe(bronze,[.083,.174,.482],[.083,.619,.467],.029,9)
  g.band(iron,[.083,0,.468],.396,.449,.063,0,.009,8,vertical)
  g.pipe(lead,[.082,.529,.424],[.082,.531,.579],.054,9)
  handwheel(job,[.081,.53,.571],.124,4)
  if(fine) {
    for(let j=0;j<5;j++)g.band(lead,[.083,0,.463],.452+j*.028,.463+j*.028,.039,.021,.003,8,vertical)
    for(const s of signs)fastener(g,[.073+.108*s,.24,.612],.017,true)
    stains(job,[.084,.158,.6905],.176,.122,.538,oxideScale)
  }
}

export function catchment(job:Job) {
  if(job.ice)defrost(job)
  else if(job.dry)scour(job)
  else leafCage(job)
  // All three strainers share the same free inlet at y = 294 mm.
  strainer(job,[0,.257,0],.241)
}
