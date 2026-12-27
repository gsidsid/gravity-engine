import type { V } from '../../vessel/geometry'
import type { Shelf } from './escarpmentPlan'

function ease(a:number,b:number,x:number) {
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

// Two old fracture planes through the whole lee bank. These distances
// are in the common quarry frame. The same cleft continues on either
// side of an avalanche chute, regardless of which bed owns the vertex.
function strike(x:number,z:number) {
  return .614*x-.789*z + 13.7*Math.sin(.021*x+.013*z) + 4.6*Math.sin(.042*z-.029*x)
}
function joint(x:number,z:number) {
  return .862*x+.507*z + 8.3*Math.cos(.021*x-.027*z)
}

// The surveyed top is the watershed. Ray index is deliberately absent
// from the snow surface. Two scoured ledges step down to the cold side,
// a much longer packed drift falls across the next exposed joint.
function skyline(last:Shelf,relief:number) {
  const [top,l,r,b,f]=last
  const cx=(l+r)/2,cz=(b+f)/2
  const a=strike(cx,cz),h=joint(cx,cz)
  const c=Math.min(1,Math.hypot(r-l,f-b)/293)
  return (x:number,z:number)=>{
    const u=(x-cx)*2/(r-l),v=(z-cz)*2/(f-b)
    const depth=(strike(x,z)-a)/c,along=(joint(x,z)-h)/c
    const wash=.072*Math.sin(.029*x+.011*z)-.042*Math.sin(.032*z-.013*x)
    const ridge=(u*u+.49*u*v+v*v)*(.329+wash)
    const ledge=.207*ease(22,48,depth)+.184*ease(64,96,depth)
    const drift=.236*ease(14,111,-depth)+.171*ease(39,68,-along)
    return top-relief*Math.min(.989,ridge+ledge+drift)
  }
}

// Work inside the already measured courses. Keep each bearing AND the
// triangles around it. Every cut into the exposed rock is radial towards
// that section's own centre. No outward displacement or new samples.
export function leeBank(rings:V[][],centres:Map<V,[number,number]>,bearing:Set<V>,
  spring:number,rim:number,last:Shelf,relief:number) {
  const n=rings[0].length,top=last[0]
  const fixed=new Set<V>()
  for(let j=0;j<=rim;j++)for(let i=0;i<n;i++)if(bearing.has(rings[j][i])) {
    for(let h=Math.max(0,j-1);h<=j+1;h++)for(let k=-1;k<=1;k++)
      fixed.add(rings[h][(i+k+n)%n])
  }
  const profile=skyline(last,relief)
  const scale=Array<number>(n).fill(1)
  for(let j=1;j<=rim;j++){
    const row=rings[j]
    // A varying talus apron below a split dark band, then a set of
    // oblique scarps. Leave the original base, cut wall and caisson key.
    const radii=row.map(p=>{
      const [cx,cz]=centres.get(p)!
      return Math.hypot(p[0]-cx,p[2]-cz)
    })
    for(let i=0;i<n;i++){
      const p=row[i],[x,y,z]=p
      if(fixed.has(p)||z>=-1767||y<=-736)continue
      const [cx,cz]=centres.get(p)!
      const d=strike(x,z),q=joint(x,z)
      const bed=y-.241*(q+2047)+.078*(d-781)
      const fan=ease(-736,-503,y+45*Math.sin(.021*d))
      const bulge=.46+.29*Math.sin(.017*d+.006*y)+.17*Math.cos(.039*q-.008*y)
      const toe=fan*(23.6*bulge+5.6)*(1-ease(-488,-211,y))
      const lip=11.3*ease(-441,-413,bed)-7.7*ease(-391,-296,bed)
        +8.7*ease(-226,-197,bed)+9.6*ease(19,61,bed)
      const distance=radii[i]
      const a=(k:number)=>radii[(i+k+n)%n]
      const mean=.31*(a(-1)+a(1))+.19*(a(-2)+a(2))
      const crown=ease(top-271,top-58,y)
      const rib=Math.max(0,distance-mean)*(.42+.53*crown)
      const wash=ease(-1767,-1886,z)*ease(-736,-619,y)
      const inset=wash*Math.min(.198,(toe+lip*(1-.77*crown)+rib)/distance)
      p[0]-=(x-cx)*inset
      p[2]-=(z-cz)*inset
      if(j===rim)scale[i]=1-inset
    }
  }

  const cx=(last[1]+last[2])/2,cz=(last[3]+last[4])/2
  for(let i=0;i<n;i++) {
    // Ease the summit course into the scoured rim. Preserve the y order
    // between each pair of contacts even on a very short lee shoulder.
    const p=rings[rim][i]
    const ideal=profile(p[0],p[2])
    if(!fixed.has(p)){
      let k=rim-1
      while(k>spring&&!fixed.has(rings[k][i]))k--
      const base=rings[k][i][1],rise=p[1]-base
      const change=Math.max(-rise*.45,Math.min(rise*.63,ideal-p[1]))
      for(let j=k+1;j<=rim;j++){
        const v=rings[j][i]
        v[1]+=change*(v[1]-base)/rise
      }
    }
    // Shed any residual point-to-point height variation over the outer
    // third. The old spokes therefore do not converge at the peak.
    let start=rim
    if(fixed.has(rings[rim+1][i]))start++
    const outer=rings[start][i]
    const residual=outer[1]-profile(outer[0],outer[2])
    const end=rings.length
    for(let j=start+1;j<end;j++){
      const v=rings[j][i]
      v[0]=cx+(v[0]-cx)*scale[i]
      v[2]=cz+(v[2]-cz)*scale[i]
      const h=profile(v[0],v[2])+residual*ease(.41,1,(end-j)/(end-start))
      const prev=rings[j-1][i][1]
      v[1]=Math.min(top-.023*(end-j),Math.max(prev+.021,h))
    }
  }
}
