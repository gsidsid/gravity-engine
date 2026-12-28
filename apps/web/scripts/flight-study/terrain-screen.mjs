// One ray per 4 × 4 output pixels for opaque work. Track the upper contour
// independently at every output column, before row quantization.
import { quads, spacing, tileIndices } from '../../src/sandbox/land/tile.ts'
import { probeGrid } from '../../src/sandbox/illumination/probeGrid.ts'
import { fall } from '../../src/sandbox/land/curve.ts'

const width=1920, height=1080, sample=4, w=width/sample, h=height/sample
const count=(quads+1)**2
const full=tileIndices().subarray(0,6*quads**2)
const thin=probeGrid(2).subarray(0,-24*quads)
export const topology={full:full.length/3, thin:thin.length/3}
export const pct=(a,q=.95)=>a.length?a.sort((a,b)=>a-b)[Math.ceil(q*a.length)-1]:null
export const angle=(ax,ay,az,bx,by,bz)=>{
  const scale=Math.sqrt((ax*ax+ay*ay+az*az)*(bx*bx+by*by+bz*bz))
  if(!(scale>0))throw Error('Invalid normal')
  return Math.acos(Math.min(1,Math.max(-1,(ax*bx+ay*by+az*bz)/scale)))*180/Math.PI
}

// Eye and curvature origin are the same for all compared surfaces. Camera
// yaw is either +Z or -Z. Ground normals are a diffuse diagnostic only.
function transform(tile,eye) {
  const {x,y,z,fov,sign,pitch}=eye
  const f=height/(2*Math.tan(fov/2)), s=Math.sin(pitch), c=Math.cos(pitch)
  const dx=spacing(tile.level), row=quads+1
  const pos=new Float64Array(count*3)
  for(let k=0;k<count;k++){
    const u=((tile.x*quads+k%row)*dx-x)*sign
    const v=((tile.z*quads+Math.floor(k/row))*dx-z)*sign
    const rise=tile.heights[k]-y-fall(Math.sqrt(u*u+v*v))
    const d=v*c+rise*s
    if(!(d>0))throw Error('Clipped ground needs a more distant camera')
    pos[3*k]=width/2+f*u/d
    pos[3*k+1]=height/2-f*(rise*c-v*s)/d
    pos[3*k+2]=1/d
  }
  return pos
}

export function screen(tiles,eye,reduced=false) {
  const ix=reduced?thin:full
  const skyline=new Float64Array(width).fill(Infinity)
  const depth=new Float64Array(w*h), normale=new Float32Array(w*h*3)
  const reverse=new Float64Array(w*h), back=new Uint8Array(w*h)
  const grids=tiles.map(t=>transform(t,eye))
  let fragments=0, writes=0, reverseWrites=0, backFragments=0, footprint=0, backVisible=0
  function edge(x0,y0,x1,y1) {
    if(x0===x1)return
    const start=Math.max(0,Math.ceil(Math.min(x0,x1)-.5))
    const last=Math.min(width-1,Math.floor(Math.max(x0,x1)-.5))
    for(let x=start;x<=last;x++){
      const y=y0+(y1-y0)*((x+.5-x0)/(x1-x0))
      if(y<skyline[x])skyline[x]=y
    }
  }
  for(let pass=0;pass<2;pass++)for(let q=0;q<tiles.length;q++){
    // Reverse order within each tile only. Never change winding.
    const p=grids[q], normals=tiles[q].normal
    for(let k=0;k<ix.length;k+=3) {
      const i=pass?ix.length-3-k:k
      const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3
      const x0=p[a],x1=p[b],x2=p[c], y0=p[a+1],y1=p[b+1],y2=p[c+1]
      const ux=x1-x0,uy=y1-y0,vx=x2-x0,vy=y2-y0,det=ux*vy-uy*vx
      if(Math.abs(det)<1e-11)continue
      if(!pass){edge(x0,y0,x1,y1);edge(x1,y1,x2,y2);edge(x2,y2,x0,y0)}
      const lo=Math.max(0,Math.ceil(Math.min(x0,x1,x2)/sample-.5))
      const hi=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)/sample-.5))
      const top=Math.max(0,Math.ceil(Math.min(y0,y1,y2)/sample-.5))
      const bottom=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)/sample-.5))
      for(let y=top;y<=bottom;y++)for(let x=lo;x<=hi;x++) {
        const dx=(x+.5)*sample-x0,dy=(y+.5)*sample-y0
        const B=(dx*vy-dy*vx)/det,C=(dy*ux-dx*uy)/det,A=1-B-C
        if(A<0||B<0||C<0)continue
        const aa=A*p[a+2],bb=B*p[b+2],cc=C*p[c+2],d=aa+bb+cc,j=y*w+x
        if(pass){if(d>reverse[j]){reverse[j]=d;reverseWrites++}continue}
        fragments++
        if(det>0)backFragments++
        if(d<=depth[j])continue
        writes++
        depth[j]=d
        back[j]=det>0
        for(let r=0;r<3;r++)normale[3*j+r]=(normals[ix[i]*4+r]*aa+normals[ix[i+1]*4+r]*bb+normals[ix[i+2]*4+r]*cc)/d
      }
    }
  }
  for(let j=0;j<depth.length;j++){
    if(reverse[j]!==depth[j])throw Error('Order changed a depth result')
    if(depth[j])footprint++
    backVisible+=back[j]
  }
  if(!footprint)throw Error('Empty visible terrain')
  const work={footprint,fragments,writes,reverseWrites,backFragments,backVisible,
    samples:w*h,rawLayers:fragments/footprint,depthPasses:writes/footprint,reversePasses:reverseWrites/footprint}
  return {skyline,depth,normale,work}
}

export function compare(a,b){
  const deltas=[], angles=[], distance=[]
  let union=0, changed=0, peak=0, unmatched=0
  for(let x=0;x<width;x++){
    const y=a.skyline[x], other=b.skyline[x]
    if(!(y>=0&&y<height || other>=0&&other<height))continue
    if(!Number.isFinite(y)||!Number.isFinite(other)){unmatched++;continue}
    const error=Math.abs(Math.max(0,Math.min(height,y))-Math.max(0,Math.min(height,other)))
    deltas.push(error)
    peak=Math.max(peak,error)
  }
  for(let i=0;i<a.depth.length;i++){
    if(!a.depth[i]&&!b.depth[i])continue
    union++
    if(!a.depth[i]||!b.depth[i]){changed++;continue}
    const x=a.normale,y=b.normale,j=i*3
    angles.push(angle(x[j],x[j+1],x[j+2],y[j],y[j+1],y[j+2]))
    distance.push(Math.abs(1/a.depth[i]-1/b.depth[i]))
  }
  if(!angles.length)throw Error('No common terrain samples')
  return {mask:changed/union,columns:deltas.length,unmatched,edgeP95:pct(deltas),edgeMax:deltas.length?peak:null,
    normalP95Deg:pct(angles),depthP95m:pct(distance),depthMaxM:distance.at(-1)}
}
