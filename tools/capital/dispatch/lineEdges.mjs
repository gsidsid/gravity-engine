// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/plumb.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=806,H=438,gapPixels=5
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
  const bucket=new Map()
  const quant=t=>Math.floor(t*12)
  for(const tri of triangles)for(let i=quant(tri.l-.00001);i<=quant(tri.h+.00001);i++){
    for(let j=quant(tri.k-.00001);j<=quant(tri.j+.00001);j++){
      const n=128*i+j
      if(!bucket.has(n))bucket.set(n,[])
      bucket.get(n).push(tri)
    }
  }
  return (s,t)=>{
    const out=[]
    for(const {l,h,k,j,p,b,c,det,band,mat} of bucket.get(128*quant(s)+quant(t))??[]){
      if(s<l-1e-6||s>h+1e-6||t<k-1e-6||t>j+1e-6)continue
      const i=((s-p[u])*c[v]-(t-p[v])*c[u])/det,w=((t-p[v])*b[u]-(s-p[u])*b[v])/det
      if(i>=-1e-7&&w>=-1e-7&&i+w<=1.0000001)out.push({d:p[a]+i*b[a]+w*c[a],band,mat})
    }
    return out.sort((a,b)=>a.d-b.d)
  }
}

// Loading the complete published model is important. The side of the
// underpan, the older wheelhouses and the ends of the front bumper are
// present when rays are cast. The new skin cannot conceal a bad well.
const views=[
  [[5.476,1.133,-.028],[0,.925,.012],.846],
  [[-3.977,1.774,-4.534],[0,.884,-.172],.992],
  [[4.014,1.512,4.682],[0,.881,.231],1.014],
  [[2.898,.861,-.821],[.868,.567,-.171],.823],
  [[-.202,.853,-4.546],[0,.724,-2.113],1.017],
  [[-1.813,1.186,-3.644],[-.601,.691,-2.21],1.027],
  [[-2.311,.59,-.411],[-.898,.369,-.67],.923],
  [[-4.814,.906,.023],[0,.918,.011],.771],
  [[2.266,1.052,1.26],[.774,.745,.392],.777]
]
const mm=v=>+(v*1000).toFixed(3)
const span=a=>mm(max(...a)-min(...a))
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const w=new Works()
    fleet(w,theme,11,d)
    const {g}=w,key=theme+'/'+d
    const cuts=planes(g,0),ends=planes(g,2)
    const result={triangles:g.idx.length/3}
    const sills=[],hems=[],edges=[],ridges=[],pulls=[]
    let hinges=0,arcs=0,optics=0,paint=0,pads=0
    for(const s of [-1,1]){
      const out=(z,y)=>{
        const p=cuts(y,z).at(s>0?-1:0)
        return {d:s*(p?.d??0),m:p?.mat}
      }
      const trace=(z,l,h,f)=>{
        for(let j=0;j<13;j++){
          const y=(l+h)/2
          if(f(out(z,y)))h=y
          else l=y
        }
        return h
      }
      for(const z of [-.902,-.839,-.687,-.538,-.349,-.218,-.109,.023,.196,.351,.557,.729,.827,.906]){
        // A side ray at x=.887 intersects the hoist pad outside the
        // floor box. Isolate the projecting fold on the press itself.
        const foot=trace(z,.208,.271,p=>p.d>.91)
        const hem=trace(z,.313,.39,p=>p.m===69)
        const edge=trace(z,.814,.879,p=>p.m!==69)
        let best=-Infinity,peak=0
        for(let i=0;i<40;i++){
          const y=.735+.002*i,x=out(z,y).d
          if(x>best){best=x;peak=y}
        }
        check(foot>.234&&foot<.255&&hem>.335&&hem<.371,key,'kick',s,z,mm(foot),mm(hem))
        check(edge>.831&&edge<.876,key,'rail',s,z,mm(edge))
        check(best>.929&&best<.952&&peak>.76&&peak<.804,key,'crest',s,z,mm(best),mm(peak))
        for(const y of [.376,.472,.54,.606,.754,.812]){
          const {m,d}=out(z,y)
          check(m===69&&d>.891&&d<.955,key,'door skin',z,y,m,mm(d))
          paint++
        }
        sills.push(foot);hems.push(hem);edges.push(edge);ridges.push(peak)
      }
      if(d>0)for(const end of [-1,1]){
        // Shared traction cassette: steel jack shoes are 108 mm long.
        // Verify each, its overhang beyond the carrier and both ends.
        const z=end*(1.49-.386-.034-.113)*.692+.016
        for(const u of [-.049,0,.049]){
          const p=out(z+u,.209)
          check(p.m===65&&abs(p.d-.905)<.0001,key,'shoe',s,end,u,mm(p.d),p.m)
          pads++
        }
        for(const u of [-.063,.063])check(out(z+u,.209).d<.897,key,'pad length',s,end,u)
      }
      for(const z of [-.94,-.184,.944]){
        for(const y of [.373,.435,.522,.628,.693,.748,.776,.809]){
          const mid=out(z,y),a=out(z-.009,y),c=out(z+.009,y)
          check(mid.m===67&&a.m===69&&c.m===69,key,'shut',s,z,y,a.m,mid.m,c.m)
          if(d>0)check(mid.d<min(a.d,c.d)-.001,key,'recess',s,z,y,mm(mid.d),mm(a.d),mm(c.d))
          hinges++
        }
      }
      if(d>0)for(const z of [-.704,.044]){
        const blade=trace(z,.653,.687,p=>p.d>.939)
        pulls.push(blade)
        check(out(z,.683).d>.94&&blade>.669&&blade<.682,key,'handle',s,z,mm(blade),out(z,.683).d)
      }
      // A 12 mm radial gauge must pass under the whole rolled arch.
      // A second witness 12 mm outside the bore must hit real metal.
      for(const hub of [-1.51,1.49])for(let i=0;i<72;i++){
        const angle=Math.PI*(i+.5)/72
        const radial=r=>out(hub+r*Math.cos(angle),.343+r*Math.sin(angle)).d
        const bore=radial(.374),lip=radial(.398)
        check(bore<.849&&lip>.834,key,'wheel lip',s,hub,i,mm(bore),mm(lip))
        arcs++
      }
      for(const [x,y,channel] of [[.38,.681,6],[.378,.594,6],[.552,.594,6],[.662,.596,6],[.736,.592,9]]){
        const p=ends(x*s,y).at(0)
        check(p?.band===channel&&abs(p.d+2.445)<.00001,key,'rear socket',s,x,y,p?.band,p?.d)
        optics++
      }
      for(let i=0;i<=38;i++){
        const x=.347+i*.01
        for(const y of [.651,.666]){
          const p=ends(x*s,y).at(-1)
          check(p?.band===5&&abs(p.d-2.445)<.00001,key,'front guide',s,x,y,p?.band,p?.d)
          optics++
        }
        for(const y of [.646,.671]){
          const p=ends(x*s,y).at(-1)
          check(p&&p.band!==5,key,'front spill',s,x,y,p?.band)
        }
        if(x>.506&&x<.683)for(const y of [.585,.603]){
          const p=ends(x*s,y).at(-1)
          check(p?.band===5&&abs(p.d-2.445)<.00001,key,'second guide',s,x,y,p?.band,p?.d)
          optics++
        }
      }
      for(let j=0;j<45;j++){
        const x=.355+j*.009
        if(x>.602&&x<.626)continue
        for(const h of [.676,.691]){
          const p=ends(x*s,h).at(0)
          check(p?.band===6&&p.d< -2.438,key,'main guide',s,x,h,p?.band,p?.d)
          optics++
        }
        for(const h of [.568,.643,.717]){
          const p=ends(x*s,h).at(0)
          check(p&&p.band!==6&&p.band!==9,key,'bleed',s,x,h,p?.band)
        }
      }
    }
    result.rangeMm={foot:span(sills),hem:span(hems),waist:span(edges),crest:span(ridges),pull:pulls.length?span(pulls):0}
    for(const [field,mm] of Object.entries(result.rangeMm)){
      check(mm<=(field==='crest'?3:field==='waist'?4:1.6),key,field,'variation',mm)
    }
    console.log(key,JSON.stringify({...result,hinges,paint,arcs,optics,pads}))
    if(!sharp)continue
    for(const [j,p] of views.slice(0,d===2?9:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):4-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*5-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('plumb-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
