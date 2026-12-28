// Functions are serialized individually into the fixture. No WebGL reads,
// camera changes or traversal on frames already meeting the lens target.
export function visibleTerrain(f,observer){
  const land=f.planetScene,t=land?.auditTiles
  if(!f.low||!t||t.focused&&t.lensReady)return
  const proof={version:1,tested:0,offscreen:0,visible:0,mask:Array(9).fill(0),tiles:[]}
  const reject=reason=>({...proof,reason})
  if(t.covered!==true||land.auditActive!==true||f.mainCamera!==true)return reject('incomplete survey')
  // Never excuse near-field misses. Their eligibility depends on a
  // separate contact lattice and its support across chart boundaries.
  if(!(t.metres>8))return reject('contact detail')
  const {camera,canvas}=f,root=land.ground,patches=land.auditGrid
  if(!root||!root.isEnabled?.()||!(patches instanceof Map)||!patches.size||patches.size!==t.shown)
    return reject('missing displayed grid')
  const w=canvas?.width,h=canvas?.height,v=camera?.getViewMatrix?.().m,p=camera?.getProjectionMatrix?.().m
  const vp=camera?.viewport,origin=root.position
  const finite=Number.isFinite
  if(!Array.isArray(observer)||observer.length!==3||!observer.every(finite)||!origin||
      !Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||!camera||f.scene?.activeCamera!==camera||
      vp?.x!==0||vp.y!==0||vp.width!==1||vp.height!==1||
      v?.length!==16||p?.length!==16||!v.every(finite)||!p.every(finite)||
      v[3]||v[7]||v[11]||v[15]!==1||p[11]!==-1||!(p[0]>0&&p[5]>0)||p[1]||p[3]||p[4]||p[7]||
      Math.abs(p[8])>.1||Math.abs(p[9])>.1||p[12]||p[13]||p[15])
    return reject('unsupported camera')
  const [ex,ey,ez]=observer,ox=origin.x,oy=origin.y,oz=origin.z
  // Check that survey and camera refer to the same translated chart.
  for(let i=0;i<3;i++){
    const offset=v[i]*(ox+ex)+v[4+i]*(oy+ey)+v[8+i]*(oz+ez)+v[12+i]
    if(!(Math.abs(offset)<.25&&Math.abs(Math.hypot(v[i],v[4+i],v[8+i])-1)<.001))
      return reject('mismatched eye')
    const j=(i+1)%3
    if(Math.abs(v[i]*v[j]+v[4+i]*v[4+j]+v[8+i]*v[8+j])>.001)return reject('distorted view')
  }
  // Bounds include the spring endpoints, skirts, contact drop and planetary
  // curvature (land/bounds.ts). Inflate by a metre and two output pixels.
  // Use only separating side planes or a box wholly behind the camera.
  // A near-plane crossing without separation gets the full viewport.
  function project(box,floor){
    const a=box.minimumWorld,b=box.maximumWorld
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
    let l=true,r=true,d=true,u=true,behind=true,cross=false
    for(let k=0;k<8;k++){
      const x=k&1?b.x+1:a.x-1,y=k&2?b.y+1:floor-1,z=k&4?b.z+1:a.z-1
      const depth=-(v[2]*x+v[6]*y+v[10]*z+v[14])
      const X=p[0]*(v[0]*x+v[4]*y+v[8]*z+v[12])-p[8]*depth
      const Y=p[5]*(v[1]*x+v[5]*y+v[9]*z+v[13])-p[9]*depth
      const sx=depth+4*Math.abs(depth)/w,sy=depth+4*Math.abs(depth)/h
      l&&=X< -sx;r&&=X>sx;d&&=Y< -sy;u&&=Y>sy
      if(depth<=0){cross=true;continue}
      behind=false
      const ix=(1+X/depth)*.5*w,iy=(1-Y/depth)*.5*h
      left=Math.min(left,ix);right=Math.max(right,ix)
      top=Math.max(top,iy);bottom=Math.min(bottom,iy)
    }
    if(behind||l||r||d||u)return null
    if(cross)return [0,0,w,h]
    return [Math.max(0,Math.floor(left)-2),Math.max(0,Math.floor(bottom)-2),
      Math.min(w,Math.ceil(right)+2),Math.min(h,Math.ceil(top)+2)]
  }
  // Match the distance-to-box split rule in land/tiles.ts. Include the
  // scheduler's three metre movement tolerance. Bound close levels by the
  // largest valid contact support, so unknown grain can only hold a result.
  function short(n){
    const s=n.size,x=n.x*s,z=n.z*s
    const gap=Math.hypot(Math.max(0,x-ex,ex-x-s),Math.max(0,n.low-ey,ey-n.high),Math.max(0,z-ez,ez-z-s))
    return n.provisional?'provisional':n.level>0?gap<1.9*s+3?'split':null:
      n.level> -2&&gap<=s+3?'contact':null
  }
  function valid(n){
    return n&&Number.isInteger(n.level)&&n.level>=-2&&n.level<=8&&n.size===512*2**n.level&&
      Number.isInteger(n.x)&&Number.isInteger(n.z)&&finite(n.low)&&finite(n.high)&&n.high>=n.low
  }
  let under=0
  for(const [n,patch] of patches){
    const goal=patch?.goal?.tile,mesh=n?.mesh
    if(!valid(n)||patch?.tile!==n||!valid(goal)||!mesh||mesh.parent!==root||mesh.isEnabled?.()!==true||
        mesh.isVisible===false||mesh.visibility===0)
      return reject('inconsistent tile')
    proof.tested++
    const here=Math.floor(ex/n.size)===n.x&&Math.floor(ez/n.size)===n.z
    if(here&&++under>1)return reject('overlapping focus')
    if(here&&n.size!==64*t.metres)return reject('changed focus')
    const reason=short(n)||(goal!==n&&short(goal)?'retreat':null)
    if(!reason)continue
    const info=mesh.getBoundingInfo?.(),box=info?.boundingBox,a=box?.minimumWorld,b=box?.maximumWorld
    const floor=info?.terrainFloor
    const x=n.x*n.size+ox,z=n.z*n.size+oz
    if(!a||!b||![a.x,a.z,b.x,b.y,b.z,floor,patch.low,patch.high].every(finite)||
        Math.max(Math.abs(a.x-x),Math.abs(a.z-z),Math.abs(b.x-x-n.size),Math.abs(b.z-z-n.size))>.25||
        !(floor<=Math.min(patch.low,n.low)+oy+.25&&b.y>=Math.max(patch.high,n.high)+oy-.25))
      return reject('unverified bounds')
    const rect=project(box,floor)
    let pixels=0
    if(!rect)proof.offscreen++
    else{
      const [x0,y0,x1,y1]=rect
      if(!(x1>x0&&y1>y0))return reject('ambiguous clipping')
      proof.visible++
      pixels=(x1-x0)*(y1-y0)
      // 16 by 9 OR-mask of upper bounds, never an affected pixel count.
      const bits=(1<<Math.ceil(16*x1/w))-(1<<Math.floor(16*x0/w))
      for(let j=Math.floor(9*y0/h);j<Math.ceil(9*y1/h);j++)proof.mask[j]|=bits
    }
    proof.tiles.push({x:n.x,z:n.z,level:n.level,under:here,reason,rect,pixels})
  }
  if(under!==1||!proof.tiles.some(row=>row.under))return reject('unexplained focus')
  return proof
}

// A raw miss stays in the recording. Only excuse a split outside the
// current camera when every other displayed shortfall is also outside.
export function terrainExcused(t,p){
  if(t?.covered!==true||!(t.metres>8)||t.lensReady!==false||t.focused!==false||
      p?.version!==1||p.reason!==undefined||p.visible!==0||!Number.isInteger(p.tested)||p.tested<=0||
      !Array.isArray(p.tiles)||!p.tiles.length||p.offscreen!==p.tiles.length||p.tested<p.offscreen||
      !Array.isArray(p.mask)||p.mask.length!==9||!p.mask.every(x=>x===0))return false
  let under=0
  for(const row of p.tiles){
    if(!row||row.rect!==null||row.pixels!==0||row.reason!=='split'||!Number.isInteger(row.level)||
        row.level<1||row.level>8||!Number.isInteger(row.x)||!Number.isInteger(row.z))return false
    if(row.under===true){
      if(8*2**row.level!==t.metres)return false
      under++
    }else if(row.under!==false)return false
  }
  return under===1
}

// auditSun is sampled at the trace submission, before asynchronous
// preparation can change the current web. A partial cache uses blocked()
// for static shadows (light/sunmap.ts and light/passes.ts).
export function sunCache(f){
  const l=f.lumen,s=l?.auditSun
  if(!s?.site)return
  return {version:1,status:f.canvas?.dataset?.shadows,enabled:s.enabled,static:s.static,site:s.site,plane:s.plane,
    tile:s.tile,mapped:s.mapped,root:s.root,share:l.portShare,usable:l.web?.usable}
}
export function directSun(p){
  return !!(p?.version===1&&p.status==='loading'&&p.enabled===true&&p.usable===true&&p.static===true&&
    p.site===true&&p.plane===true&&p.mapped===false&&p.share===1&&Number.isInteger(p.root)&&p.root>=0&&
    Number.isInteger(p.tile)&&p.tile>0&&p.tile<32)
}
