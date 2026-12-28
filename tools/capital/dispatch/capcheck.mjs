import {Works,library} from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const {castText}=await library('letterpress/cast.ts')
const {commandYard}=await library('fabric/command.ts')
const {orient}=await library('harbours/reveal.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {metal}=await library('../port/metalwork.ts')
const {substanceOf}=await library('../light/stock.ts')
const {dot,sub,cross}=await library('../vessel/geometry.ts')
let count=0,under=0,cap=0,oldSeams=0
const get=(p,j)=>p.slice(3*j,3*j+3)
for (const theme of ['alpine','ice','badlands'])for (const face of [theme,'flight'])for(const [m,i] of [metal.ceramic(0xb3a692),metal.grit(0x776657),metal.carbon(0x344047),metal.optic(0xe1edcc)].map((m,i)=>[m,i])){
  for(const [word,width,height] of [['A1',7.12,6.131],['FREIGHT',36,9],['CREW LIFT',1.22,.1],['DEPARTURES',260,33]])for(const a of [0,.827,Math.PI*.5]){
    const n=[Math.sin(a),0,Math.cos(a)]
    function write(old){
      const w=new Works(),d=orient(commandYard(w,theme,2),13.9,20,Math.cos(a),Math.sin(a))
      const writer=old?{face(points,paint,out,ns,tag){d.t.face(points,paint,out,undefined,tag)}}:d.t
      castText(writer,face,word,width,height,m,[0,0,1],(u,v,q)=>[u,7+v,.1+q],.117,m,true,true)
      return w.g
    }
    const g=write(false),prior=write(true)
    assert.deepEqual(g.idx,prior.idx)
    assert.deepEqual(g.pos,prior.pos)
    assert.deepEqual(g.finish,prior.finish)
    let changed=0
    for(let k=0;k<g.idx.length;k+=3){
      const ids=g.idx.slice(k,k+3)
      const [p,q,r]=ids.map(j=>get(g.pos,j))
      const ns=cross(sub(q,p),sub(r,p)),span=Math.hypot(...ns)
      assert(span>1e-11)
      for(const j of ids){
        const normal=get(g.norm,j)
        assert(dot(normal,ns)<-.9999*span)
        assert(dot(normal,get(prior.norm,j))>.9999)
      }
      const c=dot(n,get(g.norm,ids[0]))
      if(Math.abs(c)<.99999)continue
      for (const j of ids){
        if(prior.uv[j*2+1]>0){oldSeams++;changed++}
        assert.equal(g.uv[2*j],-1-substanceOf(m[0]))
        assert.equal(g.uv[2*j+1],-1)
      }
      if(c>0)cap++;else under++
    }
    if(i===0&&height>12)assert(changed>0)
    count++
  }
}
assert.equal(under,cap)
assert(oldSeams>1600)
console.log({count,under,cap,oldSeams,newSeams:0})
