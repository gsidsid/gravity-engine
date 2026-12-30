// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/outfitterOptic.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=628,H=384,gapPixels=5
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

const rayClear=(a,w,tri,log)=>{
  const d=sub(w,a)
  for(const [o,u,v,tag] of tri){
    const p=cross(d,v),det=dot(p,u)
    if(abs(det)<1e-11)continue
    const h=sub(a,o),s=dot(p,h)/det
    if(s< -1e-7||s>1.0000001)continue
    const b=cross(h,u),t=dot(d,b)/det
    if(t< -1e-7||s+t>1.0000001)continue
    const k=dot(v,b)/det
    if(k>.00001&&k<.99999){
      if(log)console.log(log,tag,a.map((x,i)=>x+d[i]*k),o)
      return false
    }
  }
  return true
}

// Ordo has a second viewing plane for kerb distance. Both paths
// start at the left steering position on the actual front row.
const eye=[-.337,1.341,.111]
for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,4,d)
    const {g}=work
    console.log(key,'triangles',g.idx.length/3)
    check(g.idx.length/3<=[7900,29320,67560][d],key,'budget',g.idx.length/3)
    for(const q of [-1,1]){
      const optical=[[],[]],tri=[],glazing=[],areas=[0,0]
      for(let i=0;i<g.idx.length;i+=3){
        const j=g.idx[i],v=g.idx.slice(i,i+3).map(k=>point(g.pos,k)),[a,b,c]=v
        if(v.every(p=>p[2]>.748))continue
        const u=sub(b,a),w=sub(c,a)
        const band=Math.floor((-4-g.uv[2*j+1])*.5),red=Math.round(g.tint[j*4]*255)
        if(band===3&&g.uv[2*j]<0){
          glazing.push([a,u,w])
        }else if(q*a[0]>.83&&a[2]>.54&&a[2]<.71&&g.finish[j*2+1]===71&&(red===135||red===74)){
          const clip=red===135?0:1
          optical[clip].push([a,u,w,point(g.norm,j)])
          areas[clip]+=Math.hypot(...cross(u,w))*.5
        }else if(v.some(p=>p[0]*q>.37&&p[1]>.02)){
          tri.push([a,u,w,[g.finish[2*j+1],band,g.uv[2*j],g.tint.slice(4*j,4*j+3)]])
        }
      }
      for(const [low,glass] of optical.entries()){
        const k=key+'/'+q+'/'+(low?'parking':'road')
        check(glass.length>=2&&areas[low]>(low?.0032:.0085),k,'missing optic',areas[low])
        if(!glass.length)continue
        const [anchor,,,axis]=glass[0],n=unit(axis)
        const lay=(x,y)=>[x,y,anchor[2]-(n[0]*(x-anchor[0])+n[1]*(y-anchor[1]))/n[2]]
        let count=0,clear=0,through=0
        const lane=[],height=[]
        check(n[2]<-.8&&(low?n[1]<-.055:n[1]>.024)&&q*n[0]<-.31,k,'aim',n)
        for(const [a,b,c] of glass){
          check(abs(lay(a[0],a[1])[2]-a[2])<1e-5,k,'warped optic')
          check(abs(dot(unit(cross(b,c)),n))>.999,k,'flat reflection')
        }
        for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++){
          const p=lay(q*(.893+i*(low?.006:.008)),low?1.141+j*.0018:1.199+j*.005)
          check(!rayClear(eye,p.map((v,h)=>v+.05*(v-eye[h])),glass),k,'hole',p)
          const view=unit(sub(eye,p))
          const bounce=n.map((a,h)=>2*dot(view,n)*a-view[h])
          // Near: foot of the outgoing ray on the ground. Far: adjacent
          // lane, 10 m astern. Neither path may cross the rear quarter.
          const path=low?-p[1]/bounce[1]:(-10-p[2])/bounce[2]
          const stop=p.map((v,h)=>v+path*bounce[h])
          const tag=i||j?undefined:k
          const seen=rayClear(p,eye,tri,tag&&tag+'/cabin')
          if(!rayClear(p,eye,glazing))through++
          count++
          if(seen)clear++
          if(seen&&rayClear(p,stop,tri,tag&&tag+'/rear')){
            lane.push(q*stop[0]);height.push(low?-stop[2]:stop[1])
          }
        }
        check(through>=60,k,'missing active pane',through)
        check(clear>=60&&lane.length>=57,k,'blocked optical field',count,clear,lane.length)
        const range=[min(...lane),max(...lane),min(...height),max(...height)]
        check(min(...lane)>(low?1.02:1.35)&&max(...lane)<(low?1.85:2.86)&&
          min(...height)>(low?1.27:.19)&&max(...height)<(low?3.42:1.13),k,'beyond sightline',range)
        console.log(k,{areaMM2:Math.round(areas[low]*1e6),count,through,clear,returns:lane.length,range})
      }
    }
    if(!sharp)continue
    const poses=[
      [[-1.87,1.316,-.37],[-.887,1.15,.695],2.06],
      [[1.968,1.264,.103],[.881,1.164,.715],1.911],
      [[-2.49,1.173,1.883],[-.886,1.154,.749],2.194],
    ]
    for(const [i,p] of poses.entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i*(W+gapPixels),top:(2-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:W*3+2*gapPixels,height:H*3+2*gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('outfitterOptic-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
