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
const claret=metal.enamel(0x692e37),spruce=metal.enamel(0x214555)
const porcelain=metal.ceramic(0xc2bbab),gilt=metal.satin(0xb78747)

// Folded over a jig. The black face behind each vane remains visible
// through the gap. Its rear flange overlaps the liner by 6 mm.
function vane(r:Bay,m:Coating,x:number,y:number,d:number,w:number,reach:number,h:number){
  const {t,at,cold}=r,s=cold?-1:1
  const segment=(dy:number,z:number)=>[at(x-w*.5,y+dy,d+z),at(x+w*.5,y+dy,d+z)]
  const [a,b]=segment(0,-.006),[c,e]=segment(-h,reach)
  const [u,v]=segment(-h-.014,reach),[p,q]=segment(-h-.021,reach-.012)
  t.face([a,b,e,c],m,[s,1,0])
  t.face([c,e,v,u],m,[s,0,0])
  t.face([u,v,q,p],iron,[s,-1,0])
}

// In the Frost gallery a three-piece insulated threshold separates
// the hot return and the frost lock. Wide flush heels accept a cart.
function frostToe(a:Bay){
  const {box,pitch,cold,half,lug}=a
  const coat=cold?claret:spruce,w=half*2-.391
  box(black,0,.167,.082,w,.283,.207)
  box(steel,0,.294,.171,w-.017,.079,.134)
  box(rubber,0,.067,.181,w+.012,.097,.111)
  for(const s of [-1,0,1]){
    const u=s*pitch,l=pitch-(s?.526:.186)
    box(coat,u,.189,.207,l,.132,.093)
    if(cold){
      box(zinc,u,.21,.256,l-.071,.027,.041)
      box(gun,u,.169,.253,l*.821,.033,.026)
    }else{
      box(black,u,.187,.255,l-.142,.09,.039)
      vane(a,zinc,u,.212,.274,l-.216,.029,.019)
    }
  }
  for(const s of hands){
    const u=s*.5*pitch
    box(iron,u,.229,.124,.164,.382,.293)
    box(porcelain,u,.226,.272,.103,.182,.045)
    lug(gun,u,.23,.299)
  }
}

// The exchange has a linear isolation lever; its two copper returns
// disappear inside the jacketing of the pier. The parcel interlock
// instead carries a narrow scanner mouth and retracting latch bar.
function frostStile(a:Bay){
  const {box,cold,panel,pitch,t,at,lug}=a
  const u=pitch*(cold?-.5:.5)
  const coat=cold?claret:spruce
  box(iron,u,1.941,.146,.154,3.298,.166)
  box(coat,u,1.838,.221,.133,2.982,.049)
  if(cold){
    for(const s of hands){
      box(nickel,u+s*.062,1.939,.241,.02,2.792,.031)
      box(iron,u,1.337+s*.23,.237,.211,.102,.102)
    }
    panel(gun,u,1.318,.288,.326,.483,.121,.044)
    box(rubber,u,1.41,.344,.263,.166,.059)
    box(zinc,u,1.414,.373,.171,.032,.022)
    box(claret,u,1.21,.342,.259,.085,.059)
    box(porcelain,u,1.208,.373,.093,.033,.013)
    box(gilt,u,1.108,.338,.228,.032,.131)
  }else{
    for(const s of hands)
      t.pipe(umber,at(u+s*.056,.413,.232),at(u+s*.056,3.831,.232),.033,8)
    for(const y of [.487,.973,1.814,2.759,3.227]){
      box(iron,u,y,.214,.212,.098,.159)
      box(gilt,u,y,.287,.136,.044,.031)
    }
    box(gun,u,1.355,.254,.247,.599,.109)
    box(rubber,u,1.374,.31,.087,.491,.043)
    box(gilt,u,1.438,.352,.063,.09,.088)
    box(amber,u,1.449,.405,.19,.066,.06)
    lug(steel,u,1.259,.333,.021)
  }
}

// A hydraulic drum with separate service plates closes the IVIK
// passage; the heated side has a pair of much narrower folded
// intakes surrounding its insulated copper collector.
function frostHead(a:Bay){
  const {box,cold,half,pitch,at,t,lug}=a
  const w=half*2-.554
  box(iron,0,3.931,.091,w,.993,.215)
  box(seal,0,3.485,.191,w+.019,.071,.125)
  box(cold?claret:spruce,0,4.354,.202,w-.059,.244,.189)
  if(cold){
    t.pipe(steel,at(-half+.321,3.937,.251),at(half-.321,3.937,.251),.209,12)
    box(porcelain,0,3.986,.299,w-.274,.528,.324)
    box(gun,0,3.688,.35,w-.179,.078,.161)
    box(claret,-.344,3.773,.444,w-.985,.046,.061)
    for(const s of hands){
      const u=s*(half-.767)
      box(claret,u,3.904,.274,.639,.782,.389)
      box(black,u,3.891,.472,.484,.518,.04)
      for(let j=0;j<5;j++)vane(a,j===4?gilt:steel,u,3.733+.093*j,.492,.414,.016,.031)
      for(const h of hands)lug(zinc,u+h*.244,4.221,.469,.021)
    }
    for(const u of [-1.616,.915]){
      box(iron,u,4.252,.237,.22,.382,.454)
      lug(gilt,u,4.255,.461,.031)
    }
  }else{
    box(spruce,0,3.903,.238,w-.093,.634,.229)
    for(const s of hands){
      const u=s*pitch*.729
      box(black,u,3.894,.345,2.641,.501,.073)
      for(let i=0;i<4;i++)vane(a,i%3?nickel:gilt,u,3.784+i*.101,.381,2.556,.051,.044)
      for(const h of hands)box(gun,u+h*1.266,3.894,.371,.082,.55,.147)
    }
    box(gun,0,3.934,.22,.614,.802,.318)
    for(const s of hands){
      const x=s*.095
      t.pipe(umber,at(x,3.622,.356),at(x,4.42,.356),.062,10)
      lug(gilt,x,3.594,.371,.031)
    }
    box(steel,0,4.264,.413,.452,.147,.074)
  }
}

function desertToe(a:Bay){
  const {box,pitch,cold,half}=a,span=half*2-.384
  box(iron,0,.188,.112,span,.32,.249)
  box(rubber,0,.068,.222,span-.136,.098,.123)
  box(cold?gilt:umber,0,.309,.216,span-.02,.063,.148)
  for(let i=-1;i<=1;i++){
    const u=i*pitch,w=pitch-(i?.49:.218)
    box(black,u,.203,.232,w,.132,.042)
    if(cold){
      box(glaze,u,.192,.259,w-.152,.091,.038)
      box(steel,u,.198,.279,w*.446,.03,.027)
    }else for(const s of hands)vane(a,s>0?brass:oxide,u,.246+(s-1)*.023,.253,w-.06,.041,.017)
  }
  for(const s of hands){
    const u=pitch*s*.5
    box(iron,u,.289,.112,.216,.488,.274)
    box(oxide,u,.256,.242,.128,.32,.085)
    box(steel,u,.321,.283,.153,.052,.046)
  }
}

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
    if(b.dry){
      panel(oxide,x,3.881,.166,w,.631,.183,.061)
      box(black,x,3.874,.257,w-.163,.431,.057)
      for(const s of hands){
        const p=x+s*(w*.5-.078)
        box(umber,p,3.891,.296,.114,.496,.17)
        lug(nickel,p,3.712,.381)
      }
      for(let i=0;i<5;i++)vane(a,i===4?umber:steel,x,3.753+.082*i,.285,w-.205,.084,.037)
      continue
    }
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
    if(b.dry)vane(a,steel,end+.061,4.167+i*.092,.484,.539,.039,.036)
    else box(steel,end+.061,4.151+i*.089,.492,.521,.025,.052)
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

// Both service tools sit over the uncut slab between the first two
// mullions. The runners key into the toe and are seated 0.5 mm into
// the topping. Even the hand grip stays behind the aisle survey.
function returnSled(a:Bay){
  const {at,t,box,pitch,b}=a
  const x=pitch
  if(b.dry){
    // Separate the fired blanks with a soft wedge on edge. The
    // retaining saddle is low so a blank can be lifted vertically.
    box(iron,x,.102,.462,1.096,.063,.557)
    for(const s of hands){
      box(rubber,x+s*.409,.065,.493,.113,.091,.424)
      box(oxide,x+s*.507,.203,.483,.074,.236,.528)
    }
    box(black,x,.173,.734,.961,.136,.052)
    box(brass,x,.238,.729,.927,.031,.063)
    box(rubber,x+.009,.219,.47,.043,.182,.416)
    box(gilt,x,.238,.601,.968,.048,.041)
    t.turn(biscuit,at(x-.216,.325,.548),[
      [0,0],[.016,.198],[.054,.201],[.039,.169],[.022,0]
    ],12,[X,Y,Z])
    t.turn(umber,at(x+.223,.324,.538),[
      [0,0],[.031,.201],[.055,.202],[.057,.178],[.041,.146],[.026,0]
    ],10,[X,Y,Z])
    return
  }
  if(!b.ice)return
  box(gun,x,.103,.468,1.126,.062,.55)
  box(black,x,.162,.739,1.087,.104,.054)
  for(const s of hands){
    const p=x+s*.438
    box(rubber,p,.064,.479,.123,.089,.437)
    box(spruce,p,.277,.469,.116,.349,.471)
    box(gilt,p,.356,.504,.141,.089,.471)
    box(steel,p,.293,.711,.077,.223,.061)
    box(nickel,p,.22,.736,.096,.059,.049)
  }
  // Sealed transport flask. The folded bail locks over the
  // cheek plates and its brass catches, clear of the pickup slot.
  const axis:[V,V,V]=[Z,X,Y]
  const p=at(x,.328,.472)
  t.turn(porcelain,p,[[-.392,.11],[-.355,.149],[-.309,.179],[.274,.179],[.359,.151],[.394,.1]],16,axis)
  for(const s of hands){
    t.pipe(iron,at(x+.371*s,.328,.472),at(x+.487*s,.328,.472),.112,12)
    const v=x+.271*s
    t.pipe(spruce,at(v-.042,.328,.472),at(v+.042,.328,.472),.19,16)
    box(black,v,.515,.466,.062,.13,.117)
    box(brass,v,.559,.502,.079,.065,.116)
  }
  t.pipe(nickel,at(x-.29,.568,.509),at(x+.293,.568,.509),.027,9)
  t.pipe(rubber,at(x-.173,.568,.509),at(x+.135,.568,.509),.037,9)
  box(spruce,x-.029,.326,.639,.311,.142,.064)
  box(gun,x-.046,.342,.67,.227,.057,.034)
  box(amber,x-.074,.344,.687,.102,.029,.019)
}

export function slipWalls(b:Site,z:number,length:number){
  for(const hand of hands){
    const a=bay(b,z,length,hand)
    if(!a.cold)returnSled(a)
    if(b.ice){
      frostToe(a)
      frostStile(a)
      frostHead(a)
      continue
    }
    if(b.dry)desertToe(a)
    else apron(a)
    if(a.cold)orders(a)
    else clay(a)
  }
}
