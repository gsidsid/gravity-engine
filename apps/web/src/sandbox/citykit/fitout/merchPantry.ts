import { metal } from '../../port/metalwork'
import { type V, add } from '../../vessel/geometry'
import { type Stand, card, charcoal, edge, felt, honey, ink, iron, ivory, leather, ochre,
  rack, rubber, sizes, tin, wine, worktop } from './merchStand'

const glaze=metal.ceramic(0x57827b),berry=metal.ceramic(0x963e2d)
const wheat=metal.grit(0xd49a56),crust=metal.grit(0x87542b),soil=metal.grit(0x4b3724)
const blade=metal.grit(0x708c51),leaf=metal.grit(0x4c7149),sage=metal.grit(0x9ba46d)

// Each little plant has a folded midrib and two differently facing
// blades. The stem begins below the visible soil line. Vary the spread
// and arrangement rather than stamping a single greenhouse silhouette.
function plant(q:Stand,x:number,h:number,z:number,scale:number,index:number) {
  const {t,round,dry,ice,at}=q
  const r=.222*scale,y=.338*scale
  const pot=ice?ivory:dry?ochre:index%2?glaze:wine
  round(pot,x,h,z,[[-.009,.74*r],[y*.74,.951*r],[y*.77,1.048*r],[y,1.048*r],[y,.883*r],[y*.783,.85*r]])
  round(soil,x,h,z,[[y*.84,.932*r],[y*.91,0]],12)
  const base=at(x,h+y*.827,z),leaves=dry?7:10
  for(let j=0;j<leaves;j++) {
    const a=index*1.273+j*2.397
    const u=Math.cos(a),v=Math.sin(a),reach=(.169+.17*(j%4)/3)*scale
    const high=(.421+.092*(j%5)+(j<3?.237:0))*scale*(dry?.661:1)
    const width=(j<4?.097:.056)*scale
    const root=add(base,[.17*u*reach,0,.17*v*reach])
    const spine=add(base,[u*reach*.44,high*.68,v*reach*.44])
    const tip=add(base,[u*reach,high,v*reach])
    for(const s of sizes){
      const side:V=add(spine,[v*width*s,-.083*scale,-u*width*s])
      const m=j%4===0?sage:s>0?leaf:blade
      t.face([root,spine,side],m,[.12*u,.19,1])
      t.face([side,spine,tip],m,[.12*u,.19,1])
    }
  }
}

export function nursery(q:Stand) {
  const {w,box,seed,ice,paint}=q,h=.406
  worktop(q,h,5,q.dry?leather:felt)
  const top=h+(ice?.447:.329)
  box(iron,0,(h+top)*.5,-1.18,w*.926,top-h+.028,.397)
  box(paint,0,top,-1.169,w*.947,.081,.492)
  for(let i=-2;i<=2;i++){
    const scale=1.09+.181*((seed+i+4)%3)
    plant(q,i*w*.184,top+.04,-1.141,scale,seed+i)
  }
  for(let i=-2;i<=2;i++){
    const a=(i+.048)*w*.175
    if((i+seed+7)%3===0){
      // A shallow propagation tray with three separate seed plugs.
      box(charcoal,a,h+.052,-.647,.88,.116,.401)
      for(let j=-1;j<=1;j++)plant(q,a+j*.266,h+.111,-.648,.495,i+j+seed)
    }else plant(q,a,h,-.621,.703+(i%2)*.117,i+seed+3)
    if(i%2===0)card(q,a-.221,h-.047,-.338,ivory)
  }
}

function crock(q:Stand,x:number,h:number,z:number,r:number,index:number){
  const {round,pipe}=q
  const m=[glaze,ivory,berry,ink][index%4]
  const tall=index%3===0,high=r*(tall?1.672:.791)
  round(m,x,h,z,[[-.006,.51*r],[.016,.54*r],[high*.29,.826*r],
    [high*.81,r],[high,r],[high,.87*r],[high*.544,.721*r],[high*.243,0]])
  if(tall){
    const a=x+.85*r,c=x+1.536*r
    pipe(m,[a,h+.77*high,z],[c,h+.826*high,z],.019)
    pipe(m,[c,h+.826*high,z],[c,h+.339*high,z],.018)
    pipe(m,[c,h+.339*high,z],[x+.742*r,h+.346*high,z],.017)
  }else{
    const heel=h+.043
    round(m,x,heel,z,[[-.002,.713*r],[high,.913*r],[high,.781*r],[high*.482,.673*r],[high*.309,0]])
  }
}

// Insulated boiler. A round pressure gauge and a black ceramic tap sit
// forward of a separate safety jacket and return directly into the pot.
function brewer(q:Stand,x:number,h:number) {
  const {box,face,round,paint,pipe}=q
  box(iron,x,h+.053,-.911,.949,.131,.901)
  box(tin,x,h+.114,-.552,.812,.044,.216)
  for(const s of sizes)box(edge,x+s*.206,h+.202,-.971,.129,.257,.312)
  round(paint,x,h+.264,-1.024,[[0,.312],[.09,.409],[.88,.409],[.98,.355],[.985,0]],18)
  for(const d of [.394,1.086])round(honey,x,h+d,-1.024,[[0,.397],[.008,.427],[.047,.427],[.063,.395]],16)
  round(charcoal,x,h+1.229,-1.024,[[0,.177],[.063,.151],[.078,0]])
  face(edge,x,h+.866,-.664,[[0,.134],[.094,.146],[.095,.115],[.073,.103]],16)
  face(ivory,x,h+.866,-.664,[[.081,.127],[.088,0]],16)
  pipe(charcoal,[x-.034,h+.817,-.575],[x+.059,h+.938,-.574],.009)
  pipe(honey,[x,h+.536,-.69],[x,h+.536,-.487],.044)
  pipe(tin,[x,h+.536,-.496],[x,h+.411,-.496],.031)
  box(rubber,x,h+.591,-.51,.193,.052,.059)
}

function bread(q:Stand,x:number,h:number,z:number){
  q.box(leather,x,h+.042,z,1.14,.094,.461)
  for(let k=-1;k<=1;k++){
    const a=x+k*.347
    q.round(crust,a,h+.084,z,[[.0,.097],[.041,.164],[.122,.167],[.19,.128],[.211,.0]])
    for(const s of sizes)
      q.box(wheat,a+s*.05,h+.277,z,.023,.036,.116)
  }
}

export function pantry(q:Stand,cafe:boolean) {
  const {w,id,seed,box,frame,dry}=q,h=cafe?.497:.436
  worktop(q,h,4,cafe?leather:tin)
  rack(q,h,h+1.606,w*.932,-1.324)
  if(cafe)brewer(q,-w*.224,h)
  const left=cafe?-.044:-.431,right=.442
  const u=w*(right-left),x=w*(right+left)*.5
  const layers=cafe?2:3
  for(let j=0;j<layers;j++){
    const y=h+.073+.533*j
    box(frame,x,y-.036,-1.187,u,.083,.541)
    const n=cafe?4:7
    for(let i=0;i<n;i++) {
      const c=x+(i+.5-n*.5)*u/n
      const a=(i+j*2+seed)%7
      if(a===3||a===4){
        const high=a===4?.297:.389
        q.round(a===3?q.paint:ivory,c,y,-1.176,[[-.004,.113],[.039,.144],[high,.143],[high+.02,.112]])
        q.round(a===4?honey:charcoal,c,y+high,-1.176,[[.005,.105],[.005,.151],[.046,.147],[.056,0]])
      }else crock(q,c,y,-1.167,.152+(a%2)*.018,a)
    }
  }
  // Peg returns carry each shelf down into the worktop.
  for(const s of sizes)box(iron,x+s*(u*.5-.076),h+.56,-1.34,.074,1.14,.072)
  for(let i=-2;i<=2;i++){
    const a=i*w*.173
    if(cafe&&i<0)continue
    if(id===0&&cafe||dry&&i===1)bread(q,a,h,-.645)
    else crock(q,a,h,-.668,.157,(i+seed+4)%6)
    if(i%2===0)card(q,a+.18,h-.065,-.331,ivory)
  }
}
