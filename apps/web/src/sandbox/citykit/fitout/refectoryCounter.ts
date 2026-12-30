import { pair, seal } from '../tenants/workbench'
import { ash, brass, chalk, clay, coal, elm, flax, jade, navy, nickel,
  paper, rust, steel, tea, vertical, wine } from '../merchants/diningRoom'
import { type Room, gun, leather, opal, pearl, slate, soffit, stool, task, taskbar, trestle } from './refectoryKit'
import { drawing, service } from './refectoryTrades'
import { wrapping, freight, receiver } from './refectoryPacking'
import { cloakroom, weaving, bathBench, locksmith } from './refectoryCloak'
import { apothecary, wicketLight } from './benchroomGauge'
import { sewing } from './benchroomPress'

function lockerBank(r:Room,x:number){
  const {box,field,bead}=r
  box(coal,x,1.293,.42,3.683,2.559,.699)
  let edge=x-1.759
  for(const [j,w] of [1.029,.514,.633,.672,.674].entries()){
    const u=edge+w*.5
    const n=j===0?1:j===1?3:j%2?1:2
    for(let i=0;i<n;i++){
      const y=.133+(i+.5)*2.293/n
      box((j+i)%3?field:r.wall,u,y,.789,w-.024,2.293/n-.023,.096)
      box(gun,edge+w-.11,y+.047,.851,.109,.203,.059)
      box(bead,edge+w-.112,y+.051,.891,.064,.137,.038)
    }
    edge+=w
  }
  bathBench(r)
  taskbar(r,x,1.198,2.637,2.743,true)
}

function bolts(r:Room,x:number){
  const {box,t,at}=r
  trestle(r,x,.973,2.843,.787,ash,.851)
  for(const s of pair){
    box(r.field,x+s*1.219,1.545,.931,.147,1.544,.547)
    box(brass,x+s*1.217,2.241,.973,.087,.207,.627)
  }
  t.pipe(steel,at(x-1.301,2.271,1.138),at(x+1.301,2.271,1.138),.037,8)
  for(const [i,cloth] of [navy,chalk,leather].entries()){
    const u=x+(i-1)*.618
    const k=.749+i*.138
    t.pipe(cloth,at(u-.273,2.271,1.138),at(u+.273,2.271,1.138),.141,11)
    for(let j=0;j<5;j++){
      const a=u+(j-2)*.093
      const length=k+.057*Math.sin(i+j)
      const tuck=.026*(j%2)
      box(cloth,a,2.265-(length+tuck)/2,1.218+.024*(j%2),.106,length-tuck,.073)
      box(i%2?ash:pearl,a,2.332-length,1.252+.024*(j%2),.087,.047,.023)
    }
  }
  box(r.wall,x,2.382,.969,2.691,.164,.361)
  taskbar(r,x,1.593,2.421,2.589,false)
  // The press shoe is raised clear of a folded stack. Steam is supplied
  // through the brass swivel on a separate wall valve.
  const a=-.626
  trestle(r,a,1.192,2.169,.84,elm,.892)
  box(r.wall,a,1.793,.157,2.329,1.907,.178)
  box(leather,a,1.526,.688,1.683,.203,.413)
  t.pipe(nickel,at(a,1.473,.696),at(a,2.377,.696),.099,9)
  box(steel,a,2.389,.491,.343,.139,.716)
  t.pipe(brass,at(a-.626,1.56,.691),at(a-.636,soffit,.681),.044,8)
  box(chalk,a,1.411,.937,1.717,.128,.786)
  t.beam(brass,at(a,1.486,.752),at(a+.538,1.997,1.293),.028,.031)
  box(ash,a+.546,1.991,1.306,.314,.078,.078)
  box(gun,a,.883,1.204,1.866,.107,.638)
  r.pan(chalk,a-.303,.986,1.195,1.059,.137,.523,.047)
  r.pan(flax,a-.289,1.083,1.174,.946,.103,.487,.044)
  box(opal,a,2.289,.711,1.37,.104,.133)
  r.light(a,2.197,.783,.913,.794)
}

// A mortar and balance are paired with a closed cold cabinet. Dedicated
// pickups use the insulated small drawer under the temperature witness.
function compound(r:Room,x:number){
  const {box,t,at}=r
  trestle(r,x,.819,3.178,.903,pearl,1.184,true)
  box(jade,x,1.494,.152,3.026,1.343,.134)
  box(r.field,x,2.261,.349,3.207,.598,.648)
  for(const s of pair){
    box(chalk,x+s*.773,2.272,.658,1.497,.496,.117)
    box(steel,x+s*.42,2.121,.722,.327,.029,.039)
  }
  box(task,x,1.958,.559,2.409,.046,.137)
  r.light(x,1.922,.788,1.393,1.217,true)
  const a=x-.718
  box(tea,a,.96,.88,1.098,.119,.724)
  t.pipe(nickel,at(a,1.016,.852),at(a,1.211,.852),.099,9)
  t.turn(brass,at(a,1.18,.851),[[0,0],[.009,.162],[.089,.329],[.113,.338],
    [.117,.31],[.071,.226],[.029,.125],[.028,0]],13,vertical)
  const u=x+.607
  t.pipe(steel,at(u+.266,.891,.68),at(u+.266,1.869,.68),.038,9)
  box(gun,u+.139,1.591,.684,.348,.061,.103)
  t.turn(pearl,at(u,.897,.686),[[0,0],[0,.163],[.098,.21],[.361,.193],
    [.525,.084],[.679,.079],[.696,0]],12,vertical)
  t.pipe(rust,at(u,1.556,.686),at(u,1.691,.686),.119,10)
  box(steel,u,1.032,.866,.246,.136,.071)
  box(paper,u,1.034,.902,.192,.098,.037)
  const v=-.462
  box(steel,v,1.251,.566,2.489,2.481,.956)
  box(r.field,v,1.281,1.05,2.27,2.201,.098)
  box(chalk,v-.493,1.263,1.126,1.186,1.934,.093)
  box(nickel,v+.004,1.395,1.192,.064,.716,.111)
  box(r.bead,v-.579,1.558,1.178,.156,.517,.039)
  box(r.bead,v-.572,1.553,1.196,.516,.161,.042)
  const q=v+.621
  box(coal,q,1.835,1.119,.793,.589,.099)
  box(task,q-.108,1.836,1.172,.365,.077,.029)
  for(const y of [.596,1.156]){
    box(steel,q,y,1.138,.839,.533,.102)
    box(seal,q,y+.063,1.188,.556,.134,.053)
    box(pearl,q,y+.102,1.223,.461,.068,.044)
  }
  taskbar(r,v,1.393,2.243,2.769,true)
}

// Blue Run's water lab has a centrifuge, small settling stage and an
// independent inspection microscope facing the viewing strip.
function assay(r:Room,x:number){
  const {box,t,at}=r
  const a=-.417
  box(tea,a,1.342,.19,3.236,2.637,.218)
  box(steel,a,.354,.586,3.283,.682,.869)
  box(nickel,a,.751,.704,3.391,.153,1.173)
  for(const s of pair){
    const q=a+s*.766,high=s<0?1.943:2.225
    t.pipe(slate,at(q,.809,.754),at(q,.993,.754),.439,12)
    t.pipe(s<0?pearl:jade,at(q,.986,.754),at(q,high,.754),.362,13)
    t.pipe(steel,at(q,high-.057,.754),at(q,high+.127,.754),.394,12)
    t.pipe(nickel,at(q,high+.063,.754),at(q,soffit,.754),.093,9)
    box(r.field,q,1.451,1.106,.211,.654,.083)
    box(chalk,q,1.458,1.161,.073,.496,.064)
  }
  taskbar(r,a,1.574,3.083,2.618,true)
  const z=r.d-1.171
  trestle(r,x,z,2.938,.872,pearl,.897,true)
  box(steel,x+.626,1.017,z,.952,.317,.711)
  t.pipe(slate,at(x+.625,1.142,z),at(x+.625,1.257,z),.349,12)
  t.turn(jade,at(x+.625,1.231,z),[[0,.312],[.071,.302],[.111,.216],[.113,0]],12,vertical)
  const u=x-.787
  box(tea,u,.919,z,.817,.106,.776)
  t.pipe(steel,at(u-.271,.944,z-.092),at(u-.271,1.696,z-.092),.052,8)
  box(gun,u-.068,1.139,z+.016,.613,.068,.489)
  box(nickel,u-.051,1.632,z-.032,.561,.211,.203)
  t.pipe(steel,at(u+.077,1.258,z),at(u+.077,1.699,z),.103,10)
  t.pipe(coal,at(u+.076,1.674,z),at(u+.154,1.918,z-.172),.067,8)
  t.pipe(brass,at(u+.081,1.201,z),at(u+.081,1.31,z),.066,9)
  box(opal,u+.073,1.175,z,.199,.029,.211)
  taskbar(r,x,z,2.07,2.342,true)
  stool(r,x-.613,z-.799)
}

function packageTable(r:Room,x:number,z:number){
  const {box,t,at}=r
  const y=.688
  trestle(r,x,z,2.951,y,elm,1.141,true)
  box(flax,x-.183,y+.244,z,1.183,.499,.926)
  box(ash,x-.181,y+.482,z+.011,1.199,.063,.937)
  box(chalk,x-.325,y+.278,z+.462,.403,.207,.023)
  for(const s of pair){
    const u=x-.172+s*.403
    box(gun,u,y+.263,z+.477,.038,.534,.019)
    box(gun,u,y+.517,z+.004,.036,.019,.971)
  }
  const a=x+1.013
  box(r.field,a,y+.061,z,.563,.128,.679)
  t.pipe(steel,at(a,y+.099,z),at(a,y+.333,z),.081,9)
  t.pipe(brass,at(a,y+.285,z),at(a,y+.402,z),.224,11)
  box(paper,a,y+.346,z+.179,.216,.078,.093)
}

export function counter(r:Room){
  const {name,w,d,box}=r
  if(name==='SILK')return weaving(r)
  if(name==='COATS')return cloakroom(r)
  const linen=name==='LINEN',wet=name==='PHARMACY'||name==='SAMPLES'
  const secure=name==='LOCKERS',cases=name==='ORDERS'||name==='FREIGHT'
  const side=name==='ORDERS'||name==='KEYS'||name==='SAMPLES'?-1:1
  const x=side*(w*.5-2.328)
  service(r,-side*(w*.5-1.324))
  if(secure)lockerBank(r,x)
  else if(linen)bolts(r,x)
  else if(name==='PHARMACY')compound(r,x)
  else if(name==='SAMPLES')assay(r,x)
  else if(name==='ORDERS')wrapping(r,x)
  else if(name==='FREIGHT')freight(r,x)
  else locksmith(r,x)
  if(!wet&&!secure&&!linen&&!cases)taskbar(r,x,1.331,2.437,2.367,false)
  const front=d-.794
  // Counter return by the door. Space between the desk and the specialist
  // bench is kept free for collection rather than filled with stock.
  const u=-x+.283*side
  box(coal,u,.129,front,2.467,.234,.717)
  box(r.field,u,.546,front,2.693,.762,.782)
  box(r.bead,u,.438,front+.396,2.558,.03,.032)
  box(linen?ash:wet?chalk:elm,u,.946,front,2.836,.126,.867)
  box(r.wall,u,.698,front+.377,2.437,.284,.088)
  box(gun,u+.679,1.041,front,.684,.089,.487)
  box(nickel,u+.679,1.154,front-.116,.282,.167,.089)
  box(seal,u+.679,1.318,front-.106,.514,.286,.092)
  box(slate,u+.679,1.318,front-.051,.467,.244,.022)
  box(pearl,u+.571,1.324,front-.031,.124,.104,.021)
  box(wet?task:opal,u+.763,1.274,front-.032,.142,.023,.017)
  if(!(linen||name==='PHARMACY')){
    box(clay,u-.47,1.014,front-.036,.682,.024,.477)
    box(paper,u-.412,1.031,front-.052,.387,.016,.283)
  }
  if(linen||secure||name==='PHARMACY'||name==='FREIGHT')wicketLight(r,u,front)
  else taskbar(r,u,front-.097,1.733,2.158,wet)
  stool(r,u-.287,front-.893,linen?wine:navy)
  if(name==='FREIGHT'){
    receiver(r,x-.181,front+.063)
  }else if(name==='ORDERS'){
    packageTable(r,x-.228*side,front-.024)
  }else if(linen){
    sewing(r,x-.17,front-.164)
  }else if(name==='PHARMACY'){
    apothecary(r,x-.183,front-.152)
  }else if(name==='KEYS'){
    drawing(r,x+.17,front-.123,steel,true)
  }
}
