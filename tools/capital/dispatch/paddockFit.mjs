// Hosted. THEMES=alpine SHEET=1 node tools/capital/dispatch/paddockFit.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {coupeWheels}=await library('mobility/workshop/coupeWheels.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=636,H=484,gap=5,step=Math.PI*2
const flags=new Set()
const check=(ok,...message)=>{if(!ok&&flags.size<42)flags.add(message.join(' '))}
const {min,max,abs,hypot,cos,sin}=Math
function minRadius(P){
  let r=Infinity,positive=0,negative=0
  for(let i=0;i<3;i++){
    const [,x,y]=P[i],[,a,b]=P[(i+1)%3]
    const dx=a-x,dy=b-y,l=dx**2+dy**2
    const k=l===0?0:min(1,max(0,-(x*dx+y*dy)/l))
    r=min(r,hypot(x+dx*k,y+dy*k))
    const cross=x*b-y*a
    if(cross>1e-12)positive++
    if(cross< -1e-12)negative++
  }
  return (negative===3||positive===3)?0:r
}
// The bounds of one triangle in the plane of the turned section.
// Min radius includes chord sag and any axis crossing. This bounds
// every intermediate phase of rotation, even through a vent opening.
function bound(T){
  const [a,b,c]=T
  return {x0:min(a[0],b[0],c[0]),x1:max(a[0],b[0],c[0]),r0:minRadius(T),
    r1:max(...T.map(p=>hypot(p[1],p[2])))}
}
function brake(key,moving,fixed){
  const swept=moving.map(bound)
  const sets=fixed.filter(t=>min(...t.map(p=>p[1]))>.108)
  const byRadius=sets.flat()
  check(byRadius.length>50,key,'missing caliper')
  let clearance=Infinity,where=[]
  // The axle nose and carrier are bearing contacts. Compare every
  // shoe / piston / bridge to the rotating parts, with an interval
  // bound on yaw motion between measured stops.
  const cuts=64,drift=max(...byRadius.map(p=>hypot(p[0],p[2])))*steerLock/cuts
  for(let j=0;j<=cuts;j++){
    const a=(2*j/cuts-1)*steerLock,c=cos(a),s=sin(a)
    for(const tri of sets){
      const box=bound(tri.map(([x,y,z])=>[x*c-z*s,y,x*s+z*c]))
      for(const spin of swept){
        const dx=max(box.x0-spin.x1,spin.x0-box.x1,0)
        if(dx>=clearance)continue
        const dr=max(box.r0-spin.r1,spin.r0-box.r1,0)
        if(dr>=clearance)continue
        const d=hypot(dx,dr)
        if(d<clearance){clearance=d;where=[a,box,spin]}
      }
    }
  }
  check(clearance>drift+.0001,key,'caliper sweep',clearance,drift,JSON.stringify(where))
  return {clearance,drift,guaranteed:clearance-drift}
}
// Cast from outside each hub using actual production triangles. Slots
// penetrate the whole shroud and must remain visible as separate gaps.
function sample(T,r,count=288){
  const hits=new Float64Array(count).fill(-Infinity)
  for(const tri of T){
    if(max(...tri.map(p=>hypot(p[1],p[2])))<r||minRadius(tri)>r)continue
    const [p,q,h]=tri,u=sub(q,p),v=sub(h,p)
    const d=u[1]*v[2]-v[1]*u[2]
    if(abs(d)<1e-13)continue
    for(let k=0;k<count;k++){
      const a=step*(k+.377)/count
      const y=r*cos(a)-p[1],z=r*sin(a)-p[2]
      const i=(y*v[2]-z*v[1])/d,j=(z*u[1]-y*u[2])/d
      if(i>=0&&j>=0&&i+j<=1)hits[k]=max(hits[k],p[0]+u[0]*i+v[0]*j)
    }
  }
  return Array.from(hits)
}
function readings(v,threshold){
  return [v.filter((x,j)=>x>threshold&&v[(j+v.length-1)%v.length]<=threshold).length,
    +(v.filter(x=>x>threshold).length/v.length).toFixed(4)]
}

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



for(const theme of (process.env.THEMES??'alpine').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const w=new Works(),kit=new Works()
    const b=vehicle(w,theme,0,d)
    coupeWheels(b)
    fleet(kit,theme,17,d)
    const g=w.g,{pos,idx}=g
    const baseline=[224,1646,4667][d]*4,delta=idx.length/3-baseline
    const key=theme+'/'+d
    console.log(key,'wheels',idx.length/3,'net',delta,'body',kit.g.idx.length/3)
    check(delta<=[500,3000,8000][d],key,'budget',delta)
    check(kit.g.idx.length/3<=[6000,26000,62000][d],key,'assembled budget',kit.g.idx.length/3)
    let spread=0,run=0,widest=0,contact=0
    for(const side of [-1,1])for(const axle of [-1.51,1.49]){
      const k=key+'/'+side+'/'+axle
      const find=(u,g)=>u.filter(([first,,a,m])=>abs(a+32+axle)<1e-7&&abs(m-.343*.25)<1e-7&&side*g.pos[3*first]>0)
      const groups=find(w.uniforms,g),full=find(kit.uniforms,kit.g)
      check(groups.length===1&&full.length===1,k,'mask count')
      if(!groups.length||!full.length)continue
      const [first,end]=groups[0]
      const mov=[],fix=[]
      for(let i=first;i<end;i++){
        const [x,y,z]=point(pos,i),r=hypot(y-.343,z-axle)
        const extent=abs(x),a=Math.abs(extent-.714)
        const h=min(steerLock,Math.atan2(r,a))
        widest=max(widest,extent)
        spread=max(spread,.714+a*cos(h)+r*sin(h))
        run=max(run,r)
        if(abs(y)<1e-7&&abs(z-axle)<1e-7)contact++
        const limit=r<=.315?.836:.8+.036*(.343-r)/.028
        check(extent<=limit+1e-6,k,'outboard',extent,r,limit)
      }
      check(full[0][1]-full[0][0]===end-first,k,'production wheel differs')
      for(let j=0;j<idx.length;j+=3){
        const i=idx[j]
        if(pos[3*i]*side<0||abs(pos[3*i+2]-axle)>.355)continue
        const tri=idx.slice(j,j+3).map(k=>[side*pos[3*k]-.714,pos[3*k+1]-.343,pos[3*k+2]-axle])
        if(i>=first&&i<end)mov.push(tri)
        else fix.push(tri)
      }
      if(d>0){
        const returnLip=sample(mov,.21)
        const ports=readings(returnLip,.068)
        const deep=returnLip.filter(x=>x<.068)
        check(deep.length>20&&deep.every(x=>x<-.077&&x>-.108),k,'missing bead behind vent',min(...deep),max(...deep))
        const skirt=sample(mov,.239,576)
        check(skirt.every(z=>z>.1165&&z<=.11901),k,'interrupted rolled flange',min(...skirt),max(...skirt))
        const roots=sample(mov,.146)
        const ribs=readings(roots,.068)
        const jaws=sample(fix,.168)
        const shoe=jaws.filter((x,j)=>x>.027&&x<.07&&roots[j]<x).length
        // A fixed brake must have a sightline between the upper arms.
        const atShoe=sample(mov,.168)
        const exposed=jaws.filter((x,j)=>x>.027&&x<.07&&atShoe[j]<x).length
        check(ports[0]===12&&ports[1]>.33&&ports[1]<.78,k,'vents',ports)
        check(ribs[0]===6&&ribs[1]>.25&&ribs[1]<.61,k,'spokes',ribs)
        check(min(...roots)>.001&&min(...roots)<.006,k,'missing rotor',min(...roots))
        check(exposed>=10,k,'caliper occlusion',exposed,shoe)
        // A true split from a single shoulder into two smaller lands.
        for(const r of [.158,.185,.2,.216]){
          const [n,cover]=readings(sample(mov,r,576),.067)
          check(n===(r<.17?6:12)&&cover>.32&&cover<.64,k,'fork transitions',r,n,cover)
        }
        if(d===2){
          const shoulder=sample(mov,.32,1536)
          const flats=readings(shoulder,.106)
          check(flats[0]>=40&&min(...shoulder)>.098&&max(...shoulder)<.111,k,'broken heel pitch',flats,min(...shoulder),max(...shoulder))
          const rubber=readings(sample(mov,.289,1440),.1161)
          check(rubber[0]>=8,k,'sidewall witnesses',rubber)
        }
        if(side===1&&axle>0)console.log(k,{ports,ribs,exposed,...brake(k,mov,fix)})
      }
    }
    check(contact>0&&abs(run-.343)<1e-7&&spread<.97,key,'rolling limits',contact,run,spread)
    console.log(key,{spread,run,widest,contact})
    if(!sharp)continue
    for(const [j,pose] of [
      [[1.953,.409,1.461],[.762,.35,1.49],1.067],
      [[-1.94,.818,-2.373],[-.714,.365,-1.51],1.313],
      [[1.15,.27,2.17],[.816,.391,1.63],1.028],
    ].entries()){
      const {data}=image(kit.g,...pose,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j*(W+gap),top:(2-d)*(H+gap)})
    }
  }
  if(sharp)await sharp({create:{width:(W+gap)*3-gap,height:(H+gap)*3-gap,channels:3,background:'#171f24'}})
    .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('paddock-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
