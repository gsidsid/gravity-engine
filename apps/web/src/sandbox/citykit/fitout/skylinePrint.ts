import type { Works } from '../../port/kit'
import type { Site } from '../../urban/fronts/site'
import { type V, type Coating, type Axes, Y, X, cross } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Merchant, merchant } from '../merchants/shops'
import { signature } from '../merchants/lettering'
import { iron, brass, nickel, steel } from './supportsKit'
import {
  black, boot, carmine, copper, enamel, flex, ice, oxide, pale, rose, scarlet, warm,
} from './skylineRig'

const vermilion=metal.optic(0xfe7545),amber=metal.optic(0xffae4d)
const snow=metal.optic(0xe6f2e5),sea=metal.optic(0x62c2c2)
const ember=metal.enamel(0xc54f29),blue=metal.satin(0x346878),ink=metal.carbon(0x141923)
const haze=metal.enamel(0x4e7984)
type Point=[number,number]

// Each colour is a die-cut piece of the print, back through the plate
// with its own blackened return. The raised enamel casts a shallow
// shadow at the edge. Give the whole lid a single normal and no seams.
function screen(g:Works,c:V,n:V,fine:boolean) {
  const t=g.g,r=cross(Y,n),basis:Axes=[n,r,Y]
  const at=(u:number,v:number,q=0):V=>[c[0]+r[0]*u+n[0]*q,c[1]+v,c[2]+r[2]*u+n[2]*q]
  const z=(i:number)=>.0041+i*.00218
  const plate=(m:Coating,i:number,...p:Point[])=>{
    const area=p.reduce((a,[x,y],j)=>a+x*p[(j+1)%p.length][1]-y*p[(j+1)%p.length][0],0)
    if(area<0)p.reverse()
    const top=p.map(([x,y])=>at(x,y,z(i)))
    const low=p.map(([x,y])=>at(x,y,-.004))
    t.face(top,m,n,top.map(()=>n))
    for(let j=0;j<p.length;j++){
      const k=(j+1)%p.length,a=p[j],b=p[k],u=b[1]-a[1]
      t.face([low[j],low[k],top[k],top[j]],ink,[u*r[0],a[0]-b[0],u*r[2]])
    }
  }
  const oval=(m:Coating,i:number,x:number,y:number,w:number,h:number,count=fine?24:14)=>{
    const path=Array.from({length:count},(_,j):Point=>{
      const a=j*Math.PI*2/count
      return [x+w*Math.cos(a),y+h*Math.sin(a)]
    })
    plate(m,i,...path)
  }
  const stroke=(m:Coating,i:number,l:number,r:number,y:number,d:number,t:number)=>
    plate(m,i,[l,y],[r,d],[r,d+t],[l,y+t])
  return {g,t,n,at,basis,z,plate,oval,stroke,fine}
}

// A local screen-print for the train feature at the cinema. The brand
// and cab must both read in the sheltered left half of the sheet when
// seen past the post. The vanishing point is out beyond the right edge.
export function programme(b:Site,x:number,y:number,z:number) {
  const {plate,oval,stroke,at,n}=screen(b.g,[x-.148,y,z],[-1,0,0],b.fine)
  const [name,stock]=b.plan.street[1]
  const owner=merchant(b.ice?'ice':b.dry?'badlands':'alpine',name,stock)
  const sky=b.ice?rose:b.dry?sea:vermilion
  const stripe=b.ice?sea:b.dry?vermilion:amber
  // Cut over the dawn disc with a distant ridge and two silhouettes
  // of the lift towers. The small left slit is the publisher's key.
  oval(sky,1,.237,.149,.532,.532,b.fine?32:16)
  plate(haze,2,[-1.267,-.063],[-.121,.226],[.772,-.095])
  plate(blue,3,[-.453,-.204],[.823,.371],[1.364,.177],[1.368,-.284])
  plate(ink,4,[.412,.032],[.623,.058],[.637,.342],[.449,.315])
  plate(ink,4,[.764,.051],[.914,.104],[.917,.496],[.796,.471])
  plate(ink,4,[1.088,.012],[1.145,.137],[1.169,.324],[1.09,.316])
  stroke(sky,5,-1.344,-1.311,.346,.348,.334)
  if(b.fine){
    stroke(pale,6,-1.225,-.488,.221,.257,.014)
    stroke(snow,6,.795,.94,.46,.487,.021)
    stroke(rose,6,1.141,1.337,.515,.55,.019)
    stroke(ink,5,.615,1.122,.29,.361,.028)
    stroke(amber,6,.471,.611,.272,.299,.018)
    stroke(steel,6,.824,.833,.503,.5,.215)
    stroke(snow,7,.812,.852,.696,.696,.023)
    stroke(ink,5,.532,.582,.317,.323,.136)
    stroke(ice,6,-1.203,-.85,.176,.194,.012)
  }
  // Elevated line in foreshortening. The light nose, windscreen and
  // roof edge remain large independent shapes, even one block away.
  plate(ink,7,[-1.296,-.586],[-.638,-.187],[1.319,.141],[.289,-.595])
  plate(steel,8,[-1.204,-.594],[-.838,-.468],[-.513,-.486],[-.891,-.589])
  plate(stripe,8,[-.483,-.584],[1.339,.076],[1.312,.043],[-.246,-.581])
  plate(ink,9,[-.694,-.492],[-.507,.085],[1.288,.222],[1.307,.093])
  plate(steel,10,[-.508,.062],[-.32,.142],[1.303,.242],[1.284,.213])
  plate(stripe,10,[-.533,-.349],[-.522,-.248],[1.301,.146],[1.289,.121])
  plate(haze,11,[-.452,-.065],[-.411,.04],[1.253,.201],[1.262,.172])
  plate(snow,11,[-1.226,-.325],[-1.006,.061],[-.57,.144],[-.423,.076],[-.658,-.379])
  plate(ink,12,[-1.131,-.151],[-.972,.035],[-.504,.084],[-.601,-.157])
  plate(blue,13,[-1.046,-.119],[-.931,.018],[-.764,.041],[-.867,-.126])
  plate(carmine,12,[-1.232,-.311],[-.621,-.327],[-.604,-.411],[-.819,-.531],[-1.154,-.447])
  plate(stripe,14,[-1.153,-.233],[-.598,-.224],[-.632,-.309],[-1.209,-.298])
  stroke(ink,15,-1.173,-.647,-.28,-.287,.049)
  for(const u of [-1.083,-.728])oval(snow,16,u,-.258,.047,.034,8)
  if(b.fine){
    for(const t of [0,.331,.615,.842,1.029,1.181,1.303,1.407]){
      const u=-.381+t,h=.079-.04*t
      stroke(warm,13,u,u+.112-.056*t,-.137+.207*t,-.114+.194*t,h)
    }
    plate(iron,14,[-.928,-.136],[-.803,.062],[-.776,.069],[-.899,-.133])
    stroke(pale,15,-.969,-.863,-.422,-.426,.019)
    stroke(ice,13,-.49,1.214,-.423,.079,.018)
  }
  signature(b.g,owner,at(-.724,.472,.032),1.073,.407,.044,0,'name',n,snow,sky)
}

// A large-scale section of the forge's paired ball race. The interrupted
// cage leaves the last few pockets open. Outer and inner shoulders catch
// separate highlights, ahead of the enamel cut line and dark bore.
export function bearing(g:Works,owner:Merchant,x:number,y:number,z:number,fine:boolean){
  const {t,plate,at,basis,n,stroke}=screen(g,[x+.2345,y,z+.064],X,fine)
  const key=owner.theme==='ice'?ice:owner.theme==='badlands'?amber:vermilion
  const axle=-1.016
  const core=at(axle,.012)
  stroke(oxide,1,-1.761,.351,-.591,.65,.056)
  plate(key,2,[-1.686,-.679],[-1.528,-.684],[.41,.589],[.332,.652])
  // The sectional key runs under the maker's mark. The dark red block
  // carries the polished lower edge and the three bearing cap notches.
  plate(carmine,0,[.041,-.568],[1.71,-.594],[1.727,-.292],[.286,-.369])
  stroke(key,1,.219,1.632,-.444,-.361,.04)
  stroke(copper,2,.247,1.071,-.533,-.484,.033)
  t.band(iron,core,-.008,.017,.686,.189,0,fine?30:16,basis)
  t.band(key,core,.011,.027,.663,.619,0,fine?32:18,basis)
  t.band(steel,core,.012,.083,.593,.511,fine?.014:0,fine?28:16,basis)
  t.band(brass,core,.008,.061,.329,.223,fine?.012:0,fine?24:16,basis)
  t.band(pale,core,.053,.068,.292,.263,0,fine?24:14,basis)
  const count=fine?14:12
  for(let i=0;i<count-2;i++) {
    const angle=(i+.456)*2*Math.PI/count
    const u=axle+.421*Math.cos(angle),v=.012+.421*Math.sin(angle)
    const centre=at(u,v)
    if(!fine)t.band(nickel,centre,.009,.061,.095,0,0,6,basis)
    else {
      t.turn(steel,centre,[[.004,.078],[.051,.089],[.089,.06],[.108,.029],[.108,0]],8,basis)
      t.pipe(i<4?key:pale,at(u-.018,v+.024,.081),at(u-.018,v+.024,.103),.026,6)
    }
  }
  signature(g,owner,at(.706,.064,.047),2.016,.727,.059,0,'name',n,warm,key)
  if(!fine)return
  stroke(iron,3,-1.459,-.917,-.559,-.244,.073)
  for(const u of [1.211,1.37,1.529]){
    plate(nickel,1,[u,-.548],[u+.071,-.544],[u+.129,-.435],[u+.044,-.438])
  }
  stroke(steel,2,.864,1.681,.494,.573,.031)
  stroke(key,3,1.318,1.663,.424,.461,.016)
}

// Cast enamel broth bowl in the round. The rim, steam and steam
// shadow are separate cuts; the cafe's own signature carries the copy.
export function service(b:Site,side:number,x:number,y:number,z:number) {
  const {oval,plate,stroke,at,n}=screen(b.g,[x,y,z-.1235],[0,0,-1],b.fine)
  const [name,stock]=b.plan.hall[side<0?0:1]
  const owner=merchant(b.ice?'ice':b.dry?'badlands':'alpine',name,stock)
  const hot=b.dry?vermilion:b.ice?amber:rose
  const a=-.717
  oval(hot,1,a,.009,.293,.29,b.fine?26:16)
  oval(ink,2,a,-.187,.326,.039,12)
  plate(black,3,[-1.041,.023],[-.392,.026],[-.473,-.103],[-.844,-.145])
  plate(nickel,4,[-1.013,-.017],[-.456,-.028],[-.592,-.187],[-.843,-.182])
  plate(enamel,5,[-1.011,-.024],[-.667,-.078],[-.764,-.182],[-.873,-.143])
  oval(snow,6,a,.002,.328,.066,b.fine?20:12)
  oval(ember,7,a,-.002,.271,.043,b.fine?18:10)
  stroke(brass,7,-.791,-.624,-.194,-.191,.036)
  // Two separate wisps, broader through the turn than at either end.
  // The dark returns hold their shape over the luminous background.
  for(const [u,h] of [[-.815,.033],[-.682,.002]]){
    plate(ink,8,[u-.009,.04],[u+.054,.095],[u+.046,.132],[u+.016,.155])
    plate(ink,9,[u+.015,.144],[u+.046,.137],[u+.004,.224],[u-.039,.191])
    plate(ink,10,[u-.039,.182],[u+.001,.214],[u+.044,.259+h],[u-.031,.221])
    if(b.fine)plate(pale,11,[u+.018,.101],[u+.034,.128],[u-.016,.194],[u-.019,.17])
  }
  if(b.fine){
    oval(pale,11,-.868,-.001,.045,.018,6)
    oval(amber,10,-.57,.006,.049,.014,6)
    stroke(oxide,6,-.153,.948,-.246,-.183,.031)
    stroke(hot,7,.453,1.011,-.205,-.173,.019)
  }
  signature(b.g,owner,at(.35,.046,.031),1.389,.381,.043,0,'name',n,snow,hot)
}

// Status indicator suspended on the clevis under the return. Switchgear
// and protective cage stay dark. The ceramic has a single luminous lens.
export function telltale(b:Site,side:number,y:number,z:number){
  const {t}=b,x=-side*1.855
  const clay=b.id===9
  const scale=clay?.708:1
  const down:Axes=[[0,-1,0],X,[0,0,1]]
  const bead:V=[x,y,z]
  t.turn(carmine,bead,[[-.034,.061],[.012,.094],[.054,.147],[.082,.147],[.082,.091]],
    9,down)
  t.pipe(boot,[x,y+.016,z],[x,y-.106,z],.078,9)
  t.pipe(clay?amber:scarlet,[x,y-.065,z],[x,y-.31*scale,z],.105,10)
  t.band(iron,bead,.287*scale,.334*scale,.121,0,.009,10,down)
  for(const k of [-1,1])
    t.pipe(nickel,[x+k*.109,y-.061,z],[x+k*.109,y-.314*scale,z],.016,5)
  flex(b,[-side*2.127,y+.221,z],[x,y-.021,z],.136,.018,boot)
}
