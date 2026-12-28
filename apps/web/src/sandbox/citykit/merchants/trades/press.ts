import { metal } from '../../../port/metalwork'
import { type Rig, ahead, berry, bronze, ebony, edge, grout, gun,
  milk, nickel, oak, pair, pearl, seal, steel, up, zinc } from './kit'

const rag=metal.grit(0xddd0b2),vellum=metal.grit(0xf1e6c8),newsprint=metal.grit(0xbbaa87)
const litho=metal.grit(0x244050),carmine=metal.grit(0x94332b),pine=metal.grit(0x335450)
const paint=metal.enamel(0x243936),wash=metal.carbon(0x281e1c),fox=metal.cord(0x965a32)

// Two ink blocks, a knocked-out strip and the narrow columns of a
// broadsheet. The lino block changes by port, as does the stock.
function proof(b:Rig,x:number,y:number,z:number,w:number,h:number,edition:number){
  const {box,rod,t,at,dry,ice,fine}=b
  const ink=edition%2?carmine:ice?litho:pine
  const paper=edition%2?rag:vellum
  box(paper,x,y,z,w,h,.019)
  box(ink,x,y+h*.372,z+.01,w*.835,h*.092,.009)
  const u=x-(w*.109),v=y+.025*h
  box(ice?newsprint:ink,u,v,z+.011,w*.581,h*.422,.008)
  box(wash,x+w*.314,y+.112*h,z+.012,w*.169,h*.226,.012)
  if(!fine)return
  // A sun, a cut silhouette of a headland and a second colour run.
  const r=Math.min(w,h)*(dry?.078:.055)
  rod(ice?litho:rag,[u+w*.149,v+h*.083,z+.014],[u+w*.149,v+h*.083,z+.019],r,13)
  for(const s of pair){
    const q=at(u+w*(s<0?-.112:.077),v,z+(s<0?.015:.0163))
    const a=dry?.139:ice?.051:.012,k=s<0?.092:.031
    t.loft(s<0?vellum:ice?pine:carmine,[
      [-h*(s<0?.151:.172),.002,w*.138,0],
      [h*k,.002,w*a,0,0,w*.034*b.p.side],
    ],q,up)
  }
  box(ice?litho:rag,u,v-h*.124,z+.018,w*.456,h*.021,.006)
  box(ink,x,y+h*.278,z+.012,w*.861,.008,.008)
  for(let i=0;i<3;i++){
    const dx=w*(i-1)*.281
    box(wash,x+dx,y-.257*h,z+.011,w*.238,h*.037,.007)
    for(let j=0;j<4;j++){
      const len=w*(j===3?.092+.017*i:.224)
      box(grout,x+dx-.109*w+len*.5,y-h*(.307+.037*j),z+.011,len,h*.012,.009)
    }
  }
}

// Open spokes on a cast rim. The small wrist pin drives the crank arm
// from the back, with a polished stub and free-running handle outboard.
function wheel(b:Rig,x:number,y:number){
  const {rod,t,at,fine}=b
  const c=at(x,y,.682)
  rod(steel,[x,y,.422],[x,y,.765],.102,14)
  t.band(paint,c,-.049,.044,.416,.367,fine?.009:0,fine?30:15,ahead)
  const pin=.923
  for(let j=0;j<6;j++){
    const a=pin+j*Math.PI/3
    rod(paint,[x+.072*Math.cos(a),y+.072*Math.sin(a),.674],
      [x+.391*Math.cos(a),y+.391*Math.sin(a),.674],.033,7,.021)
  }
  rod(bronze,[x,y,.743],[x,y,.784],.072,12)
  const u=x+.302*Math.cos(pin),v=y+.302*Math.sin(pin)
  rod(nickel,[u,v,.601],[u,v,.788],.033,9)
  rod(ebony,[u,v,.734],[u,v,.822],.041,11,.037)
  if(!fine)return
  t.band(zinc,c,.036,.049,.405,.387,0,27,ahead)
  rod(gun,[x,y,.778],[x,y,.81],.041,6)
  t.beam(steel,at(u,v,.618),at(x+.395,y+.316,.614),.052,.027)
  rod(bronze,[x+.395,y+.316,.481],[x+.395,y+.316,.645],.049,11)
}

// Rotary proofing press. The supply roll and wet web sit between the
// cheeks, with the take-off shelf projecting just beyond the cutter.
function rotary(b:Rig,x:number,w:number,binder:boolean){
  const {box,rod,t,at,plate,fine,ice,dry,bolt}=b
  const left=x-w*.5,r=x+w*.5
  const housing=ice?b.wall:dry?wash:paint
  const u=left+.469,c=x+.366,rack=w-.974,a=rack*.5
  box(gun,x,.087,.466,w-.017,.142,.597,.014)
  box(housing,x,.411,.426,w-.106,.557,.504,.019)
  box(steel,x,.687,.432,w-.047,.087,.592,.012)
  plate(housing,u,.946,.359,.607,.718,.402,.122)
  wheel(b,u,.984)
  box(ebony,c,.448,.679,rack-.125,.302,.038)
  box(steel,c,.454,.698,rack-.17,.241,.019)
  const span=Math.min(rack-.264,binder?1.296:1.891)
  const q=span*.5
  const height=binder?1.735:2.102
  for(const s of pair){
    const v=c+s*a
    plate(housing,v,1.084,.384,.121,.817,.401,.052)
    box(gun,v,(height+1.29)*.5,.319,.09,height-1.22,.134)
    box(steel,v,height-.032,.351,.115,.191,.191,.016)
    if(fine){
      box(bronze,v,.944,.589,.076,.287,.023)
      for(const y of [.856,1.027])bolt(v,y,.6005,.011)
      box(nickel,v,height+.064,.342,.079,.026,.082)
    }
  }
  rod(zinc,[c-a-.082,height,.353],[c+a+.078,height,.353],.049,11)
  rod(binder?fox:rag,[c-q,height,.353],[c+q,height,.353],.202,19)
  const h=height-1.219
  box(binder?fox:newsprint,c,height-h*.5,.542,span-.029,h+.005,.023)
  for(const [i,y] of [1.326,1.103,.891].entries()){
    rod(i===1?seal:i?steel:bronze,[c-a-.04,y,.483],[c+a+.061,y,.483],i===1?.109:.088,14)
    if(fine)rod(edge,[c-q+.018,y,.483],[c+q-.012,y,.483],i===1?.112:.092,16)
  }
  box(gun,c,.806,.664,rack-.116,.052,.318,.009)
  box(rag,c,.867,.687,span-.082,.076,.237)
  if(!fine)return
  // Roll end collars, the stock guide fingers and hinged oil cups.
  for(const s of pair){
    const e=c+(q+.013)*s
    rod(zinc,[e-.018,height,.353],[e+.018,height,.353],.15,14)
    box(nickel,c+s*(q-.028),.853,.688,.027,.116,.248)
    box(steel,u+s*.18,1.319,.423,.137,.096,.162,.012)
    rod(bronze,[u+s*.18,1.349,.441],[u+s*.18,1.425,.441],.041,9)
  }
  box(seal,c,.431,.711,rack-.313,.102,.019)
  for(let j=0;j<6;j++)box(zinc,c+(j-2.5)*.113,.427,.719,.072,.073,.011)
  box(bronze,u,.425,.681,.284,.103,.024)
  box(wash,u,.425,.693,.218,.048,.01)
  for(let j=0;j<3;j++)box(steel,c-q+.064+j*.033,.91,.603,.017,.107,.164)
  if(!binder){
    box(litho,c,1.653,.554,span*.785,.052,.008)
    for(let j=0;j<5;j++)box(grout,c+(j-2)*span*.157,1.531,.555,span*.116,.135,.009)
  }
  // A split steel hood, wall brackets and a shielded task lamp.
  const hood=height+.369
  for(const d of [-.214,.207])box(gun,x+w*d,hood,.287,.056,.091,.371)
  t.loft(housing,[[-.051,.162,w*.396,.029],[.044,.082,w*.376,.022]],at(x,hood,.482),up)
  box(ice?pearl:milk,x,hood-.057,.491,w*.693,.039,.198)
  box(steel,r-.117,.506,.683,.068,.149,.017)
}

// The bed carries a gathered book under a screw clamp. A row of flat
// drawers lives below it. The brasses are recessed into the pulls.
function nippingPress(b:Rig,x:number,w:number,binder:boolean){
  const {box,rod,fine,ice,bolt}=b
  const body=ice?steel:ebony
  box(wash,x,.097,.432,w-.124,.162,.503)
  box(body,x,.523,.451,w-.053,.729,.563,.014)
  box(oak,x,.898,.472,w,.082,.649,.013)
  const n=fine?6:3
  for(let j=0;j<n;j++){
    const y=.231+(j+.5)*.578/n
    box(j===2?b.wall:oak,x,y,.737,w-.141,.578/n-.015,.024)
    if(fine){
      box(bronze,x,y,.751,.169,.052,.015)
      box(rag,x,y,.759,.131,.031,.006)
      for(const s of pair)box(gun,x+s*w*.316,y,.764,.116,.029,.044,.005)
    }
  }
  const v=x-.179,d=Math.min(.41*w-.154,.733)
  const y=binder?1.765:1.562
  box(steel,v,.979,.447,2*d+.194,.107,.524,.009)
  for(const s of pair){
    const a=v+d*s
    rod(nickel,[a,.993,.439],[a,y+.119,.439],.038,10)
    box(gun,a,y,.439,.11,.127,.167)
    if(fine){
      rod(bronze,[a,y+.035,.439],[a,y+.103,.439],.061,6)
      rod(steel,[a,1.021,.439],[a,1.113,.439],.058,10)
    }
  }
  const fill=binder?.307:.151
  box(b.field,v,1.053,.467,d*1.52,.063,.428,.006)
  box(rag,v,1.08+fill*.5,.471,d*1.473,fill,.383)
  box(berry,v,1.089+fill,.464,d*1.53,.037,.416)
  box(body,v,1.151+fill,.443,d*2+.096,.106,.407,.013)
  box(paint,v,y,.442,d*2+.207,.1,.229,.017)
  rod(gun,[v,1.186+fill,.438],[v,y+.309,.438],.05,11)
  rod(bronze,[v,y-.098,.438],[v,y+.106,.438],.093,13)
  rod(edge,[v-.413,y+.255,.438],[v+.456,y+.255,.438],.025,9)
  for(const s of pair){
    const u=v+.022+s*.411
    rod(ebony,[u-.073,y+.255,.438],[u+.073,y+.255,.438],.044,9)
  }
  if(fine){
    for(let j=0;j<6;j++){
      const p=y+.101+.021*j
      rod(zinc,[v,p,.438],[v,p+.011,.438],.056,8)
    }
    for(const s of pair)bolt(v+d*s,1.16+fill,.6465,.016)
    const a=x+w*.5-.201
    box(ebony,a,.959,.498,.302,.071,.351,.009)
    for(const s of pair){
      const u=a+.063*s
      rod(seal,[u,.987,.463],[u,1.128,.463],.052,10,.065)
      rod(bronze,[u,1.114,.463],[u,1.171,.463],.041,9)
    }
  }
}

function drying(b:Rig,x:number,w:number,binder:boolean){
  const {box,fine,rod}=b
  const y=binder?2.927:2.791
  for(const s of pair)box(steel,x+s*w*.43,y,.175,.077,.129,.16)
  rod(bronze,[x-.46*w,y,.24],[x+.46*w,y,.24],.023,9)
  const n=w>3.45?3:2
  for(let j=0;j<n;j++){
    const u=x+w*.771*((j+.5)/n-.5),h=binder?.633:.722
    const size=Math.min(.714,w*.673/n)
    proof(b,u,y-.037-h*.5,.259,size,h,b.p.scheme+j)
    for(const s of pair){
      const v=u+.284*s*size
      box(ebony,v,y-.031,.262,.043,.113,.041)
      if(fine)box(zinc,v,y-.025,.285,.046,.037,.013)
    }
  }
}

// Clamshell covers, exposed sections and the cloth spine. Alternate
// bays carry a standing prospectus in front of a lower, stepped folio.
function volume(b:Rig,x:number,y:number,z:number,w:number,j:number){
  const {box,fine}=b
  const cover=[berry,pine,fox,b.field][j%4]
  box(cover,x,y+.046,z,w,.102,.318,.006)
  box(vellum,x+.022,y+.046,z+.043,w-.057,.079,.254)
  if(!fine)return
  box(cover,x-w*.5+.031,y+.047,z+.152,.078,.106,.044,.009)
  for(const v of [-.011,.009])box(newsprint,x+.038,y+.048+v,z+.17,w-.127,.004,.004)
}

function showcase(b:Rig,x:number,w:number,binder:boolean){
  const {box,fine,p,rod}=b
  const z=(p.depth+1.407)*.5
  const level=binder?.677:.745
  box(ebony,x,level*.5-.006,z-.037,w-.173,level-.043,.369)
  box(b.field,x,level*.51,z+.154,w-.233,level*.621,.049)
  box(oak,x,level-.034,z,w,.068,.489,.012)
  const d=x-.214*w
  const width=Math.min(.782,.453*w)
  box(steel,d,level+.017,z+.058,width+.071,.043,.234)
  box(ebony,d,level+.321,z+.091,width+.034,.658,.068,.009)
  proof(b,d,level+.334,z+.131,width,.606,b.p.index)
  box(bronze,d,level+.055,z+.15,width+.084,.065,.037)
  const a=x+w*.237,h=Math.min(.678,.381*w)
  const n=binder?4:2
  for(let j=0;j<n;j++)volume(b,a+.024*Math.sin(j*4.3),level+.096*j,z-.011-.009*j,h-j*.023,j+p.scheme)
  if(!fine)return
  for(const s of pair){
    const v=x+w*.396*s
    box(bronze,v,.121,z+.142,.053,.13,.104)
    rod(bronze,[v,.399,z+.148],[v,level+.015,z+.148],.016,8)
  }
  box(b.bead,x,level-.041,z+.244,w-.075,.016,.009)
}

export function press(b:Rig){
  const {span,mid,p,box,ice,fine}=b
  const binder=p.m.business==='bindery'
  const s=(binder?1:-1)*(p.scheme===1?-1:1)
  const w=span-.456,first=w*(binder?.494:.532),last=w-first
  const a=mid-s*(last*.5+.047),q=mid+s*(first*.5+.047)
  rotary(b,a,first,binder)
  nippingPress(b,q,last,binder)
  drying(b,q,last,binder)
  showcase(b,q,Math.min(last-.026,2.355),binder)
  // Keep the sight line to the drive crank clear below the window.
  const z=(p.depth+1.407)*.5,v=a+.079
  const width=Math.min(1.631,first-.492)
  box(steel,v,.189,z,width-.111,.346,.394)
  box(binder?oak:b.field,v,.368,z,width,.061,.461,.009)
  const u=v-width*.207
  volume(b,u,.397,z,.544,1)
  volume(b,u+.028,.493,z-.012,.483,2)
  box(ebony,v+.243*width,.486,z,.474,.194,.354,.012)
  if(fine){
    for(let j=0;j<5;j++){
      const x=v+.243*width
      // Each signature seats in the same tray. The high index tabs
      // belong at the back so the shorter title leaves stay visible.
      const height=.131+.033*(4-j)
      box(j%2?rag:newsprint,x,.536+height*.5,z-.121+j*.064,.411-j*.007,height,.044)
    }
    box(bronze,v+width*.243,.521,z+.178,.176,.064,.018)
  }
  // The proof bar is screwed to the wall and grazes the hanging pages.
  box(gun,q,3.053,.262,last*.91,.114,.321)
  box(ice?pearl:milk,q,2.997,.327,last*.843,.031,.113)
}
