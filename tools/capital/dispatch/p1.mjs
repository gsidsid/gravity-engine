// Node 24 hosted survey. Probe the actual passenger surfaces on both
// sides of the stopped consist. Whole-port contacts are cross-checked
// separately by junctions.mjs and smith.mjs.
import { Works, library } from '../terrace/load.mjs'
const { yard }=await library('../urban/admiralty/works.ts')
const { expressStop, stops }=await library('harbours/services/express.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const eps=1e-6
let cases=0,doors=0,stairs=0,ramps=0,bad=0
for(const theme of themes)for(const l of process.env.DETAIL??'012'){
  const id=theme+'/'+l,p=stops[theme],contracts=[]
  const w=new Works(),d=yard(w,theme,+l)
  expressStop((name,solid,draw)=>contracts.push({name,solid,draw}),theme)
  const hits=new Set()
  if(contracts.length!==3)hits.add('expected marker plus two platforms')
  const pt=(i)=>[w.g.pos[i*3]-p.x,w.g.pos[i*3+1]-p.y,w.g.pos[i*3+2]-p.z]
  for(const {name,solid,draw} of contracts){
    const before=w.g.pos.length/3
    draw(d)
    const marker=name==='P1 express portal'
    const end=w.g.pos.length/3
    if(before===end)hits.add(name+' missing')
    for(let j=before;j<end;j++) {
      const [x,y,z]=pt(j)
      if(!marker&&(Math.abs(z)<10.81-eps||x < -165-eps || x>-57+eps))hits.add(name+' train/stop envelope')
      if(marker&&(x>eps||y<10.1))hits.add(name+' portal conflict')
      if(!solid.some(([a,b,u,v,lo,hi])=>Math.abs(p.x+x-a)<u+eps&&Math.abs(p.z+z-b)<v+eps&&
        p.y+y>lo-eps&&p.y+y<hi+eps))hits.add(name+' unbooked vertex')
    }
  }
  const surf=[]
  for(let j=0;j<w.g.idx.length;j+=3) {
    const i=w.g.idx[j]
    if(w.g.norm[i*3+1]<.95)continue
    const a=pt(i),b=pt(w.g.idx[j+1]),c=pt(w.g.idx[j+2])
    if(a[1]>7.2)continue
    const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2]
    const area=dx*ez-dz*ex
    if(Math.abs(area)>1e-10)surf.push({a,dx,dz,ex,ez,area,dy:b[1]-a[1],ey:c[1]-a[1]})
  }
  function elevation(x,z) {
    let high=-Infinity
    for(const {a,dx,dz,ex,ez,area,dy,ey} of surf){
      const u=((x-a[0])*ez-(z-a[2])*ex)/area
      const v=(dx*(z-a[2])-dz*(x-a[0]))/area
      if(u>=-eps&&v>=-eps&&u+v<=1+eps) high=Math.max(high,a[1]+u*dy+v*ey)
    }
    return high
  }
  const expect=(x,z,y,what,tolerance=1e-4)=>{
    const h=elevation(x,z)
    if(Math.abs(h-y)>tolerance)hits.add(what+' at '+[x,z].map(n=>n.toFixed(4))+' expected '+y+' got '+h)
  }
  for(const s of [-1,1]){
    // The vehicle has a 5.445 m sill. Target 87.5 mm to the face and no
    // approach lip in the nominal four-metre swept boarding rectangle.
    for(const x of [-145,-123,-101,-79])for(const door of [-5.324,5.324]){
      const u=x+door
      for(const offset of [-1,0,1]){
        for(const v of [10.8101,11.591,12.71,13.841,14.91])expect(u+offset,s*v,1.35,'door')
        const gap=elevation(u+offset,s*(8+5.445/2+.0873))
        if(gap>-.024)hits.add('sill gap')
      }
      expect(u,s*11.943,1.35,'door marking',.024)
      doors++
    }
    for(const q of [-1,1]){
      const landing=-111+q*54,top=landing-q*6.382
      expect(landing-q*3.3,s*17.665,1.35,'landing')
      const run=18.36,drop=1.35-p.seat
      if(drop/run>1/12)hits.add('grade')
      for(let k=0;k<=24;k++)for(const v of [16.78,17.56,18.914])
        expect(top-q*run*k/24,s*v,1.35-drop*k/24,'ramp')
      expect(top-q*(run+1),s*18.743,p.seat,'ramp foot')
      ramps++
      const flight=-111+q*11,n=Math.ceil(drop/.17)
      let last=1.35
      for(let k=1;k<=n;k++){
        const v=s*(16.16+.336*(k-.5)),h=1.35-k*drop/n
        for(const u of [-1.7,0,1.7])expect(flight+u,v,h,'stair')
        if(last-h>.17+eps)hits.add('riser')
        last=h
      }
      expect(flight+1.21,s*(p.edge-.018),p.seat,'old platform')
      stairs++
    }
  }
  console.log(id,'portal and boarding',w.g.idx.length/3,'triangles',hits.size,'issues')
  for(const issue of [...hits].slice(0,10))console.log('  ',issue)
  if(hits.size)bad++
  cases++
}
console.log('P1',cases,'stops',doors,'doors',stairs,'flights',ramps,'ramps','flagged',bad)
if(bad&&process.env.STRICT!=='0')process.exitCode=1
