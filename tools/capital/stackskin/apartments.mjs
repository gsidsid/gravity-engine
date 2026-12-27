// Node 24, no GPU. All issued residential walls of f52..67, each in isolation.
// node tools/capital/stackskin/apartments.mjs [alpine|ice|badlands]
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins, meet } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { address, block, face } = await library('../urban/stacks/frame.ts')
const { elevation } = await library('../urban/stacks/elevation.ts')
const { buildingWorks } = await library('fabric/surfaces.ts')
const { tile } = await library('../port/kit.ts')
const issues = new Map()
function problem(k, tag, ...args) {
  const count = (issues.get(k) || 0) + 1
  issues.set(k, count)
  if (count <= 5) console.log(k, tag, ...args)
  process.exitCode = 1
}

function plane(x, y) {
  return {x, y, x0:Math.min(...x), x1:Math.max(...x), y0:Math.min(...y), y1:Math.max(...y)}
}
function audit(w, f, parts, rec, tag) {
  const { idx, pos, norm } = w.g
  const { u, v } = f.site
  const [x,,z] = f.point(0,0)
  const station = (a,b) => (a-x)*f.right[0] + (b-z)*f.right[2]
  const sheet = w.faces.filter(o=>o.id===tile.windows)
  const holes = []
  let area = 0
  for (const o of sheet) {
    const [a,b,c,d]=o.p
    const l=station(a[0],a[2]),r=station(b[0],b[2])
    const h=a[1],y=d[1]
    if (Math.abs(a[1]-b[1])+Math.abs(c[1]-d[1])+Math.abs(a[0]-d[0])+Math.abs(a[2]-d[2])+
        Math.abs(o.normal[1]) > .0001) problem('lean', tag, o.p)
    if (r-l<1.2 || h-y<1.4) problem('sliver',tag,r-l,h-y)
    for(let i=0;i<4;++i)for(let k=0;k<3;++k)
      if (Math.abs(pos[(o.at+i)*3+k]-o.p[i][k])>1e-6) problem('survey',tag,o.at)
    const L=l+.014,R=r-.014,Y=y+.014,H=h-.014
    const box=[plane([L,R,L],[Y,Y,H]),plane([R,L,R],[H,H,Y])]
    holes.push({cx:(l+r)/2,cy:(h+y)/2,w:r-l,h:h-y,at:o.at,box})
    area+=(r-l)*(h-y)
    rec.narrowest=Math.min(rec.narrowest,r-l)
  }
  if(!sheet.length)problem('blank',tag)
  for (const p of parts) {
    if(p.low[0]<-u-.0001||p.high[0]>u+.0001||p.low[2]<-v-.0001||p.high[2]>v+.0001||
       p.low[1]<f.lo-.0001||p.high[1]>f.head+.0001)problem('bounds',tag,p.low,p.high)
  }
  for(let j=0;j<idx.length;j+=3){
    const [a,b,c]=idx.slice(j,j+3).map(k=>k*3)
    const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2]
    const X=pos[c]-pos[a],Y=pos[c+1]-pos[a+1],Z=pos[c+2]-pos[a+2]
    const i=y*Z-z*Y,k=z*X-x*Z,l=x*Y-y*X
    const len=Math.hypot(i,k,l),wind=(i*norm[a]+k*norm[a+1]+l*norm[a+2])/len
    if(!(len>1e-8 && wind<-.94))problem('winding',tag,j/3,len,wind)
    const rise=Math.max(Math.abs(y),Math.abs(Y),Math.abs(Y-y))
    if(rise>3.4 && Math.abs(k)>1e-5*len)problem('tall slope',tag,j/3,rise,k/len)
    const q=plane([a,b,c].map(j=>station(pos[j],pos[j+2])),[a,b,c].map(j=>pos[j+1]))
    if(q.x1-q.x0<1e-5||q.y1-q.y0<1e-5)continue
    for(const pane of holes){
      if(idx[j]>=pane.at&&idx[j]<pane.at+4)continue
      if(pane.box.some(t=>meet(q,t)))problem('covered glass',tag,j/3,q,pane.cx,pane.cy)
    }
  }
  const hits=skins(w.g,parts), detached=islands(w.g,parts)
  if(hits.length)problem('overlap',tag,hits.slice(0,2))
  if(detached.length)problem('loose',tag,detached.length,detached[0][0].low,detached[0][0].high)
  rec.walls++
  rec.tris+=idx.length/3
  rec.panes+=holes.length
  rec.area+=area
  return holes
}
for (const theme of process.argv[2]?[process.argv[2]]:['alpine','ice','badlands']) {
  const rec = [0,1,2].map(lod=>({theme,lod,walls:0,tris:0,panes:0,area:0,narrowest:Infinity,
    horizontal:0,vertical:0}))
  const stock=new Map()
  for (let index=0; index<16; index++) for(const lod of [0,1,2]) {
    const site=address(new Works(),theme,index,lod)
    for(const [mass,m] of site.masses.entries()){
      if(m[0]!=='homes')continue
      const b=block(site,m)
      const l=b.ring(b.lo),h=b.ring(b.head)
      for(const [i,p] of l.entries()){
        const j=(i+1)%l.length
        const w=new Works(),done=capture(w)
        const f=face(b,p,l[j],h[i],h[j])
        if(f.cut||f.shoulder||f.span<4.38)continue
        f.site.g=buildingWorks(w,theme)
        const key=[index+52,mass,...f.normal].join('/')
        const tag=[theme,lod,key].join('/')
        elevation(f)
        const holes=audit(w,f,done(),rec[lod],tag)
        if(lod){
          const prev=stock.get(key)
          if(!prev||prev.length!==holes.length)problem('change of count',tag,prev?.length,holes.length)
          else for(const [j,h] of holes.entries()){
            const H=prev[j],dx=Math.abs(H.cx-h.cx),dy=Math.abs(H.cy-h.cy)
            rec[lod].horizontal=Math.max(rec[lod].horizontal,dx)
            rec[lod].vertical=Math.max(rec[lod].vertical,dy)
            if(dx>.0001||dy>.263||(lod===2&&(dy+Math.abs(H.w-h.w)+Math.abs(H.h-h.h))>.0001))
              problem('displaced',tag,H.cx,H.cy,h.cx,h.cy)
          }
        }
        stock.set(key,holes)
      }
    }
  }
  for (const r of rec) console.log(JSON.stringify(r))
}
console.log({issues:Object.fromEntries(issues)})
