// Hosted SEN foredraft gauge. Use the assembled mesh to measure each shutter, fin,
// mounting bracket and optical datum from the grille. First two images
// reproduce the #334 Copper and Alpine captures in vehicle coordinates.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=720,H=405,gapPixels=5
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

function compress(work){
  const p=work.g.pos
  for(const [start,end,v,u] of work.uniforms){
    if(abs(u-.343*.25)>1e-7||![-1.51,1.49].some(z=>abs(v+32+z)<1e-6))continue
    for(let i=start;i<end;i++){
      const q=i*3,y=p[q+1],z=p[q+2]+32+v
      if(y>=.0449)continue
      const cut=max(0,.343-Math.hypot(y-.343,z))
      const t=min(1,max(0,(cut-.008)/.025))
      p[q+1]+=max(0,.0119+cut-y)*(1-t*t*(3-2*t))
    }
  }
}

const mm=n=>+(1000*n).toFixed(3)
function street(center,[dx,dz],from,at,fov){
  const local=world=>{
    const [x,y,z]=sub(world,center)
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [local(from),local(at),.28125/Math.tan(fov/2)]
}
const poses=[
  street([8635.26330866152,360.014,6454.1953414577565],[.8756046910723188,-.4830283894059947],
    [8637.452246294166,361.47824428,6448.490384563237],[8635.333357036807,360.648212,6454.156699186604],.640116268709156),
  street([9842.667437864913,552.9885,7697.196982840501],[-.8026674304591764,.5964268572759474],
    [9836.568424790752,554.45274428,7696.822789509246],[9842.603224470477,553.622712,7697.2446969890825],.6401162687093305),
  [[0,.449,4.691],[0,.551,2.107],1.137],
  [[1.319,.546,3.026],[.643,.361,2.117],1.443],
  [[.151,.411,3.189],[0,.324,2.16],1.082],
  [[-2.294,.321,2.438],[-.761,.415,1.929],1.478]
]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=theme+'/'+d
    fleet(work,theme,17,d)
    const {g}=work,count=g.idx.length/3
    check(count<=[6000,26000,62000][d],key,'triangle budget',count)
    const sample=planes(g,2,2.037)
    const turns=[],ties=[],ledges=[],spans=[]
    const wing=planes(g,0)
    let rays=0,fold=1,shutter=1,post=1,level=0,rail=1,gap=0
    for(const sign of [-1,1]){
      const hit=(x,y)=>{
        rays++
        return sample(sign*x,y).at(-1)??{d:0,band:-1}
      }
      // Count the actual shutter lips and sample the open space
      // either side against the full condenser bed.
      for(const x of [.114,.188,.259,.31,.339]){
        const slices=Array.from({length:173},(_,i)=>hit(x,.244+i*.001).d)
        const blade=slices.map(z=>z>2.141)
        const edges=blade.filter((on,i)=>on&&!blade[i-1]).length
        const area=blade.filter(Boolean).length
        check(edges===(d?3:2)&&area<(d?54:36),key,'slot count/area',x,edges,area)
        const back=hit(x,.342).d
        check(back>2.111&&back<2.136,key,sign,x,'back of aperture',back)
        fold=min(fold,hit(x,.445).d-back)
        for(const y of (d?[.264,.32,.376]:[.282,.368])){
          const z=hit(x,y-.0037).d
          check(z>2.146&&z<2.168,key,sign,x,y,'pressure surface',z)
          shutter=min(shutter,z-back)
        }
      }
      if(d===2){
        const field=Array.from({length:350},(_,i)=>hit(i*.001,.342).d)
        const ribs=field.filter((z,i)=>z>2.1248&&!(field[i-1]>2.1248))
        check(ribs.length>=19&&ribs.length<=22,key,sign,'exposed radiator pitches',ribs.length)
      }
      // The broad bridge now carries the lamp directly. A dark
      // machined bleed slot separates its outside shoulder.
      const bridge=Array.from({length:101},(_,i)=>hit(.461+.001*i,.326))
      post=min(post,max(...bridge.map(p=>p.d))-hit(.16,d?.319:.282).d)
      if(d){
        const crest=bridge.slice(0,34)
        check(crest.filter(p=>p.mat===69&&p.d>2.17).length>=14,key,'painted nose support')
        const lip=max(...crest.map(p=>p.d)),step=min(...bridge.slice(52,88).map(p=>p.d))
        check(lip-step>.011&&lip-step<.041,key,'lost bleed profile',lip,step)
      }
      // Each brake guide overhangs a bypass which remains open
      // along its whole length. No cross slats bridge the exit.
      for(let j=0;j<=12;j++){
        const u=.199+j*.044,y=.214+.256*u
        const x=.699+.074*u+(d===2?.0055*Math.sin(Math.PI*u):0)
        const fin=hit(x,y),trench=hit(x+.029,y)
        check(fin.d>2.135&&fin.d-trench.d>.022,key,'guide clearance',sign,mm(x),mm(y),mm(fin.d),mm(trench.d))
      }
      for(const x of [.318,.371,.418,.531,.552,.643,.661,.689,.71,.717]){
        const band=x>.68?9:5
        let low=1,high=0
        for(let i=-15;i<=15;i++){
          const y=.594+i*.0005,p=hit(x,y)
          if(p.band===band&&abs(p.d-2.205)<1e-5){
            low=min(low,y)
            high=max(high,y)
          }
        }
        check(high-low>=(band===9?.0077:.0093),key,sign,x,'face',mm(high-low))
        level=max(level,abs((low+high)/2-.594))
        const ledge=hit(x,.61).d
        check(ledge>2.192&&ledge<2.202,key,sign,x,'lamp rail',ledge)
        rail=min(rail,ledge-hit(x,.621).d)
      }
      // The cooling fins, shutters and core must completely eclipse
      // the painted body in the air path, including the wide drawing.
      const leaks=[]
      for(let i=0;i<29;i++){
        const x=.009+.012*i
        let low=1,high=0
        for(let j=0;j<=198;j++){
          const y=.235+j*.001,p=hit(x,y)
          if(p.mat===69){
            low=min(low,y);high=max(high,y)
          }
        }
        if(high>0)leaks.push([mm(x),mm(low),mm(high)])
      }
      check(!leaks.length,key,sign,'painted condenser',JSON.stringify(leaks.slice(0,8)))
      // The lower and upper guide vanes must sit below the curved
      // valances. At every height this section looks directly past the
      // outboard leg of each turning blade, down the bypass.
      for(let i=0;i<37;i++){
        const u=.197+i*.0145,x=.699+.074*u+(d===2?.0055*Math.sin(Math.PI*u):0),y=.214+.256*u
        const wall=hit(x+.026,y)
        check(wall.d>2.058&&wall.mat!==69,key,sign,'tub through guide',mm(x),mm(y),wall.mat,wall.d)
      }
      // Measure the folded undercut of each pressure shutter. The
      // upper and lower leaves form one setback plane, behind the
      // central foil and the sensor. Preserve the buried pivot ribs.
      if(d){
        for(const x of [.114,.148,.181,.232,.261,.31,.339]){
          const [lower,centre,upper]=[.264,.32,.376].map(y=>hit(x,y-.0037).d)
          check(abs(lower-upper)<.002&&centre-lower>.005&&centre-lower<.01,key,'foil stagger',x,lower,centre,upper)
          ledges.push(centre-lower)
        }
        for(const x of [.095,.284]){
          const dz=[]
          for(const y of [.282,.297,.336,.35,.404]){
            const stem=hit(x,y).d,core=hit(x+.014,y).d
            check(stem>2.137&&stem<2.141&&stem-core>.007,key,'lost pivot',x,y,stem,core)
            dz.push(stem-core)
          }
          ties.push(min(...dz))
        }
      }
      if(d===2){
        // Each short inlet ends inside the tall turning vane. Check
        // the exposed cut and both banks immediately beside the tie.
        for(const h of [.264,.32,.376]){
          const u=(h-.214)/.256
          for(const x of [.581+.138*u,.594+.138*u]){
            const rib=hit(x,h-.003).d
            const well=max(hit(x,h-.014).d,hit(x,h+.012).d)
            check(rib-well>.009&&rib-well<.045,key,'buried bleeder',x,h,rib,well)
            spans.push(rib-well)
          }
        }
      }
      // Sample the actual outboard surface over the turn. The return
      // has to land inside the wing and behind the outboard light.
      if(d)for(const y of [.284,.312,.357,.384]){
        const a=[]
        for(let i=0;i<54;i++){
          const z=1.986+i*.002
          const skin=wing(y,z).at(sign>0?-1:0)
          const x=skin?.d*sign
          check(x>.768&&x<.85,key,'wing pocket',y,z,x)
          if(i&&i<39)check(abs(a.at(-1)-x)<.006,key,'wing ledge',y,z,x,a.at(-1))
          a.push(x)
        }
        const sweep=max(...a)-min(...a)
        check(sweep>.009&&sweep<.078,key,'wing roll',y,sweep)
        turns.push(sweep)
      }
      // The two cooling cheeks, lamp lower edge and splitter must
      // present an unbroken body between shutters, even by the bends.
      for(let i=0;i<98;i++)for(let j=0;j<49;j++){
        const x=.053+.00761*i,y=.186+j*.00949
        if(x>(y<.3?.736:y<.38?.763:.787))continue
        if(hit(x,y).d<2.04)gap++
      }
    }
    check(!gap,key,'open nose',gap)
    check(fold>.039&&fold<.089,key,'rim depth',mm(fold))
    check(shutter>.013,key,'shutter depth',mm(shutter))
    check(post>.012,key,'upright depth',mm(post))
    check(level<.0003,key,'guides out of level',mm(level))
    check(rail>.004,key,'shelf depth',mm(rail))
    console.log(key,JSON.stringify({count,rays,fold:mm(fold),shutter:mm(shutter),carrierMM:mm(post),level:mm(level),rail:mm(rail),gap,
       pivotMM:ties.map(mm), depthMM:ledges.map(mm), tiesMM:spans.map(mm), wingMM:turns.map(mm)}))
    if(!sharp)continue
    compress(work)
    for(const [i,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i%3*(W+gapPixels),top:(d===2?Math.floor(i/3):3-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('foredraftSkin-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
