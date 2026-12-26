import type { Mesh } from '@babylonjs/core/Meshes/mesh'

type Envelope = Pick<Mesh, 'getVerticesData' | 'getIndices' | 'setVerticesData'>

/**
 * Encode the real perimeter of a planar Shell quad in the undecaled UVs.
 * A Shell face owns its four vertices and emits a fan with a common first
 * index. Reject larger fans, indexed cylinders and smoothed profiles.
 * Never expose their tessellation edges as seams. One upload per rigid
 * prototype, independent of the number of stories and instanced copies.
 */
export function markReturns(mesh: Envelope) {
  const indices = mesh.getIndices()
  const normals = mesh.getVerticesData('normal')
  const finish = mesh.getVerticesData('uv2')
  const source = mesh.getVerticesData('uv')
  if (!indices || !normals || !finish || !source) return
  let uv: Float32Array | undefined
  for (let i = 0; i < indices.length;) {
    const id = indices[i]
    let end = i + 3
    while (end < indices.length && indices[end] === id) end += 3
    const start = i
    i = end
    if (end - start !== 6) continue
    const u = 2 * id,
      n = 3 * id
    if (source[u] !== -1 || source[u + 1] !== -1) continue
    const kind = finish[u + 1]
    if (
      kind !== 0 &&
      kind !== 5 &&
      kind !== 7 &&
      kind !== 14 &&
      kind !== 15 &&
      kind !== 19 &&
      kind !== 21 &&
      kind !== 22 &&
      kind !== 24
    )
      continue
    const first = indices[start + 1] === id + 1
    if (
      indices[start + 1] !== id + (first ? 1 : 2) ||
      indices[start + 2] !== id + (first ? 2 : 1) ||
      indices[start + 4] !== id + (first ? 2 : 3) ||
      indices[start + 5] !== id + (first ? 3 : 2)
    )
      continue
    let flat = true
    for (let c = 1; c < 4 && flat; c++) {
      if (source[u + 2 * c] !== -1 || source[u + 2 * c + 1] !== -1 || finish[u + 2 * c + 1] !== kind)
        flat = false
      for (let k = n; k < n + 3; k++)
        if (Math.abs(normals[k] - normals[k + 3 * c]) > 0.0001) flat = false
    }
    if (!flat) continue
    uv ??= new Float32Array(source)
    // Match the signed coordinates already used on large Shell panels.
    uv[u] = -2
    uv[u + 2] = -3
    uv[u + 4] = -3
    uv[u + 6] = -2
    uv[u + 1] = uv[u + 3] = 0
    uv[u + 5] = uv[u + 7] = 1
  }
  if (uv) mesh.setVerticesData('uv', uv)
}

// Convert the signed UV square to normal gradients in metres. Screenspace
// distances alone would make every folded lip thicker as the eye retreats.
// Project the gradient onto the actual face, including bevels and slants.
export const returnsFinish = `
 vec3 rolledEdge=vec3(0.);
 vec2 patchUV=vec2(-panelUV.x-2.,panelUV.y);
 vec2 u=dFdx(patchUV),w=dFdy(patchUV);
 float determinant=dot(side,-dFdx(eye));
 if(panelUV.x< -1.5&&aa<.035){
   vec3 gx=side*u.x+up*w.x,gy=side*u.y+up*w.y;
   vec2 len=max(vec2(length(gx),length(gy)),vec2(.0000000001));
   vec2 distanceM=max(vec2(0.),min(patchUV,1.-patchUV))*abs(determinant)/len;
   bool alongU=distanceM.x<distanceM.y;
   float edge=min(distanceM.x,distanceM.y);
   float sense=sign(determinant)*(alongU?sign(patchUV.x-.5):sign(patchUV.y-.5));
   vec3 outward=(alongU?gx/len.x:gy/len.y)*sense;
   float radius=type==14?.008:type==24?.003:.0047;
   float bevel=thin(edge,radius,aa)*(1.-smoothstep(.005,.035,aa));
   rolledEdge=outward*bevel*(.73-.132*grit);
   if(type==7){
     // A polycarbonate lamp cover wraps around the emitting strip.
     glow*=1.-.496*bevel;
   }else if(type==21||type==24||type==0||type==15){
     // Paint flakes back at the fold and exposes a brighter substrate.
     float chipped=smoothstep(.602,.921,.71*fineMap.a+.339*wearMap.a);
     float nick=thin(edge,radius*(1.21+2.31*chipped),aa)*chipped;
     float rolled=bevel*(.71+.29*wearMap.a);
     base=mix(base,vec3(.656,.661,.647),sat(.174*rolled+.751*nick));
     rough=mix(rough,.178,rolled);
     gloss=mix(gloss,.816,rolled);
   }
 }
`

// Machined socket recesses and their contact rings are registered against
// the real fasteners. There is no repeated stamp across blank panel faces.
export const socketFinish = `
 if(type==21&&normalModel.z<-.918&&aa<.024){
   vec2 fastener=vec2(1.);
   if(panel){
     fastener=abs(local.xy+vec2(0.,.005))-vec2(1.429,1.615);
   }else if(riser){
     fastener=abs(local.xy)-vec2(.66,1.12);
   }else if(suspended){
     fastener=abs(local.xy)-vec2(.32,.834);
   }else if(gate&&!freight&&local.z< -1.16&&local.z> -1.284){
     if(local.x>2.){
       float h=profile.x;
       float closest=h<1.15?.446:h<2.166?1.854:2.478;
       fastener=vec2(abs(local.x-3.98)-1.429,h-closest);
     }else{
       float row=clamp(floor((profile.x-1.11)/.622+.5),0.,4.);
       fastener=vec2(abs(local.x+1.67)-3.24,profile.x-(1.11+.622*row));
     }
   }
   if(dot(fastener,fastener)<.0049){
     vec2 q=abs(fastener);
     float hex=max(q.y,dot(q,vec2(.866025,.5)));
     float recess=thin(hex,.011,aa);
     float rim=thin(hex-.0139,.002,aa);
     float collar=thin(length(q)-.039,.0031,aa);
     base*=1.-.84*recess-.51*collar;
     base+=vec3(.264,.259,.243)*rim;
     gloss*=1.-.89*recess;
     rough=mix(rough,.736,recess);
     relief+=fastener*(8.3*rim-4.1*collar);
   }
 }
`
