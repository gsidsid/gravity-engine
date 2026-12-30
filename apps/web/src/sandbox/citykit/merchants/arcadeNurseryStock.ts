import { metal } from '../../port/metalwork'
import { add, type V } from '../../vessel/geometry'
import { type Stall, pair, up, tan, gold, ash } from './arcadeKit'
import { blade, between, radial, bark, stem, bay, fir, fern, salt, soft, wax,
  ivory, rose, ochre } from './arcadeNurseryLeaf'

const orange=metal.grit(0xd58c38),seed=metal.grit(0xc5943e)
const tie=metal.elastic(0x343627),wood=metal.grit(0x855b36)

// A cluster of spreading tepals and a small central head. The bells hang
// from the stems independently of the larger, longer-lived leaves.
function flower(b:Stall,p:V,w:number,phase:number){
  b.rod(seed,add(p,[0,-.009,0]),add(p,[0,.011,0]),w*.142,6,w*.223)
  // Buds follow the light from the arcade. Pitch each corolla together,
  // including the crease across each petal, instead of a horizontal disc.
  const tilt=.836+.206*Math.sin(phase),s=Math.sin(tilt),c=Math.cos(tilt)
  for(let i=0;i<5;i++){
    const a=i*1.2566+phase
    const [x,y,z]=radial(a,w*(.96+.098*Math.cos(a)),w*(.174+.118*Math.sin(a)))
    blade(b,p,[x,y*c-z*s,z*c+y*s],.397*w,.122*w,b.ice?ivory:b.dry?ochre:rose,
      tilt*Math.cos(a),i===1||i===4?'lance':'sprig')
  }
}

function branch(b:Stall,base:V,top:V,i:number,late:boolean){
  const {detail,ice,rod}=b
  if(late&&!detail)return
  const knee=between(base,top,.652)
  knee[1]-=.113
  knee[2]+=.051*Math.cos(i)
  if(detail===late){
    rod(bark,base,knee,.024,7,.017)
    rod(wood,knee,top,.018,7,.008)
  }
  const start=late?0:detail?3:0,end=detail?6:3
  for(let j=start;j<end;j++){
    const a=i*1.78+j*2.399
    const o=between(knee,top,[.255,.584,.917,.163,.733,.497][j])
    const reach=.169+.039*Math.sin(j*2+i)
    for(const hand of pair){
      const q=a+hand*.671
      const m=ice?(j%2?fir:wax):hand<0?bay:j===3?soft:fern
      blade(b,o,radial(q,reach,.096+.113*Math.cos(q*1.7)),.057+.01*hand,.059,m,
        .572*Math.sin(q),j===2||j===4?'lance':'sprig')
    }
  }
  if(!detail)return
  // Side shoot and a pair of leaves on the old wood, breaking up the
  // fork. Keep the trunk and its binding visible below the first branch.
  const join=between(base,knee,.68)
  const bud=add(join,radial(i*1.3,.141,.129))
  rod(stem,join,bud,.009,6,.005)
  for(let j=0;j<4;j++){
    const a=i+j*2.48
    blade(b,between(join,bud,.687+j*.082),radial(a,.136,.078*Math.cos(a*3)),
      .039,.026,ice?salt:bay,.447*Math.sin(a))
  }
  if(ice){
    flower(b,top,.061,i*1.74)
    if(i%2)flower(b,bud,.048,i*.814)
  }else if(i!==2&&i!==4){
    const p=between(knee,top,.709)
    const q=add(p,[.027,-.092,.067])
    rod(stem,p,q,.005,6)
    b.t.turn(orange,b.at(...q),[[-.083,0],[-.071,.028],[-.038,.042],
      [-.012,.035],[.006,.009],[.006,0]],8,up)
  }
}

function specimenTree(b:Stall){
  const foot:V=[-3.738,.531,-.082],fork:V=[-3.669,.978,-.043]
  const knot:V=[-3.788,1.316,-.067],crown:V=[-3.616,1.609,-.039]
  if(!b.detail){
    b.rod(bark,foot,fork,.07,16,.045)
    b.rod(bark,fork,knot,.048,16,.042)
    b.rod(bark,knot,crown,.044,15,.026)
    b.rod(ash,[-3.858,.546,-.089],[-3.858,1.538,-.089],.019,12)
  }else{
    b.rod(tie,[-3.881,1.314,-.088],[-3.788,1.314,-.065],.026,8)
    b.rod(tan,[-3.854,.931,-.085],[-3.654,.931,-.053],.014,7)
    b.rod(gold,[-3.858,1.51,-.089],[-3.858,1.549,-.089],.021,9)
  }
  if(b.ice){
    branch(b,fork,[-4.204,1.375,.237],0,false)
    branch(b,knot,[-3.433,1.798,.443],1,false)
    branch(b,knot,[-4.119,1.821,-.233],2,false)
    branch(b,knot,[-3.202,1.544,-.151],3,false)
    branch(b,crown,[-3.497,2.124,-.251],4,false)
    branch(b,crown,[-3.868,2.251,.016],5,true)
    branch(b,fork,[-3.455,1.328,.434],6,true)
  }else{
    branch(b,fork,[-4.27,1.446,.107],0,false)
    branch(b,fork,[-3.327,1.291,.274],1,false)
    branch(b,knot,[-3.215,1.718,-.036],2,false)
    branch(b,knot,[-3.999,1.761,.316],3,true)
    branch(b,crown,[-3.741,2.216,-.174],4,false)
    branch(b,crown,[-4.083,1.963,-.287],5,true)
    branch(b,crown,[-3.452,2.032,.208],6,false)
  }
  const o:V=[-3.874,.568,.384]
  for(let i=b.detail?4:0;i<(b.detail?10:4);i++)
    blade(b,o,radial(i*2.41,.271,.061+.126*Math.cos(3*i)),.076,.123,
      b.ice?salt:i%3?fern:soft,.14,'lance')
}

function spines(b:Stall){
  const {detail,rod}=b
  const o:V=[-3.71,.553,.014]
  if(!detail){
    rod(stem,o,[-3.812,1.733,-.147],.026,12,.017)
    rod(stem,[-3.812,1.725,-.147],[-3.766,2.245,-.204],.018,12,.011)
    rod(stem,[-3.741,.558,.081],[-3.361,1.682,.163],.023,12,.014)
  }
  for(let i=detail?9:0;i<(detail?22:9);i++){
    const theta=i*2.4
    const h=(i*7%17)/17
    blade(b,o,radial(theta,.686-.441*h,.074+h*1.141),.093-h*.032,
      .341-.219*h,i%4?i%3?salt:wax:fir,.22*Math.sin(theta),'sword')
  }
  if(!detail)return
  for(const [a,h] of [[-3.766,2.245],[-3.361,1.682]]){
    for(let i=0;i<15;i++){
      const p:V=a< -3.5?between([-3.766,2.245,-.204],[-3.812,1.725,-.147],i*.036):
        between([-3.361,1.682,.163],[-3.741,.558,.081],i*.014)
      const reach=.03+.043*Math.sin(i*.283)
      blade(b,p,radial(2.423*i+h,reach,.092-i*.003),.027,.02,i<6?ochre:rose,.32)
    }
  }
}

export function specimen(b:Stall){
  if(b.dry)spines(b)
  else specimenTree(b)
}

// A pair of fiddlehead fronds overlap the front lip. Each pinna grows
// from a point on the bending central rachis on alternating sides.
export function fronds(b:Stall,o:V){
  const {detail,rod}=b
  for(let k=detail?3:0;k<(detail?8:3);k++){
    const a=k*2.399+1.162
    const w=.307+.103*Math.sin(2.83*k)
    const p=add(o,radial(a,w*.31,.18+.061*Math.cos(1.7*k)))
    const q=add(p,radial(a,w*.46,.047))
    const end=add(q,radial(a,w*.28,-.085))
    rod(stem,o,p,.008,6,.006)
    rod(stem,p,q,.006,6,.004)
    rod(stem,q,end,.004,6,.003)
    for(let i=0;i<10;i++){
      const j=i<4?between(o,p,.32+.172*i):i<8?between(p,q,(i-4)*.223):between(q,end,(i-8)*.483)
      const m=i%3?fern:soft,y=i<5?.066:i<8?.022:-.061
      blade(b,j,radial(a+(i%2?1:-1)*.931,.134-.006*i,y),.03,.021,m,.26)
    }
    blade(b,between(q,end,.863),radial(a,.056,-.06),.034,.013,bay,.196)
  }
}

export function bloomTray(b:Stall,x:number,y:number,z:number){
  const from:V=[x,y,z]
  for(let i=b.detail?3:0;i<(b.detail?8:3);i++){
    const a=i*2.64
    const h=.174+.081*Math.sin(a)
    blade(b,from,radial(a,.184,h),.058,.058,i%2?fir:soft,.38,'lance')
  }
  for(const [j,h] of [.465,.322,.394].entries()){
    const p=add(from,radial(j*2.511+.527,.137,h))
    if(!b.detail)b.rod(stem,from,p,.009,12,.005)
    else{
      const f=between(from,p,.687)
      blade(b,f,radial(j+.241,.084,.053),.024,.019,bay,-.186,'lance')
      flower(b,p,.069-.004*j,1.89*j)
    }
  }
}

// Cords seat in the planter rim. Each trailing shoot bends out from
// the root ball, clears the vessel and then turns vertically down.
export function vines(b:Stall,x:number,y:number,z:number){
  for(let i=b.detail?3:0;i<(b.detail?6:3);i++){
    const a=[.418,1.793,3.133,2.407,4.222,.931][i]
    const p:V=[x,y-.009,z],rim=add(p,radial(a,.247,.157))
    const mid=add(rim,radial(a,.123,-.18))
    const end=add(mid,radial(a-.5,.062,-.288-.16*Math.cos(i*2.12)))
    b.rod(stem,p,rim,.009,7,.006)
    b.rod(stem,rim,mid,.007,7,.005)
    b.rod(stem,mid,end,.005,7,.003)
    for(let j=0;j<7;j++){
      const o=j<2?between(p,rim,.414+j*.371):j===2?between(rim,mid,.411):
        between(mid,end,.076+(j-3)*.297)
      const theta=a+(j%2?.938:-.89)
      const cold=b.ice?fir:bay
      blade(b,o,radial(theta,.091+j*.004,j<2?.083:.008-.024*j),
        .061-j*.003,.025,(i+j)%3?cold:b.dry?salt:soft,.21*Math.cos(j+i),
        j===1||j===3||j===6?'heart':'sprig')
    }
  }
}
