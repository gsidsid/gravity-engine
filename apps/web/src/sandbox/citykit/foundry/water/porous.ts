// Off-grid wash point. Water arriving in short pressure pulses collects
// in a porous evaporative jar. A side rocker primes the upper diaphragm.
// Fired bodies are replaceable without disturbing the buried fittings.
import { X, Y, Z, add, along, sub, type Shell, type V, type Coating } from '../../../vessel/geometry'
import { formedTube, metal, milled } from '../../../port/metalwork'
import {
  alloy, bezier, carbon, forge, front, seal, shade, sides,
  skin, socketHead, steel, strand, tau,
} from '../form.ts'
import { aerator, axis, brass, pewter, porcelain, union } from './bowl.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { scuff, weld, weep } from '../wear.ts'
import { stamp } from '../../civic/joinery.ts'

const slip = metal.grit(0x855741)
const glaze = metal.ceramic(0x343c38)
const bronze = metal.satin(0x79604a)
const copper = metal.turned(0x99735a)
const sand = metal.grit(0x82735f)
const twill = metal.cord(0x564335)
const bark = metal.enamel(0x473a34)
const horn = metal.ceramic(0xb29c71)
const drop = metal.optic(0x93dcca)
const bedrock = metal.grit(0x70665d)
const jar:V=[.204,0,-.138]
const tray:V=[-.267,.671,.092]
const trough:V=[.298,.123,.226]
const sewer:V=[-.267,0,-.245]

// The throat is thrown inwards. Tool marks swell around the shoulders,
// flatten at the clay foot, and break at each soldered hoop. Angles are
// relative to the front service fitting.
const barrel=[
  [.273,.082],[.294,.096],[.316,.1],[.355,.145],[.405,.182],
  [.475,.218],[.554,.249],[.679,.278],[.816,.293],
  [.962,.295],[1.077,.281],[1.135,.259],[1.183,.23],
  [1.226,.189],[1.263,.142],[1.286,.125],[1.307,.108],[1.314,.073],
]
function radius(y:number) {
  let i=0
  while(i<barrel.length-2 && barrel[i+1][0]<y)i++
  const [a,r]=barrel[i], [b,s]=barrel[i+1]
  return r+(s-r)*(y-a)/(b-a)
}
function jarPoint(y:number,t:number,r:number):V{
  return [jar[0]+r*Math.sin(t),y,jar[2]+r*Math.cos(t)]
}
function clay(g:Shell,fine:boolean){
  const n=fine?80:20, slices:number[]=[]
  for(let j=1;j<barrel.length;j++){
    const y=barrel[j-1][0]
    const step=fine?Math.ceil((barrel[j][0]-y)/.0088):1
    for(let k=0;k<step;k++)slices.push(y+(barrel[j][0]-y)*k/step)
  }
  slices.push(barrel.at(-1)![0])
  const shape=slices.map(y=>Array.from({length:n},(_,k)=>{
    const t=k*tau/n
    const excess=fine?.00091*Math.sin(236*y+t)+.0013*Math.cos(5*t+y*13)+.00065*Math.cos(41*t+3*y):0
    return jarPoint(y,t,radius(y)+excess)
  }))
  skin(g,shape,(j,k)=>{
    const y=slices[j],t=k*tau/n
    const water=Math.max(.0,Math.sin(17*t+4*y))**7*Math.cos(t*3)**4
    const sun=.032*Math.sin(166*y+t)+.028*Math.cos(k*1.73+j*4.619)
    return shade(slip,.94+sun-.13*water-.13*Math.max(0,.96-y),5*Math.sin(t*6))
  },true)
  for(const [i,h] of [.42,.695,1.107,1.207].entries()){
    const section=(paint:Coating,pairs:number[][])=>{
      g.turn(paint,jar,pairs.map(([d,b])=>[h+d,radius(h+d)+b]),n,axis)
    }
    section(twill,[[-.026,-.007],[-.024,.004],[-.019,.008],[.019,.008],[.025,.004],[.025,-.006]])
    section(i%2?bronze:brass,[[-.014,.007],[-.011,.011],[.012,.011],[.016,.006]])
    if(!fine)continue
    for(let k=0;k<8;k++){
      const a=(k+.25*i)*tau/8
      const pos=jarPoint(h,a,radius(h)+.009)
      const dir:V=[Math.sin(a),0,Math.cos(a)]
      socketHead(g,pos,dir,.008,bronze)
    }
  }
  g.band(steel,jar,.265,.339,.128,0,.012,n,axis)
  g.band(steel,jar,1.286,1.34,.126,0,.012,n,axis)
  g.band(seal,jar,1.329,1.359,.137,.081,.005,n,axis)
  g.turn(glaze,jar,[
    [1.352,.082],[1.347,.131],[1.354,.145],[1.367,.148],[1.393,.126],
    [1.418,.082],[1.43,.047],[1.43,0],
  ],n,axis)
  g.band(copper,jar,1.425,1.45,.031,0,.006,n,axis)
  if(!fine)return
  // The retaining cage spans the heat crack below the neck. Open gaps
  // in the bandage let the evaporator breathe. Repaired leaves are
  // darker than the original gunmetal. Front and rear bolts are offset.
  for(const [i,t] of [-2.73,-1.82,-.731,.48,1.072,2.329].entries()){
    const width=i===3?.131:.058
    const y0=.692,y1=1.11
    const path=Array.from({length:13},(_,k)=>{
      const y=y0+(y1-y0)*k/12
      return [-width,width].map(d=>jarPoint(y,t+d,radius(y)+.009))
    })
    const inside=path.map((_,k)=>{
      const y=y0+(y1-y0)*k/12
      return [width,-width].map(d=>jarPoint(y,t+d,radius(y)+.002))
    })
    const band=i===3?metal.satin(0x524a41):pewter
    skin(g,path.map((p,k)=>[...p,...inside[k]]),band,true)
    for(const y of [.71,1.091]){
      const at=jarPoint(y,t,radius(y)+.0078)
      socketHead(g,at,[Math.sin(t),0,Math.cos(t)],.011)
    }
    const loop=Array.from({length:14},(_,j)=>jarPoint(.692+(i%2)*.424,t-.2*j/13,radius(.692+(i%2)*.424)+.011))
    strand(g,bronze,loop,.004,7)
  }
  for(let i=0;i<3;i++){
    const a=.189+i*tau/3
    const at=(h:number,r:number)=>jarPoint(h,a,r)
    formedTube(g,brass,[at(1.339,.109),at(1.347,.162),at(1.391,.162),at(1.388,.111)],.009,.018,10)
    socketHead(g,at(1.366,.17),[Math.sin(a),0,Math.cos(a)],.01)
  }
  // Copper swing bail. Its front catch is locked by the pressure stem.
  for(const s of sides){
    const grip:V=add(jar,[s*.097,1.391,0])
    g.pipe(bronze,grip,add(grip,[s*.071,0,0]),.012,12)
    socketHead(g,add(grip,[s*.071,0,0]),[s,0,0],.009)
  }
  formedTube(g,bronze,[[.05,1.391,-.138],[.056,1.339,-.273],[.352,1.339,-.273],[.358,1.391,-.138]],.011,.032,12)
}

// Drop-cast pedestal with diverging anchor straps and replaceable chocks.
function tripod(g:Shell,fine:boolean){
  const n=fine?32:10,feed:V=[.284,0,-.232]
  for(const p of [feed,sewer]){
    g.band(steel,p,0,.042,.134,0,.007,n,axis)
    g.band(bedrock,p,.031,.111,.118,0,.014,n,axis)
    g.band(copper,p,.1,.123,.082,0,.004,n,axis)
    if(fine)for(let k=0;k<6;k++){
      const a=tau*(k+.2)/6
      socketHead(g,add(p,[.098*Math.sin(a),.108,.098*Math.cos(a)]),Y,.009)
    }
  }
  g.pipe(bronze,[.284,.08,-.232],[.201,.299,-.151],.067,n)
  for(let i=0;i<3;i++){
    const t=tau*[79,208,307][i]/360
    const foot=jarPoint(0,t,.266)
    const top=jarPoint(.441,t,.195)
    const bar=along(foot,top), length=Math.hypot(...sub(top,foot))
    g.band(bedrock,foot,0,.051,.087,0,.009,n,axis)
    g.band(bronze,foot,.037,.074,.067,0,.009,n,axis)
    forge(g,bark,add(foot,[0,.045,0]),bar,[
      [0,.051,.04],[.046,.051,.04],[.163,.031,.022],
      [.29,.021,.017],[length-.058,.037,.024],[length-.024,.035,.023],
    ],fine?18:7)
    g.pipe(steel,top,jarPoint(.452,t,.165),.028,n)
    if(fine){
      const pivot=jarPoint(.442,t,.222)
      g.pipe(pewter,jarPoint(.442,t,.173),pivot,.038,16)
      socketHead(g,pivot,[Math.sin(t),0,Math.cos(t)],.019)
      for(let k=0;k<3;k++){
        const a=tau*k/3
        socketHead(g,add(foot,[.051*Math.sin(a),.074,.051*Math.cos(a)]),Y,.007)
      }
    }
  }
  const tube:V[]=[[-.267,.108,-.245],[-.267,.484,-.245],[-.267,.484,.092],[-.267,.705,.092]]
  formedTube(g,bronze,tube,.043,.079,fine?22:8)
  union(g,[-.267,.484,-.044],front,.043,fine)
  union(g,[-.267,.287,-.245],axis,.043,fine)
  for(const s of sides){
    const a:V=[-.267,.158,-.245], b:V=[-.267+s*.134,.682,.081]
    strand(g,steel,bezier(a,add(a,[s*.125,.227,-.06]),add(b,[-s*.022,-.153,.023]),b,fine?27:9),.022,fine?14:6)
    g.pipe(copper,add(b,[0,-.054,0]),b,.032,n)
    if(fine)socketHead(g,add(b,[0,-.054,0]),[0,-1,0],.014)
  }
  const pipe:V[]=[[.298,.132,.226],[.298,.07,.226],[.23,.07,-.026],[.212,.292,-.141]]
  formedTube(g,pewter,pipe,.036,.042,fine?16:7)
  g.band(bedrock,trough,-.123,-.067,.125,0,.009,n,axis)
  g.band(brass,trough,-.074,.008,.068,0,.012,n,axis)
  // Independent riser shares a full-width brace with the reservoir.
  g.pipe(steel,[-.267,.441,-.245],[.092,.441,-.199],.028,n)
  if(fine)for(const h of [.159,.44])g.band(brass,sewer,h-.019,h+.019,.051,.037,.004,n,axis)
}

function fluted(g:Shell,c:V,high:boolean,fine:boolean){
  const n=fine?90:20,h=high?.174:.111,r=high?.28:.178
  const point=(y:number,q:number,a:number):V=>{
    const lobe=1+(.067*Math.sin(5*a+.42)+.041*Math.sin(3*a))*q*q
    const lip=.029*Math.sin(5*a+.95)+.038*Math.sin(2*a)
    return [c[0]+Math.sin(a)*r*q*lobe*(high?1-.361*Math.max(0,Math.sin(a))**.8*q:1),c[1]+h*(y+lip*q*q),c[2]+Math.cos(a)*r*q*lobe*(high?1.05:.961)]
  }
  const shape=(m:Coating,path:number[][],details=false)=>{
    skin(g,path.map(([y,q])=>Array.from({length:n},(_,k)=>point(y,q,tau*k/n))),
      details?(i,k)=>shade(m,.898+.042*Math.cos(k*1.3963)+.067*Math.sin(17*i+.102*k)):m,true)
  }
  shape(sand,[[.016,.184],[.012,.374],[.019,.48],[.064,.569],[.167,.662],
    [.423,.78],[.675,.876],[.784,.937],[.889,.99],[.945,.995],[.954,.939]],true)
  shape(glaze,[[.838,.958],[.916,1.006],[.977,1],[1,.967],[.994,.942],[.952,.925],[.888,.907],
    [.639,.815],[.385,.721],[.241,.601],[.159,.458],[.121,.157],[.012,.165],[.008,.224]])
  shape(brass,[[.683,.872],[.716,.914],[.742,.925],[.761,.918]])
  g.band(bark,c,-.031,.019,.286*r,0,.008,fine?28:9,axis)
  g.band(brass,c,.006,.138*h,.183*r,.123*r,.003,fine?38:10,axis)
  g.band(carbon,c,.003,.128*h,.133*r,0,.002,fine?22:9,axis)
  if(high){
    // The permeable bronze trivet can be lifted clear by its edge.
    g.band(bronze,c,.122,.143,.147,.121,.004,fine?48:16,axis)
    for(const s of sides){
      const p=add(c,[s*.135,.121,0])
      g.pipe(steel,add(p,[0,-.103,0]),add(p,[0,.009,0]),.009,fine?12:6)
    }
    const count=fine?9:5
    for(let j=0;j<count;j++){
      const x=(j-(count-1)/2)*.204/(count-1),d=Math.sqrt(.135**2-x*x)
      g.pipe(j%3?brass:steel,add(c,[x,.135,-d]),add(c,[x,.135,d]),.008,fine?12:6)
    }
  }
  if(!fine)return
  g.band(bronze,c,h*.111,h*.177,.073*r,0,.002,18,axis)
  for(let k=0;k<11;k++){
    const a=k*tau/11
    const b:V=add(c,[r*.14*Math.sin(a),h*.13,r*.14*Math.cos(a)])
    g.pipe(copper,add(c,[r*.06*Math.sin(a),h*.13,r*.06*Math.cos(a)]),b,.0029,7)
  }
  for(let j=0;j<5;j++){
    const a=tau*j/5
    const start=point(.165,.639,a),stop=point(.736,.919,a)
    const fore=point(.356,.806,a+.223),last=point(.451,.79,a+.172)
    strand(g,bronze,bezier(start,fore,last,stop,17),high?.006:.004,7)
  }
}

function pump(g:Shell,fine:boolean){
  const n=fine?36:10
  // A short, bellied beak aims down into the dish. The spout is offset
  // from the pressure cylinder, allowing the diaphragm to be lifted out.
  const a:V=[-.267,1.146,.092]
  const run:V[]=[[-.267,.312,-.245],[-.267,1.245,-.245],[.032,1.245,-.181],[.125,1.242,-.157]]
  formedTube(g,bronze,run,.034,.072,fine?24:8)
  union(g,[-.267,.962,-.245],axis,.034,fine)
  const bulb:V=[-.267,0,-.245]
  g.turn(bark,bulb,[
    [1.117,.029],[1.131,.066],[1.16,.071],[1.214,.09],[1.289,.093],
    [1.342,.071],[1.36,.041],[1.373,.034],[1.374,0],
  ],n,axis)
  g.band(copper,bulb,1.249,1.289,.102,.074,.005,n,axis)
  forge(g,bronze,[-.267,1.26,0],front,[
    [-.246,.072,.064],[-.14,.062,.046,0,.04],[-.066,.045,.032,0,.057],
    [.028,.032,.042,0,.039],[.095,.042,.06,0,.014],[.133,.021,.022,0,-.024],
  ],n)
  g.band(brass,a,.037,.112,.037,0,.006,n,axis)
  aerator(g,a,.043,fine)
  const pivot:V=[.484,.873,-.096]
  g.band(carbon,pivot,-.052,.089,.093,0,.009,n,front)
  g.band(bronze,pivot,.076,.119,.082,0,.008,n,front)
  g.band(steel,pivot,.108,.177,.034,0,.005,n,front)
  const bar:V[]=[[.475,.751,.042],[.488,.943,.042],[.534,1.116,.074],[.553,1.198,.149],[.553,1.198,.319]]
  formedTube(g,brass,bar,.022,.054,fine?20:7)
  g.band(steel,pivot,.112,.167,.056,.021,.004,n,front)
  g.band(bark,[.553,1.198,0],.15,.343,.038,0,.01,n,front)
  const link:V=[.475,.763,.042], piston:V=[.386,.49,.012]
  g.pipe(alloy,link,piston,.013,n)
  g.pipe(bronze,[.422,.596,.024],piston,.026,n)
  g.pipe(steel,add(link,[0,0,-.036]),add(link,[0,0,.035]),.026,n)
  // Porcelain spigot and keyed gate for the lower supply. A check valve
  // prevents contaminated return water reaching the reservoir.
  const spout:V=[.298,.272,.226]
  formedTube(g,bronze,[[.214,.449,-.061],[.214,.354,.054],[.298,.354,.226],[.298,.29,.226]],.022,.044,fine?16:6)
  aerator(g,spout,.028,fine)
  g.pipe(pewter,[.228,.354,.098],[.228,.438,.098],.018,n)
  g.pipe(glaze,[.161,.438,.098],[.299,.438,.098],.024,n)
  const dial:V=[.168,.789,.145]
  g.band(bark,dial,-.05,.041,.095,0,.009,n,front)
  g.band(brass,dial,.037,.058,.088,.064,.004,n,front)
  g.band(porcelain,dial,.034,.05,.068,0,.001,n,front)
  if(!fine){
    g.beam(bark,add(dial,[0,0,.05]),add(dial,[.03,.038,.05]),.009,.01)
    return
  }
  // Woven grip around the return pipe with a tied whipping at each end.
  const wrap=Array.from({length:253},(_,i):V=>{
    const t=tau*i/12
    return [bulb[0]+.036*Math.sin(t),.667+i*.00082,bulb[2]+.036*Math.cos(t)]
  })
  strand(g,twill,wrap,.0046,8)
  for(const y of [.644,.88,1.313]){
    g.band(copper,bulb,y,y+.015,y>1?.092:.044,y>1?.065:.03,.003,26,axis)
  }
  for(let j=0;j<13;j++){
    const z=.167+j*.013
    g.band(twill,[.553,1.198,z],-.004,.005,.041,.035,.002,20,front)
  }
  socketHead(g,[.553,1.198,.343],Z,.014)
  socketHead(g,add(pivot,[0,0,.177]),Z,.022)
  socketHead(g,add(link,[0,0,.035]),Z,.011)
  for(let k=0;k<23;k++){
    const t=-2.11+k*4.22/22
    const tip=add(dial,[.061*Math.sin(t),.061*Math.cos(t),.05018])
    const r=k%3?.052:.044
    const tail=add(dial,[r*Math.sin(t),r*Math.cos(t),.05018])
    g.beam(k<4?slip:bark,tail,tip,.0012,.0019)
  }
  g.band(brass,dial,.05,.057,.009,0,.001,16,front)
  g.beam(slip,add(dial,[-.018,-.016,.054]),add(dial,[.043,.035,.054]),.002,.004)
  stamp(g,'L',add(dial,[0,-.026,.05]),.015,bark,X,Y,.001)
  milled(g,brass,[.037,.638,.086],.125,.076,.027,.024,.004,4)
  milled(g,bark,[.037,.638,.101],.101,.054,.007,.018,.002,4)
  stamp(g,'C12',[.037,.638,.1045],.024,horn,X,Y,.0012)
  for(const s of sides)socketHead(g,[.037+.043*s,.638,.1045],Z,.004)
  // Hand-cut reflector tucked under the beak, not a billboard.
  g.band(drop,a,.051,.063,.039,.032,.002,24,axis)
}

export function porous(g:Shell,fine:boolean){
  tripod(g,fine)
  clay(g,fine)
  fluted(g,tray,true,fine)
  fluted(g,trough,false,fine)
  pump(g,fine)
  buttress(g,fine)
}

// Retrofitted protection for the exposed waste standpipe. A blast slab
// cradles the capillary riser. The lower notch faces the rodding point.
// The tee at the top can be changed without removing the cylinder.
function buttress(g:Shell,fine:boolean){
  g.box(basalt,[-.497,.063,-.249],[.141,.126,.238],.012)
  const arm:V=[-.421,.439,-.111]
  cast(g,slag,arm,front,.298,.644,.252,fine,{ties:[2,3],batter:[.045,.031]})
  const stem:V=[-.383,1.004,-.182]
  cast(g,basalt,stem,front,.165,.54,.164,fine,{ties:[1,3],batter:[.041,-.024]})
  g.box(bark,[-.381,.74,-.24],[.216,.066,.233],.009)
  g.loft(metal.enamel(0x393930),[
    [-.358,.128,.066,.007,0,0],[-.332,.138,.075,.009,0,.006],
    [-.157,.137,.076,.008,0,.004],[-.132,.116,.059,.007,0,-.004],
  ],[-.326,1.271,0],front)
  // Slab over the diaphragm and two deep rails at the inlet. The rough
  // cast and welded steel are clearly different manufacturing operations.
  g.box(pewter,[-.337,1.351,-.246],[.292,.032,.233],.005)
  g.box(carbon,[-.169,.445,-.296],[.047,.691,.061],.004)
  g.beam(steel,[-.178,.194,-.305],[-.303,.138,-.304],.028,.029)
  g.beam(steel,[-.193,.751,-.294],[-.321,.751,-.294],.026,.029)
  const patch:V=[-.31,1.306,-.117]
  g.box(slag,patch,[.179,.061,.04],.003)
  if(!fine)return
  for(const s of sides){
    const x=-.337+s*.107
    socketHead(g,[x,1.367,-.162],Y,.009)
    socketHead(g,[x,1.367,-.324],Y,.009)
  }
  const line=metal.grit(0xa9a394)
  stamp(g,'13B',add(patch,[0,0,.02]),.036,line,X,Y,.00063)
  for(const s of sides)socketHead(g,add(patch,[s*.074,0,.02]),Z,.0058)
  // The lower service hatch has square dogs and two scored edges. Oxide
  // runoff begins at the steel bolts and darkens the access plate below.
  const hatch:V=[-.446,.294,-.102]
  g.box(carbon,hatch,[.174,.324,.03],.005)
  g.box(metal.enamel(0x55504b),add(hatch,[0,0,.018]),[.157,.307,.012],.0024)
  for(const s of sides){
    const x=hatch[0]+s*.06
    for(const t of sides)socketHead(g,[x,.294+t*.132,-.078],Z,.007)
    weep(g,[x,.421,-.078],[.002,-.092,0],Z,.021,s+73)
  }
  for(let j=0;j<6;j++){
    const y=.21+j*.018
    g.beam(pewter,[-.498,y,-.071],[-.402,y-.002,-.072],.012,.017)
    scuff(g,[-.501,y+.007,-.078],[-.457,y+.014,-.078],Z,.0018,37+j)
  }
  weld(g,[-.455,1.335,-.131],[-.358,1.335,-.131],Z,.0035)
  // Compressed bellmouth seal and a collar with exposed retainer bolts.
  const stemTop:V=[-.267,1.28,-.143]
  g.band(steel,stemTop,-.014,.033,.081,.059,.003,24,front)
  for(let j=0;j<7;j++){
    const t=(j+.23)*tau/7
    socketHead(g,add(stemTop,[.069*Math.cos(t),.069*Math.sin(t),.033]),Z,.005)
  }
}
