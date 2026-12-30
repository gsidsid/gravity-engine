// Hosted Node 24. Physical support and the actual street sightlines at
// the two scales which carry the lantern. Do not need GPU state here.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { buildingWorks }=await library('fabric/surfaces.ts')
const { address }=await library('../urban/fronts/site.ts')
const { passage }=await library('../urban/fronts/passage.ts')
const { arcade,arcadeSeat }=await library('fitout/supports.ts')
const { passageBeam }=await library('fitout/soffitPassage.ts')
const { blade }=await library('fitout/skylineStreet.ts')
const { ticketBlade }=await library('fitout/ticketBlade.ts')
const { Kindling,EMBER }=await library('../light/embers.ts')
const { cross,sub,dot }=await library('../vessel/geometry.ts')
const point=(p,j)=>p.slice(3*j,3*j+3)
const eyes=[[-15.1060818,1.65,25.715],[-9.491,1.68,24.146],[-30.976,1.66,25.768],[.17,1.66,24.406]]
let sightlines=0
function clear(g,eye,targets,accept){
  const rays=targets.map(q=>sub(q,eye))
  const min=eye.map((x,k)=>Math.min(x,...targets.map(p=>p[k])))
  const max=eye.map((x,k)=>Math.max(x,...targets.map(p=>p[k])))
  const {idx,pos}=g
  sightlines+=rays.length
  for(let i=0;i<idx.length;i+=3){
    if(!accept(idx[i]))continue
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    let outside=false
    for(let k=0;k<3;k++){
      if(Math.min(pos[a+k],pos[b+k],pos[c+k])>max[k]||Math.max(pos[a+k],pos[b+k],pos[c+k])<min[k]){
        outside=true
        break
      }
    }
    if(outside)continue
    const p=point(pos,idx[i])
    const ab=sub(point(pos,idx[i+1]),p),ac=sub(point(pos,idx[i+2]),p)
    const v=sub(eye,p),q=cross(v,ab)
    for(const ray of rays){
      const h=cross(ray,ac),det=dot(ab,h)
      if(Math.abs(det)<1e-9)continue
      const u=dot(v,h)/det,w=dot(ray,q)/det
      if(u<0||w<0||u+w>1)continue
      const s=dot(ac,q)/det
      assert(!(s>0&&s<1),'occluded from '+eye+' by '+p+' t='+s)
    }
  }
}
for(const theme of ['alpine','ice','badlands']){
  const site=(w,lod,id=4)=>address(buildingWorks(w,theme),theme,id,lod)
  const no=new Works()
  ticketBlade(site(no,0))
  for(let i=0;i<12;i++)if(i!==4)ticketBlade(site(no,2,i))
  assert.equal(no.g.pos.length,0)
  let previous
  for(const lod of [1,2]){
    const w=new Works(),b=site(w,lod),g=w.g
    const {x}=arcadeSeat(b,-1,false),y=4.824,z=b.v-.766
    ticketBlade(b)
    assert.equal(w.lamps.length,0)
    const {pos,idx,norm,tint}=g,{finish,uv}=g.content()
    const vertices=pos.length/3,triangles=idx.length/3
    assert(triangles>0&&triangles<=(lod===1?1100:1500),theme+' triangles '+triangles)
    assert(vertices<=(lod===1?2300:3100),theme+' vertices '+vertices)
    assert(uv.every(Number.isFinite)&&finish.every(Number.isFinite))
    const panels=new Kindling(4.8)
    for(let j=0;j<vertices;j++){
      const [u,v,d]=point(pos,j)
      assert(u<-4.4&&Math.abs(u-x)<.4&&v>3.75&&v<b.ceiling&&d<b.v&&d>b.front)
      assert(Math.abs(Math.hypot(...point(norm,j))-1)<1e-6,'normal '+j)
    }
    let area=0
    for(let i=0;i<idx.length;i+=3){
      const ids=idx.slice(i,i+3),[a,c,d]=ids.map(j=>point(pos,j))
      const face=cross(sub(c,a),sub(d,a)),size=Math.hypot(...face)
      assert(size>1e-10&&ids.every(j=>dot(face,point(norm,j))<-.6*size),'winding '+i/3)
      const j=idx[i]
      if(finish[j*2+1]!==70)continue
      assert(Math.abs(norm[j*3])>.9999,'glowing side or underside')
      const rgb=tint.slice(j*4,j*4+3)
      assert(size>.00008,'luminaire under the source threshold')
      panels.add(pos,j*3,idx[i+2]*3,idx[i+1]*3,rgb,2150*Math.max(...rgb)**2)
      area+=size*.5
    }
    const cells=panels.take(),cd=[0,0]
    for(let i=0;i<cells.length;i+=EMBER){
      const side=cells[i+8]>0?1:0
      cd[side]+=14600*(1-Math.exp(-cells[i+3]/14600))
    }
    console.log({theme,lod,triangles,vertices,area,cells:cells.length/EMBER,cd})
    assert(cells.length<=4*EMBER&&area<1.15&&cd.every(v=>v>200&&v<1100))
    if(previous)assert.deepEqual(cd,previous,'changed light output between drawings')
    previous=cd
    const mount=new Works(),done=capture(mount),building=site(mount,lod)
    arcade(building,-1,false)
    passageBeam(building,-1)
    const start=mount.g.pos.length/3
    ticketBlade(building)
    const parts=done()
    for(const p of parts)if(p.start>=start)p.method='lantern/'+p.method
    const fights=skins(mount.g,parts).filter(v=>v.includes('lantern/'))
    assert.deepEqual(fights.slice(0,8),[],'coplanar '+fights.slice(0,5))
    const loose=islands(mount.g,parts).filter(group=>group.every(v=>v.start>=start))
    assert.equal(loose.length,0,'floating fittings '+loose.map(group=>group[0].low))

    const installed=new Works(),host=site(installed,lod)
    passage(host)
    const row=installed.g.pos
    const first=row.findIndex((p,i)=>i%3===0&&p===pos[0]&&pos.every((v,j)=>row[i+j]===v))/3
    assert(first>=0,'missing installation')
    const own=j=>j>=first&&j<first+vertices
    for(const eye of eyes){
      const grid=[]
      for(const v of [-.666,.08,.671])for(const u of [-.285,0,.285])
        grid.push([x+.138*Math.sign(eye[0]-x),y+v,z+u])
      clear(installed.g,eye,grid,j=>!own(j))
    }
    const print=blade(host),read=[]
    for(const v of [-.263,0,.263])for(const u of [-.341,0,.341])
      read.push([print.x-.198,print.y+print.d*v,print.z+print.w*u])
    clear(installed.g,eyes[0],read,own)
  }
}
console.log({sightlines})
