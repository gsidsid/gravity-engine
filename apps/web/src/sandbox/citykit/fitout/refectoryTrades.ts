import { type Coating } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, chalk, coal, jade, nickel, paper,
  rust, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, gun, opal, pearl, slate, soffit, stool, task, taskbar, trestle } from './refectoryKit'
import { dyeJigger, fairlead, pillarDrill, staffRack, valveTest } from './refectoryWorkshop'
import { rollStore } from './refectoryPrint'
import { crimper, offcuts, toolChest, washstand } from './benchroomMetal'
import { matching, proofStand } from './benchroomPress'
import { pumpCart } from './benchroomGauge'

// Operators' return door in a solid raised frame. Its sprung push plate
// and high porthole stay visible between the machines in the foreground.
export function service(r:Room,x:number){
  const {box,t,at,field,wall,bead}=r
  box(gun,x,1.276,.12,1.593,2.539,.173)
  box(field,x,1.224,.224,1.358,2.402,.095)
  box(wall,x,.318,.276,1.302,.372,.036)
  box(nickel,x+.476,1.096,.288,.172,.449,.043)
  box(seal,x+.47,1.043,.328,.067,.278,.046)
  box(bead,x+.474,1.056,.351,.046,.311,.039)
  t.pipe(bead,at(x-.132,1.728,.244),at(x-.132,1.728,.31),.256,12)
  t.pipe(slate,at(x-.132,1.728,.303),at(x-.132,1.728,.329),.212,12)
  box(steel,x,2.537,.225,1.654,.131,.314)
  box(r.dry?opal:task,x,2.465,.303,.895,.024,.111)
  r.light(x,2.441,.422,1.093,.925,!r.dry)
}

// Projectors and binders share a pass-through to the next production
// bay, with a roller in one and a paper guillotine in the other.
function cutter(r:Room,x:number,film:boolean){
  const {box,t,at}=r
  trestle(r,x,1.076,2.522,.908,ash,1.031,true)
  box(coal,x,.947,1.086,2.11,.094,.886)
  box(film?tea:chalk,x,.998,1.094,1.813,.034,.743)
  if(film){
    box(gun,x,1.021,1.11,1.276,.026,.629)
    box(task,x,1.037,1.103,1.159,.014,.546)
    for(const s of pair){
      t.pipe(steel,at(x+.758*s,1.18,.761),at(x+.758*s,1.18,1.419),.124,11)
      box(rust,x+.769*s,1.081,1.078,.071,.194,.376)
    }
    box(soot,x,1.052,1.089,.677,.031,.412)
    box(ash,x+.033,1.069,1.071,.451,.017,.302)
  }else{
    box(paper,x-.034,1.064,1.192,1.063,.113,.497)
    for(const s of pair)box(r.field,x+.771*s,1.269,.917,.114,.584,.348)
    box(steel,x,1.522,.928,1.743,.136,.341)
    box(nickel,x,1.253,1.024,1.492,.371,.051)
    box(gun,x,1.481,1.107,1.573,.144,.137)
    t.pipe(ash,at(x+.79,1.378,.971),at(x+1.093,1.97,1.207),.039,8)
  }
  taskbar(r,x,1.284,2.134,2.304,film)
}

function pressure(r:Room,x:number){
  const {box,t,at,ice}=r
  const cladding=ice?jade:r.field
  box(gun,x,.143,.69,2.398,.254,1.113)
  box(cladding,x,.264,.711,2.449,.109,1.185)
  const a=x-.34
  t.turn(cladding,at(a,.289,.716),[[0,0],[0,.461],[.103,.506],[1.365,.51],
    [1.523,.396],[1.612,.146],[1.613,0]],14,vertical)
  for(const y of [.664,1.519])t.pipe(nickel,at(a,y,.716),at(a,y+.091,.716),.53,14)
  t.pipe(steel,at(a,1.837,.716),at(a,soffit,.716),.127,11)
  for(const y of [1.986,2.829])t.pipe(brass,at(a,y,.716),at(a,y+.083,.716),.186,11)
  const p=x+.759
  t.pipe(steel,at(p,.296,.752),at(p,2.248,.752),.156,12)
  t.pipe(steel,at(p,2.15,.752),at(a,2.15,.752),.099,10)
  t.pipe(gun,at(p,.563,.735),at(p,1.179,.735),.281,12)
  t.pipe(brass,at(p,1.543,.752),at(p,1.543,1.188),.078,9)
  t.turn(rust,at(p,1.543,1.136),[[0,.237],[.048,.238],[.053,.198],[0,.195],[0,.237]],16,r.view)
  box(rust,p,1.543,1.158,.449,.034,.035)
  box(rust,p,1.544,1.161,.033,.439,.034)
  box(gun,a,1.168,1.22,.391,.288,.087)
  box(chalk,a,1.193,1.265,.308,.102,.042)
  box(rust,a-.083,1.201,1.289,.054,.06,.017)
  taskbar(r,x,1.617,2.13,2.431,true)
}

// The drawing desk is deep enough to lay out a full chart. A clamp
// carries either the spring-loaded tracing arm or a loupe and lamp.
export function drawing(r:Room,x:number,z:number,colour:Coating,loupe:boolean){
  const {box,t,at}=r
  trestle(r,x,z,2.337,.861,colour,.994,true)
  box(ash,x-.077,.871,z+.046,1.508,.043,.734)
  box(paper,x-.087,.894,z+.064,1.431,.011,.657)
  box(r.wall,x-.312,.902,z+.057,.62,.008,.376)
  box(steel,x-.017,.909,z+.028,.032,.012,.651)
  const u=x+.92
  box(gun,u,.898,z-.296,.187,.119,.211)
  t.beam(steel,at(u,.921,z-.287),at(u-.18,1.639,z-.316),.048,.062)
  t.beam(brass,at(u-.181,1.618,z-.313),at(u-.756,1.475,z+.042),.044,.046)
  t.pipe(gun,at(u-.178,1.617,z-.357),at(u-.178,1.617,z-.26),.062,8)
  if(loupe){
    const a=u-.767
    t.turn(nickel,at(a,1.427,z+.047),[[0,.166],[.05,.158],[.121,.036],[.129,0]],11,vertical)
    t.pipe(task,at(a,1.415,z+.047),at(a,1.456,z+.047),.131,11)
    r.light(a,1.407,z+.047,.544,.851,true)
  }else{
    t.pipe(brass,at(u-.737,.923,z+.047),at(u-.737,1.509,z+.047),.023,7)
    box(steel,u-.72,.922,z+.034,.974,.027,.047)
  }
  stool(r,x-.403,z-.816)
}

export function backshop(r:Room,s:number,x:number){
  const {w,d,b,t,box,at,name}=r
  const film=b.id===8,paperShop=b.id===6
  const z=d-1.192
  const a=s*(w*.5-1.196)
  service(r,a)
  const centre=-s*(w*.5-1.877)
  if(film||paperShop)cutter(r,centre,film)
  else if(name==='BLUE RUN')pressure(r,centre)
  const u=-s*.327
  if(paperShop)rollStore(r,u)
  else if(name==='DYES')dyeJigger(r,u)
  else if(name==='CHAIN FERRY')fairlead(r,u)
  else if(name==='VALVES')valveTest(r,u)
  else if(name==='FITTING')staffRack(r,u)
  else if(name==='TOOLS')pillarDrill(r,u)
  else instrument(r,u,film)
  if(name==='TOOLS')toolChest(r,-x,z)
  else if(name==='FITTING')offcuts(r,-x,z)
  else if(name==='CHAIN FERRY')crimper(r,-x,z)
  else if(name==='DYES')matching(r,-x,z)
  else if(name==='BLUE RUN')washstand(r,-x,z)
  else if(name==='VALVES')pumpCart(r,-x,z)
  else if(paperShop)proofStand(r,-x,z)
  else{
    drawing(r,-x,z,film?gun:pearl,true)
    taskbar(r,-x,z,1.843,2.182,film)
  }
  if(name==='TOOLS'){
    const p=d-.969
    box(tea,x,.998,p,1.797,.384,.581)
    box(coal,x,1.206,p+.072,1.619,.103,.514)
    t.pipe(brass,at(x-.824,1.236,p-.009),at(x+.853,1.236,p-.009),.083,10)
    for(const s of pair){
      t.pipe(steel,at(x+s*.623,1.194,p-.027),at(x+s*.623,1.648,p-.027),.079,8)
      box(gun,x+s*.614,1.592,p-.029,.318,.166,.413)
    }
    t.pipe(nickel,at(x-.862,1.607,p+.016),at(x+.871,1.607,p+.016),.053,8)
    box(steel,x-.194,1.551,p+.061,.341,.271,.253)
  }
}

function instrument(r:Room,u:number,film:boolean){
  const {t,at,box}=r
  // Access to the pass and cabinet is left open across the middle.
  box(gun,u,1.412,.137,2.334,2.591,.111)
  box(r.field,u,1.348,.208,2.193,2.364,.079)
  box(steel,u,2.538,.231,2.418,.138,.324)
  box(film?opal:task,u,2.464,.298,1.774,.029,.109)
  r.light(u,2.454,.489,1.054,.913,!film)
  if(film){
    box(slate,u,1.451,.258,1.891,1.333,.061)
    const a=u+.288
    t.pipe(ash,at(a,1.463,.258),at(a,1.463,.313),.484,16)
    t.pipe(brass,at(a,1.463,.298),at(a,1.463,.335),.133,10)
    for(const i of [-1,0,1])box(tea,u-.616,1.48+i*.326,.301,.484,.218,.059)
  }else{
    box(soot,u,1.697,.241,1.794,1.184,.098)
    for(const side of pair){
      const a=u+.401*side
      t.pipe(nickel,at(a,1.786,.271),at(a,1.786,.337),.287,11)
      t.pipe(chalk,at(a,1.786,.319),at(a,1.786,.364),.243,12)
      t.beam(rust,at(a,1.786,.373),at(a+.125*side,1.942,.348),.022,.027)
    }
    box(steel,u,1.249,.295,1.536,.102,.057)
  }
}
