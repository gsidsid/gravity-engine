import { formedTube, metal, milled } from '../../port/metalwork'
import { type V, add, tau, Y } from '../../vessel/geometry'
import { type Job, arc, forward, place, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, rubber, tint } from './joinery.ts'
import { fern, herb, leaf, reed, scatter, shard, soil, spiral, stem, wetStone } from './botany.ts'
import { delaminate, outcrop } from './decay.ts'
import { noise, stepWear } from './wear.ts'
import { patina, peatStain, saltRime, stains } from './mineral.ts'
import { dial, spigot, tag } from './millwork.ts'

const limestone=metal.grit(0x554f45)
const bedrock=metal.grit(0x454641)
const iron=metal.satin(0x424644)
const lath=metal.satin(0x565954)
const cedar=metal.grit(0x644e3c)
const endGrain=metal.grit(0x907858)
const rot=metal.grit(0x41372b)
const bark=metal.grit(0x544338)
const dead=metal.grit(0x6c6340)
const moss=metal.grit(0x48523b)
const peat=metal.grit(0x39352d)
const resin=metal.enamel(0x475c56)
const cut=metal.grit(0x978260)
const fungi={
  alpine:[0xaa8360,0x835738,0x886948],
  ice:[0x939885,0x786e60,0x696b6b],
  badlands:[0x836847,0x815e42,0x744f37],
}

// Young brackets form stacked shelves on the exposed sapwood. Their
// ochre gills are modelled independently from the curled upper cap.
function bracket(job:Job,at:V,r:number,phase:number) {
  const {g,fine}=job
  const stock=metal.grit(fungi[job.theme][Math.floor(noise(phase)*3)])
  const n=fine?13:7
  const ring=(i:number,k:number,h:number):V=>{
    const a=-1.23+2.46*i/n
    const u=r*k*(.919+.173*noise(i+phase))
    const f=Math.sin(a)
    return add(at,[u*f,r*h+k*r*.219*Math.sin(phase+a*3.1),u*Math.cos(a)])
  }
  const tip=add(at,[0,.314*r,0])
  const heel=add(at,[0,-.166*r,0])
  for(let i=0;i<n;i++) {
    const edge1=ring(i,1,0),edge2=ring(i+1,1,0)
    const p=ring(i,.854,.113),q=ring(i+1,.854,.113)
    g.face([tip,p,q],stock,Y)
    g.face([p,edge1,edge2],cut,Y)
    g.face([p,edge2,q],cut,Y)
    g.face([heel,edge1,edge2],i%2?rot:cedar,[0,-1,0])
    if(fine)g.pipe(bark,heel,edge1,.0021,5)
  }
  g.pipe(rot,heel,tip,.018,7)
}

// Soil pads also catch windblown leaf litter. Drive one end of each
// curled blade into the substrate so a shed leaf still has weight.
function litter(job:Job,at:V,r:number,a:number) {
  if(!job.fine)return
  scatter(job,at,r,a,13,.61)
  for(let i=0;i<8;i++) {
    const f=a+i*spiral
    const c=i%2?dead:moss
    const k=.351+.352*noise(f*.837)
    const p=add(at,[r*k*Math.sin(f),-.003,r*k*.81*Math.cos(f)])
    const q=add(p,radial(i*4.151+f*.751,r*(.367+.381*noise(f)),.007+.023*noise(f*1.917)))
    leaf(job,p,q,.017+.01*noise(f+9.12),tint(c,.729+.46*noise(f+.37)),rot,f,.011,5,.112)
  }
}

// Split larch cradles hold the logs off a decanting tray. The dirty
// leachate passes through a coarse grate to the front inspection lid.
function sleepers(job:Job) {
  const {g,fine}=job
  slab(g,bedrock,[0,.052,0],2.033,.104,1.342,.216)
  slab(g,iron,[0,.112,0],1.919,.079,1.246,.136)
  slab(g,soil,[0,.201,0],1.801,.163,1.07,.127)
  slab(g,wetStone,[0,.268,.019],1.662,.071,.923,.117)
  for(const d of signs) {
    const x=.691*d
    g.box(rot,[x,.222,.03],[.171,.307,1.062],.043)
    g.box(iron,[x,.209,.498],[.207,.331,.139],.019)
    g.box(bark,[0,.194,d*.548],[1.771,.169,.131],.023)
    g.box(iron,[x,.166,.611],[.137,.191,.107],.017)
    g.pipe(oxide,[x,.221,.552],[x,.224,.691],.046,8)
    if(fine) {
      fastener(g,[x,.291,.567],.027)
      fastener(g,[x,.224,.691],.023)
      stains(job,[x,.302,.5675],.117,.151,1.14+d)
      stains(job,[x*.739,.254,.6135],.236,.112,.614+d,peatStain)
      stepWear(job,[x*.694,.2785,.548],.169,.067,.35+d)
      for(const z of [-.4,.302]) {
        g.box(lath,[x,.36,z],[.215,.038,.041],.007)
        fastener(g,[x,.379,z],.014,true)
      }
    }
  }
  const brush:V[]=[[-.521,.266,.421],[.031,.295,.419],[.387,.274,.391]]
  for(let j=0;j<brush.length;j++) {
    const p=brush[j]
    for(let i=0;i<5;i++) {
      const end=add(p,radial(1.287*i+.321*j,.121+.037*noise(i*3.127),.093+.142*noise(i+j)))
      leaf(job,p,end,.026,moss,dead,j*.617+i,.039,6,.1)
    }
    if(fine)litter(job,[p[0],.2785,.546],.046,j*.736)
  }
  milled(g,resin,[.063,.209,.612],.635,.19,.132,.033,.009)
  milled(g,iron,[.041,.209,.676],.563,.151,.038,.023,.007)
  milled(g,blackened,[.156,.216,.696],.247,.099,.013,.008,.003)
  tag(job,[-.119,.208,.698],'L1',.156)
  for(let i=0;i<8;i++)g.box(lath,[.055+i*.029,.215,.701],[.013,.107,.011],.002)
  spigot(job,[-.385,.186,.61],.076,false)
  if(fine) {
    for(const s of signs)fastener(g,[.041+s*.251,.203,.695],.013)
    stains(job,[.119,.177,.695],.183,.037,.924)
  }
  for(const d of signs) {
    const p:V=[d*.231,d>0?.447:.476,d*.197]
    g.pipe(bark,add(p,[-.652,0,0]),add(p,[.651,0,0]),.189,12,.146)
    delaminate(job,p,d*1.367)
    for(const s of signs) {
      const end=.651*s
      g.pipe(endGrain,add(p,[end-.016*s,0,0]),add(p,[end+.011*s,0,0]),s>0?.127:.161,12)
      if(fine) {
        for(let i=0;i<5;i++) {
          const r=.019+i*.026
          g.band(i===1?bark:cedar,p,end+.01*s-.003,end+.01*s+.003,r+.003,r,0,13)
        }
        for(let i=0;i<4;i++) {
          const a=spiral*i+d*2.87+s
          const rad=(r:number,delta:number)=>add(p,[end+.011*s,r*Math.sin(a+delta),r*Math.cos(a+delta)])
          g.pipe(rot,rad(.041,.124),rad(.118,-.021),.0017,5,.0041)
        }
      }
    }
    for(let i=0;i<8;i++) {
      const q=add(p,[(i-3.5)*.153,.013+.103*Math.cos(i*.823+d),.114])
      bracket(job,q,.098+.081*noise(i*.17+d),.94*i+d)
      if(i%3===1)bracket(job,add(q,[.027,.039,-.044]),.089,.471*i)
    }
    for(let k=0;k<3;k++) {
      const root:V=[-.483+.417*k,.281,d*.341]
      const phase=d*2.117+k*.835
      for(let i=0;i<4;i++)fern(job,root,.183+.093*noise(i+d),.214+.207*noise(phase),phase+i*spiral)
      litter(job,[root[0],.3035,root[2]],.139,phase)
    }
    const fork=add(p,[-.244,.074,-.039])
    const branch=add(fork,[.073,.197,-.032])
    const tip=add(fork,[-.032,.321,.001])
    stem(job,[fork,branch,tip],[.083,.063,.032],bark,d*5.61,9,.167)
    g.pipe(endGrain,add(tip,[.016,-.023,-.003]),add(tip,[-.004,.005,.001]),.029,7)
    for(let j=0;j<3;j++)bracket(job,add(branch,[.017*j,-.023*j,.031]),.097-j*.014,d+j*.761)
    if(fine)for(let i=0;i<7;i++) {
      const q=add(branch,radial(i*1.126,.131,.117-.013*i))
      leaf(job,branch,q,.023,moss,dead,i*.329+d,.051,5,.084)
    }
  }
}

const casing=metal.enamel(0x51666c)
const edge=metal.satin(0x5b6769)
const enamel=metal.enamel(0x76827f)
const slush=metal.grit(0x77786b)

// Sawn coppice plates deliberately keep the grain uneven; longitudinal
// cracks start near the heart, opening toward the rim at different rates.
function stump(job:Job,p:V,r:number,h:number,seed:number) {
  const {g,fine}=job
  const n=fine?17:10
  const band=(d:number,y:number,a:number)=>add(p,radial(a,r*d,h*y))
  g.turn(bark,p,[[0,0],[0,r*1.17],[h*.18,r*1.08],[h*.83,r*.931],[h,r*.88],[h,0]],n,vertical)
  g.band(endGrain,p,h-.019,h+.005,r*.803,0,.006,n,vertical)
  const rings=fine?7:3
  for(let i=0;i<rings;i++) {
    const a=(i+.64)*.731/rings
    const u=add(p,[r*.034*Math.sin(i*3.8+seed),0,r*.053*Math.cos(i*1.43)])
    g.band(i===3?rot:cedar,u,h-.001-i*.0004,h+.0067+i*.0003,r*(a+.021),r*a,0,n,vertical)
  }
  for(let i=0;i<n;i++) {
    const a=seed+tau*i/n
    const start=noise(i*1.432+seed)*.172
    const y=.727+.248*noise(i+seed)
    const m=i%3===1?rot:tint(bark,.961+.37*noise(a*3.91))
    const foot=band(1.046,start,a+.024)
    const bend=band(1.032,.511,a-.059)
    const tip=band(.869,y,a+.022)
    stem(job,[foot,bend,tip],[r*.186,r*.139,r*.081],m,a,6)
    if(fine&&i%2) {
      const u=add(band(.731,1,a),[0,.005,0])
      g.pipe(rot,add(band(.299,1,a-.116),[0,.006,0]),u,.0018,5,.0047)
      g.pipe(rot,add(band(.771,.92,a-.116),[0,.006,0]),u,.0071,6,.0043)
    }
  }
  for(let k=0;k<7;k++) {
    const y=h*(.351+.546*(k+.18*noise(k*3.842+seed))/7)
    const a=.981*Math.sin(k*2.861+seed)+.29*Math.cos(seed*3.81)
    const plate=place(job,p,a)
    const size=r*(.521+.344*noise(k*1.219))
    bracket(plate,[0,y,.819*r],size,a+seed)
    if(k%2)bracket(plate,[-.057,y+.021,.764*r],size*.66,a*2.341+seed)
  }
}

// Insulated frost bath with a rear wind deflector. The two inoculated
// stumps sit in replaceable collars; a common heat exchanger runs to
// the control block in the narrow gap between the baths.
function coppice(job:Job) {
  const {g,m,fine}=job
  slab(g,iron,[.019,.046,-.113],1.713,.072,.623,.113)
  g.band(lath,[0,0,0],0,.114,.057,0,.011,10,vertical)
  slab(g,edge,[-.063,.129,-.021],1.316,.143,.529,.054)
  for(const d of signs) {
    const x=d<0?-.493:.517
    const z=d<0?-.078:.117
    const y=d<0?.241:.181
    const q:V=[x,0,z]
    const r=d<0?.497:.431
    const n=fine?20:12
    g.band(blackened,q,0,.104,r*.87,0,.021,n,vertical)
    g.turn(d>0?casing:enamel,q,[[.071,0],[.071,.83*r],[.114,.982*r],[y+.063,r],[y+.119,.909*r],[y+.119,0]],n,vertical)
    g.band(edge,q,y-.009,y+.061,1.029*r,.871*r,.012,n,vertical)
    g.band(peat,q,y+.103,y+.141,.811*r,0,.011,14,vertical)
    g.band(rubber,q,y+.134,y+.154,.662*r,.562*r,.006,n,vertical)
    if(fine) {
      patina(job,q,y+.048,r*1.029,y-.003,r*1.029,n,.101,3.124,d+.717)
      for(let k=0;k<12;k++) {
        const f=(k+.119)*tau/12
        const at=add(q,radial(f,.858*r,y+.119))
        fastener(g,at,.011,true)
      }
      litter(job,[x,y+.141,z+.223],.094,d*1.497)
    }
    if(fine) {
      patina(job,q,y-.021,r-.018*r*.084/(y-.051),
        .123,.982*r+.009*.018*r/(y+.063-.114),n,-.631,2.317,d*2.834,saltRime)
    }
    const h=d<0?.582:.379
    stump(job,[x,y+.097,z],d<0?.237:.196,h,1.241*d)
    // Returned shielding only on the north face, leaving access from
    // the aisle. Upper and lower trim are removable half-round rings.
    const high=y+h+.174
    for(const a of [1.831,3.991]) {
      const end=place(job,q,a)
      const pad=end.g
      pad.box(edge,[0,y+h*.5+.055,.929*r],[.063,h+.153,.091],.017)
      pad.box(iron,[0,y+.203,.831*r],[.078,.123,.044],.018)
      if(fine) {
        for(const v of [.173,.225])fastener(pad,[0,y+v,.831*r+.022],.013)
        for(let j=0;j<4;j++)pad.box(j===3?m.glow:lath,[0,y+h-.073+.031*j,.84*r],[.041,.012,.033],.003)
      }
    }
    const sweep=(at:number,radius:number,depth:number,height:number,stock:typeof edge)=>
      arc(g,stock,[x,at,z],radius,depth,height,1.806,4.012,fine?14:8)
    arc(g,casing,[x,y+.052+h*.5,z],r*.927,.049,h+.163,1.814,4.004,fine?14:8)
    sweep(high-.052,r*.922,.086,.047,edge)
    arc(g,lath,[x,y+.172,z],r*.921,.077,.062,1.826,3.988,fine?14:8)
    const count=d<0?6:4
    for(let j=0;j<count;j++) {
      const a=1.883+j*2.042/(count-1)
      const end=place(job,q,a)
      const pad=end.g
      pad.box(j===2?lath:edge,[0,y+h*.5+.071,r*.97],[.079,h+.143,.06],.011)
      pad.box(iron,[0,y+h*.5+.051,r*.991],[.039,h-.041,.054],.008)
      if(fine) {
        fastener(pad,[0,y+.134,r*.991+.027],.011)
        fastener(pad,[0,y+h+.001,r*.991+.027],.01)
        pad.box(m.glow,[0,high-.051,.9*r],[.052,.016,.054])
      }
    }
    for(let k=0;k<3;k++) {
      const a=.901*k-.986
      const root=add(q,radial(a,.727*r,y+.131))
      reed(job,root,.163+.101*noise(k*1.127+d),k+d*spiral,14,.298)
    }
  }
  // An accessible low pump lets the tray drain without unbolting the
  // wind deflectors. The thin return hose drops back into the ring seat.
  g.box(iron,[-.063,.129,.377],[.344,.249,.584],.046)
  milled(g,casing,[-.071,.237,.442],.253,.29,.337,.053,.019)
  g.box(lath,[-.079,.376,.441],[.218,.061,.284],.027)
  spigot(job,[-.063,.143,.669],.065)
  dial(job,[-.062,.451,.543],.067)
  formedTube(g,oxide,[[.04,.304,.471],[.141,.295,.424],[.239,.241,.314]],.029,.054,9)
  cord(g,cable,[-.158,.323,.411],[-.307,.244,.537],[-.427,.113,.512],[-.564,.209,.314],.017,12)
  if(fine) {
    tag(job,[-.077,.302,.611],'C3',.144)
    stains(job,[-.057,.241,.669],.207,.161,.623,saltRime)
    for(const s of signs)fastener(g,[-.063+.111*s,.146,.669],.014)
    for(let i=0;i<5;i++)shard(job,[-.568+.073*i,.371,.193],.029+.017*noise(i),i*.217,slush)
  }
}

const cask=metal.grit(0x654733)
const earth=metal.grit(0x52443a)
const bronze=metal.satin(0x7b583b)
const kiln=metal.enamel(0x744739)
const fired=metal.grit(0x675746)

// A salvaged flue shell shelters the shaded end of a fallen fork. One
// stave has split away. The hand brazed condenser at the annular joint
// drains through the spigot at the foot of the trunk.
function drought(job:Job) {
  const {g,fine}=job
  slab(g,earth,[.213,.051,.018],1.582,.094,.918,.169)
  g.band(blackened,[0,0,0],0,.096,.153,0,.011,11,vertical)
  slab(g,peat,[.211,.114,.051],1.418,.127,.803,.173)
  const p:V=[-.466,.515,-.074]
  for(const s of signs) {
    const z=p[2]+s*.364
    slab(g,earth,[-.5,.071,z],.943,.142,.289,.091)
    g.box(iron,[-.489,.16,z],[.764,.084,.193],.024)
    g.beam(bronze,[-.895,.104,z],[-.911,.374,z],.072,.062,.013)
    if(fine) {
      g.box(cask,[-.895,.312,z],[.083,.091,.112],.018)
      fastener(g,[-.895,.312,z+.056],.019)
    }
  }
  g.turn(earth,p,[[-.411,.43],[-.413,.471],[-.391,.483],[.397,.481],[.452,.465],[.453,.428]],
    fine?20:9,forward,.549,5.677)
  for(const s of signs) {
    const z=s*.364
    g.turn(kiln,p,[[z-.043,.441],[z-.042,.49],[z-.021,.504],[z+.018,.507],[z+.031,.494],[z+.034,.444]],
      fine?20:9,forward,.518,5.714)
    if(fine)for(let j=0;j<9;j++) {
      const a=.663+j*.596
      const x=.488*Math.cos(a)+p[0]
      const y=.488*Math.sin(a)+p[1]
      g.pipe(iron,[x,y,p[2]+z-.064],[x,y,p[2]+z+.057],.018,7)
    }
  }
  // The shell is open at the ends. Return the full inner wall toward
  // the knuckle instead of filling the drum with a solid radial cap.
  const steps=fine?20:9
  const at=(a:number,z:number,r:number):V=>add(p,[r*Math.cos(a),r*Math.sin(a),z])
  for(let j=0;j<steps;j++) {
    const a=.549+(5.677-.549)*(j/steps)
    const b=.549+(5.677-.549)*((j+1)/steps)
    g.face([at(a,-.411,.43),at(a,.453,.428),at(b,.453,.428),at(b,-.411,.43)],j===2?cask:iron,
      [-Math.cos((a+b)/2),-Math.sin((a+b)/2),0])
  }
  const n=fine?12:7
  for(let j=0;j<n;j++) {
    const a=.645+j*(4.61/n)
    if(j===2)continue
    const r=.479
    const x=p[0]+r*Math.cos(a),y=p[1]+r*Math.sin(a)
    g.pipe(j===4?bronze:cask,[x,y,-.443],[x,y,.298],.023,6)
  }
  // Broken hardwood fork. A dry shade canopy lies over the oldest
  // inoculation scars while the outer growth follows the buried end.
  const fork:V=[-.192,.421,.044]
  const tip:V=[.704,.317,.138]
  stem(job,[[-.685,.451,-.256],[-.469,.497,-.092],fork,[.277,.318,.003],tip],
    [.213,.201,.182,.15,.123],bark,3.821,fine?18:11,.199)
  stem(job,[fork,[-.251,.523,.216],[-.316,.424,.439],[-.481,.394,.584]],
    [.142,.133,.117,.096],rot,1.943,fine?14:8,.173)
  stem(job,[[.168,.298,.054],[.294,.488,.132],[.263,.59,.161]],
    [.078,.057,.035],cedar,1.427,9)
  for(const [x,y,z,r] of [[-.476,.394,.588,.082],[.263,.588,.166,.034]]) {
    g.band(endGrain,[x,y,z],-.048,.021,r,0,.006,10,forward)
    if(fine)for(let i=0;i<3;i++)g.band(cedar,[x,y,z],.018,.024,(.264+i*.216)*r,(.219+i*.216)*r,0,9,forward)
  }
  g.pipe(cedar,[.591,.306,.097],[.751,.328,.155],.103,11)
  g.band(endGrain,tip,.016,.059,.092,0,.007,11)
  for(let i=0;i<9;i++) {
    const u=(i+.21)/9
    const x=-.203+.819*u
    const y=.412-.057*Math.sin(u*2.717)+.036*Math.cos(i*1.817)
    const z=.106+.014*Math.cos(i*2.917)
    bracket(job,[x,y,z],.12+.066*noise(i*.939),.617+i*1.731)
    if(i%3===0)bracket(job,[x+.021,y+.036,z-.043],.111,.317+i*.813)
  }
  for(let i=0;i<3;i++) {
    const at:V=[-.32-.051*i,.479-.031*i,.448+.054*i]
    bracket(place(job,at,-.684),[0,0,.041],.093+i*.023,1.69*i)
  }
  const nest:V=[-.537,.112,.143]
  outcrop(job,nest,.237,.573,.97,earth)
  for(let i=0;i<6;i++) {
    const u=-.616+i*.077
    const z=.171+.052*Math.sin(i*1.267)
    g.pipe(i%2?cedar:rot,[u,.187,z],[u-.09,.166+.071*noise(i),.433+.129*noise(i*1.867)],.043+.026*noise(i*2.31),7,.026)
    if(i%2===1)herb(job,[u,.191,z+.053],.124,i*.91,15,1.27)
  }
  if(fine)for(let j=0;j<5;j++) {
    const u=-.411+.183*j
    const q:V=[u,.241+.054*Math.sin(j),.183]
    g.pipe(bark,q,add(q,[.109,.104,.021]),.029,7,.011)
  }
  const beds:V[]=[[.043,.161,-.198],[.273,.16,.312],[.636,.167,-.108],[.691,.134,.249]]
  for(let j=0;j<beds.length;j++) {
    const at=beds[j]
    const f=j*1.94
    outcrop(job,at,.16+.062*noise(f+.48),.816,f,j%2?fired:limestone)
    herb(job,add(at,[.015,.113,-.016]),.138+.042*noise(f),f,16,1.266)
    litter(job,[at[0],.1775,at[2]],.109,f)
  }
  g.box(kiln,[.096,.155,.415],[.364,.199,.111],.019)
  spigot(job,[.169,.163,.476],.077)
  formedTube(g,bronze,[[-.163,.804,.263],[-.115,.854,.398],[-.071,.749,.446],[-.067,.189,.431]],.021,.061,8)
  g.box(iron,[-.139,.814,.327],[.113,.101,.137],.023)
  if(fine) {
    tag(job,[.018,.158,.473],'F2',.116)
    stains(job,[.114,.215,.4705],.24,.132,2.175)
    for(let i=0;i<8;i++) {
      const a=.7+i*.369
      const x=.471*Math.cos(a)+p[0]
      const y=.471*Math.sin(a)+p[1]
      g.pipe(oxide,[x,y,.326],[x,y,.394],.014,7)
      fastener(g,[x,y,.394],.011)
    }
    for(let j=0;j<6;j++) {
      const a=.864+j*.287
      const x=.493*Math.cos(a)+p[0]
      const y=.493*Math.sin(a)+p[1]
      cord(g,iron,[x,y,-.413],[x-.013,y+.027,-.26],[x+.026,y+.019,.241],[x,y,.298],.008,9)
    }
  }
}

export function mycelium(job:Job) {
  if(job.ice)coppice(job)
  else if(job.dry)drought(job)
  else sleepers(job)
}
