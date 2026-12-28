// Hosted Node 24. Exercise the as-delivered house at the recorded LOD,
// including the part of the old shell that remains outside each cut.
// THEMES=badlands node tools/capital/dispatch/broadcast.mjs 29,62,73
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const paths=new Map([['broadcast','relayWall'],['broadcastMill','liquidBank'],['broadcastSlip','slipWorks']].map(
  ([f,g])=>[new URL('citykit/cladding/'+f+'.ts',root).href,g]))
const hooks=registerHooks({load(url,ctx,next){
  if(!paths.has(url))return next(url,ctx)
  const name=paths.get(url)
  const source=readFileSync(new URL(url),'utf8').replace('export function '+name+'(', 'function draw(')+
      '\nexport function '+name+'(...args){return globalThis.traceBroadcast("'+name+'",draw,args)}\n'
  return {format:'module',source:stripTypeScriptTypes(source),shortCircuit:true}
}})
const {drawStreet}=await library('../view/streetModels.ts')
hooks.deregister()
const pockets=[]
globalThis.traceBroadcast=(name,draw,args)=>{
  const shell=(args[0].site??args[0]).g.g
  const start=shell.pos.length/3,from=shell.idx.length
  const ok=draw(...args)
  if(shell.pos.length>start*3)pockets.push({start,from,end:shell.pos.length/3,to:shell.idx.length,name})
  return ok
}
const byFamily={29:[31,117,24],62:[55,266,26],73:[90,291,25]}
const value=v=>v.map(x=>+x.toFixed(4)).join(',')
const stamp=g=>g.method+'('+value(g.low.map((x,i)=>(x+g.high[i])/2))+')'
let flags=0,checks=0
for(const theme of (process.env.THEMES??'badlands,ice,alpine').split(','))
for(const id of (process.argv[2]??'29').split(',').map(Number)){
  const [u,h,v]=byFamily[id]
  for(const level of [0,1,2]){
    const w=new Works(),t=w.g,done=capture(w),issues=new Set()
    pockets.length=0
    drawStreet(w,{theme,family:id,variant:0,level})
    const parts=done(),{pos,norm,finish,uv}=t.content(),inks=new Set()
    const highest=[-Infinity,-Infinity,-Infinity],lowest=highest.map(n=>-n)
    let cost=0,maxFace=0,maxWidth=0
    if((level||id===29)&&!pockets.length)issues.add('no captured station')
    for(const [i,{name,start,from,end,to}] of pockets.entries()){
      const row=parts.filter(q=>q.start>=start&&q.end<=end)
      assert.ok(row.length&&t.idx.slice(from,to).every(x=>x>=start&&x<end),name+' group')
      for(const q of row)q.method='@'+i+'-'+q.method
      for(let j=start;j<end;j++) {
        for(let k=0;k<3;k++){
          const x=pos[j*3+k]
          lowest[k]=Math.min(lowest[k],x)
          highest[k]=Math.max(highest[k],x)
        }
        inks.add(finish[j*2+1])
        if(!Number.isFinite(uv[2*j]+uv[2*j+1])||Math.abs(Math.hypot(...norm.slice(3*j,3*j+3))-1)>.0001)issues.add('normal or material')
      }
      cost+=(to-from)/3
      for(let k=from;k<to;k+=3) {
        const a=t.idx[k]*3,b=t.idx[k+1]*3,c=t.idx[k+2]*3
        const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2]
        const X=pos[c]-pos[a],Y=pos[c+1]-pos[a+1],Z=pos[c+2]-pos[a+2]
        const A=y*Z-z*Y,B=z*X-x*Z,C=x*Y-y*X
        const area=Math.hypot(A,B,C)*.5
        const face=k=>norm[a+k]+norm[b+k]+norm[c+k]
        if(!(area>1.e-11&&A*face(0)+B*face(1)+C*face(2)<0))issues.add('winding '+value(pos.slice(a,a+3)))
        maxFace=Math.max(maxFace,area)
        maxWidth=Math.max(maxWidth,Math.abs(x),Math.abs(X),Math.abs(z),Math.abs(Z))
      }
      // Only test the physical station, including its own returns.
      const g={pos,idx:t.idx.slice(from,to)}
      if(level)for(const group of islands(g,row))
        issues.add('free '+group.length+' '+group.slice(0,3).map(stamp).join(' '))
    }
    if(cost){
      if(lowest[0]<-u-.001||highest[0]>u+.001||lowest[2]<-v-.001||highest[2]>v+.001||lowest[1]<0||highest[1]>h+.001)
        issues.add('outside lease')
      if(id===29&&(!level?cost>116:maxFace>165))issues.add('coarse cost or unbroken jamb')
      for (const hit of skins(t,parts))if(hit.includes('@'))issues.add(hit)
    }
    console.log(theme,id,level,'house',t.idx.length/3,'stations',pockets.length,'tris',cost,'largest m2',maxFace.toFixed(3),'span',maxWidth.toFixed(3),
      'coatings',Array.from(inks),'fit',cost?value(lowest)+'..'+value(highest):'-','flags',issues.size)
    for(const issue of Array.from(issues).slice(0,15))console.log(issue)
    flags+=issues.size
    checks++
  }
}
console.log({checks,flags})
assert.equal(flags,0)
