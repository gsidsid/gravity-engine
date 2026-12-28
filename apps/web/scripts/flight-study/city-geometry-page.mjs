// Serialized on a diagnostic page only. Call take(null,f) on a warm frame
// before the first sample. Preserve all geometry and all draw ordering.
export function installCityGeometry() {
  let attached, current, row
  const truth = /[?&]cityTruth=1(?:&|$)/.test(window.location?.search)
  const proxy = /[?&]cityProxy=1(?:&|$)/.test(window.location?.search)
  const watched = new WeakSet(), uncut = new WeakMap()
  const record = (mesh,triangles) => ({key: 'main / '+mesh.name+' / '+String(mesh.material?.name ?? '').slice(0,100), triangles})
  const bend = new WeakMap(), faces = new WeakMap(), bounds = new WeakMap()
  const empty = () => ({ calls: 0, copies: 0, indices: 0, measured: 0, samples: 0,
    outside: 0, crossing: 0, culled: 0, axisCulled: 0, tiny: 0, small: 0, large: 0,
    sharedCull: 0, sharedCalls: 0, indexBytes: 0, checked: 0, violations: 0,
    tested: 0, placementCull: 0, batchCull: 0, batchCalls: 0 })
  function kind(mesh) {
    if (!mesh) return 'unattributed'
    const meta = mesh.metadata ?? {}, n = mesh.name
    if (meta.cityShapes) return 'atlas'
    if (meta.streetWall || /^Urban • street wall /.test(n)) return /\/2(?: • launch facilities)?$/.test(n) ? 'wall2' : 'wall1'
    if (/^Urban • profile /.test(n)) return 'profile'
    if (/^Urban • distant /.test(n)) return 'distant'
    if (/^Urban • (bastion|deck|street |footing|arcade|paving|parapet)/.test(n)) return 'podium'
    if (meta.streetInstances || meta.city || n.startsWith('Urban • ')) return 'street'
    if (n.startsWith('Port • skyline')) return 'outline'
    if (n.includes(' • launch facilities') || n.endsWith(' • close')) return 'terminal'
    if (mesh.material?.name === 'Industrial finishes' || n.endsWith(' • pavement')) return 'industrial'
    return 'other'
  }
  // Count removable triangles for a single shared index sequence, without
  // regrouping an instance or changing the ordering of surviving triangles.
  // A vertical edge (identical xz) preserves its direction under chart bend.
  // Sign bits correspond to local +X, -X, +Z, -Z oriented triangle normals.
  function side(p, idx, i) {
    const a = 3*idx[i], b = 3*idx[i+1], c = 3*idx[i+2]
    const x = p[b]-p[a], y = p[b+1]-p[a+1], z = p[b+2]-p[a+2]
    const u = p[c]-p[a], v = p[c+1]-p[a+1], w = p[c+2]-p[a+2]
    if (x === 0 && u === 0 && (!z || !w || z === w)) {
      const nx = y*w-z*v
      if (Math.abs(nx) > .00001) return nx > 0 ? 1 : 2
    }
    if (z === 0 && w === 0 && (!x || !u || x === u)) {
      const nz = x*v-y*u
      if (Math.abs(nz) > .00001) return nz > 0 ? 4 : 8
    }
    return 0
  }
  function shared(camera, mesh, w, m, p, idx, uv, front, vp, copies, group) {
    if (!front || !m || !uv || !mesh.metadata?.streetInstances || camera?.mode !== 0) return 0
    let counts = faces.get(idx)
    if (!counts) {
      counts = { 1:0, 2:0, 4:0, 8:0, west:Infinity, east:-Infinity, north:Infinity, south:-Infinity }
      for (let i = 0; i < p.length; i += 3) {
        const v = uv[2*i/3+1]
        if (v < -1.87 && v > -3.45) { counts.moves = true; break }
        counts.west = Math.min(counts.west,p[i])
        counts.east = Math.max(counts.east,p[i])
        counts.north = Math.min(counts.north,p[i+2])
        counts.south = Math.max(counts.south,p[i+2])
      }
      if (!counts.moves) for (let i = 0; i < idx.length; i += 3) {
        const bit = side(p,idx,i)
        if (bit) counts[bit] += 3
      }
      faces.set(idx, counts)
    }
    if (counts.moves) return 0
    const d = w[0]*w[10] - w[2]*w[8], eye = camera.globalPosition
    if (!(d > .001 && w[5] > 0) || w[1] || w[4] || w[6] || w[9]) return 0
    const x = ((eye.x-w[12])*w[10]-(eye.z-w[14])*w[8])/d
    const z = ((eye.z-w[14])*w[0]-(eye.x-w[12])*w[2])/d
    // Winding in NDC is the determinant of the three clip X/Y/W rows,
    // times the oriented area viewed from the eye, divided by positive W.
    const sign = front * (vp[0]*(vp[5]*vp[11]-vp[9]*vp[7]) -
      vp[4]*(vp[1]*vp[11]-vp[9]*vp[3]) + vp[8]*(vp[1]*vp[7]-vp[5]*vp[3]))
    if (!(Math.abs(sign) > .0001)) return 0
    let mask = 15
    for (let i = 0; i < copies*16 && mask; i += 16) {
      const det = m[i]*m[i+10] - m[i+2]*m[i+8]
      if (!(det > .001 && m[i+5] > 0) || m[i+1] || m[i+4] || m[i+6] || m[i+9]) return 0
      const u = ((x-m[i+12])*m[i+10]-(z-m[i+14])*m[i+8])/det
      const v = ((z-m[i+14])*m[i]-(x-m[i+12])*m[i+2])/det
      const bx = u > counts.east+2 ? 1 : u < counts.west-2 ? -1 : 0
      const bz = v > counts.south+2 ? 1 : v < counts.north-2 ? -1 : 0
      mask &= (bx ? bx*sign > 0 ? 1 : 2 : 0) | (bz ? bz*sign > 0 ? 4 : 8 : 0)
    }
    let cut = 0
    for (const bit of [1,2,4,8]) if (bit & mask) cut += counts[bit]
    if (cut) {
      group.sharedCull += cut*copies
      group.sharedCalls++
      group.indexBytes += (idx.length-cut)*(p.length/3 >= 65535 ? 4 : 2)
    }
    return mask
  }
  function envelope(data, first, stride, count) {
    let x = Infinity, y = Infinity, z = Infinity, X = -Infinity, Y = -Infinity, Z = -Infinity
    for (let i = first; i < first+count*stride; i += stride) {
      x = Math.min(x, data[i]); X = Math.max(X, data[i])
      y = Math.min(y, data[i+1]); Y = Math.max(Y, data[i+1])
      z = Math.min(z, data[i+2]); Z = Math.max(Z, data[i+2])
    }
    return { x:(x+X)/2, y:(y+Y)/2, z:(z+Z)/2, u:(X-x)/2, v:(Y-y)/2, w:(Z-z)/2 }
  }
  // Use the live jittered main-camera matrix. The broader persistent list
  // remains useful on a small turn. No light, request or cadence changes.
  function placements(mesh, group, w, m, p, uv, curve, vp, copies, count) {
    if (!m || !mesh.metadata?.streetInstances || !uv || w[1] || w[4] || w[6] || w[9]) return
    const texture = mesh.metadata.cityShapes?._texture
    if (mesh.metadata.cityShapes && (!texture || !(texture._bufferView instanceof Float32Array) ||
        texture.width !== 180 || texture._bufferView.length !== 720*texture.height)) return
    const drawings = mesh._userThinInstanceBuffersStorage?.data?.cityDrawing
    if (texture && !(drawings?.length >= copies)) return
    const key = texture ?? p
    let boxes = bounds.get(key)
    if (!boxes) {
      boxes = []
      if (texture) {
        // One row per drawing, including *both* sides of each selectable
        // wall. Unused corners are zero and only enlarge the envelope.
        for (let i = 0; i < texture.height; i++) boxes.push(envelope(texture._bufferView,i*720,8,60))
      } else {
        let rigid = true
        for (let i = 1; i < uv.length; i += 2) if (uv[i] > -3.45 && uv[i] < -1.87) { rigid = false; break }
        if (rigid) boxes.push(envelope(p,0,3,p.length/3))
      }
      bounds.set(key, boxes)
    }
    if (!boxes.length) return
    const sides = row.sides ??= [[1,-1],[1,1],[0,1],[0,-1]].map(([k, sign]) => {
      const x = vp[3]+sign*vp[k], y = vp[7]+sign*vp[k+4], z = vp[11]+sign*vp[k+8]
      const d = vp[15]+sign*vp[k+12], l = Math.hypot(x,y,z)
      return { x:x/l, y:y/l, z:z/l, d:d/l }
    })
    let missed = 0
    for (let j = 0; j < copies; ++j) {
      const b = boxes[texture ? drawings[j] : 0]
      if (!b) return
      const i = j*16
      const x = m[i+12]+m[i]*b.x+m[i+4]*b.y+m[i+8]*b.z
      const y = m[i+13]+m[i+1]*b.x+m[i+5]*b.y+m[i+9]*b.z
      const z = m[i+14]+m[i+2]*b.x+m[i+6]*b.y+m[i+10]*b.z
      const xw = w[12]+w[0]*x+w[8]*z, zw = w[14]+w[2]*x+w[10]*z
      const yw = w[13]+w[5]*y-curve*(xw*xw+zw*zw)
      const u = Math.abs(m[i])*b.u+Math.abs(m[i+4])*b.v+Math.abs(m[i+8])*b.w
      const v = Math.abs(m[i+1])*b.u+Math.abs(m[i+5])*b.v+Math.abs(m[i+9])*b.w
      const t = Math.abs(m[i+2])*b.u+Math.abs(m[i+6])*b.v+Math.abs(m[i+10])*b.w
      const ex = Math.abs(w[0])*u+Math.abs(w[8])*t, ez = Math.abs(w[2])*u+Math.abs(w[10])*t
      const ey = Math.abs(w[5])*v+curve*(ex*(2*Math.abs(xw)+ex)+ez*(2*Math.abs(zw)+ez))
      for (const n of sides) {
        if (n.x*xw+n.y*yw+n.z*zw+n.d < -2-Math.abs(n.x)*ex-Math.abs(n.y)*ey-Math.abs(n.z)*ez) {
          missed++
          break
        }
      }
    }
    group.tested += count*copies
    group.placementCull += count*missed
    if (missed === copies) {
      group.batchCull += count*copies
      group.batchCalls++
      row.reject.push(record(mesh,count*copies/3))
    }
  }
  // Optional falsification screen, never a visibility decision. Only
  // submitted opaque quads may cover a complete cell. Accumulate the
  // farthest corner as a conservative depth then check whole bent boxes.
  // This deliberately leaves holes around edges, openings and windows.
  function occlusion(draws,width,height,profiles) {
    const W=Math.ceil(width/3), H=Math.ceil(height/3), depth=new Float64Array(W*H).fill(Infinity)
    const owner=new Uint32Array(W*H)
    const data={ W,H, passes:0, quads:0, covers:0, cells:0, groups:{} }
    const x=new Float64Array(4), y=new Float64Array(4)
    for (const {p,m,w,idx,start,count,copies,front,curve,vp,opaque} of draws) {
      if(!opaque)continue
      data.passes++
      const corners=new Uint32Array(4)
      for(let i=start;i+5<start+count;i+=3) {
        // Two contiguous oriented triangles sharing one diagonal.
        if(idx[i]!==idx[i+3])continue
        corners[0]=idx[i]
        if(idx[i+2]===idx[i+4]){
          corners[1]=idx[i+1];corners[2]=idx[i+2];corners[3]=idx[i+5]
        }else if(idx[i+1]===idx[i+5]){
          corners[1]=idx[i+4];corners[2]=idx[i+1];corners[3]=idx[i+2]
        }else continue
        i+=3
        data.quads+=copies
        copy:for(let j=0;j<copies*16;j+=16){
          let d=0
          for(let k=0;k<4;k++){
            const a=3*corners[k], u=p[a], v=p[a+1], r=p[a+2]
            const X=m[j+12]+u*m[j]+v*m[j+4]+r*m[j+8], Z=m[j+14]+u*m[j+2]+v*m[j+6]+r*m[j+10]
            const A=w[12]+w[0]*X+w[8]*Z, C=w[14]+w[2]*X+w[10]*Z
            const B=w[13]+w[5]*(m[j+13]+u*m[j+1]+v*m[j+5]+r*m[j+9])-curve*(A*A+C*C)
            const D=vp[3]*A+vp[7]*B+vp[11]*C+vp[15]
            if(!(D>10))continue copy
            x[k]=W*.5*(1+(vp[0]*A+vp[4]*B+vp[8]*C+vp[12])/D)
            y[k]=H*.5*(1+(vp[1]*A+vp[5]*B+vp[9]*C+vp[13])/D)
            d=Math.max(d,D)
          }
          const l=Math.max(0,Math.ceil(Math.min(x[0],x[1],x[2],x[3]))), r=Math.min(W,Math.floor(Math.max(x[0],x[1],x[2],x[3])))
          const b=Math.max(0,Math.ceil(Math.min(y[0],y[1],y[2],y[3]))), t=Math.min(H,Math.floor(Math.max(y[0],y[1],y[2],y[3])))
          if(r<=l||t<=b)continue
          for(let k=0;k<4;k++){
            const n=(k+1)%4, h=(k+2)%4
            if(!(((x[n]-x[k])*(y[h]-y[k])-(y[n]-y[k])*(x[h]-x[k]))*front>0))continue copy
          }
          let useful=false
          for(let v=b;v<t;v++)cell:for(let u=l;u<r;u++){
            const id=v*W+u
            if(depth[id]<=d)continue
            for(let k=0;k<4;k++){
              const n=(k+1)%4, a=front*(y[k]-y[n]), c=front*(x[n]-x[k])
              if(!(a*(u+.5-x[k])+c*(v+.5-y[k])>.55*(Math.abs(a)+Math.abs(c))))continue cell
            }
            if(depth[id]===Infinity)data.cells++
            depth[id]=d
            owner[id]=data.covers+1
            useful=true
          }
          if(useful)data.covers++
        }
      }
    }
    // Rank by cells actually won. This is an oracle, not a selection rule.
    // A shorter list could win more cells than this by covering areas that
    // were attributed to smaller, closer blockers in the full screen.
    const cells=new Uint32Array(data.covers+1), rank=new Uint32Array(cells.length)
    for(const i of owner)if(i)cells[i]++
    Array.from(cells.keys()).sort((a,b)=>cells[b]-cells[a]).forEach((id,k)=>rank[id]=k+1)
    const samples=data.profileEstimate={front:0,noCenter:0,behind:0,remaining:0}
    for(const [l,r,b,t,d,weight,empty] of profiles){
      samples.front+=weight
      if(empty){samples.noCenter+=weight;continue}
      let hit=Infinity
      for(let y=Math.max(b,0);y<Math.min(t,H);y++)for(let x=Math.max(l,0);x<Math.min(r,W);x++)
        hit=Math.min(hit,depth[y*W+x]<d*.998-2?1:0)
      if(hit===1)samples.behind+=weight
      else samples.remaining+=weight
    }
    for(const k in samples)samples[k]=Math.round(samples[k])
    for(const {key,boxes,m,w,drawings,count,copies,curve,vp} of draws){
      const g=data.groups[key]??={tested:0,hidden:0,offscreen:0,complete:0,instances:0,
        top8:0,top32:0,top128:0,pages16:0,pages64:0}
      const visible=new Uint8Array(copies).fill(1)
      let gone=0
      next:for(let j=0;j<copies;j++){
        const box=boxes[drawings?drawings[j]:0], i=16*j
        if(!box)continue
        const X=m[i+12]+m[i]*box.x+m[i+4]*box.y+m[i+8]*box.z
        const Y=m[i+13]+m[i+1]*box.x+m[i+5]*box.y+m[i+9]*box.z
        const Z=m[i+14]+m[i+2]*box.x+m[i+6]*box.y+m[i+10]*box.z
        const A=w[12]+w[0]*X+w[8]*Z,C=w[14]+w[2]*X+w[10]*Z,B=w[13]+w[5]*Y-curve*(A*A+C*C)
        const u=Math.abs(m[i])*box.u+Math.abs(m[i+4])*box.v+Math.abs(m[i+8])*box.w
        const v=Math.abs(m[i+1])*box.u+Math.abs(m[i+5])*box.v+Math.abs(m[i+9])*box.w
        const z=Math.abs(m[i+2])*box.u+Math.abs(m[i+6])*box.v+Math.abs(m[i+10])*box.w
        const dx=Math.abs(w[0])*u+Math.abs(w[8])*z,dz=Math.abs(w[2])*u+Math.abs(w[10])*z
        const dy=Math.abs(w[5])*v+curve*(dx*(2*Math.abs(A)+dx)+dz*(2*Math.abs(C)+dz))
        let d=Infinity,l=W,b=H,r=0,t=0
        for(let k=0;k<8;k++){
          const a=A+(k&1?dx:-dx), h=B+(k&2?dy:-dy), c=C+(k&4?dz:-dz)
          const D=vp[3]*a+vp[7]*h+vp[11]*c+vp[15]
          if(!(D>10))continue next
          const x=W*.5*(1+(vp[0]*a+vp[4]*h+vp[8]*c+vp[12])/D)
          const y=H*.5*(1+(vp[1]*a+vp[5]*h+vp[9]*c+vp[13])/D)
          l=Math.min(l,Math.floor(x-.25)); r=Math.max(r,Math.ceil(x+.25))
          b=Math.min(b,Math.floor(y-.25)); t=Math.max(t,Math.ceil(y+.25))
          d=Math.min(d,D)
        }
        g.tested+=count/3
        if(r<=0||t<=0||b>=H||l>=W){g.offscreen+=count/3;gone++;visible[j]=0;continue}
        let last=0
        for(let y=Math.max(b,0);y<Math.min(t,H);y++)for(let x=Math.max(l,0);x<Math.min(r,W);x++){
          if(!(depth[y*W+x]<d*.998-2))continue next
          last=Math.max(last,rank[owner[y*W+x]])
        }
        if(last<=8)g.top8+=count/3
        if(last<=32)g.top32+=count/3
        if(last<=128)g.top128+=count/3
        visible[j]=0
        g.hidden+=count/3;g.instances++;gone++
      }
      if(gone===copies)g.complete+=count*copies/3
      // Include any offscreen copies on pages with zero possible survivors.
      for(const size of [16,64])for(let i=0;i<copies;i+=size)
        if(!visible.subarray(i,i+size).includes(1))g['pages'+size]+=Math.min(size,copies-i)*count/3
    }
    return data
  }
  // A deterministic stratified sample of actual triangles and live thin
  // instances. All estimates are weighted in index references. Count tiny
  // triangles by longest edge, never by area alone (slender rails matter).
  function inspect(scene, engine, mesh, group, start, count, copies, f) {
    const effect = engine._currentEffect
    if (!effect || mesh.skeleton || mesh.morphTargetManager ||
      mesh.isVerticesDataPresent('motorPhase') || mesh.forcedInstanceCount || count % 3) return
    // A cameraStream (visibility/stream.ts) can rebind a reordered subset
    // just before the draw. Its packed transforms are private to the VAO.
    if (mesh.hasThinInstances && mesh._hasDrawObservers?.()) return
    if (!bend.has(effect)) {
      const source = effect._vertexSourceCodeOverride || effect._vertexSourceCode || ''
      const k = source.match(/#define BEND\s+([0-9.eE+-]+)/)
      bend.set(effect, k && /worldPos\.y\s*-=\s*fall\(/.test(source) ? Number(k[1]) : NaN)
    }
    const curve = bend.get(effect)
    if (!Number.isFinite(curve)) return
    const w = mesh.worldMatrixFromCache?.m, m = mesh.hasThinInstances ? mesh._thinInstanceDataStorage?.matrixData : null
    if (!w || (mesh.hasThinInstances ? !m || m.length < copies*16 : copies !== 1)) return
    const p = mesh.getVerticesData('position'), idx = mesh.getIndices()
    if (!p?.length || !idx || start + count > idx.length) return
    const uv = m && mesh.getVerticesData('uv')
    const vp = scene.getTransformMatrix().m, width = f.canvas.width, height = f.canvas.height
    placements(mesh,group,w,m,p,uv,curve,vp,copies,count)
    const c = engine._depthCullingState, front = c?.cull && c.cullFace === 1029 ?
      c.frontFace === 2305 ? 1 : c.frontFace === 2304 ? -1 : 0 : 0
    if (proxy && m && mesh.metadata?.streetInstances && !w[1] && !w[4] && !w[6] && !w[9]) {
      const texture=mesh.metadata.cityShapes?._texture, boxes=bounds.get(texture ?? p)
      const d=mesh.subMeshes?.[0]?.materialDefines
      if (!uncut.has(effect)) {
        const fs = effect._fragmentSourceCodeOverride || effect._fragmentSourceCode || ''
        uncut.set(effect,!!fs && !/\b(discard|gl_FragDepth\w*|gl_SampleMask\w*)\b/.test(fs))
      }
      if (boxes?.length) row.draws.push({
        key:kind(mesh), boxes, drawings:texture?mesh._userThinInstanceBuffersStorage.data.cityDrawing:null,
        p,idx,start,count,copies,curve,front,m,w:Array.from(w),vp:Array.from(vp),
        opaque:!texture && front && d?.CITY_OPAQUE && d.LUMEN && !d.ALPHATEST && !d.LOGARITHMICDEPTH &&
          !d.CLIPPLANE && c.depthMask && !mesh.material.disableDepthWrite && uncut.get(effect)
      })
    }
    if (mesh.metadata?.cityShapes) return
    const sharedMask = !start && count === idx.length &&
      shared(scene.activeCamera,mesh,w,m,p,idx,uv,front,vp,copies,group)
    const total = count * copies / 3, n = Math.min(total, Math.max(12, Math.min(256, Math.ceil(total / 32))))
    const weight = count * copies / n
    const xs = [], zs = [], a = [], b = []
    for (let j = 0; j < n; j++) {
      // Vary the within-stratum phase to avoid repeatedly sampling the
      // same corner of each modular element or the same side of a box.
      const offset = 3 * Math.floor((j + ((j*131 + 73) % 257 + .5) / 257) * total / n)
      const k = 16*Math.floor(offset/count), i = start + offset%count
      let mask = 31, crosses = false, supported = true, nearest = Infinity
      for (let t = 0; t < 3; t++) {
        const u = idx[i+t]
        if (uv && uv[2*u+1] < -1.87 && uv[2*u+1] > -3.45) { supported = false; break }
        const x = xs[t] = p[u*3], y = p[u*3+1], z = zs[t] = p[u*3+2]
        const X = m ? x*m[k]+y*m[k+4]+z*m[k+8]+m[k+12] : x
        const Y = m ? x*m[k+1]+y*m[k+5]+z*m[k+9]+m[k+13] : y
        const Z = m ? x*m[k+2]+y*m[k+6]+z*m[k+10]+m[k+14] : z
        const h = X*w[0]+Y*w[4]+Z*w[8]+w[12], l = X*w[2]+Y*w[6]+Z*w[10]+w[14]
        const v = X*w[1]+Y*w[5]+Z*w[9]+w[13]-curve*(h*h+l*l)
        const r = h*vp[0]+v*vp[4]+l*vp[8]+vp[12], s = h*vp[1]+v*vp[5]+l*vp[9]+vp[13]
        const d = h*vp[3]+v*vp[7]+l*vp[11]+vp[15]
        if (!Number.isFinite(r+s+d)) { supported = false; break }
        mask &= (r < -d ? 1 : 0) | (r > d ? 2 : 0) | (s < -d ? 4 : 0) | (s > d ? 8 : 0) | (d <= 0 ? 16 : 0)
        if (d <= 0) crosses = true
        nearest=Math.min(nearest,d)
        a[t] = width * .5 * r/d
        b[t] = height * .5 * s/d
      }
      if (!supported) continue
      group.samples++
      group.measured += weight
      if (sharedMask && !mask && !crosses && (sharedMask & side(p,idx,i))) {
        group.checked++
        if (front*((a[1]-a[0])*(b[2]-b[0])-(b[1]-b[0])*(a[2]-a[0])) > .00001) group.violations++
      }
      if (mask) group.outside += weight
      else if (crosses) group.crossing += weight
      else if (front*((a[1]-a[0])*(b[2]-b[0])-(b[1]-b[0])*(a[2]-a[0])) < 0) {
        group.culled += weight
        if (xs[0] === xs[1] && xs[0] === xs[2] || zs[0] === zs[1] && zs[0] === zs[2])
          group.axisCulled += weight
      } else {
        const length = Math.max((a[1]-a[0])**2+(b[1]-b[0])**2, (a[2]-a[1])**2+(b[2]-b[1])**2,
          (a[2]-a[0])**2+(b[2]-b[0])**2)
        group[length < 1 ? 'tiny' : length < 16 ? 'small' : 'large'] += weight
        if(proxy&&group===row.groups.profile){
          const l=Math.min(...a)/width+.5, r=Math.max(...a)/width+.5
          const b0=Math.min(...b)/height+.5, t=Math.max(...b)/height+.5
          const w=f.lumen.targets.w,h=f.lumen.targets.h
          // A projected rectangle narrower than the nearest fragment
          // center cannot contribute now. Do not extrapolate to other
          // temporal phases or use this to justify an asset deletion.
          const empty=Math.ceil(l*w-.51)>Math.floor(r*w-.49)||Math.ceil(b0*h-.51)>Math.floor(t*h-.49)
          const W=Math.ceil(width/3), H=Math.ceil(height/3)
          row.profiles.push([Math.floor(l*W-.25),Math.ceil(r*W+.25),Math.floor(b0*H-.25),
            Math.ceil(t*H+.25),nearest,weight/3,empty])
        }
      }
    }
  }
  function install(f) {
    const { scene, lumen } = f, engine = scene.getEngine()
    let proto = scene.meshes.find(m => m.getClassName() === 'Mesh')
    while (proto && !Object.hasOwn(proto, '_draw')) proto = Object.getPrototypeOf(proto)
    if (!proto) throw Error('No Babylon mesh submission hook')
    scene.onBeforeRenderObservable.add(() => {
      row = { indices: 0, groups: {}, top: new Map(), reject: [] }
      if(proxy){row.draws=[];row.profiles=[]}
      // Leave all draws on in the truth arm. Ask the actual production
      // method to identify the draws, then verify their passing samples.
      if (!truth) return
      row.truth = { tested:0, retained:[], reject:[] }
      row.rejected = new Set()
      row.restored = new Set()
      for (const mesh of scene.meshes) {
        if (!mesh.metadata?.streetInstances || mesh.alwaysSelectAsActiveMesh ||
            !Object.hasOwn(mesh,'isInFrustum') || watched.has(mesh)) continue
        watched.add(mesh)
        const test = mesh.isInFrustum
        mesh.isInFrustum = function (...args) {
          const show = test.apply(this,args)
          if (!row || args[0] !== scene.frustumPlanes) return show
          row.truth.tested++
          if (!show) row.rejected.add(this)
          return true
        }
      }
    })
    const draw = proto._draw
    proto._draw = function (...args) {
      const prior = current
      current = this
      try { return draw.apply(this,args) } finally { current = prior }
    }
    for (const method of ['drawElementsType', 'drawArraysType']) {
      const original = engine[method]
      engine[method] = function (mode, start, count, instances) {
        if (row && lumen.targets?.main && engine._currentRenderTarget === lumen.targets.main && !scene.metadata?.portCapture &&
            scene.activeCamera?.renderPassId === engine.currentRenderPassId && count > 0) {
          const copies = instances || 1, indices = count*copies, key = kind(current)
          const group = row.groups[key] ??= empty()
          group.calls++
          group.copies += copies
          group.indices += indices
          row.indices += indices
          if (current && key !== 'other') {
            const name = current.name
            row.top.set(name,(row.top.get(name) ?? 0) + indices)
            if (row.rejected?.has(current)) {
              row.restored.add(current)
              row.truth.reject.push(record(current,indices/3))
            }
            if (mode === 0 && method === 'drawElementsType') inspect(scene, engine, current, group, start, count, copies, f)
          }
        }
        return original.apply(this, arguments)
      }
    }
    attached = scene
  }
  window.__cityGeometry = { take(frame, f) {
    if (!attached) install(f)
    if (f.scene !== attached) throw Error('City geometry scene changed')
    const previous = row
    row = undefined
    if (frame == null) return null
    if (!previous?.indices) throw Error('Missing main-camera workload. Call take(null,f) during warmup.')
    if(proxy){
      previous.proxy=occlusion(previous.draws,f.canvas.width,f.canvas.height,previous.profiles)
      delete previous.draws
      delete previous.profiles
    }
    if (truth) {
      previous.truth.missing = Array.from(previous.rejected).filter(m=>!previous.restored.has(m)).map(m=>m.name)
      const actual = new Set(previous.truth.reject.map(r=>r.key))
      previous.truth.retained = previous.reject.filter(r=>!actual.has(r.key))
      delete previous.rejected
      delete previous.restored
    }
    for (const group of Object.values(previous.groups))
      for (const k of Object.keys(group)) group[k] = Math.round(group[k])
    delete previous.sides
    previous.top = Array.from(previous.top.entries()).sort((a,b) => b[1]-a[1]).slice(0,12)
    return previous
  } }
}
