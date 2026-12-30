import { metal } from '../../port/metalwork'
import { type Coating, type V, Z } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, chalk, clay, coal, elm, jade, nickel, rust, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, claywash, gun, kiln, pearl, plaster, slate, soffit, stool, taskbar, trestle } from './refectoryKit'
import { coolingRack, dryer, heatTreatment, reclaim } from './refectoryCeramic'
import { ceramicStudio } from './hotplateSlip'

const coalface=metal.grit(0x382421),fire=metal.ceramic(0xd27632)
const brick=metal.grit(0x9b5131),mortar=metal.grit(0x694838)
const witness=metal.optic(0xff9841), primer=metal.enamel(0x466461)
const earth=metal.grit(0xbb7950),greenware=metal.grit(0xb5a28b)

// Splayed voussoirs bear on the two refractory jambs. The mouth is
// genuinely recessed. Looking up from the window sees the underside of
// each arch stone and an unlit, empty upper chamber behind the lintel.
function arch(r:Room,x:number,y:number){
  const {at,t}=r
  const inner=.613,outer=.87,bays=11
  const p=(k:number,rad:number,z:number)=>at(x+rad*Math.cos(k),y+rad*Math.sin(k),z)
  const stock=[brick,kiln,claywash,earth]
  for(let i=0;i<bays;i++){
    const a=Math.PI*i/bays,b=Math.PI*(i+1)/bays
    const far=1.316+.012*((i*7)%3)
    const m=i===5?plaster:stock[(i*3+1)%4],h=(a+b)/2
    const out:V=[Math.cos(h),Math.sin(h),0]
    const u=p(a,inner,far),v=p(b,inner,far),w=p(b,outer,far),q=p(a,outer,far)
    t.face([u,v,w,q],m,Z)
    t.face([u,p(a,inner,.941),p(b,inner,.941),v],m,[-out[0],-out[1],0])
    t.face([w,p(b,outer,.963),p(a,outer,.963),q],m,out)
    t.face([v,p(b,inner,.941),p(b,outer,.963),w],m,[-Math.sin(b),Math.cos(b),0])
    t.face([q,p(a,outer,.963),p(a,inner,.941),u],m,[Math.sin(a),-Math.cos(a),0])
  }
}

function kilnHouse(r:Room,x:number){
  const {t,at,box}=r
  box(mortar,x,.298,.737,2.213,.574,1.328)
  box(coalface,x,1.286,.583,2.017,1.657,.962)
  box(brick,x,.614,.878,2.162,.192,1.064)
  box(gun,x,.704,1.211,2.17,.088,.569)
  for(const s of pair){
    const u=x+s*.792
    for(let i=0;i<4;i++){
      box([kiln,brick,earth,claywash][(i+1+s)%4],u,.826+i*.158,1.185,
        i%2?.377:.362,.166,.31+.011*i)
    }
    box(brick,x+s*.918,1.682,1.042,.191,.819,.379)
    box(gun,x+s*1.027,1.281,1.263,.132,2.119,.196)
    box(steel,x+s*1.03,1.291,1.361,.052,1.996,.027)
    box(soot,x+s*.488,.414,1.405,.664,.253,.067)
    box(seal,x+s*.492,.414,1.441,.446,.128,.028)
  }
  arch(r,x,1.378)
  box(soot,x,1.241,1.064,1.196,1.031,.064)
  box(kiln,x,1.159,1.107,1.129,.764,.042)
  box(coalface,x,1.155,1.132,1.024,.661,.041)
  box(fire,x,.853,1.157,.924,.164,.048)
  box(witness,x,.841,1.181,.841,.043,.026)
  box(earth,x,1.078,1.193,1.055,.067,.237)
  for(const s of pair)box(brick,x+s*.404,.923,1.244,.09,.292,.122)
  box(gun,x,2.253,.819,2.229,.168,1.337)
  t.loft(steel,[[2.308,1.089,.581,.039],[2.444,1.014,.517,.052],[2.709,.31,.257,.041]],
    at(x,0,.806),vertical)
  t.pipe(gun,at(x,2.669,.806),at(x,soffit,.806),.257,13)
  for(const y of [2.737,3.051])t.pipe(nickel,at(x,y,.806),at(x,y+.064,.806),.276,13)
  const a=x+1.357
  box(steel,a,1.288,1.227,.641,.927,.143)
  box(tea,a,1.353,1.334,.496,.854,.143)
  box(soot,a,1.451,1.411,.362,.17,.055)
  box(witness,a-.035,1.449,1.441,.243,.054,.01)
  for(const s of pair)t.pipe(s===1?rust:nickel,at(a+s*.093,1.193,1.401),at(a+s*.093,1.193,1.486),.062,8)
  t.pipe(steel,at(a,.013,1.232),at(a,1.145,1.232),.058,8)
  taskbar(r,x+.139,1.816,2.361,2.563,false)
}

// The motor, drain pan and removable bat sit on one axis, with the coach
// pedal offset on the actual floor beside the thrower's knee.
function wheel(r:Room,x:number,z:number,slip:boolean){
  const {t,box,at}=r
  const tone=r.dry?rust:r.ice?jade:primer
  for(const s of pair){
    t.beam(gun,at(x+s*.287,.013,z-.243),at(x+s*.136,.519,z-.139),.073,.079)
    t.beam(gun,at(x+s*.304,.012,z+.223),at(x+s*.156,.508,z+.115),.067,.083)
  }
  box(tone,x,.427,z,.593,.249,.479)
  box(coal,x,.427,z+.242,.417,.151,.031)
  t.pipe(steel,at(x,.499,z),at(x,.623,z),.234,12)
  t.turn(chalk,at(x,0,z),[[.563,.193],[.588,.303],[.677,.367],[.705,.366],
    [.705,.342],[.621,.289],[.616,0]],18,vertical)
  t.pipe(slate,at(x,.607,z),at(x,.704,z),.109,12)
  t.pipe(ash,at(x,.69,z),at(x,.737,z),.213,15)
  t.pipe(earth,at(x,.729,z),at(x,.749,z),.186,17)
  const shape=slip?0:1
  thrown(r,x,.745,z,shape,slip?clay:greenware,1.06)
  box(gun,x+.431,.067,z-.11,.177,.114,.318)
  t.loft(nickel,[[-.139,.084,.016,.006,0,.024],[.139,.086,.015,.006,0,-.014]],
    at(x+.431,.117,z-.091),r.view)
  t.pipe(seal,at(x+.43,.091,z+.014),at(x+.204,.399,z+.092),.014,6)
  stool(r,x-.42,z-.551)
}

function thrown(r:Room,x:number,y:number,z:number,profile:number,finish:Coating,k=1){
  const urn=[[0,0],[0,.087],[.017,.091],[.121,.133],[.224,.147],[.299,.133],
    [.398,.067],[.44,.063],[.456,.079],[.469,.078],[.471,.059],[.427,.05],[.367,.067],[.334,0]]
  const bowl=[[0,0],[0,.077],[.024,.079],[.048,.122],[.121,.18],[.178,.204],
    [.192,.196],[.195,.179],[.121,.161],[.049,.098],[.037,0]]
  const bottle=[[0,0],[0,.061],[.023,.089],[.172,.102],[.22,.094],[.264,.044],
    [.332,.048],[.343,.038],[.322,.028],[.268,.026],[.246,0]]
  const shape=[urn,bowl,bottle][profile]
  r.t.turn(finish,r.at(x,y-.004,z),shape.map(([h,a]):[number,number]=>[h*k,a*k]),profile===2?11:15,vertical)
}

// A slab roller draws the canvas between the two rails. The hand wheel
// is outside the bearing, on the operator's side of the bench.
function slabMill(r:Room,x:number,z:number){
  const {at,t,box}=r
  trestle(r,x,z,2.314,.904,elm,.933)
  box(greenware,x,.921,z,1.922,.041,.632)
  box(earth,x-.274,.957,z+.026,1.159,.043,.542)
  for(const s of pair){
    box(gun,x,.973,z+s*.39,2.213,.139,.058)
    box(primer,x+.147,1.063,z+s*.384,.336,.261,.125)
  }
  const a=x+.147
  t.pipe(nickel,at(a,1.063,z-.381),at(a,1.063,z+.382),.094,11)
  t.pipe(steel,at(a,1.065,z+.403),at(a,1.065,z+.594),.057,8)
  const p=at(a,1.065,z+.541)
  t.turn(brass,p,[[0,.213],[.039,.218],[.047,.182],[0,.175],[0,.213]],14,r.view)
  for(let j=0;j<3;j++){
    const h=j*2.0944
    const c=Math.cos(h),s=Math.sin(h)
    t.pipe(brass,at(a+.037*c,1.065+.037*s,z+.562),at(a+.197*c,1.065+.197*s,z+.562),.016,6)
  }
  t.pipe(ash,at(a+.192,1.065,z+.554),at(a+.192,1.065,z+.672),.027,8)
}

function glazeBed(r:Room,x:number,w:number){
  const {box}=r
  trestle(r,x,.598,w,.897,plaster,.841,true)
  box(kiln,x,1.646,.138,w-.068,1.628,.078)
  box(steel,x,1.911,.189,w-.191,.133,.049)
  const glazes=[r.wall,pearl,jade,brick,claywash,tea]
  for(let j=0;j<6;j++){
    const a=x+(j-2.5)*.219
    box(brass,a,1.862,.224,.035,.169,.053)
    box(glazes[j],a,1.723,.226,.166,.246,.043)
  }
  box(ash,x,2.396,.291,w,.111,.414)
  box(r.lamp,x,2.321,.414,w-.366,.046,.109)
  r.light(x,2.298,.49,w*.436,1.194)
  thrown(r,x-w*.237,.897,.486,0,r.leaf,1.295)
  thrown(r,x+w*.201,.897,.668,1,r.wall,.904)
  thrown(r,x-w*.081,.897,.737,2,r.dry?brick:jade,.883)
}

export function pottery(r:Room){
  const {w,d,name}=r
  const slip=name==='SLIPWARE',forming=name==='CLAY',h=w/2
  if(slip){
    kilnHouse(r,-h+1.751)
    ceramicStudio(r)
    // A kneading board and a fresh lump of red slip stay below the
    // sight line to the open firing arch.
    const a=-h+1.447,z=d-1.314
    trestle(r,a,z,2.023,.664,elm,.766)
    r.box(earth,a+.081,.684,z,.993,.061,.577)
    thrown(r,a+.223,.716,z-.062,1,greenware,.929)
    r.t.pipe(kiln,r.at(a-.769,.741,z+.097),r.at(a-.284,.741,z+.097),.081,9)
    for(const s of pair)r.box(ash,a+.651*s,.696,z-.067,.041,.095,.467)
  }else if(forming){
    slabMill(r,-h+2.193,1.263)
    dryer(r,-1.413,.578)
    reclaim(r,-h+1.739,d-1.226)
  }else{
    heatTreatment(r,-h+1.751)
    coolingRack(r,h-1.737)
  }
  if(slip||forming){
    glazeBed(r,h-2.098,3.321)
    const x=slip?.738:-1.106
    wheel(r,x,d-1.122,slip)
    taskbar(r,x,d-1.064,1.248,2.265,true)
    const u=slip?h-1.416:h-2.303
    trestle(r,u,d-.904,slip?1.704:2.757,.807,ash,.713,true)
    thrown(r,u-.239,.808,d-.882,slip?1:0,slip?primer:greenware,slip?1.332:1.424)
    thrown(r,u+.302,.808,d-1.021,slip?2:1,slip?earth:greenware,.852)
    if(forming){
      taskbar(r,-h+2.217,1.343,2.053,2.281,false)
      const a=1.026
      trestle(r,a,.633,2.048,.841,plaster,.853)
      r.box(kiln,a,.919,.614,1.162,.172,.611)
      r.box(earth,a+.119,1.036,.632,.711,.081,.489)
    }
  }else{
    // Cooling trolley and pyrometer samples are on the cold side.
    const x=h-1.68
    trestle(r,x,d-1.251,2.469,.809,steel,.811)
    r.box(ash,x,.832,d-1.24,1.918,.059,.613)
    thrown(r,x-.554,.861,d-1.266,0,chalk,1.289)
    thrown(r,x+.133,.861,d-1.25,2,rust,1.185)
    thrown(r,x+.574,.861,d-1.148,1,jade,1.227)
    taskbar(r,x,d-1.37,2.04)
  }
}
