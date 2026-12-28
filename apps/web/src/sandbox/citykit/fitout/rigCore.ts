import { articles } from './maker'
import type { V } from '../../vessel/geometry'
import { type Bench, sides, blackOxide, titanium, nickel, fired, tube, bronze, seal, soot, cable } from './rigBench'

// A hot-section exchange unit on a rolling maintenance bed. The joints
// under the two hoops line up with the machined jaws of the A-frames.
export function exchange({at,t,block,near,stud,pad,union,count}:Bench){
  const tint=articles[0].shell
  const y=1.974,z=.668,o=at(0,y,z)
  for(const [a,r] of [[-.416,.307],[.326,.286]]){
    pad(a,z,.387,.646)
    for(const s of sides){
      t.beam(blackOxide,at(a,1.211,z+.239*s),at(a,1.727,z+.107*s),.105,.098,near?.015:0)
      if(near){
        t.beam(titanium,at(a-.116,1.211,z+.227*s),at(a+.021,1.613,z+.142*s),.048,.047,.006)
        t.pipe(nickel,at(a,1.627,z+s*.103),at(a,1.627,z+s*.207),.037,8)
      }
    }
    block(tint,a,1.664,z,.204,.179,.408,.027)
    t.band(titanium,o,a-.064,a+.064,r,r-.057,near?.007:0,count)
    if(near){
      block(soot,a,1.596,z,.23,.046,.384,.008)
      block(nickel,a,1.721,z+.203,.151,.062,.036,.004)
      stud(a,1.722,z+.222,.019,blackOxide)
    }
  }
  // Open intake with a turned rub strip, a deep impeller and a split
  // jacket. The rear cap of the inlet is behind the guide vanes.
  t.turn(tint,o,[[-1.071,.317],[-1.084,.358],[-1.052,.383],[-.923,.389],
    [-.762,.354],[-.603,.305],[-.603,.275],[-.859,.324],[-1.071,.317]],count)
  t.turn(nickel,o,[[-1.094,.314],[-1.091,.344],[-1.07,.365],[-1.03,.373],[-1.027,.31],
    [-1.044,.301],[-1.081,.302],[-1.094,.314]],count)
  t.turn(soot,o,[[-.926,0],[-.926,.345],[-.887,.344],[-.887,0]],count)
  t.turn(titanium,o,[[-1.112,0],[-1.084,.052],[-1.031,.087],[-.889,.103]],near?22:10)
  // Annular compressor housing and two overlapping bearing races.
  t.turn(blackOxide,o,[[-.695,.302],[-.52,.288],[-.404,.269],[-.191,.249],[.097,.236],
    [.206,.256],[.447,.248],[.529,.185],[.563,.147]],count)
  t.band(fired,o,-.642,-.572,.324,.286,near?.006:0,count)
  // The throat is open to the dark interior, with an inner liner, a
  // replaceable outer jacket, and a burnished return at its outlet.
  t.turn(soot,o,[[.437,.222],[.592,.153],[.762,.202],[1.083,.363],
    [1.087,.322],[.947,.234],[.798,.16],[.641,.121],[.59,0]],count)
  t.turn(titanium,o,[[.551,.161],[.687,.195],[.843,.273],[.975,.336],[1.061,.36],[1.063,.343]],count)
  t.turn(nickel,o,[[1.022,.338],[1.037,.365],[1.077,.371],[1.098,.36],[1.098,.319],[1.076,.319]],count)
  t.band(bronze,o,.443,.503,.252,.191,near?.007:0,count)

  const radial=(x:number,r:number,a:number):V=>at(x,y+r*Math.cos(a),z+r*Math.sin(a))
  const blades=near?17:9
  for(let i=0;i<blades;i++){
    const a=i*2*Math.PI/blades
    t.beam(i%4?nickel:titanium,radial(-.963,.076,a),radial(-1.005,.336,a+.273),.034,.021)
  }
  const raised:V[]=[[-.754,2.241,.755],[-.754,2.382,.755],[-.682,2.454,.755],
    [.426,2.454,.755],[.513,2.367,.755],[.513,2.098,.755]]
  union(tube,raised,.022)
  block(blackOxide,-.061,1.973,.918,.467,.182,.13,.019)
  block(tint,-.067,1.985,.979,.421,.139,.035,.01)
  if(!near)return

  // Combustion liner segments. Adjacent sectors deliberately leave the
  // substrate visible; the radii track the conical bell and the inlet.
  for(let j=0;j<16;j++){
    const a=Math.PI*j/8
    t.beam(j%2?titanium:blackOxide,radial(.691,.182,a),radial(1.044,.365,a),.021,.019)
    if(j%2===0)t.beam(nickel,radial(-.938,.388,a),radial(-.646,.323,a),.018,.013)
  }
  t.band(blackOxide,o,-.987,-.952,.397,.354,.005,count)
  t.band(nickel,o,-.791,-.75,.37,.327,.005,count)
  t.band(blackOxide,o,.598,.649,.189,.135,.004,24)
  for(const [a,r] of [[-.406,.323],[-.237,.277],[.153,.267],[.326,.308]]) {
    t.band(a<0?titanium:blackOxide,o,a-.017,a+.017,r,r-.049,.003,24)
    for(let j=0;j<7;j++){
      const b=.211+.432*j
      t.pipe(nickel,radial(a,r-.011,b),radial(a,r+.017,b),.012,6)
    }
  }
  // Rigid feed bridge, bellows on the high return, flexible loom below.
  union(nickel,[[-.65,2.171,.848],[-.65,2.308,.848],[-.601,2.357,.848],
    [.211,2.357,.848],[.287,2.281,.848],[.287,2.095,.848]],.016)
  for(const a of [-.447,.279]){
    block(blackOxide,a,2.311,.758,.058,.343,.059,.009)
    block(titanium,a,2.369,.813,.052,.061,.143,.008)
    stud(a,2.369,.885,.013)
  }
  for(let i=0;i<7;i++){
    const a=.047+.022*i
    t.pipe(i===6?bronze:blackOxide,at(a,2.454,.755),at(a+.012,2.454,.755),.031,10)
  }
  union(cable,[[-.901,2.052,.989],[-.726,2.052,.989],[-.619,1.945,.989],
    [-.619,1.797,.989],[-.484,1.662,.989],[.312,1.662,.989],[.472,1.822,.989],[.472,2.064,.989]],.017)
  block(titanium,.47,2.015,.933,.074,.164,.168,.011)
  block(bronze,-.592,1.869,.983,.094,.084,.076,.008)
  block(blackOxide,-.592,1.876,.932,.072,.138,.139,.011)
  for(const side of sides){
    block(nickel,-.071+side*.159,1.981,.999,.024,.084,.021,.004)
    stud(-.071+side*.159,1.977,1.011,.01,blackOxide)
  }
  block(seal,-.073,1.982,.998,.219,.071,.014,.004)
  // A stamped data strip with four cutter widths.
  for(let j=0;j<9;j++)block(j%4?nickel:soot,-.149+.019*j,1.98,1.006,.004+j%3*.002,.039,.005)
  for(const s of sides) {
    block(blackOxide,-.059+s*.35,1.67,.94,.055,.059,.139,.01)
    stud(-.059+s*.35,1.666,1.008,.01)
  }
}
