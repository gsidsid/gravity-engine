// Hosted only. THEMES=ice SHEET=1 node tools/capital/dispatch/hackneyAxis.mjs
import {createRequire} from 'node:module'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {unit,cross,sub,dot}=await library('../vessel/geometry.ts')
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const point=(v,n)=>v.slice(3*n,3*n+3)
const W=542,H=320,gapPixels=5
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

function street(center,[dx,dz],from,at,fov){
  const local=world=>{
    const [x,y,z]=sub(world,center)
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [local(from),local(at),.28125/Math.tan(fov/2)]
}
const poses=[
  street([4456.837362269257,479.9885,-2011.211766161698],[.26470683728270655,-.9643289326240226],
    [4453.815019176278,481.347242,-2016.6218144674099],[4456.85853881624,480.70423999999997,-2011.288912476308],.6616049995268748),
  [[.665,1.526,1.933],[.002,1.463,-.112],1.915],
  [[1.517,1.715,.064],[.198,1.459,-.122],1.83],
  [[-1.69,1.215,.066],[-.893,1.008,.844],2.089],
  [[1.596,1.13,1.773],[.89,.988,.917],2.283],
]
// Rays start at the left front seat on the cab's measured track.
// Test the real two-sided pane apertures before reflecting at the
// silvered face. A valid return must also clear the rear body.
const eye=[-.337,1.165,.111]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const tiles=[]
  for(const d of [0,1,2]){
    const work=new Works(),key=[theme,d].join('/')
    fleet(work,theme,0,d)
    const {g}=work
    console.log(key,'triangles',g.idx.length/3)
    check(g.idx.length/3<=[5500,27500,61000][d],key,'budget',g.idx.length/3)
    const panel=[],label=[],stock=[],returnL=[],returnR=[]
    for(let i=0;i<g.idx.length;i+=3){
      const j=g.idx[i],xyz=g.idx.slice(i,i+3).map(k=>point(g.pos,k)),[a,b,c]=xyz
      if(xyz.every(p=>p[1]<1.28))continue
      const kind=g.finish[2*j+1],red=Math.round(g.tint[j*4]*255)
      const tri=[a,sub(b,a),sub(c,a),kind]
      if(kind===70&&red===255&&xyz.every(p=>abs(p[2]-.0145)<1e-5))label.push(tri)
      else if(kind===70&&red===175&&a[1]>1.42)(a[0]<0?returnL:returnR).push(tri)
      else {
        if(kind===71&&xyz.every(p=>abs(p[2]-.011)<1e-5))panel.push(tri)
        stock.push(tri)
      }
    }
    const centroid=([a,u,v])=>a.map((x,i)=>x+(u[i]+v[i])/3)
    const area=list=>list.reduce((sum,[a,u,v])=>sum+Math.hypot(...cross(u,v))*.5,0)
    for(const [q,list] of [[-1,returnL],[1,returnR]]){
      const front=list.filter(tr=>rayClear(centroid(tr),[q*.6,1.41,3],stock))
      const side=list.filter(tr=>rayClear(centroid(tr),[q*3,1.57,-.22],stock))
      check(area(front)>.00184&&area(side)>.00062,key,'blind locator',q,area(front),area(side))
    }
    if(d){
      check(label.length>=14&&area(label)>.0018,key,'lost HIRE',label.length,area(label))
      check(panel.length===2,key,'missing tariff glass',panel.length)
      for(const tr of label){
        const p=centroid(tr)
        check(!rayClear(p,[p[0],p[1],p[2]-.006],panel),key,'floating letter',p)
        check(rayClear(p,[0,1.4,4.5],stock)&&rayClear(p,poses[0][0],stock),key,'obscured reading',p)
      }
      console.log(key,'HIRE',label.length,'caps',Math.round(area(label)*1e6),'mm2')
    }
    for(const q of [-1,1]){
      const glass=[],tri=[],glazing=[],repeater=[],k=key+'/'+q
      for(let i=0;i<g.idx.length;i+=3){
        const j=g.idx[i],v=g.idx.slice(i,i+3).map(k=>point(g.pos,k)),[a,b,c]=v
        // Keep the entire casing. A stray front lamp lying behind
        // the silver would otherwise escape the return test.
        if(v.every(p=>p[2]>.986))continue
        const u=sub(b,a),w=sub(c,a)
        const band=Math.floor((-4-g.uv[2*j+1])*.5),red=Math.round(g.tint[j*4]*255)
        if(v.every(p=>p[0]*q>.818&&p[1]>.98&&p[1]<1.04&&p[2]>.735)&&
          g.finish[2*j+1]===70&&red===190)repeater.push([a,u,w])
        if(band===3&&g.uv[2*j]<0)glazing.push([a,u,w])
        else if(q*a[0]>.818&&a[2]>.73&&a[2]<.88&&g.finish[2*j+1]===71&&red===131){
          glass.push([a,u,w,point(g.norm,j)])
        }else if(v.some(p=>p[0]*q>.37&&p[1]>.02)){
          tri.push([a,u,w,[g.finish[2*j+1],band,g.uv[2*j],g.tint.slice(4*j,4*j+3)]])
        }
      }
      // Only amber triangles connected over whole edges count. The
      // same optical guide must be exposed from both road and kerb.
      const linked=new Set(),links=[]
      const tag=p=>p.map(x=>Math.round(x*1e6)).join('/')
      for(const [a,u,v] of repeater){
        const vertices=[a,u.map((x,i)=>x+a[i]),v.map((x,i)=>x+a[i])].map(tag)
        links.push(vertices.map((p,i)=>[p,vertices[(i+1)%3]].sort().join('|')))
      }
      let active=links.length?[links.shift()]:[]
      for(const group of active){
        for(const s of group)linked.add(s)
        for(let i=links.length;i-->0;)if(links[i].some(s=>linked.has(s)))active.push(links.splice(i,1)[0])
      }
      const projected=axis=>repeater.reduce((sum,[,u,v])=>sum+abs(cross(u,v)[axis])*.5,0)
      const nose=projected(2),side=projected(0)
      check(!links.length&&active.length>4&&nose>.00075&&side>.00113,k,'indicator',active.length,links.length,nose,side)
      console.log(k,'joined repeater',active.length,'triangles front/side mm2',Math.round(nose*1e6),Math.round(side*1e6))
      check(glass.length>=4&&area(glass)>.008,k,'missing optic',area(glass))
      if(!glass.length)continue
      const [anchor,,,axis]=glass[0],n=unit(axis)
      const lay=(x,y)=>[x,y,anchor[2]-(n[0]*(x-anchor[0])+n[1]*(y-anchor[1]))/n[2]]
      const lane=[],height=[]
      let count=0,clear=0,through=0
      // Each side needs a different mounting angle. Compare the actual
      // glass normal to the half-vector to the following vehicle, for
      // a point 2.3 m out on the appropriate side of the road.
      const centre=lay(q*.89,1.012)
      const from=unit(sub(eye,centre)),to=unit(sub([q*2.30,.75,-10],centre))
      const ideal=unit(from.map((a,i)=>a+to[i]))
      const error=Math.acos(min(1,max(-1,dot(n,ideal))))*180/Math.PI
      check(error<.35,k,'aim degrees',error,n)
      console.log(k,'aim error degrees',error)
      for(const [a,b,c] of glass){
        check(abs(lay(a[0],a[1])[2]-a[2])<1e-5,k,'warped optic')
        check(abs(dot(unit(cross(b,c)),n))>.999,k,'flat reflection')
      }
      for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++){
        const p=lay(q*(.89+i*.006),1.012+j*.004)
        check(!rayClear(eye,p.map((v,h)=>v+.05*(v-eye[h])),glass),k,'hole',p)
        const view=unit(sub(eye,p))
        const bounce=n.map((a,h)=>2*dot(view,n)*a-view[h])
        const path=(-10-p[2])/bounce[2],stop=p.map((v,h)=>v+path*bounce[h])
        const tag=i||j?undefined:k
        const seen=rayClear(p,eye,tri,tag&&tag+'/cabin')
        if(!rayClear(p,eye,glazing))through++
        count++
        if(seen)clear++
        if(seen&&rayClear(p,stop,tri,tag&&tag+'/rear')){
          lane.push(q*stop[0]);height.push(stop[1])
        }
      }
      check(through>=60,k,'missing active pane',through)
      check(clear>=60&&lane.length>=57,k,'blocked optical field',count,clear,lane.length)
      const range=[min(...lane),max(...lane),min(...height),max(...height)]
      check(min(...lane)>1.48&&max(...lane)<3.08&&min(...height)>.4&&max(...height)<1.61,k,'beyond sightline',range)
      console.log(k,{areaMM2:Math.round(area(glass)*1e6),count,through,clear,returns:lane.length,range})
    }
    if(!sharp)continue
    for(const [i,p] of poses.entries()){
      const {data}=image(g,...p,W*2,H*2)
      const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).png().toBuffer()
      tiles.push({input,left:i*(W+gapPixels),top:(2-d)*(H+gapPixels)})
    }
  }
  if(sharp)await sharp({create:{width:W*poses.length+(poses.length-1)*gapPixels,height:H*3+2*gapPixels,channels:3,background:'#172028'}})
    .composite(tiles).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('hackneyAxis-'+theme+'.jpg')
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
