// The three underframes land the coping at precisely the same level.
// All angles and guards are clear of the central 74 mm haul line.
import { type V,type Axes,X,Y,Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair } from './coachwork.ts'
import { at,back,cast,charcoal,dark,die,gun,mix,nickel,oxide,
  rect,rivet,screw,shade,shell,steel,top } from './machining.ts'
import { bleed,fretting,rand } from './yardwear.ts'
import { tractionLine } from './haul.ts'

const hot=metal.enamel(0x394b4b), ballast=metal.grit(0x323332)
const copper=metal.satin(0x74604d),oxideScale=metal.grit(0x6a4736),matt=metal.elastic(0x242322)
const long:Axes=[X,Y,Z]

function buoyancy(a:Yard,z:number) {
  const {g,m,fine}=a,s=Math.sign(z),b=s<0?back:nose
  // Salvaged riveted canal tanks. End sections rise to a narrow spray
  // knuckle. The load is taken on three deep steel saddle plates.
  const stations:[number,number,number,number,number][]=[
    [-2.121,.044,.119,.017,.347],[-2.073,.079,.18,.023,.321],
    [-1.768,.185,.33,.058,.222],[-1.513,.211,.359,.084,.211],
    [1.417,.211,.359,.08,.211],[1.691,.173,.322,.065,.223],
    [2.033,.096,.229,.034,.309],[2.11,.049,.122,.021,.342],
  ]
  g.loft(hot,stations,[0,0,z])
  const p:V=[0,.239,z+s*.357]
  g.loft(ballast,stations.slice(1,-1).map(([x,,w,,y])=>[x*.983,.042,w+.012,.009,y-.041]),[0,0,z])
  g.box(charcoal,[0,.308,z+s*.34],[3.147,.064,.073],fine?.011:0)
  for(const x of [-1.181,-.286,1.06]){
    g.box(m.frame,[x,.408,z],[.218,.078,.78],fine?.011:0)
    g.beam(cast,[x,.104,z+s*.33],[x,.416,z+s*.371],.069,.079,fine?.006:0)
    g.box(steel,[x,.189,z+s*.364],[.108,.169,.027],fine?.006:0)
    if(fine)for(const k of pair)screw(a,[x,.192+.062*k,z+s*.3775],b,.017)
  }
  if(!fine)return
  for(let j=0;j<23;j++){
    const x=-1.376+.119*j
    rivet(a,[x,.113,z+s*.359],b,.008,j%4?copper:steel)
  }
  for(const x of [-1.353,-.876,.312,.901]){
    g.pipe(steel,[x,.334,z+s*.308],[x,.334,z+s*.403],.039,16)
    g.turn(gun,[x,.334,z+s*.392],[[.004,.042],[.019,.043],[.021,.038],[.018,.027],[.009,.026],[.009,0]],18,b)
  }
  const sheet:V=[.471,.199,z+s*.373]
  die(a,oxideScale,sheet,b,rect(.453,.123),.038,.009,2)
  for(const q of pair)for(const k of pair)rivet(a,at(sheet,b,q*.2,k*.04),b,.008)
  fretting(a,sheet,b,.349,.019,11,73)
  for(const x of [-.782,.683,.811,-.524])bleed(a,at(p,b,x,-.038,.014),b,.032,.018,Math.round(918*x))
  // Heavy end irons continue above the hull into lifting lugs.
  for(const k of pair){
    const x=1.916*k
    g.beam(copper,[x,.24,z-.249],[x,.24,z+.249],.081,.062,.006)
    g.pipe(steel,[x,.177,z],[x,.444,z],.048,14)
    g.band(steel,[x,.389,z+s*.213],-.022,.022,.081,.047,.004,18,b)
  }
}

function iceRails(a:Yard,z:number) {
  const {g,m,fine}=a
  // Runners have a real open differential channel. Each steel blade can
  // be changed independently from the insulating fairing above.
  const rail:[number,number,number,number,number][]=[
    [-2.111,.021,.122,.015,.206],[-2.013,.036,.185,.021,.106],
    [-1.737,.029,.221,.01,.029],[1.614,.029,.213,.012,.029],
    [1.963,.034,.174,.019,.092],[2.079,.019,.119,.012,.188],
  ]
  g.loft(steel,rail,[0,0,z])
  g.loft(m.frame,rail.slice(1,-1).map(([x,,w,,y])=>[x*.983,.052,w*.78,.017,y+.067]),[0,0,z])
  g.loft(m.inlay,[[-2.036,.037,.148,.016,.312],[-1.759,.08,.281,.034,.293],
    [-1.47,.093,.322,.03,.278],[1.681,.093,.322,.04,.278],[2.028,.041,.163,.022,.332]], [0,0,z])
  for(const x of [-1.421,-.521,.431,1.327]) {
    g.box(m.frame,[x,.376,z],[.244,.114,.702],fine?.009:0)
    for(const s of pair){
      g.beam(m.panel,[x-.084,.106,z+.133*s],[x+.114,.346,z+.256*s],.09,.072,fine?.009:.004)
      if(!fine)continue
      const b=s>0?nose:back
      const p:V=[x,.381,z+.36*s]
      die(a,charcoal,p,b,rect(.176,.083),.026,.009,2)
      for(const k of pair)screw(a,at(p,b,.062*k,0),b,.024)
      g.pipe(nickel,[x-.106,.336,z+.245*s],[x+.08,.083,z+.126*s],.023,12)
    }
  }
  if(fine)for(const s of pair) {
    const p:V=[0,.269,z+s*.326]
    const face=s>0?nose:back
    for(let j=0;j<11;j++){
      const c=at(p,face,-1.312+.261*j,0)
      die(a,j===7?cast:steel,c,face,rect(.231,.094),.029,.006,2)
      for(const k of pair)rivet(a,at(c,face,k*.092,.019),face,.009)
      if(j%4===3)g.box(m.accent,at(c,face,0,-.018,.001),[.004,.164,.024],0,face)
    }
    g.beam(gun,[-1.688,.081,z+s*.168],[1.631,.081,z+s*.168],.037,.012,.003)
  }
}

function bags(a:Yard,z:number) {
  const {g,m,fine}=a
  // Replaceable sand-proof buoyancy cells hang between two runner bars.
  // The sponson still floats across flooded sections of a dry freight cut.
  for(let i=0;i<4;i++){
    const x=-1.5+i
    const p:V=[x,.187,z]
    const skin=i===1?metal.elastic(0x493d34):matt
    shell(a,skin,p,long,[[-.489,.104,.169,0,0,.84],[-.462,.167,.241,0,0,.67],
      [-.397,.18,.288,0,0,.58],[-.214,.186,.301,0,0,.66],
      [.244,.187,.3,0,0,.67],[.38,.179,.293,0,0,.68],
      [.443,.153,.268,0,0,.7],[.491,.08,.163,0,0,.64]],fine?24:8)
    g.box(m.frame,[x,.394,z],[.87,.081,.345],fine?.021:.006)
    for(const d of pair) {
      const u=x+d*.261
      g.box(copper,[u,.399,z],[.091,.078,.664],fine?.008:0)
      for(const s of pair) {
        g.beam(m.trim,[u,.064,z+s*.234],[u,.397,z+s*.304],.052,.051,fine?.006:0)
        if(!fine)continue
        const face=s>0?nose:back
        const c:V=[u,.35,z+s*.325]
        die(a,gun,c,face,rect(.098,.143),.032,.009,2)
        for(const k of pair)screw(a,at(c,face,0,k*.044),face,.021)
        g.box(m.accent,at(c,face,0,0,.001),[.004,.069,.022],0,face)
      }
    }
    const s=Math.sign(z),face=s>0?nose:back
    const o:V=[x,.253,z+.291*s]
    g.pipe(steel,[x,.253,z+.242*s],at(o,face,0,0,.038),.054,fine?18:6)
    if(fine){
      g.band(charcoal,o,.021,.05,.066,.038,.004,20,face)
      g.band(iron,o,.037,.062,.037,0,.004,8,face)
      screw(a,at(o,face,0,0,.062),face,.026)
      for(const d of pair){
        g.pipe(dark,[x-.499,.188,z+.212*d],[x+.499,.188,z+.212*d],.026,10)
        g.band(oxideScale,[x,.187,z],.399*d-.026,.399*d+.026,.185,.145,.004,18)
      }
    }
  }
}
const iron=metal.turned(0x696058)

function bridge(a:Yard) {
  const {g,m,fine}=a
  g.loft(gun,[[-2.135,.04,1.425,.015,.443],[-1.955,.049,1.602,.021,.445],
    [1.959,.049,1.602,.021,.445],[2.135,.04,1.438,.015,.443]])
  g.box(dark,[0,.505,0],[4.016,.049,3.156],fine?.009:0)
  const noise=rand(194)
  const count=fine?(a.dust?15:a.ice?5:9):4
  const span=3.105/count
  for(let j=0;j<count;j++){
    const z=-1.5525+span*(j+.5)
    const tone=mix(a.ice?m.frame:ballast,a.dust?oxideScale:shade,.17+.13*noise())
    g.box(tone,[0,.5395,z],[3.964,.046,span-.009],fine?.004:0)
    if(!fine)continue
    for(const s of pair){
      const x=1.557*s
      for(const d of pair) {
        rivet(a,[x+d*.256,.5625,z],top,.009,cast)
        if(a.dust)g.box(steel,[x+d*.082,.561,z],[.037,.009,.112],.002)
      }
      fretting(a,[s*.463,.5625,z+span*.25],top,.327,.014,8,j*13+s)
    }
  }
  // The lip is the only landing datum. Keep the walking path level even
  // at the split in the heel bars. Hinge knuckles remain on the outside.
  g.box(gun,[0,.481,1.668],[1.433,.128,.26],fine?.021:0)
  g.loft(steel,[[1.5485,.6235,.03,.009],[1.8195,.6235,.03,.009]],[0,.5325,0],nose)
  for(const s of pair){
    const x=s*1.416
    g.pipe(charcoal,[s*.976,.469,1.587],[s*1.807,.469,1.587],.119,fine?20:8)
    g.pipe(steel,[s*.557,.502,1.618],[s*.78,.502,1.618],.058,fine?14:6)
    g.box(m.accent,[s*.571,.5625,1.673],[.043,.004,.23])
    if(!fine)continue
    for(const k of pair) {
      g.band(cast,[x,.469,1.587],.277*k-.043,.277*k+.043,.128,.109,.005,18)
      g.pipe(steel,[x+.277*k,.483,1.519],[x+.277*k,.648,1.473],.031,12)
    }
    g.band(steel,[s*.715,.502,1.618],-.042,.041,.071,.049,.005,18)
    g.box(oxide,[s*.573,.563,1.779],[.044,.006,.043])
  }
  if(fine) {
    for(let j=-7;j<=7;j++) {
      const x=.07*j
      g.box(j%3===0?cast:shade,[x,.563,1.692],[.018,.004,.177],.001)
    }
    g.box(nickel,[0,.528,1.8179],[.388,.026,.003])
  }
}
export function floatation(a:Yard) {
  for(const s of pair){
    const z=s*1.048
    if(a.dust)bags(a,z)
    else if(a.ice)iceRails(a,z)
    else buoyancy(a,z)
  }
  tractionLine(a)
  bridge(a)
}
