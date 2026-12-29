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

// Station heights and setback of the licence recess. Both the panel
// drawing and its replaceable EPDM gasket use the same six bends.
const land=[.457,.483,.647,.665,.749,.813]
function rebate(x:number) {
  // Keep the plate flat. Past the gasket, pull the lamp land up to
  // the optics so the lower fascias flow over the body corners.
  const tail=amount(x,.222,.292),rise=amount(x,.292,.444)
  const pan=mix(.049,.066,tail)
  return [.091-.014*rise,pan-.029*rise,pan-.046*rise,
    .067+.009*tail-.052*rise,.068+.006*tail-.044*rise,.059+.008*tail-.018*rise]
}

function returnSkin(b:Car,s:number){
  const {fine,mid}=b
  const front=s>0
  const route=plan(b).slice()
  if(mid&&!front){
    const i=route.findIndex(r=>r[0]===.617)
    route.splice(i+1,0,[.62,.0206,.0081,.0071],[.624,.01855,.0082,.0072])
  }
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
    const lip=rebate(u),wing=amount(u,.403,.783),foot=amount(u,.273,.723)
    // Tuck the tip of the fixed quarter below the side glazing. The
    // top pressing turns down under the hinge pillar before its last
    // three stations, where the inner panel has already taken over.
    const side=amount(d,.145,.268)
    return [
      at(.327+l,.337-.17*amount(d,0,.26),.131),
      at(.228+l+.016*foot,.155,.049),at(.225+l+.018*foot,.105,.027),
      at(.247+l+.022*foot,.082-.017*wing,.018),
      at(.291+l+.023*foot,.071-.034*wing,.006),
      at(.315+l+.018*foot,.049-.027*wing),
      at(.381+l+.021*foot,.039-.018*wing),
      at(.411+l+.011*wing,.032),
      at(.437+l,.058),
      at(land[0]+l,lip[0]),at(land[1],lip[1]),at(land[2],lip[2]),
      at(land[3],lip[3]),at(land[4],lip[4]),at(land[5],lip[5]),at(.828,.046),
      at(.904-h-.017*side,.05,.007+.009*side),
      at(.971-h-.083*side,.124,.017+.034*side),
      at(.998-h-.094*side,.209,.044+.046*side),
      at(.907-h-.066*t,.35-.121*amount(d,0,.26),.115),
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
      middle(grain,b.ink,2,4,.542)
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
    middle(grain,b.ink,3,5,.542)
    middle(black,b.ink,5,6,.617)
    strip(b.ink,6,8)
    strip(seal,8,9)
    // The hinges lift the whole centre section. Compress the seal
    // between the two drawn jambs all the way up to the D post.
    const left=route.length-1,right=route.findIndex(r=>r[0]===.617)
    for(const [a,c] of [[9,12],[12,15],[15,17],[17,19]]){
      press(b,b.ink,rows.slice(left-right,left+right+1),s,a,c)
      for(const wing of [rows.slice(0,left-right+1).reverse(),rows.slice(left+right)]){
        const hand=wing[0][0][0]<0?-s:s
        press(b,seal,wing.slice(0,3),hand,a,c)
        press(b,b.ink,wing.slice(2),hand,a,c)
      }
    }
  }
  if(front)strip(b.ink,17,19)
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

// Trace the gasket over the three depressions in the hatch. Interpolate
// on the original press stations, including the small upward kick at the
// bottom fold. This run is inboard of the curved part of the bumper.
function hatchSeat(u:number,y:number) {
  const k=edgeLine.findIndex(s=>s[0]>u)
  const at=([x,d,l]:Plan)=>{
    const shape=rebate(x)
    const j=land.findIndex(h=>h>y)
    return d+mix(shape[j-1],shape[j],amount(y,land[j-1]+(j===1?l:0),land[j]))
  }
  const a=edgeLine[k-1],c=edgeLine[k]
  return mix(at(a),at(c),amount(u,a[0],c[0]))
}

function hatchSeal(b:Car,q:number) {
  // The concealed end of the vertical run terminates at the lens.
  // Carrying the same straight seal above it would cut the handle.
  const path=[[0,.463],[.221,.463],[.234,.464],[.244,.468],
    [.251,.475],[.255,.483],[.255,.647],[.255,.665],[.255,.727],
    [.257,.737],[.263,.747],[.273,.755],[.291,.761],[.326,.764]]
  const rows=path.map(([x,y],i)=>{
    const a=path[Math.max(0,i-1)],c=path[Math.min(path.length-1,i+1)]
    const dx=c[0]-a[0],dy=c[1]-a[1],k=.0032/Math.sqrt(dx*dx+dy*dy)
    const at=(s:number,z:number):V=>{
      const u=x-s*dy*k,h=y+s*dx*k
      return [q*u,h,hatchSeat(u,h)+z-b.nose]
    }
    return [at(-1,.011),at(-1,-.0017),at(1,-.0017),at(1,.011)]
  })
  press(b,seal,rows,-q,0,1)
  press(b,black,rows,-q,1,2)
  press(b,seal,rows,-q,2,3)
}

// One die-cast lift rail inside the folded crown of the gate. Its
// finger pocket is deepest behind the centre where the downward
// camera pod tucks into the undercut. Both halves share the centre
// station. The corners return fully into the painted flange.
function hatchGrip(b:Car,q:number) {
  const route=[
    [0,.029,.046],[.081,.028,.045],[.108,.026,.044],
    [.158,.024,.041],[.247,.022,.037],[.405,.019,.032],
    [.512,.017,.03],[.564,.015,.026],[.603,.011,.019],
    [.621,.008,.011],[.632,.006,0],
  ]
  const rows=route.filter((_,j)=>b.fine||![1,3,6,8].includes(j)).map(([x,h,r])=>{
    const rise=.856+.02*(x-.108),d=.053+.045*x*x
    const at=(k:number,l:number):V=>[q*x,rise+k*h,d-l*(r+.003)-b.nose]
    return [at(-1.33,-.19),at(-1.19,.19),at(-.94,.25),at(-.52,.28),
      at(-.39,.51),at(-.42,.83),at(-.32,.96),at(-.11,1),at(.07,1),
      at(.15,.976),at(.46,.862),at(.73,.539),at(.95,-.22)]
  })
  press(b,seal,rows,-q,0,2)
  press(b,obsidian,rows,-q,2,4)
  press(b,black,rows,-q,4,6)
  press(b,darkNickel,rows,-q,6,7)
  press(b,wear,rows,-q,7,8)
  press(b,darkNickel,rows,-q,8,9)
  press(b,b.ink,rows,-q,9,12)
}

// The specified number face lives on the steel stamping at d=.049.
// Form the rail around it, never across it. The bottom returns and
// top drain lip are mitered rather than assembled from four rails
// with overlapping caps. Fasteners occupy the reveal, off the paint.
function licence(b:Car,q:number) {
  const route=[[0,.481],[.205,.481],[.213,.482],[.218,.487],[.22,.493],
    [.22,.625],[.218,.632],[.212,.636],[.205,.637],[0,.637]]
  const rows=route.map(([x,y],i)=>{
    const a=route[Math.max(0,i-1)],c=route[Math.min(route.length-1,i+1)]
    const dx=c[0]-a[0],dy=c[1]-a[1],k=.0059/Math.sqrt(dx*dx+dy*dy)
    const pt=(s:number,d:number):V=>[q*(x-s*dy*k),y+s*dx*k,d-b.nose]
    return [pt(-1,.078),pt(-1,.042),pt(-.68,.035),
      pt(-.28,.034),pt(.82,.038),pt(1,.043),pt(1,.062)]
  })
  press(b,seal,rows,-q,0,2)
  press(b,darkNickel,rows,-q,2,3)
  press(b,black,rows,-q,3,6)
  if(!b.fine)return
  for(const y of [.501,.614]){
    const p=(d:number):V=>[.22*q,y,d-b.nose]
    b.t.pipe(iron,p(.046),p(.033),.0046,10)
    b.t.pipe(steel,p(.035),p(.032),.003,6)
  }
}

// One continuous stainless fold shields the paint from luggage.
// The rolled lip returns down into the bumper. The ribbed portion
// on its upper face ends in two replaceable thermoplastic shoes.
function scuffPlate(b:Car,q:number){
  const p=(x:number,y:number,d:number):V=>[x*q,y,d-b.nose]
  const route=[[0,.009,.392],[.221,.009,.392],[.37,.011,.394],[.491,.015,.397],
    [.554,.019,.4],[.592,.023,.404],[.615,.029,.409],[.625,.059,.411]]
  const rows=route.map(([x,d,h])=>[
    p(x,h-.018,d+.056),p(x,h-.016,d+.012),p(x,h-.011,d+.003),
    p(x,h-.006,d),p(x,h+.009,d),p(x,h+.013,d+.004),
    p(x,h+.021,d+.014),p(x,h+.025,d+.031),
    p(x,h+.026,d+.062),p(x,h+.024,d+.068),p(x,h+.017,d+.084),
  ])
  press(b,seal,rows,-q,0,2)
  press(b,grain,rows,-q,2,4)
  press(b,darkNickel,rows,-q,4,5)
  press(b,wear,rows,-q,5,6)
  press(b,darkNickel,rows,-q,6,7)
  press(b,black,rows,-q,7,10)
  if(!b.fine)return
  for(const x of [.039,.104,.169,.234,.299,.364,.429,.494,.559]){
    const surge=amount(x,.26,.57)
    const d=.008+surge*.01,h=.392+surge*.007
    const pins=[-.018,-.014,-.011,.011,.014,.018].map(w=>{
      const top=h+(Math.abs(w)>.016?.016:Math.abs(w)>.013?.027:.03)
      return [p(x+w,h,d+.012),p(x+w,top-.006,d+.013),
        p(x+w,top,d+.022),p(x+w,top+.0006,d+.049),p(x+w,h,d+.061)]
    })
    press(b,rubber,pins,-q)
  }
}

// Honeycomb-backed corner bumpers. The red catadioptric stripe is
// part of the fold, including its two unlit ends and lower drain.
// Leave a load path from the tower under each light to the sill.
function impact(b:Car,q:number){
  const p=(x:number,y:number,d:number):V=>[x*q,y,d-b.nose]
  const route=[
    [.372,.338,.069,.018],[.382,.338,.033,.027],
    [.398,.338,.024,.032],[.528,.338,.021,.032],[.624,.338,.019,.032],
    [.697,.338,.022,.032],[.755,.338,.032,.032],
    [.787,.338,.043,.031],[.797,.338,.059,.026],[.808,.338,.113,.016],
  ]
  const rows=route.filter((_,i)=>b.mid||![3,5,8].includes(i)).map(([x,h,d,w])=>{
    const at=(k:number,l:number)=>p(x,h+w*k,d+l)
    return [at(-1.56,.072),at(-1.27,.018),at(-1.07,.004),
      at(-.75,0),at(-.48,.001),at(-.34,.006),at(-.23,.003),
      at(.29,.003),at(.43,.007),at(.8,.002),at(1.01,.007),at(1.25,.058)]
  })
  if(!b.mid){
    const block=rows.map(r=>[r[0],r[2],r[6],r[7],r[9],r[11]])
    press(b,black,block,-q,0,2)
    press(b,red,block,-q,2,3)
    press(b,black,block,-q,3,5)
    return
  }
  press(b,grain,rows,-q,0,2)
  press(b,darkNickel,rows,-q,2,3)
  press(b,black,rows,-q,3,5)
  press(b,obsidian,rows,-q,5,6)
  press(b,red,rows,-q,6,7)
  press(b,obsidian,rows,-q,7,8)
  press(b,seal,rows,-q,8,10)
  press(b,b.ink,rows,-q,10,11)
}

function loadFloor(b:Car){
  const {mid,fine,t}=b
  if(mid)reversing(b,0,.78,-2.382)
  for(const q of sides){
    const p=(x:number,y:number,d:number):V=>[x*q,y,d-b.nose]
    impact(b,q)
    if(!mid)continue
    if(fine)hatchSeal(b,q)
    hatchGrip(b,q)
    licence(b,q)
    scuffPlate(b,q)
    if(!fine)continue
    // Ultrasonic heads sit nearly flush with the painted face.
    for(const [x,y,d] of [[.267,.344,.038],[.664,.397,.044],[.811,.444,.09]]){
      t.pipe(rubber,p(x,y,d+.057),p(x,y,d),.012,14)
      t.pipe(edge,p(x,y,d+.004),p(x,y,d-.002),.0086,14)
    }
    // Fold the replaceable shoes up into the back of the bumper.
    // The centre is kept open for the jack and retractable hitch.
    for(const x of [.241,.534]){
      t.beam(iron,p(x,.297,.116),p(x,.248,.283),.069,.111,.009)
      t.beam(edge,p(x,.267,.109),p(x,.227,.249),.021,.048,.004)
      t.pipe(steel,p(x,.266,.133),p(x,.251,.127),.009,8)
    }
  }
}

export function longroofEnd(b:Car,s:number){
  returnSkin(b,s)
  ordoLights(b,s)
  if(s>0)shutters(b)
  else loadFloor(b)
}
