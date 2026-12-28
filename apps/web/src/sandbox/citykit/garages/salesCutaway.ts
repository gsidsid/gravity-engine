import { type V, type Axes, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Gallery } from './salesKit'
import { seal, iron, nickel, sides, steel } from './yard'

const front:Axes=[Z,X,Y]
const spindle:Axes=[Y,Z,X]
const cast=metal.satin(0x595951),bronze=metal.turned(0x947344)
const rubber=metal.elastic(0x252526)

// A quarter section of the casing is removed so the bead, vented barrel
// and caliper can be seen from the pavement. The spindle goes all the
// way back into the mounting rail. The wall takes the load at the hub.
function wheel(a:Gallery,x:number,y:number,z:number){
  const {fine,t,box}=a,n=fine?32:16,c:V=[x,y,z]
  const at=(angle:number,r:number,d:number):V=>[x+r*Math.cos(angle),y+r*Math.sin(angle),z+d]
  t.pipe(iron,[x,y,z-.431],[x,y,z+.21],.164,n)
  t.turn(cast,c,[[-.205,.107],[-.205,.383],[-.192,.447],[.166,.447],[.196,.47],
    [.227,.47],[.227,.413],[.001,.393],[-.018,.122]],n,front)
  t.turn(rubber,c,[[-.177,.431],[-.177,.58],[-.122,.667],[-.052,.692],
    [.083,.692],[.157,.652],[.19,.579],[.19,.431]],n,front,2.448,7.022)
  t.turn(nickel,c,[[.213,.441],[.235,.449],[.245,.443],[.245,.406],[.218,.403]],n,front)
  t.turn(steel,c,[[.017,.108],[.017,.363],[.057,.363],[.068,.346],[.068,.117]],n,front)
  box(a.trim,x+.289,y+.117,z+.047,.152,.335,.143,.045)
  t.pipe(nickel,[x,y,z+.141],[x,y,z+.264],.143,n)
  t.pipe(iron,[x,y,z+.251],[x,y,z+.282],.081,n)
  for(let j=0;j<6;j++){
    const r=Math.PI*j/3+.19
    t.beam(cast,at(r,.083,.233),at(r+.116,.421,.197),.081,.065)
    if(!fine)continue
    t.beam(steel,at(r,.127,.213),at(r-.137,.418,.187),.04,.051)
    t.pipe(iron,at(r,.109,.241),at(r,.109,.28),.023,6)
    for(let i=0;i<3;i++){
      const h=r+.229+i*.262
      t.pipe(iron,at(h,.311,.053),at(h,.311,.072),.017,8)
    }
  }
  if(fine)for(let j=0;j<23;j++){
    const h=2.493+j*.201
    t.beam(seal,at(h,.667,-.13),at(h+.106,.681,.113),.057,.037)
  }
}

function damper(a:Gallery,x:number,z:number){
  const {t,box,fine}=a
  const q:V=[x,0,z],n=fine?14:9
  for(const y of [1.327,2.91]){
    box(iron,x,y,z-.178,.313,.224,.484,.017)
    t.pipe(steel,[x,y,z-.085],[x,y,z+.163],.117,n)
    t.pipe(seal,[x,y,z+.151],[x,y,z+.191],.071,n)
    t.pipe(nickel,[x,y,z+.169],[x,y,z+.208],.047,8)
  }
  t.turn(a.trim,q,[[1.363,.073],[1.422,.107],[2.298,.107],[2.309,.08]],n,spindle)
  t.pipe(nickel,[x,2.21,z],[x,2.883,z],.047,n)
  for(const y of [1.758,2.671]){
    t.pipe(cast,[x,y-.051,z],[x,y+.044,z],.209,n)
    t.pipe(iron,[x,y-.06,z],[x,y+.062,z],.177,n)
  }
  // The spring follows a continuous helix with squared-off ends. Each
  // turn meets its neighbours only along the tangent of the wire.
  const steps=fine?81:32
  const curve=(i:number):V=>{
    const d=i/steps,angle=d*(fine?11.5:9.5)*Math.PI
    return [x+Math.cos(angle)*.158,1.788+d*.854,z+Math.sin(angle)*.158]
  }
  let w=curve(0)
  for(let i=1;i<=steps;i++){
    const b=curve(i)
    t.beam(a.ink,w,b,.038,.036)
    w=b
  }
}

function chassis(a:Gallery,left:number,z:number){
  const {box,t,trim,fine}=a
  const cx=left+2.129,h=1.667
  box(cast,cx+1.84,1.939,z-.16,7.237,.334,.381)
  box(steel,cx+2.141,2.971,z-.231,7.691,.149,.383)
  box(trim,cx+2.164,2.919,z-.067,7.099,.052,.08)
  const end=cx+4.257
  wheel(a,cx,h,z+.055)
  wheel(a,end,h,z+.073)
  for(const hand of sides){
    const k=cx+2.128+hand*.997
    damper(a,k,z+.203)
    const j=hand<0?cx:end
    t.beam(steel,[j,h,z+.065],[k,1.313,z+.165],.132,.097)
    t.beam(iron,[j,h+.076,z+.019],[k,2.303,z+.035],.105,.103)
    box(iron,k,1.228,z-.179,.519,.173,.402,.045)
    // The drive shafts sit between the shadow board and the dampers.
    // Leave a visible air gap under the spring seat at full extension.
    const shaft=(r:number):V=>[cx+2.129+hand*r,h-.036,z+.034]
    t.pipe(nickel,shaft(.257),shaft(2.11),.044,fine?12:6)
    for(const q of [.55,1.438]){
      t.pipe(iron,shaft(q-.146),shaft(q+.143),.082,9)
      t.pipe(bronze,shaft(q-.052),shaft(q+.045),.096,9)
      if(fine)for(const sign of sides)t.pipe(steel,shaft(q+sign*.081),shaft(q+sign*.107),.089,9)
    }
  }
  const diff=cx+2.129
  t.pipe(iron,[diff,h,z-.214],[diff,h,z+.206],.392,16)
  t.pipe(cast,[diff,h,z+.184],[diff,h,z+.278],.341,16)
  t.pipe(bronze,[diff,h,z+.241],[diff,h,z+.303],.168,12)
  if(fine)for(let i=0;i<10;i++){
    const x=diff+.279*Math.cos(.6283*i),y=h+.279*Math.sin(.6283*i)
    t.pipe(iron,[x,y,z+.253],[x,y,z+.301],.026,6)
  }
}

function winch(a:Gallery,x:number,z:number){
  const {box,t,fine,trim}=a,y=1.708
  box(iron,x,.73,z-.135,5.792,1.394,.622)
  box(cast,x,1.338,z+.006,5.938,.184,.508,.021)
  for(const hand of sides){
    const k=x+hand*.801
    box(trim,k,y-.019,z-.087,.258,.761,.563,.071)
    t.pipe(cast,[k-.113,y,z],[k+.114,y,z],.347,16)
    for(let j=0;j<3;j++){
      const h=.361+j*.307
      box(a.wall,k+hand*.526,h,z+.166,2.456,.283,.137)
      box(steel,k+hand*.526,h+.061,z+.237,1.733,.036,.042)
    }
  }
  t.pipe(iron,[x-.862,y,z],[x+.912,y,z],.246,16)
  if(!fine)return
  for(let i=0;i<16;i++){
    const h=x+(i-7.5)*.081
    t.turn(steel,[h,y,z],[[-.041,.229],[-.034,.263],[.016,.271],[.042,.227]],12)
  }
  t.pipe(seal,[x+.822,y,z],[x+1.632,y,z],.299,12)
  t.pipe(trim,[x+1.335,y,z],[x+1.562,y,z],.313,12)
  for(let i=0;i<4;i++){
    const k=x-1.342-.331*i
    box(steel,k,2.223,z-.205,.11,.824,.157)
    box(iron,k,1.837,z-.118,.099,.17,.063)
    box(trim,k,2.337,z-.153,.141,.407,.184)
  }
}

/** Structural cutaway on the left, winch bench in the middle and
 * ribbed blackened-steel service gates on the workshop return. */
export function partsWall(a:Gallery){
  const {v,u,box,fine,task}=a
  const L=11.958,R=u-1.288,w=R-L,x=(L+R)*.5,z=v-14.04
  box(a.field,x,1.854,z-.416,w+.193,3.668,.743)
  for(const k of [L+.186,20.579,28.741,R-.384]){
    box(steel,k,1.831,z-.118,.262,3.637,.358)
    box(a.trim,k,.916,z+.093,.336,1.739,.166,.027)
  }
  box(a.wall,24.635,1.963,z-.192,7.421,2.864,.388)
  chassis(a,L,z)
  winch(a,24.647,z+.061)
  const mid=(28.87+R)*.5,span=R-29.732
  box(iron,mid,1.689,z-.126,span+.191,3.314,.39)
  const n=fine?25:13
  for(let j=0;j<n;j++){
    const y=.196+(j+.5)*(2.919/n)
    box(j%5?cast:steel,mid,y,z+.061,span,2.63/n,.116)
  }
  box(seal,mid,.206,z+.109,span-.148,.201,.19)
  box(task,mid,3.174,z+.067,span-.217,.079,.118)
}
