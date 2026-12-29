// THEMES=alpine SHEET=1 node tools/capital/dispatch/sumiCrown.mjs
// Complete liftback, rear splitter, elbow and shoulder sweep. Run with
// sumiRails.mjs (flat guides) and senRail.mjs (moving chassis).
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=788,H=455,gapPixels=5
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

const {coachPanels}=await library('mobility/workshop/marqueModels.ts')
const {vehicle}=await library('../urban/fleet/schedule.ts')
const {coupeRails}=await library('mobility/workshop/coupePlan.ts')
const {atZ}=await library('mobility/workshop/gtPlan.ts')
const at=point,f=x=>+x.toFixed(6)
const poses=[
 [[3.92,1.722,-4.191],[0,.738,-.068],1.09],
 [[1.504,.53,-2.961],[.724,.269,-2.1],1.117],
 [[1.371,1.359,-3.316],[.629,.875,-1.817],1.17],
 [[-1.634,.29,-1.72],[-.703,.253,-2.108],1.17],
 [[1.16,1.08,-2.937],[.876,.847,-1.552],1.52],
 [[1.972,.913,-2.334],[.96,.844,-1.406],1.21]
]

function radius(g,key,mode,profile){
  const {idx,pos,norm,tint,finish}=g
  const capZ=mode?-1.968:-1.973,wrap=[],crown=[],caps=[0,0],edge=new Map(),perimeter=new Map()
  const pointKey=p=>p.map(c=>Math.round(c*1e6)).join(':')
  for(let k=0;k<idx.length;k+=3){
    const [i,j,l]=idx.slice(k,k+3)
    const a=at(pos,i),b=at(pos,j),c=at(pos,l)
    const lo=a.map((x,d)=>min(x,b[d],c[d])),hi=a.map((x,d)=>max(x,b[d],c[d]))
    if(lo[2]>-.773||max(abs(lo[0]),abs(hi[0]))<.592||lo[1]>1.05||hi[1]<.127)continue
    const mat=finish[2*i+1],rgb=tint.slice(4*i,4*i+3).reduce((h,n)=>h*256+Math.round(n*255),0)
    const u=sub(b,a),v=sub(c,a),triangle={lo,hi,a,u,v,mat,rgb,l:at(norm,i),m:at(norm,j),n:at(norm,l)}
    if(lo[2]<-1.945&&lo[1]<.39){
      wrap.push(triangle)
      const cap=abs(lo[2]-capZ)+abs(hi[2]-capZ)<1e-7&&mat===68&&rgb===0x21292b
      if(cap){
        caps[a[0]<0?0:1]++
        check(cross(v,u)[2]>1e-9,key,'endcap normal',a)
      }
      // Every perimeter edge of the cap must be the end of a pressed
      // strip. A detached lid with a matching bounding box is insufficient.
      if(hi[2]>=capZ-1e-6)for(const [p,q] of [[a,b],[b,c],[c,a]]){
        if(abs(p[2]-capZ)+abs(q[2]-capZ)>1e-6)continue
        const id=[pointKey(p),pointKey(q)].sort().join('|'),record=cap?edge:perimeter
        record.set(id,(record.get(id)??0)+1)
      }
    }
    if(hi[1]>.772&&lo[1]<1.043)crown.push(triangle)
  }
  let capEdges=0
  for(const [id,n] of edge){
    if(n===1)capEdges++
    const points=id.split('|').map(s=>s.split(':').map(Number))
    const buried=points.every(([x])=>abs(x)<820000)&&abs(points[0][1]-points[1][1])===205000
    check(n+(perimeter.get(id)??0)===(buried?1:2),key,'unwelded cap edge',id,n,perimeter.get(id))
  }
  check(caps.every(c=>c===(mode?14:4))&&capEdges===(mode?32:12),key,'cap topology',caps,capEdges)
  let scans=0
  function visible(items,o,d,axis){
    let hit={r:-Infinity}
    scans++
    for(const {lo,hi,a,u,v,l,m,n,mat,rgb} of items){
      if(o[axis]<lo[axis]-1e-7||o[axis]>hi[axis]+1e-7)continue
      if(d[1]&&(o[0]<lo[0]-1e-7||o[0]>hi[0]+1e-7))continue
      const h=cross(d,v),det=dot(h,u)
      if(abs(det)<1e-11)continue
      const s=sub(o,a),x=dot(h,s)/det
      if(x< -1e-7||x>1.0000001)continue
      const b=cross(s,u),y=dot(b,d)/det
      if(y< -1e-7||x+y>1.0000001)continue
      const r=dot(v,b)/det
      if(r<=hit.r)continue
      hit={r,mat,rgb,n:unit(l.map((t,k)=>t+(m[k]-t)*x+(n[k]-t)*y))}
    }
    return hit
  }
  let lip=0,strip=0,land=0,minFace=1,maxRise=0,worstCamber=0,lowestShoulder=1,maxJump=0
  for(const side of [-1,1]){
    // Following a fan from inside the bend catches a strip that exits,
    // dips back under the body, and pierces the paint a second time.
    const previous=[]
    for(let k=0;k<124;k++){
      const turning=k<92,u=turning?(k+.311)/92:(k-92+.43)/32
      const a=turning?u*Math.PI*.5:Math.PI*.5
      const dx=.204*Math.sin(a),dz=-.134*Math.cos(a)
      const d=unit([side*dx,0,dz])
      const baseZ=turning?-2.061:-2.061+u*(capZ+2.061)
      const dh=turning?.002+.006*Math.sin(a)**2:.008+u*(mode?.004:.003)
      const sample=y=>visible(wrap,[side*.694,y+dh,baseZ],d,1)
      // Compare corresponding lands between the production resolutions.
      // The coarse terminal stops 5 mm sooner, so the station parameter
      // (not the absolute distance from the axle) is shared beyond the bend.
      for(const y of [.168,.243,.309]){
        const {r}=sample(y)
        check(Number.isFinite(r),key,'missing land',side,k,y)
        profile.lands.push(r)
      }
      const diameter=Math.hypot(dx,dz)
      const measures=mode?[[.165,65,0x555f62],[.171,65,0x555f62],[.212,68,0x1b242b],
        [.243,68,0x1b242b],[.266,68,0x1b242b],[.285,68,0x3a4246],[.3116,66,0x899493],[.3134,66,0x899493]]:
        [[.161,68,0x1b242b],[.196,68,0x21292b],[.242,68,0x21292b],[.3,68,0x21292b]]
      for(const [j,[y,m,c]] of measures.entries()){
        const face=sample(y),{r,mat,n,rgb}=face
        check(mat===m&&rgb===c,key,'interrupted lip',side,k,f(baseZ),f(y+dh),mat,rgb?.toString(16),f(r))
        check(diameter-r>-.003&&diameter-r<.055,key,'profile excursion',side,k,y,diameter-r)
        if(n)minFace=min(minFace,dot(n,d))
        if(k&&Number.isFinite(r)){
          const leap=abs(previous[j]-r)
          maxJump=max(maxJump,leap)
          check(leap<.0057,key,'visible sliver',side,k,y,f(leap))
        }
        previous[j]=r
        if(m===66)strip++
        if(m===65)lip++
        if(m===68)land++
      }
    }
    for(const offset of [.028,.051,.082]){
      let last,crest=-Infinity,peak=0
      const heights=[]
      for(let j=0;j<=178;j++){
        const z=-2.059+(j+.014)*.007
        const [,w,h]=atZ(z),x=w-offset
        const {r,n,mat}=visible(crown,[side*x,0,z],[0,1,0],2)
        check(mat===69&&n?.[1]>.68&&r>h-.013&&r<h+.001,key,'uncovered quarter',side,f(z),f(x),mat,f(r),f(h),n)
        if(!n)continue
        profile.wing.push({n,r})
        if(last){
          const c=dot(last.n,n),rise=abs(r-last.r)
          lowestShoulder=min(lowestShoulder,c)
          maxRise=max(maxRise,rise)
          check(c>.96&&rise<.0024,key,'shoulder break',side,z,x,f(c),f(rise))
        }
        if(r>crest){crest=r;peak=z}
        heights.push([z,r])
        last={n,r}
      }
      check(abs(peak+1.743)<.044&&crest>.932&&crest<.941,key,'shoulder crown',side,offset,peak,crest)
      let prior
      for(const [z,h] of heights){
        if(prior!=null)worstCamber=max(worstCamber,(z<=peak?-1:1)*(h-prior))
        prior=h
      }
    }
  }
  check(worstCamber<.00015,key,'shoulder secondary hump',worstCamber)
  return {lip,strip,land,caps,capEdges,scans,minFace:f(minFace),maxJump:f(maxJump),lowestShoulder:f(lowestShoulder),
    maxRise:f(maxRise),worstCamber:f(worstCamber)}
}

// Shoot from the loaded sidewall through the actual pressings. This
// checks the whole liner arch, not only the chosen Y at the centre of
// the tyre. Station counts are independent of the arc tessellation.
function bodyFit(theme,mode){
  const w=new Works()
  const b=vehicle(w,theme,0,mode)
  coachPanels(b,17)
  const {idx,pos,finish,norm}=w.g
  const skin=[],byWheel=[]
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=idx.slice(i,i+3)
    const p=at(pos,a),q=at(pos,b),r=at(pos,c)
    const band=finish[2*a+1]
    const lo=p.map((v,k)=>Math.min(v,q[k],r[k]))
    const hi=p.map((v,k)=>Math.max(v,q[k],r[k]))
    const tri={p,v:sub(q,p),w:sub(r,p),n:at(norm,a),m:at(norm,b),k:at(norm,c),band,lo,hi}
    // The two physical jambs replace the old continuous steel. Only
    // accept the verified rubber stock on those two narrow strips; a
    // missing triangle, a gap or a different coating still fails.
    const rubber=band===67&&Math.abs(255*w.g.tint[4*a]-17)<.01&&Math.abs(255*w.g.tint[4*a+1]-24)<.01
    const jamb=rubber&&(lo[2]>-.738&&hi[2]<-.589||lo[2]>.84&&hi[2]<1.049)
    if((band===69||jamb)&&hi[1]>.218&&lo[1]<.682&&lo[2]<1.1&&hi[2]>-1.1)skin.push(tri)
    if(hi[1]>.342&&lo[1]<.768&&Math.max(-lo[2],hi[2])>1.079&&Math.max(-lo[0],hi[0])>.783)byWheel.push(tri)
  }
  const contact=(a,u,faces,axis,last=true)=>{
    let d=last?-Infinity:Infinity,normal
    for(const tri of faces){
      const {lo,hi,p,v,w,n,m,k}=tri
      if(axis.some(x=>a[x]<lo[x]-1e-7||a[x]>hi[x]+1e-7))continue
      const g=cross(u,w),det=dot(g,v)
      if(Math.abs(det)<1e-11)continue
      const r=sub(a,p),j=cross(r,v)
      const x=dot(r,g)/det,y=dot(u,j)/det,t=dot(w,j)/det
      if(x< -1e-6||y< -1e-6||x+y>1.000001||t<.312||(last?t<=d:t>=d))continue
      d=t
      const raw=n.map((z,i)=>z+(m[i]-z)*x+(k[i]-z)*y)
      normal=raw.map(v=>v/Math.hypot(...raw))
    }
    return {d,normal}
  }
  const lips=[],walls=[]
  let minimum=1
  for(const q of [-1,1]){
    for(const hub of b.axles){
      for(let j=0;j<47;j++){
        const t=Math.PI*(j+.237)/47
        const a=[q*.799,b.r,hub],u=[0,Math.sin(t),Math.cos(t)]
        const {d}=contact(a,u,byWheel,[0],false)
        // The LOD1 and LOD2 skin folds back to a second .393 land at
        // x=outer-36 mm. A probe at .799 reads the line between it and
        // the .381 inner bearing. The coarse skin has no folded return.
        check(mode?d>.387&&d<.3931:d>.374&&d<=.3811,theme,mode,'arch',q,hub,f(t),f(d))
        lips.push(d)
      }
    }
    for(const h of [.364,.512,.615]){
      let prev
      const span=[]
      for(let i=0;i<=87;i++){
        const z=-1.071+i*.022
        const {d,normal}=contact([0,h,z],[q,0,0],skin,[1,2])
        check(d>.723&&d<.962&&normal&&normal[0]*q>.53,theme,mode,'sidewall',q,h,f(z),d,normal)
        if(normal&&prev)minimum=Math.min(minimum,dot(normal,prev))
        prev=normal
        span.push(d)
      }
      walls.push(Math.max(...span)-Math.min(...span))
    }
  }
  const sagitta=(mode?.393:.381)-Math.min(...lips)
  check(abs(sagitta-[.003259,.003352,.002802][mode])<.000005,theme,mode,'hem deviation',sagitta)
  // The waist is a folded pressing with a slightly broader radius at distance.
  // Gauge the travel of each section in mm, and the actual height of each fold
  // all along the level portion between the two wings.
  const gauges=[[59.43,30.53,17.81],[60.53,44.13,23.16],[65.82,46.15,21.63]][mode]
  for(const [i,draw] of walls.entries())
    check(abs(draw*1000-gauges[i%3])<1.5,theme,mode,'waist travel',i,draw)
  const rolls=[[],[]]
  for(const hand of [-1,1])for(let i=0;i<=100;i++){
    const z=-.51+i*.0118
    const trace=y=>contact([0,y,z],[hand,0,0],skin,[1,2])
    const crease=[.599,.6,.601][mode]
    const on=trace(crease),lo=trace(crease-.042),hi=trace(crease+.037)
    check(abs(on.d-.888)<.0016&&on.d>lo.d+.008&&on.d>hi.d+(mode?.008:.0002),
      theme,mode,'upper land',hand,f(z),f(on.d),f(lo.d),f(hi.d))
    if(mode){
      check(lo.normal?.[1]<-.103&&hi.normal?.[1]>.044,theme,mode,'crease roll',hand,f(z),lo.normal,hi.normal)
      const waist=trace(.343)
      check(abs(waist.d-.812)<.0016,theme,mode,'waist',hand,f(z),f(waist.d))
    }
    const lower=trace(mode===2?.264:.265)
    if(mode)check(abs(lower.d-.853)<.0016&&lower.d>trace(.315).d+.021,theme,mode,'lower land',hand,f(z),f(lower.d))
    rolls[0].push(on.d)
    rolls[1].push(lower.d)
  }
  console.log(theme,mode,'upper, lower',rolls.map(r=>[f(Math.min(...r)),f(Math.max(...r))]))
  for(let i=0;i<3;i++)check(abs(walls[i]-walls[i+3])<1e-7,theme,mode,'door asymmetry',i,walls)
  check(minimum>[.73,.849,.919][mode],theme,mode,'highlight discontinuity',minimum)
  // Check the new structure has not left the old opaque back cards
  // under the glass. Shoot both ways inside-out at multiple depths.
  const panes=[]
  for(const j of [2,3])for(const q of [-1,1]){
    const a=coupeRails[j-1],c=coupeRails[j]
    for(const u of [.30,.54,.69]){
      const h=(a,c)=>a+(c-a)*u
      const y=.5*(h(a[1],c[1])+h(a[4],c[4]))
      const z=.5*(h(a[0],c[0])+h(a[3],c[3]))
      const x=.5*(h(a[2],c[2])+h(a[5],c[5]))
      panes.push([q,y,z,x])
    }
  }
  const audit=[]
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=idx.slice(i,i+3)
    const p=at(pos,a),q=at(pos,b),r=at(pos,c)
    const lo=p.map((v,k)=>Math.min(v,q[k],r[k]))
    const hi=p.map((v,k)=>Math.max(v,q[k],r[k]))
    const uv=w.g.uv
    const panel=Math.floor((-4-uv[2*a+1])*.5)
    if(hi[1]<.912||panel===3)continue
    audit.push({p,v:sub(q,p),w:sub(r,p),n:at(norm,a),m:at(norm,b),k:at(norm,c),lo,hi})
  }
  for(const [q,y,z,x] of panes){
    const {d}=contact([0,y,z],[q,0,0],audit,[1,2])
    check(d<x-.077,theme,mode,'glazing backed',q,y,z,d,x)
  }
  return {...terminal(w.g,theme,mode),bare:idx.length/3,archRays:lips.length,worstHem:f(sagitta),minDoorDraw:f(Math.min(...walls)),
    minCos:f(minimum),clearPanes:panes.length}
}
// Project a broadside ray through each bumper cross-section. Disjoint
// silhouettes below the headlight indicate floating trim or a misplaced
// curtain. Sample both directions as well as the service fascia.
function terminal(g,theme,mode){
  const {idx,pos}=g,scans=[]
  for(const z of [-1,1])for(const h of [.229,.248,.271,.308,.364,.423,.459,.483,.558,.622,.659]){
    const slices=[]
    for(let i=0;i<idx.length;i+=3){
      const p=at(pos,idx[i]),q=at(pos,idx[i+1]),r=at(pos,idx[i+2])
      if(Math.max(p[2]*z,q[2]*z,r[2]*z)<1.96)continue
      if(h>Math.max(p[1],q[1],r[1])||h<=Math.min(p[1],q[1],r[1]))continue
      const seams=[]
      for(const [a,b] of [[p,q],[q,r],[r,p]]){
        if((a[1]>=h)===(b[1]>=h))continue
        const u=(h-a[1])/(b[1]-a[1])
        seams.push(z*(a[2]+(b[2]-a[2])*u))
      }
      if(seams.length===2)slices.push([Math.min(...seams),Math.max(...seams)])
    }
    let end=1.96,worst=0
    for(const [lo,hi] of slices.sort((a,b)=>a[0]-b[0])){
      if(lo>end&&hi>1.963)worst=Math.max(worst,lo-end)
      end=Math.max(end,hi)
    }
    scans.push(worst)
    check(worst<.001&&end>2.044,theme,mode,'bumper gap',z,h,worst,end)
  }
  return {slices:scans.length,airGap:f(Math.max(...scans))}
}

for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[],levels=[]
  for(const d of [0,1,2]){
    const full=new Works(),key=theme+'/'+d
    fleet(full,theme,17,d)
    levels.push({wing:[],lands:[]})
    console.log(key,JSON.stringify({triangles:full.g.idx.length/3,...bodyFit(theme,d),...radius(full.g,key,d,levels[d])}))
    if(!sharp)continue
    for(const [j,p] of poses.slice(0,d===2?6:3).entries()){
      const {data}=image(full.g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:j%3*(W+gapPixels),top:(d===2?Math.floor(j/3):3-d)*(H+gapPixels)})
    }
  }
  // Run even without the camera plate. A flatter roll or a shifted
  // end return should fail, even if every individual view is closed.
  for(const d of [0,1]){
    const a=levels[d],b=levels[2]
    check(a.wing.length===1074&&b.wing.length===1074&&a.lands.length===744&&b.lands.length===744,
      theme,d,'profile count',a.wing.length,b.wing.length,a.lands.length,b.lands.length)
    let worst=0,step=0,minCos=1,sq=0
    for(const [i,p] of a.wing.entries()){
      const q=b.wing[i]
      if(!q)continue
      const err=abs(p.r-q.r)
      worst=max(worst,err)
      minCos=min(minCos,dot(p.n,q.n))
      sq+=err*err
    }
    const rms=Math.sqrt(sq/a.wing.length)
    for(const [i,r] of a.lands.entries())step=max(step,abs(r-b.lands[i]))
    console.log(theme,d,'to fine',{worst,rms,minCos,step})
    check(worst<(d?.0046:.0065)&&rms<(d?.0022:.003)&&minCos>(d?.92:.85),
      theme,d,'shoulder resolution change',worst,rms,minCos)
    check(step<(d?.0049:.0075),theme,d,'lip resolution change',step)
  }
  if(sharp)await sharp({create:{width:(W+gapPixels)*3-gapPixels,height:(H+gapPixels)*4-gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('horizonPress-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
