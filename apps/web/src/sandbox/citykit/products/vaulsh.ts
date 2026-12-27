import { type Axes, type V, X, Y, Z, tau } from '../../vessel/geometry'
import { type Exhibition, exposure, route, tone } from './exhibition'
import { type Rig, rig } from './rig'

const garnet=0xb3252c, scarlet=0xef4838, ember=0xff9961, glare=0xffd8b9
const graphite=0x505567, slate=0x7e818b, silver=0xc4b9b0
const dark=exposure(graphite,.27), black=exposure(0x262c39,.274)
const metal=exposure(slate,.218), etched=exposure(silver,.153), wine=exposure(garnet,.271)
const red=exposure(scarlet,.251), lens=exposure(ember,.36)
const view:Axes=[Z,X,Y], center:V=[0,0,0]
const circle=(d:number,z:number,a:number):V=>[d*Math.cos(a),d*Math.sin(a),z]

function arc(r:Rig,track:number,rgb:number,w:number,d:number,z:number,a=0,b=tau){
  const n=Math.ceil((b-a)*7.136)
  r.line(track,rgb,w,Array.from({length:n+1},(_,i)=>circle(d,z,a+(b-a)*i/n)))
}

// A single wedge of black optical glass, framed by a broken garnet bevel.
// The thumb wheel and the offset display return are on the operator side.
function housing(r:Rig){
  const {skin,line,theme}=r
  const group=route.optic
  skin(group,t=>{
    t.loft(black,[[-415,104,62,33,-36,4],[-352,146,89,41,-23,23],
      [-259,203,135,63,-11,16],[96,214,163,78,0,8],
      [178,179,159,64,1,-1],[241,137,132,54]],center,view)
    t.loft(dark,[[-342,139,43,19,-19,81],[-225,189,65,32,-8,125],
      [62,191,73,52,5,135],[151,143,59,36,16,113],[193,112,36,24,19,92]],center,view)
    t.loft(wine,[[-371,103,33,16,-29,-45],[-265,185,61,36,-11,-91],
      [94,209,59,37,0,-101],[161,166,42,31,0,-113]],center,view)
    t.loft(metal,[[-427,82,49,24,-37,6],[-395,108,61,34,-37,12]],center,view)
    t.loft(dark,[[-445,62,31,13,-37,11],[-424,73,38,17,-37,11]],center,view)
    t.loft(red,[[-247,29,52,19,178,21],[-171,39,81,31,194,24],
      [37,37,82,35,202,27],[112,29,53,24,193,18]],center,view)
    t.loft(black,[[-183,33,39,17,211,42],[-127,38,46,26,218,52],
      [54,29,38,19,214,47]],center,view)
    t.band(dark,[-194,38,-223],-39,11,67,0,8,18)
    t.band(metal,[-194,38,-223],-47,-35,59,18,0,18)
    t.band(red,[-194,38,-223],-52,-41,39,0,0,18)
    const count=theme==='ice'?3:theme==='badlands'?8:5
    for(let i=0;i<count;i++){
      const z=-127+i*183/count
      t.loft(i%3?metal:wine,[[-211,57,11,7],[-189,84,16,9]], [0,6,z])
    }
    t.loft(black,[[-201,114,31,14],[-182,123,44,17],[21,123,44,17],[67,105,23,13]],
      [5,182,0],view)
    t.box(wine,[6,228,-83],[132,11,112],4)
    t.box(dark,[5,233,-88],[98,19,74],4.7)
  })
  // Long, controlled highlighted edges do the work of the product profile.
  for(const hand of [-1,1]){
    const v=(x:number,y:number,z:number):V=>[x*hand,y,z]
    line(group,slate,4.4,[v(109,61,-383),v(189,103,-229),v(202,141,46),v(141,151,161)])
    line(group,scarlet,7.7,[v(82,-55,-385),v(179,-119,-267),v(193,-141,87),v(131,-147,163)])
    line(group,garnet,5.11,[v(149,-139,-204),v(171,-156,51),v(153,-153,124)])
    line(group,silver,2.73,[v(64,125,-316),v(119,188,-206),v(122,203,36)])
  }
  line(group,scarlet,10.91,[[188,4,-228],[225,-16,-158],[234,-18,38],[203,-9,114]])
  line(group,ember,3.47,[[216,41,-149],[238,41,-112],[238,41,33]])
  line(group,slate,3.9,[[-128,158,-212],[-103,224,-181],[-100,224,33],[-79,195,66]])
  for(let i=0;i<7;i++)line(group,i===2?scarlet:slate,3.07,[[-51,238,-145+i*17],[52,238,-145+i*17]])
  line(group,ember,5.591,[[-89,-3,-445],[7,-3,-445]])
}

// The return around the collimator is hollow. A warm outer ring and a
// faceted iris bracket a luminous, slightly concave internal lens.
function objective(r:Rig){
  const {skin,line,film}=r
  const group=route.optic
  skin(group,t=>{
    t.turn(dark,center,[[141,132],[141,158],[196,184],[225,184],[251,158],[257,134],
      [231,124],[189,116],[141,132]],32,view)
    t.band(wine,center,183,207,191,168,4,32,view)
    t.band(metal,center,239,261,163,141,4,32,view)
    t.band(red,center,257,269,152,137,0,32,view)
    t.band(black,center,213,257,133,99,0,32,view)
    t.band(lens,center,222,243,109,96,0,32,view)
    for(let j=0;j<8;j++){
      const a=j*tau/8
      t.beam(j%2?metal:wine,circle(173,164,a),circle(182,222,a),26,21)
      t.beam(etched,circle(183,223,a),circle(158,248,a),13,19)
    }
  })
  for(let j=0;j<8;j++){
    const a=j*tau/8
    arc(r,group,j%2?ember:scarlet,7.676,191,192,a+.082,a+.693)
    line(group,slate,4.319,[circle(189,167,a),circle(183,221,a),circle(158,258,a)])
  }
  arc(r,group,scarlet,10.97,151,269)
  arc(r,group,silver,4.63,141,265)
  arc(r,route.lens,glare,11.61,111,251)
  arc(r,route.lens,ember,6.321,84,246)
  arc(r,route.lens,scarlet,12.06,57,243)
  film(route.lens,28,7,(u,v)=>({
    p:circle(2.1+102*v,245-13*v*v,u*tau),
    rgb:tone(glare,scarlet,v),
    weight:.531-.381*v,
  }))
  arc(r,route.lens,glare,14.04,23,249)
  arc(r,route.lens,glare,18.271,8,247)
}

// Three spectral orders hang clear of the receiving lens. Each ribbon
// has an independent peak and falloff. No diagram or aiming marks.
function spectrum(r:Rig){
  const {film,line,theme}=r
  const count=theme==='ice'?5:theme==='badlands'?3:4
  for(let i=0;i<count;i++){
    const u=(i+.5)/count-.5
    const group=route.spectrum+(i+.5)/count
    const z0=306+Math.cos(2.21*i)*24,z1=667-141*Math.abs(u)
    const point=(v:number,t:number):V=>[u*(112+t*213)+v*(12+t*17),25+v*13+u*(21+64*t),z0+(z1-z0)*t]
    const hue=tone(scarlet,glare,.14+.34*Math.cos(u*pi))
    film(group,2,9,(v,t)=>({p:point(v*2-1,t),rgb:hue,weight:.294*(1-.84*t)}))
    for(const side of [-1,1])line(group,hue,side===1?8.174:3.519,
      [point(side,0),point(side,.15),point(side,.68),point(side,.96)])
    line(group,i%2?ember:glare,7.172,[point(-1,0),point(1,0)])
    line(group,i%2?scarlet:ember,7.832,[point(-1,.76),point(1,.76)])
    line(group,glare,5.317,[point(-.4,.286),point(-.4,.435)])
  }
}

const pi=Math.PI
export function* vaulsh(e:Exhibition){
  e.feed(scarlet,garnet,105,248)
  const az=.72,el=.94
  const u=Math.sin(az),v=Math.cos(az),s=Math.sin(el),c=Math.cos(el)
  const r=rig(e,[-17,524,-24],[[v,0,-u],[-s*u,c,-s*v],[c*u,s,c*v]],1.229)
  housing(r)
  yield
  objective(r)
  yield
  spectrum(r)
}
