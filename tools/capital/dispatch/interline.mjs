// Works only. The rail and road sweeps use the same running lines as
// the city planner. Test each open section at both bearing plates.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { interline } = await library('interline/index.ts')
const { cross, dot, sub } = await library('../vessel/geometry.ts')
const bounds = [[0,0,0],[-8,2.4,16],[-18,2.4,16],[-6,2.4,8.25],[-4,9,16]]
const key = v => v.map(x => +x.toFixed(5)).join(',')
const point = (p,i) => p.slice(3*i,3*i+3)
const label = p => p.method+'('+key(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
const themes = (process.env.THEMES??'alpine,ice,badlands').split(',')
const cuts = new Map()
let runs=0, bad=0
for (const theme of themes) for(const m of process.env.MODES??'1234') for (const l of process.env.DETAIL??'012') {
  const id=[theme,m,l].join('/'), mode=+m, [bottom,top,width]=bounds[mode]
  const w = new Works(), record=capture(w), g=w.g
  interline(w,theme,+l,mode)
  const parts=record(), {pos:p,norm:n,idx}=g
  const issues=new Set(), triangles=new Set(), left=[], right=[]
  const track=mode===4?0:mode===2?-14:null
  const lanes=mode===4?[]:mode===3?[3.35]:[4.5,9.9]
  let pavement=0, steel=0
  if(!idx.length||![p,n,g.tint,g.finish,g.uv].every(v=>v.every(Number.isFinite)))issues.add('streams')
  for (const part of parts) {
    const [x,y,z]=part.low, [u,v,h]=part.high
    if(x< -32||u>32||y<bottom||v>top||z< -width||h>width)issues.add('outside '+label(part))
    const test=(a,b)=>z<a+b&&h>a-b
    for (const side of [-1,1]) {
      if(y<4.25&&v>.025&&lanes.some(c=>test(side*c,1.48)))issues.add('road strike '+label(part))
      if(track!==null&&y<track+7&&v>track+.01&&test(8*side,4.8))issues.add('rail strike '+label(part))
    }
  }
  for(let j=0;j<p.length;j+=3) {
    const x=p[j], end=key([p[j+1],p[j+2]])
    if(x=== -32)left.push(end)
    if(x===32)right.push(end)
  }
  if(left.sort().join('/')!==right.sort().join('/'))issues.add('end cuts')
  const cut=theme+'/'+m
  // A new material station may subdivide a straight line. Verify the
  // same outer vertical envelope at both ends and at all three levels.
  const byY=left.map(s=>+s.split(',')[0])
  const ext=key([Math.min(...byY),Math.max(...byY)])
  if(cuts.has(cut)&&cuts.get(cut)!==ext)issues.add('changed end level')
  cuts.set(cut,ext)
  for(let j=0,k=0;j<idx.length;j+=3){
    while(k<parts.length-1&&idx[j]>=parts[k].end)k++
    const ids=idx.slice(j,j+3)
    const [a,b,c]=ids.map(i=>point(p,i)), face=parts[k]
    const normal=cross(sub(b,a),sub(c,a))
    if(!(Math.hypot(...normal)>1e-10)||ids.some(i=>!(dot(normal,point(n,i))<0)))issues.add('winding '+label(face))
    const sig=[a,b,c].map(key).sort().join('/')
    if (triangles.has(sig))issues.add('repeat '+label(face))
    triangles.add(sig)
    if (Math.abs(a[0])===32&&a[0]===b[0]&&a[0]===c[0])issues.add('end cap '+label(face))
    if(a[1]===b[1]&&a[1]===c[1]&&normal[1]<0) {
      if(a[1]===0&&mode!==4)pavement-=normal[1]/2
      if(a[1]===track){
        const z=(a[2]+b[2]+c[2])/3
        if(Math.abs(Math.abs(Math.abs(z)-8)-2.08)>.221)issues.add('rail centre '+label(face))
        steel-=normal[1]/2
      }
    }
  }
  if(Math.abs(pavement-128*(mode===4?0:mode===3?6.81:12.96))>1e-6)issues.add('pavement '+pavement)
  if(track!==null&&Math.abs(steel-.44*4*64)>1e-6)issues.add('rail area '+steel)
  const overlap=skins(g,parts)
  const copy=parts.map((p,i)=>({...p,i,low:p.low.slice(),high:p.high.slice()}))
  for(const p of copy){p.low[1]+=20;p.high[1]+=20}
  const raised={idx,pos:p.map((x,i)=>i%3===1?x+20:x)}
  const loose=islands(raised,copy).map(group=>group.length+' '+group.slice(0,3).map(p=>label(parts[p.i])).join(' '))
  console.log(id,'tri',idx.length/3,'fit',issues.size,'overlap',overlap.length,'loose',loose.length)
  for(const [type,hits] of [['fit',[...issues]],['overlap',overlap],['loose',loose]])
    for(const hit of hits.slice(0,24))console.log(id,type,hit)
  runs++
  if(issues.size+overlap.length+loose.length)bad++
}
console.log('interline surveys',runs,'flagged',bad)
if(bad&&process.env.STRICT!=='0')process.exitCode=1
