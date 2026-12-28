// Hosted Node 24. Independent taxi assemblies, contact patches on the
// four surveyed score boxes, boarding clearance and gate-frame cameras.
import {writeFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {commandYard}=await library('fabric/command.ts')
const {localPads}=await library('harbours/localair/locations.ts')
const {tender}=await library('harbours/localair/tender.ts')
const {sub,dot,cross,X,Y,Z}=await library('../vessel/geometry.ts')
const themes=process.argv.length>2?process.argv.slice(2):(process.env.THEMES??'alpine,ice,badlands').split(',')
const eps=.000001
const at=(a,i)=>a.slice(i*3,i*3+3)
const fmt=p=>p.map(x=>+x.toFixed(5)).join(',')
const name=q=>q.method+' '+fmt(q.low.map((a,i)=>(a+q.high[i])/2))
function inside(tris,x,z){
  return tris.some(t=>{
    const ring=t.map(([u,,v],i)=>{
      const [a,,b]=t[(i+1)%3]
      return (x-u)*(b-v)-(z-v)*(a-u)
    })
    return ring.every(k=>k>=-eps)||ring.every(k=>k<=eps)
  })
}
function zone(label,l,r,lo,hi,a,b){
  return {label,centre:[l+r,lo+hi,a+b].map(v=>v*.5),r:[r-l,hi-lo,b-a].map(v=>v*.5-eps)}
}
function strike(t,n,z){
  const {centre:c,r}=z
  function split(a){
    const h=Math.abs(a[0])*r[0]+Math.abs(a[1])*r[1]+Math.abs(a[2])*r[2]
    if(h<1e-12)return false
    const d=dot(c,a),u=dot(a,t[0]),v=dot(a,t[1]),w=dot(a,t[2])
    return Math.max(u,v,w)<d-h||Math.min(u,v,w)>d+h
  }
  if(split(X)||split(Y)||split(Z)||split(n))return false
  for(const [i,p] of t.entries()){
    const v=sub(t[(i+1)%3],p)
    if(split(cross(v,X))||split(cross(v,Y))||split(cross(v,Z)))return false
  }
  return true
}
const clear=[
  zone('accessible lift',-11.37,-8.663,.18,6.94,-1.142,1.142),
  zone('lift doorstep',-8.642,-7.079,4.421,6.94,-1.143,1.143),
  zone('top landing',7.061,8.712,4.421,6.94,-1.143,1.143),
  zone('toe',16.312,19.917,.176,2.696,-1.143,1.143),
]
for(const s of [-1,1])clear.push(zone('ramp route',s*19.679-1.42,s*19.679+1.42,.17,2.91,-23,1.143))
for(let j=0;j<24;j++){
  const a=8.726+j*.315,h=(24-j)*4.39/25
  clear.push(zone('stair '+j,a+.008,a+.311,h+.026,h+2.496,-1.12,1.12))
}

let draws=0,errors=0
for(const theme of themes){
  const p=localPads(theme)[2],base=[p.x,p.y,p.z]
  const local=a=>a.map((x,i)=>base[i]+x)
  const code=theme==='alpine'?'range':theme==='ice'?'frost':'copper'
  const cameras=[
    ['tail',[3,2.5,-37],[0,4,0],.83],
    ['cockpit',[-9.73,5.57,47.8],[0,6.2,5.2],.858],
    ['high-quarter',[42.6,23,-39.7],[0,5,0],.803],
    ['stairs',[24.7,2.07,-5.16],[6.21,5.42,-.84],.8],
    ['power',[24.82,7.31,-19.351],[10.18,5.11,-10.827],.754],
    ['wide',[-51,28,44],[0,5.6,0],.779]
  ].map(([n,a,b,f])=>[code+'-taxi-'+n,local(a),local(b),f])
  writeFileSync('tender-'+theme+'.json',JSON.stringify(cameras))
  for(const digit of process.env.DETAIL??'012'){
    const d=+digit,id=theme+'/'+d,issues=new Set(),w=new Works(),done=capture(w)
    tender(commandYard(w,theme,d),p)
    const parts=done(),g=w.g,{idx,pos,norm}=g,seen=new Set(),contacts=[],patch=[]
    for(let i=0;i<pos.length;i++)pos[i]-=base[i%3]
    for(const q of parts)for(let i=0;i<3;i++){
      q.low[i]-=base[i];q.high[i]-=base[i]
    }
    if(!idx.length||![pos,norm,g.uv,g.tint,g.finish].every(a=>a.every(Number.isFinite)))issues.add('stream')
    let area=0,top=-1,side=[0,0]
    for(let i=0,j=0;i<idx.length;i+=3){
      while(j+1<parts.length&&idx[i]>=parts[j].end)j++
      const q=parts[j],ids=idx.slice(i,i+3),t=ids.map(a=>at(pos,a)),[a,b,c]=t
      const n=cross(sub(b,a),sub(c,a)),key=t.map(fmt).sort().join('/')
      if(Math.hypot(...n)<1e-10||ids.some(a=>dot(n,at(norm,a))>=0))issues.add('winding '+name(q))
      if(seen.has(key))issues.add('repeated '+name(q))
      seen.add(key)
      for(const [x,y,z] of t){
        top=Math.max(y,top)
        if(y<-.051||y>14+eps||y>.16+eps&&(Math.abs(x)>18+eps||Math.abs(z)>18+eps||Math.hypot(x,z)>25+eps))
          issues.add('envelope '+name(q))
        if(y>3&&Math.abs(x)>16&&g.finish[2*ids[0]+1]===70)side[x<0?0:1]++
      }
      if(t.every(p=>Math.abs(p[1])<eps)&&n[1]>0){
        contacts.push(t);area+=.5*n[1]
      }
      if(q.high[1]>.16&&q.low[1]<6.95&&Math.min(...t.map(p=>Math.abs(p[0])))<23){
        for(const z of clear)if(strike(t,n,z))issues.add(z.label+' '+name(q))
      }
    }
    if(!side[0]||!side[1])issues.add('missing position lights')
    for(const s of [-1,1])for(const k of [-1,1]){
      let n=0
      for(const a of [-.44,0,.44])for(const b of [-.963,0,.963])
        if(inside(contacts,4.65*s+a,8.56*k+b))n++
      if(n<5)issues.add('missed survey target '+[s,k,n])
      patch.push(n)
    }
    if(area<12||top<11||top>=14)issues.add('contact or height')
    const planes=skins(g,parts)
    const loose=islands(g,parts).filter(row=>!row.every(q=>q.method==='face'&&q.high[1]<=.16))
    console.log(id,'tri',idx.length/3,'cap',+top.toFixed(3),'feet',+area.toFixed(3),patch.join(','),
      'sweeps',clear.length,'fit',issues.size,'planes',planes.length,'loose',loose.length)
    for(const [label,list] of [['fit',[...issues]],['planes',planes],['loose',loose.map(q=>q.length+' '+q.slice(0,3).map(name).join('/'))]])
      for(const t of list.slice(0,+(process.env.LIMIT??28)))console.log(id,label,t)
    draws++
    if(issues.size+planes.length+loose.length)errors++
  }
}
console.log({draws,errors})
if(!draws||errors&&process.env.STRICT!=='0')process.exitCode=1
