// Quarry-bank passenger car. Carries the old service grade on a steel
// cradle and a partial upper cage, with a wet side and a dry side. No
// transparent pass is needed. The front aperture is open for boarding.
import { add, Y,Z,type V } from '../../../vessel/geometry'
import { formedTube,gland,metal,milled,press } from '../../../port/metalwork'
import { forge,front,lateral,shade,sides,tau,vertical,bezier,strand } from '../form.ts'
import { cast } from '../mineral.ts'
import { scuff,weep,weld } from '../wear.ts'
import { hardStop,sill,slippers,compressorLamp } from './cabframe.ts'
import {
  aft,ash,black,bolt,bolts,boot,brass,circle,down,felt,ink,label,lamp,left,moss,nickel,
  oil,opaque,point,red,right,steel,trunnion,white,type Bench,
} from './frame.ts'

const cedar=metal.grit(0x765342)
const canopy=metal.enamel(0x434941)
const timber=metal.grit(0x53433a)
const stone=metal.grit(0x767269)
const loden=metal.enamel(0x2a3936)
const vinyl=metal.elastic(0x523c30)
const skirt=metal.satin(0x45413a)
const green=metal.glass(0x30433e)
const ochre=metal.enamel(0x996c42)
export function raincar(b:Bench){
  sill(b,canopy)
  slippers(b,moss)
  skid(b)
  dryside(b)
  inside(b)
  cap(b)
  works(b)
  doors(b)
  impact(b)
}

function skid(b:Bench){
  const {g,fine}=b
  // The two outboard sacrificial parts sit on terminal buffers. The
  // undertray has a clear central spine for the belly inspection.
  g.loft(black,[
    [-1.287,1.097,.091,.033,0,.186],[-1.116,1.328,.127,.062,0,.179],
    [.821,1.276,.131,.064,0,.186],[1.138,1.19,.086,.031,0,.242],
    [1.275,.954,.052,.021,0,.267],
  ],[0,0,0],front)
  for(const s of sides){
    const x=s*.96
    g.box(skirt,[x,.093,-.121],[.199,.152,2.176],.023)
    for(const t of sides){
      const c:V=[x,.047,-.113+.839*t]
      g.box(boot,add(c,[0,.008,0]),[.264,.086,.327],.011)
      g.box(boot,add(c,[0,-.028,0]),[.136,.038,.181],.006)
      if(fine)bolts(b,add(c,[0,-.035,0]),.192,.231,.011,down)
    }
    g.loft(oil,[
      [-1.17,.128,.072,.018,.016*s,.199],[-.836,.149,.134,.027,.051*s,.226],
      [.416,.131,.146,.033,.071*s,.223],[.982,.119,.093,.021,-.018*s,.263],
    ],[1.281*s,0,0],front)
    const c:V=[1.133*s,.374,1.092]
    g.box(black,c,[.51,.306,.286],.037)
    g.box(moss,add(c,[0,.049,.081]),[.441,.207,.229],.022)
    g.box(boot,add(c,[0,-.061,.171]),[.406,.129,.096],.014)
    if(fine){
      g.box(nickel,add(c,[0,-.054,.222]),[.371,.062,.019],.005)
      for(const t of sides){
        bolt(b,add(c,[.141*t,-.054,.2315]),Z,.014)
        scuff(g,add(c,[.03*t,-.057,.2315]),add(c,[.113*t,-.071,.2315]),Z,.011,43+t,oil)
      }
    }
  }
  g.box(black,[0,.316,.041],[2.629,.087,2.327],.011)
  const boards=11
  for(let j=0;j<boards;j++){
    const x=(j-5)*.214
    g.box(j%3===1?timber:shade(cedar,.861+.202*Math.cos(4.172*j)),[x,.366,.106],[.207,.032,2.25],.006)
    if(fine)for(const z of [-.833,-.312,.308,1.101]){
      g.band(oil,[x,.382,z],-.003,.0007,.012,0,.0007,8,vertical)
      if(z===.308)scuff(g,[x-.037,.382,z-.409],[x+.011,.382,z-.069],Y,.013,j,stone)
    }
  }
  g.box(boot,[0,.363,1.23],[2.238,.035,.022],.003)
  const pan=point([.093,.077,.019])
  g.box(skirt,pan(),[1.481,.114,1.021],.026)
  g.box(loden,pan(0,-.041,0),[1.271,.064,.921],.009)
  for(const t of sides){
    const y=.031
    g.box(black,pan(.716*t,y,0),[.107,.165,1.719],.009)
    if(fine)for(let k=0;k<5;k++)bolt(b,pan(.716*t,y-.0825,-.707+.354*k),down[0],.018)
  }
}

function dryside(b:Bench){
  const {g,fine,n}=b
  // East and west frames have different solid panels and different
  // access. Both form a drainable sill under a black-backed slit light.
  for(const s of sides){
    const axis=s<0?left:right
    const x=1.226*s
    const c=point([x,0,-.054])
    const width=s<0?1.798:1.923
    g.box(loden,c(0,1.017),[.198,1.417,2.157],.026)
    g.box(oil,c(0,2.487),[.184,.379,2.164],.019)
    g.box(black,c(.061*s,1.956),[.116,.881,2.032],.026)
    g.box(green,c(.119*s,1.97),[.04,.744,width],.016)
    g.box(opaque,c(-.004*s,1.966),[.046,.726,width-.066],.011)
    const m=point(c(.137*s,1.963))
    for(const t of sides){
      g.box(canopy,m(.001*s,.391*t),[.103,.091,width+.094],.012)
      g.box(black,m(.011*s,0,width*.5*t),[.113,.821,.101],.008)
    }
    const cross=point(m(.037*s,.094))
    g.box(black,cross(),[.055,.068,width-.037],.009)
    g.box(steel,cross(.029*s,0,0),[.028,.032,width-.016],.005)
    const div=s<0?3:2
    for(let i=1;i<div;i++){
      const p=m(.046*s,-.016,(i/div-.5)*width)
      g.box(black,p,[.072,.717,.076],.011)
      if(fine)for(const t of sides)bolt(b,add(p,[.036*s,.31*t,0]),axis[0],.012)
    }
    // Raised canted mullions transfer impact directly into the cradle.
    for(const t of sides){
      const z=t===1?.934:-1.021
      g.loft(moss,[
        [.211,.121,.126,.021],[.631,.15,.163,.029,.047*s,.036*t],
        [1.349,.134,.132,.027,.061*s,.016*t],
        [2.211,.072,.126,.019,.064*s,-.008*t],
        [2.641,.109,.149,.019,.05*s,-.079*t],
      ],[x,0,z],vertical)
      const cheek=point([1.414*s,.629,z-.037*t])
      g.box(black,cheek(),[.137,.354,.239],.024)
      trunnion(b,cheek(.0685*s,.007,0),.098,axis,brass)
      if(fine){
        bolts(b,cheek(.0685*s,0,0),.164,.272,.014,axis)
        g.box(steel,cheek(.01*s,.297,0),[.073,.294,.079],.009)
      }
    }
    // Retaining strip wraps a timber emergency bumper.
    g.box(black,c(.128*s,1.234),[.113,.289,width],.018)
    g.box(timber,c(.199*s,1.229),[.103,.217,width-.141],.024)
    g.box(ironBand,c(.218*s,1.241),[.097,.078,width-.067],.011)
    if(fine){
      for(let i=0;i<5;i++){
        const z=(i-2)*.303
        const j=c(.234*s,1.235,z)
        g.box(oil,j,[.117,.226,.069],.009)
        for(const t of sides)bolt(b,add(j,[.0585*s,.074*t,0]),axis[0],.013)
      }
    }
    if(s===-1){
      const q=point([-1.344,.777,-.036])
      g.box(oil,q(),[.172,.52,1.526],.019)
      g.box(skirt,q(-.084),[.064,.429,1.41],.017)
      for(let i=0;i<2;i++){
        const tc=q(-.101,0,(i-.5)*.692)
        g.box(black,tc,[.061,.373,.627],.016)
        g.box(moss,add(tc,[-.034,-.016,0]),[.041,.279,.549],.011)
        g.box(nickel,add(tc,[-.049,.061,0]),[.052,.047,.274],.009)
        if(fine)bolts(b,add(tc,[-.0545,-.016,0]),.469,.213,.014,axis)
      }
    }else{
      const wind=point([1.382,.783,-.169])
      g.box(black,wind(),[.143,.459,1.122],.019)
      const count=fine?16:7
      for(let i=0;i<count;i++){
        const z=.932*((i+.5)/count-.5)
        g.beam(i===3?moss:steel,wind(.071,-.163,z-.019),wind(.091,.173,z+.031),.043,.029,.005)
      }
      const cap=wind(.131,-.042,.627)
      g.box(loden,cap,[.184,.42,.226],.017)
      g.band(boot,cap,-.061,.128,.082,0,.007,n,right)
      g.band(red,cap,.119,.157,.064,0,.008,8,right)
    }
  }
}
const ironBand=metal.satin(0x60564a)


// Micro-freight service outside of rush hours. The rain side has a
// battered kickboard and rollers beneath the folded transfer seat. The
// dry side retains the seat. A slotted hand brake is cut into the rear.
function inside(b:Bench){
  const {g,fine,n}=b
  const cubby=point([0,1.482,-1.017])
  g.box(loden,cubby(),[2.314,2.324,.221],.033)
  g.box(black,cubby(.008,.084,.109),[1.847,1.194,.079],.019)
  const battens=8
  for(let i=0;i<battens;i++){
    const x=(i-3.5)*.214
    const p=cubby(x,.069,.148)
    g.box(i===2?canopy:shade(timber,.881+.149*Math.cos(3.046*i)),p,[.208,1.098,.037],.007)
    if(fine){
      for(const t of sides)bolt(b,add(p,[.021,.477*t,.0185]),Z,.012)
      if(i%2)scuff(g,add(p,[-.076,-.092,.0185]),add(p,[.021,.262,.0185]),Z,.009,i,cedar)
    }
  }
  for(const s of sides){
    const at=point(cubby(.98*s,0,.121))
    g.box(black,at(),[.094,1.911,.136],.018)
    g.box(nickel,at(0,.072,.061),[.053,1.286,.043],.009)
    g.box(boot,at(0,.193,.071),[.059,.58,.044],.007)
    if(fine){
      for(const t of sides){
        const v=at(0,.686*t,.066)
        g.box(brass,v,[.138,.076,.049],.009)
        bolt(b,add(v,[0,0,.0245]),Z,.011)
      }
    }
    const side=point([1.091*s,1.013,-.018])
    g.box(boot,side(),[.08,1.206,1.754],.011)
    for(let k=0;k<6;k++){
      const z=(k-2.5)*.282
      g.box(k===4?timber:canopy,side(-.044*s,-.011,z),[.026,1.103,.276],.005)
      if(fine)for(const t of sides)bolt(b,side(-.057*s,-.011+.482*t,z),[-s,0,0],.012)
    }
    const arm=point([.941*s,1.781,.079])
    formedTube(g,steel,[arm(.221*s,0,-.751),arm(0,0,-.751),arm(0,0,.722),arm(.221*s,0,.722)],.034,.081,n)
    for(const t of sides){
      const h=arm(.176*s,0,t<0?-.751:.722)
      g.band(black,h,-.022,.034,.081,.027,.007,n,lateral)
      g.box(moss,add(h,[-s*.027,-.132,0]),[.137,.294,.176],.014)
    }
    g.band(felt,arm(),-.42,.31,.041,.031,.006,n,front)
    // Vertical handhold just inside the closing leaves.
    const hand=point([.809*s,0,.814])
    formedTube(g,nickel,[hand(0,.895,.209),hand(0,.895,0),hand(0,2.066,0),hand(0,2.066,.216)],.028,.079,n)
    g.band(boot,hand(),1.123,1.797,.039,.025,.006,n,vertical)
    for(const y of [.931,2.031]){
      const h=hand(0,y,.155)
      g.box(steel,h,[.141,.144,.14],.012)
      if(fine)bolts(b,add(h,[0,0,-.07]),.092,.091,.011,aft)
    }
  }
  // Number plate behind a scratched mask.
  const socket=point([.552,1.745,-.858])
  milled(g,black,socket(),.454,.259,.077,.021,.009,fine?5:1)
  g.box(opaque,socket(.001,.017,.039),[.381,.137,.031],.009)
  label(b,socket(.007,.017,.0545),'04',.105,lamp)
  if(fine){
    bolts(b,socket(0,0,.0385),.391,.207,.009)
    scuff(g,socket(-.121,.057,.0545),socket(-.064,-.03,.0545),Z,.006,22,nickel)
  }
  hardStop(b,[-.593,1.432,-.845],skirt)
  compressorLamp(b,[.011,2.657,-.521],1.316,white)
  const pad=point([.033,.729,-.79])
  g.box(skirt,pad(),[1.847,.58,.237],.026)
  g.box(steel,pad(0,.023,.126),[1.768,.434,.043],.011)
  const nLouvres=fine?19:8
  for(let i=0;i<nLouvres;i++){
    const p=pad(1.603*((i+.5)/nLouvres-.5),.023,.145)
    g.beam(i===3?skirt:boot,add(p,[-.016,-.139,0]),add(p,[.024,.139,.017]),.016,.029,.003)
  }
  if(fine){
    bolts(b,pad(0,.023,.1475),1.687,.364,.014)
    scuff(g,pad(-.439,-.173,.1475),pad(-.071,-.149,.1475),Z,.016,15,ash)
  }
  seat(b)
}

function seat(b:Bench){
  const {g,fine,n}=b
  const c=point([-.839,.796,.031])
  for(const s of sides){
    const brace=point(c(0,-.044,.442*s))
    g.beam(oil,brace(.136,.063,0),brace(-.222,-.321,0),.083,.052,.012)
    g.box(black,brace(-.154,-.089,0),[.153,.402,.135],.016)
    trunnion(b,brace(-.071,-.083,0),.058,right,steel)
  }
  g.box(skirt,c(),[.428,.116,1.216],.041)
  const seatDies:[number,number,number,number,number,number][]=[
    [-.551,.043,.152,-.011,-.043,3],[-.481,.067,.189,.005,-.021,3],
    [-.209,.052,.192,.001,-.016,4],[.079,.046,.197,-.007,-.019,4],
    [.456,.067,.184,.011,-.015,4],[.548,.042,.146,-.002,-.024,3],
  ]
  forge(g,vinyl,c(.007,.074,.003),[Z,Y,[-1,0,0]],seatDies,fine?23:9)
  for(let j=0;j<5;j++){
    const z=(j-2)*.216
    g.box(j===0?timber:vinyl,c(-.166,.372,z),[.117,.427,.209],.043)
  }
  const q=c(.214,.005,.001)
  g.band(oil,q,-.585,.583,.041,0,.007,n,front)
  g.band(brass,q,-.227,-.043,.043,.036,.002,n,front)
  // A dropped receipt, folded against the upholstery at one corner.
  if(fine){
    const paper=metal.grit(0xac9f81)
    const p=point(c(-.017,.131,-.343))
    g.loft(paper,[[-.093,.063,.001,.0002],[-.049,.061,.001,.0002,.008,.011],
      [.094,.059,.001,.0002,.012,-.004]],p(),front)
    for(let j=0;j<8;j++){
      const x=-.023,z=-.035+.012*j,y=.012-.015*(z+.049)/.143
      g.box(ash,p(x+.031,y,z),[j%3===1?.059:.087,.001,.0025])
    }
    scuff(g,c(.081,.003,.608),c(-.096,-.008,.608),Z,.014,6,steel)
  }
}

// Crown. One mild fall to the left scupper keeps the opening dry.
// Lift points pass the roof independently of the thin cover above.
function cap(b:Bench){
  const {g,fine,n}=b
  g.loft(black,[
    [-1.152,1.27,.143,.033,0,2.739],[-.847,1.349,.157,.04,0,2.773],
    [.741,1.337,.106,.031,0,2.784],[1.109,1.262,.143,.04,0,2.737],
  ],[0,0,0],front)
  g.box(loden,[0,2.696,.035],[1.992,.08,1.898],.014)
  // An interior service cover is offset around the lamp.
  g.box(oil,[0,2.646,.283],[1.568,.042,.83],.009)
  g.box(boot,[-.006,2.628,.281],[1.049,.022,.516],.007)
  for(let i=0;i<(fine?14:6);i++){
    const x=.881*((i+.5)/(fine?14:6)-.5)
    g.box(i%3?steel:canopy,[x,2.617,.283],[.041,.019,.466],.004)
  }
  if(fine)bolts(b,[0,2.625,.283],1.437,.733,.017,down)
  // Standing-seam roof on a deep, folded drip gutter.
  g.loft(canopy,[
    [-1.461,.081,.948,.029,2.847,.119],[-1.253,.068,1.152,.027,2.897,.117],
    [1.034,.073,1.163,.022,3.017,.13],[1.338,.109,1.102,.031,2.953,.144],
  ],[0,0,0])
  const line=(x:number,z:number,y=0):V=>[x,3.034+.052*x+y,z]
  for(let i=0;i<9;i++){
    const x=-1.191+i*.273
    g.beam(i===5?moss:steel,line(x,-.947),line(x,1.252),.067,.041,.006)
    if(fine)for(const s of sides){
      const p=line(x,.148+.986*s,.024)
      g.box(black,p,[.083,.161,.058],.005)
      bolt(b,add(p,[0,.0805,0]),Y,.014)
    }
  }
  // The windward edge is heavier to take falling debris. Its ends
  // enclose the door runners. The canopy slopes are not mirrored.
  g.loft(loden,[
    [-1.489,.117,.086,.033,2.762,1.157],[-1.172,.137,.11,.023,2.806,1.216],
    [.903,.146,.12,.037,2.882,1.221],[1.449,.096,.093,.021,2.848,1.183],
  ],[0,0,0])
  g.beam(steel,[-1.321,2.916,1.262],[1.137,3.026,1.267],.041,.079,.008)
  for(let i=0;i<5;i++){
    const x=-1.173+i*.56
    const p:V=[x,2.9+.039*x,1.238]
    g.box(i===1?ironBand:oil,p,[.051,.264,.199],.006)
    if(fine)bolt(b,add(p,[0,-.031,.0995]),Z,.011)
  }
  // A hinged gearbox inspection lid raised above the standing seams.
  const hatch=point([.468,3.143,-.081])
  g.box(black,hatch(),[.913,.153,1.213],.033)
  g.box(moss,hatch(-.017,.089,.029),[.842,.116,1.127],.029)
  g.box(ironBand,hatch(.026,.147,.018),[.687,.054,1.01],.013)
  for(const t of sides){
    const v=hatch(-.39,.161,t*.294)
    g.band(black,v,-.117,.117,.049,0,.007,n,front)
    if(fine)for(const d of sides){
      g.band(nickel,v,.073*d-.026,.073*d+.026,.057,.044,.004,n,front)
      const pin=add(v,[.089,-.006,.065*d])
      g.box(steel,pin,[.154,.062,.051],.009)
      bolt(b,add(pin,[.039,.031,0]),Y,.011)
    }
  }
  formedTube(g,nickel,[hatch(.289,.153,-.168),hatch(.289,.277,-.168),
    hatch(.289,.277,.168),hatch(.289,.153,.168)],.017,.043,n)
  if(fine){
    bolts(b,hatch(.026,.174,.018),.596,.913,.016,vertical)
    scuff(g,hatch(-.096,.174,.136),hatch(.163,.174,.308),Y,.014,23,steel)
    g.box(oil,hatch(.079,.177,-.306),[.351,.009,.097],.004)
  }
  const head:V=[-.814,3.024,.039]
  g.box(loden,head,[.589,.191,.908],.033)
  const fan=point(add(head,[0,.064,.087]))
  g.band(steel,fan(),-.077,.051,.249,0,.014,n,vertical)
  g.band(black,fan(),.023,.081,.236,0,.012,n,vertical)
  g.band(ironBand,fan(),.067,.124,.228,.201,.005,n,vertical)
  g.band(oil,fan(),.078,.137,.076,0,.009,n,vertical)
  const a=(q:number,r:number,y:number)=>fan(r*Math.cos(q),y,r*Math.sin(q))
  for(let i=0;i<8;i++){
    const q=tau*i/8
    g.beam(steel,a(q,.043,.114),a(q+.313,.22,.089),.021,.048,.004)
    if(fine){
      bolt(b,a(q,.214,.124),Y,.009)
      g.pipe(black,a(q,.037,.142),a(q,.219,.119),.006,7)
    }
  }
  if(fine)for(const r of [.094,.138,.182])g.band(oil,fan(),.123,.139,r+.004,r-.004,.001,26,vertical)
  const gutter=point([-1.417,2.859,.032])
  g.box(black,gutter(),[.228,.15,2.21],.019)
  g.box(steel,gutter(-.087,.068,.023),[.084,.124,2.113],.016)
  for(const z of [-.791,-.317,.218,.881]){
    const p=gutter(-.06,.012,z)
    g.box(ironBand,p,[.203,.198,.081],.011)
    if(fine)bolt(b,add(p,[-.1015,0,0]),left[0],.016)
  }
}

// The sliding pocket leaves are nested behind stout cast jambs. There
// is an actual gap through the car, a verge plate and threshold tracks,
// with an interlock wheel just visible through the starboard opening.
function doors(b:Bench){
  const {g,fine,n}=b
  const head=point([0,2.676,1.125])
  g.box(black,head(),[2.575,.268,.271],.021)
  g.box(oil,head(-.035,.007,.118),[2.493,.219,.099],.017)
  g.box(black,head(-.053,-.074,.104),[1.641,.049,.151],.007)
  g.box(white,head(-.041,-.105,.089),[1.257,.039,.092],.009)
  const roofPanel=head(.269,.041,.176)
  milled(g,black,roofPanel,1.164,.193,.078,.021,.008,fine?5:1)
  g.box(opaque,add(roofPanel,[0,-.003,.038]),[.97,.148,.034],.009)
  label(b,add(roofPanel,[.015,.003,.055]),'EAST 04',.103,lamp)
  if(fine){
    bolts(b,add(roofPanel,[0,0,.039]),1.053,.124,.012)
    scuff(g,add(roofPanel,[.129,-.042,.055]),add(roofPanel,[.311,.024,.055]),Z,.007,9,nickel)
  }
  for(const s of sides){
    const x=s*.941
    const p=point([x,0,1.068])
    g.box(black,p(0,1.48,0),[.632,2.289,.209],.036)
    g.box(skirt,p(-.067*s,1.468,.107),[.576,2.232,.141],.014)
    g.box(moss,p(-.071*s,1.468,.176),[.534,2.192,.053],.011)
    const seal=p(-.362*s,1.472,.132)
    g.box(boot,seal,[.062,2.211,.16],.009)
    if(fine){
      for(const t of sides){
        g.box(black,add(seal,[.022*s,.978*t,.062]),[.103,.136,.108],.006)
        bolt(b,add(seal,[.022*s,.978*t,.116]),Z,.013)
      }
    }
    // A returned steel window frame with a polished edge.
    const window=p(-.051*s,1.989,.189)
    press(g,skirt,window,[
      [-.034,.373,.839,.061],[.026,.37,.821,.054],
      [.051,.352,.793,.039,steel],[.052,.287,.728,.029,black],
      [.021,.271,.716,.023,boot],
    ],fine?6:2)
    milled(g,green,add(window,[0,0,.012]),.289,.727,.039,.031,.006,fine?4:1)
    if(fine){
      for(const t of sides){
        for(const q of [-1,0,1])bolt(b,add(window,[.161*t,.334*q,.0514]),Z,.008)
      }
      scuff(g,add(window,[-.091,-.27,.0315]),add(window,[-.041,-.231,.0315]),Z,.005,21)
    }
    // Reinforced toe and replaceable vertical lock. The cast lip steps
    // back from the service handle at elbow height.
    const toe=p(-.061*s,.654,.197)
    g.box(skirt,toe,[.433,.346,.053],.013)
    g.box(black,add(toe,[.011*s,-.034,.023]),[.369,.227,.049],.009)
    const grain=fine?8:4
    for(let i=0;i<grain;i++){
      const at=add(toe,[.011*s+.29*((i+.5)/grain-.5),-.036,.044])
      g.box(i===0?clayMark:steel,at,[.017,.151,.029],.006)
    }
    g.box(oil,p(-.136*s,1.223,.206),[.169,.543,.043],.009)
    formedTube(g,steel,[p(-.136*s,1.006,.219),p(-.136*s,1.006,.289),
      p(-.136*s,1.373,.289),p(-.136*s,1.373,.213)],.015,.037,n)
    for(const y of [1.006,1.373]){
      const st=p(-.136*s,y,.231)
      g.band(brass,st,-.009,.016,.032,0,.004,n,front)
      if(fine)for(const t of sides)bolt(b,add(st,[.051*t,0,-.0035]),Z,.01)
    }
    g.loft(loden,[
      [.311,.119,.137,.023],[.673,.153,.161,.027,.036*s],
      [1.55,.116,.143,.016,.014*s,-.003],
      [2.344,.113,.127,.019,.012*s,.001],
      [2.692,.148,.148,.021,.023*s,-.024],
    ],[1.143*s,0,1.098],vertical)
    const face=point([1.186*s,1.579,1.224])
    g.box(black,face(),[.217,.948,.127],.018)
    g.box(s===1?canopy:ironBand,face(.002*s,.014,.068),[.19,.876,.056],.009)
    g.box(s===1?red:ochre,face(.003*s,.41,.089),[.157,.067,.039],.007)
    if(fine)bolts(b,face(.002*s,.014,.096),.134,.676,.012)
    if(s<0){
      const pin=face(.004,.122,.092)
      g.band(boot,pin,-.013,.033,.071,0,.006,n,front)
      g.band(brass,pin,.023,.046,.053,0,.005,8,front)
      g.box(black,add(pin,[0,0,.047]),[.036,.011,.006])
      g.box(timber,face(.006,-.121,.093),[.142,.211,.033],.009)
      if(fine){
        g.box(stone,face(.004,-.111,.111),[.094,.132,.013],.003)
        for(let i=0;i<6;i++)g.box(black,face(0,-.146+.016*i,.118),[i===4?.044:.069,.004,.003])
        weep(g,face(.065,.352,.096),[-.003,-.217,0],Z,.044,23)
      }
    }else{
      const unit=face(.002,.009,.094)
      g.box(black,unit,[.139,.513,.041],.006)
      g.box(opaque,add(unit,[0,.119,.023]),[.091,.159,.024],.005)
      if(fine)label(b,add(unit,[.002,.131,.035]),'04',.041,white)
      for(let i=0;i<3;i++){
        const c=add(unit,[0,-.179+.079*i,.021])
        g.band(oil,c,-.009,.016,.029,0,.003,n,front)
        g.band(i===2?lamp:steel,c,.013,.022,.019,0,.003,n,front)
      }
    }
  }
  const plaque=head(-.87,.033,.175)
  g.box(ochre,plaque,[.402,.159,.034],.006)
  label(b,add(plaque,[0,.003,.017]),'LIFT',.067,black)
  if(fine){
    bolts(b,add(plaque,[0,0,.017]),.347,.107,.012)
    weep(g,add(plaque,[-.1735,.0535,.017]),[.004,-.091,0],Z,.021,1)
  }
}
const clayMark=metal.enamel(0x674233)

// Three-part crosshead transfers the suspension load to two forged
// backframes. A round bypass bar in the lower bay limits travel while
// the slippers run on the guide lands. The panel below the cup lifts off.
function works(b:Bench){
  const {g,fine,n}=b
  const centre:V=[0,3.252,-1.041]
  g.loft(skirt,[
    [-1.238,.083,.119,.012,-.303,.003],[-1.034,.141,.153,.022,-.268,-.024],
    [-.734,.103,.113,.014,-.117,-.018],[-.256,.167,.17,.023,.058,.018],
    [.198,.178,.181,.021,.071,.003],[.989,.142,.146,.027,-.221,.039],
    [1.28,.071,.122,.017,-.227,.071],
  ],centre)
  g.box(black,add(centre,[0,.188,.021]),[.371,.223,.347],.032)
  trunnion(b,add(centre,[-.036,.09,.181]),.137,front,moss)
  trunnion(b,add(centre,[.043,.113,-.169]),.122,aft,oil)
  for(const s of sides){
    const x=.983*s
    const rear=point([x,0,-1.162])
    g.loft(black,[
      [.169,.131,.129,.027],[.711,.109,.113,.023],
      [1.852,.095,.11,.017],[2.427,.126,.143,.017],
      [2.983,.093,.122,.014,-.037*s,-.017],
    ],rear(),vertical)
    g.box(moss,rear(0,2.838,.123),[.409,.453,.391],.036)
    const end=rear(.021*s,2.852,-.083)
    g.box(steel,end,[.31,.328,.071],.011)
    trunnion(b,add(end,[0,0,-.0355]),.121,aft,black)
    if(fine){
      bolts(b,add(end,[0,0,-.0355]),.239,.226,.016,aft)
      weld(g,add(end,[-.098,-.141,-.0355]),add(end,[.028,-.141,-.0355]),aft[0],.006,34+s)
    }
    // A pair of parallel guide clips stiffen the heel of each post.
    for(const t of sides){
      const plate=rear(-.066*s,1.541+t*.397,-.048)
      g.box(skirt,plate,[.393,.184,.163],.016)
      g.box(brass,add(plate,[s*.057,.002,-.081]),[.221,.112,.041],.012)
      if(fine)bolts(b,add(plate,[s*.057,.002,-.1015]),.136,.059,.011,aft)
    }
    const hinge=rear(-.041*s,1.546,-.009)
    g.box(loden,hinge,[.379,.399,.204],.027)
    g.beam(steel,rear(-.011*s,.174,-.012),[.286*s,1.098,-1.159],.126,.112,.014)
    g.beam(ironBand,rear(-.014*s,2.698,.213),[.47*s,3.336,-.954],.101,.132,.013)
  }
  const motor=point([.113,1.509,-1.176])
  g.loft(moss,[[-.783,.167,.141,.023],[-.61,.242,.156,.027],
    [.407,.276,.123,.031],[.621,.194,.124,.016]],motor())
  g.box(black,motor(-.311,.049,-.119),[.534,.488,.078],.013)
  g.box(ironBand,motor(-.287,.066,-.159),[.4,.341,.043],.009)
  for(let i=0;i<(fine?9:4);i++){
    const p=motor(-.284,-.061+.247*i/(fine?8:3),-.183)
    g.box(black,p,[.286,.014,.021],.003)
  }
  const angular=motor(.263,0,-.103)
  g.band(black,angular,-.063,.04,.207,0,.015,n,aft)
  g.band(moss,angular,.016,.073,.197,.067,.009,n,aft)
  g.band(nickel,angular,.053,.089,.094,0,.009,8,aft)
  if(fine){
    circle(b,add(angular,[0,0,-.073]),aft,.157,9,.017)
    bolts(b,motor(-.287,.066,-.1805),.331,.284,.011,aft)
  }
  // Protected external cable loom under a manually latched cover. Run
  // the loop in front of the mount so it cannot rub the travel surface.
  const cable=metal.cord(0x292523)
  for(let i=0;i<2;i++){
    const a=motor(.029+i*.117,.187,-.019)
    const q:V=[.122+i*.109,3.096,-1.147]
    strand(g,i?cable:boot,bezier(a,[-.097,1.922,-1.216],[-.517+.097*i,2.493,-1.32],q,fine?32:12),.036,fine?16:7)
    g.band(oil,a,-.063,.114,.061,0,.007,n,vertical)
    g.box(black,add(q,[0,-.037,.046]),[.091,.183,.184],.013)
  }
  const trunk=point([.59,2.183,-1.105])
  g.box(oil,trunk(),[.299,1.036,.271],.018)
  g.box(black,trunk(.007,.051,-.124),[.264,.723,.126],.019)
  g.box(canopy,trunk(.006,.057,-.183),[.219,.67,.074],.009)
  g.box(ochre,trunk(-.019,-.101,-.22),[.141,.107,.049],.009)
  if(fine){
    bolts(b,trunk(.006,.057,-.22),.162,.591,.017,aft)
    g.box(ink,trunk(.008,.206,-.221),[.132,.121,.006],.002)
    for(let i=0;i<7;i++)g.box(black,trunk(.005,.166+.011*i,-.224),[i%3?.108:.071,.003,.003])
    weep(g,trunk(.087,.3525,-.22),[-.004,-.164,0],aft[0],.032,13)
  }
  const p=point([-1.482,0,-.661])
  formedTube(g,oil,[p(0,2.834),p(0,1.023),p(0,.697,.134),p(0,.356,.134),
    p(.208,.162,.134)],.048,.107,n)
  for(const y of [.554,1.798,2.531]){
    const c=p(0,y,y<1?.134:0)
    g.box(black,add(c,[.094,0,0]),[.216,.141,.186],.009)
    g.band(steel,c,-.046,.046,.073,.042,.004,n,vertical)
    if(fine){
      gland(g,add(c,[0,.142,0]),Y,.048,n)
      bolt(b,add(c,[-.014,0,.093]),Z,.017)
    }
  }
}

// Bolted lower torque bar and slurry wipers. The right wiper was
// replaced in steel. The left still has its massive vulcanized tip.
function impact(b:Bench){
  const {g,fine}=b
  const p=point([0,1.114,-1.147])
  g.box(black,p(),[1.01,.211,.186],.018)
  g.box(oil,p(0,.007,-.092),[.734,.144,.062],.006)
  g.box(ironBand,p(0,.064,.044),[.28,.329,.162],.011)
  for(const s of sides){
    const center=p(.279*s,-.001,-.12)
    trunnion(b,center,.061,aft,brass)
    const x=s*1.347
    const toe=point([x,.199,-.063])
    const axis=s<0?left:right
    g.box(black,toe(),[.286,.204,1.779],.026)
    g.box(s<0?boot:steel,toe(.113*s,.008,.013),[.122,.176,1.38],.019)
    for(let j=0;j<4;j++){
      const h=toe(.171*s,-.023,-.504+.344*j)
      g.box(timber,h,[.079,.077,.227],.011)
      if(fine){
        for(const t of sides)bolt(b,add(h,[s*.0395,0,t*.067]),axis[0],.01)
        scuff(g,add(h,[s*.0395,.014,-.071]),add(h,[s*.0395,.008,.024]),axis[0],.008,7+j,nickel)
      }
    }
    // Two heavy outer kerbs over the door rack.
    const c=point([s*1.352,2.576,.021])
    g.loft(oil,[[-.991,.114,.111,.019,.019*s,.019],
      [-.874,.128,.126,.032],[.681,.114,.109,.029],
      [1.104,.071,.081,.017,-.083*s,.071]],c(),front)
    const wear=c(.133*s,.023,-.116)
    g.box(black,wear,[.072,.116,1.292],.009)
    for(let k=0;k<5;k++){
      const patch=add(wear,[.033*s,.001,(k-2)*.238])
      g.box(k===1?ironBand:steel,patch,[.048,.066,.189],.006)
      if(fine)for(const t of sides)bolt(b,add(patch,[s*.024,0,.064*t]),axis[0],.011)
    }
  }
  if(fine){
    const v=point([-.617,2.219,-1.137])
    cast(g,ash,v(),aft,.207,.611,.094,true,{lot:31,pitch:.084,ties:[1,2]})
    g.box(steel,v(.008,-.144,-.004),[.173,.121,.036],.005)
    bolts(b,v(.008,-.144,-.022),.137,.083,.009,aft)
  }
}
