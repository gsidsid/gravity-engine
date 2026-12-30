// Hosted only. PLATES=1 THEMES=ice node tools/capital/dispatch/boothGlass.mjs
// Render the same stand through actual street batching. Compare imported
// geometry with kerbhood1445, including both non-cinema readouts, the text
// mask, receivers, lamps, swept customer aperture and processed cost.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const previous=String.raw`
import {type Axes, X,Y} from '../../vessel/geometry'
import { honey,rubber,worktop } from './merchStand'
function priorAssembly(){
const blue=metal.enamel(0x30474d),claret=metal.enamel(0x5e2c32),rust=metal.enamel(0x69382c)
const black=metal.carbon(0x15191c),paper=metal.grit(0xd4c5a2)
const brass=metal.satin(0xb08a59),lead=metal.satin(0x44494d),slate=metal.grit(0x434a50)
const green=metal.enamel(0x428476),red=metal.enamel(0x9a352e)
const amber=metal.optic(0xcb8241),ice=metal.optic(0x72b6c6),mint=metal.optic(0x87b6a0)
const hot=metal.optic(0xda513e),warm=metal.optic(0xd5ac76),linen=metal.optic(0xcfbf9f)
const digits=[63,6,91,79,102,109,125,7,127,111]

// The clock uses seven narrow lenses per digit. Only the front aperture
// emits. Both long returns meet the black mask behind each light pipe.
function display(q:Stand,x:number,y:number,z:number){
  const {t,at}=q
  const p=(u:number,v:number,d=0)=>at(x+u,y+v,z+d)
  function lens(m:Coating,u:number,v:number,w:number,h:number){
    const a=u-w*.5,b=u+w*.5,c=v-h*.5,d=v+h*.5
    t.face([p(a,c),p(b,c),p(b,d),p(a,d)],m,Z)
    for(const k of sizes){
      if(w>h){
        const j=k<0?c:d
        t.face([p(a,j),p(b,j),p(b,j,-.012),p(a,j,-.012)],black,[0,k,0])
      }else{
        const i=k<0?a:b
        t.face([p(i,c),p(i,d),p(i,d,-.012),p(i,c,-.012)],black,[k,0,0])
      }
    }
  }
  function digit(m:Coating,n:number,u:number,v:number,h:number){
    const on=digits[n],w=h*.264,r=h*.083
    if(on&1)lens(m,u,v+h*.5,2*w-r*1.45,r)
    if(on&8)lens(m,u,v-h*.5,2*w-r*1.45,r)
    if(on&64)lens(m,u,v,2*w-r*1.45,r)
    for(const k of sizes){
      const a=u+k*w
      if(on&(k<0?32:2))lens(m,a,v+h*.25,r,h*.5-r*1.39)
      if(on&(k<0?16:4))lens(m,a,v-h*.25,r,h*.5-r*1.39)
    }
  }
  const word=(font:Standard,text:string,m:Coating,u:number,v:number,w:number,h:number)=>
    castText(t,font,text,w,h,m,Z,(a,b,d)=>p(a+u,b+v,d),.012,black,true)
  return {word,lens,digit}
}

// The smaller admission counters keep their original monitor case and
// tills. The swimming hall shows water temperature, the sound stage
// carries a take counter with a separate red recording tally.
function serviceReadout(q:Stand,y:number){
  const {box}=q
  box(black,0,y,-1.139,2.548,.604,.035)
  const {word,lens,digit}=display(q,0,y,-1.114)
  if(q.id===5){
    const n=q.ice?31:q.dry?26:28
    digit(ice,Math.floor(n/10),-.039,0,.324)
    digit(ice,n%10,.227,0,.324)
    word('ice','C',ice,.726,.012,.307,.365)
    for(const k of sizes){
      lens(ice,.481+k*.036,.139,.015,.045)
      lens(ice,.481,.139+k*.036,.054,.015)
    }
    for(let i=0;i<3;i++){
      const h=.177-i*.042
      lens(mint,-.892+i*.185,.023,.038,h)
    }
    lens(mint,-.707,-.143,.582,.036)
  }else{
    word('flight','TAKE',linen,-.124,0,1.15,.324)
    digit(warm,0,.726,0,.282)
    digit(warm,q.ice?4:q.dry?7:3,.947,0,.282)
    lens(hot,-.981,0,.126,.126)
  }
}

// One current show at a time. Each feature has a matching print in
// the programme window across the passage. The time is a performance
// time, fixed to that print, independent of the departure clocks.
function feature(q:Stand,h:number,casework:Coating){
  const {box,ice:cold,dry}=q
  const x=.184,y=1.461
  const title=cold?'FLUX':dry?'NADIR':'TIDE'
  const times=cold?[2,3,1,0]:dry?[0,0,1,5]:[2,3,4,0]
  for(const k of sizes){
    const u=x+k*1.812
    box(iron,u,(y+h)*.5,-1.398,.102,y-h+.058,.141)
    box(tin,u,h+.038,-1.398,.247,.093,.189)
  }
  box(casework,x,y,-1.318,4.147,.972,.421)
  box(black,x,y,-1.108,3.935,.801,.051)
  box(tin,x,y+.465,-1.162,4.239,.067,.224)
  box(lead,x,y-.451,-1.097,4.201,.097,.277)
  box(brass,x+.403,y,-1.081,.027,.57,.033)
  const {word,lens,digit}=display(q,x,y,-1.075)
  word(cold?'alpine':dry?'badlands':'flight',title,cold?ice:dry?warm:mint,-.774,.045,1.789,.434)
  const colour=cold?linen:amber
  for(let i=0;i<4;i++)digit(colour,times[i],.694+i*.269+(i>1?.147:0),.048,.315)
  for(const k of sizes)lens(colour,1.173,.048+k*.071,.036,.036)
  // The lower channel carries a sliding brass cue and the spring
  // clips holding the interchangeable title strip.
  box(lead,x-.777,y-.249,-1.08,1.94,.032,.025)
  for(const k of sizes)box(edge,x-.769+k*.941,y-.252,-1.067,.061,.099,.047)
  box(brass,x+(cold?.869:dry?1.493:1.156),y-.252,-1.072,.236,.05,.042)
}

// The second window is shuttered after the evening rush. Slats are
// actually folded into a shadowed return, captured by two vertical guides.
function closed(q:Stand,x:number,h:number,paint:Coating){
  const {box,t,at}=q
  const top=1.979,bottom=h+.12,half=1.131
  box(charcoal,x,(top+h)*.5,-1.168,2.323,top-h+.058,.454)
  for(const k of sizes){
    box(paint,x+k*half,1.158,-.934,.116,1.789,.398)
    box(tin,x+k*(half-.043),1.124,-.735,.041,1.678,.05)
  }
  const point=(k:number,y:number,z:number)=>at(x+k*half,y,z)
  const strip=(m:Coating,a:number,b:number,c:number,d:number)=>
    t.face([point(-1,a,b),point(1,a,b),point(1,c,d),point(-1,c,d)],m,Z)
  for(let i=0;i<11;i++){
    const a=bottom+i*(top-bottom)/11,c=bottom+(i+1)*(top-bottom)/11
    strip(i===1?lead:slate,a,-.847,c-.024,-.816)
    strip(iron,c-.024,-.816,c,-.847)
  }
  box(tin,x,top,-.978,2.428,.219,.552)
  box(paint,x,bottom-.043,-.844,2.213,.129,.23)
  box(black,x,bottom+.058,-.803,.46,.134,.139)
  box(edge,x,bottom+.088,-.737,.39,.057,.047)
  box(brass,x-.734,bottom-.045,-.73,.168,.09,.072)
}

// Pass tray, customer-facing payment terminal and rounded intercom
// grille. The recessed cash well stays accessible from the street side.
function wicket(q:Stand,h:number,paint:Coating){
  const {box,at,t}=q
  const x=.222
  box(lead,x,h+.021,-.829,1.272,.065,.796)
  box(rubber,x,h+.053,-.793,1.039,.026,.591)
  for(const k of sizes)box(edge,x+k*.59,h+.081,-.838,.113,.137,.863)
  box(tin,x,h+.026,-.429,1.316,.079,.141)
  const a=-1.116,v=h+.335
  box(iron,a,h+.125,-.763,.169,.277,.191)
  box(tin,a,h+.037,-.766,.461,.099,.394)
  const s=.615,c=Math.sqrt(1-s*s),axes:Axes=[X,[0,c,-s],[0,s,c]]
  const pad=(m:Coating,u:number,b:number,d:number,w:number,r:number,l:number)=>
    t.box(m,at(a+u,v+c*b+s*d,-.731-s*b+c*d),[w,r,l],0,axes)
  pad(paint,0,0,0,.467,.55,.181)
  pad(black,0,.109,.09,.397,.201,.041)
  pad(green,0,.112,.112,.346,.14,.018)
  for(let i=0;i<3;i++)pad(i===2?edge:lead,-.063,-.056-.064*i,.096,.252,.046,.031)
  pad(green,.131,-.144,.093,.084,.117,.042)
  // Raised, perforated bronze cover over a dark acoustic cloth.
  const u=2.581,y=h+.825,z=-.858
  box(paint,u,h+.437,-1.05,.251,.898,.293)
  box(tin,u,h+.06,-1.023,.499,.141,.451)
  t.turn(brass,at(u,y,z),[[-.199,0],[-.199,.216],[-.083,.26],[.037,.24],[.037,0]],12,[Z,X,Y])
  box(charcoal,u,y,z+.038,.316,.312,.022)
  for(let i=-2;i<=2;i++)
    box(lead,u,y+i*.057,z+.055,.26-.016*i*i,.024,.027)
}

// Rear spindle, roll, delivery slot and the first uncollected ticket.
// The paper bends over the metal lip and hangs below the perforator.
function printer(q:Stand,x:number,h:number,paint:Coating){
  const {box,pipe,t,at}=q
  box(iron,x,h+.052,-.977,1.159,.137,.85)
  box(paint,x,h+.346,-1.023,1.013,.515,.761)
  box(lead,x,h+.603,-1.026,1.107,.066,.823)
  const y=h+.819,z=-1.091
  for(const k of sizes)box(iron,x+k*.369,y-.091,z,.107,.464,.166)
  pipe(brass,[x-.476,y,z],[x+.476,y,z],.053,8)
  pipe(paper,[x-.24,y,z],[x+.24,y,z],.171,14)
  box(black,x,h+.435,-.647,.762,.182,.113)
  box(edge,x,h+.496,-.594,.667,.044,.103)
  box(tin,x,h+.159,-.545,.857,.047,.327)
  box(red,x+.409,h+.364,-.637,.077,.072,.062)
  const slip=(a:number,b:number,c:number,d:number)=>{
    const p=(k:number,v:number,z:number)=>at(x+k*.234,v,z)
    t.face([p(-1,a,b),p(1,a,b),p(1,c,d),p(-1,c,d)],paper,[0,1,1])
  }
  slip(y,z+.169,h+.581,-.849)
  slip(h+.416,-.608,h+.384,-.474)
  slip(h+.384,-.474,h+.224,-.443)
}

function boxOffice(q:Stand){
  const h=.279
  const paint=q.dry?rust:q.ice?blue:claret
  worktop(q,h,4,q.ice?tin:q.dry?honey:lead)
  closed(q,-3.266,h,paint)
  feature(q,h,paint)
  wicket(q,h,paint)
  printer(q,3.711,h,paint)
}

 return {boxOffice,serviceReadout}
}
const historic=priorAssembly()
`
const hook=registerHooks({load(url,c,next){
 const result=next(url,c)
 if(url!==new URL('citykit/fitout/boxOffice.ts',root).href)return result
 let src=Buffer.from(result.source).toString()
 for(const key of ['serviceReadout','boxOffice']){
   src=src.replace('export function '+key+'(', 'function latest_'+key+'(')
   src+='\nexport function '+key+'(...args){ return globalThis.measure( globalThis.previous?historic.'+key+':latest_'+key+',args ) }\n'
 }
 return {...result,source:src+previous}
}})
const {unit,sub,dot,cross}=await library('../vessel/geometry.ts')
const {galleryWalls,shopWindow}=await library('glazing/passageCase.ts')
const {drawStreet}=await library('../view/streetModels.ts')
const {prepareWorks}=await library('../port/prepared.ts')
hook.deregister()
const photos=process.env.PLATES==='1'
const point=(p,i)=>[p[i*3],p[i*3+1],p[i*3+2]]
const finished=f=>{let x=f.next();while(!x.done)x=f.next();return x.value}
const ok=(b,...p)=>{if(!b)failures.push(p)}
const failures=[]
// Clip triangles which cross the near plane. The survey cameras are
// often indoors. Dropping a whole triangle when one corner is behind
// the camera can delete a ceiling, wall or entire pavement cell.
function cropped(mesh,eye,forward){
  const n=mesh.pos.length/3,depth=new Float64Array(n)
  for(let i=0;i<n;i++)depth[i]=dot(sub(point(mesh.pos,i),eye),forward)-.047
  const t={pos:Array.from(mesh.pos),norm:Array.from(mesh.norm),tint:Array.from(mesh.tint),
    finish:Array.from(mesh.finish),idx:[]}
  const add=(i,j)=>{
    const d=depth[i]/(depth[i]-depth[j])
    const key=t.pos.length/3
    for(const [name,size] of [['pos',3],['norm',3],['tint',4],['finish',2]]){
      const data=t[name]
      for(let k=0;k<size;k++)data.push(data[i*size+k]*(1-d)+data[j*size+k]*d)
    }
    return key
  }
  for(let k=0;k<mesh.idx.length;k+=3){
    const a=mesh.idx[k],b=mesh.idx[k+1],c=mesh.idx[k+2]
    if(depth[a]>=0&&depth[b]>=0&&depth[c]>=0){t.idx.push(a,b,c);continue}
    if(depth[a]<0&&depth[b]<0&&depth[c]<0)continue
    const p=[a,b,c],ring=[]
    for(let j=0;j<3;j++){
      const l=p[j],r=p[(j+1)%3]
      if(depth[l]>=0)ring.push(l)
      if((depth[l]<0)!==(depth[r]<0))ring.push(add(l,r))
    }
    for(let j=2;j<ring.length;j++)t.idx.push(ring[0],ring[j-1],ring[j])
  }
  return t
}
function image(source,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const g=cropped(source,from,f)
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,197)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001||a[2]<=0||b[2]<=0||c[2]<=0)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=point(g.norm,i),view=-dot(n,f)
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]+.32*n[2])+.28*Math.max(0,view)
      return g.tint.slice(i*4,i*4+3).map(v=>amount*v*255)
    })
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z>=depth[j])continue
      depth[j]=z
      for(let c=0;c<3;c++)data[3*j+c]=Math.min(255,Math.round(rgb[0][c]*(1-i-k)+rgb[1][c]*i+rgb[2][c]*k))
    }
  }
  for(let k=0;k<depth.length;k++)if(Number.isFinite(depth[k])){
    let ao=0
    for(const j of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
      if(depth[k+j]+.13<depth[k])ao+=.037
      if(depth[k+j*6]+.81<depth[k])ao+=.022
      if(depth[k+j*23]+2.8<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

const {createRequire}=await import('node:module')
const sharp=photos&&createRequire(new URL('station.ts',root))('sharp')




const W=782,H=414,gap=5
async function shot(list,row,col,mesh,eye,target,focal){
  const {data}=image(mesh,eye,target,focal,W*2,H*2)
  const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
  list.push({input,left:(W+gap)*col,top:(H+gap)*row})
}
async function plate(list,n,col,name){
  const create={width:col*W+(col-1)*gap,height:n*H+(n-1)*gap,channels:3,background:'#262c33'}
  await sharp({create}).composite(list).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(name)
}


const {edge,side,front}=galleryWalls(4),sx=-(edge+side)*.5+shopWindow(edge-side,-1).store
const toWorld=([x,y,z])=>[x+sx,y,z+front]
const local=p=>sub(p,[sx,0,front])
const perspectives=[
 [[0,1.61,6.343],[0,1.969,-.968],.769],
 [[4.963,1.439,4.332],[.226,1.97,-.881],.867],
 [[-4.148,1.68,4.998],[.168,1.97,-.992],.804],
 [[.108,1.519,1.589],[.051,1.466,-.861],.708],
 [[-2.632,1.685,1.571],[-3.116,1.827,-.916],.797],
 [[2.519,1.605,1.446],[3.457,1.85,-.937],.832]]
function draw(theme,family,level,control){
 const w=new Works()
 globalThis.previous=control
 const pieces=[]
 globalThis.measure=(fn,args)=>{
   const g=args[0].t,low=g.pos.length/3,first=g.idx.length
   fn(...args)
   pieces.push({low,high:g.pos.length/3,first,last:g.idx.length})
 }
 drawStreet(w,{family,level,theme,variant:0})
 const t=w.g,tag=[theme,family,level,control?'control':'active'].join('/')
 assert(pieces.length===(level===2?1:0),tag+' count '+pieces.length)
 const range=pieces[0],tri=t.idx.length/3,v=t.pos.length/3,lights=[]
 if(family===94&&level===2){
   for(let i=range.low;i<range.high;i++){
     const p=local(point(t.pos,i))
     if(t.finish[i*2+1]===70&&p[1]>1.99&&Math.abs(p[0])<2.207)
       lights.push(...p,...point(t.norm,i),...t.tint.slice(i*4,i*4+3))
   }
   assert(lights.length>340,tag+' title wrong frame')
 }
 const prep=finished(prepareWorks(w,false,true))
 const {position:pos,normal:norm,indices:idx,color:tint}=prep.data
 assert(pos.length===3*v&&idx.length===3*tri)
 const result={tri,v,lights,range,data:prep.data,panel:prep.panel,pos,idx,tint,norm,tag,cost:range?(range.last-range.first)/3:0}
 return result
}
function view(s){
 const out={pos:[],idx:[],norm:[],tint:[],finish:[]},hits=new Map()
 const pa=i=>local(point(s.pos,i))
 for(let j=0;j<s.idx.length;j+=3){
   const ids=Array.from(s.idx.slice(j,j+3)),points=ids.map(pa)
   if(points.every(p=>p[2]<-1.679)||points.every(p=>p[2]>.49)||
     points.every(p=>p[0]<-6.24)||points.every(p=>p[0]>6.24)||
     points.every(p=>p[1]>3.6)||points.every(p=>p[1]<.28))continue
   for(let k=0;k<ids.length;k++){
     const i=ids[k]
     if(!hits.has(i)){
       hits.set(i,out.pos.length/3)
       out.pos.push(...points[k]);out.norm.push(...point(s.norm,i))
       out.tint.push(...s.tint.slice(4*i,4*i+4));out.finish.push(s.panel[4*i+3],s.panel[4*i+2])
     }
     out.idx.push(hits.get(i))
   }
 }
 return out
}
function photosphere(s){
 const letters=[],solid=[]
 for(let j=0;j<s.idx.length;j+=3){
   const ids=s.idx.slice(j,j+3)
   const [a,b,c]=ids.map(i=>point(s.pos,i))
   if(Math.max(a[2],b[2],c[2])< -1.091)continue
   const m=s.finish[2*ids[0]+1]
   const centre=a.map((x,k)=>(x+b[k]+c[k])/3)
   if(m===70&&centre[1]>2.065&&Math.abs(centre[0])<2.184&&centre[2]<-1.061){
      letters.push(centre,a.map((x,k)=>.82*x+.18*centre[k]),b.map((x,k)=>.82*x+.18*centre[k]),c.map((x,k)=>.82*x+.18*centre[k]))
   }
   if(m!==70&&Math.max(a[2],b[2],c[2])>-1.0745)
     solid.push({a,u:sub(b,a),v:sub(c,a),
       lo:a.map((x,k)=>Math.min(x,b[k],c[k])),hi:a.map((x,k)=>Math.max(x,b[k],c[k]))})
 }
 assert(letters.length>210)
 const stopped=(p,target)=>{
   const d=sub(target,p)
   const lo=p.map((x,k)=>Math.min(x,target[k])),hi=p.map((x,k)=>Math.max(x,target[k]))
   for(const t of solid){
     if(hi[0]<t.lo[0]||lo[0]>t.hi[0]||hi[1]<t.lo[1]||lo[1]>t.hi[1]||hi[2]<t.lo[2]||lo[2]>t.hi[2])continue
     const k=cross(d,t.v),det=dot(t.u,k)
     if(Math.abs(det)<1.e-9)continue
     const q=sub(p,t.a),x=dot(q,k)/det
     if(x<0||x>1)continue
     const l=cross(q,t.u),y=dot(l,d)/det
     if(y<0||x+y>1)continue
     const u=dot(t.v,l)/det
     if(u>.00001&&u<.99998)return true
   }
   return false
 }
 const hidden=[],eyes=perspectives.slice(0,3).map(v=>v[0])
 for(const k of [-1,0,1])for(const y of [1.327,1.782])eyes.push([k*3.44,y,4.313])
 for(const eye of eyes)hidden.push(letters.filter(p=>stopped(eye,p)).length)
 let blocked=0
 for(let i=-8;i<=8;i++)for(let j=0;j<=13;j++){
   const x=i*.035,y=1.216+j*.046
   if(stopped([x,y,.6],[x,y,-1.064]))blocked++
 }
 return {hidden,rays:letters.length*eyes.length,blocked}
}
function compare(a,b){
 ok(a.tri===b.tri&&a.v===b.v,b.tag,'geometry')
 for(const key of Object.keys(a.data)){
    const x=a.data[key],y=b.data[key]
    if(ArrayBuffer.isView(x))ok(Buffer.from(x.buffer,x.byteOffset,x.byteLength)
      .equals(Buffer.from(y.buffer,y.byteOffset,y.byteLength)),b.tag,key)
 }
 if(a.panel)ok(Buffer.from(a.panel.buffer).equals(Buffer.from(b.panel.buffer)),b.tag,'panel')
}
let renders=0,checks=0,rays=0
for(const theme of (process.env.THEMES||'alpine,ice,badlands').split(',')){
 for(const family of [95,98,94])for(const level of family===94?[0,1,2]:[2]){
   const a=draw(theme,family,level,true),b=draw(theme,family,level,false)
   renders+=2
   if(family!==94||level!==2){
      compare(a,b);checks++
      continue
   }
   ok(a.lights.length===b.lights.length&&a.lights.every((v,i)=>b.lights[i]===v),theme,'emission geometry')
   ok(a.tri-a.cost===b.tri-b.cost,theme,'cost leak')
   ok(b.cost<=4800&&b.tri<=a.tri+3650&&b.tri<a.tri*1.08,theme,'full D2 cost',b.tri,a.tri,b.cost)
   const old=view(a),active=view(b)
   const initial=photosphere(old),current=photosphere(active)
   ok(initial.rays===current.rays&&current.hidden.every((v,i)=>v<=initial.hidden[i]),theme,'letter rays',current.hidden)
   ok(current.blocked===0,theme,'handover',current.blocked)
   rays+=current.rays
   console.log({theme,baseline:a.tri,active:b.tri,desk:b.cost,growth:(100*(b.tri/a.tri-1)).toFixed(3),vertices:b.v,initial,current})
   if(photos){
      const shots=[]
      for(const [j,camera]of [0,0,1,2,3,4,5].entries()){
        const [eye,target,fov]=perspectives[camera]
        await shot(shots,Math.floor(j/2),j%2,j===0?old:active,eye,target,.5*H/W/Math.tan(fov*.5))
      }
      await shot(shots,3,1,active,[.71,1.867,3.732],[.193,1.802,-.899],.698)
      await plate(shots,4,2,'boothGlass-'+theme+'.jpg')
   }
 }
}
console.log({renders,checks,rays,failures})
assert.deepEqual(failures,[])
