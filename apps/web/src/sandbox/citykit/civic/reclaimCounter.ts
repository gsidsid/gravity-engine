// A public pledge desk. +Z faces the claimant. The separate scale,
// carrier and lot case all land on a single surveyed, uninterrupted face.
import { type Coating, type V, X, Y, Z, tau } from '../../vessel/geometry'
import { formedTube, metal } from '../../port/metalwork'
import { type Job, forward, place, signs, slab, socket, street, vertical } from './fabrication.ts'
import { blackened, cable, chalk, cord, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { handwheel, spigot } from './millwork.ts'
import { noise, rust, scar, seep, strike } from './wear.ts'
import { bench } from '../market/craft.ts'
import { letters } from '../market/signs.ts'
import { bezel, capHook, latch, plate, vent } from '../market/fabrication.ts'

const counterHeight=.766
const iron=metal.satin(0x525452),bronze=metal.turned(0x8f7551),green=metal.enamel(0x304841)
const primer=metal.enamel(0x753c31),ink=metal.grit(0x1e2526),paper=metal.grit(0xb3a88f)
const steel=metal.satin(0x747a77),oxblood=metal.enamel(0x64382d),plating=metal.grit(0x575451)
const fittings=({w,theme,fine}:Job)=>bench(w,theme,fine)

// A torn redemption strip over an older label. The unbroken barcode is
// on the retained half. Raised corners return into the steel substrate.
function claim(job:Job,p:V,id:string,width=.242){
  const {g,fine}=job,[x,y,z]=p,b=fittings(job)
  g.box(ink,[x,y,z+.001],[width,.094,.009],.003)
  g.box(tint(paper,.867),[x,y,z+.006],[width-.009,.079,.004])
  letters(b,id,[x-width*.114,y,z+.0095],Math.min(.043,width*.182),ink)
  if(!fine)return
  for(let i=0;i<8;i++)g.box(blackened,[x+width*(.219+.027*i),y,z+.008],[width*(i%3?.009:.018),.047,.002])
  for(let i=0;i<4;i++){
    const u=x+width*(i*.086-.401)
    g.face([[u,y-.036,z+.007],[u+.013,y-.042,z+.011],[u+.018,y-.055-.012*noise(i+x),z+.019]],paper,Z)
  }
}

// Hinge pin captured by two lugs. The padlock body is recessed so the
// shackle, staple and key barrel remain readable from the public side.
function staple(job:Job,[x,y,z]:V,stock:Coating){
  const {g,fine,steps}=job
  g.box(iron,[x,y+.041,z+.009],[.092,.15,.029],.011)
  for(const s of signs){
    const u=x+s*.031
    g.box(zinc,[u,y+.069,z+.027],[.017,.061,.037],.003)
    if(fine)fastener(g,[u,y+.105,z+.0235],.007)
  }
  g.pipe(steel,[x-.048,y+.071,z+.044],[x+.048,y+.071,z+.044],.013,steps)
  formedTube(g,zinc,[[x,y+.023,z+.029],[x,y+.108,z+.029],[x,y+.108,z+.093],[x,y+.011,z+.093]],.011,.027,fine?8:6)
  g.box(stock,[x,y-.012,z+.069],[.128,.112,.086],.014)
  g.band(blackened,[x,y-.016,z+.11],-.003,.014,.034,0,.003,steps,forward)
  g.box(rubber,[x,y-.018,z+.125],[.008,.033,.006])
  strike(job,[x+.041,y-.019,z+.112],.034,.067,14)
}

function hinge({g,fine,steps}:Job,[x,y,z]:V){
  g.pipe(blackened,[x,y-.126,z+.027],[x,y+.137,z+.027],.018,steps)
  for(const s of signs){
    const h=y+s*.077
    g.box(iron,[x,h,z],[.107,.083,.052],.011)
    g.pipe(zinc,[x,h-.046,z+.026],[x,h+.047,z+.026],.029,steps)
    if(fine)for(const t of signs)fastener(g,[x+t*.039,h,z+.026],.009)
  }
}

// All three wear plates are flush. Partition the top face itself so
// the scale, cradle and case cannot rock on a raised decal or trim.
// The joints sit in the gaps between the side clearance envelopes.
function bearingFace(job:Job,finish:Coating,cut:number){
  const {g,m,ice,dry}=job
  const a=2.074,d=.8005,u=1.98,r=.617,base=counterHeight-.062
  type P=[number,number]
  const rim:P[]=[[-a,-d+cut],[-a+cut,-d],[a-cut,-d],[a,-d+cut],
    [a,d-cut],[a-cut,d],[-a+cut,d],[-a,d-cut]]
  const lower=rim.map(([x,z]):V=>[x,base,z])
  const face=(stock:Coating,poly:P[])=>g.face(poly.map(([x,z]):V=>[x,counterHeight,z]),stock,Y)
  const panel=(l:number,h:number,z:number,end:number,coat:Coating)=>face(coat,[[l,z],[h,z],[h,end],[l,end]])
  g.face(lower,finish,[0,-1,0])
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length,[x,z]=rim[i],[v,s]=rim[j]
    g.face([lower[i],lower[j],[v,counterHeight,s],[x,counterHeight,z]],finish,[s-z,0,x-v])
  }
  face(finish,[rim[0],rim[1],rim[2],rim[3],[a,-r],[-a,-r]])
  face(finish,[rim[4],rim[5],rim[6],rim[7],[-a,r],[a,r]])
  panel(-a,-u,-r,r,finish)
  panel(u,a,-r,r,finish)
  const lane=dry?oxide:ice?m.inlay:bronze
  const bands:[number,number,Coating][]=[
    [-u,-1.025,dry?rust:ice?tint(m.panel,.731):tint(steel,.774)],
    [-1.025,-.998,lane],
    [-.998,.013,dry?tint(plating,.87):ice?tint(m.frame,1.164):tint(green,1.048)],
    [.013,.042,lane],
    [.042,u,dry?tint(oxide,.681):ice?tint(m.panel,.824):blackened],
  ]
  for(const [l,h,coat] of bands){
    if(h-l<.1)panel(l,h,-r,r,coat)
    else{
      panel(l,l+.009,-r,r,rubber)
      panel(h-.009,h,-r,r,rubber)
      panel(l+.009,h-.009,-r,-r+.011,rubber)
      panel(l+.009,h-.009,r-.011,r,rubber)
      panel(l+.009,h-.009,-r+.011,r-.011,coat)
    }
  }
}

function top(job:Job,finish:Coating,cut:number){
  const {g,m,fine}=job
  // A clipped sheet wrapping a continuous bearing plate. All trim,
  // etching and wear stay below the top datum, including on the corners.
  slab(g,blackened,[0,.642,0],4.058,.102,1.497,cut+.027)
  slab(g,m.seam,[0,.697,0],4.094,.036,1.534,cut+.019)
  bearingFace(job,finish,cut)
  for(const s of signs){
    const w=4.095-2*cut
    g.box(steel,[0,.691,s*.776],[w,.076,.069],.011)
    g.box(m.frame,[0,.676,s*.807],[w-.049,.019,.018],.004)
    g.box(tint(m.trim,.717),[s*2.063,.677,0],[.073,.097,1.521-cut*2],.013)
    if(fine)scar(job,[s*2.0995,.704,0],[0,0,-s],[0,-1,0],1.18-cut*2,.037,s+4,rust,18)
  }
  if(fine){
    for(let j=-6;j<=6;j++)fastener(g,[j*.29,.706,.8105],.009)
    scar(job,[.041,.748,.8005],X,[0,-1,0],3.484,.018,6,plating,72)
    scar(job,[-1.217,.719,.8105],X,[0,-1,0],.913,.023,48,rust,31)
  }
}

// Operator face. A hinged steel count drawer runs above a deeper returns
// drawer, with a thumb stop alongside the key. Each is sized to its bay.
function drawers(job:Job,x:number,z:number,w:number,id:string,finish:Coating){
  const {g,fine}=job,b=fittings(job)
  g.box(blackened,[x,.357,z-.009],[w,.517,.047],.011)
  for(let i=0;i<2;i++){
    const y=.244+i*.241
    plate(b,[x,y,z+.033],w-.045,.222,.052,tint(finish,1-i*.117),.026)
    capHook(b,[x-.029,y+.012,z+.057],w*.328,.069)
    claim(job,[x-w*.34,y+.017,z+.059],id+(i+1),w*.207)
    if(fine){
      g.pipe(iron,[x+w*.39,y,z+.054],[x+w*.39,y,z+.077],.032,9)
      g.box(rubber,[x+w*.39,y,z+.077],[.009,.038,.006])
      seep(job,[x-.057,y-.028,z+.059],w*.44,.064,17+i*23)
    }
  }
}

// The Alpine desk is built around the recovered strongbox from a rail
// collection office. The central drop passes behind a dogged shutter.
function strongbox(job:Job){
  const {g,m,fine,steps}=job,b=fittings(job)
  top(job,tint(steel,.811),.067)
  slab(g,blackened,[0,.052,0],3.864,.104,1.372,.034)
  slab(g,iron,[0,.129,.008],3.959,.097,1.398,.071)
  g.box(tint(green,.729),[0,.386,.004],[3.923,.483,1.301],.029)
  for(const s of signs){
    const u=1.912*s
    g.box(iron,[u,.388,.016],[.126,.519,1.375],.022)
    g.box(oxide,[u,.39,.702],[.099,.487,.043],.011)
    for(const y of [.196,.581])fastener(g,[u,y,.7235],.024)
    for(let j=0;j<6;j++){
      const z=-.507+j*.206
      g.box(tint(green,.742+.043*j),[s*1.978,.398,z],[.037,.371,.193],.011)
      if(fine)scar(job,[s*1.9965,.557,z],[0,0,-s],[0,-1,0],.139,.223,33+j,rust)
    }
    formedTube(g,bronze,[[s*1.975,.226,-.454],[s*2.039,.226,-.454],[s*2.039,.226,.446],[s*1.975,.226,.446]],.023,.041,steps)
  }
  const safe:V=[-1.259,.387,.678]
  plate(b,safe,1.094,.461,.071,green,.036)
  bezel(b,[-1.259,.388,.71],.903,.369,.031,iron)
  for(const x of [-1.789,-.712])hinge(job,[x,.377,.701])
  handwheel(job,[-1.489,.384,.782],.104,4)
  const dial:V=[-1.076,.383,.719]
  g.band(blackened,dial,-.014,.031,.132,0,.011,steps*2,forward)
  g.band(bronze,dial,.023,.047,.121,.073,.004,steps*2,forward)
  g.band(iron,dial,.021,.081,.074,0,.009,steps,forward)
  g.box(zinc,[-1.076,.427,.801],[.009,.048,.008])
  if(fine)for(let j=0;j<32;j++){
    const a=tau*j/32
    const point=(r:number):V=>[-1.076+r*Math.sin(a),.383+r*Math.cos(a),.766]
    g.beam(ink,point(j%4?.099:.082),point(.113),.005,.005)
  }
  g.box(rubber,[-.184,.392,.657],[.877,.433,.074],.021)
  plate(b,[-.187,.402,.695],.807,.373,.053,tint(iron,.794),.029)
  g.box(ink,[-.179,.471,.719],[.672,.129,.029],.009)
  letters(b,'CLAIM',[-.188,.473,.735],.082,m.glow)
  g.box(blackened,[-.178,.327,.723],[.584,.067,.033],.005)
  g.beam(zinc,[-.183,.377,.723],[-.183,.353,.773],.014,.623)
  if(fine)for(const s of signs)fastener(g,[-.181+s*.367,.404,.7215],.019)
  const u=1.057
  plate(b,[u,.386,.674],1.539,.454,.073,agedGreen,.042)
  g.box(iron,[u,.383,.712],[1.341,.329,.031],.013)
  g.box(primer,[u,.387,.73],[1.288,.278,.021],.009)
  letters(b,'FORFEIT',[u,.391,.744],.139,paper)
  for(const x of [.373,1.731])staple(job,[x,.364,.728],bronze)
  if(fine){
    seep(job,[u,.506,.7405],1.204,.194,69,tint(oxblood,.764))
    scar(job,[u,.293,.7405],X,[0,-1,0],1.213,.033,14,zinc,27)
    seep(job,[-1.252,.184,.707],.999,.073,21)
  }
  const rear=place(job,[0,0,0],Math.PI)
  for(const [i,x] of [-1.164,0,1.164].entries())drawers(rear,x,.655,1.129,'L'+(i+1),i===1?iron:green)
  // The receipt sorter sits behind the two operator hand-clearance zones.
  g.box(iron,[-1.072,.822,-.585],[1.644,.12,.389],.019)
  g.box(agedGreen,[-1.07,.978,-.708],[1.672,.361,.177],.019)
  for(let j=0;j<5;j++){
    const x=-1.711+j*.318,h=.151+.048*Math.sin(1.86*j)
    g.box(blackened,[x,.923,-.517],[.299,.121,.229],.011)
    g.box(tint(paper,.742+.067*j),[x, .973+h/2,-.508],[.232,h,.02],.003)
    claim(job,[x,.975+h*.538,-.498],'A'+(31+j),.211)
    g.box(bronze,[x,.973,-.454],[.248,.044,.101],.006)
    if(fine)for(const s of signs)fastener(g,[x+.093*s,.972,-.4035],.012)
  }
  formedTube(g,bronze,[[-1.857,.856,-.389],[-1.857,1.031,-.389],[-.273,1.031,-.389],[-.273,.857,-.389]],.017,.057,steps)
}

const agedGreen=tint(green,.83)

// The heated desk is isolated from the slab by a hollow return plinth.
// The left apron carries the service manifold and two independent purges.
function thawBank(job:Job){
  const {g,m,fine,steps}=job,b=fittings(job)
  top(job,tint(m.panel,.857),.183)
  slab(g,rubber,[0,.037,0],3.387,.074,1.127,.133)
  g.loft(m.frame,[[.052,.58,1.762,.123],[.168,.593,1.817,.141],
    [.227,.512,1.716,.123],[.498,.551,1.763,.106],[.648,.728,1.981,.171]],[0,0,0],vertical)
  for(const s of signs){
    const u=s*1.828
    g.box(m.inlay,[u,.346,0],[.247,.546,1.173],.064)
    g.box(m.panel,[u,.373,.031],[.284,.409,1.211],.071)
    g.box(m.frame,[u,.384,.637],[.177,.27,.043],.019)
    g.box(m.signal,[u,.393,.657],[.031,.149,.012],.003)
    formedTube(g,steel,[[u,.386,-.477],[s*2.009,.386,-.477],[s*2.009,.386,.491],[u,.386,.491]],.034,.084,job.steps)
    for(const z of [-.286,.282])g.box(iron,[s*1.997,.378,z],[.091,.167,.087],.016)
    if(fine)scar(job,[s*1.97,.521,.045],[0,0,-s],[0,-1,0],.777,.172,s+5,tint(steel,.846),19)
  }
  g.box(m.inlay,[.422,.393,.564],[2.472,.46,.247],.047)
  for(let j=0;j<3;j++){
    const x=-.391+j*.807,k=j===1?.066:0
    plate(b,[x,.395,.676],.782,.409,.071,rubber,.047)
    if(k)g.box(iron,[x,.377,.727],[.716,.321,.163],.019)
    const z=.758+k
    plate(b,[x,.393,z-.03],.749,.371,.076,tint(m.panel,j===1?.73:.902),.034)
    g.box(m.inlay,[x,.419,z+.009],[.589,.221,.026],.012)
    g.box(blackened,[x-.017,.382,z+.024],[.441,.068,.019],.007)
    g.box(tint(m.trim,.772),[x-.023,.391,z+.028],[.381,.028,.015],.005)
    g.box(j===1?m.glow:m.signal,[x+.226,.477,z+.024],[.047,.069,.014])
    stamp(g,'B'+(j+1),[x-.183,.475,z+.021],.058,chalk)
    if(fine){
      for(const s of signs)fastener(g,[x+s*.319,.394,z+.008],.014)
      seep(job,[x,.307,z+.008],.509,.074,37+4*j,tint(m.panel,.62))
    }
  }
  g.box(blackened,[-1.249,.381,.541],[.801,.431,.299],.059)
  vent(b,[-1.255,.478,.691],.621,.127,steel,4)
  for(const s of signs)spigot(job,[-1.234+s*.139,.312,.693],.078,s<0)
  for(const y of [.164,.231])formedTube(g,tint(m.trim,.781),[
    [-1.557,y,.398],[-1.557,y,.682],[-.898,y,.682],[-.898,y,.462],
  ],.021,.077,steps)
  // A closed air-return bridge warms the intake and the scale's base.
  // Its narrow slots all face forward, clear of the loose carrier.
  const x=-.949
  g.box(m.frame,[x,.81,-.561],[1.742,.096,.408],.024)
  g.box(m.panel,[x,.918,-.579],[1.687,.231,.371],.033)
  g.box(m.inlay,[x,.951,-.396],[1.589,.147,.063],.017)
  g.box(ink,[x-.261,.954,-.364],[.836,.119,.014],.004)
  letters(b,'WARM  12',[x-.261,.957,-.355],.072,m.signal)
  for(let i=0;i<7;i++)g.box(i<5?m.glow:iron,[x+.282+i*.063,.952,-.364],[.027,.069,.013])
  for(const s of signs)formedTube(g,m.trim,[[x+s*.713,1.009,-.561],[x+s*.713,1.142,-.561],
    [x+s*.361,1.142,-.561],[x+s*.361,1.011,-.561]],.031,.054,steps)
  const rear=place(job,[0,0,0],Math.PI)
  for(const u of [-.946,.126])drawers(rear,u,.537,1.042,u<0?'D1':'D2',m.frame)
  const back=fittings(rear)
  rear.g.box(iron,[1.158,.386,.561],[.826,.399,.137],.027)
  vent(back,[1.177,.328,.627],.669,.19,m.trim,6)
  claim(rear,[1.041,.511,.6295],'HX2')
  if(fine){
    latch(back,[1.442,.491,.63])
    cord(g,cable,[-1.137,.366,-.622],[-1.759,.164,-.756],[-1.793,.36,-.611],[-1.71,.523,-.497],.018)
  }
}

// A lockable expanded-steel cage below the auction case. The old sign
// has been reused as a sill, with individually numbered impound bins.
function salvageRack(job:Job){
  const {g,m,steps,fine}=job,b=fittings(job)
  top(job,plating,.112)
  slab(g,iron,[0,.028,0],.671,.056,.973,.054)
  g.box(blackened,[0,.077,.004],[.351,.109,.719],.011)
  for(const u of [-1.893,-.621,.061,1.897]){
    const y=u===.061?.073:.062
    g.box(iron,[u,y,0],[.187,.124,1.264],.017)
    for(const s of signs){
      const z=s*.501
      g.beam(agedRed,[u,.083,z],[u+.057,.637,z+s*.107],.092,.089,.006)
      g.box(oxide,[u,.151,z],[.139,.127,.157],.014)
      if(fine)fastener(g,[u,.153,z+s*.077],.019)
    }
    g.beam(millSteel,[u,.163,-.501],[u+.05,.566,.521],.066,.058)
  }
  for(const s of signs){
    g.box(steel,[0,.15,.529*s],[3.943,.079,.083],.009)
    g.box(iron,[0,.541,.574*s],[3.899,.107,.122],.013)
    g.box(primer,[0,.495,.612*s],[3.864,.084,.054],.009)
  }
  g.box(blackened,[.016,.144,.008],[3.822,.037,1.042],.007)
  g.box(iron,[.951,.353,.021],[1.731,.381,.944],.017)
  for(let j=0;j<4;j++){
    const x=.319+j*.426
    g.box(tint(j%2?oxide:m.inlay,.812+.081*j),[x,.337,.309],[.403,.347,.596],.019)
    g.box(steel,[x,.457,.328],[.411,.073,.612],.008)
    for(const s of signs)g.box(rubber,[x+s*.138,.353,.614],[.037,.312,.051],.006)
    claim(job,[x,.343,.6065],'P'+(31+j),.193)
  }
  // Diagonal grille with two independent wire layers, pin hinges and
  // a brass padlock capturing the hasp on the centre rail.
  const u=.975,w=1.711,h=.348
  g.box(iron,[u,.147,.657],[w+.114,.062,.077],.009)
  g.box(blackened,[u,.554,.668],[w+.088,.074,.081],.014)
  for(const s of signs){
    g.box(iron,[u+w*.5*s,.344,.662],[.052,.418,.097],.011)
    const pitch=fine?.107:.191
    for(let j=0;j*pitch<w+h;j++){
      const start=-.5*w-h+j*pitch+.042
      const a=Math.max(0,-w/2-start),v=Math.min(h,w/2-start)
      if(v-a<.016)continue
      const point=(t:number):V=>[u+start+t,.347+s*(t-h/2),.664+s*.007]
      g.beam(tint(zinc,.647),point(a),point(v),.012,.016)
    }
  }
  hinge(job,[1.821,.358,.69])
  g.box(iron,[.146,.362,.694],[.229,.231,.052],.009)
  staple(job,[.154,.349,.718],bronze)
  g.box(agedRed,[-1.277,.349,.014],[1.117,.414,1.098],.031)
  plate(b,[-1.276,.355,.594],1.061,.366,.084,blackened,.027)
  g.box(primer,[-1.273,.388,.642],[.911,.161,.027],.008)
  letters(b,'RECLAIM',[-1.266,.391,.659],.111,paper)
  capHook(b,[-1.269,.264,.635],.422,.091)
  if(fine){
    seep(job,[-1.263,.448,.6555],.757,.107,17,tint(oxblood,.845))
    scar(job,[.717,.552,.7085],X,[0,-1,0],1.012,.018,39,oxide,27)
  }
  // Ratchet and a hanging return lead in the open central bay.
  g.box(m.frame,[-.273,.377,.452],[.518,.398,.267],.027)
  spigot(job,[-.377,.397,.591],.087,false)
  spigot(job,[-.153,.398,.591],.081)
  cord(g,cable,[-.365,.393,.632],[-.409,-.001,.817],[-.172,.084,.715],[-.157,.398,.656],.018,14)
  const rear=place(job,[0,0,0],Math.PI)
  drawers(rear,1.271,.539,1.011,'R2',primer)
  rear.g.box(agedRed,[-.957,.346,.478],[1.712,.357,.209],.019)
  for(const x of [-1.351,-.542]){
    vent(fittings(rear),[x,.343,.579],.637,.179,iron,4)
    latch(fittings(rear),[x+.274,.327,.585])
  }
  // Redeemed items leave past the ticket spindle on the operator side.
  g.box(agedRed,[-.638,.816,-.534],[.756,.109,.374],.021)
  g.box(iron,[-.631,.921,-.541],[.618,.173,.317],.022)
  g.pipe(bronze,[-1.148,.985,-.534],[-.177,.985,-.534],.037,steps)
  for(const x of [-1.063,-.92]){
    g.band(paper,[x,.985,-.534],-.056,.056,.153,.028,.003,steps*2)
    g.band(oxide,[x,.985,-.534],.048,.069,.161,.027,.007,steps)
  }
  g.box(blackened,[-.522,.988,-.409],[.441,.214,.112],.009)
  g.box(steel,[-.519,1.021,-.346],[.373,.049,.039],.007)
  claim(job,[-.52,.939,-.353],'R21')
}
const agedRed=tint(oxblood,.748),millSteel=tint(steel,.702)

export const reclaimCounter=street('reclaim-counter',[4.21,1.72,1.23],
  'Face the secured holds toward the claim queue. Keep clerk access at the rear and the balance, carrier and lot case on their own flat bearings.',
  [.46,.89,1.41,.36],
  job=>{
    if(job.ice)thawBank(job)
    else if(job.dry)salvageRack(job)
    else strongbox(job)
  },
  socket('anchor',[0,0,0]),
  socket('balance',[-1.561,counterHeight,.197],Y),
  socket('capsule',[-.495,counterHeight,.162],Y),
  socket('lot',[1.061,counterHeight,-.031],Y),
)
