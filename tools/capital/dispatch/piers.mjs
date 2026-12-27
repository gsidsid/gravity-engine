// Node 24, no runtime. Compare pier cap triangles to the actual bearing
// faces of each of the four interline modules at all detail levels.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands, contact, tri } from '../infrastructure/contact.mjs'
const { interline } = await library('interline/index.ts')
const { interlinePier, pierSeat } = await library('interline/piers.ts')
const { dot, cross, sub } = await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const heights=(process.env.HEIGHTS??'24,87.41,650').split(',').map(Number)
const point=(p,i)=>p.slice(3*i,3*i+3)
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const label=p=>p.method+'('+fmt(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
const plane=(g,j)=>g.idx.slice(j,j+3).map(i=>point(g.pos,i))
const near=(x,y)=>Math.abs(x-y)<1e-6
let runs=0, bad=0
for (const theme of themes) for (const m of process.env.MODES??'1234') for(const detail of process.env.DETAIL??'012') {
  const mode=+m, level=+detail, datum=pierSeat(mode), width=mode===3?8.25:16
  const w=new Works()
  interline(w,theme,level,mode)
  const landing=[]
  for(let i=0;i<w.g.idx.length;i+=3){
    const p=plane(w.g,i)
    if(p.every(v=>near(v[1],datum)))landing.push(tri(...p))
  }
  const soffit=Math.min(...w.g.pos.filter((v,i)=>i%3===1))
  for(const height of heights) {
    const id=[theme,m,detail,height].join('/')
    const pier=new Works(),record=capture(pier),g=pier.g
    interlinePier(pier,theme,level,mode,height)
    const parts=record(),issues=new Set(),repeat=new Set(),feet=new Set()
    const {pos,idx,norm}=g
    let area=0,base=0,plates=0
    if(!idx.length||![pos,norm,g.uv,g.tint,g.finish].every(a=>a.every(Number.isFinite)))issues.add('streams')
    if(!landing.length||!near(soffit,datum))issues.add('seat datum '+soffit+' expected '+datum)
    for(const p of parts){
      const [a,b,c]=p.low,[x,y,z]=p.high
      if(a< -12||x>12||b< -height-.0001||y>datum+.0001||c< -width||z>width)issues.add('bounds '+label(p))
    }
    for(let i=0,j=0;i<idx.length;i+=3){
      while(j<parts.length-1&&idx[i]>=parts[j].end)j++
      const p=plane(g,i), [a,b,c]=p
      const normal=cross(sub(b,a),sub(c,a))
      if(!(Math.hypot(...normal)>1e-9)||idx.slice(i,i+3).some(k=>! (dot(normal,point(norm,k))<0)))
        issues.add('winding '+label(parts[j]))
      const key=p.map(fmt).sort().join('/')
      if(repeat.has(key))issues.add('repeat '+label(parts[j]))
      repeat.add(key)
      if(p.every(v=>near(v[1],datum))){
        plates++
        area-=normal[1]*.5
        // Verify all three vertices are supported by the actual lower
        // face at the same elevation, including the two split girders.
        const shoe=tri(...p)
        if(!landing.some(f=>contact(f,shoe)))issues.add('no contact '+label(parts[j]))
        for(const v of p){
          const q=tri(v,[v[0]+.0002,v[1],v[2]],[v[0],v[1],v[2]+.0002])
          if(!landing.some(f=>contact(f,q)))issues.add('overhang '+fmt(v))
        }
        feet.add(Math.sign(a[2]+b[2]+c[2]))
      }
      if(p.every(v=>near(v[1],-height)))base+=normal[1]*.5
    }
    if(plates<4||area<25||base<100||feet.size!==2)issues.add('seat area '+area+' base '+base+' plates '+plates)
    const overlap=skins(g,parts)
    const copy=parts.map((p,i)=>({...p,i,low:p.low.slice(),high:p.high.slice()}))
    for(const p of copy){p.low[1]+=700;p.high[1]+=700}
    const raised={idx,pos:pos.map((v,i)=>i%3===1?v+700:v)}
    const loose=islands(raised,copy).map(group=>group.length+' '+group.slice(0,3).map(p=>label(parts[p.i])).join(' '))
    console.log(id,'tri',idx.length/3,'bearing',area.toFixed(3),'base',base.toFixed(3),
      'fit',issues.size,'overlap',overlap.length,'loose',loose.length)
    for(const [key,list] of [['fit',[...issues]],['overlap',overlap],['loose',loose]])
      for(const hit of list.slice(0,18))console.log(id,key,hit)
    if(issues.size+overlap.length+loose.length)bad++
    runs++
  }
}
console.log('pier surveys',runs,'flagged',bad)
if(bad&&process.env.STRICT!=='0')process.exitCode=1
