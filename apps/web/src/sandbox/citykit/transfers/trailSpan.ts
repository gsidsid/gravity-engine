import type { Capital } from '../../urban/chart'
import { mouth } from '../mobility/doorways'
import type { Link, Position } from '../mobility/interchanges'
import { abutment, bank, footway, galleryPath, seam } from '../mobility/passage'

export type BridgeStud={
  x:number,y:number,z:number,dx:number,dz:number,walk:number,from:number
}

// The final approach is signed from the opposite court towards this one.
// Keep the strip on its original bank when the survey order is reversed.
// No direction plates go onto a rack, cableway, vehicle lane or incline.
export function bridgeApproach(city:Capital,to:number,link:Link,out:BridgeStud[]) {
  const {walk,to:from}=link
  if(walk<0)return
  const row=city.walks[walk]
  const [x,y,z,a,h,b,width,mode]=row
  const first=city.wards[from],last=city.wards[to]
  if(y!==h||first[4]!==y||last[4]!==h)return
  if(first[10]<4||first[10]>=12||last[10]<4||last[10]>=12)return
  const road=footway(mode,width)
  if(!road&&(mode!==1||width<2.7))return

  const p=mouth(city,from,link),q=mouth(city,to,link)
  const back=Math.hypot(x-p[0],z-p[2])>Math.hypot(a-p[0],b-p[2])
  const start:Position=[x,y,z],end:Position=[a,h,b]
  const mid=road?seam(start,end,back?q:p,back?p:q,1):galleryPath(first,last,p,q,width)[1]
  const near=Math.hypot(mid[0]-q[0],mid[2]-q[2])
  const far=Math.hypot(p[0]-mid[0],p[2]-mid[2])
  const dist=near+far
  if(dist<5.4)return

  // Corners of the exact fitSpan diagonal. One direction at a time:
  // the oblique landing can compress even a wide, otherwise clear path.
  const corner=(ward:typeof first,centre:Position)=>{
    const tangent=abutment(ward,centre,false,1)
    const factor=(road?9.8:4.55)/bank
    return [centre[0]+(tangent[0]-centre[0])*factor,centre[2]+(tangent[2]-centre[2])*factor]
  }
  const u=corner(first,back?end:start),v=corner(last,back?start:end)
  const vx=v[0]-u[0],vz=v[1]-u[1],diagonal=Math.hypot(vx,vz)
  if(diagonal<1)return
  const along=(left:Position,center:Position,head:number[],size:number,t:number,sign:number)=>{
    if(size<1||t<.76||t>size-.76)return
    const dx=(mid[0]-left[0])/size,dz=(mid[2]-left[2])/size
    const cross=Math.abs((head[0]-center[0])*dz-(head[1]-center[2])*dx)
    // 221 mm to each side of the press stud. Keep a further 60 mm
    // clear of the tactile strip, including the skew in the end face.
    if(cross<(road?6.54:1.78))return
    const x=left[0]+dx*t,z=left[2]+dz*t
    if(Math.abs((x-u[0])*vz-(z-u[1])*vx)<diagonal*.421)return
    out.push({x,y,z,dx:dx*sign,dz:dz*sign,walk,from})
  }
  // Use the two constant sections in walking order. The narrow triangle
  // can end within metres of the station, so take its own direction.
  for(const s of [2.412,10.724,22.614]){
    if(s>dist*.5-.75)break
    if(s<near)along(q,back?start:end,v,near,s,-1)
    else along(p,back?end:start,u,far,dist-s,1)
  }
}
