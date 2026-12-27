import { type V, tau } from '../../vessel/geometry'
import { cast, dark, gun, nickel, rivet, side, steel } from '../mobility/machining.ts'
import { signs, vertical } from './fabrication.ts'
import { cord, tint } from './joinery.ts'
import { type Lift, amber, brass, label, lead, ochre, red, soot, strand } from './marketLiftStock.ts'

// A common shaft drives both sheaves. Clear paths through the machine
// floor line up with the centre of the sling and the rear weight stack.
const axle=10.773, pitch=1.22, centre=-1.966
const sling=centre+pitch, counter=centre-pitch
function machineFloor(a:Lift) {
  const {g,frame,fine}=a
  for(const [lo,hi] of [[-3.918,counter-.188],[counter+.188,sling-.188],[sling+.188,1.402]])
    g.box(frame,[0,9.021,(lo+hi)*.5],[4.891,.226,hi-lo],fine?.009:0)
  for(const z of [counter,sling]){
    g.box(gun,[0,9.018,z],[1.424,.241,.399])
    for(const s of signs)g.box(gun,[s*1.821,9.018,z],[1.263,.237,.394])
  }
  for(const s of signs){
    const x=s*1.487
    g.box(gun,[x,9.224,-1.883],[.497,.217,3.744],fine?.019:0)
    g.box(steel,[x,9.336,-1.89],[.538,.062,3.822])
    for(const d of signs){
      const z=centre+d*1.316
      g.beam(frame,[x,9.291,z],[x,axle,centre+.061*d],.236,.267+.003*d,fine?.021:0)
      g.beam(a.edge,[x+.141*s,9.336,z],[x+.141*s,axle,centre+.11*d],.281,.056)
    }
    g.box(cast,[x,axle-.214,centre],[.536,.248,1.156],fine?.039:0)
    g.band(frame,[x,axle,centre],-.243,.247,.363,0,fine?.032:0,fine?24:10)
  }
}
export function headgear(a:Lift) {
  machineFloor(a)
  weight(a)
  for(const s of signs)sheave(a,s)
  traction(a)
}

function weight(a:Lift) {
  const {g,fine,edge,frame}=a
  g.box(gun,[0,8.243,sling],[3.574,.227,.422])
  g.box(cast,[0,8.356,sling],[3.63,.073,.48])
  g.box(soot,[0,1.563,counter],[2.267,1.861,.277])
  for(let j=0;j<11;j++)g.box(tint(j===5?edge:lead,.77+.27*j/11),[0,.783+.156*j,counter],[2.184,.146,.422],fine?.016:0)
  for(const h of [.612,2.497])g.box(frame,[0,h,counter],[2.604,.211,.509],fine?.013:0)
  for(const s of signs){
    const x=s*1.199
    g.box(steel,[x,1.572,counter],[.161,2.013,.477])
    g.box(nickel,[s*1.327,4.494,counter],[.072,8.89,.127])
    for(const h of [.603,2.505])g.box(gun,[x,h,counter],[.338,.278,.314],fine?.015:0)
    for(const h of [.482,3.384,5.241,8.374])g.box(frame,[s*1.329,h,counter-.237],[.21,.157,.521])
    if(fine)for(let j=0;j<11;j++)rivet(a,[s*.985,.783+.156*j,counter-.211],[[0,0,-1],[-1,0,0],[0,1,0]],.026)
  }
}

function sheave(a:Lift,s:number) {
  const {g,fine,edge,frame}=a
  const x=.954*s,axis:V=[x,axle,centre],n=fine?48:16
  const ray=(t:number,r:number,d=0):V=>[x+d*s,axle+Math.cos(t)*r,centre+Math.sin(t)*r]
  g.band(cast,axis,-.118,.118,1.204,1.078,fine?.014:0,n)
  for(const d of signs){
    g.band(d===s?edge:gun,axis,.122*d-.023,.122*d+.023,1.258,1.043,fine?.011:0,n)
    const u=x+.066*d,rope:V=[u,axle,centre]
    // Independent ropes are seated against the same pitch circle above
    // the axle. Their straight runs terminate in tapered wedge sockets.
    g.turn(strand,rope,[[-.021,1.197],[-.021,1.229],[0,1.241],[.021,1.229],[.021,1.197]],n/2,undefined,-Math.PI/2,Math.PI/2)
    for(const z of [sling,counter]){
      const y=z===sling?8.3925:2.6025
      const p:V=[u,y,z]
      g.pipe(strand,[u,axle+.011,z],[u,y+.089,z],.021,fine?9:6)
      g.turn(steel,p,[[-.018,.057],[.092,.058],[.186,.032],[.213,.031],[.215,.007]],fine?12:6,vertical)
      if(fine){
        g.band(brass,p,.013,.067,.064,0,.005,6,vertical)
        for(let j=0;j<6;j++)g.band(nickel,p,.248+j*.018,.256+j*.018,.028,.017,0,8,vertical)
      }
    }
  }
  g.band(frame,axis,-.184,.184,.384,0,fine?.023:0,n)
  for(let j=0;j<9;j++){
    const t=tau*(j+.107*s)/9
    g.beam(j===2?ochre:edge,ray(t,.318),ray(t+.173,1.121),.136,.135,fine?.021:0)
    if(!fine)continue
    g.beam(cast,ray(t+.093,.533,.051),ray(t+.163,1.066,.051),.087,.079,.013)
    rivet(a,ray(t+.172,1.155,.145),side(s),.037,nickel)
    rivet(a,ray(t,.302,.184),side(s),.031)
  }
  if(fine){
    g.band(nickel,axis,-.019,.019,1.236,1.169,.007,n)
    for(const d of signs)g.band(steel,axis,d*.174-.031,d*.174+.031,.249,.131,.013,n)
  }
}

// A fan-cooled stator at the west bearing and an independent spring brake
// at the east bearing. Two hoses lead from the release valve to the jaws.
function traction(a:Lift) {
  const {g,fine,frame,edge,skin}=a
  const p:V=[0,axle,centre],n=fine?36:14
  g.band(nickel,p,-2.407,2.397,.168,0,0,n)
  g.band(gun,p,-2.493,-1.771,.661,0,fine?.041:0,n)
  g.band(frame,p,-2.582,-2.437,.61,0,fine?.048:0,n)
  g.band(dark,p,-2.603,-2.56,.457,0,0,n)
  for(let j=0;j<(fine?27:12);j++){
    const t=tau*j/(fine?27:12)
    g.box(skin,[-2.142,axle+.668*Math.cos(t),centre+.668*Math.sin(t)],[.583,.118,.049],
      fine?.012:0,[[1,0,0],[0,Math.cos(t),Math.sin(t)],[0,-Math.sin(t),Math.cos(t)]])
  }
  if(fine)for(let j=-6;j<=6;j++){
    const h=j*.064
    g.box(cast,[-2.619,axle+h,centre],[.046,.023,2*Math.sqrt(.476**2-h*h)])
  }
  g.box(frame,[-2.077,axle-.259,centre+.691],[.573,.588,.463],fine?.036:0)
  g.box(gun,[-2.076,axle-.209,centre+.924],[.481,.326,.06],fine?.018:0)
  g.box(amber,[-2.181,axle-.134,centre+.958],[.141,.034,.013])
  if(fine)label(a,[-2.047,axle-.262,centre+.954],'M04',.074)
  for(const d of signs){
    cord(g,strand,[-2.081+d*.093,axle-.483,centre+.683],
      [-2.075+.194*d,9.685,-1.079],[-2.115+.13*d,10.094,-.244],[-2.079+.096*d,9.122,.109],.049,fine?11:5)
    g.band(cast,[-2.079+.096*d,9.135,.109],-.062,.077,.083,0,0,fine?12:6,vertical)
  }

  g.band(lead,p,1.768,2.087,.817,0,fine?.02:0,n)
  g.band(steel,p,2.069,2.151,.918,.562,fine?.017:0,n)
  g.band(edge,p,2.127,2.203,.854,.717,fine?.012:0,n)
  g.band(soot,p,2.076,2.157,.571,0,fine?.031:0,n)
  g.band(frame,p,2.116,2.287,.434,0,fine?.021:0,n)
  g.band(ochre,p,2.258,2.319,.322,0,fine?.011:0,n)
  g.band(gun,p,2.274,2.421,.19,0,fine?.022:0,8)
  for(const d of signs){
    const z=centre+d*.872
    g.box(gun,[2.047,axle-.093,z],[.52,.683,.312],.036)
    g.band(red,[2.244,axle-.084,z],-.123,.152,.234,0,fine?.02:0,n)
    g.band(cast,[2.399,axle-.084,z],-.057,.062,.159,0,fine?.013:0,8)
    g.beam(frame,[1.542,9.371,z+d*.16],[1.977,axle-.331,z],.159,.182,fine?.017:0)
    cord(g,brass,[2.201,axle-.361,z],[2.295,9.448,z+.176*d],
      [2.387,9.582,centre+.55*d],[2.139,9.431,centre+.334*d],.027,fine?14:5)
    g.box(cast,[2.043,9.241,centre+.256*d],[.434,.341,.382],fine?.022:0)
  }
  g.box(frame,[2.076,9.43,centre],[.376,.297,.739],fine?.029:0)
  if(!fine)return
  for(let j=0;j<16;j++){
    const t=tau*j/16
    rivet(a,[2.203,axle+.785*Math.cos(t),centre+.785*Math.sin(t)],side(1),.031,nickel)
    g.band(j===4?ochre:steel,[2.167,axle+.36*Math.cos(t),centre+.36*Math.sin(t)],.082,.154,.046,0,.004,6)
  }
}
