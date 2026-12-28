import type { Drawing } from '../../urban/estates/front'
import { metal } from '../../port/metalwork'
import { X,Y,Z,type V } from '../../vessel/geometry'

const light = metal.ceramic(0xb9b8a8), nick = metal.turned(0x909793)
const oxide = metal.enamel(0x97492a), black = metal.carbon(0x262925)
const wire = metal.satin(0xaa7641), collar = metal.satin(0x505959)

// A sectioned flight motor: cold end, rotor hub and guide vanes, a
// compressor spool on two bearing stools, then a hollow expansion bell.
// All heights are on the actual shop floor, not relative to the sill.
export function flightMotor(b:Drawing,x:number,near:boolean){
  const {member,g,face}=b
  const t=g.g,o:V=[x,1.791,face+.677],n=near?16:8
  for(const s of [-1,1]){
    member(collar,x+s*.429,1.313,.666,.159,.574,.415)
    if(near){
      member(nick,x+s*.43,1.111,.667,.316,.099,.547)
      member(b.trim,x+s*.428,1.48,.691,.265,.146,.553)
    }
  }
  t.turn(light,o,[[-1.086,.314],[-1.051,.369],[-.741,.357],[-.596,.291]],n)
  t.turn(collar,o,[[-.674,.297],[-.312,.253],[.054,.237],[.477,.267],[.579,.148]],n)
  t.turn(nick,o,[[.483,.221],[.661,.173],[.787,.209],[1.088,.365],[1.088,.327],[.721,.149]],n)
  // Flared retention edge seats the rotor and its stators on the
  // inner cowl. The plain web stops 13 mm short of that taper.
  t.turn(black,o,[[-.793,0],[-.793,.344],[-.804,.366]],n)
  t.turn(oxide,o,[[-.674,.293],[-.643,.321],[-.555,.31],[-.534,.279]],n)
  if(!near)return
  t.turn(nick,o,[[-1.123,0],[-1.066,.081],[-.928,.114],[-.785,.112]],12)
  t.turn(collar,o,[[-.789,.338],[-1.081,.297],[-1.087,.316]],n)
  t.turn(black,o,[[.588,.151],[.772,.191],[.758,0]],n)
  for(let k=0;k<9;k++){
    const a=2*Math.PI*k/9
    t.beam(nick,[x-.923,o[1]+.096*Math.cos(a),o[2]+.096*Math.sin(a)],
      [x-.97,o[1]+.331*Math.cos(a+.25),o[2]+.331*Math.sin(a+.25)],.042,.021)
  }
  for(let i=0;i<5;i++){
    const u=-.421+.212*i,r=.258+.041*Math.abs(u)
    t.turn(i===3?oxide:nick,o,[[u-.024,r-.043],[u-.023,r],[u+.019,r],[u+.021,r-.037]],12)
  }
  t.pipe(wire,[x-.597,2.076,o[2]],[x+.48,2.076,o[2]],.036,8)
  t.pipe(wire,[x+.48,2.076,o[2]],[x+.48,1.979,o[2]],.041,8)
  member(black,x-.087,1.807,.929,.491,.178,.182)
  member(wire,x-.103,1.81,1.021,.273,.072,.023)
}

// The cryogenic trainer has a pair of insulated vertical vessels. A
// two-pass fin bank is carried between them on a dark enamel frame.
export function coldLoop(b:Drawing,x:number,near:boolean){
  const {member,g,face}=b
  const t=g.g,z=face+.65,n=near?12:7
  member(b.trim,x,1.587,.624,1.347,.962,.421)
  member(black,x,1.609,.827,.983,.714,.094)
  for(const s of [-1,1]){
    const a=x+s*.734
    const o:V=[a,1.778,z]
    t.turn(light,o,[[-.707,.152],[-.552,.243],[.32,.239],[.441,.176],[.487,.057]],n,[Y,Z,X])
    t.turn(oxide,o,[[.282,.237],[.284,.248],[.33,.246],[.332,.231]],n,[Y,Z,X])
    t.pipe(collar,[a,2.187,z],[a,2.397,z],.068,near?8:5)
    if(!near)continue
    t.turn(nick,o,[[-.415,.221],[-.412,.265],[-.351,.265],[-.349,.231]],n,[Y,Z,X])
    member(collar,a,1.143,.652,.427,.144,.55)
    member(b.trim,a,1.823,.893,.176,.382,.035)
    member(light,a,1.936,.915,.077,.053,.022)
  }
  t.pipe(wire,[x-.765,2.36,z],[x+.767,2.36,z],.059,near?10:5)
  for(let k=-3;k<=3;k+=near?1:2)
    member(nick,x+k*.123,1.607,.896,.047,.659,.111)
  if(!near)return
  member(collar,x,1.602,.938,1.067,.102,.136)
  t.pipe(black,[x+.192,1.602,z+.252],[x+.192,1.602,z+.389],.161,12)
  t.pipe(light,[x+.192,1.602,z+.366],[x+.192,1.602,z+.406],.127,12)
  t.beam(oxide,[x+.192,1.602,z+.399],[x+.147,1.687,z+.418],.019,.014)
}

// On the dust works, a radial intake is displayed face-on. Tangential
// vanes meet the annulus and the bearing, behind its rolled dirt lip.
export function intake(b:Drawing,x:number,near:boolean){
  const {member,g,face}=b
  const t=g.g,o:V=[x,1.824,face+.643],n=near?20:10
  member(oxide,x,1.23,.632,1.238,.307,.519)
  t.turn(black,o,[[-.298,.589],[-.243,.647],[-.203,.648],[-.203,0]],n,[Z,X,Y])
  t.turn(oxide,o,[[-.258,.633],[-.202,.673],[.183,.673],[.225,.638],[.225,.563],[.158,.552],[-.225,.581]],n,[Z,X,Y])
  const count=near?11:7
  for(let k=0;k<count;k++){
    const a=2*Math.PI*k/count
    t.beam(k===0?light:nick,[x+.126*Math.cos(a),o[1]+.126*Math.sin(a),o[2]+.078],
      [x+.603*Math.cos(a+.39),o[1]+.603*Math.sin(a+.39),o[2]-.034],.118,.068)
  }
  t.turn(collar,o,[[-.237,.121],[.164,.208],[.289,.137],[.336,0]],near?14:7,[Z,X,Y])
  if(!near)return
  t.turn(nick,o,[[.197,.65],[.232,.644],[.232,.611]],n,[Z,X,Y])
  for(const s of [-1,1]){
    t.beam(wire,[x+s*.917,1.112,o[2]],[x+s*.585,1.676,o[2]],.083,.121)
    member(collar,x+s*.917,1.128,.643,.247,.098,.426)
  }
}
