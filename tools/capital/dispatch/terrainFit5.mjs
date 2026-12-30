// Hosted D7 production draw. The three detail levels share the same
// road-light centres, door jambs, tyre sweep and roof carrier shoes.
import {Works,library} from '../terrace/load.mjs'
const {fleet,lamps,axles,spec,rolling}=await library('../urban/fleet.ts')
const {vehicle,sides}=await library('../urban/fleet/schedule.ts')
const {rib,monocoque}=await library('mobility/motor/monocoque.ts')
const {d7Doors}=await library('mobility/workshop/d7Doors.ts')
const {d7}=await library('mobility/workshop/marqueD7.ts')
const {canopy}=await library('mobility/workshop/marqueCab.ts')
const {shield,rescueKit}=await library('mobility/workshop/marqueTrail.ts')
const flags=new Set()
function check(ok,...msg){if(!ok&&flags.size<100)flags.add(msg.join(' '))}
const {abs,min,max,sin,cos,PI}=Math
const [x,h,front,back]=lamps[4]
const mm=x=>+(x*1000).toFixed(3)
const point=(p,i)=>p.slice(3*i,3*i+3)
const dot=(p,n)=>p[0]*n[0]+p[1]*n[1]+p[2]*n[2]
const yp=[0,1,0],zp=[0,0,1],xp=[1,0,0]

// All intersections of u,v on the indexed draw, retaining the active
// lens chart and physical finish. Signed depth orders oblique views.
function section(g,U,V,D,keep=()=>true){
  const {pos,idx,norm,uv,finish}=g,grid=new Map()
  for(let j=0;j<idx.length;j+=3){
    const ids=idx.slice(j,j+3),a=ids[0]
    const p=ids.map(i=>point(pos,i))
    if(!p.some(keep))continue
    const [l,r,t]=p.map(q=>[dot(q,U),dot(q,V),dot(q,D)])
    const b=r.map((x,i)=>x-l[i]),c=t.map((x,i)=>x-l[i]),det=b[0]*c[1]-c[0]*b[1]
    if(abs(det)<1e-11)continue
    const rec={l,b,c,det,minU:min(l[0],r[0],t[0]),maxU:max(l[0],r[0],t[0]),
      band:Math.floor((-4-uv[2*a+1])*.5),focus:ids.every(i=>uv[2*i]<0),
      stock:finish[2*a+1],n:dot(point(norm,a),D)}
    for(let v=Math.floor(min(l[1],r[1],t[1])*60);v<=Math.floor(max(l[1],r[1],t[1])*60);v++){
      if(!grid.has(v))grid.set(v,[])
      grid.get(v).push(rec)
    }
  }
  return (u,v,low=false)=>{
    let first={d:low?Infinity:-Infinity}
    for(const a of grid.get(Math.floor(v*60))??[]){
      if(u<a.minU-1e-8||u>a.maxU+1e-8)continue
      const {l,b,c,det}=a
      const i=((u-l[0])*c[1]-(v-l[1])*c[0])/det,k=((v-l[1])*b[0]-(u-l[0])*b[1])/det
      if(min(i,k,1-i-k)<-1e-7)continue
      const d=l[2]+b[2]*i+c[2]*k
      if(low?d<first.d:d>first.d)first={d,band:a.band,n:a.n,focus:a.focus,stock:a.stock}
    }
    return first
  }
}

function optical(g,key){
  let rays=0,masks=0
  for(const s of sides)for(const [tilt,grade] of [[0,0],[39,.23],[-39,.23],[56,.395],[-56,-.12]]){
    const a=tilt*PI/180,S=sin(a),C=cos(a),z=s>0?front:back
    const U=[C,0,-S*s],D=[S,0,C*s],V=[-S*grade,1,-C*s*grade]
    const ray=section(g,U,V,D,p=>s*p[2]>1.98&&p[1]<1.35)
    for(const q of sides){
      const at=(u,y,band,tag,focus=false)=>{
        const t=[q*u,y,z],hit=ray(dot(t,U),dot(t,V))
        const delta=hit.d-dot(t,D)
        if(!band){
          check(Number.isFinite(hit.d)&&![5,6,9].includes(hit.band),key,'light leak',q,s,tag,mm(u),mm(y),hit.band)
          masks++
          return
        }
        check(hit.band===band&&hit.n>.51&&abs(delta)<1e-6&&(!focus||hit.focus),
          key,'lamp',tag,q,s,tilt,mm(u),mm(y),hit.band,hit.focus,mm(delta))
        rays++
      }
      const circle=(y,r,band,tag)=>{
        at(x,y,band,tag,s>0)
        for(let j=0;j<32;j++){
          const a=j*PI/16
          for(const f of [.47,.894])at(x+r*f*cos(a),y+r*f*sin(a),band,tag,s>0)
          if(!tilt)at(x+(r+.003)*cos(a),y+(r+.003)*sin(a),0,tag)
        }
      }
      const rect=(l,r,y,t,band,tag)=>{
        for(let i=0;i<11;i++)for(const k of [.049,.32,.5,.74,.951]){
          const u=l+(r-l)*(i+.5)/11
          at(u,y+(t-y)*k,band,tag)
          if(!tilt&&k===.5)for(const b of [y-.002,t+.002])at(u,b,0,tag)
        }
      }
      if(s>0){
        circle(h,.038,5,'projector')
        for(let j=0;j<77;j++){
          const a=-1.098+(PI+2.196)*(j+.5)/77
          for(const r of [.096,.099,.101])at(x+r*cos(a),h+r*sin(a),5,'running guide')
          if(!tilt)for(const r of [.088,.109])at(x+r*cos(a),h+r*sin(a),0,'light trap')
        }
        if(!tilt)for(let i=-3;i<=3;i++)at(x+.01*i,h-.097,0,'drain')
        rect(.718,.762,h-.056,h+.056,9,'direction')
        rect(.718,.762,h+.078,h+.094,5,'pilot')
      }else{
        circle(h,.053,6,'brake')
        circle(h+.175,.043,6,'upper brake')
        rect(.706,.762,h-.056,h+.056,9,'direction')
      }
    }
  }
  return {rays,masks}
}

function catches(g,d,key){
  if(!d)return {}
  const nose=section(g,xp,yp,zp,p=>p[2]>2.26&&p[1]>.675)
  let support=0,depth=Infinity,heads=0
  for(const s of sides){
    // No line of sight through the upper lamp mounting face, even
    // where the bonnet turns inboard above the direction light.
    for(let j=0;j<=64;j++)for(let k=0;k<=13;k++){
      const x=s*(.405+.391*j/64),y=.754+.08*k/13,hit=nose(x,y)
      check(hit.d>=2.349&&hit.d<=2.4261,key,'upper lamp support',s,j,k,mm(hit.d))
      depth=min(depth,hit.d)
      support++
    }
    for(const q of sides){
      const lever=nose(s*(.768+q*.004),.85)
      const pin=nose(s*(.768+q*.022),.875)
      check(lever.stock===69&&lever.d>2.391&&lever.d<2.409,key,'catch',s,q,lever.stock,mm(lever.d))
      check(pin.stock===65&&pin.d>2.389&&pin.d<2.394,key,'catch pin',s,q,pin.stock,mm(pin.d))
      if(d===2)for(let j=0;j<12;j++){
        const a=j*PI/6
        const screw=nose(s*(.768+q*.032+.0033*cos(a)),.857+.0033*sin(a))
        check(abs(screw.d-2.37642)<1e-6,key,'latch screw',s,q,j,mm(screw.d))
        heads++
      }
    }
  }
  return {support,depth:mm(depth),heads}
}

function flares(g,theme,d,key){
  const [r]=rolling[4]
  let count=0,lip=1,edge=0,hardware=0
  for(const q of sides){
    const side=section(g,zp,yp,[q,0,0],p=>q*p[0]>.786)
    for(const axle of axles[4]){
      const own=new Works()
      shield(vehicle(own,theme,4,d),q,axle)
      const cut=section(own.g,zp,yp,[q,0,0])
      for(let j=0;j<=72;j++){
        const a=PI*(j+.28)/72.56,at=(f,k)=>f(axle+k*cos(a),r+k*sin(a)).d
        const outer=at(side,.439),guard=at(cut,.439)
        check(outer>=.945&&outer<=.970001&&guard>=.945&&guard<=outer+1e-6,
          key,'flare cover',q,axle,j,mm(guard),mm(outer))
        check(at(side,.386)<.89&&at(cut,.389)===-Infinity,key,'stone guard opening',q,axle,j)
        lip=min(lip,guard);edge=max(edge,outer);count++
      }
      if(d===2)for(const k of [-1,1])for(const [dx,y] of [[.315,.654],[.102,.811]]){
        const out=side(axle+dx*k,y)
        check(out.d>=.959&&out.d<=.970001,key,'guard fastener',q,axle,k,y,mm(out.d))
        hardware++
      }
    }
  }
  return {count,lip:mm(lip),edge:mm(edge),hardware}
}

function closures(g,theme,d,key){
  if(!d)return {}
  const shell=new Works(),cab=new Works()
  const car=o=>({...vehicle(o,theme,4,d),sill:.261,ink:d7.ink,accent:d7.accent})
  const blank=car(shell)
  monocoque(blank,d7.frame)
  for(const q of sides)d7Doors(blank,d7.frame,q)
  canopy(car(cab),12,d7)
  let probes=0,grip=1,overhang=0,run=0
  for(const q of sides){
    const side=section(g,zp,yp,[q,0,0],p=>q*p[0]>.786&&abs(p[2])<1.6)
    const slope=section(g,zp,[-q,1,0],[q,1,0],p=>q*p[0]>.786&&abs(p[2])<1.6)
    const skin=section(shell.g,zp,yp,[q,0,0])
    const ledge=section(shell.g,zp,[-q,1,0],[q,1,0])
    const pillar=section(cab.g,zp,[-q,1,0],[q,1,0])
    for(const [z,post] of [[-.906,-1.277],[-.111,-.111],[.907,.998]]){
      const [,,,w,h,rail,sill]=rib(d7.frame,post)
      // Walk the complete visible cut, below each pin and through both
      // shoulders. A few pass points missed a discontinuity behind the
      // handle on a previous production draw. Spacing stays below 2 mm.
      const follow=points=>{
        for(let i=1;i<points.length;i++){
          const [a,l]=points[i-1],[c,r]=points[i],n=Math.ceil(Math.hypot(c-a,r-l)*500)
          for(let j=0;j<n;j++){
            const t=(j+.5)/n,u=a+(c-a)*t,v=l+(r-l)*t
            const seam=side(u,v),bare=skin(u,v)
            check(seam.stock===67&&bare.stock===67&&abs(seam.d-bare.d)<1e-6,
              key,'door sweep',q,z,mm(u),mm(v),seam.stock,mm(seam.d),bare.stock,mm(bare.d))
            run++
          }
        }
      }
      const arc=post===-1.277?[[-.917,.719],[-.95,.736],[-1.02,.751],[-1.131,.773],
        [-1.206,.802],[-1.248,.83],[-1.27,.858],[-1.277,.889]]:
        post===.998?[[.916,.728],[.952,.763],[.985,.787],[.998,.819]]:[]
      if(z!==post)follow([[z,.504],[z,.606]])
      follow([[z,z===post?.439:.695],...arc,[post,h],[post,h+.023],[post,sill-.019]])
      // Sample the vertical part and the sloping belt in two distinct
      // projections, so a broken join cannot hide behind a folded edge.
      for(const y of [.541,.563,.6]){
        const cut=side(z,y)
        check(cut.stock===67,key,'lower shut',q,z,y,cut.stock,mm(cut.d))
        probes++
      }
      for(const f of [.24,.51,.73]){
        const u=(w-.021)*(1-f)+(rail+.006)*f,v=(h+.021)*(1-f)+(sill-.005)*f
        // The rear pillar's bright foot overhangs the top of the seam
        // when viewed from above. Compare the assembled car to the
        // independently drawn components, then see beneath the foot.
        const bare=ledge(post,v-u),trim=pillar(post,v-u),cut=slope(post,v-u)
        const base=skin(post,v),shut=side(post,v)
        check(bare.stock===67&&base.stock===67,key,'pressed shut',q,post,f,bare.stock,base.stock)
        check(shut.stock===67&&abs(base.d-shut.d)<1e-6,key,'side shut',q,post,f,shut.stock,mm(shut.d))
        if(trim.d>bare.d){
          check(d===2&&post===-1.277&&f===.73&&trim.stock===65&&cut.stock===trim.stock&&
            abs(cut.d-trim.d)<1e-6,key,'post foot',q,post,f,trim.stock,mm(trim.d),cut.stock,mm(cut.d))
          overhang++
        }else check(cut.stock===67&&abs(cut.d-bare.d)<1e-6,key,'shoulder shut',q,post,f,cut.stock,mm(cut.d))
        probes+=3
      }
    }
    for(const z of [-.291,.069])for(let j=-6;j<=6;j++){
      const u=z+.009*j,hi=side(u,.784),lo=side(u,.742),depth=hi.d-lo.d
      check(hi.d>.95&&hi.d<.970001&&depth>.022&&depth<.057,key,'grip',q,z,j,mm(hi.d),mm(lo.d))
      grip=min(grip,depth);probes++
    }
    for(const z of [-.906,.907])for(const h of [.457,.65])for(const y of [-.027,0,.027]){
      const joint=side(z,h+y)
      check(joint.d>.955&&joint.d<.97,key,'hinge',q,z,h,y,mm(joint.d));probes++
    }
  }
  check(overhang===(d===2?2:0),key,'bright feet',overhang)
  return {probes,grip:mm(grip),overhang,run}
}

function overhead(g,theme,d,key){
  const roof=new Works(),press=new Works(),kit=new Works()
  const car=o=>({...vehicle(o,theme,4,d),sill:.261,ink:d7.ink,accent:d7.accent})
  canopy(car(roof),12,d7)
  d7.paintwork(car(press))
  rescueKit(car(kit))
  const base=section(roof.g,xp,zp,yp,p=>p[1]>1.53)
  const deck=section(press.g,xp,zp,yp,p=>p[1]>1.64)
  const cargo=section(kit.g,xp,zp,yp)
  const top=section(g,xp,zp,yp,p=>p[1]>1.68)
  let feet=0,run=0,depth=1,headroom=1
  for(const q of sides){
    const rail=section(press.g,zp,yp,[q,0,0],p=>p[1]>1.71&&q*p[0]>.504)
    for(const z of [-1.534,.452])for(const dx of [-.023,0,.023])for(const dz of [-.055,0,.055]){
      const x=q*(.643+dx),a=base(x,z+dz).d,c=deck(x,z+dz,true).d
      const bite=a-c
      check(bite>.001&&bite<.044,key,'rack shoe',q,z,dx,dz,mm(a),mm(c))
      depth=min(depth,bite)
      feet++
    }
    for(let j=0;j<71;j++)for(const y of [1.768,1.787,1.806]){
      const z=-1.487+j*1.862/70,hit=rail(z,y)
      check(hit.d>.64&&hit.d<.727,key,'rail gap',q,z,y,hit.d)
      run++
    }
    for(const z of [-1.345,.265])for(const dx of [.067,.074,.082]){
      const x=q*.263+dx,cap=top(x,z).d,strap=cargo(x,z).d
      check(abs(strap-cap)<1e-6&&cap>1.868&&cap<1.89,key,'buckle',q,z,dx,mm(cap),mm(strap))
      headroom=min(headroom,spec[4][2]-cap)
    }
    for(const z of [-1.36,-.472,.281])for(const dx of [-.082,0,.082]){
      const x=q*.263+dx
      const start=cargo(x,z,true).d,cross=deck(x,z,true).d
      check(cross<start&&start<1.8115&&cross>1.767,key,'carrier and bed',q,z,dx,mm(cross),mm(start))
    }
  }
  return {feet,run,depth:mm(depth),headroom:mm(headroom)}
}

for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(','))for(const d of [0,1,2]){
  const model=new Works(),key=theme+'/'+d
  fleet(model,theme,12,d)
  const {g}=model
  let minZ=Infinity,maxZ=-Infinity,high=0
  for(let j=0;j<g.pos.length;j+=3){minZ=min(minZ,g.pos[j+2]);maxZ=max(maxZ,g.pos[j+2]);high=max(high,g.pos[j+1])}
  check(abs(minZ-back)<1e-6&&abs(maxZ-front)<1e-6,key,'lamp extremities',minZ,maxZ)
  check(high<=1.89,key,'height',high)
  console.log(key,JSON.stringify({tri:g.idx.length/3,high:mm(high),minZ,maxZ,
    lamp:optical(g,key),latch:catches(g,d,key),rack:overhead(g,theme,d,key),flare:flares(g,theme,d,key),door:closures(g,theme,d,key)}))
}
console.log([...flags],{flags:flags.size})
if(flags.size)process.exitCode=1
