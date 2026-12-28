import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bench, berry, bronze, chalk, ebony, edge, flax,
  flint, grout, gun, jade, linen, milk, nickel, oak, oil, pair, pearl,
  putty, seal, steel, terracotta, up, warm, zinc } from './kit'

const bran=metal.grit(0xbb874d),wax=metal.ceramic(0xb06739)
const leaf=metal.grit(0x465332),root=metal.grit(0x944829)
const deep=metal.enamel(0x233f43),cool=metal.enamel(0x748f86)
const oxide=metal.grit(0x87362b),umber=metal.cord(0x875535)

// The face of an insulated reach-in. Shutter pulled halfway across
// the compartment, a single cold box in the loading position, and a
// water loop over the evaporator behind the translucent strip curtain.
function coldRoom(b:Rig,x:number,w:number){
  const {ice,dry,box,rod,bolt,fine}=b
  const skin=ice?putty:dry?cool:jade
  const h=ice?2.731:dry?2.394:2.562
  const sill=ice?.581:dry?.782:.695
  box(gun,x,.137,.444,w-.096,.242,.579)
  box(skin,x,.5*sill+.058,.453,w-.012,sill-.109,.676,.016)
  box(seal,x,.257,.784,w-.314,.191,.046)
  box(nickel,x,sill-.023,.492,w-.108,.064,.682)
  box(deep,x,(sill+h)*.5,.153,w-.088,h-sill+.062,.114)
  box(skin,x,h-.142,.466,w-.008,.341,.711,.021)
  const high=h-.309
  box(gun,x,h-.127,.81,w-.351,.172,.047)
  box(pearl,x,high,.623,w-.277,.051,.171)
  for(const sign of pair){
    const u=x+(w*.5-.088)*sign
    box(skin,u,(sill+high)*.5,.514,.157,high-sill+.083,.58)
    box(nickel,u,(sill+high)*.5,.796,.069,high-sill-.059,.044)
    if(fine)for(const y of [sill+.117,high-.139])bolt(u,y,.818,.012)
  }
  // A timber return crate is held above the drain. Leave the right
  // half open for a hand truck instead of stacking merchandise.
  const a=x+w*.124
  box(ice?steel:ebony,a,sill+.061,.436,w*.456,.129,.451)
  box(ice?cool:oak,a,sill+.209,.427,w*.423,.286,.419)
  box(steel,a,sill+.335,.448,w*.395,.112,.46)
  box(putty,a+.039,sill+.392,.481,w*.369,.058,.422)
  box(gun,a,sill+.238,.63,.278,.084,.043)
  const hand=dry?1:-1
  const c=x+hand*w*.27,l=(high-sill-.087)/(ice?6:dry?3:5)
  for(let j=0;j<(ice?6:dry?3:5);j++){
    const u=sill+.046+l*(j+.5)
    box(j===0?steel:skin,c,u,.721,w*.276,l-.016,.073)
  }
  box(nickel,c-hand*w*.139,(sill+high)*.5,.748,.043,high-sill+.011,.103)
  const rt=x-hand*.216*w
  const v=high-.314
  box(steel,rt,v,.216,w*.351,.502,.097)
  for(const s of pair){
    const u=rt+s*w*.133
    rod(nickel,[u,v-.185,.284],[u,v+.21,.284],.031,8)
  }
  for(const k of [-1,0,1])rod(ice?edge:bronze,[rt-w*.147,v+.149*k,.296],
    [rt+w*.147,v+.149*k,.296],.021,8)
  if(!fine)return
  for(let i=0;i<7;i++)box(zinc,x+(i-3)*.121,.268,.807,.041,.137,.022)
  for(let i=0;i<4;i++)box(steel,x,h-.174+i*.033,.833,w-.434,.016,.018)
  const q=x+w*.286
  box(oil,q,h-.143,.828,.282,.139,.043)
  box(pearl,q-.052,h-.121,.847,.066,.027,.017)
}

// A full hessian sack leans against the filling boot. Moving sections
// give it a gathered neck and a broad, spread bottom. A tied-off cord
// sits over the folded mouth of the receiving sack at street level.
function sack(b:Rig,x:number,y:number,z:number,knot:boolean){
  const {at,t,fine,rod,p,box}=b
  const c=at(x,y,z),s=p.side
  const fibre=knot?flax:chalk
  t.loft(fibre,[
    [0,.199,.227,.072],[.082,.216,.284,.113],
    [.323,.222,.28,.092,.003,.027*s],[.452,.201,.252,.082,-.012,-.012*s],
    [.574,.132,.178,.054,.021,.019*s],[.652,.079,.112,.043,.018,.054*s],
    [.706,.138,.144,.064,.031,.053*s],
  ],c,up)
  const neck=at(x+.054,y,z+.021)
  t.band(umber,neck,.611,.657,.136,.063,.007,fine?14:8,up)
  if(knot){
    rod(flax,[x+.14,y+.646,z+.062],[x+.246,y+.572,z+.133],.014,7)
    rod(umber,[x+.239,y+.581,z+.127],[x+.252,y+.489,z+.133],.016,7)
  }else t.band(ebony,neck,.684,.718,.129,0,.009,fine?13:7,up)
  if(fine){
    box(umber,x+.024,y+.267,z+.214,.209,.157,.029)
    box(linen,x+.011,y+.274,z+.232,.102,.103,.018)
    rod(oil,[x-.168,y+.14,z+.161],[x-.123,y+.476,z+.233],.009,6)
  }
}

function mill(b:Rig,x:number,w:number){
  const {at,t,ice,dry,rod,box,fine}=b
  const paint=ice?deep:dry?oxide:jade
  const a=x-.263,z=.489,n=fine?17:9
  // The loading shoe and frame keep the sack clear of the drive.
  box(gun,x,.119,.465,w-.108,.206,.667,.014)
  for(const sign of pair){
    const u=x+sign*(w*.5-.214)
    box(steel,u,.646,.442,.148,1.093,.478)
    box(paint,u,.267,.447,.221,.271,.523)
  }
  box(steel,x,1.187,.461,w-.092,.133,.696)
  box(paint,a,1.464,z,.938,.552,.557,.019)
  const c=at(a,1.641,z)
  t.turn(ice?nickel:dry?terracotta:bronze,c,[
    [0,0],[0,.071],[.266,.082],[.641,.324],[.893,.324],
    [.893,.287],[.665,.287],[.289,.055],[.127,0],
  ],n,up)
  t.band(steel,c,.782,.832,.337,.314,.006,n,up)
  t.band(bran,c,.629,.71,.291,0,.006,n,up)
  t.band(ice?zinc:steel,at(a,1.491,0),.742,.781,.203,0,.008,n,ahead)
  t.band(ice?zinc:bronze,at(a,1.491,0),.774,.806,.137,.089,.006,n,ahead)
  box(ebony,a+.011,1.039,z,.37,.238,.379)
  const chute=at(a,.856,z+.013)
  t.turn(steel,chute,[[0,0],[0,.107],[.191,.189],[.194,0]],n,up)
  sack(b,a-.047,.219,z,false)
  const q=x+.487,h=1.697
  box(gun,q,h-.228,.413,.446,.449,.399,.024)
  rod(steel,[q,h,.253],[q,h,.504],.257,15)
  const p=at(q,h,0)
  t.band(ebony,p,.49,.628,.27,.167,.014,n,ahead)
  t.band(ice?nickel:bronze,p,.605,.651,.214,.151,.005,n,ahead)
  rod(steel,[q,h,.481],[q,h,.672],.069,13)
  for(let j=0;j<3;j++){
    const d=j*Math.PI*2/3+.193
    rod(paint,[q,h,.617],[q+.187*Math.cos(d),h+.187*Math.sin(d),.617],.035,7)
  }
  if(!fine)return
  box(seal,q,1.352,.61,.26,.13,.043)
  box(linen,q,1.356,.632,.149,.066,.014)
  for(const s of pair){
    b.bolt(a+.376*s,1.411,.7675,.018)
    box(gun,a+s*.208,2.348,.734,.042,.117,.058)
  }
}

// A wheel with its first portion cut, beside the paper cradle and
// slicer. The wedge has real end faces through the full height.
function cutting(b:Rig,x:number,w:number){
  const {box,at,t,fine,rod,ice,dry}=b
  const y=.958,q=x-.361
  bench(b,x,.469,w,y,.667,ice?putty:dry?grout:steel)
  box(oak,q,y+.034,.487,.853,.086,.603,.016)
  const c=at(q,y+.073,.492)
  t.turn(wax,c,[[0,0],[0,.246],[.024,.261],[.156,.261],[.176,.241],[.176,0]],
    fine?21:11,up,.663,5.486)
  const p=at(x+.187,y-.002,.421)
  t.turn(bran,p,[[0,0],[0,.251],[.176,.251],[.176,0]],fine?6:3,up,-.688,.652)
  const a=x+w*.286
  box(gun,a,y+.042,.414,.627,.093,.426)
  box(ice?cool:deep,a,y+.289,.307,.416,.465,.241,.029)
  t.band(nickel,at(a,y+.39,0),.385,.44,.237,0,.009,fine?22:11,ahead)
  t.band(steel,at(a,y+.39,0),.433,.466,.217,.176,.008,fine?22:11,ahead)
  rod(ice?putty:terracotta,[a,y+.391,.418],[a,y+.391,.509],.059,10)
  box(zinc,a-.083,y+.168,.597,.577,.092,.212)
  box(steel,a-.041,y+.174,.471,.191,.083,.151)
  // The paper roll is on wall brackets above the service counter.
  const v=ice?1.886:dry?2.141:1.975
  for(const s of pair)box(steel,x+s*.689,v,.216,.102,.121,.237)
  rod(ebony,[x-.719,v,.294],[x+.719,v,.294],.047,7)
  rod(ice?chalk:flax,[x-.578,v,.294],[x+.578,v,.294],.157,14)
  box(linen,x,v-.228,.431,1.093,.441,.017)
  box(steel,x,v-.436,.434,1.166,.049,.062)
  if(fine){
    box(ebony,x-.781,y+.139,.338,.11,.158,.242)
    rod(nickel,[x-.792,y+.179,.344],[x-.756,y+.463,.33],.021,8)
    rod(ebony,[x-.768,y+.37,.333],[x-.731,y+.556,.318],.036,8)
    box(steel,a,y+.188,.686,.193,.043,.087)
    box(pearl,a-.036,y+.192,.728,.061,.023,.009)
  }
}

// Processed roots in one open stave crate. Split green tops and tapers
// hang over the lip. The exposed bottom and handle gaps are deliberate.
function receiving(b:Rig,x:number,z:number){
  const {box,rod,fine,ice,dry}=b
  const v=.701
  bench(b,x,z,1.314,v,.492,dry?oak:ice?zinc:ebony)
  const wall=ice?deep:dry?terracotta:oak
  box(wall,x,v+.025,z,1.078,.056,.423)
  for(const s of pair){
    const u=x+s*.508
    box(wall,u,v+.161,z,.067,.279,.396)
    box(wall,x,v+.206,z+s*.184,1.047,.072,.039)
    box(ice?steel:ebony,x,v+.095,z+s*.182,1.024,.068,.041)
    if(fine)for(const sign of pair)b.bolt(u,v+.199,z+sign*.203,.009)
  }
  const crop=ice?berry:dry?root:bran
  for(let i=0;i<4;i++){
    const u=x-.304+i*.108,h=v+.173+i*.027,d=z-.096+.056*i
    rod(crop,[u-.063,v+.041,d],[u+.041,h,d+.03],.019,8,.071)
    for(const side of pair){
      const stem=u+.061+.094*side
      rod(leaf,[u+.025,h-.018,d+.022],[stem,h+.124+.048*(i%3),d-.042],.028,6,.009)
    }
  }
  box(chalk,x+.311,v+.153,z-.042,.253,.211,.202,.015)
  if(fine)box(umber,x+.341,v+.162,z+.061,.027,.182,.022)
}

// The mechanical balance, needle,
// till, receipt and under-counter light share the same rigid frame.
function till(b:Rig,x:number,z:number,w:number){
  const {box,ice,dry,t,at,fine,rod}=b
  const y=.99,a=x-.321
  bench(b,x,z,w,y,.496,ice?nickel:dry?oak:steel)
  box(ice?deep:dry?oxide:jade,x,y-.339,z+.134,w-.25,.411,.148)
  box(ice?pearl:warm,x,y-.17,z+.206,w-.677,.032,.021)
  box(dry?gun:jade,a,y+.088,z,.451,.181,.361,.02)
  box(steel,a,y+.231,z-.041,.157,.223,.172)
  box(nickel,a,y+.374,z-.041,.479,.067,.329,.012)
  const q=at(a,y+.192,0),n=fine?17:9
  t.band(nickel,q,z+.062,z+.163,.149,.023,.013,n,ahead)
  t.band(linen,q,z+.15,z+.178,.125,0,.003,n,ahead)
  rod(oxide,[a,y+.163,z+.173],[a+.063,y+.271,z+.18],.011,6)
  rod(gun,[a,y+.192,z+.166],[a,y+.192,z+.193],.019,9)
  const u=x+.289
  box(gun,u,y+.073,z,.344,.161,.244,.018)
  box(seal,u,y+.144,z-.011,.246,.119,.137)
  box(ice?putty:zinc,u,y+.269,z,.389,.228,.157,.013)
  box(seal,u,y+.273,z+.079,.287,.119,.026)
  box(pearl,u-.053,y+.294,z+.096,.115,.027,.014)
  if(fine){
    box(flax,u+.015,y+.108,z+.114,.167,.019,.057)
    for(let j=-3;j<=3;j++){
      const r=.31*j
      box(zinc,a+.096*Math.sin(r),y+.192+.096*Math.cos(r),z+.178,.007,.017,.005)
    }
  }
}

export function grocer(b:Rig){
  const {p,span,mid,box,ice,dry,rod}=b
  const turn=p.scheme===1?-1:1
  const whole=p.m.business==='mill'
  const front=(1.565+p.depth-.18)*.5
  coldRoom(b,mid-.336*span*turn,span*.269)
  if(whole)mill(b,mid,span*.339)
  else cutting(b,mid,span*.339)
  const x=mid+.34*span*turn
  const w=.254*span
  bench(b,x,.483,w,.879,.641,ice?steel:dry?ebony:flint)
  const high=whole?x+.322:x
  const width=whole?.766:w-.327
  box(ice?deep:dry?oxide:jade,high,1.067,.293,width,.396,.328)
  box(steel,high,1.237,.418,width+.107,.119,.498)
  const a=x-.321
  if(whole)sack(b,a,.876,.558,true)
  else{
    rod(ice?putty:oak,[a,1.175,.467],[a,1.468,.467],.151,11)
    rod(bronze,[a,1.45,.467],[a,1.649,.467],.073,9)
  }
  const g=x+.287
  box(gun,g,1.479,.321,.336,.462,.303,.019)
  box(ice?pearl:milk,g,1.538,.471,.157,.064,.022)
  const size=span*(dry?.226:.287)
  const task=x-turn*.194
  for(const s of pair)rod(zinc,[task+s*size*.32,2.475,.521],[task+s*size*.32,3.166,.521],.021,8)
  box(steel,task,2.449,.521,size,.113,.372,.017)
  box(ice?pearl:milk,task,2.392,.529,size-.163,.031,.267)
  till(b,mid+.258*span*turn,front,1.619)
  if(whole)sack(b,mid-.294*span*turn,.015,front,true)
  else receiving(b,mid-.263*span*turn,front)
}
