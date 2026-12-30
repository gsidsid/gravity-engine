// Real cuts through the occupied part of the f2 arcade. The front approaches
// are already covered by residentialFit. Here the path runs behind the line
// of street piers and broadens alongside each sheltered lobby.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {addressModel}=await library('../urban/models.ts')
const {tile}=await library('../port/kit.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const plane=(p,i,h,d)=>{
  const out=[]
  for(let j=0;j<p.length;j++){
    const a=p[j],b=p[(j+1)%p.length],x=d*(a[i]-h),y=d*(b[i]-h)
    if(x>=0)out.push(a)
    if((x>=0)!==(y>=0))out.push(a.map((v,k)=>v+(b[k]-v)*x/(x-y)))
  }
  return out
}
function clip(p,l,r,y,h,z,b){
  if(p.every(v=>v[2]<z)||p.every(v=>v[2]>b)||p.every(v=>v[1]>h)||
     p.every(v=>v[1]<y)||p.every(v=>v[0]<l)||p.every(v=>v[0]>r))return []
  for(const [i,value,d] of [[0,l,1],[0,r,-1],[1,y,1],[1,h,-1],[2,z,1],[2,b,-1]]){
    p=plane(p,i,value,d)
    if(!p.length)break
  }
  return p
}
const corridors=[
  [-20.68,20.68,.086,2.32,10.51,11.834],
  [-20.68,-2.768,.086,2.32,9.126,11.834],
  [2.768,20.68,.086,2.32,9.126,11.834],
  [-1.316,1.316,.092,2.32,9.244,15],
]
let swept=0,pushes=0,panes=0,tally=0
for(const theme of themes)for(const k of [0,1,2]){
  let first
  for(const lod of [1,2]){
    const w=new Works(),name=theme+'/2/'+k+'/'+lod
    addressModel(w,theme,2,k,lod,true)
    const {idx,pos}=w.g,ts=[]
    for(let i=0;i<idx.length;i+=3){
      const t=idx.slice(i,i+3).map(j=>pos.slice(j*3,j*3+3))
      if(t.every(v=>v[2]<7.68)||t.every(v=>v[1]>4.1))continue
      ts.push(t)
      for(const c of corridors){
        const cut=clip(t,...c)
        if(cut.length)assert.fail(name+' occupied '+JSON.stringify(cut))
        swept++
      }
    }
    const depth=theme==='ice'?.374:theme==='badlands'?.685:.456
    const panesAt=w.faces.filter(f=>f.id===tile.glazing&&f.normal[2]>.999&&
      f.p.every(q=>q[1]<3.9&&Math.abs(q[2]-(8.46-depth))<.0001))
    assert.equal(panesAt.length,6,name+' rear glazing')
    const ranges=panesAt.map(f=>f.p)
    if(first)assert.deepEqual(ranges,first,name+' shifting frames')
    first=ranges
    for(const [a,b,c] of ranges){
      assert.ok(b[0]-a[0]>2.4&&b[1]-c[1]>1.9,name+' scaled opening')
      for(const u of [.31,.68])for(const v of [.36,.57]){
        const x=a[0]+(b[0]-a[0])*u,y=c[1]+(b[1]-c[1])*v
        let hit=-Infinity
        for(const triangle of ts)
          for(const p of clip(triangle,x-.002,x+.002,y-.002,y+.002,7.68,11.81))
            hit=Math.max(hit,p[2])
        assert.ok(Math.abs(hit-a[2])<.0001,name+' glazing hidden at '+[x,y,hit])
        pushes++
      }
      panes++
    }
    console.log(name,'6 inlet panes, depth',depth,'m. Clear width',1.324,'m across,',2.708,'m at wings')
    tally++
  }
}
assert.equal(tally,6*themes.length)
console.log({tally,swept,panes,pushes})
