import { type V, type Coating, Y, Z, sub, unit, cross, mul, add } from '../../vessel/geometry'
import { type Bench, sides, coal, tin } from './craft.ts'
import { ash, blueing, bolt, iron, nickel } from './fabrication.ts'
import { skin, strand } from './tailor.ts'

export function bay(width:number,depth:number){
  return {width,depth,u:width/2-.246,front:depth/2-.133,back:-depth/2+.193}
}
export type Bay=ReturnType<typeof bay>
export type Point=[x:number,y:number]

// An inclined plank or sheet spanning the width in the XY plane. The side
// bearing stays parallel to Z even for an upright or very steep panel.
export function plank({g}:Bench,stock:Coating,a:Point,b:Point,z:number,t:number,d:number,edge=0){
  const axis=unit([b[0]-a[0],b[1]-a[1],0])
  g.box(stock,[(a[0]+b[0])*.5,(a[1]+b[1])*.5,z],[Math.hypot(b[0]-a[0],b[1]-a[1]),t,d],edge,[axis,cross(Z,axis),Z])
}

// Constant-width folded ribs. A mitre has one outside station shared by
// the two sheets, so the fold is watertight at any pitch.
export function arch(b:Bench,stock:Coating,points:Point[],z:number,t:number,depth:number){
  const normals=points.slice(1).map(([x,y],i)=>unit([points[i][1]-y,x-points[i][0],0]))
  const cut=points.map(([x,y],i)=>{
    const a=normals[i-1]??normals[0],c=normals[i]??normals[i-1]
    const shift=mul(add(a,c),.5*t/(1+a[0]*c[0]+a[1]*c[1]))
    return (q:number,s:number):V=>[x+shift[0]*q,y+shift[1]*q,z+depth*.5*s]
  })
  for(const [i,normal] of normals.entries()){
    const a=cut[i],c=cut[i+1]
    for(const s of sides){
      b.g.face([a(s,-1),a(s,1),c(s,1),c(s,-1)],stock,mul(normal,s))
      b.g.face([a(-1,s),a(1,s),c(1,s),c(-1,s)],stock,mul(Z,s))
    }
  }
  for(const s of sides){
    const i=s<0?0:cut.length-1,a=cut[i],n=normals[s<0?0:i-1]
    b.g.face([a(-1,-1),a(1,-1),a(1,1),a(-1,1)],stock,[n[1]*s,-n[0]*s,0])
  }
}

// Close a gable with a single convex sheet. The material has real thickness,
// including on the inside of an open roof seen from the service connection.
export function endWall({g}:Bench,stock:Coating,p:Point[],z:number,d:number){
  const c=p.reduce(([x,y],[a,b])=>[x+a/p.length,y+b/p.length],[0,0])
  const plane=(s:number):V[]=>p.map(([x,y])=>[x,y,z+s*d/2])
  const a=plane(-1),b=plane(1)
  g.face(a,stock,[0,0,-1])
  g.face(b,stock,Z)
  for(let i=0;i<p.length;i++){
    const j=(i+1)%p.length
    g.face([a[i],a[j],b[j],b[i]],stock,[(a[i][0]+a[j][0])/2-c[0],(a[i][1]+a[j][1])/2-c[1],0])
  }
}

// Stretched roof cloth. Both sides and the cut edges are closed, with a
// differing weft below. The perimeter cord runs through sewn end sleeves.
export function clothRoof(b:Bench,warp:(u:number,t:number)=>V,cloth:Coating,lining:Coating,cord:Coating,across=16){
  const n=b.fine?across:8,d=b.fine?15:5
  const rows=Array.from({length:d+1},(_,i)=>Array.from({length:n+1},(_,j)=>warp(j/n,i/d)))
  const under=rows.map(row=>row.map(([x,y,z]):V=>[x,y-.016,z]))
  skin(b,cloth,rows.map(row=>[...row].reverse()),false)
  skin(b,lining,under,false)
  for(const s of sides){
    const j=s<0?0:n,i=s<0?0:d
    skin(b,lining,s<0?[rows[i],under[i]]:[under[i],rows[i]],false)
    const edge=rows.map((row,k)=>[row[j],under[k][j]])
    skin(b,lining,s<0?edge:edge.reverse(),false)
    strand(b,cord,rows[i],.014,7)
    strand(b,cord,rows.map(row=>row[j]),.012,7)
  }
  if(b.fine)for(let j=3;j<n;j+=3){
    const hem=rows.map(row=>row[j])
    strand(b,cord,hem,.005,6)
  }
}

export function workshopDeck(b:Bench,{u,front,back}:Bay){
  const {g,w,m,fine}=b
  const end=front-.351
  // A service chase for pendants and order slips, only 115 mm high. The
  // actual climate envelope is built above it by the individual shops.
  const z=(back+end)*.5
  g.box(blueing,[0,2.808,z],[2*u+.049,.097,end-back],.027)
  g.box(iron,[0,2.765,back+.118],[2*u+.096,.083,.281],.013)
  if(fine)for(const s of sides){
    g.box(ash,[s*u*.632,2.761,z],[.036,.051,end-back-.094])
    g.pipe(tin,[s*u*.634,2.734,back+.146],[s*u*.634,2.734,end-.119],.011,8)
  }
  for(const s of sides){
    const x=s*u*.496
    g.box(coal,[x,2.761,-.111],[u*.771,.049,.176],.011)
    g.box(nickel,[x,2.743,-.111],[u*.744,.037,.15],.008)
    g.box(m.glow,[x,2.722,-.111],[u*.689,.028,.116],.008)
    if(fine)for(let j=-3;j<=3;j++)g.box(m.frame,[x+j*u*.096,2.716,-.111],[.011,.036,.161])
    w.lamp([x,2.685,-.109],0xffdba9,1.642,-.652)
  }
}

// Pivoted roof arm. Parallel return plates, bearing and cap are concentric.
export function hanger(b:Bench,a:V,c:V,stock:Coating=iron){
  const {g,n}=b
  const turn=unit(sub(c,a))
  g.beam(stock,a,c,.064,.081,.008)
  for(const p of [a,c]){
    g.pipe(blueing,add(p,mul(Z,-.059)),add(p,mul(Z,.059)),.073,n)
    g.pipe(nickel,add(p,mul(Z,.049)),add(p,mul(Z,.076)),.053,n)
    bolt(b,add(p,mul(Z,.076)),.041)
  }
  if(b.fine)g.pipe(tin,add(add(a,mul(turn,.031)),mul(Y,.039)),add(add(c,mul(turn,-.031)),mul(Y,.039)),.012,8)
}

// Half-elliptical, usable as both a pressure hoop and a glazed transom.
export function bow(cx:number,y:number,w:number,h:number,count:number){
  return Array.from({length:count+1},(_,j):Point=>{
    const a=Math.PI*(1-j/count)
    return [cx+w*Math.cos(a),y+h*Math.sin(a)]
  })
}

