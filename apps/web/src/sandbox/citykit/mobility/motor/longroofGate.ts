import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { press } from './pressingDie'
import { black, edge, obsidian, panel, red, rubber } from './die'
import { reversing } from './screenKit'
import { ordoLights } from './longroofLights'

const grain=metal.carbon(0x33383a),wear=metal.turned(0xc6b8a1)
const darkNickel=metal.satin(0x79716a),noseBand=metal.carbon(0x1b1c1e)

// From the lower sill through the kinematic crush beam and gasket to
// the roof of the tool. This sweep turns behind the corner into the
// wheelhouse, so a front or tail blade never forms an isolated block.
// Width, setback, rise of the lower edge and crown relief, metres.
type Plan=[number,number,number,number]
const edgeLine:Plan[]=[
  [0,0,0,0],[.096,0,0,0],[.221,0,0,0],[.255,.002,.001,.001],
  [.292,.004,.002,.003],[.419,.008,.003,.004],
  [.542,.014,.005,.005],[.581,.016,.006,.006],
  [.617,.018,.008,.007],[.723,.026,.01,.009],[.772,.036,.012,.012],
  [.841,.068,.014,.015],[.872,.092,.015,.016],[.907,.141,.019,.018],
  [.928,.183,.021,.017],[.939,.248,.023,.009],[.932,.293,.025,0],
  [.924,.336,.026,-.012],[.909,.389,.024,-.024],[.852,.447,.021,-.03],
]
const coarse=[0,2,4,6,8,10,11,13,15,17,19]
const mix=(a:number,c:number,k:number)=>a+(c-a)*k
const amount=(v:number,a:number,c:number)=>Math.min(1,Math.max(0,(v-a)/(c-a)))
const plan=(b:Car)=>b.fine?edgeLine:b.mid?edgeLine.filter((_,i)=>![1,7,12,14,16].includes(i)):coarse.map(i=>edgeLine[i])

function returnSkin(b:Car,s:number){
  const {fine,mid}=b
  const front=s>0
  const route=plan(b)
  const section=([u,d,l,h]:Plan,q:number)=>{
    const t=amount(d,.155,.416),k=1-.72*t
    const end=amount(u,.615,.921)
    const tail=amount(u,.222,.292)
    const duct=1-amount(u,.542,.616)
    const c = Math.min(1,u/.83)
    const at=(y:number,z:number,trim=0):V=>[q*(u-c*trim),y,s*(b.nose-d-z*k)]
    const inlet=.078*duct
    // The bridge behind the front marque and the corner pylons accept
    // separate optics. The lower leading edge is a turned-under shoe.
    if(front){
      // The leading return gets its own fall. The sign change in h
      // belongs to the liftback. Carrying it around the lamp would turn
      // the last section back up through the top of the wheelhouse.
      const turn=amount(d,.036,.215)
      const drop=.012*amount(u,.18,.778)+.021*amount(d,.036,.183)+.021*amount(d,.153,.301)
      // Move the flange inboard as the headlight turns the corner.
      // Keep the back edge inside its land even on the short end draw.
      const crown=[
        at(.817-.82*drop,.063-.013*turn,.012+.008*turn),
        at(.847-1.16*drop,.123-.046*turn,.031+.036*turn),
        at(.864-1.31*drop,.248-.119*turn,.054+.09*turn),
        at(.819-1.34*drop,.339-.18*turn,.108+.102*turn),
      ]
      return [
        at(.313+l,.367-.178*amount(d,0,.23),.149),
        at(.214+l,.114,.043),at(.204+l,.075,.026),
        at(.229+l,.046,.014),at(.267+l,.042,.007),
        at(.286+l,.062),at(.312+l,.077+inlet),
        at(.457+l,.064+inlet),at(.475+l,.032+.055*duct),
        at(.491+l,.028),at(.51+l,.021),
        at(.527+.004*end,.035),
        at(.545,.029+.062*tail),at(.693,.026+.064*tail),
        at(.728,.03+.043*tail),at(.751,.037),
        ...crown,
      ]
    }
    // Flat central luggage opening with a 442 mm registration recess.
    // The lower threshold projects past the moving lid. Keep the
    // badge land and number plate entirely on the liftback.
    const pan=mix(.049,.077,tail)
    return [
      at(.327+l,.337-.17*amount(d,0,.26),.131),
      at(.231+l,.121,.027),at(.227+l,.082,.016),
      at(.258+l,.06,.008),at(.314+l,.048),
      at(.344+l,.031),at(.402+l,.027),
      at(.422+l,.038),at(.431+l,.062),
      at(.457+l,.091),at(.483,pan),at(.647,pan),
      at(.665,.067+.014*tail),at(.749,.068+.013*tail),
      at(.813,.059+.014*tail),at(.828,.046),
      at(.904-h,.05,.007),at(.971-h,.124,.017),
      at(.998-h,.209,.044),at(.907-h-.066*t,.35-.121*amount(d,0,.26),.115),
    ]
  }
  const whole=[...route.slice(1).reverse().map(v=>section(v,-1)),...route.map(v=>section(v,1))]
  // Fold the low-detail station list down onto the same cut lines. A
  // straight run of sheet remains straight after the exchange.
  const rows=mid?whole:whole.map(r=>(front?
    [0,2,4,6,7,9,11,13,15,17,19]:[0,2,4,6,8,10,11,13,15,17,19]).map(i=>r[i]))
  const strip=(coat:typeof iron,a:number,c:number)=>press(b,coat,rows,s,a,c)
  const middle=(coat:typeof iron,outer:typeof iron,a:number,c:number,u:number)=>{
    const i=route.findIndex(p=>p[0]===u)
    const k=route.length-1
    press(b,coat,rows.slice(k-i,k+i+1),s,a,c)
    for(const v of [rows.slice(0,k-i+1),rows.slice(k+i)])press(b,outer,v,s,a,c)
  }
  if(!mid){
    strip(rubber,0,1);strip(panel,1,2)
    if(front){
      middle(seal,b.ink,2,5,.542)
      strip(b.ink,5,6)
      strip(noseBand,6,8)
    }else{
      strip(grain,2,4)
      strip(b.ink,4,8)
    }
    strip(b.ink,8,10)
    return
  }
  strip(rubber,0,2)
  strip(fine?darkNickel:iron,2,3)
  if(front){
    strip(grain,3,5)
    middle(seal,b.ink,5,8,.542)
    strip(b.ink,8,11)
    strip(noseBand,11,14)
    strip(b.ink,14,17)
  }else{
    strip(grain,3,5)
    strip(black,5,6)
    strip(darkNickel,6,7)
    strip(seal,7,9)
    strip(b.ink,9,12)
    strip(b.ink,12,15)
    strip(b.ink,15,17)
  }
  strip(b.ink,17,19)
}

// Shutters turn down into the aluminium core. Each pair has a separate
// pitch and collector. On the cold model the closed lower fins retain
// heat; the desert screen carries a second set of finer support bars.
function shutters(b:Car){
  const {fine,mid,t,theme}=b
  const ice=theme==='ice',dust=theme==='badlands'
  const n=mid?(ice?3:dust?6:4):2
  for(const q of sides){
    const p=(x:number,y:number,d:number):V=>[x*q,y,b.nose-d]
    for(let j=0;j<n;j++){
      const y=.316+.132*(j+.5)/n
      const w=.0055+(ice?.009:dust?.002:.004)
      const rows=[.007,.388,.549].map(x=>{
        const h=y+x*.026,d=.046+.052*x*x
        return [p(x,h+.003,.163),p(x,h+w,d+.014),p(x,h+w-.003,d),p(x,h-w,d+.004),p(x,h-w-.009,.164)]
      })
      press(b,noseBand,rows,-q,0,2)
      press(b,mid?darkNickel:panel,rows,-q,2,3)
      press(b,iron,rows,-q,3,4)
    }
    if(!mid)continue
    t.beam(black,p(.009,.311,.093),p(.009,.465,.093),.141,.016)
    t.beam(iron,p(.516,.328,.08),p(.516,.468,.08),.143,.023)
    // Air curtain installed outboard of the condenser. Its upper lip
    // meets the pressure beam and the lower end returns to the skid.
    const outer=[
      [.688,.326,.082,.052],[.71,.329,.106,.05],[.748,.355,.105,.055],
      [.786,.392,.087,.063],[.821,.421,.04,.087],
    ].map(([x,l,h,d])=>[p(x,l,d+.072),p(x,l,d+.005),p(x,l+.012,d),
       p(x,l+h-.009,d),p(x,l+h,d+.009),p(x,l+h,d+.074)])
    press(b,black,outer,q,0,2)
    press(b,obsidian,outer,q,2,3)
    press(b,b.ink,outer,q,3)
    for(let j=0;j<3;j++){
      const x=.711+.031*j
      t.beam(j===0?darkNickel:panel,p(x,.339+.017*j,.065),p(x+.044,.423+.013*j,.057+.01*j),.041,.009)
    }
    if(!fine)continue
    for(let i=0;i<(dust?12:8);i++){
      const x=.03+i*(dust?.041:.061)
      t.box(grain,p(x,.387,.137),[.006,.154,.047])
    }
    t.beam(wear,p(.142,.49,.027),p(.487,.501,.031),.007,.018)
    t.pipe(iron,p(.637,.479,.069),p(.637,.479,.031),.015,14)
    t.pipe(steel,p(.637,.479,.04),p(.637,.479,.029),.009,12)
  }
}

function loadFloor(b:Car){
  const {mid,fine,t}=b
  if(!mid)return
  reversing(b,0,.78,-2.382)
  for(const q of sides){
    const p=(x:number,y:number,d:number):V=>[x*q,y,d-b.nose]
    // Separate threshold shoe, sliding pad and kick rail. Align to the
    // turn of the rear pressing. Shared end lugs are replaceable.
    const guard=[.012,.251,.416,.582,.636,.724].map(x=>{
      const d=.017+.048*x*x,h=.412+.022*x*x
      return [p(x,h-.019,d+.038),p(x,h-.016,d),
        p(x,h-.006,d-.003),p(x,h+.004,d+.003),
        p(x,h+.009,d+.032),p(x,h-.001,d+.06)]
    })
    press(b,darkNickel,guard,-q,0,2)
    press(b,wear,guard,-q,2,3)
    press(b,grain,guard,-q,3)
    const wall=[[.233,.473,.077],[.272,.498,.086],[.286,.645,.094],
      [.341,.768,.091],[.515,.862,.065],[.611,.901,.054]]
    if(fine)for(let j=1;j<wall.length;j++){
      const [x,y,d]=wall[j-1], [a,h,w]=wall[j]
      t.beam(seal,p(x,y,d),p(a,h,w),.012,.038)
    }
    t.beam(iron,p(.149,.843,.043),p(.598,.85,.06),.033,.034,.006)
    t.beam(darkNickel,p(.168,.849,.027),p(.582,.857,.045),.009,.012)
    t.beam(black,p(.398,.334,.049),p(.79,.353,.074),.058,.065,.008)
    t.beam(red,p(.421,.336,.021),p(.754,.349,.047),.024,.019,.004)
    if(!fine)continue
    // Anti-slip ribs run across the threshold's outside corner.
    for(const x of [.048,.123,.198,.273,.348,.423,.498,.573]){
      const d=.017+.048*x*x,h=.412+.022*x*x
      t.beam(rubber,p(x,h+.001,d+.009),p(x,h+.009,d+.042),.008,.021)
    }
    for(const x of [.207,.672,.801]){
      const d=x>.76?.084:x>.4?.04:.023
      t.pipe(rubber,p(x,.384,d+.047),p(x,.384,d),.014,10)
      t.pipe(edge,p(x,.384,d+.004),p(x,.384,d-.002),.01,12)
    }
    // Rubbing plates are replaceable without removing the bumper.
    for(const x of [.209,.564]){
      t.beam(iron,p(x,.293,.101),p(x,.241,.284),.077,.112,.008)
      t.beam(edge,p(x,.263,.107),p(x,.223,.243),.023,.048,.004)
      t.pipe(steel,p(x,.267,.131),p(x,.249,.124),.011,8)
    }
  }
}

export function longroofEnd(b:Car,s:number){
  returnSkin(b,s)
  ordoLights(b,s)
  if(s>0)shutters(b)
  else loadFloor(b)
}
