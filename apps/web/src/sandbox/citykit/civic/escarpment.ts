import { formedTube, metal, milled } from '../../port/metalwork'
import { type Coating, type V, add, tau, Y } from '../../vessel/geometry'
import { type Job, arc, place, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, rubber, tint, zinc } from './joinery.ts'
import { fern, herb, leaf, loam, reed, scatter, shard, soil, spiral, stalk, wetStone } from './botany.ts'
import { outcrop } from './decay.ts'
import { noise, stepWear } from './wear.ts'
import { patina, peatStain, saltRime, stains } from './mineral.ts'
import { dial, handwheel, spigot, tag } from './millwork.ts'

const basalt=metal.grit(0x494744)
const footing=metal.grit(0x625e54)
const plate=metal.satin(0x44494a)
const iron=metal.satin(0x535a5a)
const steel=metal.satin(0x727976)
const bark=metal.grit(0x493d30)
const cedar=metal.grit(0x604d38)
const end=metal.grit(0x8e7456)
const moss=metal.grit(0x485235)
const sedge=metal.grit(0x676843)
const shale=metal.grit(0x575248)
const patch=metal.enamel(0x394b44)

// The load on the original cut rests on three split-chestnut crib walls.
// Through bolts and flitch plates hold the heads of the timber against
// hoop iron. The joints in each lift stagger across the weep channels.
function crib(job:Job) {
  const {g,fine}=job
  slab(g,basalt,[-.021,.056,-.044],3.137,.112,1.626,.171)
  for(let i=0;i<3;i++) {
    const z=.486-.493*i
    const y=.119+.369*i
    const h=y+.35
    const width=3.039-.166*i
    const offset=i===1?.137:-.017
    const root:V=[offset,0,z]
    g.loft(shale,[[.068+.005*i,.267,width*.5,.029],[h-.232,.249,width*.47,.064],
      [h-.204,.239,width*.48,.06],[h-.064,.214,width*.466,.071]],root,vertical)
    slab(g,loam,[offset,h-.081,z-.018],width*.936,.156,.423,.078)
    g.box(bark,[offset,h-.188,z+.206],[width*.944,.331,.147],.037)
    const n=i===2?14:16
    const pitch=width*.884/n
    for(let j=0;j<n;j++) {
      const f=j*1.761+i*3.697
      const x=offset+(j+.5-n*.5)*pitch
      const u=.051*(noise(f+.196)-.5)
      const r=.521*pitch
      const y1=h-.352-.092*noise(f+3.14)
      const y2=h-.012+.056*noise(f+1.391)
      const p:V=[x,y1,z+.291],q:V=[x+u,y2,z+.239]
      const m=tint(j%4===1?bark:cedar,.739+.431*noise(f+1.49))
      g.pipe(m,p,q,r,9,r*.943)
      g.pipe(end,add(q,[0,-.027,0]),add(q,[0,.008,0]),.797*r,10)
      if(!fine)continue
      g.band(bark,q,.006,.009,r*.631,r*.547,0,9,vertical)
      for(let k=-1;k<=1;k++) {
        const a=.689*k+.073*Math.sin(j)
        const start=add(p,radial(a,.927*r,.023))
        const m=add([x+.49*u,y1+.17,z+.27],radial(a+.11,.996*r))
        const tip=add(q,radial(a-.073,.879*r,-.023))
        g.pipe(k===1?cedar:bark,start,m,.009,6,.006)
        g.pipe(bark,m,tip,.0061,6,.004)
      }
    }
    for(const d of signs) {
      const x=offset+d*width*.452
      g.beam(cedar,[x,.083,z+.247],[x-.067*d,h+.094,z+.191],.138,.157,.016)
      g.beam(iron,[x,.097,z+.197],[x+.013*d,h+.017,z-.208],.083,.074,.013)
      g.box(plate,[x-.022*d,h-.154,z+.253],[.179,.419,.194],.033)
      g.box(iron,[x-.013*d,h-.152,z+.358],[.142,.344,.049],.009)
      for(const k of [h-.263,h-.046]) {
        g.pipe(zinc,[x-.011*d,k,z+.311],[x-.011*d,k,z+.401],.029,8)
        if(fine)fastener(g,[x-.011*d,k,z+.401],.018)
      }
      stains(job,[x-.013*d,h-.016,z+.3825],.109,.279,4.26*d+i)
      if(i===2) {
        const foot:V=[x+.012*d,.113,z-.013]
        g.beam(bark,foot,[x-.037*d,h-.071,z-.072],.163,.236,.021)
        for(const k of [.229,.641,.918]) {
          const xx=x+(.014-.057*k)*d
          g.box(plate,[xx,k,z-.043],[.214,.068,.272],.013)
          if(fine) {
            const end=place(job,[xx,0,z-.043],d*Math.PI/2)
            fastener(end.g,[0,k,.107],.018)
          }
        }
      }
      if(fine) {
        const end=place(job,[x,0,z],d*Math.PI/2)
        g.box(iron,[x+.023*d,h-.133,z-.142],[.116,.114,.207],.018)
        tag(end,[d*.142,h-.133,.081],'A'+(i+1),.14)
      }
    }
    // Two tension ties run clear of the root shelf. Silt deposits
    // gather under the leading edge of the lowest straps.
    for(const v of [.043,.264]) {
      const z1=z+(v>.2?.344:.337)
      g.pipe(iron,[offset-width*.463,h-v,z1],[offset+width*.464,h-v,z1],.019,9)
      for(let k=1;k<=4;k++) {
        const x=offset+width*.174*(k-2.5)
        g.box(k===2?patch:plate,[x,h-v,z1],[.107,.083,.066],.014)
        if(fine)fastener(g,[x,h-v,z1+.033],.014)
      }
    }
    for(let j=0;j<7;j++) {
      const phase=i*3.947+j*1.731
      const x=offset+width*.116*(j-3)+.036*Math.cos(phase)
      const p:V=[x,h-.019,z+.031*Math.sin(phase)]
      if(i===1&&j===4) {
        outcrop(job,p,.177,.921,phase,wetStone)
        continue
      }
      if(j%3===2)stalk(job,p,.299+.108*noise(phase),phase,.027,false)
      if(j%3===1)reed(job,p,.217+.176*noise(phase*1.75),phase,14,.377)
      else for(let k=0;k<(fine?4:2);k++)fern(job,p,.184+.094*noise(phase+k),.214+.244*noise(phase+.392),phase+k*spiral)
      if(fine) {
        scatter(job,[x,h-.003,z],.133,phase,14)
        for(let k=0;k<7;k++) {
          const a=phase+k*spiral
          const q=add(p,radial(a,.086+.069*noise(a),.081+.096*noise(a+.72)))
          leaf(job,p,q,.019+k*.0021,k%3===0?sedge:moss,soil,a,.059,6,.097)
        }
      }
    }
  }
  // Side entry standpipe rests on its own foundation at the original
  // anchor point. Branch lines run above, away from the roots.
  for(const s of signs) {
    const x=s*.741
    g.box(plate,[x,.637,-.681],[.159,1.189,.178],.031)
    g.beam(iron,[x,.119,-.671],[x,.763,.029],.068,.087)
    g.pipe(oxide,[x,1.019,-.681],[x,1.339,-.681],.036,9)
    g.pipe(iron,[x,1.304,-.694],[x,1.303,-.361],.031,8)
  }
  g.pipe(plate,[-1.191,1.304,-.362],[1.217,1.304,-.362],.026,10)
  for(let i=0;i<7;i++) {
    const x=(i-3)*.374
    g.pipe(oxide,[x,1.314,-.362],[x,1.249,-.363],.024,8,.019)
    if(fine)g.pipe(rubber,[x,1.257,-.363],[x,1.23,-.363],.011,6)
  }
  const x=-1.217
  slab(g,footing,[x,.137,.655],.467,.184,.473,.083)
  g.pipe(plate,[x,.193,.704],[x,.679,.719],.064,10)
  g.box(iron,[x,.493,.714],[.213,.146,.169],.024)
  g.pipe(oxide,[x,.528,.746],[x,.528,.851],.037,7)
  handwheel(job,[x,.528,.853],.126)
  formedTube(g,oxide,[[x,.623,.71],[-1.46,.624,.686],[-1.491,.638,-.412],
    [-1.441,1.284,-.352],[-1.147,1.304,-.362]],.023,.091,8)
  if(fine) {
    for(const d of signs)fastener(g,[x+.149*d,.229,.772],.021,true)
    stains(job,[x,.217,.8915],.273,.139,1.641,peatStain)
    stepWear(job,[x,.229,.782],.232,.091,.416)
    tag(job,[x,.161,.889],'F3',.196)
  }
}

const enamel=metal.enamel(0x586c70)
const marine=metal.enamel(0x415964)
const ceramic=metal.ceramic(0x7b8079)
const bone=metal.satin(0x878a86)
const brine=metal.grit(0x564e46)
const graphite=metal.carbon(0x33393b)

// The growing plates lift off a pair of triangular carriers to expose the
// return manifold. Each crescent widens farther down the wall, preserving
// light on its lower neighbour and admitting a hand between the plates.
function freezeWall(job:Job) {
  const {g,m,fine}=job
  const z0=-1.671
  for(const s of signs) {
    const x=s*.741
    slab(g,plate,[x,.069,-.042],.349,.138,1.737,.094)
    slab(g,iron,[x,.139,-.671],.433,.137,.453,.059)
    g.box(graphite,[x,.67,-.637],[.187,1.183,.182],.036)
    g.box(enamel,[x,.741,-.637],[.143,.791,.251],.027)
    g.beam(iron,[x,.131,.603],[x,1.211,-.686],.164,.149,.018)
    g.beam(plate,[x,.19,.218],[x,.691,-.623],.081,.099,.009)
    g.pipe(steel,[x+.057*s,.144,.219],[x+.056*s,.782,-.202],.037,10)
    g.pipe(marine,[x+.058*s,.133,.242],[x+.059*s,.429,.025],.062,9)
    g.box(plate,[x,.238,.56],[.217,.259,.377],.041)
    g.box(blackened,[x,.251,.722],[.17,.144,.11],.019)
    spigot(job,[x,.254,.771],.064)
    for(let j=0;j<4;j++) {
      const h=.293+.244*j
      g.box(iron,[x,h,-.626],[.241,.069,.266],.013)
      if(fine) {
        for(const t of signs)fastener(g,[x+t*.082,h,-.493],.013)
        g.box(bone,[x+.121*s,h,-.641],[.022,.029,.157],.007)
      }
    }
    if(fine) {
      stains(job,[x,.287,.777],.12,.084,s*.391,saltRime)
      stepWear(job,[x,.138,.759],.168,.095,s*4.621)
    }
  }
  g.pipe(graphite,[-.929,.103,-.35],[.931,.103,-.35],.082,11)
  g.pipe(steel,[-.947,1.166,-.693],[.939,1.166,-.693],.061,13)
  const core:V=[-.127,0,-.693]
  g.band(plate,core,0,.198,.223,0,.039,12,vertical)
  g.band(blackened,core,.132,1.489,.142,0,.019,14,vertical)
  g.band(marine,core,1.237,1.553,.186,0,.047,13,vertical)
  g.band(steel,core,1.48,1.579,.196,.107,.016,13,vertical)
  for(let j=0;j<4;j++) {
    const y=.358+.249*j
    g.band(enamel,core,y,y+.139,.193,.117,.021,11,vertical)
    if(fine)g.band(oxide,core,y+.023,y+.044,.201,.176,.004,12,vertical)
  }
  // Heat exchanger and sacrificial salt skirt.
  milled(g,enamel,[-.141,.439,-.481],.529,.641,.327,.057,.018)
  milled(g,plate,[-.13,.477,-.319],.386,.449,.048,.023,.007)
  for(let j=0;j<8;j++)g.box(j===5?iron:graphite,[-.138,.334+.039*j,-.295],[.296,.024,.034],.006)
  if(fine) {
    tag(job,[-.131,.202,-.315],'C2',.244)
    patina(job,core,1.469,.186,1.267,.186,13,-.301,4.941,.46,saltRime)
  }
  for(let i=0;i<3;i++) {
    const r=[2.188,1.711,1.224][i]
    const t=[.643,.771,.841][i]
    const h=.483+.399*i
    // Rear radius ends must stay inside the survey line at −Z.
    const a=i===2?.711:t
    const n=fine?24:13
    const ring=(stock:Coating,delta:number,d:number,y:number,height:number,b:number)=>
      arc(g,stock,[0,y,z0],r+delta,d,height,-b,b,n)
    ring(i===1?marine:enamel,0,.416,h-.176,.319,a)
    ring(graphite,-.026,.321,h-.319,.127,a-.01)
    ring(iron,-.002,.451,h-.094,.071,a+.006)
    ring(brine,0,.369,h-.018,.049,a-.028)
    ring(steel,.209,.043,h-.012,.058,a+.011)
    // The rolled edge hides the heater return but leaves the tray free.
    ring(oxide,.218,.037,h-.247,.039,a-.014)
    ring(iron,.213,.041,h-.301,.036,a-.021)
    for(const s of signs) {
      const stop=place(job,[0,0,z0],s*a)
      stop.g.box(plate,[0,h-.151,r],[.076,.401,.457],.026)
      stop.g.box(ceramic,[0,h-.053,r+.026],[.104,.131,.493],.021)
      if(fine) {
        fastener(stop.g,[0,h-.047,r+.2725],.014)
        fastener(stop.g,[0,h-.202,r+.2285],.016)
        stop.g.box(m.glow,[0,h-.103,r+.281],[.061,.013,.021])
      }
      const x=.67*s
      const y=h-.326
      const z=z0+Math.sqrt(r*r-x*x)
      g.box(iron,[x,y,z],[.256,.144,.427],.033)
      g.beam(plate,[.741*s,y-.064,-.622],[x,y,z],.121,.108,.013)
      g.box(steel,[x,y+.063,z+.139],[.217,.1,.227],.024)
      if(fine) {
        for(const t of signs)fastener(g,[x+.073*t,y+.071,z+.2525],.016)
        cord(g,cable,[x,y,z+.131],[x+.174*s,y-.142,z+.176],
          [x+.173*s,y-.101,z-.258],[.741*s,y+.037,-.558],.022,12)
      }
    }
    const sections=i===0?9:i===1?7:5
    for(let j=0;j<sections;j++) {
      const u=a*(2*(j+.5)/sections-1)
      const face=place(job,[0,0,z0],u)
      const x=face.g
      const y=h-.168
      const z=r+.217
      const surface=j===1?graphite:plate
      x.box(surface,[0,y,z],[.174,.189,.083],.014)
      x.box(j===2?bone:enamel,[0,y,z+.041],[.126,.137,.034],.011)
      x.pipe(bone,[0,y,r+.248],[0,y,r+.291],.036,8)
      if(fine) {
        fastener(x,[0,y,r+.291],.021)
        x.box(m.glow,[0,y+.053,z+.059],[.046,.011,.008])
        stains(face,[.017,y+.047,z+.058],.067,.108,i*2.24+j,saltRime)
      }
      const seed=1.581*j+i*7.31
      for(let k=0;k<(fine?3:2);k++) {
        const off:V=[.08*(k-1),h-.009,r+.063*Math.sin(k*2.781+seed)]
        reed(face,off,.179+.24*noise(seed+k*1.476),seed+k*spiral,13,.368)
      }
      if(i===1&&j===5) {
        milled(x,ceramic,[0,y-.043,z+.049],.257,.183,.061,.032,.013)
        tag(face,[0,y-.046,z+.082],'C3',.151)
        if(fine)stains(face,[-.044,y-.041,z+.0795],.114,.077,3.673)
      }
      if(fine&&j>0&&j<sections-1)scatter(face,[0,h+.0065,r],.106,seed,9)
    }
  }
  // Left-side fill pipe tapers away from the aisle. Same gauge can be
  // read with the upper cradle lifted or seated.
  formedTube(g,plate,[[-1.221,.263,.124],[-1.347,.454,.056],[-1.343,1.076,-.365],
    [-1.127,1.293,-.569],[-.699,1.296,-.573]],.067,.13,10)
  formedTube(g,oxide,[[-1.183,.28,.057],[-1.23,.388,-.06],[-1.221,.977,-.35],
    [-.703,1.18,-.452]],.031,.121,9)
  g.box(enamel,[-1.341,.784,-.173],[.247,.286,.289],.039)
  g.box(plate,[-1.344,.74,-.024],[.219,.139,.064],.018)
  dial(job,[-1.342,.914,.012],.091)
  if(fine) {
    tag(job,[-1.346,.735,.011],'L2',.146)
    stains(job,[-1.345,.799,.008],.165,.116,1.271)
  }
}

const ore=metal.grit(0x734a35)
const ash=metal.grit(0x76624d)
const tailings=metal.grit(0x5f4a3a)
const coal=metal.grit(0x47413a)
const marl=metal.grit(0x705845)
const copper=metal.satin(0x725039)
const clinker=metal.enamel(0x754634)

// Each pocket cuts across several strata. Two different break angles on
// consecutive courses expose the friable edge underneath hard cap rock.
function joint(job:Job,at:V,w:number,d:number,h:number,seed:number) {
  const {g,fine}=job
  const n=fine?11:7
  const sx=w*.562,sz=d*.576
  const dx=.066*Math.sin(seed*1.254)
  const dz=.043*Math.sin(seed*1.724)
  const tilt=.177+.114*Math.cos(seed)
  const cut= Math.min(h*.177,.116)
  const bedding= .243+.337*noise(seed)
  const layers=fine?[[0,.803],[.113,.94],[bedding-.057,1],[bedding,.991],[bedding+.023,.868],
    [bedding+.039,.902],[bedding+.129,.983],[.816,.903],[.914,.814],[1,.724]]:
    [[0,.814],[.141,.99],[bedding,.973],[bedding+.043,.874],[.779,.921],[1,.724]]
  const face=(j:number,t:number,scale:number,k:number):V=>{
    const i=j%n
    const a=tau*i/n+seed
    const offset=.097*Math.cos(seed+i*3.431+t*.478)
    const radius=scale*(.773+.24*noise(i*.641+seed)+.047*noise(seed+i*2.83+k*2.07))
    const x=radius*Math.sin(a+offset)*sx
    const z=radius*Math.cos(a+offset)*sz
    const y=h*t+cut*(.411*Math.cos(a+seed)+1.23*noise(i*.187+seed+k*.111)-.63*t-.379)
    return add(at,[x+dx*t,y+x*tilt*t*.47,z+dz*t])
  }
  const q=add(at,[dx,h-.036,dz])
  for(let j=0;j<n;j++) {
    const a=tau*(j+.5)/n+seed
    const normal=radial(a)
    const material=tint(seed>13?tailings:ore,.762+.361*noise(seed+j*.673))
    let u=face(j,0,layers[0][1],0),v=face(j+1,0,layers[0][1],0)
    for(let k=1;k<layers.length;k++) {
      const [t,r]=layers[k]
      const p=face(j,t,r,k),b=face(j+1,t,r,k)
      const m=fine&&k===4?coal:fine&&k===5?ash:tint(material,.832+.271*noise(seed+k*.491))
      g.face([u,v,b],m,normal)
      g.face([u,b,p],tint(m,.909+.171*noise(seed+k*2+j)),normal)
      u=p
      v=b
    }
    g.face([u,v,q],tint(marl,.829+.247*noise(seed+j*3.91)),Y)
  }
  const r=.363*Math.min(w,d)
  g.band(soil,q,-.138,.032,r,0,.016,9,vertical)
  if(fine) {
    scatter(job,add(q,[0,.032,0]),r*.789,seed,12)
    for(let j=0;j<4;j++) {
      const rock=add(q,radial(j*spiral+seed,r*.916,.019))
      shard(job,rock,.037+.041*noise(j+seed),seed*.893+j,j===1?coal:ash,.623)
    }
  }
  return q
}

// Buried lift anchors disappear into a stepped tailings pile. The deep
// cut down the left side is reserved for the pipe and the flood spill.
function scree(job:Job) {
  const {g,fine}=job
  slab(g,coal,[.046,.067,-.324],2.982,.134,1.019,.209)
  slab(g,tailings,[.203,.093,.286],2.033,.179,.917,.164)
  slab(g,basalt,[1.123,.069,.231],.747,.123,.911,.153)
  slab(g,tailings,[-1.158,.084,.182],.809,.149,.921,.173)
  for(const x of [-1.297,-.409,.551,1.171]) {
    slab(g,basalt,[x,.051,.473],.391,.102,.374,.051)
  }
  const blocks=[
    [-1.18,-.511,.238,.657,.561],[-.665,-.514,.517,.648,.639],
    [-.143,-.548,.821,.632,.587],[.389,-.47,1.361,.672,.651],
    [.869,-.494,1.372,.651,.597],[1.247,-.533,.512,.482,.491],
    [-1.195,.022,.246,.561,.564],[-.669,.038,.387,.626,.551],
    [-.126,-.021,.506,.64,.581],[.399,.07,.847,.733,.526],
    [.992,.047,.903,.638,.522],[1.329,.043,.419,.344,.474],
    [-.95,.411,.224,.61,.603],[-.464,.527,.284,.547,.478],
    [.039,.51,.451,.593,.516],[.578,.533,.579,.616,.497],[1.127,.501,.299,.583,.523],
  ]
  for(let i=0;i<blocks.length;i++) {
    const [x,z,h,w,d]=blocks[i]
    const f=i*1.519+.627
    const p=joint(job,[x,.111,z],w,d,h,f)
    const tall=i===3||i===4
    if(i%4===2) {
      outcrop(job,add(p,[-.049,.017,0]),.132+.034*noise(f),1.067,f,coal)
    } else {
      for(let k=0;k<3;k++) {
        const q=add(p,radial(f+k*2.141,.072,.025))
        herb(job,q,tall?.114:.111+.039*noise(f+k*.731),k*1.431+f,16,1.438)
      }
      if(fine&&i%3===2)stalk(job,p,.271+.146*noise(f),f,.026,false)
    }
    // Water enters the oldest retaining cuts through threaded sleeves
    // set in a small sacrificial patch of pigmented mortar.
    if(i!==7&&i!==12&&i!==14&&i!==16)continue
    const center:V=[x,.087+h*.647,z+d*.483]
    g.pipe(plate,add(center,[0,0,-d*.52]),center,.051,8)
    g.box(marl,center,[.217,.142,.093],.034)
    spigot(job,add(center,[0,.006,.046]),.061,false)
    if(fine)stains(job,add(center,[0,.043,.0465]),.136,.071,f,peatStain)
  }
  // Failed face stones have been caught by a rigid steel brace. Its
  // lower heel and two joint plates are wedged directly into the slope.
  for(const [x,h,z] of [[.812,1.381,-.208],[.33,1.213,-.135],[-.341,.521,.276]]) {
    const foot:V=[x-.207,.121,.739]
    const knee:V=[x+.059,h*.647,z*.271+.339]
    const top:V=[x,h,z]
    g.box(iron,foot,[.254,.177,.218],.028)
    g.beam(plate,foot,knee,.093,.081,.013)
    g.beam(iron,knee,top,.081,.069,.013)
    g.pipe(iron,knee,add(knee,[.031,.014,-.486]),.049,8)
    g.pipe(plate,top,add(top,[-.023,-.019,-.349]),.047,8)
    for(const p of [knee,top]) {
      g.box(clinker,p,[.178,.161,.117],.021)
      g.pipe(steel,p,add(p,[0,0,.079]),.037,7)
      if(fine) {
        fastener(g,add(p,[0,0,.079]),.018)
        stains(job,add(p,[0,.062,.0585]),.121,.104,p[1]*4.62)
      }
    }
  }
  for(const x of [.741,-.671]) {
    g.box(iron,[x,.473,-.692],[.122,.761,.163],.017)
    g.pipe(plate,[x,.417,-.763],[x,.457,-.832],.076,7)
    g.beam(copper,[x,.47,-.741],[x+.121,.227,.429],.049,.047)
  }
  // The head tank has been pieced into the rock with pipe bends and
  // one large brazed repair. Its support does not cover the top pocket.
  const p:V=[-1.287,0,-.172]
  g.band(plate,p,.126,.992,.101,0,.016,9,vertical)
  g.band(copper,p,.649,1.113,.144,0,.024,10,vertical)
  g.band(iron,p,.784,.949,.156,.12,.009,10,vertical)
  g.band(clinker,p,1.079,1.243,.206,0,.027,11,vertical)
  g.band(plate,p,1.204,1.282,.224,.144,.013,11,vertical)
  spigot(job,[-1.279,.872,-.014],.083)
  tag(job,[-1.274,1.167,.028],'R3',.137)
  formedTube(g,copper,[[-1.28,1.156,-.174],[-1.259,1.419,-.207],
    [-.617,1.428,-.211],[.097,1.309,-.213],[.396,1.271,-.421]],.049,.117,9)
  g.pipe(bone,[-.826,1.423,-.21],[-.679,1.426,-.211],.057,8)
  g.pipe(copper,[-.729,1.424,-.21],[-.733,.464,-.391],.033,9)
  formedTube(g,copper,[[-1.342,.741,-.191],[-1.496,.689,-.177],[-1.5,.351,.559],[-1.217,.344,.621]],.047,.124,8)
  g.box(iron,[-1.314,.311,.612],[.163,.247,.223],.023)
  g.pipe(copper,[-1.313,.324,.66],[-1.307,.335,.849],.037,8)
  handwheel(job,[-1.307,.336,.842],.147)
  if(fine) {
    patina(job,p,1.224,.206,1.096,.206,11,.111,4.497,3.741,saltRime)
    for(let k=0;k<8;k++) {
      const a=tau*k/8
      fastener(g,add(p,radial(a,.176,1.282)),.014,true)
    }
    for(let j=0;j<4;j++) {
      const x=-1.171+j*.183
      g.pipe(copper,[x,1.384,-.209],[x+.003,1.462,-.208],.017,6)
      g.pipe(iron,[x-.019,1.425,-.21],[x+.017,1.426,-.21],.063,8)
    }
  }
}

export function retaining(job:Job) {
  if(job.ice)freezeWall(job)
  else if(job.dry)scree(job)
  else crib(job)
}
