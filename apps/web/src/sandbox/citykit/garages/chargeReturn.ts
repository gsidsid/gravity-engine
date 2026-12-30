import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import { iron, nickel, seal, steel, type Yard } from './yard'

// The charger has a solid return from d=3.3015 to d=11.2425. Keep the
// charger-side face and door reveal. Leave 346 mm inside the masonry for
// the recovery plant, accessed from the public side above a raised curb.
const frost=metal.enamel(0xa6b9c2),gun=metal.satin(0x505c5c)
const oxide=metal.enamel(0x83402a),bronze=metal.satin(0x97816a)
const flake=metal.grit(0x796457),bottle=metal.enamel(0x25524d)
const garnet=metal.enamel(0x64373b),zinc=metal.satin(0x92948a)
function jig(b:Yard){
  const {v,t}=b
  const p=(r:number,y:number,d:number):V=>[-r,y,v-d]
  const pad=(m:Coating,r:number,R:number,d:number,D:number,y:number,Y:number)=>
    b.slab(m,-R,-r,v-D,v-d,y,Y)
  const spindle=(m:Coating,r:number,R:number,y:number,d:number,a:number,n=8)=>
    t.pipe(m,p(R,y,d),p(r,y,d),a,n)
  return {b,p,pad,spindle,colour:b.family===99?garnet:b.family===100?bottle:oxide}
}
type Wall=ReturnType<typeof jig>

// Folded fins have two real edges, a pitched top and an upstand. The
// gap behind the leading edge exposes the dark liner from below.
function grille(w:Wall,a:number,h:number,y:number,height:number,n:number,coat:Coating){
  const {b,p,pad}=w
  pad(seal,3.631,3.772,a,h,y,y+height)
  for(const d of [a+.022,h-.022])pad(gun,3.461,3.668,d-.028,d+.028,y+.004,y+height-.004)
  for(let i=0;i<n;i++){
    const q=y+height*(i+.235)/n,t=q+Math.min(.062,height*.515/n)
    b.t.face([p(3.644,t,a+.036),p(3.644,t,h-.036),p(3.48,q,h-.036),p(3.48,q,a+.036)],coat,[0,1,0])
    b.t.face([p(3.48,q,a+.036),p(3.48,q,h-.036),p(3.48,q-.021,h-.036),p(3.48,q-.021,a+.036)],nickel,[1,0,0])
    b.t.face([p(3.48,q-.021,a+.036),p(3.48,q-.021,h-.036),p(3.641,t-.022,h-.036),p(3.641,t-.022,a+.036)],gun,[0,-1,0])
  }
}

// Ice. Two removable insulated leaves below the intake. The side
// reveal exposes the return riser and its two bolted compression bands.
function recovery(w:Wall){
  const {b,p,pad,spindle}=w
  grille(w,3.593,6.322,2.37,.681,6,frost)
  for(const d of [4.126,5.187]){
    pad(gun,3.512,3.747,d-.521,d+.521,.278,2.343)
    pad(frost,3.469,3.539,d-.49,d+.49,.303,2.302)
    const e=d+(d<4.5?.362:-.362)
    pad(iron,3.448,3.495,e-.056,e+.056,1.256,1.897)
    pad(steel,3.423,3.462,e-.019,e+.019,1.381,1.787)
    for(const h of [.474,2.126])pad(nickel,3.455,3.486,2*d-e-.047,2*d-e+.047,h,h+.091)
  }
  pad(iron,3.498,3.762,5.732,6.336,.247,.529)
  b.t.pipe(frost,p(3.593,.492,6.035),p(3.593,2.443,6.035),.107,14)
  for(const h of [.602,1.973]){
    b.t.pipe(gun,p(3.593,h-.072,6.035),p(3.593,h+.072,6.035),.123,12)
    pad(steel,3.457,3.624,5.857,6.214,h-.038,h+.038)
    for(const d of [5.889,6.183])spindle(nickel,3.434,3.479,h,d,.023,6)
  }
}

// Alpine. A wet-side interceptor with a lift-out basket and three
// separately coupled downpipes, insulated from the electrical run.
function collector(w:Wall){
  const {b,p,pad,spindle}=w
  pad(gun,3.525,3.781,3.559,6.326,.291,1.329)
  pad(bottle,3.483,3.556,3.623,6.269,.402,1.304)
  pad(steel,3.434,3.656,3.586,6.307,1.294,1.391)
  pad(zinc,3.475,3.762,3.578,6.35,2.778,3.093)
  const ducts=[[3.956,.111],[4.509,.076],[5.955,.145]]
  for(const [d,r] of ducts){
    b.t.pipe(zinc,p(3.574,1.359,d),p(3.574,2.812,d),r,12)
    if(!b.fine)continue
    for(const h of [1.521,2.578]){
      b.t.pipe(gun,p(3.574,h-.083,d),p(3.574,h+.083,d),r+.019,10)
      pad(steel,3.55,3.752,d-.037,d+.037,h-.054,h+.054)
    }
  }
  grille(w,4.782,5.592,1.435,1.306,9,zinc)
  if(!b.fine)return
  for(const d of [3.834,6.048]){
    spindle(gun,3.41,3.506,.813,d,.126,12)
    spindle(bronze,3.393,3.445,.813,d,.086,8)
  }
  pad(seal,3.461,3.502,4.311,5.59,.624,.938)
  for(let i=0;i<12;i++){
    const x=4.329+i*.104
    pad(gun,3.434,3.474,x,x+.037,.647,.914)
  }
}

// Copper. Air flows sideways through staggered dust screens. The
// shallow hopper below each cassette slides out over a common ledge.
function hopper(w:Wall){
  const {b,p,pad}=w
  pad(flake,3.486,3.764,3.577,6.329,2.725,3.088)
  pad(gun,3.421,3.753,3.567,6.348,.324,.435)
  for(const d of [3.607,5.057]){
    const k=d<5?1.422:1.219
    pad(seal,3.635,3.755,d,d+k,1.156,2.703)
    pad(oxide,3.498,3.74,d+.022,d+k-.023,.42,1.135)
    pad(bronze,3.455,3.525,d+.089,d+k-.09,.491,.72)
    const n=8
    for(let i=0;i<n;i++){
      const a=d+.105+i*(k-.187)/n
      b.t.beam(i===0?oxide:bronze,p(3.652,1.926,a+.059),p(3.466,1.926,a-.047),1.586,.042)
    }
    pad(iron,3.45,3.527,d+.235,d+k-.235,.827,.974)
    pad(nickel,3.413,3.494,d+.281,d+k-.283,.925,.969)
    for(const y of [1.194,2.658])pad(steel,3.427,3.608,d-.019,d+k+.004,y-.039,y+.039)
  }
}

function breaker(w:Wall){
  const {p,pad,spindle,colour,b}=w
  pad(iron,3.544,3.755,6.412,7.735,.27,3.126)
  pad(colour,3.453,3.561,6.45,7.683,.307,2.141)
  pad(b.skin,3.493,3.572,6.475,7.712,2.191,3.066)
  pad(seal,3.435,3.476,6.637,7.466,1.226,1.854)
  if(!b.fine)return
  // Recessed isolator behind the pull and two protected latch barrels.
  spindle(steel,3.412,3.463,1.522,6.915,.169,16)
  spindle(iron,3.397,3.426,1.522,6.915,.124,12)
  b.t.beam(nickel,p(3.396,1.459,6.864),p(3.396,1.606,6.99),.05,.025)
  for(const y of [.553,1.721]){
    spindle(zinc,3.423,3.474,y,7.599,.039)
    spindle(seal,3.409,3.434,y,7.599,.018,6)
  }
  for(const y of [2.348,2.503,2.658,2.813])pad(gun,3.472,3.52,6.664,7.515,y,y+.054)
}

export function chargeReturn(b:Yard){
  const {v,box,mid,fine}=b
  if(!mid){box(b.skin,-3.681,1.825,v-7.272,.594,3.65,7.941);return}
  const w=jig(b),{pad,p,colour}=w
  // Continuous backing, cast sill and boxed return to the upper deck.
  pad(seal,3.712,3.978,3.3015,11.2425,0,3.65)
  pad(gun,3.393,3.794,3.317,11.203,.022,.213)
  pad(steel,3.413,3.765,3.327,11.221,3.155,3.62)
  for(const [d,width] of [[3.417,.223],[6.372,.06],[7.779,.069],[11.115,.162]]){
    pad(b.frame,3.386,3.751,d-width*.5,d+width*.5,.085,3.443)
    if(fine&&width>.14)pad(nickel,3.381,3.409,d-.025,d+.025,.28,3.114)
  }
  if(!fine){
    // A paired front and one recessed return slot still read from across
    // the street. Shield and body stay inside the same surveyed reveal.
    pad(iron,3.586,3.75,3.567,6.324,.292,3.089)
    const h=b.ice?2.33:b.dry?1.192:1.377
    pad(b.ice?frost:b.dry?oxide:bottle,3.478,3.633,3.607,6.288,.326,h)
    pad(colour,3.464,3.745,6.472,7.717,.267,3.099)
    if(b.dry)for(let i=0;i<5;i++)pad(bronze,3.495,3.615,3.711+i*.515,3.888+i*.515,h-.021,2.737)
    else pad(steel,3.465,3.638,3.686,6.163,h-.031,h+.143)
    pad(b.skin,3.489,3.741,7.844,10.97,.263,3.105)
    return
  }
  if(b.ice)recovery(w)
  else if(b.dry)hopper(w)
  else collector(w)
  breaker(w)
  // Expansion joint between the two hinged leaves. The lower bumper
  // protects the corner wheels of a trolley while the latch is open.
  for(let i=0;i<2;i++){
    const d=7.84+i*1.583
    pad(b.skin,3.509,3.734,d,d+1.547,.266,3.118)
    pad(b.frame,3.418,3.535,d+.03,d+1.512,.327,.584)
    const e=d+(i===0?1.432:.113)
    pad(iron,3.478,3.558,e-.057,e+.057,1.359,1.849)
    pad(nickel,3.447,3.491,e-.041,e+.042,1.413,1.739)
    for(const y of [.758,2.71])pad(gun,3.47,3.522,2*d+1.534-e-.034,2*d+1.534-e+.034,y,y+.184)
  }
  for(const d of [8.144,9.286,9.61,10.683])
    pad(steel,3.423,3.529,d-.041,d+.041,.914,1.069)
  b.t.pipe(nickel,p(3.43,.999,8.032),p(3.43,.999,10.859),.034,10)
  pad(colour,3.403,3.463,3.43,10.991,3.308,3.432)
}
