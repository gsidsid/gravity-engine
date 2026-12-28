import { metal } from '../../port/metalwork'
import { mainDoor } from './salesPlan'
import { sill, top, salesPanes } from './salesGlass'
import type { Gallery } from './salesKit'
import { seal, iron, nickel, sides, steel } from './yard'

// Roll the glazing edge behind a continuous sill. Independent compression
// shoes at the ends allow the long sheets to move as the weather changes.
function screens(b:Gallery){
  const {box,v,u,field,trim,fine,mid,slab,mullions,atelier,salon}=b
  const left=mullions[0],right=mullions[mullions.length-1]
  const z=v-.461
  slab(iron,left-.099,right+.094,z-.23,z+.224,.006,sill+.002)
  slab(b.frame,left-.127,right+.189,z-.292,z+.205,top-.003,3.731)
  slab(field,right+.031,u-.459,z-.356,z+.263,.007,3.709)
  for(const x of mullions){
    box(field,x,1.615,z,.142,3.053,.342)
    if(!mid)continue
    box(seal,x,1.541,z+.145,.132,2.757,.073)
    box(salon?trim:atelier?nickel:steel,x,1.572,z+.178,.072,2.824,.039)
    if(!fine)continue
    for(const y of [.334,2.781]){
      box(iron,x,y,z+.203,.163,.178,.061,.012)
      for(const h of sides)b.t.pipe(nickel,[x+h*.047,y,z+.223],[x+h*.047,y,z+.244],.015,8)
    }
  }
  if(!mid)return
  for(const q of salesPanes(b.family)){
    const {x,width}=q
    const gasket=metal.elastic(b.ice?0x2b383b:0x262927)
    box(gasket,x,sill-.011,z,width-.011,.051,.167)
    box(gasket,x,top+.02,z,width-.017,.071,.175)
    box(atelier?b.lining:trim,x,.139,z+.223,width-.068,.078,.106)
    box(b.frame,x,2.984,z+.186,width-.098,.115,.136)
    // Low-iron viewing zone, two tiny frit markers at the outer returns.
    // These locate the heavy glass without running a band across the cars.
    if(!fine)continue
    for(const sign of sides){
      const a=x+sign*(width*.5-.131)
      box(gasket,a,.212,z,.18,.071,.118,.007)
      box(nickel,a,.234,z+.048,.156,.061,.057,.006)
      box(gasket,a,2.935,z,.161,.067,.115,.009)
    }
    if(b.ice){
      box(steel,x,.126,z-.211,width-.101,.128,.172,.016)
      for(const i of sides)box(b.task,x+i*.24*width,.178,z-.264,width*.425,.048,.021)
    }else if(b.dry){
      const n=Math.ceil(width/.46)
      for(let i=0;i<n;i++)box(seal,x+width*((i+.5)/n-.5),.125,z+.277,.164,.021,.019)
    }
  }
}

function entrance(b:Gallery){
  const {v,box,lid,fine,mid,ice,dry,field,trim,task}=b
  const x=mainDoor
  const z=v-.458
  box(field,11.097,1.808,z,.871,3.599,.619)
  box(b.frame,x,3.239,z,3.178,1.003,.687)
  for(const s of sides){
    const u=x+s*1.341
    box(iron,u,1.463,z,.233,2.893,.658,.021)
    if(!mid)continue
    box(trim,u,1.454,z+.327,.139,2.739,.093,.015)
    box(seal,u-s*.062,1.351,z-.289,.073,2.593,.165)
    box(b.fieldLight,u,.306,z+.327,.207,.582,.152,.027)
    box(nickel,u,.548,z+.411,.151,.036,.036)
    if(!fine)continue
    box(task,u,2.332,z+.372,.061,.681,.035)
    for(let j=0;j<3;j++)box(steel,u,.208+.05*j,z+.406,.117,.011,.013)
  }
  if(!mid)return
  // Dry-side access reader and the flush overhead presence sensor.
  lid(seal,10.972,1.321,v-.116,.267,.421,.097,.036)
  lid(steel,10.972,1.328,v-.103,.232,.367,.035,.018)
  lid(iron,10.97,1.356,v-.092,.179,.227,.028,.013)
  box(b.task,10.972,1.408,v-.091,.117,.017,.012)
  box(b.task,x,2.742,z+.069,2.168,.038,.153)
  lid(seal,x,2.846,v-.086,.327,.123,.087)
  if(fine){
    b.t.pipe(steel,[x,2.847,v-.104],[x,2.847,v-.064],.045,10)
    b.t.pipe(iron,[x,2.847,v-.077],[x,2.847,v-.058],.034,10)
    b.stamp('OPEN',10.972,1.328,v-.088,.143,.031,task)
  }
  if(ice){
    // A second air knife on the indoor side protects the heated passage.
    box(iron,x,2.992,v-1.719,2.647,.279,.418,.032)
    for(let i=0;i<4;i++)box(steel,x,2.847,v-1.862+.091*i,2.428,.051,.034)
  }else if(dry){
    box(b.wall,x,3.349,v-1.242,2.868,.729,1.158)
    for(let j=0;j<5;j++)box(trim,x,2.981,v-.825-j*.205,2.622,.168,.116)
  }else{
    box(b.fieldLight,x,3.351,v-1.192,2.327,.682,1.019,.021)
    box(task,x,3.017,v-1.233,1.923,.081,.339)
  }
  b.lamp(x,2.682,z,1.982)
}

// Different front sections are tied into the existing 1 m-deep parking
// fascia. No banner or projecting canopy crosses the property line.
function salon(b:Gallery){
  const {u,v,box,slab,field,trim,mark,mid,fine}=b
  const l=7.695,r=u-.568,x=(l+r)*.5,w=r-l
  slab(field,l,r,v-.531,v-.191,3.037,4.977)
  box(iron,x,3.074,v-.299,w+.202,.107,.361)
  box(trim,x,4.959,v-.183,w+.121,.141,.126)
  mark(x,4.118,v-.073,w*.71,.903,.147)
  if(!mid)return
  box(trim,x,3.169,v-.176,w-.144,.053,.091)
  box(b.task,x,3.085,v-.104,w-.238,.024,.059)
  // Fine brass reveals, mill-scaled sides and discrete hanging canisters.
  for(const s of sides){
    const a=x+s*(w*.5-.22)
    box(trim,a,4.014,v-.172,.112,1.698,.191,.015)
    if(fine)for(let i=0;i<10;i++){
      const q=a-s*(.216+.107*i)
      box(i%3===0?trim:b.fieldLight,q,4.048,v-.173,.039,1.568-.058*i,.057)
    }
    box(seal,a,4.477,v-.082,.083,.339,.049)
    box(b.task,a,4.48,v-.055,.046,.261,.032)
  }
}

function studio(b:Gallery){
  const {u,v,box,lid,field,ink,trim,mid,mark}=b
  const x=11.382,right=u-.483
  // Glazed ceramic return with a separate corner cartouche on the door.
  box(field,(right+13.939)*.5,3.808,v-.386,right-13.939,1.631,.362)
  box(ink,(right+14)*.5,4.733,v-.396,right-14.072,.443,.41)
  lid(trim,x,4.017,v-.161,6.824,2.031,.486,.613)
  lid(field,x,4.017,v-.127,6.656,1.889,.121,.559)
  mark(x,4.031,v-.047,5.852,1.028,.097)
  if(!mid)return
  const l=14.854
  for(const q of salesPanes(b.family)){
    const a=Math.max(l,q.x-.5*q.width),c=q.x+.5*q.width,h=(a+c)*.5
    box(b.fieldLight,h,3.596,v-.22,c-a-.093,.922,.142,.036)
    box(trim,h,3.993,v-.134,c-a-.153,.084,.077)
    box(b.task,h,3.167,v-.147,c-a-.181,.033,.061)
  }
  if(b.fine)for(let j=0;j<9;j++)box(steel,15.27+j*.202,4.699,v-.194,.123,.273,.064,.011)
}

function works(b:Gallery){
  const {u,v,box,slab,field,trim,mid,fine}=b
  const l=7.662,r=u-.596,x=(l+r)*.5
  slab(b.wall,l,r,v-.575,v-.266,3.029,4.993)
  for(const y of [3.217,4.91]){
    box(iron,x,y,v-.262,r-l+.236,.284,.274)
    if(mid)box(steel,x,y+.086,v-.131,r-l+.076,.051,.069)
  }
  const k=13.366
  box(field,k,4.056,v-.195,10.721,1.568,.182)
  b.mark(k,4.033,v-.037,9.823,.922,.091)
  if(!mid)return
  for(const q of b.cars){
    const l=q.x+q.u+.091
    box(trim,l,4.041,v-.23,.357,1.838,.287,.029)
    box(b.fieldLight,l,4.151,v-.147,.414,.622,.168,.022)
    if(fine)for(const s of sides)b.t.pipe(nickel,[l,4.164+s*.185,v-.08],[l,4.164+s*.185,v-.044],.043,8)
  }
  for(let i=0;i<4;i++){
    const a=8.23+i*3.35
    box(trim,a,3.292,v-.122,.419,.173,.127,.014)
    box(steel,a,3.288,v-.064,.212,.085,.068)
  }
}

export function displayWall(b:Gallery){
  screens(b)
  entrance(b)
  if(b.salon)salon(b)
  else if(b.atelier)studio(b)
  else works(b)
}
