import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, Y, add, sub, cross, unit } from '../../vessel/geometry'

export type Pass=0|1|2

// Edge of a planted roof. Hold the same contour at every distance so
// the seat wall, roots, and drain outlets cannot separate on a change.
const colours={
  alpine:   [0x384732,0x516039,0x647447,0x4d633e,0x29382b,0x7a806d,0x485045],
  badlands: [0x77513b,0x966745,0xad8058,0x996a47,0x6c5142,0xb78b65,0x715242],
  ice:      [0x45545a,0x697478,0x889499,0x636f73,0x37444b,0x9faeb0,0x515d5e],
}
const tau=2*Math.PI
const clamp=(x:number)=>Math.max(0,Math.min(x,1))
function random(seed:number) {
  let k=Math.imul(8637127,seed+17)
  return ()=>((k=(Math.imul(k,1664525)+1013904223)|0)>>>0)/4294967296
}

export function cell(w:Works,theme:PortTheme,level:Pass,x:number,z:number,width:number,
                     depth:number,key:number) {
  const g=w.g, col=colours[theme], ice=theme==='ice', dust=theme==='badlands'
  const n=Math.ceil(width/4.5)+2
  const half=depth*.5-.27, edge=width*.5-.25
  const r=random(key), phase=tau*r(), k=(r()-.5)*.32, handed=key%2?1:-1
  const lift=(ice?.51:dust?1.11:1.31)*Math.min(1.48,depth*.067)
  const ridge=(f:number)=>.54+.12*Math.cos(tau*f+phase)+k*(f-.5)
  // The bank retains a shallow trough on the sheltered side. Bend this
  // line and both shoulders together. Section widths remain positive.
  function section(i:number) {
    const f=i/n,s=Math.sin(Math.PI*f)
    const end=clamp(Math.min(i,n-i)*.71)
    const ox=x+(2*f-1)*edge
    const bay=(key%5===2?.28:key%3?.14:.04)*(.5+.5*Math.cos(f*8+phase))*s
    const d=half*(.87+.101*end-bay)/(1+.64*Math.abs(ridge(f)-.5))
    const dz=d*(ridge(f)-.5)*.64
    const zz=z+dz
    const h=.24+lift*s*(.7+.3*Math.sin(phase+11*f))
    const top=zz+d*handed*(ridge(f)-.5)*1.17
    const wet=d*handed*.57
    // Across the bed from the weather face to the stone collector.
    const profile:V[]=[
      [ox,.212,zz-handed*d],[ox,h*.54+.108,zz-handed*d*.75],
      [ox,h,top],[ox,.147,zz+wet],[ox,.165,zz+wet*1.21],
      [ox,.214,zz+handed*d],
    ]
    return profile
  }
  const rows=Array.from({length:n+1},(_,i)=>section(i))
  // Interpolate in the same diagonals as the soil mesh. Heights are
  // used for the root clusters and for individual stones at eye height.
  function point(a:number,b:number):V {
    const i=Math.min(n-1,Math.floor(a*n)),u=a*n-i
    const j=Math.min(4,Math.floor(b)),v=b-j
    const l=rows[i],r=rows[i+1]
    function coordinate(q:number) {
      return (1-Math.max(u,v))*l[j][q]+Math.min(u,v)*r[j+1][q]+
        (u>v?(u-v)*r[j][q]:(v-u)*l[j+1][q])
    }
    return [coordinate(0),coordinate(1),coordinate(2)]
  }
  const stain=(c:number,t:number)=>((Math.min(255,Math.round((c>>16)*t))<<16)|
    (Math.min(255,Math.round((c>>8&255)*t))<<8)|Math.min(255,Math.round((c&255)*t)))
  // Shared, continuous shading across each bank. The narrow wet line is
  // softer than the engineered rim. Its fall over the full length of
  // the trench is preserved even on the coarsest model. Stored metres
  // never depend on the world origin of the city or on the viewer.
  const top=key%2?[1,2,1,0,4,2]:[3,1,2,1,4,3],band=ice?104:dust?105:103
  const start=g.pos.length/3
  for(let i=0;i<=n;i++){
    const row=rows[i]
    for(let j=0;j<6;j++){
      const p=row[j]
      const across=sub(row[Math.min(j+1,5)],row[Math.max(0,j-1)])
      const run=sub(rows[Math.min(i+1,n)][j],rows[Math.max(0,i-1)][j])
      const dir=unit(handed>0?cross(across,run):cross(run,across))
      const tilt=unit(add(dir,[0,.49,0]))
      const dye=metal.grit(stain(col[top[j]],.813+.332*r()))
      g.vertex(p,tilt,dye,.5+p[0]/128,-band-p[2]/64)
    }
    if(i===0)continue
    for(let j=0;j<5;j++){
      const k=start+(i-1)*6+j
      if(handed>0)g.idx.push(k,k+6,k+7,k,k+7,k+1)
      else g.idx.push(k,k+7,k+6,k,k+1,k+7)
    }
  }
  // A stitched return to the very bottom edge, integrated drain kerb
  // and a broad enough coping to sit down on. Each course has a reveal.
  function lip(a:V,b:V,side:V) {
    const L=Math.hypot(a[0]-b[0],a[2]-b[2])
    const d=unit(side),thickness=level===0?.18:.196
    // One mitre shared by both neighbours at each change in slope.
    function miter(p:V):V {
      const ex=p[0]===rows[0][0][0]?-1:p[0]===rows[n][0][0]?1:0
      const rim=ex===0?null:rows[ex===1?n:0]
      return [ex,0,!rim?d[2]<0?-1:1:p===rim[0]?-handed:p===rim[5]?handed:0]
    }
    const i=miter(a),j=miter(b)
    const edge=(s:number,h:number,r:number):V=>[
      a[0]+(b[0]-a[0])*s+r*(i[0]+(j[0]-i[0])*s),h,
      a[2]+(b[2]-a[2])*s+r*(i[2]+(j[2]-i[2])*s)]
    const panel=(lo:number,hi:number,y0:number,y1:number,d0:number,d1:number,m:Coating,out:V)=>{
      g.face([edge(lo,y0,d0),edge(hi,y0,d0),edge(hi,y1,d1),edge(lo,y1,d1)],m,out)
    }
    const H=.344
    g.face([[a[0],H,a[2]],[b[0],H,b[2]],b,a],metal.grit(col[6]),[-d[0],0,-d[2]])
    panel(0,1,0,H,thickness,thickness,metal.grit(col[6]),d)
    panel(0,1,H,H,0,thickness,metal.grit(col[5]),Y)
    if(!level)return
    const m=Math.max(1,Math.ceil(L/(level===1?4.9:2.43)))
    for(let j=0;j<m;j++){
      const lo=(j+.013)/m,hi=(j+.987)/m
      const face=metal.grit(stain(col[5],.91+.067*Math.cos(j+key+L)))
      panel(lo,hi,.078,H-.028,thickness+.015,thickness+.015,face,d)
      panel(lo,hi,H-.028,H,thickness+.015,thickness,face,d)
      if(level===2){
        for(const t of [lo,hi]){
          const out:V=[(b[0]-a[0])*(t===hi?1:-1),0,(b[2]-a[2])*(t===hi?1:-1)]
          g.face([edge(t,.078,thickness),edge(t,.078,thickness+.015),
            edge(t,H-.028,thickness+.015),edge(t,H,thickness)],metal.grit(col[6]),out)
        }
        panel(lo,hi,.078,.078,thickness,thickness+.015,metal.grit(col[6]),[0,-1,0])
      }
    }
  }
  for(let i=0;i<n;i++){
    for(const j of [0,5]){
      const a=rows[i][j],b=rows[i+1][j],s=handed*(j?1:-1)
      lip(a,b,[(a[2]-b[2])*s,0,(b[0]-a[0])*s])
    }
  }
  for(const i of [0,n])for(let j=0;j<5;j++)lip(rows[i][j],rows[i][j+1],[i?1:-1,0,0])

  // Broken riprap at the drain, interspersed with larger bedrock on the
  // upwind end. These use the same planted samples at every detail tier.
  function outcrop(p:V,seed:number,s:number,bank:boolean) {
    const draw=random(seed)
    const count=level===2?8:level===1?6:4
    const c0=bank?col[6]:ice?0x515f68:dust?0x81513b:0x4f5448
    const dark=metal.grit(stain(c0,.8)),pale=metal.grit(stain(c0,1.22))
    const foot:V[]=[],crest:V[]=[]
    for(let j=0;j<count;j++){
      const a=(j+.2*draw())*tau/count,dx=s*Math.cos(a),dz=s*Math.sin(a)*.67
      foot.push([p[0]+dx,Math.max(.006,p[1]-s*.48),p[2]+dz])
      crest.push([p[0]+(.34+.48*draw())*dx,p[1]+s*(.13+.27*draw()),p[2]+dz*.64])
    }
    const crown:V=[p[0],p[1]+s*.33,p[2]]
    for(let j=0;j<count;j++){
      const k=(j+1)%count
      const out:V=[foot[j][0]+foot[k][0]-p[0]*2,0,foot[j][2]+foot[k][2]-p[2]*2]
      g.face([foot[j],foot[k],crest[k]],dark,out)
      g.face([foot[j],crest[k],crest[j]],dark,out)
      g.face([crest[j],crest[k],crown],pale,Y)
    }
  }
  for(let i=0;i<(level===0?3:level===1?9:19);i++){
    const x=.08+.84*r(),pos=i%3===0?.83+r()*.42:3.08+r()*.76
    outcrop(point(x,pos),key*97+i,(i<3?.52:.16)*(.48+r()*.73),i%3===0)
  }
  function soil(X:number,Z:number) {
    const a=clamp(.5+(X-x)/(2*edge))
    // Within a cross-section the south coordinate is monotone,
    // including the diagonal separating the two facets of a quad.
    let low=0,high=5
    for(let i=0;i<17;i++){
      const m=(high+low)*.5
      if(handed*(point(a,m)[2]-Z)<0)low=m
      else high=m
    }
    return point(a,(high+low)*.5)[1]
  }
  return {point,soil}
}
