import { formedTube, metal } from '../../port/metalwork'
import { type V, add, cross, unit, Z, tau } from '../../vessel/geometry'
import { type Job, arc, forward, place, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, fold, oxide, stamp, tint, umber, zinc } from './joinery.ts'
import { fern, herb, loam, reed, scatter, shard, soil, spiral, stalk, stem, wetStone } from './botany.ts'
import { noise, seep, rust } from './wear.ts'
import { outcrop } from './decay.ts'
import { spigot, tag } from './millwork.ts'
import { patina, saltRime, stains } from './mineral.ts'

const lead=metal.satin(0x40494c)
const plate=metal.carbon(0x272c30)
const duct=metal.satin(0x6e7c7f)
const stratified=metal.grit(0x59544d)
const boulder=metal.grit(0x635746)
const core=metal.carbon(0x302d29)
const stone=metal.grit(0x6a5240)
const basalt=metal.grit(0x57554e)
const straw=metal.grit(0x8c7550)
const heart=metal.grit(0x70543e)
const walnut=metal.grit(0x534033)
const casing=metal.satin(0x545c5d)
const frost=metal.enamel(0x697877)

const wet=metal.grit(0x3b392f)
const tar=metal.elastic(0x282727)
const clay=metal.grit(0x8d6549)

// Dry bamboo sleeves, firebrick cavities and cut ends of orchard logs all
// have a dark root. A genuine return on the lip distinguishes even a very
// short tube from the flat backing at glancing incidence.
export function nestingTube(job:Job,p:V,r:number,seed:number,depth:number) {
  const {g,fine,dry,ice}=job
  const finish=tint(dry?clay:ice?casing:straw,.789+.32*noise(seed))
  const n=fine?9:6
  const gap=r*(.423+.284*noise(seed*1.295))
  const lip=r*(.298+.57*noise(seed*3.33))
  g.turn(finish,p,[[-depth,r*.917],[-r*.19,r*.97],[lip*.754,r],[lip,r*.865],
    [lip,gap],[-depth*.714,gap*.8]],n,forward)
  g.band(noise(seed+.719)>.913?heart:core,p,-depth*.58,-depth*.22,r*.817,0,0,n,forward)
}

function hollow(job:Job,at:V,r:number,id:number) {
  const {g,fine}=job
  const n=fine?16:9,z=r*.861
  g.turn(tint(walnut,.922+.154*noise(id)),at,[[-.247,0],[-.251,.796*r],[-.131,r],
    [z-.029,.947*r],[z,.854*r],[z+.004,0]],n,forward)
  g.band(heart,at,z-.014,z+.013,.803*r,0,0,n,forward)
  const count=fine?9:5
  for(let i=0;i<count;i++) {
    const a=seedAngle(id)+i*spiral
    const d=r*(.09+.523*Math.sqrt(i/count))
    const p=add(at,[d*Math.cos(a),d*Math.sin(a),z+.029])
    nestingTube(job,p,r*(fine?.094:.129),a,.032)
  }
  if(!fine)return
  for(let j=0;j<8;j++) {
    const a=tau*j/8+.078*id
    const p=(d:number,h:number):V=>add(at,[Math.sin(a)*d,Math.cos(a)*d,h])
    g.beam(j%2===0?walnut:heart,p(r*.892,-.139),p(.909*r,z-.014),.027,.033)
  }
  g.band(oxide,at,z-.119,z-.087,r*.988,r*.883,.007,n,forward)
}

const seedAngle=(index:number)=>.971+index*1.723

const iron=metal.satin(0x4d534e)
const fibre=metal.cord(0x6b513d)
const shingle=metal.enamel(0x59665b)
const cedar=metal.grit(0x65503b)
const moss=metal.grit(0x46533b)

// Cut stumps carry open split-wood baskets. New roots catch in the
// bark below the liner and spread beneath the old orchard crib.
function stump(job:Job,c:V,r:number,h:number,seed:number) {
  const {g,fine}=job
  const n=fine?19:11
  const width=tau/n
  g.turn(walnut,c,[[0,0],[0,.661*r],[h*.184,.592*r],[h-.181,.466*r],
    [h-.147,.718*r],[h-.073,.87*r],[h-.063,0]],n,vertical,.123,tau+.123,true)
  for(let j=0;j<n;j++) {
    const t=width*j
    const w=r*(.966+.058*noise(j*.74+seed))
    const top=h+.046*noise(t+.214)
    g.turn(tint(cedar,.718+.343*noise(t+seed)),c,[[h-.212,.52*r],[h-.224,.722*r],
      [top-.053,w],[top,w*.963],[top-.007,w-.061]],fine?2:1,vertical,t+.012,t+width-.01,true)
  }
  g.band(soil,c,h-.108,h,.916*r,0,0,n,vertical)
  g.band(iron,c,h-.091,h-.038,.983*r,.918*r,.009,n,vertical)
  // Iron dogs return over the split rim to stop the slats splaying.
  for(let j=0;j<4;j++) {
    const u=place(job,c,j*Math.PI*.5+seed*.107)
    u.g.beam(iron,[0,h-.178,.781*r],[0,h-.026,r],.029,.051)
    u.g.box(oxide,[0,h-.059,.997*r],[.069,.096,.041],.007)
    if(fine)fastener(u.g,[0,h-.052,.997*r+.0205],.021)
  }
  for(let i=0;i<6;i++) {
    const a=i*spiral+seed
    const p=(u:number,y:number,v=0)=>add(c,radial(a+v,u*r,y))
    stem(job,[p(.419,h-.157),p(.553,.134,-.181),p(.702,.069,.023),
      p(.944,.026,.139)],[.054,.073,.056,.017],i%2===0?cedar:walnut,a,6)
    const at=p(.519,h-.013)
    const size=.149+.074*noise(a+.621)
    herb(job,at,size,a,10,1.02)
    if(i%2)fern(job,at,.226,.311,a)
    const height=.369+.283*noise(seed+i*.987)
    stalk(job,at,height,a,.064,i%4!==1)
    if(fine) {
      const q=p(.237,h-.009,.794)
      reed(job,q,.414,a,9)
      stalk(job,q,.761*height,a+.392,.043)
      g.pipe(fibre,p(.869,h-.074,.063),p(.664,h-.186,-.023),.019,6)
    }
  }
  reed(job,add(c,[0,h-.011,0]),.537,seed,23,.389)
  if(fine)scatter(job,add(c,[0,h,0]),r*.793,seed,48)
}

function leanTo(job:Job) {
  const {g,fine}=job
  // Purlins sit at different heights. Patched zinc sheets wrap the old
  // frame, dropping towards the runoff chain at the low, left corner.
  const left=-1.779,right=.117
  const height=(x:number)=>1.457+.141*x
  for(const x of [-1.574,-.056]) {
    const h=height(x)
    g.beam(iron,[x,.173,-.361],[x,h+.031,-.468],.084,.093)
    g.beam(oxide,[x,h-.443,-.413],[x,h-.072,.221],.052,.051)
    g.beam(heart,[x,h+.023,-.527],[x,h-.091,.324],.087,.073)
    g.box(core,[x,.367,-.361],[.143,.258,.132],.023)
    if(fine)fastener(g,[x,.451,-.295],.026)
  }
  const n=fine?17:9
  const span=(right-left)/n
  for(let i=0;i<n;i++) {
    const x=left+(i+.5)*span
    const y=height(x)+.012*(i%2)
    const d=.339+.041*noise(i)
    const material=tint(i===3||i===8?oxide:i===11?casing:shingle,.831+.214*noise(i+.271))
    const rows=[-.621,-.589,d-.034,d].map((z,k)=>{
      const h=y-.132*z+(k===0||k===3?-.031:0)
      return {a:[x-span*.536,h-.007,z] as V,b:[x+span*.536,h+.007,z] as V,n:unit([-.141,1,.132])}
    })
    fold(g,material,tar,rows,.027)
    if(fine)g.pipe(iron,[x+.049,y+.071,-.595],[x+.049,y-.041,d-.01],.012,6)
  }
  g.beam(iron,[left,height(left)-.097,.298],[right,height(right)-.097,.298],.091,.064)
  g.beam(shingle,[left,height(left)+.02,-.527],[right,height(right)+.02,-.527],.089,.054)
  g.beam(oxide,[left+.023,height(left)+.06,-.631],[left+.023,height(left)-.051,.364],.073,.069)
  g.pipe(iron,[-1.751,1.16,.304],[-1.729,.216,.376],.036,9)
  if(fine) {
    for(const h of [.481,.926,1.092])g.pipe(oxide,[-1.738,h,.315],[-1.74,h+.047,.36],.041,8)
    g.box(lead,[-1.588,.818,-.415],[.154,.267,.129],.017)
    g.box(zinc,[-1.586,.839,-.344],[.122,.147,.043],.008)
    stamp(g,'A2',[-1.588,.84,-.323],.051,core)
    seep(job,[-1.573,.789,-.322],.067,.021,.4,rust)
  }
}

function timberBed(job:Job) {
  const {g,fine}=job
  // A split timber chamber ends abruptly at a pair of old orchard
  // stumps. The ferns flower above the baskets, off the flight line.
  slab(g,wet,[-.824,.061,-.013],1.987,.122,1.137,.214)
  slab(g,soil,[-.826,.168,-.021],1.954,.191,1.093,.184)
  const logs=[[-1.262,.535,.228],[-.783,.527,.251],[-.311,.533,.226],[-1.035,.923,.226],[-.568,.964,.241]]
  for(const [i,[x,y,r]] of logs.entries())hollow(job,[x,y,-.179+.025*Math.cos(i*2.285)],r,i)
  g.box(umber,[-.825,.327,-.126],[1.736,.091,.621],.018)
  g.box(walnut,[-.812,.652,-.435],[1.601,.769,.105],.021)
  for(const x of [-1.581,-.044]) {
    g.beam(cedar,[x,.133,.136],[x,.884,-.316],.076,.121)
    g.beam(blackened,[x,.223,-.337],[x,.386,.193],.077,.089)
    g.pipe(oxide,[x,.344,.109],[x,.344,.219],.042,9)
  }
  leanTo(job)
  for(let j=0;j<12;j++) {
    const a=spiral*j+.112
    const p:V=[-1.668+.144*j,.236,.463+.056*Math.sin(a)]
    shard(job,p,.088+.112*noise(a),a,tint(j%3===0?moss:wetStone,.744+.327*noise(j)),.507+.49*noise(a+.194))
    if(j%2===1)herb(job,p,.142,a,11,.882)
    if(j===0||j===11)stalk(job,p,.388,a,.061)
    if(fine) {
      const q=add(p,[.061,.0275,-.157])
      scatter(job,q,.078,a,17)
      reed(job,q,.117,a,7)
    }
  }
  stem(job,[[-1.752,.173,.489],[-1.336,.168,.547],[-.791,.117,.568],[-.253,.198,.509]],
    [.044,.056,.074,.031],cedar,1.411,7)
  for(const x of [-1.353,-.577]) {
    g.pipe(oxide,[x,.104,.527],[x+.032,.296,.596],.027,7)
    if(fine)g.pipe(zinc,[x+.027,.262,.573],[x+.032,.301,.599],.031,7)
  }
  g.box(iron,[-.419,.231,.506],[.318,.167,.089],.016)
  tag(job,[-.417,.241,.551],'A21',.219)
  // Both baskets share a capillary supply under the root flare.
  g.pipe(iron,[0,.079,0],[1.446,.11,.094],.047,9)
  g.pipe(oxide,[.513,.079,-.084],[.49,.477,-.107],.041,9)
  stump(job,[.518,0,-.162],.497,.693,1.53)
  stump(job,[1.391,0,.123],.494,.443,3.841)
  stem(job,[[.582,.126,-.217],[.827,.104,.173],[1.276,.094,.383],[1.614,.184,.33]],
    [.11,.089,.078,.04],walnut,1.331,8)
  if(fine) {
    cord(g,cable,[-.053,.21,.112],[.302,.289,.391],[.393,.603,.441],[.691,.653,.17],.021)
    fern(job,[.437,.175,.035],.274,.431,.514)
    fern(job,[1.133,.123,.237],.328,.343,-.719)
  }
}

const blue=metal.enamel(0x406474)
const ivory=metal.ceramic(0xa2acae)
const copper=metal.satin(0x8b654f)

// The nest sleeves sit above a recuperator core. The upper drum rolls
// back to expose the liners. The lower one remains attached to the feed.
function thermalNest(job:Job,h:number,id:number) {
  const {g,m,fine}=job
  const p:V=[0,0,0]
  const n=fine?20:10
  g.band(blackened,p,0,.073,.455,0,.016,n,vertical)
  g.turn(blue,p,[[.063,0],[.063,.419],[.109,.393],[.229,.254],[.346,.283],[.393,.354],[.411,0]],n,vertical)
  g.turn(frost,p,[[.37,0],[.37,.387],[.557,.38],[.613,.351],
    [h-.183,.302],[h-.083,.266],[h-.037,.166],[h,0]],n,vertical)
  g.band(m.frame,p,.426,.537,.398,.339,.014,n,vertical)
  g.band(plate,p,h-.103,h+.033,.311,0,.021,n,vertical)
  g.turn(duct,p,[[h-.023,0],[h-.023,.336],[h+.012,.347],[h+.091,.249],[h+.135,.148],[h+.144,0]],n,vertical)
  g.band(m.signal,p,h-.078,h-.047,.32,.298,.004,n,vertical)
  g.band(m.panel,p,h-.117,h-.089,.341,.267,.006,n,vertical)
  const rows=id===0?2:4
  for(let k=0;k<rows;k++) {
    const t=.584+(h-.718)*(k+.34)/rows
    for(let i=0;i<4;i++) {
      const a=.569*(i-1.5)
      const r=.368-.081*k/rows
      const at=radial(a,r,t)
      g.pipe(casing,add(at,[0,0,-.181]),add(at,[0,0,.076]),.071,9)
      nestingTube(job,add(at,[0,0,.102]),.061,i*.73+k*.941+id,.065)
    }
  }
  for(const s of signs) {
    g.pipe(oxide,[s*.241,.511,-.233],[s*.191,h-.031,-.216],.031,8)
    const x=s*.411
    const y=h-.181
    const cx=s*.329
    formedTube(g,casing,[[cx,.142,-.056],[x,.229,-.109],[x,y,-.111],[s*.236,h-.071,-.093]],.032,.071,8)
    g.pipe(copper,[x,.316,-.109],[x,.574,-.11],.044,9)
    g.beam(ivory,[cx,.373,-.011],[x,.414,-.139],.116,.116)
    if(fine) {
      g.pipe(blackened,[s*.301,.594,.037],[s*.322,y+.02,.092],.013,7)
      g.pipe(m.trim,[x,.653,-.107],[x,.691,-.107],.043,9)
    }
  }
  spigot(job,[0,.229,.295],.081)
  if(fine) {
    for(let k=0;k<12;k++) {
      const a=k*tau/12
      g.pipe(lead,radial(a,.328,h+.039),radial(a,.164,h+.129),.017,6)
      g.beam(casing,radial(a,.362,.107),radial(a,.278,.334),.053,.04)
    }
    arc(g,blue,[0,.494,0],.398,.04,.063,-1.121,.729,11)
    patina(job,p,.427,.383,.37,.387,n,-.661,1.881,.832,saltRime)
    for(const s of signs)fastener(g,[s*.329,.072,.207],.029,true)
  }
}

// Each heated bed is independently removable from the pair of return
// tubes. The exposed bends keep an air gap beneath the planting deck.
function forage(job:Job,p:V,r:number,h:number,id:number) {
  const {g,m,fine}=job
  const n=fine?18:9
  g.pipe(casing,add(p,[0,.163,0]),add(p,[0,h-.081,0]),.079,9)
  g.turn(blue,p,[[h-.286,.034],[h-.241,.153],[h-.158,.789*r],
    [h-.092,r],[h-.037,r],[h-.014,.946*r],[h-.031,.783*r]],n,vertical)
  g.band(m.panel,p,h-.087,h-.023,r+.013,r-.043,.008,n,vertical)
  g.band(loam,p,h-.092,h,.89*r,0,0,n,vertical)
  const phase=spiral*id
  for(let j=0;j<7;j++) {
    const t=phase+j*spiral
    const root=add(p,radial(t,r*(j===0?.016:.503),h-.009))
    const rise=.289+.299*noise(t+.211)
    if(j%2===0)herb(job,root,r*.465,t,11,1.38)
    else reed(job,root,r*.958,t,12,.426)
    stalk(job,root,rise,t,.056,j%5!==2)
    if(fine) {
      stalk(job,add(root,[.039,.004,.014]),rise*.539,t+.112,.037,j%4!==3)
      g.pipe(casing,add(p,radial(t,.561*r,h-.202)),add(p,radial(t,.94*r,h-.064)),.026,7)
    }
  }
  if(fine) {
    scatter(job,add(p,[0,h,0]),.741*r,phase,39)
    for(const s of signs) {
      const b=add(p,[s*r*.512,h-.141,.189])
      cord(g,cable,b,add(b,[0,-.121,.047]),add(p,[s*.273,.157,.177]),add(p,[0,.163,.031]),.012)
    }
  }
}

function furnace(job:Job) {
  const {g,fine}=job
  thermalNest(place(job,[-1.439,0,-.033],-.206),1.063,0)
  thermalNest(place(job,[1.398,0,-.161],.18),1.381,1)
  // Copper defrost tubing returns along the outer edges of the two
  // planter brackets, below the line of the lowest nest sleeve.
  for(const s of signs) {
    const x=s*.657
    const h=s<0?.562:.678
    formedTube(g,copper,[[s*1.109,.333,-.069],[x,.421,-.081],[x,.489,-.221],
      [x,h,-.354],[x,h+.031,-.298]],.026,.033,8)
    formedTube(g,blue,[[s*.874,.216,.119],[s*.853,.164,.311],[s*.404,.144,.342],[s*.269,.201,.234]],.024,.048,8)
    if(fine) {
      g.band(blackened,[x,0,-.193],.317,.421,.096,0,.009,12,vertical)
      for(let j=0;j<3;j++) {
        const y=.316+j*.049
        g.band(copper,[x,0,-.188],y,y+.019,.11,.073,.006,10,vertical)
      }
    }
  }
  // A narrow service spine carries the glycol feed and return under
  // three staggered bloom cups. Nest mouths stay clear of the stalks.
  g.band(plate,[0,0,0],0,.141,.278,0,.021,12,vertical)
  for(const s of signs) {
    const z=.173*s-.103
    g.pipe(lead,[-1.291,.224,z],[1.349,.226,z],.071,9)
    g.pipe(copper,[-1.301,.294,z-.017],[1.337,.279,z-.011],.039,8)
    for(const x of [-.838,-.359,.449,.894]) {
      g.pipe(blue,[x,.224,z],[x+.056,.224,z],.089,9)
      if(fine)g.pipe(blackened,[x+.029,.225,z],[x+.041,.224,z],.094,8)
    }
  }
  for(const [i,[x,z,r,h]] of [[-.658,-.169,.372,.727],[0,.247,.404,.489],[.654,-.192,.347,.849]].entries()) {
    const p:V=[x,0,z]
    g.box(casing,[x,.201,-.093],[.161,.167,.547],.03)
    g.box(blackened,[x,.239,z],[.231,.119,.294],.021)
    forage(job,p,r,h,i)
    if(i===1)continue
    const q:V=[x,.221,.153]
    g.box(blue,q,[.291,.188,.222],.021)
    g.box(plate,add(q,[0,0,.114]),[.229,.143,.037],.013)
    for(let k=-2;k<=2;k++)g.box(zinc,add(q,[.042*k,0,.129]),[.023,.106,.033])
    if(fine)stains(job,[x,.193,.263],.211,.067,.611*i,saltRime)
  }
  g.box(frost,[0,.136,.258],[.418,.152,.19],.024)
  tag(job,[0,.137,.354],'B03',.231)
}

const canvas=metal.grit(0x706554)
const lining=metal.grit(0x403936)
const kiln=metal.grit(0x965738)
const slip=metal.grit(0xa47857)
const ring=metal.satin(0x795444)
const crust=metal.grit(0x75513b)
const terracotta=metal.ceramic(0x885639)
const brackish=metal.glass(0x455450)

// The sleeve ends line up along a stepped wall of fired drainpipe.
// Several empty sleeves were plugged with a finer reed bundle. The
// outer edge of each pipe still bears a knife cut through the slip.
function kilnWall(job:Job,x:number) {
  const {g,m,fine}=job
  const n=fine?6:4
  for(let j=0;j<4;j++) {
    const count=n-j
    for(let i=0;i<count;i++) {
      const r=fine?.132:.177
      const spacing=fine?.271:.371
      const h=.478+(fine?.229:.249)*j
      const seed=j*.796+i*1.153
      const p:V=[x+spacing*(i-(count-1)/2),h,-.056-.022*j+.028*noise(seed)]
      const tone=tint(j%2?kiln:clay,.831+.274*noise(i*4.18+j))
      g.turn(tone,p,[[-.401,0],[-.401,r],[.046,r],[.078,r*.944],
        [.091,r*.713],[.053,r*.637],[.023,r*.628],[.022,0]],fine?12:7,forward)
      if(fine&&(j+i*3)%5===0) {
        for(let k=0;k<3;k++) {
          const a=tau*k/3+seed
          const at=add(p,[r*.29*Math.sin(a),r*.291*Math.cos(a),.044])
          nestingTube(job,at,r*.257,a,.036)
        }
      } else nestingTube(job,add(p,[0,0,.042]),r*.626,i+.667*j,.037)
      if(fine) {
        const y=r*.812
        g.turn(i%2?slip:tone,p,[[.059,r*.913],[.064,r*.984],[.077,r*.981],
          [.079,r*.896]],10,forward,0,tau,true)
        g.pipe(core,add(p,[.005,y,.081]),add(p,[-.022,y-.014,.098]),.007,6)
      }
    }
  }
  g.box(tar,[x,.441,-.468],[1.869,.214,.089])
  for(let i=0;i<3;i++) {
    const y=.721+i*.221
    g.box(lead,[x,y,-.49],[1.551-.231*i,.083,.091])
  }
  for(const s of signs) {
    const u=x+.899*s
    g.beam(m.frame,[u,.301,-.442],[x+.364*s,1.346,-.472],.09,.07)
    g.beam(ring,[u,.293,.219],[x+.554*s,1.107,-.46],.048,.061)
    g.box(oxide,[u,.368,.197],[.099,.157,.112],.014)
    if(fine)fastener(g,[u,.379,.253],.027)
  }
  g.box(oxide,[x,1.342,-.468],[.948,.069,.119])
}

function awning(job:Job,x:number) {
  const {g,m,fine}=job
  const corner=(u:number,z:number):V=>{
    const drop=.123*u*u-.043*u
    return [x+.943*u,1.469-drop-.082*(z+.513),z]
  }
  for(const d of signs) {
    const z=d<0?-.492:.193
    const n=fine?12:6
    for(let i=0;i<n;i++)g.pipe(lead,corner(i*2/n-1,z),corner((i+1)*2/n-1,z),.024,7)
    const t=d*.526
    g.beam(lead,[x+.333*d,1.343,-.494],corner(t,.229),.068,.083)
    g.pipe(zinc,corner(t,-.508),corner(t,.273),.029,7)
  }
  // Each gored panel dips below the cord between adjacent battens.
  // The last two replacements came from a darker piece of sailcloth.
  const count=7
  for(let j=0;j<count;j++) {
    const lo=2*j/count-1,hi=lo+2/count
    const rows=Array.from({length:5},(_,i)=>{
      const u=lo+(hi-lo)*i/4
      const rise=.031-.036*Math.sin(i*Math.PI/4)
      const lift=(z:number)=>add(corner(u,z),[0,rise,0])
      const dx=.043-.246*u-.391*Math.cos(i*Math.PI/4)
      const n=unit(cross(Z,[.943,dx,0]))
      return {a:lift(-.596-.019*noise(j+.41)),b:lift(.299+.019*Math.sin(3*u)+.021*noise(j+.812)),n}
    })
    fold(g,tint(j<2?m.inlay:canvas,.886+.16*noise(j)),lining,rows,.018)
    if(fine) {
      const p=corner(lo,.294)
      g.pipe(cable,corner(lo,-.59),p,.012,6)
      cord(g,fibre,p,add(p,[.082,-.079,.011]),add(p,[.178,-.089,0]),corner(hi,.292),.007,6)
    }
  }
  if(fine)for(const s of signs) {
    const end=corner(s,.282)
    g.pipe(ring,corner(s,-.576),end,.024,7)
    cord(g,fibre,end,add(end,[.068*s,-.354,.06]),[x+.943*s,.648,.306],[x+.899*s,.348,.208],.014)
  }
}

function sandstone(job:Job) {
  const {g,fine}=job
  const centre=.829
  // Stack the fired units on a shallow stone raft at the upper end
  // of a dry wash. The irrigation shoe is buried at the change of grade.
  slab(g,basalt,[centre,.072,-.116],2.171,.144,1.006,.219)
  slab(g,stratified,[centre,.22,-.143],2.048,.257,.944,.141)
  for(let i=0;i<6;i++) {
    const u=centre+(i-2.5)*.323
    g.box(tint(stone,.823+.234*noise(i)),[u,.223,.322],[.315,.264,.184],.031)
    if(fine)seep(job,[u,.312,.414],.211,.154,.416+i,rust)
  }
  kilnWall(job,centre)
  awning(job,centre)
  // A broken ridge of red shale arrests the wind on the western edge.
  // Tall blooms rise in the sheltered cracks at its foot.
  const ridge:V=[-1.068,0,-.021]
  slab(g,crust,[-1.103,.076,-.023],1.632,.152,1.104,.221)
  slab(g,soil,[-1.075,.173,.007],1.705,.103,1.078,.193)
  const ledges=[[-1.619,.061,.267,1.787,-1.749],[-1.32,-.242,.318,2.143,-.336],
    [-.896,-.29,.349,1.593,.636],[-.614,-.211,.263,1.552,1.545],[-.33,-.16,.199,1.342,2.517]]
  for(const [j,[x,z,r,h,angle]] of ledges.entries()) {
    outcrop(job,[x,.14,z],r,h,angle,tint(j%3?clay:stone,.782+.24*noise(angle)))
    const q:V=[x,.214,z+.29]
    herb(job,q,.224,angle,17,1.463)
    reed(job,q,.526,angle,16,.33)
    stalk(job,q,.617+.326*noise(angle),angle,.082,j!==3)
    if(fine) {
      const p=add(q,[.093,0,.016])
      stalk(job,p,.456+.27*noise(angle+.24),angle+1.318,.069)
      reed(job,p,.357,angle+.217,10)
    }
  }
  for(let k=0;k<10;k++) {
    const x=-1.754+.163*k
    const p:V=[x,.198,.426+.027*Math.cos(k)]
    const t=k*spiral
    shard(job,p,.163+.096*noise(t),t,k%2?boulder:kiln,.771)
    if(k%2===1)herb(job,p,.166,t,13,1.23)
    if(fine)stalk(job,p,.269+.297*noise(k+.09),t,.067,k%3!==0)
  }
  g.pipe(oxide,add(ridge,[-.531,.17,.34]),[1.733,.182,.422],.041,9)
  drinker(job)
  if(fine) {
    for(let j=0;j<4;j++)scatter(job,[-1.594+.352*j,.2245,.021],.181,1.717*j,28)
    g.box(iron,[1.771,.239,.391],[.194,.134,.074],.019)
    tag(job,[1.771,.243,.426],'C03',.149)
  }
}

// Bees land on exposed grit along the broken ceramic drinking channel.
// Rusted saddles support the two original sections and the steel patch.
function drinker(job:Job) {
  const {g,fine}=job
  const origin:V=[.61,.217,.529]
  for(const [i,[a,b,r]] of [[-.853,.031,.129],[.004,.729,.138],[-.024,.081,.144]].entries()) {
    const count=fine?15:8
    const rows=Array.from({length:count+1},(_,j)=>{
      const t=Math.PI*(j/count-.5)
      const n:V=[0,Math.cos(t),-Math.sin(t)]
      const p=(x:number):V=>add(origin,[x,.0041*i-r*n[1],-r*n[2]])
      return {a:p(a),b:p(b),n}
    })
    fold(g,i===2?ring:i===0?terracotta:clay,i===2?lead:stone,rows,.019)
  }
  g.box(brackish,[.543,.153,.529],[1.529,.043,.251],.013)
  for(const x of [-.224,.171,.938,1.311]) {
    slab(g,basalt,[x,.054,.55],.112,.108,.191,.024)
    g.box(lead,[x,.095,.538],[.072,.093,.312],.013)
    for(const s of signs) {
      g.beam(iron,[x,.123,.53+.124*s],[x,.235,.53+.148*s],.038,.044)
    }
    g.pipe(oxide,[x,.119,.642],[x,.119,.707],.027,7)
  }
  for(const x of [-.224,1.315])g.box(terracotta,[x,.175,.528],[.049,.147,.273],.021)
  for(let j=0;j<12;j++) {
    const x=-.131+.124*j
    const a=j*spiral
    const p:V=[x,.163,.532+.053*Math.cos(a)]
    shard(job,p,.036+.062*noise(j+.27),a,j%2?boulder:wet,.723)
    if(fine)shard(job,add(p,[.039,.01,-.036]),.036,a-.44,stone,.693)
    if(j===2||j===9||j===10)herb(job,p,.129,a,9,.827)
  }
  const p:V=[1.593,0,.55]
  g.band(basalt,p,0,.089,.153,0,.011,9,vertical)
  g.turn(clay,p,[[.067,.147],[.211,.181],[.287,.148],[.273,.121]],10,vertical)
  g.band(loam,p,.239,.27,.144,0,0,10,vertical)
  herb(job,add(p,[0,.261,0]),.162,.91,13,.762)
}

export function bank(job:Job) {
  if(job.ice)furnace(job)
  else if(job.dry)sandstone(job)
  else timberBed(job)
}
