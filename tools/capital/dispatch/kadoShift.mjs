// Hosted Node 24 Kado assembly. Run beside fleetcheck.mjs 3 and roadpress.mjs 3.
// THEMES=ice SHEET=1 node tools/capital/dispatch/kadoShift.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=776,H=458,gapPixels=5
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

const views=[
  [[6.912,1.295,.037],[0,1.27,.01],.991],
  [[-4.244,1.752,-5.988],[0,1.25,-.241],1.014],
  [[4.156,1.806,6.286],[0,1.28,.168],1.013],
  [[4.253,.951,.172],[1.017,.986,-.011],.923],
  [[.007,1.014,-5.643],[0,.799,-2.832],1.062],
  [[-.136,.895,5.484],[0,.782,2.766],1.003],
  [[2.318,.708,-.814],[1.02,.583,-.163],.834],
  [[-1.522,1.189,-4.329],[-.564,.807,-2.805],1.072],
  [[-1.209,.947,4.025],[-.624,.686,2.812],.954],
]
const mm=v=>+(v*1000).toFixed(3)
const range=a=>mm(max(...a)-min(...a))
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const w=new Works()
    fleet(w,theme,3,d)
    const {g}=w,key=theme+'/'+d
    const cuts=planes(g,0),ends=planes(g,2)
    const tri=g.idx.length/3
    check(tri<=[6000,25100,58200][d],key,'budget',tri)
    let lights=0,steps=0,door=0,pillars=0,arcs=0,register=0
    const highs=[],lows=[],upper=[],lower=[]
    for(const s of [-1,1]){
      const out=(z,y)=>{
        const p=cuts(y,z).at(s>0?-1:0)
        return {d:s*(p?.d??0),m:p?.mat}
      }
      const trace=(z,l,h,test)=>{
        for(let i=0;i<12;i++){
          const m=(l+h)/2
          if(test(out(z,m)))h=m
          else l=m
        }
        return h
      }
      // Cast from each pavement across two leaves and their frame.
      for(const q of [-1,1]){
        for(const u of [.085,.148,.296,.372,.45,.517,.61,.684,.735]){
          const z=u*q,a=out(z,.881),k=out(z,.452)
          const y=trace(z,.174,.218,p=>p.d>1.072)
          check(a.m===72&&a.d>1.06&&a.d<1.075,key,'closed leaf',z,a.d,a.m)
          check(k.d>1.07&&k.d<1.11,key,'shoe',z,k.d)
          check(y>.189&&y<.196,key,'step height',z,mm(y))
          lows.push(y)
          steps++
          // Outer 20 mm above the gasket must be glazing. Avoid
          // stiles, the warning rail and the pressure-operated strip.
          const glass=out(z,1.52)
          check(!!glass.m&&glass.d>.951&&glass.d<1.053,key,'side pane',z,glass.m,glass.d)
          if(!d)continue
          const top=trace(z,.883,.907,p=>p.m!==72)
          check(top>.895&&top<.906,key,'seal',z,mm(top))
          highs.push(top)
          door++
        }
        if(d){
          // Card case overlaps the top of the pressing. Its 27 mm
          // lip and the control face above it are separate readings.
          const rim=out(q*.148,.857)
          check(rim.m===68&&abs(rim.d-1.096)<.0001,key,'card rim',q,rim.m,rim.d)
          const button=out(q*.723,.751),card=out(q*.155,.78)
          check(button.d>1.1&&button.d<=1.11,key,'call surface',q,button.d)
          check(card.m===71&&card.d>1.099,key,'reader',q,card.m,card.d)
          door+=3
        }
      }
      for(const z of [-2.112,-1.922,-1.76,-1.321,-1.229,-1.072,-.926,.925,1.07,1.174,1.36,1.508,1.614]){
        const base=trace(z,1.02,1.05,p=>p.m===68)
        const top=trace(z,1.069,1.108,p=>p.m===72)
        const q=out(z,1.071)
        check(base>1.029&&base<1.048&&top>1.087&&top<1.1&&q.d>1.066&&q.d<1.096,
          key,'rub channel',z,mm(base),mm(top),q.d)
        lower.push(base);upper.push(top)
        pillars++
      }
      // Both guide colours must be visible and horizontal, with the
      // edge of the optical bed and the marker physically separate.
      for(const [f,a,b,l,h,band] of [
        [1,.461,.824,.677,.698,5],[1,.858,.898,.581,.695,9],
        [1,.676,.718,.586,.602,5],[1,.773,.815,.586,.602,5],
        [-1,.468,.89,.727,.751,6],[-1,.478,.748,.598,.634,6],[-1,.798,.896,.584,.626,9],
      ]){
        for(let u=0;u<23;u++){
          const x=s*(a+(u+.5)*(b-a)/23)
          for(const y of [l-.001,l+.001,h-.001,h+.001]){
            const p=ends(x,y).at(f>0?-1:0)
            const hot=y>l&&y<h
            check(hot?(p?.band===band&&abs(p.d-f*2.895)<1e-5):p?.band!==band,
              key,'light',mm(x),mm(y),f,hot,p?.d,p?.band)
            lights++
          }
        }
      }
      for(const hub of [-1.88,1.88])for(let i=0;i<72;i++){
        const angle=Math.PI*(i+.5)/72
        const radial=r=>out(hub+r*Math.cos(angle),.402+r*Math.sin(angle)).d
        const bore=radial(.436),lip=radial(.462)
        check(bore<.977&&lip>.944,key,'wheel lip',s,hub,i,mm(bore),mm(lip))
        if(.402+.436*Math.sin(angle)>.495)
          check(bore>.45&&bore<.49,key,'arch backing',s,hub,i,mm(bore))
        arcs++
      }
    }
    for(let i=-10;i<=10;i++)for(let j=-4;j<=4;j++){
      const x=i*.0217,y=.498+.0209*j
      const p=ends(x,y).at(0)
      check(p?.mat===72&&abs(p.d+2.871)<1e-5,key,'foil',mm(x),mm(y),p?.mat,p?.d)
      register++
    }
    const irregularity={step:range(lows),seal:highs.length?range(highs):0,channel:range(upper),guard:range(lower)}
    for(const [name,value] of Object.entries(irregularity))check(value<.85,key,name,'variation',value)
    console.log(key,JSON.stringify({tri,lights,steps,door,pillars,arcs,register,irregularity}))
    if(!sharp)continue
    for(const [j,p] of views.slice(0,d===2?9:3).entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):4-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*5-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('kado-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
