import { metal, formedTube } from '../../port/metalwork'
import { type V, add, mul, tau, X, Y, Z } from '../../vessel/geometry'
import { garden, type Job, radial, signs, slab, socket, vertical } from './fabrication.ts'
import { blackened, chalk, fastener, oxide, stamp, tint, zinc } from './joinery.ts'
import { noise, stepWear } from './wear.ts'
import { herb, loam, scatter, soil, spiral, stalk } from './botany.ts'
import { manifold } from './metering.ts'
import { pot } from './grow.ts'
import { exchange } from './allotment.ts'
import { cuttingBench } from './cuttings.ts'
import { sieve } from './dormancy.ts'
import { flat } from './seedStarts.ts'
import { filter } from './reedBeds.ts'

const zincDark=metal.satin(0x434b4e)
const lead=metal.satin(0x4e5659)
const iron=metal.enamel(0x4d605c)
const wood=metal.grit(0x775844)
const fibre=metal.cord(0x645842)
const barrel=metal.grit(0x6d5340)
const frost=metal.enamel(0x738287)
const liner=metal.elastic(0x252824)
const drySoil=metal.grit(0x726349)
const paper=metal.grit(0xb2a893)
const fibreDark=metal.grit(0x464235)
const cold=metal.enamel(0x687b80)
const casing=metal.satin(0x626b69)
const plate=metal.carbon(0x363b3c)

// Compact equipment for the shared teaching yard. Standalone garden units
// retain separate service clearances and their own exposed mechanisms.
export function pruning(job:Job) {
  const {g,m,ice,dry,fine}=job
  for(const s of signs) {
    const x=s*.723
    slab(g,blackened,[x,.044,0],.289,.088,.838,.083)
    if(ice) {
      g.loft(cold,[[.069,.342,.141,.053],[.287,.207,.093,.034],
        [.679,.143,.068,.023],[.886,.336,.149,.026]], [x,0,0],vertical)
      g.box(m.panel,[x,.536,.142],[.241,.326,.111],.029)
    } else if(dry) {
      for(const d of signs)g.beam(wood,[x,.063,.342*d],[x,.928,-.346*d],.093,.082+d*.009)
      g.pipe(oxide,[x-.143,.47,0],[x+.121,.47,0],.053,9)
    } else {
      for(const d of signs)g.beam(iron,[x,.056,d*.301],[x,.892,d*.303],.079,.081)
      g.box(wood,[x,.297,.01],[.117,.198,.687],.011)
      g.beam(lead,[x,.521,-.282],[x,.874,.239],.054,.083)
    }
  }
  slab(g,blackened,[0,.866,0],1.849,.107,.949,.074)
  slab(g,dry?barrel:ice?frost:wood,[0,.923,0],1.879,.061,.968,.077)
  g.box(lead,[0,.966,-.452],[1.811,.093,.061],.013)
  g.box(iron,[.316,.948,-.007],[.914,.034,.549],.043)
  slab(g,liner,[.318,.966,-.007],.846,.027,.503,.043)
  for(let i=0;i<3;i++) {
    const x=.316+.249*(i-1)
    pot(job,[x,1.114,-.036],.12,i+2.284,i===2?.136:.98)
  }
  // Field shear blades are open at the pivot. A spare spool of tree tape
  // and two separate identification labels have been left by the tray.
  const p:V=[-.398,.964,.106]
  for(const s of signs) {
    const a=add(p,[-.13,0,.034*s]),b=add(p,[.116,0,-.046*s])
    g.beam(s>0?lead:zinc,a,b,.012+s*.0013,.022)
    g.pipe(s>0?liner:m.accent,a,add(a,[.093,0,-.039*s]),.021+s*.002,7)
  }
  g.pipe(oxide,add(p,[0,-.018,0]),add(p,[0,.015,0]),.018,7)
  g.band(fibre,[-.706,.95,-.147],-.002,.096,.106,.049,.008,fine?18:9,vertical)
  if(fine) {
    for(const s of signs) {
      const u:V=[-.383+s*.092,.956,-.23]
      g.box(paper,u,[.134,.01,.144],.006)
      stamp(g,s>0?'B1':'C1',add(u,[0,.004,.027]),.031,lead,X,mul(Z,-1))
      g.box(oxide,add(u,[0,.005,-.031]),[.096,.004,.023])
      latchTool(job,[s*.72,.846,.469])
    }
    stepWear(job,[-.632,.9535,.162],.298,.137,.841)
  }
}

function latchTool(job:Job,p:V) {
  const {g}=job
  g.box(zincDark,p,[.144,.071,.037],.007)
  g.pipe(oxide,p,add(p,[0,0,.039]),.026,8)
}

export function cone(job:Job) {
  const {g,m,fine,ice,dry}=job
  // Seeds demanding cool, moist storage sit in nested removable baskets.
  // Old perforated sieves stand clear of the carbon drain at the bottom.
  const n=fine?24:12
  const o:V=[0,0,0]
  g.turn(lead,o,[[0,0],[0,.458],[.062,.449],[.092,.371],[.163,.289],[.324,.211],[.354,0]],n,vertical)
  g.band(oxide,o,.031,.059,.462,.408,.008,n,vertical)
  for(let j=0;j<3;j++) {
    const h=.286+j*.269
    const r=.439-.046*j
    g.turn(tint(ice?frost:dry?barrel:wood,.89+.077*noise(j+.511)),o,[[h,.197],[h+.069,r*.741],
      [h+.152,r],[h+.216,r],[h+.229,r-.054],[h+.151,r-.079],[h+.141,0]],n,vertical)
    g.band(m.frame,o,h+.139,h+.177,r+.012,r-.023,.008,n,vertical)
    g.band(soil,o,h+.128,h+.178,r-.046,0,0,n,vertical)
    for(let i=0;i<6;i++) {
      const a=tau*i/6+.13*j
      const p=radial(a,r-.117,h+.171)
      herb(job,p,.077+.039*noise(a),a,7,.891)
    }
    if(fine)for(let i=0;i<12;i++) {
      const a=i*tau/12+.117*j
      g.beam(blackened,radial(a,r-.034,h+.127),radial(a,r+.003,h+.185),.021,.023)
    }
  }
  g.pipe(iron,[0,.231,0],[0,1.142,0],.073,n)
  g.band(zinc,o,1.089,1.156,.137,0,.014,n,vertical)
  if(ice) {
    g.turn(m.panel,o,[[1.139,.094],[1.146,.434],[1.181,.441],[1.247,.273],[1.297,.107],[1.306,0]],n,vertical)
    g.band(m.glow,o,1.132,1.151,.376,.218,.006,n,vertical)
  } else if(dry) {
    for(const s of signs) {
      const x=.34*s
      g.pipe(oxide,[x,.103,0],[x,1.162,0],.034,8)
      g.beam(fibreDark,[x,1.167,-.196],[x,1.169,.196],.061,.062)
    }
    for(let j=0;j<5;j++)g.box(j===2?m.inlay:wood,[0,1.201,(j-2)*.097],[.846,.038,.081])
  } else {
    g.pipe(iron,[0,1.091,0],[0,1.289,0],.037,9)
    g.box(iron,[0,1.279,0],[.294,.129,.061],.011)
    stamp(g,'C1',[0,1.282,.03],.073,chalk)
  }
}

export function germinator(job:Job) {
  const {g,m,fine,ice,dry}=job
  slab(g,plate,[0,.039,0],1.164,.078,.792,.094)
  slab(g,dry?wood:iron,[0,.116,0],1.129,.104,.738,.073)
  slab(g,soil,[0,.159,.006],1.071,.044,.672,.031)
  for(let i=0;i<5;i++)for(let j=0;j<3;j++) {
    const p:V=[(i-2)*.199,.181,(j-1)*.204]
    const a=i+j*spiral
    g.box(blackened,p,[.187,.072,.193],.017)
    g.band(i===4?drySoil:loam,p,.029,.047,.079,0,0,9,vertical)
    if(i===4&&j===0)continue
    const root=add(p,[0,.043,0])
    herb(job,root,.051+.043*noise(a),a,7,1.36)
    if(i===0||i===3)stalk(job,root,.157,a,.034,false)
    if(fine&&i===4)scatter(job,add(p,[0,.047,0]),.063,a,11)
  }
  if(ice) {
    const n=fine?10:6
    for(let i=0;i<n;i++) {
      const x=((i+.5)/n-.5)*1.113
      g.beam(frost,[x,.163,-.31],[x,.561,-.233],.059,1.066/n)
    }
    g.box(lead,[0,.565,-.096],[1.176,.086,.403],.039)
    g.box(m.glow,[0,.527,.092],[.949,.046,.041])
    for(const d of signs) {
      g.box(m.glass,[.54*d,.342,-.079],[.036,.38,.491])
      g.box(iron,[.533*d,.414,.171],[.061,.269,.061])
    }
  } else if(dry) {
    for(const d of signs) {
      formedTube(g,oxide,[[.493*d,.119,.256],[.493*d,.559,.262],[.493*d,.531,-.272],[.493*d,.114,-.236]],.026,.094,8)
      g.pipe(lead,[.489*d,.532,-.209],[.489*d,.551,.218],.033,7)
    }
    for(let j=0;j<6;j++)g.box(j===1?m.inlay:wood,[0,.569-.008*j,.244-j*.09],[1.11,.034,.071])
  } else {
    for(const d of signs) {
      g.pipe(casing,[d*.481,.121,-.321],[d*.478,.383,-.294],.027,8)
      g.beam(oxide,[d*.476,.383,-.303],[d*.47,.176,-.116],.036,.039)
    }
    g.box(iron,[0,.373,-.311],[1.062,.099,.079],.009)
    for(let j=-2;j<=2;j++) {
      g.box(paper,[j*.188,.374,-.273],[.132,.071,.016])
      stamp(g,'A'+(j+2)%3,[j*.188,.377,-.266],.039,liner)
    }
  }
  if(fine)for(const d of signs) {
    latchTool(job,[d*.397,.116,.369])
    fastener(g,[d*.488,.111,.367],.013)
  }
}

export const growing=[
  garden('seed-exchange',[1.381,.85,1.791],'Dry allotment exchange. Place against a wall and keep the marked drawers accessible.',[.36,.21,1.32,.22],exchange,socket('conditioner',[0,0,-.114])),
  garden('feed-manifold',[1.576,.733,.93],'Recirculating nutrient pump and three isolated branches. Face gauges toward the caretaker aisle.',[.36,.41,1.29,.52],manifold,socket('return',[0,0,0]),socket('outlet',[0,.717,-.321],[0,0,-1])),
  garden('pruning-table',[1.891,1.026,1.373],'Bench for grading clippings. Keep the approach and the tool side to the left open.',[.71,.32,1.37,.73],cuttingBench,socket('bed',[0,.9535,.356],Y),socket('anchor',[-.723,0,0])),
  garden('stratification-sieve',[.94,.94,1.36],'Layered chilled seed beds. Keep clear on all sides for basket extraction.',[.61,.61,.86,.74],sieve,socket('chill-loop',[0,0,0])),
  garden('reed-filter',[1.75,.991,1.089],'Line-side polishing filter. Return to the water course through the underside.',[.39,.32,1.16,.48],filter,socket('drain',[.26,0,0]),socket('sludge',[-.474,0,0])),
  garden('seedling-flat',[1.201,.816,.627],'Moveable seed-starting tray. Place on a growing table or a level plinth.',[.14,.18,.62,.52],flat,socket('tray-centre',[0,0,0])),
]
