import { formedTube, metal } from '../../port/metalwork'
import { type V, add, tau, unit } from '../../vessel/geometry'
import { type Job, arc, place, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, fold, oxide, rubber, tint, umber, zinc } from './joinery.ts'
import { crown, herb, loam, scatter, soil } from './botany.ts'
import { noise, rust, seep, stepWear } from './wear.ts'
import { dial, spigot, tag } from './millwork.ts'
import { patina, saltRime, stains } from './mineral.ts'

const origin:V=[0,0,0]
const cedar=metal.grit(0x594634)
const endgrain=metal.grit(0x906845)
const osier=metal.grit(0x70583f)
const coir=metal.cord(0x856a50)
const jute=metal.grit(0x69573f)
const lashing=metal.cord(0x463b31)
const chain=metal.satin(0x5d5851)
const pole=metal.grit(0x665444)
const jade=metal.enamel(0x4a6155)
const brass=metal.satin(0x997452)

// The wrap gathers in pleats between the crossings of the rope net.
// Its rolled top edge turns back into the dirt around the exposed flare.
function sack(job:Job) {
  const {g,fine}=job
  const count=fine?48:24
  const profile=[[.187,.301],[.249,.409],[.369,.482],[.482,.463],
    [.577,.399],[.617,.324],[.601,.273],[.539,.236]]
  const station=(i:number,k:number):V=>{
    const [y,r]=profile[k]
    const j=i%count,a=tau*j/count
    const pinch=.013*Math.cos(a*12+k*.344)
    const lift=(.013*Math.sin(7*a)+.009*Math.cos(3*a))*(k>4?1:.274)
    return radial(a,r+pinch+.008*noise(j+3.941*k),y+lift)
  }
  for(let j=0;j<count;j++) {
    const m=tint(jute,.886+.231*noise(j*.711))
    const a=(j+.5)*tau/count
    for(let k=1;k<profile.length;k++) {
      const d=radial(a,profile[k][0]-profile[k-1][0],profile[k-1][1]-profile[k][1])
      const p=station(j,k-1),q=station(j+1,k-1)
      const r=station(j,k),s=station(j+1,k)
      const c=tint(m,(k===1?.693:k===6?1.18:1)+.087*noise(k+j))
      g.face([p,q,r],c,d)
      g.face([q,s,r],c,d)
    }
  }
  g.turn(soil,origin,[[.178,0],[.179,.338],[.512,.349],[.597,.308],[.597,0]],fine?24:12,vertical)
  const n=fine?12:8
  for(let i=0;i<n;i++) {
    const t=i*tau/n,half=Math.PI/n
    const eye=radial(t,.502,.373)
    const paint=tint(i%3===0?coir:lashing,.877+.178*noise(t))
    for(const s of signs) {
      const end=t+s*half
      const bend=radial(t+s*half*.623,.478,.503)
      const lip=radial(end,.355,.631)
      const knee=radial(t+s*.103,.444,.256)
      g.pipe(paint,eye,bend,.013,5)
      g.pipe(paint,bend,lip,.013,5)
      g.pipe(paint,eye,knee,.014,5)
      g.pipe(paint,knee,radial(end,.334,.191),.014,5)
    }
    if(fine) {
      g.pipe(lashing,radial(t-.041,.503,.362),radial(t+.041,.501,.392),.022,7)
      g.pipe(coir,radial(t-.033,.515,.388),radial(t+.021,.503,.352),.011,7)
      g.pipe(paint,radial(t+half,.355,.628),radial(t+half,.257,.577),.014,6)
    }
  }
  g.band(lashing,origin,.578,.597,.404,.368,.006,count,vertical)
  if(fine) {
    for(let i=0;i<3;i++) {
      const t=i*2.09+.133
      herb(job,radial(t,.216,.585),.085,t,7,.84)
    }
    scatter(job,[0,.597,0],.276,.721,36)
  }
}

// A damp orchard skid is built up from salvaged staves. The long boards
// on one edge carry a spool of binding tape beside the trunk brace.
function orchardSkid(job:Job) {
  const {g,fine}=job
  for(const x of [-.498,0,.498]) {
    g.box(cedar,[x,.074,0],[.15,.148,1.208],.018)
    g.box(endgrain,[x,.079,.597],[.131,.117,.033],.011)
    if(fine) {
      g.box(oxide,[x,.081,.617],[.061,.089,.014])
      fastener(g,[x,.077,.624],.019)
    }
  }
  for(let i=0;i<7;i++) {
    const z=(i-3)*.175
    const w=i>=2&&i<=4?1.469:1.203+.091*noise(i)
    const x=.586-w*.5+.036*noise(i+.422)
    g.box(tint(i===4?umber:osier,.846+.274*noise(i+2.576)),[x,.166,z],[w,.058,.162],.008)
    if(fine) {
      for(const s of signs)g.pipe(chain,[s*.51,.187,z],[s*.51,.198,z],.011,6)
      if(i===6)stepWear(job,[.263,.195,z],.331,.117,.421)
    }
  }
  sack(job)
  const collar:V=[.008,0,-.007]
  g.band(rubber,collar,.831,.933,.119,.046,.011,16,vertical)
  g.band(coir,collar,.849,.884,.124,.112,.005,16,vertical)
  for(const s of signs) {
    const bottom:V=[s*.467,.17,-s*.398]
    const top:V=[s*.19,1.021,-s*.13]
    g.pipe(pole,bottom,top,.033,8,.024)
    g.pipe(endgrain,add(top,[0,-.016,0]),add(top,[0,.006,0]),.024,8)
    g.beam(jade,[s*.226,.873,-s*.184],[s*.052,.884,-s*.05],.043,.078)
    g.box(chain,bottom,[.109,.144,.099],.011)
    if(fine)for(let j=0;j<3;j++) {
      const p:V=[s*(.226-.005*j),.884+.015*j,-s*(.169-.004*j)]
      g.pipe(lashing,p,add(p,[-s*.006,.013,s*.003]),.038,8)
    }
  }
  const reel:V=[-.674,0,-.012]
  g.band(chain,reel,.181,.249,.166,.047,.009,12,vertical)
  g.band(coir,reel,.233,.413,.133,.056,.013,fine?18:9,vertical)
  g.band(cedar,reel,.402,.428,.158,.039,.008,13,vertical)
  g.band(brass,reel,.184,.464,.049,.026,.006,9,vertical)
  if(fine)for(let j=0;j<6;j++) {
    const y=.242+.026*j
    g.band(tint(lashing,.911+.119*noise(j)),reel,y,y+.013,.137,.123,.003,13,vertical)
  }
  cord(g,coir,[-.709,.378,.107],[-.753,.326,.346],[-.22,.094,.451],[-.11,.429,.447],.011,10)
  // The cinch comes off the reel, turns around a pinned cleat and
  // returns through the top seam. Leave a short frayed end at the knot.
  if(fine) {
    const p:V=[-.107,.428,.454]
    const q:V=[-.097,.615,.352]
    g.box(oxide,p,[.118,.067,.062],.009)
    g.pipe(chain,add(p,[-.082,.014,.033]),add(p,[.081,.014,.033]),.014,7)
    fastener(g,add(p,[0,-.009,.031]),.016)
    cord(g,coir,add(p,[.032,.023,.034]),[-.091,.571,.49],[-.087,.603,.406],q,.013)
    const a=add(q,[-.019,.017,.004])
    g.pipe(lashing,q,a,.019,6)
    for(let j=0;j<5;j++) {
      const b=add(q,[-.077+.017*j,.029-.006*j,-.061-.029*noise(j)])
      g.pipe(j%2?lashing:coir,a,b,.006,5,.002)
    }
  }
  g.box(jade,[.115,.264,.503],[.247,.153,.072],.019)
  tag(job,[.115,.274,.538],'C13',.213)
  if(fine)seep(job,[.117,.225,.539],.163,.027,.91,rust)
}


const dark=metal.carbon(0x2e383e)
const wash=metal.enamel(0x496675)
const caseMetal=metal.satin(0x737e80)
const insulator=metal.ceramic(0x859799)
const rime=metal.satin(0x8b9293)
const jacket=metal.enamel(0x3e5962)

// An arctic nursery moves its saplings with the rooting medium frozen.
// Both halves of the jacket slide apart on the rails after unloading.
// The control end faces the driver's left, the condenser faces right.
function coldFrame(job:Job) {
  const {g,m,fine}=job
  const n=fine?28:14
  slab(g,dark,[0,.084,0],.192,.168,1.302,.034)
  for(const s of signs) {
    const x=.654*s
    // The turned-up shoe is a continuous shell over a welded runner.
    const web=[[.181,-.918],[.109,-.847],[.056,-.736],[.043,-.619],[.043,-.466],
      [.043,.459],[.043,.613],[.054,.736],[.107,.842],[.181,.917]]
    const rows=web.map(([y,z],i)=>{
      const a=web[Math.max(0,i-1)],b=web[Math.min(web.length-1,i+1)]
      return {a:[x-.112,y,z] as V,b:[x+.112,y,z] as V,n:unit([0,b[1]-a[1],a[0]-b[0]])}
    })
    fold(g,rime,dark,rows,.043)
    slab(g,wash,[x,.114,0],.199,.151,1.426,.077)
    for(const t of signs) {
      const z=.581*t
      slab(g,caseMetal,[x,.207,z],.329,.134,.249,.058)
      g.box(jacket,[x,.202,z+t*.083],[.217,.078,.129],.013)
      if(fine)for(const side of signs)fastener(g,[x+.111*side,.274,z],.03,true)
    }
    g.pipe(dark,[x,.243,-.573],[x,.249,.58],.054,9)
  }
  for(const z of [-.427,0,.427]) {
    g.box(m.frame,[0,.181,z],[1.467,.094,.127],.014)
    g.box(dark,[0,.231,z],[1.511,.043,.059])
  }
  g.band(wash,origin,.192,.286,.512,0,.024,n,vertical)
  g.turn(insulator,origin,[[.243,.347],[.341,.428],[.517,.448],[.573,.386],
    [.609,.321],[.581,.274],[.548,.28]],n,vertical)
  g.band(loam,origin,.532,.592,.318,0,0,n,vertical)
  // Twin clamshells and an interrupted frost seal leave a gap for the latch.
  for(const s of signs) {
    const t=(s-1)*Math.PI/2
    g.turn(jacket,origin,[[.23,.409],[.264,.492],[.362,.533],[.521,.484],[.547,.438],[.511,.414]],
      n/2,vertical,t+.049,t+Math.PI-.049)
    arc(g,m.panel,[0,.471,0],.486,.052,.091,t+.071,t+Math.PI-.071,n/2)
    arc(g,caseMetal,[0,.338,0],.526,.044,.054,t+.065,t+Math.PI-.065,n/2)
    const x=s*.668
    const c:V=[x,0,.023*s]
    g.loft(s<0?wash:dark,[[.187,.312,.112,.047],[.294,.442,.166,.05],
      [.531,.427,.153,.064],[.649,.28,.131,.039]],c,vertical)
    slab(g,m.panel,add(c,[0,.635,0]),.302,.062,.639,.071)
    formedTube(g,caseMetal,[[x,.341,-.421],[x,.552,-.573],[x,.61,-.491],[x,.559,-.347]],.043,.047,8)
    for(const d of signs) {
      const a=s*1.103+d*.591
      g.pipe(rubber,radial(a,.484,.256),radial(a,.433,.564),.036,7)
      g.pipe(oxide,radial(a,.532,.348),radial(a,.481,.547),.021,8)
    }
    if(fine) {
      for(let j=0;j<9;j++) {
        const z=.071*(j-4)
        g.box(s<0?wash:caseMetal,[x+s*.15,.413,z],[.059,.264,.032],.007)
      }
      for(const t of signs)fastener(g,add(c,[0,.666,t*.229]),.021,true)
    }
  }
  g.box(dark,[-.67,.446,.446],[.257,.294,.139],.034)
  g.box(m.inlay,[-.662,.477,.524],[.197,.181,.062],.025)
  dial(job,[-.671,.504,.557],.071)
  spigot(job,[-.639,.325,.517],.054)
  g.box(caseMetal,[.666,.437,.493],[.287,.309,.134],.024)
  g.box(dark,[.656,.451,.56],[.24,.186,.052],.018)
  for(let i=-2;i<=2;i++)g.box(zinc,[.657,.448+i*.032,.589],[.199,.014,.041])
  g.box(m.inlay,[0,.377,.513],[.239,.317,.091],.016)
  g.box(dark,[0,.436,.56],[.171,.126,.057],.019)
  g.box(m.accent,[0,.447,.591],[.136,.044,.041],.009)
  g.pipe(zinc,[-.141,.337,.572],[.142,.337,.571],.023,8)
  for(const s of signs) {
    const x=.087*s
    g.box(wash,[x,.339,.537],[.054,.103,.108],.012)
    cord(g,cable,[x,.271,.553],[.256*s,.184,.713],[.547*s,.193,.611],[.624*s,.33,.512],.023,12)
    if(fine) {
      g.pipe(brass,[x,.273,.563],[x*1.55,.26,.594],.031,8)
      cord(g,caseMetal,[.293*s,.383,.377],[.463*s,.319,.513],[.587*s,.39,.537],[.637*s,.422,.402],.027)
    }
  }
  if(fine) {
    tag(job,[0,.182,.49],'B13',.187)
    // Insulated tails below the latch bend into two separate cooling
    // loops. Each enters the casting through a crimped metal gland.
    for(const s of signs) {
      const x=.087*s
      g.pipe(caseMetal,[x,.337,.568],[x,.27,.551],.046,8,.035)
      for(let j=0;j<3;j++)g.pipe(dark,[x,.282+.013*j,.553+.003*j],
        [x,.289+.013*j,.554+.003*j],.044,9)
      g.box(jacket,[s*.084,.232,.523],[.078,.083,.077],.009)
      fastener(g,[s*.084,.231,.5615],.019)
    }
    for(let j=0;j<5;j++)g.box(j%3?m.signal:m.accent,[-.046+.022*j,.418,.591],[.012,.015,.022])
    seep(job,[0,.293,.5585],.126,.051,.416,saltRime)
    stains(job,[.667,.343,.56],.181,.049,.751,saltRime)
    scatter(job,[0,.592,0],.251,1.553,34)
  }
}

const earthenware=metal.grit(0x976348)
const terracotta=metal.ceramic(0x804838)
const dust=metal.grit(0x845c3f)
const bucket=metal.enamel(0x704335)
const belt=metal.elastic(0x514539)
const enamel=metal.enamel(0x495264)

// A porous canteen stays with the root mass during transport. A rigid
// outer hoop protects the neck and the clay wall shades its own wick.
function canteen(job:Job) {
  const {g,fine}=job
  const n=fine?18:9
  const p:V=[-.688,0,-.243]
  g.turn(earthenware,p,[[.189,0],[.192,.131],[.244,.19],[.414,.206],
    [.813,.175],[.888,.142],[.921,.079],[.973,.07],[.981,.052],[.879,.046]],n,vertical)
  g.band(terracotta,p,.922,.963,.094,.06,.009,n,vertical)
  g.band(brass,p,.963,.998,.071,0,.009,n,vertical)
  g.band(blackened,p,.974,1.021,.043,0,.009,7,vertical)
  for(const y of [.284,.747]) {
    const d=y<.5?.216:.202
    g.band(oxide,p,y,y+.071,d,d-.044,.012,n,vertical)
    g.box(chain,add(p,[0,y+.031,d]),[.098,.103,.053],.011)
    if(fine)fastener(g,add(p,[0,y+.046,d+.026]),.027)
  }
  for(const s of signs) {
    const x=p[0]+s*.147
    g.pipe(chain,[x,.171,-.382],[x,.934,-.344],.024,8)
    formedTube(g,enamel,[[x,.805,-.337],[x,.995,-.301],[x,.969,-.209],[x*.972,.746,-.103]],.022,.052,7)
    g.beam(belt,[x,.33,-.371],[x,.758,-.358],.053,.061)
  }
  g.pipe(zinc,[-.857,.956,-.327],[-.52,.963,-.337],.023,8)
  g.pipe(brass,[-.689,.432,-.117],[-.689,.421,.016],.045,8)
  cord(g,cable,[-.688,.426,.007],[-.607,.526,.235],[-.374,.652,.077],[-.236,.573,.106],.022)
  if(fine) {
    patina(job,p,.745,.18,.414,.206,n,.047,1.061,.619)
    g.band(terracotta,p,.829,.847,.179,.141,.004,n,vertical)
    // A protected glass column stays readable from the fork approach,
    // with two elbows plumbed through the ceramic wall.
    const x=-.767
    g.box(enamel,[x,.552,-.045],[.089,.345,.059],.009)
    g.pipe(metal.glass(0x55655e),[x,.373,-.005],[x,.746,-.005],.023,9)
    g.pipe(brass,[x,.41,.014],[x,.538,.014],.009,7)
    for(const y of [.382,.728]) {
      g.pipe(oxide,[x,y,-.137],[x,y,.019],.031,8)
      g.pipe(brass,[x,y,.006],[x,y,.032],.025,6)
    }
    for(let j=0;j<9;j++)g.box(zinc,[x+.029,.447+j*.026,-.014],[j%4?.019:.034,.006,.019])
  }
}

// Three pinned struts take the bending load off the water-rich stem.
// Raise the sling clear of the tray before releasing the collar bolts.
function bottleCradle(job:Job) {
  const {g,m,fine}=job
  for(const x of [-.589,0,.589]) {
    const c=x===0
    slab(g,blackened,[x,.034,c?-.07:.041],c?.184:.234,.068,c?1.342:1.271,.053)
    slab(g,chain,[x,.108,c?-.088:.021],c?.151:.167,.107,c?1.231:1.164,.051)
    g.box(bucket,[x,.114,c?.517:.566],[.149,.096,.092],.013)
  }
  for(const z of [-.497,.337,.586]) {
    const full=z<0
    const x=full?-.061:.004
    g.box(m.frame,[x,.174,z],[full?1.651:1.43,.099,.124],.015)
    g.box(chain,[x,.221,z],[full?1.692:1.481,.041,.151])
  }
  g.beam(chain,[-.687,.202,-.521],[-.697,.188,.319],.091,.305)
  g.band(bucket,origin,.207,.317,.429,0,.018,9,vertical)
  g.turn(dust,origin,[[.223,.277],[.29,.364],[.489,.418],[.564,.369],
    [.593,.317],[.567,.282],[.537,.244]],10,vertical,.047,tau+.047,true)
  g.band(soil,origin,.531,.59,.317,0,0,13,vertical)
  g.band(brass,origin,.428,.501,.433,.391,.014,10,vertical)
  const collar:V=[.021,.929,.053]
  g.band(rubber,collar,-.054,.065,.213,.121,.019,16,vertical)
  for(const s of signs) {
    const a=s<0?-Math.PI:0
    g.turn(enamel,collar,[[-.061,.182],[-.058,.234],[.047,.246],[.061,.198]],9,vertical,a+.049,a+Math.PI-.049)
    const z=collar[2]+s*.227
    g.box(oxide,[.018,.921,z],[.131,.084,.087],.009)
    g.pipe(zinc,[-.081,.931,z],[.121,.931,z],.021,6)
  }
  const rear=place(job,[.008,0,-.014],Math.PI)
  for(const [i,[x,z]] of [[-.582,.523],[.599,.512],[.007,-.673]].entries()) {
    const a=Math.atan2(x,z)
    const base:V=[x,.23,z]
    const top=add(collar,radial(a,.219,.004))
    const point=(t:number):V=>add(base,[(top[0]-x)*t,(top[1]-base[1])*t,(top[2]-z)*t])
    g.box(oxide,base,[.161,.177,.169],.021)
    g.pipe(chain,base,point(.606),.041,9)
    g.pipe(m.trim,point(.494),point(.919),.025,8)
    g.pipe(enamel,point(.189),point(.55),.057,9)
    g.pipe(brass,point(.53),point(.587),.063,8)
    g.pipe(bucket,point(.842),top,.044,8)
    g.pipe(chain,add(top,[-.044,.001,0]),add(top,[.059,0,0]),.051,7)
    g.pipe(zinc,add(base,[0,0,-.121]),add(base,[0,0,.117]),.036,7)
    if(fine) {
      for(let j=0;j<5;j++) {
        const u=.602+j*.043
        g.pipe(rubber,point(u),point(u+.024),.033,7)
      }
      if(i<2)fastener(g,[x,.23,z+.117],.026)
      else tag(rear,[0,.224,.751],'C13',.147)
    }
  }
  canteen(job)
  // A replaceable louvred heat shield over the east side of the cradle.
  for(const z of [-.431,.281]) {
    g.beam(m.frame,[.644,.192,z],[.791,.791,z],.049,.054)
    g.beam(oxide,[.399,.217,z],[.727,.527,z],.033,.036)
  }
  for(let j=0;j<5;j++) {
    const x=.661+j*.033,y=.294+j*.112
    g.beam(j===3?enamel:tint(bucket,.747+.391*noise(j)),[x-.051,y+.011,-.461],[x+.058,y+.093,-.461],.021,.04)
    const rows=[-.457,.327].map(z=>({a:[x-.054,y+.013,z] as V,b:[x+.061,y+.094,z] as V,n:unit([.081,-.115,0])}))
    fold(g,j===3?enamel:bucket,m.frame,rows,.028)
  }
  if(fine) {
    scatter(job,[0,.59,0],.285,2.694,48)
    g.box(oxide,[.236,.197,.65],[.281,.118,.053],.013)
    tag(job,[.236,.204,.679],'C13',.207)
  }
}

export function stockTree(job:Job) {
  if(job.ice)coldFrame(job)
  else if(job.dry)bottleCradle(job)
  else orchardSkid(job)
  crown(job,[0,.569,0],.536,2.047)
}

