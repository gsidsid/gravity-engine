// Serial single-family geometry survey. Example: nice -n 18 node audit.mjs trial 52 56
import {library,Works} from '../terrace/load.mjs'
import {writeFileSync,readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const {stack}=await library('../urban/stacks.ts')
const {roofPlan}=await library('../urban/roofs.ts')
const {address,block}=await library('../urban/stacks/frame.ts')
const {tile}=await library('../port/kit.ts')
const {cross,sub,dot,unit}=await library('../vessel/geometry.ts')
const path=s=>new URL(s+'.json',import.meta.url)
const rnd=v=>Math.round(v*1e5)/1e5
// Clip triangles in three dimensions against the vertical opening above each reserved pad.
// The deck must also support its entire measured footprint in its installed direction.
function pad([x,z,y,u,v,t]) {
  if(t%2) [u,v]=[v,u]
  const x0=x-u-.0999,x1=x+u+.0999,z0=z-v-.0999,z1=z+v+.0999,base=y+.0001
  let hit=0,first,area=0
  function clip(p,i,lim,sign){
    if(!p.length)return p
    const q=[]
    let a=p.at(-1),av=(a[i]-lim)*sign
    for(const b of p){
      const bv=(b[i]-lim)*sign
      if((av>=0)!==(bv>=0)) q.push(a.map((d,k)=>d+(b[k]-d)*av/(av-bv)))
      if(bv>=0) q.push(b)
      a=b;av=bv
    }
    return q
  }
  const crop=(tri,L,R,F,B)=>clip(clip(clip(clip(tri,0,L,1),0,R,-1),2,F,1),2,B,-1)
  return {test(a,b,c,N,idx){
      if(Math.max(a[1],b[1],c[1])<y-.0001||Math.min(a[0],b[0],c[0])>x1||Math.max(a[0],b[0],c[0])<x0||Math.min(a[2],b[2],c[2])>z1||Math.max(a[2],b[2],c[2])<z0)return
      if([a,b,c].every(p=>Math.abs(p[1]-y)<.0001)&&N[1]>.99999){
        const q=crop([a,b,c],x-u,x+u,z-v,z+v)
        for(let i=2;i<q.length;i++) area+=Math.abs(cross(sub(q[i-1],q[0]),sub(q[i],q[0]))[1])*.5
      }
      if(Math.max(a[1],b[1],c[1])<base)return
      const cut=clip(crop([a,b,c],x0,x1,z0,z1),1,base,1)
      if(cut.length){hit++;first??={idx,p:cut[0].map(rnd)}}
    },result(){return {at:[x,y,z],ratio:rnd(area/(4*u*v)),hit,first}}}
}
function inspect(s) {
  const {g:w,index,theme,lod,u,v,height}=s
  const {idx,pos,norm}=w.g
  const pads=roofPlan(index+52).map(pad)
  assert(pos.every(Number.isFinite)&&norm.every(Number.isFinite)&&idx.every(i=>i>=0&&i<pos.length/3))
  const high=[-1e9,-1e9,-1e9],low=[1e9,1e9,1e9]
  let invalid=0,wrong=0,zero=0,worst=-1,tri=0,len=0,first,sharp=0,corner=0,maxAngle=0,masses=0
  for(let i=0;i<pos.length;i+=3){
    if(Math.abs(Math.hypot(norm[i],norm[i+1],norm[i+2])-1)>1e-5)invalid++
    for(let k=0;k<3;k++){low[k]=Math.min(low[k],pos[i+k]);high[k]=Math.max(high[k],pos[i+k])}
  }
  for(const face of w.faces)for(let i=0;i<4;i++)for(let k=0;k<3;k++)
    assert(Math.abs(pos[(face.at+i)*3+k]-face.p[i][k])<.00001,'stale opening survey')
  for(const m of s.masses){
    const b=block(s,m),q=b.ring(b.head)
    masses++
    for(let i=0;i<q.length;i++){
      const before=q[(i+q.length-1)%q.length],now=q[i],after=q[(i+1)%q.length]
      const a=[now[0]-before[0],0,now[1]-before[1]],c=[after[0]-now[0],0,after[1]-now[1]]
      const angle=Math.acos(Math.min(1,dot(unit(a),unit(c))))*180/Math.PI
      assert(cross(a,c)[1]>1e-7,'inverted plan')
      maxAngle=Math.max(maxAngle,angle)
      if(angle>=89.9){corner++;len+=b.head-b.lo}
    }
  }
  for(let i=0;i<idx.length;i+=3) {
    const p=idx[i]*3,q=idx[i+1]*3,r=idx[i+2]*3
    const a=pos.slice(p,p+3),b=pos.slice(q,q+3),c=pos.slice(r,r+3)
    const cr=cross(sub(b,a),sub(c,a)),area=Math.hypot(...cr),N=norm.slice(p,p+3)
    const d=dot(cr,N)/Math.max(area,1e-10)
    worst=Math.max(worst,d)
    if(area<1e-9)zero++
    else if(d>=-.00001)wrong++
    if((area<1e-9||d>=-.00001)&&first===undefined)first={i:i/3,a:a.map(rnd),b:b.map(rnd),c:c.map(rnd),n:N.map(rnd)}
    for(const pad of pads)pad.test(a,b,c,N,i/3)
    tri++
  }
  const opening=pads.map(p=>p.result()),hit=opening.filter(p=>p.hit||Math.abs(p.ratio-1)>1e-5)
  const outside=Math.max(...[low[0]*-1-u,high[0]-u,low[2]*-1-v,high[2]-v,high[1]-height,-low[1]])
  return {family:index+52,theme,lod,tri,verts:pos.length/3,outside:rnd(outside),ceiling:rnd(height-high[1]),masses,corner,len:rnd(len),maxAngle:rnd(maxAngle),invalid,wrong,zero,worst:rnd(worst),first,panels:w.faces.length,pads:opening.length,hit}
}
const [tag='trial',...names]=process.argv.slice(2)
const themes=process.env.THEME?.split(',')??['alpine','ice','badlands']
for(const n of names){
  const index=Number(n)-52,rows=[]
  for(const theme of themes){
    const cuts=[]
    for(const lod of [0,1,2]){
      const w=new Works()
      stack(w,theme,index,lod)
      const s=address(w,theme,index,lod)
      const audit=inspect(s)
      rows.push(audit)
    }
  }
  const trouble=new Set()
  for(const r of rows) {
   if(r.invalid||r.zero||r.wrong||r.outside>.001||r.ceiling>.001)trouble.add(JSON.stringify([r.theme,r.lod,r.invalid,r.zero,r.wrong,r.outside,r.ceiling,r.first]))
   for(const h of r.hit)trouble.add(JSON.stringify([h.at[1],h.ratio,...h.first?.p.map(r=>Number(r.toFixed(2)))??[]]))
  }
  console.log(n,'issues',trouble.size,[...trouble].slice(0,3).join(' '))
}
