import {library,Works} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {writeFileSync} from 'node:fs'
import {setTimeout as pause} from 'node:timers/promises'
const load=name=>library('../urban/'+name+'.ts')
const {paving}=await load('pavement/courts')
const {crossing}=await load('pavement/crossing')
const {intersection}=await load('pavement/sections')
const {palette}=await load('pavement/surface')
const {signalPost,signalLight}=await load('signals/post')
const [mode='live',only,group]=process.argv.slice(2)
const rows=[]
const lots=[]
for(let i=-2;i<=2;i++)if(i)for(const s of [-1,1])lots.push({x:Math.sign(i)*(Math.abs(i)*52-16),z:32*s,u:20,v:17})
function mesh(id,climate,draw){
  const w=new Works(),g=w.g,op=capture(w)
  draw(w)
  const pieces=op(),{idx,pos:P,norm:N}=g
  let area=0,bad=0,flat=0,low=Infinity,high=-Infinity
  const colors=new Set()
  for(let j=0;j<P.length;j+=3){
    low=Math.min(low,P[j+1]);high=Math.max(high,P[j+1])
    if(!Number.isFinite(P[j]+P[j+1]+P[j+2])||Math.abs(Math.hypot(N[j],N[j+1],N[j+2])-1)>.00001)bad++
    const k=4*j/3
    colors.add(g.tint.slice(k,k+3).join(' '))
  }
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
    const x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2]
    const X=P[c]-P[a],Y=P[c+1]-P[a+1],Z=P[c+2]-P[a+2]
    const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X
    area-=ny*.5
    if(Math.hypot(nx,ny,nz)<1e-11)flat++
    else if(nx*(N[a]+N[b]+N[c])+ny*(N[a+1]+N[b+1]+N[c+1])+nz*(N[a+2]+N[b+2]+N[c+2])>=0)bad++
  }
  const pole=id.startsWith("signal")
  const flying=pole?islands(g,pieces):[]
  const skin=skins(g,pieces)
  const result={id,climate,triangles:idx.length/3,colors:colors.size,area:+area.toFixed(5),low:+low.toFixed(5),high:+high.toFixed(5),bad,flat,gaps:flying.length,skins:skin.length}
  console.log(Object.values(result).join(' '))
  if(flying.length)console.log(flying.slice(0,4).map(group=>group.length+' '+group[0].method+' '+group[0].low.map(v=>v.toFixed(3)).join(',')))
  if(skin.length)console.log(skin.slice(0,6))
  rows.push(result)
  if(mode!=='base'&&(bad||flat||skin.length||flying.length))process.exitCode=1
}
for(const climate of only?[only]:['alpine','ice','badlands']){
  const p=palette(climate)
  if(group!=='paving')for(const close of [false,true])mesh('signal-'+(close?'near':'far'),climate,w=>{signalPost(w,climate,close);signalLight(w,2)})
  if(group!=='signal'){
    mesh('far-cross',climate,w=>intersection(w,p))
    mesh('near-cross',climate,w=>crossing(w,p))
    mesh('ward',climate,w=>paving(w,climate,128,93,0x12,false,2,lots,11))
  }
  await pause(55)
}
if(mode==='base')writeFileSync(new URL("baseline.json",import.meta.url),JSON.stringify(rows,null,2))
