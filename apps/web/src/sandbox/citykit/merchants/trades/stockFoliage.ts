import { metal } from '../../../port/metalwork'
import { type Coating, type V, add, cross, dot, mul, sub, unit } from '../../../vessel/geometry'
import { type Rig, pair } from './kit'

const {cos,sin,PI,hypot}=Math
const coat=(a:number,b:number,c:number)=>[metal.grit(a),metal.grit(b),metal.grit(c)] as const
type Pigment=ReturnType<typeof coat>
const fir=coat(0x285844,0x427860,0x548074),leaf=coat(0x3b6b34,0x709145,0x588444)
const winter=coat(0x467877,0x73a88f,0x5b8f8e),silver=coat(0x688766,0xa1af78,0x8d9a62)
const mint=coat(0x598642,0x96b559,0x769442),broad=coat(0x284d28,0x446629,0x588047)
const red=coat(0x862b1c,0xd04728,0x9a3825),blush=coat(0xa54745,0xdb7261,0xb5644b)
const cream=coat(0xe0b988,0xf6dfb4,0xd6bb91),amber=coat(0xc26b28,0xf5a443,0xbd7336)
const stem=metal.grit(0x677638),bark=metal.grit(0x68412d),tip=metal.grit(0xf1b65d)
const bright=metal.grit(0x90af52)

const smallLeaf=[[0,1,2],[1,3,2]]
const fullLeaf=[[0,1,2],[1,3,4],[1,4,2],[3,5,4]]

// Folded leaves and petals retain independent matte undersides. Use the
// same local relief on both hands of the lease. Each side of the keel
// has its own normal and the tip curls toward the nearest grow light.
function lamina(b:Rig,o:V,d:V,width:number,curve:number,roll:number,dye:Pigment,
  shape:'blade'|'heart'|'fan'|'bud'='blade',small=false){
  const {t,at}=b
  const span=hypot(d[0],d[1])||1
  const sx=-d[1]/span,sy=d[0]/span
  const n=!small&&b.fine?2:1
  function point(q:number,offset:number):V{
    const r=sin(q*PI),lantern=curve*r
    const angle=roll+.47*(q-.5)+.29*Math.sign(offset)
    const t=offset*cos(angle)
    return at(o[0]+d[0]*q+t*sx,o[1]+d[1]*q+lantern+t*sy,
      o[2]+d[2]*q+.031*r*span+offset*sin(angle))
  }
  // Share the inside edges of each half independently. Keep the crease
  // down the keel, the underside colour and any sharp folds at the tip.
  const base=at(...o),tip=at(...add(o,d))
  function half(points:V[],paint:Coating){
    const faces=n===1?smallLeaf:fullLeaf
    const sums:V[]=[],normals:V[]=[],indices:number[]=[]
    for(const [a,c,d] of faces){
      const normal=unit(cross(sub(points[c],points[a]),sub(points[d],points[a])))
      normals.push(normal)
      sums[a]=sums[a]?add(sums[a],normal):normal
      sums[c]=sums[c]?add(sums[c],normal):normal
      sums[d]=sums[d]?add(sums[d],normal):normal
    }
    const smooth=sums.map(unit)
    for(let j=0;j<faces.length;j++){
      const face=normals[j],direct=face[2]>0
      const a=corner(faces[j][0]),c=corner(faces[j][1]),d=corner(faces[j][2])
      t.idx.push(a,d,c,a+1,c+1,d+1)
      function corner(i:number){
        // Hard reversals need separate vertices even at a common point.
        // Never mix two sides of a curled leaf into a single pigment.
        const mean=smooth[i],share=dot(face,mean)>.79&&(mean[2]>0)===direct
        if(share&&indices[i]!==undefined)return indices[i]
        const v=share?mean:face
        const k=t.vertex(points[i],v,direct?paint:dye[2])
        t.vertex(points[i],mul(v,-1),direct?dye[2]:paint)
        if(share)indices[i]=k
        return k
      }
    }
  }
  const left=[base],right=[base]
  for(let i=0;i<n;i++){
    const q=n===1?shape==='fan'?.68:.47:shape==='fan'?.371+i*.431:
      shape==='heart'?.219+i*.326:shape==='bud'?.31+i*.466:.327+i*.341
    const reach=shape==='fan'?i===0&&n>1?.649:1:
      shape==='heart'?i===1?.811:1:shape==='bud'?i===0&&n>1?.592:1:i===0?1:.728
    const mid=point(q,0)
    left.push(mid,point(q,-width*reach))
    right.push(mid,point(q,width*reach))
  }
  left.push(tip);right.push(tip)
  half(left,dye[0])
  half(right,dye[1])
}

function crown(b:Rig,p:V,r:number,seed:number,hot=false){
  const phase=seed*2.396
  const count=hot?6:5
  for(let i=0;i<count;i++){
    const a=phase+i*(2*PI/count)
    const scale=r*(1.011+.156*sin(a*.712))
    lamina(b,p,[scale*cos(a),scale*sin(a),r*(.382+.148*cos(a*3))],r*(hot?.245:.41),
      .03*r,.15*sin(a),hot?i%2?red:amber:b.ice?i===0?blush:cream:i===0?cream:blush,'bud',true)
  }
  b.rod(tip,[p[0],p[1],p[2]-.011],[p[0],p[1]+.003,p[2]+r*.391],r*.19,7,r*.116)
}

// Broad, waxy leaves sit in spiral whorls low on the cane. The flower
// stems are individually forked. Frost's ivory sepals hang from a long
// arch while Range has shorter pink and cream rhododendron sprays.
function spray(b:Rig,root:V,h:number,seed:number,hero:boolean){
  const {rod,ice,fine}=b
  const sign=seed%2?-1:1
  const phase=seed*.719
  let at=root
  const n=hero?6:4
  for(let j=0;j<n;j++){
    const q=(j+1)/n
    const dx=(ice?.209:.102)*sign*h*q*q+.049*sin(phase+j*.816)
    const node:V=[root[0]+dx,root[1]+h*q*.854,root[2]+.03*cos(j+phase)]
    rod(j<2&&!ice?bark:stem,at,node,.029-.015*q,7,.021-.012*q)
    const k=(hero?3:2)+(fine&&j===0?1:0)
    for(let r=0;r<k;r++){
      const a=phase+r*2.383+j*2.217
      const radius=h*(.387-.169*q)*(.84+.166*cos(a+.853))
      const d:V=[radius*cos(a),radius*(.223+.521*sin(a*1.611)),.117*sin(a)]
      const paint=ice?r===0?fir:winter:r%2?leaf:broad
      lamina(b,node,d,Math.min(.106,radius*(ice?.227:.273)),radius*.32,.445*sin(a),paint,
        ice?'blade':'heart')
    }
    if(j===n-1||hero&&j===n-2){
      const stems=j===n-1?3:2
      for(let i=0;i<stems;i++){
        const a=phase*.396+i*2.22+j*.86
        const end:V=[node[0]+h*.118*cos(a),node[1]+h*(.061+.092*sin(a)),node[2]+.076+.049*cos(a)]
        rod(bright,node,end,.012,6,.006)
        crown(b,end,Math.min(.118,h*(ice?.097:.088)),seed+j*7+i)
      }
    }
    at=node
  }
}

// Copper's water-thrifty crop. Older silver basal leaves bend outward,
// new spears stand up through the centre. Orange bells hang to one
// side of an off-centre stalk and cast a broken silhouette in the glass.
function aloe(b:Rig,o:V,h:number,seed:number,hero:boolean){
  const {rod,fine}=b
  const count=(hero?21:12)+(fine?5:0)
  for(let j=0;j<count;j++){
    const q=(j+.61)/count,a=seed*1.839+j*2.391
    const r=Math.min(.563,h*.529)*(.986-.62*q)
    const y=h*(.146+.507*q+.061*cos(a))
    const d:V=[r*cos(a),y,.172*sin(a)]
    lamina(b,o,d,Math.min(.092,h*.087),h*(.183-.11*q),.479*sin(a),
      j%3===1?silver:q>.61?mint:fir,'blade')
  }
  if(!hero)return
  const s=seed%2?-1:1
  const mid:V=[o[0]+s*.126,h*.613+o[1],o[2]-.015]
  const top:V=[o[0]+s*.201,h*.957+o[1],o[2]+.063]
  rod(stem,o,mid,.021,8,.018)
  rod(bright,mid,top,.019,8,.011)
  for(let j=0;j<(fine?8:5);j++){
    const q=1-j*.093
    const a=seed+j*2.34
    const v=add(mid,mul(sub(top,mid),q))
    const bell:V=[v[0]+.091*cos(a),v[1]-.022-.041*(1-q),v[2]+.061*sin(a)]
    rod(j%2?tip:stem,v,bell,.012,7,.017)
    crown(b,bell,.062-j*.003,seed+j,true)
  }
}

export function specimen(b:Rig,x:number,y:number,z:number,h:number,seed:number,hero:boolean){
  const root:V=[x,y-.038,z]
  if(b.dry)aloe(b,root,h,seed,hero)
  else spray(b,root,h,seed,hero)
}

// Parallel-transport a five-sided section along each fine shoot. Adjacent
// segments meet on the bisector and share a ring. Only the two exposed
// ends of the entire branch need caps.
const pentagon=Array.from({length:5},(_,i)=>[cos(i*.4*PI),sin(i*.4*PI)])
function shoot(b:Rig,points:V[],radius:number,tip:number){
  const {t}=b
  const last=points.length-1
  const path=points.map(p=>b.at(...p))
  const segments=path.slice(1).map((v,i)=>unit(sub(v,path[i])))
  const bottom:V[]=[]
  let u:V=[0,0,1]
  for(let i=0;i<=last;i++){
    const axis=!i?segments[0]:i===last?segments[i-1]:unit(add(segments[i-1],segments[i]))
    const v=unit(cross(axis,u))
    u=cross(v,axis)
    const r=radius+(tip-radius)*i/last
    const k=t.pos.length/3
    const ring:V[]=[]
    for(const [c,s] of pentagon){
      const n=add(mul(u,c),mul(v,s))
      const p=add(path[i],mul(n,r))
      t.vertex(p,n,stem)
      if(!i)bottom.push(p)
      if(i===last)ring.push(p)
    }
    if(i)for(let j=0;j<5;j++){
      const a=k+j,c=k+(j+1)%5
      t.idx.push(a-5,a,c,c,c-5,a-5)
    }
    if(i===last){
      const base=k+5,n=mul(segments[0],-1)
      for(const p of bottom)t.vertex(p,n,stem)
      for(const p of ring)t.vertex(p,axis,stem)
      for(let j=1;j<4;j++)t.idx.push(base,base+j,base+j+1,base+5,base+6+j,base+5+j)
    }
  }
}

// True rachises carry alternating pinnae. Use smaller leaves towards
// the end of each frond and a lighter tip at the unfurling head.
export function fern(b:Rig,x:number,y:number,z:number,w:number,seed:number){
  const count=b.fine?7:5
  for(let j=0;j<4;j++){
    const path:V[]=[[x,y-.023,z]]
    const phi=seed*.74+2.396*j
    const a=(j%2?1:-1)*w*(.635+.304*cos(phi))
    for(let k=1;k<=count;k++){
      const t=k/count
      const node:V=[x+a*t,y+w*(.32*sin(t*PI)+t*(.081+.158*cos(phi))),z+.118*t*sin(phi)]
      path.push(node)
      for(const sign of pair){
        const d:V=[a*.126,sign*(.053+w*.172*(1-t)),.029*sign]
        lamina(b,node,d,.023,.017,phi*.15,b.ice?fir:j===3?mint:leaf,'blade',true)
      }
    }
    shoot(b,path,.008,.006)
  }
}

// A rooted hanging basket. Keep the long vines off the walkable aisle.
export function spilling(b:Rig,x:number,y:number,z:number,seed:number,long:boolean){
  const {fine}=b
  for(let i=0;i<7;i++){
    const angle=2.397*i+seed
    const o:V=[x+.103*cos(angle),y,z+.096*sin(angle)]
    lamina(b,o,[.276*cos(angle),.046+.089*sin(1.6*angle),.09*sin(angle)],.077,.124,
      .428*sin(angle),b.dry?silver:b.ice?winter:leaf,'fan')
  }
  const count=long?8:5
  for(const s of pair){
    const path:V[]=[[x+.104*s,y-.019,z]]
    for(let j=0;j<count;j++){
      const q=(j+1)/count
      const v:V=[x+s*(.219+.093*sin(4*q)+.05*cos(seed+j)),y-q*(long?.877:.324),z+.057*sin(j+.4)]
      path.push(v)
      const a=(j%2?-1:1)*s
      lamina(b,v,[a*.129,-.093,.043],.048,.042,.411*sin(j),b.dry?mint:fir,'heart',true)
      if(fine)lamina(b,v,[-a*.08,-.117,-.056],.041,.024,.27*cos(j),b.dry?silver:leaf,'heart',true)
    }
    shoot(b,path,.006,.005)
  }
}
