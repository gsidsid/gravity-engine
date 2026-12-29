// Node 24, hosted only. Read the same real city and moving lane surveys as
// capital.ts. Check the compiled bridge triangles in the affine frames used
// by spans.draw. Reuse stock across mouths, with no scene or GPU uploads.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {sills}=await library('../urban/terraces.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {viaductBody,viaductBearing,viaductProxy}=await library('../urban/viaducts.ts')
const {fitSpan,divide,seat}=await library('../urban/viaducts/gussets.ts')
const {liftPlan,transferKit}=await library('../urban/viaducts/transfers.ts')
const {halfDepth}=await library('../urban/viaducts/lifts.ts')
const {line,approach}=await library('../urban/viaducts/cableway.ts')
const {corridors,carriageway,lane}=await library('../urban/carriageways/plan.ts')
const {spec}=await library('../urban/fleet/schedule.ts')
const {interchanges,location}=await library('mobility/interchanges.ts')
const {blockPlan,mouth,relative}=await library('mobility/doorways.ts')
const {crossLink}=await library('mobility/footsteps.ts')
const {bank,promenade,rail,divider,footway,seam,abutment,galleryPath,rackCentre,rackHalfGauge,rackHead}
  =await library('mobility/passage.ts')
const {dot,cross,sub}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,badlands,ice').split(',')
const details=[...(process.env.DETAIL??'012')].map(Number)
const modes=process.env.MODES??'01234'
const half=(+(process.env.WIDTH??1.36))*.5,head=+(process.env.HEAD??2.08)
const sides=[-1,1],tol=.012,eps=1e-7,rooms=process.env.ROOMS!=='0'
const point=(v,i)=>v.slice(3*i,3*i+3)
const at=(m,x,z,y=0)=>[m[12]+m[0]*x+m[8]*z,m[13]+y+m[9]*z,m[14]+m[2]*x+m[10]*z]
const fmt=a=>a.map(v=>+v.toFixed(5)).join(',')
const dist=(a,b)=>Math.hypot(...sub(a,b))
const planId=(x,z)=>Math.round(x*20)+','+Math.round(z*20)
const pair=(a,b)=>a<b?a+':'+b:b+':'+a
const drain=g=>{for(;;){const q=g.next();if(q.done)return q.value}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const axis=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])
function distance(p,a,b){
  const dx=b[0]-a[0],dz=b[2]-a[2]
  const k=clamp(((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz||1),0,1)
  const u=p[0]-a[0]-k*dx,v=p[2]-a[2]-k*dz
  return u*u+v*v
}
function apart(a,b,p,q){
  if(axis(a,b,p)*axis(a,b,q)<0&&axis(p,q,a)*axis(p,q,b)<0)return 0
  return Math.min(distance(a,p,q),distance(b,p,q),distance(p,a,b),distance(q,a,b))
}
function inside(poly,p){
  let neg=false,pos=false
  for(let i=0;i<poly.length;i++){
    const d=axis(poly[i],poly[(i+1)%poly.length],p)
    if(d< -eps)neg=true
    if(d>eps)pos=true
  }
  return !(neg&&pos)
}
function sweep(a,b,walls){
  let best=Infinity
  for(const p of walls){
    if(inside(p,a)||inside(p,b))return 0
    for(let j=0;j<p.length;j++)best=Math.min(best,apart(a,b,p[j],p[(j+1)%p.length]))
  }
  return Math.sqrt(best)
}
// Undo both horizontal affine columns independently. Unlike a distance
// along the bridge axis this gives the rendered height at a skewed sill.
function grade(first,second,width,point){
  for(const cut of second?[1,-1]:[0]){
    const m=cut<0?second:first
    const x=point[0]-m[12],z=point[2]-m[14],det=m[0]*m[10]-m[2]*m[8]
    const side=(x*m[10]-z*m[8])/det,along=(z*m[0]-x*m[2])/det
    if(Math.abs(side)>width+tol||Math.abs(along)>50+tol/Math.hypot(m[8],m[10]))continue
    if(cut*(side*50+along*width)>eps)continue
    return m[13]+along*m[9]
  }
}
function clip(poly,distance){
  if(!poly.length)return []
  const out=[]
  let a=poly.at(-1),d=distance(a)
  for(const b of poly){
    const n=distance(b)
    if(d*n<0)out.push(a.map((x,k)=>x+(b[k]-x)*d/(d-n)))
    if(n>=0)out.push(b)
    a=b;d=n
  }
  return out
}
function area(p){
  let sum=0
  for(let i=2;i<p.length;i++)sum+=Math.abs(axis(p[0],p[i-1],p[i]))*.5
  return sum
}
function triangles(g,label,fail){
  const {pos,norm,idx}=g.g
  const data=[]
  for(let k=0;k<idx.length;k+=3){
    const ids=idx.slice(k,k+3),vertices=ids.map(i=>point(pos,i))
    const [a,b,c]=vertices,n=cross(sub(b,a),sub(c,a))
    const h=Math.hypot(...n)
    if(!(h>1e-12)||ids.some(i=>{
      const v=point(norm,i)
      return !(dot(n,v)<-1e-9*h)||Math.abs(Math.hypot(...v)-1)>.001
    }))fail('normal',label,k/3,fmt(a),fmt(b),fmt(c))
    data.push({vertices,n})
  }
  return data
}

// Compare the actual cap silhouette at each horizontal band to the
// extrusion. A common winding alone would not catch an uncapped rebate.
function noses(data,label,fail){
  for(const s of sides){
    const walls=data.map(t=>t.vertices).filter(p=>p.every(v=>v[0]*s>5)&&p.some(v=>v[1]>0))
    const levels=[...new Set(walls.flat().map(v=>Math.max(0,v[1])))].sort((a,b)=>a-b)
    for(let j=1;j<levels.length;j++){
      const y=.5*(levels[j-1]+levels[j])
      const section=[],caps=[[],[]]
      for(const p of walls){
        const x=[]
        for(let i=0;i<3;i++){
          const a=p[i],b=p[(i+1)%3]
          if((a[1]>y)===(b[1]>y))continue
          const t=(y-a[1])/(b[1]-a[1])
          x.push([(a[0]+t*(b[0]-a[0]))*s,a[2]+t*(b[2]-a[2])])
        }
        if(x.length!==2)continue
        const [[l,z],[r,q]]=x
        if(Math.abs(q-z)<eps&&Math.abs(Math.abs(z)-50)<eps)
          caps[+(z>0)].push([Math.min(l,r),Math.max(l,r)])
        else if((z<0)!==(q<0))section.push(l+(r-l)*z/(z-q))
      }
      section.sort((a,b)=>a-b)
      // Above the 1.032 m median coping only the taller outer rail remains.
      if(section.length!==(y>1.032?2:4)){fail('wall section',label,s,y,section);continue}
      for(let end=0;end<2;end++){
        const cuts=[...section,...caps[end].flat()].sort((a,b)=>a-b)
        for(let k=1;k<cuts.length;k++){
          const a=cuts[k-1],b=cuts[k],x=(a+b)*.5
          if(b-a<eps)continue
          const wanted=+(x>section[0]&&x<section[1]||x>section[2]&&x<section[3])
          const got=caps[end].filter(([l,r])=>x>l&&x<r).length
          if(got!==wanted)fail('cap',label,s,end,fmt([a,y,b]),got,wanted)
        }
      }
    }
  }
}

function stock(theme,fail,totals){
  const cache=new Map()
  const transfer=transferKit({part:(_,draw)=>draw},theme)
  return function mesh(width,mode,lod,split,arm=false,long=false){
    const label=[mode,width,lod,split,arm,long].join('/')
    const prior=cache.get(label)
    if(prior)return prior
    const road=mode===0,paved=footway(mode,width)
    const panels=[]
    for(const cut of split?[1,-1]:[0]){
      const g=new Works()
      if(arm){
        const {arms}=transfer(lod,long)
        const paint=cut?cut>0?arms.a:arms.b:arms.solid
        paint(g)
      }else{
        if(lod===0)viaductProxy(g,width,mode,theme)
        else viaductBody(g,width,mode,theme,lod===2)
        if(cut)divide(g,width,cut<0)
      }
      const data=triangles(g,label,fail)
      totals.triangles+=data.length
      if(!cut&&paved&&lod)noses(data,label,fail)
      if(mode===2){
        const crowns=data.filter(({vertices:v,n})=>n[1]<0&&v.every(p=>Math.abs(p[1]-rackHead)<eps))
        for(const side of sides)for(const offset of sides){
          const x=side*rackCentre(width)+offset*rackHalfGauge
          const expected=.13*(cut?50-cut*50*x/width:100)
          const actual=crowns.reduce((sum,{vertices:p})=>
            sum+area(clip(clip(p,v=>v[0]-x+.065),v=>x+.065-v[0])),0)
          if(Math.abs(actual-expected)>1e-5)fail('rack crown',label,cut,fmt([x,actual,expected]))
        }
      }
      const bands=paved?[[-rail,-promenade],[-divider,divider],[promenade,rail]]:
        road?[[-4,4]]:[[-half,half]]
      const floor=data.filter(({vertices:v})=>v.every(p=>Math.abs(p[1])<eps))
      for(const [l,r] of bands){
        let up=0,down=0
        for(const {vertices:p,n} of floor){
          const a=area(clip(clip(p,v=>v[0]-l),v=>r-v[0]))
          if(n[1]<0)up+=a
          else down+=a
        }
        const expect=(r-l)*(cut?50-cut*25*(l+r)/width:100)
        if(arm&&!lod&&Math.abs(down-expect)<1e-5&&up<eps)totals.proxyUnder++
        else if(Math.abs(up-expect)>1e-5)fail('floor',label,cut,fmt([l,r,up,down,expect]))
      }
      // Project every exposed face onto the deck. For the extruded
      // walls a constant-X rail envelope clipped to its actual gusset
      // gives a continuous conservative test over the complete span.
      const bounds=new Map(),floorLimit=mode===2?.001:.047
      for(const {vertices:p} of data){
        if(p.every(q=>q[1]<floorLimit)||p.every(q=>q[1]>head))continue
        const band=clip(clip(p,q=>q[1]-floorLimit),q=>head-q[1])
        if(!band.length)continue
        for(const q of band){
          const x=q[0]
          const key=Math.sign(x)*(paved&&Math.abs(x)<7.2?1:2)
          const range=bounds.get(key)??[Infinity,-Infinity]
          range[0]=Math.min(range[0],x)
          range[1]=Math.max(range[1],x)
          bounds.set(key,range)
        }
      }
      if(paved&&bounds.size!==4)fail('missing guard',label,bounds.size)
      const walls=[]
      for(const [l,r] of bounds.values()){
        if(r-l<eps){
          // A single standing face on a distant gallery.
          walls.push([[l-.0001,0,-50],[r+.0001,0,-50],[r+.0001,0,50],[l-.0001,0,50]])
          continue
        }
        walls.push([[l,0,-50],[r,0,-50],[r,0,50],[l,0,50]])
      }
      panels.push({cut,walls:walls.map(w=>cut?clip(w,p=>-cut*(50*p[0]+width*p[2])):w)})
    }
    let bearing
    if(lod&&!arm){
      const g=new Works()
      viaductBearing(g,width,mode,theme,lod===2)
      const data=triangles(g,label+' bearing',fail)
      totals.triangles+=data.length
      // The standards and front crash cartridges occupy two distinct
      // bands. Keep the original margin past the outside telltale and
      // test the full Z projection of the new inboard protection too.
      let lip=0,inner=Infinity,outer=-Infinity,near=Infinity
      for(const {vertices:p} of data){
        const top=Math.max(...p.map(q=>q[1]))
        if(top<=.047){lip=Math.max(lip,top);continue}
        const low=Math.min(...p.map(q=>Math.abs(q[0]))),high=Math.max(...p.map(q=>Math.abs(q[0])))
        if(paved&&low<bank){
          inner=Math.min(inner,low)
          outer=Math.max(outer,high)
          if(p.some(v=>Math.abs(v[2])>.131))fail('nose overrun',label,p)
        }else near=Math.min(near,low)
      }
      if(paved){
        if(!(inner>=divider&&outer<=promenade&&near>=rail&&near<width))
          fail('bearing encroachment',label,inner,outer,near)
        if(!(lip>.003&&lip<=.006))fail('raised expansion plate',label,lip)
      } else if(!(lip>.012&&lip<.042))fail('expansion strip',label,lip)
      bearing={near,inner,outer}
    }
    const result={panels,bearing}
    cache.set(label,result)
    totals.profiles++
    return result
  }
}

// Keep the two ends registered to the actual ward sill and collision
// reservations. Both walking directions must connect at the same offset.
function fixtures(city,network,theme,fail,totals){
  const {wards,walks}=city
  const kit=rooms?inventory(theme):undefined
  const byWard=new Map()
  for(const [i,w] of wards.entries()){
    const [x,z,u,v,,,c,s]=w
    for(const t of sides){
      byWard.set(planId(x+t*u*c,z-t*u*s),i)
      byWard.set(planId(x+t*v*s,z+t*v*c),i)
    }
  }
  const endpoints=walks.map(row=>[byWard.get(planId(row[0],row[2])),byWard.get(planId(row[3],row[5]))])
  const ties=walks.map(()=>[new Map(),new Map()]),registered=[]
  for(const [i,links] of network.links.entries()){
    const w=wards[i]
    if(!links.length)continue
    const block=rooms?blockPlan(city,i,furnish(w,city,kit),half*2):undefined
    if(block)registered[i]={ward:i,w,sills:block.sills}
    for(const link of links){
      const k=link.walk
      if(k<0)continue
      const row=walks[k],mode=row[7]
      if(!modes.includes(String(mode)))continue
      const index=endpoints[k].indexOf(i)
      if(index<0){fail('wrong endpoint',k,i);continue}
      const [,,u,v]=w
      const expected=block?.sills.get(k)
      for(const side of mode===0?sides:[1]){
        const q=mouth(city,i,link,side),[x,z]=relative(w,q)
        const inset=[clamp(x,half-u,u-half),clamp(z,half-v,v-half)]
        const p=location(w,...inset)
        const error=Math.abs(dist(q,p)-half)
        if(!(error<tol))fail('ward depth',k,i,side,fmt([x,z,u,v,dist(q,p)]))
        const room=block?.area.room(inset)
        if(room<0)fail(mode===0?'road ward sill':'secondary ward sill',k,mode,i,side,fmt(inset))
        if(block&&side===1&&(!expected||expected.room!==room||
          Math.hypot(expected.point[0]-inset[0],expected.point[1]-inset[1])>eps))
          fail('routing mismatch',k,i,side)
        if(side===-1&&room>=0&&expected?.room>=0&&room!==expected.room)
          fail('separate banks',k,i,room,expected.room)
        if(mode===2&&block){
          // The waiting bar is on the level ward paving. Both rack pairs
          // have to be reachable without detouring through the rail bed.
          const other=mouth(city,link.to,link),to=wards[link.to]
          const forward=galleryPath(w,to,q,other,row[6],true)
          const reverse=galleryPath(to,w,other,q,row[6],true)
          for(const tip of [forward[0],reverse[2]]){
            const [l,r]=relative(w,tip),wait=[inset[0]+l-x,inset[1]+r-z]
            if(block.area.room(wait)!==room||!block.area.clear(inset,wait))
              fail('waiting room',k,i,fmt(inset),fmt(wait))
          }
        }
        totals.wardTies++
        ties[k][index].set(side,{q,p})
      }
    }
  }
  return {endpoints,ties,registered}
}

function motorSurvey(city,masks){
  const lines=drain(corridors(city,masks))
  const map=new Map()
  for(const {blocks} of lines)for(let i=1;i<blocks.length;i++){
    const a=blocks[i-1],b=blocks[i]
    map.set(pair(a.ward,b.ward),[a,b])
  }
  return map
}

// The public timetable follows a cubic between waypoints. Keep a swept
// 6.56 x 2.52 m van right through each abutment. A segment extends by the
// overhang at each end. The extra 60 mm covers the small tangent change.
const nose=Math.max(...spec.map(q=>q[0]))*.5+.06
const sidewall=Math.max(...spec.map(q=>q[1]))*.5+.06
function vehiclePaths(city,blocks,p,q){
  if(!blocks)return
  const [first,last]=blocks
  const local={blocks:[{...first,west:12.6},{...last,east:12.6}]}
  const run=Math.hypot(q[0]-p[0],q[2]-p[2]),u=(q[0]-p[0])/run,v=(q[2]-p[2])/run
  const lines=[]
  for(const reverse of [false,true]){
    const nodes=carriageway(city.wards,local,new Map(),reverse)
    const segments=[]
    for(let i=1;i<nodes.length;i++){
      const l=nodes[i-1],r=nodes[i]
      const d=(l.x-p[0])*u+(l.z-p[2])*v
      if(d< -11||d>run+11)continue
      const a=[l.x-nose*l.dx,l.y,l.z-nose*l.dz],b=[r.x+nose*r.dx,r.y,r.z+nose*r.dz]
      segments.push([a,b,[l.x,l.y,l.z]])
    }
    lines.push(segments)
  }
  return lines
}

function audit(file,city,theme){
  const totals={bridges:0,skew:0,protected:0,wardTies:0,checks:0,active:0,profiles:0,
    samples:0,triangles:0,proxyUnder:0,routed:0,railSeats:0}
  const counts=new Map(),ranges=new Map()
  const failures=[]
  function fail(kind,...args){
    const count=counts.get(kind)??0
    if(count<4)failures.push([kind,...args])
    counts.set(kind,count+1)
  }
  function measure(key,v,k,reverse=false){
    const previous=ranges.get(key)
    if(!previous||(reverse?previous[0]<v:previous[0]>v))ranges.set(key,[v,k])
  }
  const {walks,wards}=city
  const axes=new Float32Array(walks.length*4),masks=sills(city,axes)
  const network=interchanges(city)
  const {endpoints,ties,registered}=fixtures(city,network,theme,fail,totals)
  const cars=motorSurvey(city,masks)
  const mesh=stock(theme,fail,totals)
  const summary=new Map()
  function match(key,k,a,b){
    const d=dist(a,b)
    measure(key,d,k,true)
    if(!(d<tol))fail(key,k,d,fmt(a),fmt(b))
  }
  function geometry(k,mode,width,arm,long,first,second,p,q,paths,lanes){
    const label=[mode,width,arm?'arm':'span'].join('/')
    summary.set(label,(summary.get(label)??0)+1)
    const road=mode===0,paved=footway(mode,width)
    if(second)totals.skew++
    totals.bridges++
    for(const m of second?[first,second]:[first]){
      const det=m[0]*m[10]-m[2]*m[8]
      const cos=det/(Math.hypot(m[0],m[2])*Math.hypot(m[8],m[10]))
      if(!(cos>0&&Number.isFinite(m[9])))fail('reflected placement',k,label,det)
      measure('cos '+mode,cos,k)
    }
    const last=second??first
    match('pier fit',k,at(first,0,-50),p)
    match('pier fit',k,at(last,0,50),q)
    const run=Math.hypot(p[0]-q[0],p[2]-q[2])
    if(!(run>0))fail('zero span',k,label)
    if(lanes)for(const route of lanes)for(const [,,node] of route){
      const road=grade(first,second,width,node)
      // A middle-of-curve waypoint can still lie on the ward paving.
      const a=(node[0]-p[0])*first[2]-(node[2]-p[2])*first[0]
      const b=(node[0]-q[0])*last[2]-(node[2]-q[2])*last[0]
      const h=road??(a> -tol?p[1]:b<tol?q[1]:NaN)
      const error=Math.abs(h-node[1])
      measure('lane grade',error,k,true)
      if(!(error<.022))fail('vehicle step',k,fmt(node),h)
    }
    for(const [side,path] of paths){
      for(let i=2;i<path.length-(arm?0:1);i++){
        const a=path[i-1],b=path[i]
        for(const t of [.125,.25,.5,.75,.875]){
          const v=a.map((x,j)=>x+t*(b[j]-x))
          const d=grade(first,second,width,v)
          const gap=Math.abs(d-v[1])
          measure('walking grade '+mode,gap,k,true)
          if(!(gap<.05))fail('walking step',k,label,side,fmt(v),d)
        }
      }
    }
    for(const t of [-1,-.73,0,.73,1]){
      const x=width*t,z=-50*t
      match('gusset',k,at(first,x,z),at(last,x,z))
    }
    const joints=[]
    if(!arm)for(const sign of sides){
      const matrix=new Float32Array(16),m=sign>0?first:last
      seat(matrix,m,0,sign)
      for(const x of [-width,0,width])match('bearing',k,at(matrix,sign*x,0),at(m,x,-50*sign))
      joints.push(matrix)
    }
    for(const lod of details){
      const {panels,bearing}=mesh(width,mode,lod,!!second,arm,long)
      const walls=[]
      for(const {cut,walls:polys} of panels){
        const m=cut<0?last:first
        for(const poly of polys)walls.push(poly.map(([x,,z])=>at(m,x,z)))
      }
      if(paved&&lod)for(const m of joints)for(const s of sides){
        // Include the full transverse band of the actual bearing lamps.
        for(const [u,v] of [[bearing.near,width],[bearing.inner,bearing.outer]]){
          const a=s*u,b=s*v
          walls.push([at(m,a,-.131),at(m,a,.131),at(m,b,.131),at(m,b,-.131)])
        }
      }
      for(const [hand,path] of paths){
        let least=Infinity
        for(let i=1;i<path.length;i++)least=Math.min(least,sweep(path[i-1],path[i],walls))
        measure('walking '+mode,least*2,k)
        if(!(least>=half-eps))fail(paved?'pedestrian pinch':'other pinch',k,label,lod,hand,
          least*2,path.map(fmt))
        totals.checks++
      }
      if(paved){
        const routes=lanes??sides.map(s=>[[at(first,s*lane,-50),at(first,s*lane,-50*s*lane/width)],
          [at(last,s*lane,-50*s*lane/width),at(last,s*lane,50)]])
        for(const [dir,travel] of routes.entries()){
          let margin=Infinity
          if(!travel.length)fail('empty lane',k,dir)
          for(const [a,b] of travel){
            margin=Math.min(margin,sweep(a,b,walls)-sidewall)
            totals.samples++
          }
          measure(lanes?'used lane margin':'nominal lane margin',margin,k)
          if(margin<0)fail(lanes?'vehicle contact':'nominal contact',k,lod,dir,margin)
        }
      }
    }
  }

  for(const [k,row] of walks.entries()){
    const [x,y,z,u,v,h,width,mode]=row
    if(!modes.includes(String(mode)))continue
    const p=[x,y,z],q=[u,v,h],paved=footway(mode,width)
    const orientations=axes.subarray(k*4,k*4+4)
    const ids=endpoints[k]
    const paths=[]
    let lanes
    for(const j of [0,1]){
      if(ids[j]===undefined||!Math.hypot(orientations[j*2],orientations[j*2+1])){
        fail('unsurveyed end',k,j,mode,ids[j]);continue
      }
      const w=wards[ids[j]],a=j?q:p
      if(Math.abs(w[4]-a[1])>tol)fail('ward step',k,j,mode,w[4],a[1])
      const d=relative(w,a)
      const axis=Math.abs(d[0]/w[2])>.99?+(d[0]<0):2+ +(d[1]<0)
      const entry=(masks[ids[j]]>>(2*axis))&3
      if(entry!==(mode===0?2:1))fail('wrong guard opening',k,j,mode,entry)
    }
    if(mode===3||mode===4){
      const lift=mode===3?liftPlan(row,k,axes):undefined
      const cable=mode===4?line(row):undefined
      for(const j of [0,1]){
        const a=j?q:p
        let first,second,b
        if(lift){
          const upper=a[1]===lift.top,arm=upper?lift.upper:lift.lower
          const side=upper?1:-1
          first=arm.first;second=arm.second
          b=[lift.x+side*lift.s*halfDepth,a[1],lift.z+side*lift.c*halfDepth]
        }else{
          const s=j?-cable.s:cable.s,c=j?-cable.c:cable.c
          b=[a[0]+s*approach,a[1],a[2]+c*approach]
          first=new Float32Array(16)
          const entry=Float32Array.of(orientations[2*j],orientations[2*j+1],-s,-c)
          second=fitSpan([...a,...b,4.55,1],0,entry,first)
        }
        const start=ties[k][j].get(1)?.p??a
        geometry(k,mode,4.55,true,!!lift?.long,first,second,a,b,[[j,[start,a,b]]])
      }
      continue
    }
    const first=new Float32Array(16),second=fitSpan(row,0,orientations,first)
    if(paved){
      totals.protected++
      if(!ids.includes(undefined)){
        lanes=vehiclePaths(city,cars.get(pair(...ids)),p,q)
        if(lanes)totals.active++
      }
      for(const s of sides){
        const left=ties[k][0].get(s),right=ties[k][1].get(s)
        const a=left?.q??(wards[ids[0]]?abutment(wards[ids[0]],p,false,s):p)
        const b=right?.q??(wards[ids[1]]?abutment(wards[ids[1]],q,true,s):q)
        const mid=seam(p,q,a,b,s)
        const t=-50*s*bank/width
        match('abutment',k,a,at(first,s*bank,-50))
        match('abutment',k,b,at(second??first,s*bank,50))
        match('side splice',k,mid,at(first,s*bank,t))
        match('side splice',k,mid,at(second??first,s*bank,t))
        paths.push([s,[left?.p??a,a,mid,b,right?.p??b]])
      }
      if(rooms&&ids.every(i=>registered[i])){
        for(const j of [0,1]){
          const link=network.links[ids[j]].find(l=>l.walk===k)
          if(!link)continue
          const trip=crossLink(city,registered[ids[j]],registered[ids[1-j]],link)
          const leg=trip?.[0]
          if(!leg||leg.mode!=='bridge'||leg.path.length!==5){
            fail('missing routed crossing',k,j)
            continue
          }
          const error=Math.min(...paths.map(([,path])=>
            Math.max(...leg.path.map((p,i)=>dist(p,path[j?4-i:i])))))
          if(!(error<tol))fail('reversed crossing',k,j,error,leg.path.map(fmt))
          totals.routed++
        }
      }
    }else if(mode!==0&&ids.every(i=>wards[i])){
      const [a,b]=ids.map(i=>wards[i])
      const gallery=galleryPath(a,b,p,q,width)
      match('gallery splice',k,gallery[1],at(first,0,0))
      match('gallery splice',k,gallery[1],at(second??first,0,0))
      paths.push([1,[ties[k][0].get(1)?.p??p,...gallery,ties[k][1].get(1)?.p??q]])
      for(const j of [0,1]){
        const from=ids[j],to=ids[1-j]
        const link=network.links[from].find(l=>l.walk===k)
        if(!link||!rooms)continue
        const trip=crossLink(city,registered[from],registered[to],link)
        const ride=trip?.find(l=>l.mode===(mode===1?'bridge':'rack'))
        if(ride?.path.length!==5){fail('gallery route',k,j);continue}
        if(mode===1){
          match('gallery line',k,ride.path[2],gallery[1])
        }else{
          const side=j?1:-1,x=side*rackCentre(width)
          const z=-50*x/width,last=second??first
          match('boarding',k,ride.path[1],at(j?last:first,x,50*side,rackHead))
          match('rack splice',k,ride.path[2],at(first,x,z,rackHead))
          match('rack splice',k,ride.path[2],at(last,x,z,rackHead))
          match('alighting',k,ride.path[3],at(j?first:last,x,-50*side,rackHead))
          if(ride.wait!==18)fail('lost dwell',k,j)
          totals.railSeats+=2
        }
        totals.routed++
      }
    }
    geometry(k,mode,width,false,false,first,second,p,q,paths,lanes)
  }
  if(modes.includes('0')&&!(totals.protected&&totals.wardTies))fail('no protected crossings')
  const id=theme+'/'+file
  console.log(id,'counts',JSON.stringify(totals))
  console.log(id,'profiles',JSON.stringify(Object.fromEntries(summary)))
  console.log(id,'limits [value,walk]',JSON.stringify(Object.fromEntries(ranges)))
  console.log(id,'flags',JSON.stringify(Object.fromEntries(counts)))
  for(const entry of failures)console.log(id,...entry)
  return counts.size
}

let plans=0,failures=0
for(const path of process.argv.slice(2).filter(s=>s.endsWith('.json'))){
  const data=JSON.parse(readFileSync(path,'utf8'))
  const city=streetPlan(data.capital??data)
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  if(audit(path,city,theme))failures++
  plans++
}
console.log({plans,failures})
if(!plans||failures&&process.env.STRICT!=='0')process.exitCode=1
