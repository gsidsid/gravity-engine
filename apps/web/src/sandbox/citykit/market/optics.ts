// The street archive transfers obsolete microfilm, patrol cassettes and
// punched index cards. Each reader has a real gate, a feed and a rewind.
import { type V, type Coating, X, Z, tau } from '../../vessel/geometry'
import { type Bench, forward, sides, upright, web, coal } from './craft.ts'
import { aged, ash, bezel, bolt, boltSet, blueing, brass, capHook, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { haze, harness, linen, mill, oxide, patch, pewter, runoff, tar } from './salvage.ts'
import { arch } from './architecture.ts'
import { cheek, push, shoe } from './machinery.ts'
import { encoder, reel } from './radio.ts'
import { letters } from './signs.ts'
import { strand, cubic } from './tailor.ts'

// Soft eyecup, machined focussing collar and a tinted right-reading lens.
// Compound lens and rubber stop short of the viewer's brow.
export function eyepiece(b:Bench,c:V,r:number,housing:Coating){
  const {g,n,m,fine}=b
  g.turn(housing,c,[[-.25*r,0],[-.25*r,r],[.31*r,r],[.38*r,.772*r],[1.37*r,.71*r],[1.42*r,.551*r],[1.41*r,0]],n,forward)
  g.band(aged(nickel,.767),c,.49*r,.771*r,.784*r,.699*r,.028*r,n,forward)
  g.turn(coal,c,[[1.01*r,.742*r],[1.139*r,.761*r],[1.374*r,.922*r],[1.53*r,.942*r],[1.611*r,.872*r],[1.611*r,.716*r],[1.327*r,.627*r]],n,forward)
  g.turn(m.glass,c,[[1.392*r,.62*r],[1.451*r,.47*r],[1.483*r,0]],n,forward)
  if(!fine)return
  for(let j=0;j<14;j++){
    const a=j*tau/14
    const p=(t:number):V=>[c[0]+Math.cos(a)*r*.776,c[1]+Math.sin(a)*r*.776,c[2]+r*t]
    g.pipe(j===3?brass:pewter,p(.517),p(.732),.031*r,5)
  }
}

// A lit page with varying text columns and a frame number. The light
// diffuses through ground glass and the type is printed on its cover.
function proofs(b:Bench,[x,y,z]:V,w:number,h:number,id:string){
  const {g,m,fine}=b
  plate(b,[x,y,z],w,h,.08,blueing,.019)
  g.box(aged(linen,1.066),[x,y,z+.04],[.879*w,.83*h,.021],.007)
  bezel(b,[x,y,z+.037],.961*w,.91*h,.02,aged(iron,.781),.029)
  const p=(a:number,u:number,t=.05):V=>[x+w*a,y+h*u,z+t]
  g.box(tar,p(0,.244),[w*.734,h*.14,.004])
  letters(b,id,p(0,.244,.0537),h*.102,m.signal)
  for(let i=0;i<(fine?13:6);i++)for(let j=0;j<3;j++){
    const len=.218-(i+j*4)%7*.018
    g.box(ash,p(-.338+j*.239+len*.5,.091-i*(fine?.032:.069)),[len*w,h*(fine?.012:.029),.0028])
  }
  boltSet(b,[x,y,z+.04],.929*w,.861*h,.013)
}

function projection(b:Bench){
  const {g,m,fine,tube}=b
  shoe(b,0,-.079,.637,.652,.154,mill)
  // Cast arch legs are splayed at the sole, pinched round a removable
  // motor saddle and spread at the spring gate below the viewing shelf.
  for(const s of sides){
    const p=.249*s
    arch(b,m.frame,[[p,.122],[s*.137,.631],[s*.362,1.017]],-.107,.087,.188)
    arch(b,aged(m.inlay,.774),[[p,.141],[s*.142,.63],[s*.369,1.018]],-.014,.043,.031)
    g.box(iron,[p,.165,-.111],[.139,.067,.226],.016)
    bolt(b,[p,.165,.002],.026)
    g.beam(iron,[.129*s,.626,-.102],[.236*s,1.022,.176],.046,.048)
  }
  plate(b,[0,.618,-.102],.36,.312,.303,aged(m.panel,.658),.032)
  vent(b,[0,.625,.05],.267,.203,aged(iron,.678),5)
  g.box(blueing,[0,1.013,-.013],[.872,.117,.596],.026)
  g.box(aged(m.inlay,.676),[0,1.069,.012],[.921,.038,.58],.009)
  g.box(aged(m.panel,.68),[0,1.313,-.117],[.704,.501,.407],.036)
  g.box(iron,[0,1.567,-.141],[.617,.088,.377],.012)
  proofs(b,[0,1.359,.109],.604,.329,'RECORD 7')
  for(const s of sides){
    const x=s*.268
    cheek(b,blueing,s*.32,.036,[[1.19,.08],[1.242,.22],[1.493,.372],[1.516,.061]])
    const cy=s===1?1.793:1.712
    g.box(aged(iron,.78),[x,1.639,-.168],[.091,.384,.098],.013)
    g.pipe(iron,[x,cy,-.168],[x,cy,-.071],.057,9)
    if(s>0)reel(b,x,cy,-.035,.199,aged(oxide,.742))
    else{
      g.box(aged(m.frame,.852),[x,1.722,-.067],[.363,.366,.294],.053)
      plate(b,[x,1.724,.078],.327,.296,.053,aged(m.panel,.784),.073)
      g.band(pewter,[x,1.723,.102],-.006,.023,.065,0,.006,10,forward)
      g.band(ash,[x,1.723,.102],.018,.033,.036,0,.004,12,forward)
      label(b,[x,1.813,.1045],.217,.059,'TAKE UP',linen,tar,true)
      boltSet(b,[x,1.719,.1045],.249,.19,.016)
    }
    if(fine){
      if(s>0){
        const tape=cubic([x-.142*s,1.834,-.033],[.057*s,1.81,-.031],[.064*s,1.64,-.032],[.106*s,1.577,-.03],12)
        strand(b,tar,tape,.009,6)
      }
      patch(b,[s*.352,1.296,-.131],[s,0,0],.231,.268,aged(m.panel,.811))
    }
  }
  web(b,m.frame,0,.713,.028,[[1.492,.012],[1.581,.267],[1.516,.39]])
  g.box(ash,[0,1.14,.179],[.73,.149,.313],.027)
  for(const s of sides)encoder(b,[s*.262,1.148,.3355],.051,s*.85,aged(m.trim,.76))
  label(b,[0,1.149,.3355],.271,.081,'ADVANCE',linen,tar,true)
  tube(pewter,[[-.293,1.011,.267],[-.293,.983,.374],[.293,.983,.374],[.293,1.011,.267]],.016,.045)
  if(fine){
    harness(b,[-.244,1.036,-.277],[.072,.659,-.239],.168,tar,3,.012)
    scuffs(b,[-.217,1.02,.285],X,Z,.418,.023,81,nickel,12)
    g.box(nickel,[0,1.514,.39],[.694,.027,.044],.007)
    for(const s of sides)bolt(b,[s*.274,1.51,.412],.015)
  }
}

function sealedPrism(b:Bench){
  const {g,m,n,fine}=b
  const c:V=[0,0,-.125]
  // Oil-filled column. Two hand rails tie the tilt pivot to the
  // pedestal, with a second sleeve to stop snow packing the joint.
  g.turn(aged(m.frame,.762),c,[[0,0],[0,.291],[.103,.292],[.162,.238],[.274,.189],[.821,.187],[.95,.211],[1.11,.12],[1.11,0]],n,upright)
  g.band(aged(m.panel,.847),c,.318,.76,.212,.168,.024,n,upright)
  g.band(m.inlay,c,.681,.737,.224,.161,.009,n,upright)
  for(let j=0;j<6;j++){
    const a=j*tau/6
    const p:V=[.231*Math.cos(a),.147,-.125+.231*Math.sin(a)]
    g.pipe(iron,[p[0],.127,p[2]],[p[0],.176,p[2]],.027,9)
    bolt(b,[p[0],.176,p[2]],.03,[0,1,0])
  }
  g.box(m.inlay,[0,.531,.074],[.246,.229,.081],.026)
  g.box(coal,[0,.546,.117],[.137,.153,.026],.008)
  for(let i=0;i<4;i++)g.box(i===1?m.glow:iron,[0,.492+.034*i,.13],[.109,.013,.011])
  g.box(aged(m.inlay,.706),[0,1.12,-.122],[.616,.238,.391],.068)
  for(const s of sides){
    const x=.281*s
    cheek(b,aged(m.panel,.866),x,.13,[[1.047,-.216],[1.289,.221],[1.61,.187],[1.695,-.214],[1.529,-.387],[1.132,-.334]])
    g.pipe(blueing,[.196*s,1.414,-.057],[.371*s,1.414,-.057],.126,n)
    g.pipe(pewter,[.366*s,1.414,-.057],[.389*s,1.414,-.057],.094,n)
    bolt(b,[.389*s,1.414,-.057],.066,[s,0,0])
    b.tube(iron,[[s*.167,.714,-.138],[s*.357,.871,.182],[s*.36,1.179,.177],[x,1.349,.014]],.032,.112)
    g.pipe(coal,[s*.36,.935,.182],[s*.36,1.11,.18],.039,n)
    if(fine)for(const h of [.924,1.129])g.pipe(nickel,[s*.36,h-.021,.181],[s*.36,h+.019,.18],.043,n)
  }
  g.box(m.inlay,[0,1.416,-.015],[.483,.43,.557],.079)
  g.box(m.panel,[0,1.57,-.013],[.499,.178,.62],.063)
  plate(b,[0,1.424,.241],.472,.277,.115,blueing,.079)
  eyepiece(b,[0,1.453,.2985],.112,iron)
  g.box(aged(m.frame,.731),[0,1.242,.214],[.417,.14,.254],.036)
  flipper(b,[0,1.233,.341])
  label(b,[0,1.057,.074],.29,.083,'TAPE 26',linen,tar,true)
  if(fine){
    plate(b,[0,1.408,-.302],.336,.257,.053,aged(m.inlay,.585),.026)
    patch(b,[0,1.42,-.3285],[0,0,-1],.267,.169,haze)
    for(const s of sides)bolt(b,[s*.17,1.454,.2985],.026)
  }
}

function flipper(b:Bench,[x,y,z]:V){
  const {g,m}=b
  g.box(m.glass,[x,y,z],[.157,.072,.022],.007)
  letters(b,'106',[x,y,z+.0124],.045,m.signal)
  for(const s of sides)push(b,[x+s*.13,y,z],.028,s===1?m.accent:pewter)
}

function cardBox(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.06,.788,.663,.176,aged(m.panel,.571))
  g.box(oxide,[0,.263,-.094],[.614,.239,.39],.028)
  g.box(blueing,[0,.273,.093],[.463,.16,.065],.015)
  label(b,[0,.274,.1255],.319,.089,'UNDERPASS',linen,tar,true)
  // A pantograph lifts the card carriage. The welded stock pocket
  // behind the ram accepts mechanical index strips.
  for(const s of sides){
    const z=.027+.129*s
    for(const j of sides){
      const v=z+.031*j
      const x=.211*j
      g.beam(j<0?iron:aged(m.trim,.755),[-x,.347,v],[x,1.074,v],.074,.047,.006)
    }
    g.pipe(pewter,[0,.708,z-.083],[0,.708,z+.079],.067,n)
    bolt(b,[0,.708,z+.079],.033)
    g.box(aged(m.inlay,.833),[s*.198,1.021,-.082],[.154,.231,.451],.02)
  }
  g.pipe(iron,[-.19,.303,-.182],[-.101,.74,-.17],.068,n)
  g.pipe(nickel,[-.113,.679,-.172],[-.038,1.083,-.15],.034,n)
  g.box(iron,[0,1.069,-.011],[.671,.151,.528],.017)
  g.box(aged(m.inlay,.648),[0,1.306,-.05],[.563,.382,.518],.04)
  proofs(b,[.08,1.336,.229],.329,.281,'STUB 8')
  g.box(mill,[-.177,1.28,.223],[.153,.241,.116],.024)
  encoder(b,[-.179,1.339,.281],.049,.834)
  capHook(b,[.071,1.109,.253],.369,.127)
  g.box(aged(m.panel,.715),[0,1.49,-.177],[.447,.173,.281],.016)
  for(let i=0;i<7;i++){
    const h=.181+(i%3)*.013
    g.box(i%2?aged(linen,.89):pewter,[i*.056-.168,1.543+h*.5,-.195],[.047,h,.167],.007)
  }
  g.box(mill,[-.19,1.653,-.148],[.057,.253,.239],.011)
  g.box(iron,[.189,1.651,-.148],[.045,.236,.236],.014)
  g.box(ash,[0,1.638,-.124],[.432,.041,.047],.009)
  for(const s of sides){
    const x=s*.27
    tube(pewter,[[x,1.281,-.19],[x,1.662,.016],[x,1.67,.368]],.021,.058)
    cheek(b,tar,x,.036,[[1.466,.132],[1.656,.364],[1.669,.037]])
    if(fine){
      patch(b,[s*.2815,1.291,-.125],[s,0,0],.268,.218,aged(m.panel,.539))
      g.box(m.trim,[x,1.652,.384],[.063,.081,.071],.009)
      bolt(b,[x,1.65,.4195],.02)
    }
  }
  web(b,aged(haze,.783),0,.639,.024,[[1.674,-.065],[1.683,.359],[1.621,.416]])
  harness(b,[.241,1.008,-.198],[-.144,.325,-.176],.208,oxide,2,.013)
  runoff(b,[0,.222,.1255],Z,.257,.018,tar,73,11)
}

export function news(b:Bench){
  if(b.theme==='alpine')projection(b)
  else if(b.theme==='ice')sealedPrism(b)
  else cardBox(b)
}
