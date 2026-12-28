// Hosted Node 24. Exercise an open A1 lift, both road grades, its
// first existing interline pier and the complete suspended structure.
import { Works,library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands,contact } from '../infrastructure/contact.mjs'
import { readFileSync } from 'node:fs'
const {stay,stayBoxes}=await library('interline/stay.ts')
const {stayForm}=await library('interline/staySurvey.ts')
const {interline}=await library('interline/index.ts')
const {interlinePier}=await library('interline/piers.ts')
const {bay}=await library('interline/bay.ts')
const {X,Y,Z,dot,sub,cross}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const detail=process.env.DETAIL??'012',eps=1e-6
const cases=process.env.SAMPLES?JSON.parse(process.env.SAMPLES):
  [[80,0,84,-.026],[213,0,415,.026],[370,0,750,-.026],[350,3.9,1300,.026]]
const at=(a,i)=>a.slice(3*i,3*i+3)
const key=a=>a.map(v=>+v.toFixed(5)).join(',')
const label=p=>p.method+' '+key(p.low.map((v,i)=>(v+p.high[i])/2))
function zone(name,low,high){
  const c=low.map((v,i)=>(v+high[i])/2)
  return {name,low,high,c,r:high.map((v,i)=>v-c[i]-eps)}
}
const near=(p,b,pad=eps)=>!p.low.some((v,i)=>v>b.high[i]+pad||p.high[i]<b.low[i]-pad)
function enters(vertices,n,region){
  const {c,r}=region
  const separates=axis=>{
    const d=dot(c,axis)
    const h=r[0]*Math.abs(axis[0])+r[1]*Math.abs(axis[1])+r[2]*Math.abs(axis[2])
    if(h<1e-12)return false
    const q=vertices.map(v=>dot(v,axis))
    return Math.min(...q)>d+h||Math.max(...q)<d-h
  }
  if([X,Y,Z,n].some(separates))return false
  for(let i=0;i<3;i++){
    const edge=sub(vertices[i],vertices[(i+1)%3])
    if([X,Y,Z].some(axis=>separates(cross(axis,edge))))return false
  }
  return true
}

// With city fixtures use the actual grade breaks, support foot and A1
// positioning. Without them run the adversarial extremal spans above.
const files=process.argv.slice(2).filter(s=>s.endsWith('.json')),profiles=[]
if(files.length){
  const {airport,towers}=await library('mobility/arterial.ts')
  const {sections}=await library('mobility/survey.ts')
  const {apron}=await library('mobility/interlockArt.ts')
  for(const file of files){
    const data=JSON.parse(readFileSync(file,'utf8')),city=data.capital??data
    const theme=['alpine','badlands','ice'][city.gate[6]]
    if(!themes.includes(theme))continue
    const {roads,gates}=airport(city)
    if(roads.length!==2||gates.length!==2)throw Error('incomplete roads '+file)
    for(const [i,line] of roads.entries())for(const [end,t] of towers(line).entries()){
      if(t.station)continue
      const gate=gates[i+end-1],flip=end?-1:1
      const {span,rise,depth,x,y,z,dx,dz}=t
      if(!span||!line.feet.length)throw Error('missing end support '+file)
      const pierDepth=y+rise-line.feet.at(end?-1:0)[1]
      const along=p=>(p.x-x)*dx+(p.z-z)*dz
      if(Math.abs(along(gate)+128)>eps||Math.abs(gate.y-y+depth)>eps)
        throw Error('misaligned tower '+file)
      const {tail}=stayForm(span,rise,depth)
      const road=sections(line).map(p=>({x:along(p),h:p.y-y,width:p.length,dh:p.rise}))
        .filter(p=>p.x-p.width/2<tail+12).sort((a,b)=>a.x-b.x)
      if(Math.abs(road[0].x-road[0].width/2-21)>eps||road.at(-1).x+road.at(-1).width/2<tail+4.5)
        throw Error('missing deck '+file)
      profiles.push({theme,span,rise,depth,flip,pierDepth,gate,road,apron,name:[file,i,end].join('/')})
    }
  }
}else for(const theme of themes)for(const [span,rise,depth,backSlope] of cases)
  profiles.push({theme,span,rise,depth,backSlope,name:backSlope})
if(!profiles.length)throw Error('no selected profiles')
let draws=0,errors=0
for(const profile of profiles)for(const digit of detail){
  const {theme,span,rise,depth,backSlope=0,pierDepth=depth+rise,name}=profile
  const lod=+digit,id=[theme,lod,name,key([span,rise,depth])].join('/'),issues=new Set()
  const w=new Works(),g=w.g,done=capture(w),{pos,idx,norm}=g
  const {tail,top,level}=stayForm(span,rise,depth)
  const grade=x=>level(x)+backSlope*Math.max(0,x-span)
  stay(w,theme,lod,span,rise,depth)
  const support=done().slice(),count=idx.length/3
  const low=[-34,-depth-7.4,-23],high=[tail+4.5,top+2.31,23]
  const limit=zone('bounds',low,high)
  const sweeps=[zone('upper throat',[-34,.001,-14.2],[21,top+4,14.2])]
  for(const z of [-9.9,-4.5,4.5,9.9]){
    sweeps.push(zone('lower throat',[-34,-depth+.029,z-2.492],[-18.666,-depth+4.22,z+2.492]))
    sweeps.push(zone('tray',[-18.666,-depth-.28,z-2.492],[-9.134,5.059,z+2.492]))
  }
  // A rigid 3:4 bearing tests the world transform independently of the
  // renderer. Project the eight station-box fields back into bay space.
  const boxes=[]
  for(const {box} of stayBoxes(115,802,-57,.6,-.8,span,rise,depth,theme)){
    const [cx,cz,h,k,base,height,c,s]=box
    if(!box.every(Number.isFinite)||c!==.6||s!==.8||Math.min(h,k,height)<=0)issues.add('bad box '+key(box))
    const u=(cx-115)*.6-(cz+57)*.8,v=(cx-115)*.8+(cz+57)*.6
    boxes.push(zone('box',[u-h,base-802,v-k],[u+h,base+height-802,v+k]))
  }
  function add(kind,draw,x=0,y=0,scale=1,slope=0,flip=1){
    const start=done().length
    draw()
    for(const p of done().slice(start)){
      p.method=kind+' '+p.method
      p.low=[Infinity,Infinity,Infinity];p.high=p.low.map(v=>-v)
      for(let j=p.start*3;j<p.end*3;j+=3){
        const a=pos[j]*scale
        pos[j]=x+flip*a
        pos[j+1]+=y+a*slope
        pos[j+2]*=flip
        norm[j]=(norm[j]/scale-slope*norm[j+1])*flip
        norm[j+2]*=flip
        const l=Math.hypot(norm[j],norm[j+1],norm[j+2])
        for(let k=0;k<3;k++){
          norm[j+k]/=l
          p.low[k]=Math.min(p.low[k],pos[j+k])
          p.high[k]=Math.max(p.high[k],pos[j+k])
        }
      }
    }
  }
  add('bay',()=>bay(w,theme,lod,1,depth,true))
  add('pier',()=>interlinePier(w,theme,lod,1,pierDepth),span,rise,1,0,profile.flip??1)
  // Split the actual road at the change of grade and shear each 64 m
  // section along its longitudinal basis as the production renderer does.
  const contacts=['bay','pier','road']
  if(profile.road){
    const {road,flip,apron,gate}=profile
    add('apron',()=>apron(w,theme,lod,gate),-128,-depth,1,0,flip)
    contacts.push('apron')
    for(const {x,h,width,dh} of road){
      add('road',()=>interline(w,theme,lod,1),x,h,width/64,dh/width,flip)
      sweeps.push(zone('highway',[x-width/2,h-Math.abs(dh)/2+.001,-14.2],[x+width/2,theme==='ice'?Math.max(h+21.97,19):top+4,14.2]))
    }
  }else for(const [start,end] of [[21,span],[span,tail+12]]){
    const n=Math.ceil((end-start)/64),pitch=(end-start)/n
    for(let i=0;i<n;i++){
      const a=start+pitch*i,b=a+pitch,x=(a+b)/2
      const slope=(grade(b)-grade(a))/pitch
      add('road',()=>interline(w,theme,lod,1),x,grade(x),pitch/64,slope)
      sweeps.push(zone('highway',[a,Math.min(grade(a),grade(b))+.001,-14.2],[b,theme==='ice'?Math.max(grade(a),grade(b))+21.97:top+4,14.2]))
    }
  }
  for(const b of boxes){
    if(b.low.some((v,i)=>v<low[i]-eps||b.high[i]>high[i]+eps))issues.add('box outside '+key(b.c))
    for(const u of sweeps)if(near(b,u,-eps))issues.add('collision '+u.name+' '+key(b.c))
  }
  for(const p of support){
    p.method='stay '+p.method
    if(p.low.some((v,i)=>v<limit.low[i]-eps||p.high[i]>limit.high[i]+eps))issues.add('outside '+label(p))
    const members=boxes.filter(b=>near(p,b))
    p.covered=(x,y,z)=>members.some(b=>x>=b.low[0]-eps&&x<=b.high[0]+eps&&
      y>=b.low[1]-eps&&y<=b.high[1]+eps&&z>=b.low[2]-eps&&z<=b.high[2]+eps)
    for(let j=p.start;j<p.end;j++){
      const v=at(pos,j)
      if(!p.covered(...v)){
        issues.add('uncovered '+label(p)+' vertex '+key(v))
        break
      }
    }
    p.zones=sweeps.filter(b=>near(p,b))
  }
  if(!support.some(p=>Math.abs(p.low[0]+34)<eps&&p.high[1]>-depth-1.74))issues.add('missing lower seat')
  if(!count||![pos,norm,g.tint,g.finish,g.uv].every(a=>a.every(Number.isFinite)))issues.add('stream')
  const all=done(),seen=new Set()
  for(let i=0,k=0;i<count*3;i+=3){
    while(k+1<all.length&&idx[i]>=all[k].end)k++
    const p=all[k],ids=idx.slice(i,i+3),v=ids.map(j=>at(pos,j))
    const n=cross(sub(v[1],v[0]),sub(v[2],v[0]))
    if(Math.hypot(...n)<=1e-10||ids.some(j=>dot(n,at(norm,j))>=0))issues.add('winding '+label(p))
    const signature=v.map(key).sort().join('/')
    if(seen.has(signature))issues.add('repeat '+label(p))
    seen.add(signature)
    // The ends of a cable can register against its anchorage even if
    // the middle of the cable is missing from the contact survey.
    const center=v[0].map((a,k)=>(a+v[1][k]+v[2][k])/3)
    if(!p.covered(...center))issues.add('uncovered interior '+label(p)+' '+key(center))
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3]
      if(!p.covered((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2))
        issues.add('uncovered edge '+label(p))
    }
    for(const b of p.zones)if(enters(v,n,b))issues.add(b.name+' strike '+label(p))
  }
  const overlap=skins(g,all).filter(h=>h.includes('stay '))
  const lift=(v,i)=>i%3===1?v+Math.max(depth,pierDepth-rise)+16:v
  const parts=all.map((p,i)=>({...p,i,low:p.low.map(lift),high:p.high.map(lift)}))
  const loose=islands({idx,pos:pos.map(lift)},parts)
    .filter(a=>a.some(p=>p.i<support.length))
    .map(a=>a.length+' '+a.slice(0,3).map(p=>label(all[p.i])).join(' / '))
  for(const kind of contacts){
    const targets=parts.filter(p=>p.method.startsWith(kind+' '))
    if(!parts.slice(0,support.length).some(p=>targets.some(q=>near(p,q)&&
        p.tris.some(a=>near(a,q)&&q.tris.some(b=>contact(a,b))))))issues.add('detached '+kind)
  }
  console.log(id,'stay',count,'tri',idx.length/3,'boxes',boxes.length,
    'fit',issues.size,'overlap',overlap.length,'loose',loose.length)
  for(const [kind,list] of [['fit',[...issues]],['overlap',overlap],['loose',loose]])
    for(const item of list.slice(0,+(process.env.LIMIT??40)))console.log(id,kind,item)
  if(issues.size+overlap.length+loose.length)errors++
  draws++
}
console.log({draws,errors})
if(errors&&process.env.STRICT!=='0')process.exitCode=1
