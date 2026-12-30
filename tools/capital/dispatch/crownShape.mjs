// Hosted geometry proof for citykit/landscape/coppice. PLATES=1 saves
// front/side/oblique comparisons of the same stock at all three distances.
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {coppice}=await library('../citykit/landscape/coppice.ts')
const {sub,dot,cross,Y,unit}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const sharp=process.env.PLATES==='1'&&createRequire(new URL('station.ts',root))('sharp')
const width=+(process.env.PITCH??277),height=Math.round(width*1.09)
const at=(p,j)=>p.slice(j*3,j*3+3),fmt=p=>p.map(k=>+k.toFixed(4)).join(',')
let failures=0,samples=0,total=0
async function plate({g,eye,target,fov,glass}){
  const ss=2,w=width*ss,h=height*ss,k=h*.5/Math.tan(fov*.5)
  const f=unit(sub(target,eye)),r=unit(cross(Y,f)),up=cross(f,r)
  const z=new Float32Array(w*h),rgb=new Float32Array(w*h*3)
  const vertices=[]
  for(let i=0;i<g.pos.length/3;i++){
    const p=sub(at(g.pos,i),eye)
    vertices.push([-dot(r,p),-dot(up,p),dot(p,f)])
  }
  const sun=unit([-.498,.783,.532])
  for(let i=0;i<g.idx.length;i+=3){
    const j=g.idx[i],m=g.idx[i+1],n=g.idx[i+2]
    const triangle=[vertices[j],vertices[m],vertices[n]],near=.12
    if(triangle.every(q=>q[2]<near))continue
    const polygon=[]
    for(let u=0;u<3;u++){
      const a=triangle[u],b=triangle[(u+1)%3]
      if(a[2]>=near)polygon.push(a)
      if((a[2]>=near)!==(b[2]>=near)){
        const t=(near-a[2])/(b[2]-a[2])
        polygon.push(a.map((x,k)=>x+t*(b[k]-x)))
      }
    }
    // Long lintels can extend past the eye. Clip them at the camera
    // instead of dropping a complete building-wide triangle.
    const corners=polygon.map(([x,y,d])=>[w*.5+k*x/d,h*.5+k*y/d,1/d])
    for(let ix=2;ix<corners.length;ix++){
    const a=corners[0],b=corners[ix-1],c=corners[ix]
    const p=sub(b,a),q=sub(c,a),d=p[0]*q[1]-p[1]*q[0]
    if(d<.000001)continue
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),u=Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),v=Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])))
    if(l>=u||t>=v)continue
    const colour=[j,m,n].map(x=>{
      const normal=at(g.norm,x)
      const level=g.finish[2*x+1]===70?1.31:.693+.51*Math.max(0,dot(normal,sun))-.158*dot(normal,f)
      return (glass.has(x)?[.178,.245,.276]:g.tint.slice(x*4,x*4+3)).map(y=>255*level*y)
    })
    for(let y=t;y<v;y++)for(let x=l;x<u;x++){
      const rx=x+.5-a[0],ry=y+.5-a[1],i=(rx*q[1]-ry*q[0])/d,j=(p[0]*ry-p[1]*rx)/d
      if(i<0||j<0||i+j>1)continue
      const depth=a[2]+p[2]*i+q[2]*j,index=y*w+x
      if(z[index]>=depth)continue
      z[index]=depth

      for(let k=0;k<3;k++)rgb[3*index+k]=colour[0][k]*(1-i-j)+colour[1][k]*i+colour[2][k]*j
    }
    }
  }
  const pixels=Buffer.alloc(w*h*3,214)
  for(let i=0;i<w*h;i++)if(z[i]){
    let ao=0
    for(const off of [-1,1,-w,w,w+1,w-1,-w+1,-w-1]){
      if(z[i+off]>z[i]+.012*z[i]**2)ao+=.035
      if(z[i+off*8]>z[i]+.079*z[i]**2)ao+=.025
      if(z[i+off*26]>z[i]+.227*z[i]**2)ao+=.022
    }
    for(let k=0;k<3;k++)pixels[i*3+k]=Math.max(0,Math.min(255,Math.round((1-ao)*rgb[3*i+k])))
  }
  return sharp(pixels,{raw:{width:w,height:h,channels:3}}).resize(width,height).png().toBuffer()
}


// Each new shoot starts INSIDE a prior branch. Winding on the bent stem
// matters here. Test the real section in 3D, not just an enclosing box.
function contains(p,{lo,hi,tris}) {
  for(let a=0;a<3;a++)if(p[a]<lo[a]-1e-9||p[a]>hi[a]+1e-9)return false
  const d=[.447827531,1,.3482177]
  let crossings=0
  for(const [a,e,f] of tris){
    const n=cross(d,f),det=dot(n,e)
    if(Math.abs(det)<1e-12)continue
    const q=sub(p,a),u=dot(q,n)/det
    if(u< -1e-10||u>1+1e-10)continue
    const k=cross(q,e),v=dot(d,k)/det
    if(v< -1e-10||u+v>1+1e-10)continue
    const t=dot(f,k)/det
    if(Math.abs(t)<1e-9)return true
    if(t>0)crossings++
  }
  return crossings%2!==0
}

const seeds=process.env.SEEDS?.split(',').map(Number)??Array.from({length:+(process.env.N??42)},(_,i)=>i<16?i:Math.imul(i,67327999))
for(const theme of themes){
  const panels=[],sums=[0,0,0],high=[0,0,0],vertices=[0,0,0],sizes=[],counts=new Set()
  for(const seed of seeds){
    const spans=[],heights=[],roots=[]
    for(const level of [0,1,2]){
      const tag=theme+'/'+seed+'/'+level
      const flag=(...a)=>{if(++failures<30)console.log(tag,...a)}
      const w=new Works(),g=w.g,{finish,tint,uv}=g.content()
      // Off-origin, as in an instanced planted yard, not a plant atlas.
      const origin=[-17.313,.272,14.06]
      const caps=[],base=g.face
      g.face=function(points,...args){
        caps.push({start:g.pos.length/3,count:points.length})
        return base.call(g,points,...args)
      }
      // Tilted rippled beds test each buttress independently.
      const soil=(x,z)=>origin[1]+.094*(x-origin[0])-.151*(z-origin[2])+.063*Math.sin((z-origin[2])*.877)
      coppice(w,theme,level,...origin,seed,soil)
      const {idx,pos,norm}=g,tri=idx.length/3,v=pos.length/3
      if(!(tri>185&&tri<=[500,2650,12000][level]))flag('count',tri)
      high[level]=Math.max(high[level],tri)
      sums[level]+=tri
      vertices[level]+=v
      if(![pos,norm,uv,tint,finish].every(a=>a.every(Number.isFinite))||caps.length%2)flag('buffer')
      if(w.faces.length||w.lamps.length||w.uniforms.length||w.heated?.length)flag('unexpected registration')
      const pts=Array.from({length:v},(_,j)=>sub(at(pos,j),origin))
      const parts=[]
      for(let j=0;j<caps.length;j+=2)parts.push(caps[j])
      // The spray's upper / lower hubs are followed by interleaved
      // matching rim vertices. End each component at its next hub.
      const leaf=j=>uv[2*j+1]< -61&&uv[2*j+1]> -62
      let cursor=0
      for(let j=0;j<v;j++)if(leaf(j)){
        while(cursor<idx.length&&idx[cursor]<j)cursor+=3
        let sides=0
        while(idx[cursor]===j&&idx[cursor+3]===j+1){sides++;cursor+=6}
        if(sides<5||sides>20)throw Error('bad crown packet '+tag+' '+[j,sides])
        const seat=j+(theme==='ice'?2:1)
        const end=j+2*sides+2
        parts.push({start:j,count:1,seat})
        const row=61.02+.306*(theme==='ice'?1:theme==='badlands'?2:0)
        for(let k=j;k<end;k++){
          const u=uv[2*k],q=-uv[2*k+1]-row-(k%2===j%2?0:.151)
          if(u<.0501||u>.101||q<-.0001||q>.1401)flag('chart',k,u,q)
          if(k>=j+2&&(j-k)%2===0&&pts[k].some((x,z)=>x!==pts[k+1][z]))flag('edge',k)
        }
        j=end-1
      }
      parts.sort((a,b)=>a.start-b.start)
      let t=0,lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x),stems=[]
      for(let i=0;i<parts.length;i++){
        const part=parts[i],{start,count}=part,end=parts[i+1]?.start??v
        part.lo=[Infinity,Infinity,Infinity]
        part.hi=part.lo.map(x=>-x)
        const p=[0,0,0]
        for(let j=start;j<end;j++){
          for(let a=0;a<3;a++){
            const x=pts[j][a]
            if(part.seat?j===part.seat:j<start+count)p[a]+=x/count
            part.lo[a]=Math.min(x,part.lo[a]);part.hi[a]=Math.max(x,part.hi[a])
            lo[a]=Math.min(x,lo[a]);hi[a]=Math.max(x,hi[a])
          }
          if(Math.abs(1-Math.hypot(...at(norm,j)))>1e-4||finish[2*j+1]!==74)flag('stock/unit',j)
        }
        const below=soil(p[0]+origin[0],p[2]+origin[2])-origin[1]-p[1]
        if(count>=4&&below>.071){
          if(below>.142)flag('root elevation',fmt(p),below)
          stems.push(p)
        }
        else{
          let found=false
          for(let j=i-1;j>=0&&!found;j--)found=contains(p,parts[j])
          if(!found)flag('detached',i,count===1?'spray':'limb',fmt(p))
          samples++
        }
        part.tris=[]
        while(t<idx.length&&idx[t]<end){
          const ids=idx.slice(t,t+3),[a,b,c]=ids.map(j=>pts[j]),e=sub(b,a),f=sub(c,a)
          const n=cross(e,f),size=Math.hypot(...n)
          if(!ids.every(j=>j>=start&&j<end)||size<1e-10||ids.some(j=>dot(at(norm,j),n)>-.001*size))flag('winding',i,fmt(a),fmt(b),fmt(c))
          part.tris.push([a,e,f]);t+=3
        }
        if(!part.tris.length)flag('empty',i)
      }
      if(!stems.length||stems.length>3||t!==idx.length)flag('roots',stems.length)
      counts.add(stems.length)
      if(lo[0]<-5.6||hi[0]>5.6||lo[2]<-4.6||hi[2]>4.6||lo[1]<-.733||lo[1]>.17||hi[1]>12||hi[1]<5)flag('outside',fmt(lo),fmt(hi))
      roots.push(stems)
      spans.push([0,1,2].map(a=>hi[a]-lo[a]))
      heights.push(hi[1])
      if(level===2)sizes.push(spans[2])
      const panel=seeds.indexOf(seed)
      if(sharp&&panel<6){
        const k=panel%3
        const camera=[[5.7,3.1,18.7],[-17.36,6.73,8.9],[-6.46,16.86,13.52]][k]
        const focus=Math.max(3.67,hi[1]*.49)
        const eye=camera.map((v,j)=>v+origin[j]),target=origin.map((v,j)=>j===1?v+focus:v)
        const input=await plate({g,eye,target,fov:k===2?.803:.687,glass:new Set()})
        panels.push({input,left:(panel%3+3*level)*width,top:Math.floor(panel/3)*height})
      }
      total++
    }
    if(Math.max(...heights)-Math.min(...heights)>1.1||roots.some(s=>s.length!==roots[0].length))console.log(theme,seed,'silhouette',spans.map(fmt))
  }
  if(sharp)await sharp({create:{width:9*width,height:2*height,channels:3,background:'#c8c8c8'}})
    .composite(panels).jpeg({quality:95}).toFile('crownShape-'+theme+'.jpg')
  const mean=sums.map(s=>Math.round(s/seeds.length))
  const verticesMean=vertices.map(s=>Math.round(s/seeds.length))
  console.log(theme,{mean,high,verticesMean,stems:[...counts],extentMin:[0,1,2].map(j=>Math.min(...sizes.map(s=>s[j]))),extentMax:[0,1,2].map(j=>Math.max(...sizes.map(s=>s[j])))})
}
console.log({total,samples,failures})
if(failures&&process.env.STRICT!=='0')process.exitCode=1
