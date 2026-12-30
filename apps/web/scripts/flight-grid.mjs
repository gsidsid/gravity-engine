// This diagnostic runs in the recording page. Keep the drawn lattice from
// the submission, not the worker's next goal. The depth fence may arrive
// after the tile has moved or a whole survey has retired.
export function visibleGrids(patches, aperture, radius, grain, audit) {
  if (!patches || !(radius > 0) || !(grain > 0)) return
  const levels = new Map()
  const key = (x,z) => x*8192+z // largest chart has at most 2,048 cells across
  for (const [tile, patch] of patches) {
    const step = 8 * 2 ** tile.level
    if (!levels.has(step)) levels.set(step,new Map())
    // GPU springs update the coefficients, leaving the CPU height array
    // stale until a contact reads it. Snapshot the clock and sample just
    // the needed knots from its immutable endpoints. CPU morphs write in place.
    const spring=patch.spring && {...patch.spring}
    const h=patch.start && !spring ? patch.heights.slice() : patch.heights
    const grid={
      y:spring ? i=>spring.at(i) : i=>h[i], preview:!!tile.provisional,
      split:patches.splitState?.(tile),
    }
    levels.get(step).set(key(tile.x,tile.z),grid)
    audit?.tile(tile.mesh,grid)
  }
  const sizes = [...levels.keys()].sort((a,b)=>a-b)
  const four = Math.min(512,8/(6*grain))
  return function inspect(f, depth, width, height) {
    if (!depth || !f.depthEye) return {unavailable:true}
    const v=f.view, p=f.projection, [east,up,south]=f.depthEye
    const counts={tested:0,short:0,preview:0,hidden:0,contacts:0,offChart:0}
    const rows={}
    let worst,shortGroups,splits
    for(let j=4;j<height;j+=8) for(let i=4;i<width;i+=8){
      const z=depth[j*width+i]
      if(!(z>0 && z<64992))continue // ship, sky, saturated or unknown
      const u=(2*(i+.5)/width-1+p[8])/p[0], d=(1-2*(j+.5)/height+p[9])/p[5]
      const dx=(v[0]*u+v[1]*d-v[2])*z, dy=(v[4]*u+v[5]*d-v[6])*z, dz=(v[8]*u+v[9]*d-v[10])*z
      const x=east+dx, y=up+dy, t=south+dz
      // A separate contact mesh replaces the triangles inside this patch.
      if(aperture && x>=aperture[0] && t>=aperture[1] && x<=aperture[2] && t<=aperture[3]){
        counts.contacts++
        continue
      }
      let grid,step
      for (const size of sizes) {
        grid=levels.get(size).get(key(Math.floor(x/(64*size)),Math.floor(t/(64*size))))
        if(grid){step=size;break}
      }
      if(!grid){counts.offChart++;continue}
      const a=x/step,b=t/step, sx=Math.floor(a),sz=Math.floor(b)
      const A=a-sx,B=b-sz,k=(sx&63)+65*(sz&63),h=grid.y
      const H=A+B<=1 ? h(k)*(1-A-B)+h(k+1)*A+h(k+65)*B :
        h(k+66)*(A+B-1)+h(k+1)*(1-B)+h(k+65)*(1-A)
      // Match the curved rendered triangle, not the flat physics chart.
      // A roof or canopy in front of it cannot prove a ground miss. Allow
      // one depth texel of projection error and half-float quantization.
      const bent=H-((f.eye[0]+dx)**2+(f.eye[2]+dz)**2)/(2*radius)
      const tolerance=.15+z*(.001+2/(p[5]*f.output))
      if(!(Math.abs(bent-y)<=tolerance)){counts.hidden++;continue}
      const r=Math.hypot(dx,dy,dz)
      let required=r<four/2?2:r<four?4:8
      while(r>=required*128*1.9)required*=2
      const row=rows[required]??={tested:0,short:0}
      counts.tested++
      row.tested++
      if(grid.preview)counts.preview++
      if(step<=required && !grid.preview)continue
      counts.short++
      row.short++
      audit?.sample(f,grid,x,t,step,required)
      // A split requires all four siblings. Keep every failing parent
      // from this submission, even when another gap is more severe.
      const span=128*required
      const family=required+':'+Math.floor(x/span)+':'+Math.floor(t/span)
      shortGroups??={}
      shortGroups[family]=(shortGroups[family]??0)+1
      if(grid.split)(splits??={})[family]=grid.split
      if(!worst || step/required>worst.step/worst.required)
        worst={step,required,cell:[i-4,j-4],range:Math.round(r),position:[Math.round(x),Math.round(t)]}
    }
    return {...counts,rows,worst,shortGroups,splits}
  }
}
