// Hosted. Run alongside lanternChest.mjs + kerbCabinet.mjs. Optional contact
// sheet compares all three drawings from four fixture-side views.
// SHEET=1 THEMES=badlands node tools/capital/dispatch/lanternSpan.mjs
import {createRequire} from 'node:module'
import {Works,root,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
const {lantern}=await library('../urban/lantern.ts')
const {dot,unit,sub,cross}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const at=(a,i)=>a.slice(i*3,i*3+3), series=(a,b,t)=>a+(b-a)*t
const W=737,H=411,gap=3
const fixtures={
  // Live instance counts from the respective *-models.json in the flight
  // archive for resident / fixture / hardware street lanterns. Repriced at draw time.
  badlands:{count:[['370/vesper',78,0,0],['371/cinema',83,5,1]],was:[644,2760,12700],
    y:8.83,walk:4.84,deck:.114,pin:[.079,.189,.228]},
  alpine:{count:[['371/cinema',62,8,1]],was:[632,2932,13215],
    y:8.46,walk:4.35,deck:.099,pin:[.098-1.436-.738,.088,.196]},
  ice:{count:[['371/cinema',83,5,1]],was:[630,2430,12080],
    y:7.64,walk:4.19,deck:.152,pin:[-.953,.137,.269]},
}
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const errors=[],check=(ok,...label)=>{if(!ok&&errors.length<24)errors.push(label)}
const {abs,min,max}=Math
let seats=0,openings=0,contacts=0,rays=0,energy=0,old=0,next=0
// Return all material intersections of a side-on ray through the pole.
// Count only true central sky between the blades, not an emissive mask.
function caster(g){
  const tri=[]
  for(let k=0;k<g.idx.length;k+=3) {
    const [j,p,q]=g.idx.slice(k,k+3)
    const a=at(g.pos,j), b=sub(at(g.pos,p),a), c=sub(at(g.pos,q),a)
    const D=b[1]*c[2]-c[1]*b[2]
    if(abs(D)>1e-12)tri.push([a,b,c,D,g.finish[2*j+1]])
  }
  return(y,z)=>{
    rays++
    const list=[]
    for(const [a,b,c,D,stock] of tri) {
      const dy=y-a[1],dz=z-a[2],u=(dy*c[2]-dz*c[1])/D,v=(dz*b[1]-dy*b[2])/D
      if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)list.push([a[0]+u*b[0]+v*c[0],stock])
    }
    return list.sort((a,b)=>a[0]-b[0])
  }
}
function registration(g) {
  const faces=[],heads=[]
  for(let j=0;j<g.pos.length/3;j++){
    const stock=g.finish[j*2+1]
    if(stock===70||stock===90||stock===91){
      const p=at(g.pos,j)
      faces.push([stock,...p,...at(g.norm,j),...g.uv.slice(2*j,2*j+2)])
      if(stock===70)heads.push(p)
    }
  }
  return {heads,faces:JSON.stringify(faces)}
}

// The 11 mm bevel is an inward reveal. Its front face must be reachable
// from pavement level. An inverted reveal still passes topology, joint,
// reference normal/triangle consistency and centre-point photometry checks.
function bezel(g,tag,heads){
  for(let i=0;i<3;i++){
    const points=heads.slice(i*4,i*4+4), x=points.map(v=>v[0]), z=points.map(v=>v[2])
    const y=points[0][1],cx=(min(...x)+max(...x))/2,cz=(min(...z)+max(...z))/2
    const w=(max(...x)-min(...x))/.76,l=(max(...z)-min(...z))/.844
    const samples=[]
    for(const s of [-1,1])for(const t of [-.74,0,.74]){
      samples.push([cx+s*w*.4255,cz+t*l*.422])
      samples.push([cx+t*w*.38,cz+s*l*.4465])
    }
    const bins=samples.map(()=>[])
    for(let j=0;j<g.idx.length;j+=3){
      const idx=g.idx[j]
      if(Math.abs(g.pos[idx*3+1]-y)>.01101)continue
      const a=at(g.pos,idx),b=sub(at(g.pos,g.idx[j+1]),a),c=sub(at(g.pos,g.idx[j+2]),a)
      const d=b[0]*c[2]-c[0]*b[2]
      if(Math.abs(d)<1e-12)continue
      samples.forEach(([u,v],k)=>{
        const dx=u-a[0],dz=v-a[2],f=(dx*c[2]-dz*c[0])/d,h=(dz*b[0]-dx*b[2])/d
        if(f< -1e-7||h< -1e-7||f+h>1.0000001)return
        // A pavement ray intersects the middle of the reveal here.
        if(Math.abs(a[1]+f*b[1]+h*c[1]-y+.0055)<.00001)
          bins[k].push([g.norm[idx*3+1],g.finish[idx*2+1]])
      })
    }
    bins.forEach((hits,k)=>{
      check(hits.length>0&&hits.every(([ny,m])=>ny<-.91&&(m===65||m===68)),tag,'reversed aperture seat',i,k,hits)
      seats++
    })
  }
}
function structure(tag,cfg,lod,heads,ray){
  const {walk,y,pin,deck}=cfg
  const through=(y,z,r,part)=>{
    const hits=ray(y,z)
    check(hits.length>=2&&abs(hits[0][0]+r)<.00001&&abs(hits.at(-1)[0]-r)<.00001,tag,part,hits)
    contacts+=2
  }
  if(!lod)through(y+pin[0],pin[1],pin[2],'street pivot')
  if(!lod)through(walk-.241,-.101,.221,'promenade pivot')
  for(let i=0;i<3;i++) {
    const seat=heads.slice(i*4,i*4+4)
    const edge=seat.map(v=>v[2]),z=.5*(min(...edge)+max(...edge)),l=(max(...edge)-min(...edge))/.844
    const low=seat[0][1]+deck,h=(i<2?y:walk)
    // Inspect the section 47% up the opening from the lid. The inner
    // support, a visible cable and real air gaps to both must all exist.
    const t=low+(h-low)*.47
    let holes=0, web=0, lead=0
    for(let n=-112;n<=112;n++) {
      const q=n*.003
      const seen=ray(t,z+l*q)
      const side=n>0?1:2
      if(!seen.length&&abs(q)<.16)holes|=side
      if(seen.some(([,m])=>m===73)&&abs(q)<.181)lead++
      if(seen.length&&abs(q)>.128&&abs(q)<.317)web|=side
    }
    check(holes===3&&web===3&&lead>=3,tag,'window',i,holes,web,lead)
    openings+=2
  }
  // Cross-test the central, swept return into the finder at a height
  // chosen away from the hardwired sign face itself.
  const drop=ray(walk-.784,-.298)
  check(drop.length>=2&&drop.at(-1)[0]>.132,tag,'supply drop',drop)
  contacts+=2
  const y0=(cfg===fixtures.alpine?2.57:cfg===fixtures.badlands?2.38:2.73)+.376
  for(let n=1;n<5;n++){
    const y=series(y0,walk-.784,n/5)
    const arc=ray(y,series(-.322,-.298,n/5)).filter(([,m])=>m===73)
    check(arc.length>=2&&arc[0][0]>.049&&arc.at(-1)[0]<.173,tag,'service connection',n,arc)
    contacts+=2
  }
}
function image(w,from,target,fov){
  const f=unit(sub(target,from)),r=unit(cross(f,[0,1,0])),u=unit(cross(r,f))
  const focal=(W*711/1264)*.5/Math.tan(.5*fov),clip=.15
  const projected=([a,b,c])=>[W*.5+focal*a/c,H*.5-focal*b/c,1/c]
  const depth=new Float64Array(W*H).fill(Infinity),features=new Uint8Array(depth.length)
  const data=Buffer.alloc(3*depth.length,181)
  function draw(a,b,c,rgb,feature){
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<=1e-6)return
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),r=Math.min(W,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),d=Math.min(H,Math.ceil(Math.max(a[1],b[1],c[1])))
    for(let y=t;y<d;y++)for(let x=l;x<r;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(u[0]*dy-u[1]*dx)/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+y*W
      if(z>=depth[j])continue
      depth[j]=z
      features[j]=feature
      for(let f=0;f<3;f++)data[j*3+f]=rgb[f]
    }
  }
  {
    const {g}=w,coords=[]
    for(let i=0;i<g.pos.length;i+=3){
      const q=sub(g.pos.slice(i,i+3),from)
      coords.push([dot(q,r),dot(q,u),dot(q,f)])
    }
    for(let k=0;k<g.idx.length;k+=3){
      const ids=[g.idx[k],g.idx[k+1],g.idx[k+2]]
      const v=ids.map(i=>coords[i])
      if(v.every(p=>p[2]<=clip))continue
      const poly=[]
      for(let j=0;j<3;j++){
        const a=v[j],b=v[(j+1)%3]
        if(a[2]>=clip)poly.push(projected(a))
        if((a[2]<clip)!==(b[2]<clip)){
          const t=(clip-a[2])/(b[2]-a[2])
          poly.push(projected([series(a[0],b[0],t),series(a[1],b[1],t),clip]))
        }
      }
      const n=at(g.norm,ids[0]),view=Math.max(0,-dot(n,f))
      const stock=g.finish[2*ids[0]+1],pole=g.pos[ids[0]*3+1]
      const flag=(stock===90||stock===91)?3:pole<1.29?2:1
      const light=flag===3?1.16:.426+.34*Math.max(0,n[1])+.645*Math.max(0,.747*n[1]+.637*dot(n,r)-.58*dot(n,f))+.371*view
      const rgb=flag===3?[78,163,146]:g.tint.slice(ids[0]*4,ids[0]*4+3).map(v=>Math.min(255,Math.round(255*v*light)))
      for(let j=1;j<poly.length-1;j++)draw(poly[0],poly[j],poly[j+1],rgb,flag)
    }
  }
  const count=[0,0,0,0]
  for(let j=0;j<depth.length;j++){
    count[features[j]]++
    if(!Number.isFinite(depth[j]))continue
    let ao=0
    for(const k of [-1,1,-W,W,-W-1,-W+1,W-1,W+1]){
      if(depth[j+k]<depth[j]-.014)ao+=.029
      if(depth[j+4*k]<depth[j]-.063)ao+=.019
      if(depth[j+17*k]<depth[j]-.25)ao+=.014
    }
    for(let k=0;k<3;k++)data[j*3+k]*=1-ao
  }
  return {data,count}
}




for(const theme of themes){
  const cfg=fixtures[theme],views=[],{y:h,walk}=cfg
  let reference='',drawn=[]
  for(const lod of [0,1,2]){
    const tag=theme+'/'+lod,w=new Works(),g=w.g,finish=capture(w)
    lantern(w,theme,lod)
    const parts=finish(),tris=g.idx.length/3
    const {heads,faces}=registration(g)
    console.log(tag,{triangles:tris,prior:cfg.was[lod],vertices:g.pos.length/3,operations:parts.length})
    if(!reference)reference=faces
    check(faces===reference&&heads.length===12,tag,'source and legend registration')
    energy+=heads.length/4
    if(lod)check(tris<=cfg.was[lod]+(lod===1?115:400),tag,'fitting cost')
    else check(tris<=650,tag,'streamed fallback cost')
    drawn.push(tris)
    bezel(g,tag,heads)
    structure(tag,cfg,lod,heads,caster(g))
    if(!sharp)continue
    const row=(k,eye,target,fov)=>{
      const {data,count}=image(w,eye,target,fov)
      check(count[1]+count[2]>12000,tag,'framing',k,count)
      views.push({input:data,raw:{width:W,height:H,channels:3},left:lod*(W+gap),top:k*(H+gap)})
    }
    row(0,[-12.84,1.38,3.68],[0,h-.263,1.874],.248)
    row(1,[3.84,walk-.88,-1.95],[0,walk-.327,-.773],.371)
    row(2,[1.297,h-.663,3.084],[0,h-.088,2.28],.663)
    row(3,[-1.546,1.262,1.698],[0,.639,.076],.692)
  }
  for(const [place,...instances] of cfg.count){
    const price=tris=>tris.reduce((sum,v,i)=>sum+v*instances[i],0)
    const from=price(cfg.was),to=price(drawn)
    old+=from;next+=to
    console.log(place,theme,{instances,from,to,extra:to-from,increase:(100*(to/from-1)).toFixed(2)+'%'})
  }
  if(sharp)await sharp({create:{width:3*W+2*gap,height:H*4+3*gap,channels:3,background:'#1a2025'}})
    .composite(views).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('lanternSpan-'+theme+'.jpg')
}
console.log({contacts,seats,openings,energy,rays,old,next,aggregate:next-old,errors})
if(errors.length)process.exitCode=1
