// Hosted Node 24. node tools/capital/orbits/lamphouses.mjs [alpine|ice|badlands]
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {drawProjector}=await library('projectors/install.ts')
const {shop}=await library('projectors/shop.ts')
const {stock}=await library('projectors/survey.ts')
const {castings}=await library('projectors/plan.ts')
const {lamphouse}=await library('projectors/lamphouses.ts')
const {traffic}=await library('projectors/circle.ts')
const {apron}=await library('projectors/apron.ts')
const {optic}=await library('projectors/plant.ts')
const {substanceOf}=await library('../light/stock.ts')
const themes=['alpine','ice','badlands']
const eps=1e-6
const pretty=a=>[a.method,...a.low.map((v,k)=>+((v+a.high[k])*.5).toFixed(4))]

// Verify indexed positions, winding, colours, stock and UVs against the
// untouched road and optic builders using an unwrapped production Works.
function compare(g,theme,id,level,start,draw){
  const w=new Works(),r=w.g
  draw(shop(w,theme,id,level))
  for(const [key,stride] of [['pos',3],['norm',3],['shades',4],['finish',2],['uv',2]]){
    const off=start*stride
    assert.equal(r[key].findIndex((a,i)=>a!==g[key][i+off]),-1,'changed '+key)
  }
  const index=g.idx.findIndex(v=>v>=start)
  assert.ok(index>=0)
  assert.equal(r.idx.findIndex((v,i)=>v+start!==g.idx[i+index]),-1,'changed topology')
  return start+r.pos.length/3
}

// Cut faces must lie inside the original octagon at the exact vertex
// height, a tighter check than the stepped collision shape at shoulders.
function envelope(theme,id,level) {
  let count=0
  for(const p of castings(id)){
    const rows=p.rings
    if(rows[0][0]<22)continue
    const w=new Works()
    lamphouse(shop(w,theme,id,level),p)
    const v=w.g.pos
    let low=Infinity,high=-Infinity
    for(let k=0;k<v.length;k+=3){
      const x=Math.abs(v[k]-p.x),y=v[k+1],z=Math.abs(v[k+2]-p.z)
      low=Math.min(low,y)
      high=Math.max(high,y)
      let j=1
      while(j<rows.length-1&&rows[j][0]<y)j++
      const a=rows[j-1],b=rows[j],t=(y-a[0])/(b[0]-a[0])
      const at=n=>a[n]+t*(b[n]-a[n])
      const over=Math.max(x-at(1),z-at(2),x+z-at(1)-at(2)+at(3))
      assert.ok(over<eps,'outside '+rows[0]+' by '+over+' at '+[x,y,z])
    }
    assert.ok(Math.abs(low-rows[0][0])<eps&&Math.abs(high-rows.at(-1)[0])<eps,'casting height')
    count+=w.g.idx.length/3
  }
  return count
}

function check(theme,id,level){
  const w=new Works(),g=w.g,done=capture(w)
  drawProjector(w,theme,id,level)
  const parts=done(),n=g.pos.length/3,triangles=g.idx.length/3
  const road=(g.finish.findIndex((v,i)=>i%2&&v===76)-1)/2
  assert.ok(road>0)
  const end=compare(g,theme,id,level,road,q=>{traffic(q);apron(q)})
  const probe=new Works()
  optic(shop(probe,theme,id,level))
  const iris=n-probe.g.pos.length/3
  assert.equal(compare(g,theme,id,level,iris,optic),n)
  assert.ok(iris>end)
  let min=Infinity,max=-Infinity,radius=0,chart=0
  for(let j=0;j<n;j++){
    const x=g.pos[3*j],y=g.pos[3*j+1],z=g.pos[3*j+2]
    min=Math.min(min,y);max=Math.max(max,y)
    const r=Math.hypot(x,z)
    assert.ok(Math.abs(x)<=53&&Math.abs(z)<=53,'plaza width')
    if(y>=18.3)radius=Math.max(radius,r)
    else if(r>=59){
      // The four rectangular ground leases extend beyond the transfer
      // deck. Test the outer clipped profile of the bearing head.
      const a=Math.abs(Math.abs(x)-30.5),b=Math.abs(Math.abs(z)-28.5)
      assert.ok(y<=18.2+eps&&a<=17.22+eps&&b<=14.22+eps&&a+b<=27.92+eps,
        'lower bearing extent '+[x,y,z])
    }
    const u=g.uv[2*j],v=g.uv[2*j+1]
    if(v<4||v>7)continue
    assert.ok(j<road||j>=end&&j<iris,'chart on road or iris')
    assert.equal(Math.floor(v),4+themes.indexOf(theme))
    assert.ok([64,65,68,69,72,74].includes(g.finish[2*j+1]),'wrong architectural stock')
    const colour=k=>Math.round(g.shades[4*j+k]*255)
    const substance=substanceOf(colour(0)*65536+colour(1)*256+colour(2))
    assert.ok(Math.abs(u+1+substance)<=.4+eps,'lost paint substrate')
    chart++
  }
  assert.ok(chart>300,'unmapped tower '+chart)
  assert.equal(min,0,'ground contact')
  assert.ok(radius<59,'outer deck radius '+radius)
  assert.ok(Math.abs(max-stock[id].height)<eps)
  const overlap=skins(g,parts)
  // Flat road cuts and lane arrows sit at their existing optical offsets.
  const loose=islands(g,parts).filter(group=>!group.every(a=>
    a.method==='face'&&a.start>=road&&a.end<=end))
  const lower=parts.filter(p=>p.low[1]<17.7&&(
    p.low[0]<10&&p.high[0]>-10||p.low[2]<11&&p.high[2]>-11))
  let winding=0,open=0,k=0
  const point=v=>v.map(x=>Math.round(x*1e5)).join(',')
  for(const a of parts){
    const solid=a.method!=='face'&&a.end<=road&&a.low[1]>=22
    const edges=solid?new Set():null
    for(const t of a.tris) {
      let dot=0
      for(let j=0;j<3;j++){
        const i=g.idx[k++]*3
        for(let d=0;d<3;d++)dot+=t.n[d]*g.norm[i+d]
      }
      if(!(dot< -1e-10))winding++
      if(edges)for(const [v,u] of [[t.a,t.b],[t.b,t.c],[t.c,t.a]]){
        const f=point(v)+' '+point(u),r=point(u)+' '+point(v)
        if(!edges.delete(r))edges.add(f)
      }
    }
    if(edges?.size)open++
  }
  assert.equal(k,g.idx.length)
  console.log(theme,id,level,{triangles,chart,open,winding,overlap:overlap.length,
    loose:loose.length,lower:lower.length,max,iris:n-iris,street:end-road})
  if(loose.length)console.log('loose',loose.slice(0,14).map(a=>[a.length,...pretty(a[0])]))
  if(overlap.length)console.log('overlap',overlap.slice(0,20))
  const shell=envelope(theme,id,level)
  assert.ok(shell>0&&shell<16000,'shell cost '+shell)
  assert.equal(open+winding+overlap.length+loose.length+lower.length,0)
}
let errors=0
for(const theme of process.argv[2]?[process.argv[2]]:themes)
  for(const id of Object.keys(stock))for(const level of [0,1,2]){
    try{check(theme,id,level)}catch(e){errors++;console.log(theme,id,level,e.stack)}
  }
assert.equal(errors,0)
