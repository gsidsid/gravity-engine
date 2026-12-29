import type { Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { bench, brass, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit'

const zinc=metal.satin(0x92988c), glaze=metal.enamel(0x39605a)
const umber=metal.turned(0x996249), biscuit=metal.ceramic(0xc2ab86)
const bone=metal.enamel(0xb8ad97), black=metal.carbon(0x212527)
const amber=metal.enamel(0xdfa945), rubber=metal.elastic(0x242427)

function bay(b:Site,z:number,length:number,s:number){
  const cold=s>0
  const {t}=bench(b.t,b.dry?'badlands':b.ice?'ice':'alpine',cold?'parcel roller':'slip collector',0,0,true)
  // Positive depth always faces the public walk. U follows the wall in
  // the same direction as the cargo path, even on the opposite bank.
  const at=(u:number,y:number,d:number):V=>[s*(b.side-d),y,z+u]
  const box=(m:Coating,u:number,y:number,d:number,w:number,h:number,q:number)=>
    t.box(m,at(u,y,d),[q,h,w])
  const panel=(m:Coating,u:number,y:number,d:number,w:number,h:number,q:number,r:number)=>
    t.loft(m,[[-q*.5,w*.5,h*.5,r],[q*.5,w*.5,h*.5,r]],at(u,y,d),[X,Z,Y])
  const lug=(m:Coating,u:number,y:number,d:number,r=.018)=>
    t.pipe(m,at(u,y,d-.012),at(u,y,d+.011),r,6)
  const pitch=length/3
  return {b,t,at,box,panel,lug,pitch,cold,half:length*.5}
}
type Bay=ReturnType<typeof bay>

// Behind the loading rail a sloping toe keeps spilt glaze and grit
// out of the seal. The front foot is inserted into the floor topping.
function apron(a:Bay){
  const {box,half,cold,lug,pitch}=a
  const w=2*half-.384
  box(iron,0,.16,.098,w,.291,.232)
  box(rubber,0,.067,.219,w-.078,.096,.096)
  box(cold?steel:brass,0,.308,.196,w+.008,.056,.129)
  for(let i=-1;i<=1;i++){
    const u=i*pitch
    const width=pitch-(i===0?.157:.467)
    if(!cold){
      box(black,u,.192,.214,width,.174,.046)
      for(const y of [.149,.211,.267])box(i===0?umber:zinc,u,y,.243,width-.037,.029,.041)
    }else{
      box(glaze,u,.209,.215,width,.183,.038)
      box(iron,u,.183,.253,width-.022,.075,.084)
      box(zinc,u,.239,.249,width*.289,.015,.034)
    }
  }
  for(const s of hands){
    const u=s*.5*pitch
    box(iron,u,.334,.123,.193,.608,.293)
    box(cold?glaze:oxide,u,.435,.253,.152,.324,.076)
    box(steel,u,.53,.267,.157,.034,.079)
    lug(cold?brass:nickel,u,.397,.298)
  }
}

// The hot side has a filter bank below a dirty-air header. Two separate
// returns run down the existing mullion to a wheel-operated purge valve.
function clay(a:Bay){
  const {box,at,panel,lug,half,t,pitch,b}=a
  const run=half*2-.523
  const u=pitch*.5
  box(iron,0,4.116,.062,run,1.395,.151)
  box(seal,0,3.547,.152,run+.014,.208,.114)
  box(zinc,0,3.503,.198,run-.105,.057,.158)
  box(b.dry?oxide:b.ice?steel:glaze,0,4.694,.177,run-.109,.266,.236)
  t.pipe(umber,at(-half+.302,4.367,.226),at(half-.417,4.367,.226),.126,10)
  for(const x of [-half+.45,-.582,u,half-.591]){
    box(gun,x,4.462,.183,.169,.537,.364)
    box(brass,x,4.407,.35,.079,.288,.061)
    lug(steel,x,4.477,.382)
  }
  // The extraction grilles are open below the cap, with each folded
  // slat seated against the dark liner and both vertical end cheeks.
  for(const k of [-1,0,1]){
    const x=pitch*k,w=pitch-(k?.649:.293)
    panel(gun,x,3.882,.174,w,.532,.173,.042)
    box(black,x,3.868,.258,w-.135,.356,.037)
    for(const s of hands)box(brass,x+s*(w*.5-.105),3.901,.266,.074,.449,.138)
    for(let j=0;j<4;j++){
      const y=3.728+.098*j
      box(j===0?umber:steel,x,y,.302,w-.149,.032,.083)
      box(iron,x,y+.026,.332,w-.228,.047,.034)
    }
  }
  const pipe=b.ice?nickel:umber
  t.pipe(pipe,at(u,.479,.221),at(u,4.406,.221),.057,9)
  t.pipe(gun,at(u-.073,.538,.18),at(u-.073,3.714,.18),.025,6)
  for(const y of [.691,1.947,2.872,3.416]){
    box(iron,u-.013,y,.139,.197,.127,.277)
    box(brass,u,y,.267,.127,.079,.057)
    lug(zinc,u-.015,y,.298,.015)
  }
  panel(black,u,1.192,.134,.309,.412,.236,.047)
  t.pipe(steel,at(u,1.192,.233),at(u,1.192,.394),.078,10)
  // A low, three-spoke regulator secured to a hexagonal stem.
  t.turn(amber,at(u,1.192,.353),[[0,.108],[0,.133],[.033,.133],[.033,.108],[0,.108]],14,[X,Y,Z])
  for(let i=0;i<3;i++){
    const r=i*2.0944+.17
    const k=Math.cos(r),h=Math.sin(r)
    t.beam(iron,at(u+.063*k,1.192+.063*h,.371),at(u+.12*k,1.192+.12*h,.371),.022,.019)
  }
  lug(brass,u,1.192,.402,.041)
  box(iron,u-.073,.869,.282,.076,.268,.176)
  box(biscuit,u-.073,.898,.371,.057,.173,.013)
}

// The cool bank has a single roll shutter behind a removable enamel
// apron. Flexible lower bellows and a grounded reader fit the mullion.
// The motor can be withdrawn towards the aisle without moving the sign.
function orders(a:Bay){
  const {box,at,lug,panel,pitch,t,half,b}=a
  const run=half*2-.781
  const skin=b.dry?glaze:b.ice?bone:zinc
  const x=-pitch*.5
  box(gun,-.033,3.839,.101,run+.104,.842,.221)
  box(seal,-.056,3.467,.216,run,.079,.112)
  box(nickel,-.051,3.561,.233,run-.074,.051,.122)
  t.pipe(gun,at(-half+.317,4.352,.228),at(half-.471,4.352,.228),.091,8)
  for(let i=0;i<4;i++){
    const w=(run-1.151)/4
    const u=-run*.5+(i+.5)*w
    box(i===1?zinc:skin,u,3.917,.234,w-.028,.589,.124)
    box(iron,u-.03,3.722,.303,w-.141,.058,.052)
    box(steel,u-.038,3.742,.331,w-.22,.023,.021)
    box(iron,u-.11,4.295,.156,.17,.362,.311)
    lug(brass,u-.11,4.079,.303,.019)
  }
  const end=half-1.01
  panel(iron,end,4.094,.201,1.182,1.181,.443,.087)
  panel(bone,end,4.125,.421,1.084,.904,.081,.056)
  panel(gun,end+.062,4.139,.466,.676,.596,.037,.083)
  for(let i=-2;i<=2;i++){
    box(steel,end+.061,4.151+i*.089,.492,.521,.025,.052)
  }
  for(const h of hands){
    lug(brass,end+h*.431,4.481,.47)
    lug(iron,end+h*.431,3.782,.462)
  }
  box(iron,x,2.442,.135,.112,2.337,.157)
  box(zinc,x,2.52,.205,.047,2.224,.044)
  for(const y of [1.934,2.793,3.196])box(gun,x,y,.148,.151,.069,.198)
  panel(iron,x,1.397,.178,.386,.651,.176,.049)
  panel(steel,x,1.413,.274,.334,.554,.061,.043)
  box(black,x,1.486,.309,.252,.261,.032)
  box(skin,x,1.511,.325,.223,.158,.013)
  for(const s of hands)box(s>0?nickel:amber,x+s*.049,1.296,.321,.063,.043,.049)
  box(iron,x,1.185,.274,.273,.049,.187)
}

export function slipWalls(b:Site,z:number,length:number){
  for(const hand of hands){
    const a=bay(b,z,length,hand)
    apron(a)
    if(a.cold)orders(a)
    else clay(a)
  }
}
