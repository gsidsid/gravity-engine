// Hosted inspection of the production six-lane deck. Replay road and
// camera inputs captured by flight 225 (Frost) and 227 (Range). Keep
// photographs independent of Vite, GPU and arbitrary local alignments.
// The Copper view borrows the Range alignment for a material comparison.
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
const {deck}=await library('../urban/motorways/deck.ts')
const {profiles,bend}=await library('mobility/ordinary/curvature.ts')
const {workSide}=await library('mobility/ordinary/workSide.ts')
const {trusses}=await library('../urban/motorways/section.ts')
const {first,pitch}=await library('../urban/motorways/timetable.ts')
const {dot,sub,unit,cross}=await library('../vessel/geometry.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {bufferBytes}=await library('layers/residency.ts')
const failures=[]
const check=(ok,...m)=>{if(!ok)failures.push(m)}
const sheet=process.env.SHEET==='1'
const sharp=sheet?createRequire(new URL('station.ts',root))('sharp'):null
const at=(p,i)=>p.slice(3*i,3*i+3)
const fmt=x=>+x.toFixed(5)
const series=(a,b,t)=>a+(b-a)*t
const W=1016,H=490,gap=3
const sources=
{"alpine":{"flight":"227","road":[[7850.057898836386,553,8805.423223034766,5272,2],[8174.335540741892,553,8564.466772695283,5272,1],[8201.791055961898,553,8544.550871071224,0,0],[8229.697896533871,553,8525.242360204547,0,0],[8258.036374277588,553,8506.514743868875,0,0],[8286.786801012828,553,8488.341525837825,0,0],[8315.929488559364,553,8470.696209885013,0,0],[8345.444748736976,553,8453.552299784065,0,0],[8375.312893365444,553,8436.883299308594,0,0],[8405.51423426454,553,8420.662712232224,0,0],[8436.029083254041,553,8404.864042328574,0,0],[8466.837752153731,553,8389.46079337126,0,0],[8497.92055278338,553,8374.426469133905,0,0],[8529.257796962767,553,8359.734573390126,0,0],[8560.829796511673,553,8345.358609913545,5273,3],[8593.25586249452,553,8330.992597720453,0,0],[8625.884805316553,553,8316.899615873366,0,0],[8658.695729412191,553,8303.051543254453,0,0],[8691.667739215854,553,8289.420258745875,0,0],[8724.77993916196,553,8275.977641229802,0,0],[8758.01143368493,553,8262.6955695884,0,0],[8791.341327219181,553,8249.545922703834,0,0],[8824.748724199133,553,8236.500579458272,0,0],[8858.212729059209,553,8223.53141873388,0,0],[8891.712446233823,553,8210.610319412825,0,0],[8925.226980157398,553,8197.709160377271,0,0],[8958.735435264354,553,8184.799820509386,0,0],[8992.216915989107,553,8171.854178691338,0,0],[9025.65052676608,553,8158.844113805291,0,0],[9059.01537202969,553,8145.7415047334125,0,0],[9092.290556214357,553,8132.5182303578695,0,0],[9125.4551837545,553,8119.146169560827,0,0],[9158.488359084537,553,8105.597201224453,0,0],[9191.369186638893,553,8091.843204230912,5103,3],[9224.430729409267,553,8077.702868194641,0,0],[9257.293664567138,553,8063.295247310193,0,0],[9289.936408777587,553,8048.5912948641735,0,0],[9322.337378705684,553,8033.561964143188,0,0],[9354.47499101651,553,8018.178208433842,0,0],[9386.327662375143,553,8002.410981022742,0,0],[9417.873809446652,553,7986.231235196492,0,0],[9449.09184889612,553,7969.6099242416985,0,0],[9479.960197388618,553,7952.518001444967,0,0],[9510.457271589225,553,7934.926420092903,0,0],[9540.561488163019,553,7916.806133472112,0,0],[9570.251263775073,553,7898.128094869201,0,0],[9599.505015090466,553,7878.863257570774,0,0],[9628.30115877427,553,7858.982574863437,0,0],[9656.618111491565,553,7838.457000033797,5105,1],[10014.607785476359,553,7572.450621688724,5105,2]],"axis":[0.8026674304591759,0.5964268572759479],"camera":{"center":[9164.361548076766,553.014,8105.686663171962],"from":[9158.781914369985,554.5386144,8103.831669973986],"at":[9164.287669944384,553.72974,8105.717355541629],"fov":0.77719523270413,"tangent":[0.9234766547721096,-0.38365462083873564]}},"ice":{"flight":"225","road":[[-10332.163629985176,828,-2645.789652662323,4318,2],[-10382.89633821598,828,-2198.6585842768122,4318,1],[-10432.456720372691,828,-1761.8597734877508,4319,1],[-10485.083516873347,828,-1298.0352199474078,4321,1],[-10534.688831587911,828,-860.8403975260196,4321,2]],"axis":[-0.11273935162401047,-0.9936245964122455],"camera":{"center":[-10418.053899309707,828.014,-1910.2640087870893],"from":[-10413.724099262186,829.5386144,-1914.2422173807756],"at":[-10418.044880161577,828.72974,-1910.3434987548023],"fov":0.7771952327035598,"tangent":[-0.1127393516240129,0.9936245964122454]}}}

// Replay the survey chord and its neighbour on either side. These views
// are mid-route with no openings or terminal lifts. Preserve the actual
// traffic shear instead of pointing a square deck at the vehicle.
function sections({road,axis:[c,s],camera:{center}}){
  const {intervals}=trusses(road),bows=profiles(road,c,s),parts=[]
  for(let i=1;i<road.length;i++){
    const [a,,b]=road[i-1],[x,y,z]=road[i],len=intervals[i]-intervals[i-1]
    const n=Math.max(1,Math.round(len/36)),dx=(x-a)/(36*n),dz=(z-b)/(36*n),den=dx*c-dz*s
    for(let k=0;k<n;k++){
      const t=(k+.5)/n,u=series(a,x,t),v=series(b,z,t),X=center[0]-u,Z=center[2]-v
      const d=Math.hypot(X,Z)
      if(d>65)continue
      const origin=[(X*c-Z*s)/den,center[1]-y,(Z*dx-X*dz)/den]
      const world=([px,py,pz])=>[u+px*dx+pz*s,y+py,v+px*dz+pz*c]
      const normal=([x,y,z])=>unit([(x*c-dz*z)/den,y,(dx*z-x*s)/den])
      parts.push({origin,world,normal,i,k,n,dx,dz,d,work:workSide(road[0][3],i,k,n,len/n),code:n===1?bows[i]:0})
    }
  }
  parts.sort((a,b)=>Math.abs(a.origin[0])-Math.abs(b.origin[0]))
  assert(parts.length>1)
  const {origin:[px,py,pz],code,work}=parts[0]
  check(Math.abs(px)<=18.001&&Math.abs(py-.014)<.0001&&Math.abs(Math.abs(pz)-first)<.001,'vehicle origin',[px,py,pz])
  check(!work,'clear approach',work)
  console.log('survey',parts[0].i,parts[0].k,code,[px,py,pz].map(fmt))
  return parts
}

function sectionShift(code){
  const rows=bend(code)?.rows
  return x=>{
    if(!rows)return 0
    let i=1
    while(i+1<rows.length&&x>rows[i].x)i++
    const a=rows[i-1],b=rows[i]
    return series(a.offset,b.offset,(x-a.x)/(b.x-a.x))
  }
}

// Horizontal silhouette from the motorist's side, measured from the
// true curved datum every 25 mm. Ignore paint and stock changes here.
function relief(g,code,h,s,outer){
  const {pos,idx}=g,slots=1440,step=36/slots,row=new Float64Array(slots).fill(-Infinity)
  const shift=sectionShift(code)
  for(let i=0;i<idx.length;i+=3){
    const v=[at(pos,idx[i]),at(pos,idx[i+1]),at(pos,idx[i+2])]
    if(v.every(p=>p[1]<h)||v.every(p=>p[1]>=h))continue
    const hits=[]
    for(let j=0;j<3;j++){
      const a=v[j],b=v[(j+1)%3]
      if((a[1]>=h)===(b[1]>=h))continue
      const t=(h-a[1])/(b[1]-a[1])
      hits.push([series(a[0],b[0],t),series(a[2],b[2],t)])
    }
    if(hits.length!==2)continue
    const [[x,z],[v2,z2]]=hits.sort(([x],[y])=>x-y)
    if(v2-x<1e-9)continue
    const lo=Math.max(0,Math.ceil((x+18)/step-.5-1e-8)),hi=Math.min(slots-1,Math.floor((v2+18)/step-.5+1e-8))
    for(let k=lo;k<=hi;k++){
      const u=-18+(k+.5)*step,q=s*(series(z,z2,(u-x)/(v2-x))-shift(u))
      if(outer?q>11.8:q>0&&q<.441)row[k]=Math.max(row[k],outer?13-q:q)
    }
  }
  return row
}
function inspect(theme,lod,item){
  const {w,code}=item,g=w.g,label=[theme,lod,code].join('/')
  let top=0
  const colors=new Set(),rib=[]
  for(let k=0;k<g.idx.length;k+=3){
    const i=g.idx[k],j=g.idx[k+1],v=g.idx[k+2]
    if(g.pos[3*i+1]!==1.05||g.pos[3*j+1]!==1.05||g.pos[3*v+1]!==1.05||Math.abs(g.pos[3*i+2])>.4)continue
    const [a,b,c]=[i,j,v].map(q=>at(g.pos,q))
    top+=Math.abs(cross(sub(b,a),sub(c,a))[1])*.5
    colors.add(g.tint.slice(i*4,i*4+3).join())
  }
  check(Math.abs(top-36*.44)<.00001&&colors.size>=(lod===2&&theme!=='badlands'?4:3),label,'coping',top,colors.size)
  for(const s of [-1,1]){
    const panel=relief(g,code,.624,s,false),beam=relief(g,code,.551,s,true)
    const lug=relief(g,code,1.121,s,true)
    const ratio=(a,t)=>fmt(a.filter(x=>x>t).length/a.length)
    const entry={s,sheet:ratio(panel,.269),access:ratio(panel,.341),rail:ratio(beam,.518),support:ratio(lug,.395)}
    check(panel.every(Number.isFinite)&&entry.sheet>.934&&entry.access>.048,label,'covers',entry)
    check(beam.every(Number.isFinite)&&entry.rail>.95,label,'shoulder',entry)
    check(entry.support>.036,label,'bearing',entry)
    check(Math.max(...panel)<=.44,label,'median clearance')
    rib.push(entry)
  }
  const n=g.idx.length/3,bake=prepareWorks(w,false,true)
  let out=bake.next()
  while(!out.done)out=bake.next()
  const bytes=bufferBytes(out.value)
  check(!out.value.optical&&out.value.data.indices.length===n*3,label,'upload')
  check(n<(lod===1?8150:24800)&&bytes<(lod===1?1.2:3.55)*1048576,label,'resident budget',n,bytes)
  console.log(label,{triangles:n,MiB:fmt(bytes/1048576),coping:fmt(top),stocks:colors.size,rib})
}


// Neutral tangent-light contact sheet only, not a game capture. Count
// real camera rays to assembled geometry with no car or traffic in front.
// Clip long, partly rearward road triangles at the eye before projection.
function image(parts,from,target,fov,outer){
  const f=unit(sub(target,from)),r=unit(cross(f,[0,1,0])),u=unit(cross(r,f))
  const focal=(W*711/1264)*.5/Math.tan(.5*fov),clip=.15
  const projected=([a,b,c])=>[W*.5+focal*a/c,H*.42-focal*b/c,1/c]
  const depth=new Float64Array(W*H).fill(Infinity),features=new Uint8Array(depth.length)
  const data=Buffer.alloc(3*depth.length,170)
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
  for(const {w:{g},world,normal,code} of parts){
    const coords=[],shift=sectionShift(code)
    for(let i=0;i<g.pos.length;i+=3){
      const q=sub(world(g.pos.slice(i,i+3)),from)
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
      const n=normal(at(g.norm,ids[0])),view=Math.max(0,-dot(n,f))
      const light=.47+.49*Math.max(0,n[1])+.41*Math.max(0,.85*n[1]+.34*dot(n,r)-.42*dot(n,f))+.212*view
      const rgb=g.tint.slice(ids[0]*4,ids[0]*4+3).map(v=>Math.min(255,Math.round(255*v*light)))
      const [x,y,z]=ids.map(j=>at(g.pos,j)).reduce((a,v)=>a.map((s,k)=>s+v[k]/3),[0,0,0])
      const b=Math.abs(z-shift(x))
      const flag=outer?(b>12&&y>.14?1:0):b<.45&&y>.17?(y>.97?2:y>.471&&y<.76&&b>.268?3:1):0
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

for(const theme of (process.env.THEMES||'alpine,ice,badlands').split(',')){
  const source=sources[theme]??sources.alpine
  const cuts=sections(source),tiles=[]
  console.log(theme,source.flight,theme==='badlands'?'borrowed Range alignment':'recorded traffic alignment')
  check(cuts[0].code===(theme==='ice'?0:2),theme,'survey curve',cuts[0].code)
  for(const lod of [1,2]){
    const parts=cuts.map(item=>{
      const w=new Works()
      deck(w,theme,lod,0,item.work,item.code)
      return {w,...item}
    })
    const {from,at:look,fov}=source.camera
    const {origin:[x],world}=parts[0]
    const post=8*Math.round(x/8)
    for(const [col,view] of [[from,look,fov],[world([post-2.072,1.277,first+pitch*2]),world([post,.753,12.53]),.617]].entries()){
      const {data,count}=image(parts,...view,col===1)
      console.log('rays',theme,lod,col?'shoulder':'median',count)
      if(col)check(count[1]>20000,theme,lod,'rail visibility',count)
      else check(count[1]>5500&&count[2]>4000&&count[3]>5500,theme,lod,'lid and sheet visibility',count)
      if(sheet)tiles.push({input:data,raw:{width:W,height:H,channels:3},left:col*(W+gap),top:(lod-1)*(H+gap)})
    }
    inspect(theme,lod,parts[0])
  }
  if(sheet)await sharp({create:{width:W*2+gap,height:H*2+gap,channels:3,background:'#141516'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('carrierway-'+theme+'.jpg')
}
console.log({flags:failures.length,examples:failures.slice(0,15)})
if(failures.length)process.exitCode=1
