import { type Trace, roll } from '../mobility/abrasion/places'
import { mill } from '../mobility/abrasion/pressing'
import { metal } from '../../port/metalwork'
import { outside } from '../garages/portShoulder'
import type { GateCut } from '../garages/portPlan'
import { ash, boot, ochre, rim, steel, tie, type Drawing } from './section'

const enamel=metal.enamel(0xbdc1b7),black=metal.elastic(0x22292c)
const lamp=metal.stripe(0xf4d596),smoke=metal.glass(0x3b535b)
const chalk=metal.grit(0x858584)
const face=metal.carbon(0x3e4344),bead=metal.satin(0xa4aeb0)
const foundry=metal.amber(0xbd672c)

// Cross sections in the same open-ended metre frame as road.ts. The
// rolled edges have real shadow returns. No cap faces at a chord joint.
export function crashRail(d:Drawing,wall:number,height:number,narrow:boolean,event?:Trace,gap?:GateCut){
  const {side:s,run:sheet,mid,fine,cold,dry,p,t,cheek}=d
  const z=wall-.583,h=narrow?2.095:cold?2.379:dry?2.227:2.351
  const n=narrow?8:cold?12:dry?8:10,k=64/n
  const run:typeof sheet=(v,y,...path)=>{
    if(!event||event.damage==='none'||(!dry&&!narrow&&y!==height+.144)){
      sheet(v,y,...path)
      return
    }
    // The rolled rail is struck between the floor stanchions. The top
    // check rail and wall beneath it still own their original fastenings.
    const x=(1+Math.floor(roll(event.seed,60)*(n-1)))*k-32
    mill(t,event,fine,32,{x,pitch:k,depth:dry||narrow?.224:.092,drop:dry||narrow?.081:.039},v,y,path)
  }
  // A snow fence has a transparent-looking dark visor and an insulated
  // cap. At Copper a folded, galvanized W-beam guards the shoulders.
  if(cold&&!narrow){
    run(z-.041,height-.047,[z-.041,h-.102,smoke],[z+.055,h-.102,steel],[z+.055,height-.047,smoke])
  }else if(dry||narrow){
    const q=h-.261
    run(z+.123,q-.213,[z-.04,q-.213,face],[z-.135,q-.118,steel],
      [z-.135,q-.065,bead],[z-.03,q+.04,face],[z-.135,q+.145,steel],
      [z-.135,q+.201,bead],[z-.042,q+.294,steel],[z+.123,q+.294,tie],
      [z+.123,q-.213,tie])
  }else{
    for(const y of [height+.144,h-.215])
      run(z-.114,y,[z-.114,y+.114,steel],[z+.11,y+.114,rim],[z+.11,y,tie],[z-.114,y,tie])
  }
  if(!dry&&!narrow)run(z-.173,h-.133,[z-.173,h-.052,tie],[z-.122,h,bead],
    [z+.145,h,rim],[z+.184,h-.039,steel],[z+.184,h-.133,face],[z-.173,h-.133,boot])

  for(let i=0;i<n;i++){
    // The first and last stanchions bound every intermediate one, even
    // on a grade. Keep both ends and every continuous rail and return.
    if(d.outline&&i!==0&&i!==n-1)continue
    const x=(i+.5)*k-32
    if(gap&&!outside(gap,x,.332))continue
    const v=(z+(dry||narrow?.136:.041))*s
    t.box(dry?p.frame:p.rib,[x,(height+h)*.5-.038,v],[.252,h-height+.116,.275],fine?.029:0)
    if(!mid)continue
    cheek(black,[x,height+.028,v],[.558,.159,.522],.034)
    if(i%2===0){
      // Passive reflectors mounted on both faces of each stanchion.
      const l=z-.13
      t.box(face,[x,height+.181,l*s],[.651,.303,.153],fine?.035:0)
      t.box(i%4?lamp:ash,[x,height+.194,(l-.084)*s],[.476,.139,.063])
    }
    if(!fine)continue
    const a=(z+.319)*s
    t.pipe(rim,[x,height+.126,a-.201*s],[x,height+.126,a+.021*s],.071,7)
    if(i%4===1)cheek(p.trim,[x,height+.138,(z+.213)*s],[.62,.166,.194],.032)
  }
  if(!mid)return

  // Bolt-on crash cassettes sit outboard of the barrier. Reveals
  // expose the continuous lower shelf when seen from a lower street.
  const q=wall+.051
  for(let j=0;j<4;j++){
    const x=j*16-24
    const cassette=!gap||outside(gap,x,7.06)
    if(cassette&&(dry||narrow)){
      cheek(j===1?p.rib:p.frame,[x,height*.51,q*s],[13.73,height*.688,.226],.187)
      t.box(tie,[x,height*.49,(q+.143)*s],[10.728,.386,.166])
      if(fine)for(const v of [-2,-1,0,1,2])t.box(v===1?foundry:steel,
        [x+v*1.986,height*.514,(q+.223)*s],[1.753,.172,.086])
    }else if(cassette){
      cheek(cold?enamel:chalk,[x,height*.407,q*s],[14.083,height*.833,.206],.263)
      t.box(cold?tie:steel,[x,height*.46,(q+.118)*s],[12.332,.233,.119])
      if(fine)for(const v of [-1,1]){
        t.box(tie,[x+v*6.577,height*.538,(q+.076)*s],[.387,.872,.148])
        t.box(j===0?ochre:ash,[x+v*6.577,height*.577,(q+.168)*s],[.238,.432,.102])
      }
    }
    if(narrow)continue
    // Damped replacement sections along the central reservation. The
    // carriageway side never extends beyond the existing toe at 1.24.
    cheek(black,[x,.561,s*1.047],[15.661,.466,.192],.096)
    t.box(steel,[x,.55,1.138*s],[15.451,.216,.122])
    t.box(j===2?lamp:ash,[x-6.915,.557,1.202*s],[.732,.117,.052])
    if(fine)for(const v of [-1,1]){
      const i=x+v*6.217
      t.pipe(steel,[i,.553,s*1.13],[i,.553,s*1.222],.082,6)
    }
  }
}
