import { metal } from '../../port/metalwork'
import { add, cross, dot, mul, sub, unit, Y, type Coating, type V } from '../../vessel/geometry'
import type { Bay } from './courtBay'
import { hands, iron, nickel, seal } from './supportsKit'

export const trayTop=1.188
const burnished=metal.turned(0x9d9c92),satin=metal.satin(0x706b63)

// An indexed band for the pressed return, folds, and the handle of
// the drinking vessel. Each material ends on a true edge of the die.
// Supply the normal field explicitly to carry the light-tube image
// across adjacent facets even on the thermal vinyl.
export function drawBand(r:Bay,m:Coating,rows:V[][],hand=1,wrap=false){
  const t=r.t,n=rows[0].length,last=rows.length-1
  const diff=(a:V,p:V,b:V)=>add(unit(sub(p,a)),unit(sub(b,p)))
  const normals:V[]=[]
  const joint=new Int32Array(rows.length*n)
  for(let i=0;i<=last;i++){
    const a=rows[i===0?i:i-1],u=rows[i],c=rows[i===last?i:i+1]
    for(let j=0;j<n;j++){
      const l=u[j?j-1:wrap?n-1:j],h=u[j<n-1?j+1:wrap?0:j]
      const normal=cross(diff(a[j],u[j],c[j]),diff(l,u[j],h))
      normals.push(mul(unit(normal),hand))
    }
  }
  // At a bend sharper than the fillet, end the gloss on the actual
  // fold. Keep both sides of that crease independently shaded.
  const corner=(i:number,p:V,N:V)=>{
    const smooth=normals[i]
    if(dot(smooth,N)<=.68)return t.vertex(p,N,m)
    // A narrow tip may require both incident triangles to split.
    // Emit the shared vertex on demand so every point belongs to an
    // indexed face when the lamp resolver walks the triangle stream.
    if(!joint[i])joint[i]=t.vertex(p,smooth,m)+1
    return joint[i]-1
  }
  const emit=(a:V,b:V,c:V,i:number,j:number,k:number)=>{
    const N=mul(unit(cross(sub(c,a),sub(b,a))),hand)
    const u=corner(i,a,N),v=corner(j,b,N),w=corner(k,c,N)
    t.idx.push(u,hand>0?v:w,hand>0?w:v)
  }
  for(let i=0;i<last;i++)for(let j=0;j<(wrap?n:n-1);j++){
    const k=(j+1)%n
    const a=rows[i][j],b=rows[i][k],c=rows[i+1][k],d=rows[i+1][j]
    const f=i*n+j,g=i*n+k
    const x=sub(c,a),z=sub(d,b)
    if(dot(x,x)<dot(z,z)){
      emit(a,b,c,f,g,g+n);emit(a,c,d,f,g+n,f+n)
    }else{
      emit(a,b,d,f,g,f+n);emit(b,c,d,g,g+n,f+n)
    }
  }
}

function hem(r:Bay,a:number,z:number){
  const {b,at,t}=r
  const m=b.ice?metal.satin(0x848e94):b.dry?metal.satin(0x826b54):metal.satin(0x777e78)
  const form=(w:number,d:number,y:number,rad:number)=>{
    const row:V[]=[]
    for(const sx of hands)for(const sz of [sx,-sx]){
      // Carry the same direction around all four corner quadrants.
      for(let j=0;j<=4;j++){
        const t=(sx===sz?j:4-j)*Math.PI/8
        row.push(at(a+sx*(w-rad+rad*Math.sin(t)),y,z+sz*(d-rad+rad*Math.cos(t))))
      }
    }
    return row
  }
  const rails=[
    form(.362,.214,1.15275,.029),form(.379,.232,1.156,.037),
    form(.395,.248,1.178,.041),form(.411,.263,1.192,.048),
    form(.415,.267,1.198,.048),form(.414,.267,1.211,.048),
    form(.411,.264,1.215,.047),form(.406,.259,1.216,.045),
    form(.399,.253,1.213,.044),form(.386,.240,1.196,.038),
    form(.377,.228,1.189,.035),form(.37,.221,trayTop,.034),
  ]
  t.face(rails[0],iron,[0,-1,0])
  drawBand(r,iron,rails.slice(0,3),-1,true)
  drawBand(r,b.dry?satin:m,rails.slice(2,5),-1,true)
  drawBand(r,burnished,rails.slice(4,9),-1,true)
  drawBand(r,m,rails.slice(8),-1,true)
  // Leave a genuinely flat working surface under the load. Local
  // light is baked at these vertices, including the four corner radii.
  const deck=(x:number,u:number)=>at(a+x,trayTop,z+u)
  const xs=Array.from({length:13},(_,i)=>.056*(i-6))
  const zs=Array.from({length:9},(_,i)=>.04675*(i-4))
  drawBand(r,m,[-.221,...zs,.221].map(u=>xs.map(x=>deck(x,u))))
  for(const sign of hands){
    drawBand(r,m,zs.map(u=>[deck(sign*.336,u),deck(sign*.37,u)]),sign)
    const end=(v:number,h:number)=>{
      const p=(x:number,y:number)=>at(a+sign*x,y+h,z+v)
      return [p(.394,1.205),p(.401,1.218),p(.407,1.222),p(.416,1.221),
        p(.42,1.215),p(.419,1.202),p(.412,1.198)]
    }
    const grip=[end(-.156,-.011),end(-.139,0),end(.139,0),end(.156,-.011)]
    drawBand(r,b.ice?seal:iron,grip,sign)
    for(const j of [0,3])t.face(grip[j],nickel,[0,0,j?1:-1])
  }
  const rim=rails.at(-1)!
  for(let i=0;i<rim.length;i+=5){
    const p=rim[i]
    t.face([deck(.336*Math.sign(p[0]-r.origin-a),.187*Math.sign(p[2]-z)),...rim.slice(i,i+5)],m,Y)
  }
}

// The rack clears the two end cheeks and contacts the roller crowns
// by 0.25 mm. The clinched end grips wrap under the rolled bead.
export function servingTray(r:Bay,a:number,z:number){
  hem(r,a,z)
}
