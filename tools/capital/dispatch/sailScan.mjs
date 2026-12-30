// Hosted visual A/B. Draw the same complete GT twice, retaining the
// measured rails, body, paint, eye and strip lights. Change only the sail.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import {readFileSync} from 'node:fs'
globalThis.legacy=false
const legacy="for(let i=0;i<=n;i++){\n    const u=i/n,x=joint(q,lerp(a[2],c[2],u)),y=mix(d,k,u)\n    const row:V[]=[]\n    for(let j=0;j<=h;j++){\n      const v=j/h,p=mix(x,y,v)\n      const f=Math.sin(Math.PI*u)*Math.sin(Math.PI*v)\n      p[0]+=q*f*.049\n      p[1]+=.012*f\n      row.push(p)\n    }\n    rows.push(row)\n  }\n  press(b,b.ink,rows,q)"
registerHooks({load(url,context,next){
  if(!url.endsWith('/gtCabin.ts'))return next(url,context)
  const s=readFileSync(new URL(url),'utf8')
  const i=s.indexOf('  // The quarter glass and backlight'),j=s.indexOf('  if(!b.mid)return',i)
  assert(i>0&&j>i)
  const source=s.slice(0,i)+'  const initial=b.t.pos.length\n  if(globalThis.legacy){\n'+legacy+'\n}else{\n'+s.slice(i,j)+'\n}\n  globalThis.inspectSail(b,q,initial,n,h)\n'+s.slice(j)
  return {format:'module-typescript',source,shortCircuit:true}
}})
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=596,H=358,gapPixels=5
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
    const normal=ids.map(i=>point(g.norm,i)),mat=g.finish[2*ids[0]+1]
    const colors=ids.map(i=>g.tint.slice(4*i,4*i+3))
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z>=depth[j])continue
      depth[j]=z
      // Stripe lights in a synthetic inspection booth. Their reflections
      // expose pinched or rippled surfaces even in neutral diffuse light.
      const weights=[(1-i-k)*z*a[2],i*z*b[2],k*z*c[2]]
      const blend=(x,l)=>x[0][l]*weights[0]+x[1][l]*weights[1]+x[2][l]*weights[2]
      const n=unit([blend(normal,0),blend(normal,1),blend(normal,2)])
      const h=(x+.5-width*.5)/(width*focal),vv=(height*.5-y-.5)/(width*focal)
      const d=unit([-f[0]-h*right[0]-vv*up[0],-f[1]-h*right[1]-vv*up[1],-f[2]-h*right[2]-vv*up[2]])
      const nv=max(0,dot(n,d)),rx=2*nv*n[0]-d[0],ry=2*nv*n[1]-d[1]
      const light=mat===70?1.37:.49+.41*nv+.59*max(0,.86*n[1]-.24*n[2]-.38*n[0])
      const shine=mat===69?.84:mat===66?1.19:mat===71?.51:mat===65?.56:.115
      const line=(x,y,width)=>max(0,min(1,(width-abs(x-y))/(width*.35)))
      const glint=(14*max(0,ry)+58*line(ry+.109*rx,.31,.064)+32*line(ry-.19*rx,.795,.116)+
        38*line(rx+.09*ry,.461,.022))*shine*(.71+.94*(1-nv)**3)
      for(let ch=0;ch<3;ch++)data[3*j+ch]=min(255,Math.round(255*blend(colors,ch)*light+glint*(.912+ch*.044)))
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


const points=[]
globalThis.inspectSail=(b,q,initial,n,h)=>{
 const g=b.t
 const normals=[],skin=[]
 for(let i=0;i<=n;i++){
   const ni=[],pi=[]
   for(let j=0;j<=h;j++){
     const off=initial+3*(i*(h+1)+j)
     const dir=g.norm.slice(off,off+3)
     const p=g.pos.slice(off,off+3)
     assert(Math.abs(dot(dir,dir)-1)<1e-5,'non unit sail')
     assert(q*dir[0]>0,'inverted sail')
     ni.push(dir);pi.push(p)
   }
   normals.push(ni);skin.push(pi)
 }
 let maxTurn=0,swept=0,count=0
 const angle=(p,r)=>Math.acos(Math.min(1,dot(p,r)))*180/Math.PI
 const anchor=[]
 for(let i=0;i<=n;i++)for(let j=0;j<=h;j++){
   for(const [di,dj] of [[1,0],[0,1]])if(i+di<=n&&j+dj<=h){
     const theta=angle(normals[i][j],normals[i+di][j+dj])
     maxTurn=Math.max(maxTurn,theta);swept+=theta;count++
   }
   if(!i||!j||i===n||j===h)anchor.push(skin[i][j])
 }
 points.push({q,maxTurn,meanTurn:swept/count,anchor})
}
const poses=[
  [[1.856,1.408,-2.95],[.682,1.037,-1.16],1.54],
  [[1.892,1.136,-1.516],[.661,1.039,-1.086],1.053],
  [[-1.609,1.824,-2.572],[-.651,1.104,-1.187],1.462]
]
for(const theme of process.env.THEMES.split(',')){
  const tiles=[]
  for(const mode of [0,1,2]){
    points.length=0
    for(const before of [true,false]){
      globalThis.legacy=before
      const w=new Works();fleet(w,theme,17,mode)
      if(sharp&&mode===2)for(const [j,pose]of poses.entries()){
        const {data}=image(w.g,...pose,W*2,H*2)
        const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
        tiles.push({input,top:before?0:H+4,left:j*(W+4)})
      }
    }
    assert.equal(points.length,4)
    for(let k=0;k<2;k++){
      const a=points[k],b=points[k+2]
      assert.equal(a.q,b.q)
      const slip=Math.max(...b.anchor.map((p,i)=>Math.hypot(...sub(p,a.anchor[i]))))
      console.log(theme,mode,b.q,{oldPeak:a.maxTurn,peak:b.maxTurn,oldMean:a.meanTurn,mean:b.meanTurn,slip})
      assert(slip<1.e-8,'changed pillar perimeter')
      assert(b.maxTurn<a.maxTurn&&b.meanTurn<a.meanTurn,'failing to fair compound draw')
    }
  }
  if(sharp)await sharp({create:{width:W*3+8,height:H*2+4,channels:3,background:'#12191f'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('sail-'+theme+'.jpg')
}
