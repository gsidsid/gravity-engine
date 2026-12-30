// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/afterdeckTie.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=816,H=459,gapPixels=5
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs}=Math
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(point(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    if(a[2]<=0||b[2]<=0||c[2]<=0)continue
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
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
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}

function planes(g,a,lo=-Infinity){
  const {pos,idx,uv}=g
  const triangles=[],u=(a+1)%3,v=(a+2)%3
  for(let n=0;n<idx.length;n+=3){
    const [p,q,r]=idx.slice(n,n+3).map(i=>point(pos,i))
    if(max(p[a],q[a],r[a])<lo)continue
    const b=sub(q,p),c=sub(r,p),det=b[u]*c[v]-b[v]*c[u]
    if(abs(det)<1e-12)continue
    const band=Math.floor((-4-uv[2*idx[n]+1])*.5)
    triangles.push({mat:g.finish[2*idx[n]+1],p,b,c,det,band,l:min(p[u],q[u],r[u]),h:max(p[u],q[u],r[u]),
      k:min(p[v],q[v],r[v]),j:max(p[v],q[v],r[v])})
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat} of triangles){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

// Measure only visible surfaces of the production car. Test the
// opening between each pair of blades, the window above, registration
// die, the actual emitting ribbons, lower ducts and glazed rail return.

const mm=x=>+(x*1000).toFixed(2),range=a=>[mm(min(...a)),mm(max(...a))]

// The first two frames repeat the #392 macro cameras with the
// model-space eyes, targets and bounding boxes used by wingsLens.
function frame(from,aim,box){
  const f=unit(sub(aim,from)),u=unit(cross(f,[0,1,0])),v=unit(cross(u,f))
  const aspect=16/9
  let mx=0,my=0
  for(const x of box[0])for(const y of box[1])for(const z of box[2]){
    const r=sub([x,y,z],from),d=max(.2,dot(f,r))
    mx=max(mx,abs(dot(u,r))/d)
    my=max(my,abs(dot(v,r))/d)
  }
  const fov=max(.235,min(1.103,2*Math.atan(max(mx/(aspect*.829),my/.795))))
  return [from,aim,.5/aspect/Math.tan(fov/2)]
}
const poses=[
  frame([.897,.703,-4.291],[.144,.485,-2.143],[[-.62,.887],[.134,.829],[-2.208,-1.945]]),
  frame([-2.426,.509,-2.727],[-.776,.404,-1.878],[[-.934,-.658],[.139,.746],[-2.208,-1.442]]),
  [[.811,.376,-3.12],[.292,.348,-2.138],1.035]
]
let rays=0
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,17,d)
    const {g}=work,count=g.idx.length/3
    check(count<=[6000,26000,62000][d],key,'budget',count)
    const idx=[]
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3)
      if(ids.some(j=>g.pos[j*3+2]<-2.018))idx.push(...ids)
    }
    const surface=planes({...g,idx,pos:g.pos,finish:g.finish,uv:g.uv},2)
    const side=planes({pos:g.pos,idx,finish:g.finish,uv:g.uv},0)
    const data=[]
    for(const s of [-1,1]){
      const hit=(x,y)=>{
        rays++
        return surface(x*s,y)[0]??{d:0,mat:-1}
      }
      const depth=(x,y)=>-hit(x,y).d
      // A horizontal traverse through the extractor must encounter
      // complete pressed metal behind every rib, without painted plates.
      const bed=Array.from({length:421},(_,i)=>hit(.29+.001*i,.423))
      const heights=bed.map(p=>-p.d)
      check(bed.every(p=>p.mat!==69&&p.d<-2.09),key,s,'exposed shell',range(heights))
      const pitches=[]
      let open=false
      for(let i=9;i<heights.length-9;i++){
        const shoulder=max(min(...heights.slice(i-9,i)),min(...heights.slice(i+1,i+10)))
        const raised=heights[i]-shoulder>.003
        if(!open&&raised)pitches.push(i)
        open=raised
      }
      if(d===2)check(pitches.length>=14&&pitches.length<=19,key,s,'incomplete core',pitches)
      if(d){
        for(const x of [.31,.428,.545,.642,.718]){
          const blades=[]
          let was=false
          for(let y=367;y<=487;y++){
            const proud=depth(x,.001*y)>2.142
            if(proud&&!was)blades.push(y)
            was=proud
          }
          check(blades.length===2,key,s,'circuit',x,blades)
        }
        const rear=depth(.111,.227)
        const land=depth(.133,.227)
        const edge=depth(.128,.308)
        check(abs(land-2.152)<.0001&&edge-land>.034,key,s,'shoe clearance',mm(land),mm(edge))
        if(d===2){
          // x=.077 is on the 184 mm wide rubber seal. The exposed
          // plate is visible at x=.133, outside both lock heads.
          const seal=depth(.077,.227)
          check(abs(seal-2.154)<.0001&&abs(rear-seal-.005)<.0001,key,s,'seal height',mm(seal))
          const handle=depth(.024,.219)-depth(.024,.24)
          check(handle>.015&&handle<.022&&rear-land>.005&&rear-land<.009,key,s,'recovery',mm(handle),mm(rear-land))
        }
      }
      // The colour bridge continues into the shoulder with a distinct
      // hard lower edge. Check it at close, medium and silhouette scales.
      const returns=[]
      for(const x of [.704,.728,.751,.768]){
        const lip=hit(x,.308),under=hit(x,.266)
        check(lip.mat===69&&under.mat!==69,key,s,'rolling end',x,lip.mat,under.mat)
        check(under.d-lip.d>.013&&under.d-lip.d<.077,key,s,'undercut',x,mm(under.d-lip.d))
        returns.push(under.d-lip.d)
      }
      // In the final transverse section the lower return is drawn
      // flat between both lips. The deep pressure aperture lives only
      // on the rear plane, never projecting out of the car's side.
      const section=[]
      for(let i=0;i<=18;i++){
        const z=-2.049+.002*i
        const column=[]
        for(let j=0;j<=48;j++){
          const y=.181+.0026*j
          const face=side(y,z).at(s>0?-1:0)
          column.push(face?.d*s)
          rays++
        }
        const bulk=max(...column)-min(...column)
        check(column.every(x=>x>.834&&x<.874),key,s,'open side',mm(z),range(column))
        check(bulk<.019,key,s,'separate shoes',mm(z),mm(bulk))
        section.push(bulk)
      }
      data.push({core:pitches.length,land:range(heights),returns:range(returns),bridgeMM:range(section)})
    }
    console.log(key,JSON.stringify({count,data}))
    if(!sharp)continue
    for(const [i,p] of poses.entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i*(W+gapPixels),top:(2-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:W*3+2*gapPixels,height:H*3+2*gapPixels,channels:3,background:'#162028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('afterdeckTie-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size,rays})
if(flags.size)process.exitCode=1
