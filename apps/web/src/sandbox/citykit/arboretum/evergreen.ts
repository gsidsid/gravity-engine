import { add, cross, mul, sub, unit, type Coating, type V, Y } from '../../vessel/geometry'
import { shelter } from './foliage.ts'
import { type Growth, type Plant, mix, offset, random, stain, stem } from './wood.ts'

const age=[0x162e2b,0x234439,0x315746,0x436b5d,0x638776,0x89a694]
  .map((rgb,i):Coating=>[rgb,i<2?.812:.684,74])

// Each tuft is a closed tapered section. The ridge and the shoulders
// share normals across four triangles; the underside has its own waxy
// finish. Retain the two frost charts used by the botanical material.
function tuft(p:Plant,a:V,b:V,span:number,seed:number,rank:number){
  const {g}=p.bed
  const d=unit(sub(b,a)),across=unit(cross(d,Y)),up=cross(across,d)
  const roll=(random(seed)-.5)*1.237
  const side=add(mul(across,Math.cos(roll)),mul(up,Math.sin(roll)))
  const n=cross(side,d),t=.34+.224*random(seed+1),mid=mix(a,b,t)
  // Leave the signed bed, on its narrowest side, inside the 1.84 m survey.
  const w=Math.min(span,.904-Math.abs(mid[2]),4.606-mid[1],mid[0]+2.261)
  const ridge=add(mid,mul(n,w*.447)),web=add(mid,mul(n,-.183*w))
  const left=add(web,mul(side,-w)),right=add(web,mul(side,w*(.79+.21*random(seed+2))))
  const dye=.871+.239*random(seed+4)
  const shadow=stain(age[rank-1],dye*.91),body=stain(age[rank],dye)
  const fresh=stain(age[rank+1],dye)
  const index=g.vertex(a,unit(add(n,mul(d,-.197))),shadow,.5,-61.326)
  g.vertex(left,unit(add(n,mul(side,-.561))),body,.105,-61.326-.14*t)
  g.vertex(ridge,n,body,.5,-61.326-.14*t)
  g.vertex(right,unit(add(n,mul(side,.561))),body,.895,-61.326-.14*t)
  g.vertex(b,unit(add(n,mul(d,.236))),fresh,.5,-61.466)
  const below=mul(n,-1)
  g.vertex(a,below,shadow,.5,-61.477)
  g.vertex(left,below,shadow,.105,-61.477-.14*t)
  g.vertex(right,below,shadow,.895,-61.477-.14*t)
  g.vertex(b,below,body,.5,-61.617)
  g.idx.push(index,index+1,index+2,index,index+2,index+3,
    index+4,index+2,index+1,index+4,index+3,index+2,
    index+5,index+7,index+6,index+8,index+6,index+7)
}

// New growth is lighter at the top of the tree. In the close drawing
// each shoot separates into four staggered pairs of needle clusters.
// Every root is inside its parent section, including the short heel
// pair that points down under the weight of intercepted snow.
function spray(p:Plant,a:V,end:V,seed:number,i:number){
  const b=shelter(end),d=sub(b,a),length=Math.hypot(...d)
  const rank=Math.min(4,1+Math.floor(random(seed+8)*1.826+Math.max(0,a[1]-1.5)*.637))
  const w=p.level===2?.106:p.level===1?.194:.322
  tuft(p,a,b,w*length,seed+24,rank)
  if(!p.level)return
  const side=unit(cross(d,Y))
  const count=p.level===2?8:i%2?2:1
  for(let j=0;j<count;j++){
    const key=seed+73+j*19,hand=(j+i)%2?-1:1
    const t=p.level===2?.039+.095*j+.035*random(key):.142+.204*j
    const root=mix(a,b,t)
    const s=p.level===2?.412+.788*t+.071*random(key+1):.743+.106*j
    const width=(.367-.196*t)*(.882+.224*random(key+2))
    const bend=(.091+.243*random(key+3))*(1-.583*t)
    const point=add(mix(a,b,s),mul(side,hand*width*length))
    const tip=shelter(offset(point,0,-bend*length,0))
    const spread=p.level===2?.071-.021*t:.145
    tuft(p,root,tip,length*spread,key+5,j%3===1?Math.max(1,rank-1):rank)
  }
}

// The distant branch is a triangular section. Each face needs its
// own normal: smooth shading across a 120 degree corner can turn a
// face inside-out under the survey's nonuniform instance transform.
// Parallel sections keep every tapered side planar through the bend.
function outlineBranch(p:Plant,root:V,knee:V,tip:V,r:number,key:number){
  const {g}=p.bed
  const axis=unit(sub(tip,root)),side=unit(cross(axis,Y)),up=cross(side,axis)
  const directions=[0,1,2].map(i=>{
    const a=key*.376+i*2*Math.PI/3
    return add(mul(side,Math.cos(a)),mul(up,Math.sin(a)))
  })
  const ring=(point:V,radius:number)=>directions.map(d=>add(point,mul(d,radius)))
  const ends=[ring(root,r),ring(knee,r*.62),ring(tip,.009)]
  const tint:Coating=[0x625144,.79,74]
  const wood=stain(tint,.757+.314*random(key+11)),uv=g.content().uv
  g.face(ends[0],wood,mul(axis,-1))
  g.face(ends[2],wood,axis)
  const path=[root,knee,tip]
  let base=-65.02
  for(let j=0;j<2;j++){
    const a=ends[j],b=ends[j+1],end=base-Math.hypot(...sub(path[j+1],path[j]))
    for(let i=0;i<3;i++){
      const next=(i+1)%3,start=uv.length,u=.05+.3*i
      g.face([a[i],a[next],b[next],b[i]],wood,add(directions[i],directions[next]))
      uv[start]=u;uv[start+1]=base;uv[start+2]=u+.3;uv[start+3]=base
      uv[start+4]=u+.3;uv[start+5]=end;uv[start+6]=u;uv[start+7]=end
    }
    base=end
  }
}

// At a distance the four retained tips bear a wider envelope in place
// of this season's individual shoots. Root stations stay on the same
// wood on all three drawings, even where the branch changes direction.
const outer=[0,3,5,6],full=[0,1,2,3,4,5,6]
function bough(p:Plant,root:V,angle:number,row:number,key:number){
  const l=(.827-.081*row)*(.895+.211*random(key))*(p.variant?.941:1)
  const fall=-.157+.031*row+.12*(random(key+2)-.5)
  const tip=offset(root,l*Math.cos(angle),fall,.649*l*Math.sin(angle))
  const knuckle=offset(mix(root,tip,.394),0,.124-.011*row,.034*Math.cos(angle))
  const r=.047-.004*row
  if(!p.level)outlineBranch(p,root,knuckle,tip,r,key)
  else stem(p,[[root,r],[knuckle,r*.62],[tip,.009]],3+p.level,key)
  for(const i of p.level?full:outer){
    const seed=key*691+113*i,hand=i%2?-1:1
    const t=.157+.139*i
    const start=t<.394?mix(root,knuckle,t/.394):mix(knuckle,tip,(t-.394)/.606)
    const yaw=angle+hand*(1.293-1.24*t)+.376*(random(seed)-.5)
    const slope=-.282-.439*random(seed+2)+.034*row
    const reach=(.678-.046*row)*(.927+.225*random(seed+3))*(1.04-.134*t)
    const length=reach*Math.cos(slope)
    const rise=Math.max(.814-start[1],reach*Math.sin(slope))
    const end=offset(start,length*Math.cos(yaw),rise,.706*length*Math.sin(yaw))
    spray(p,start,end,seed,i)
  }
}

function leader(p:Plant,base:V,top:V,reach:number,key:number){
  for(const i of p.level?full:outer){
    const seed=key+51*i,t=i/6,axis=2.39996*i+key
    const start=mix(base,top,.074+.926*t)
    const width=reach*(.931+.135*random(seed))*(1.281-1.18*t)
    const end=offset(start,width*Math.cos(axis),reach*(.086+.873*t),.74*width*Math.sin(axis))
    spray(p,start,end,seed,i)
  }
}

// Seven staggered whorls close around the upper trunk. The wind-broken
// tree also carries an upright secondary crown on the surviving fork.
export function firCrown(p:Plant,trunk:Growth[]){
  const k=p.variant
  if(k){
    const fork:Growth[]=[[trunk[6][0],.047],[[-.482,3.006,.056],.043],
      [[-.341,3.334,.017],.03],[[-.309,3.821,.046],.014]]
    stem(p,fork,[4,6,9][p.level],76)
    leader(p,fork[1][0],fork[2][0],.376,145)
    leader(p,fork[2][0],fork[3][0],.328,158)
  }
  const whorls=[3.117,3.89,4.662,5.491,6.279,7.054,7.867]
  for(let i=0;i<whorls.length;i++){
    const count=i<4?4:3
    for(let j=0;j<count;j++){
      const key=240+17*i+3*j+137*k
      const h=whorls[i]+(random(key+9)-.5)*.318
      const station=Math.floor(h)
      const root=mix(trunk[station][0],trunk[station+1][0],h-station)
      const yaw=j*2*Math.PI/count+i*1.39+.413*k+.326*(random(key+5)-.5)
      bough(p,root,yaw,i,key)
    }
  }
  leader(p,trunk[8][0],trunk[9][0],.456,157+k*11)
}
