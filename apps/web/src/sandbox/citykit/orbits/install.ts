import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Capital } from '../../urban/chart'
import type { Prototype, Streets } from '../../urban/batches'
import type { Eye } from '../../metropolis/intercity'
import type { V } from '../../vessel/geometry'
import { eccentricity, orbits } from './survey'
import { bearing, crank, shoe, shoulder, upright, wearing } from './steel'
import { stemAxes } from './seats'
import { diaphragm } from './warren'
import { sections } from './traffic'
import { visibility } from './visibility'
import { radialGates } from '../mobility/interlock'
import { deflections, notices } from './advance'
import { braking } from './surfacing'
import { turnSign } from './turnSigns'

type Model=(g:Works,t:PortTheme,lod:number)=>void
type Stock=(key:string,make:Model)=>(distance:number)=>Prototype

export function expressLoops(city:Capital,theme:PortTheme,streets:Streets,stock:Stock,light:(d:number)=>Prototype) {
  const {loops,joins}=orbits(city)
  for(const loop of loops)braking(loop.marks,loop.length,deflections(loop).map(r=>r.start))
  const chunks=sections(loops)
  const sight=visibility(city,loops,chunks)
  const horizon:Prototype[]=[]
  const floor=chunks.map((batch,i)=>{
    const datum:V=[batch.x,batch.y,batch.z]
    const model=(level:number)=>streets.part('Orbital '+i+'/'+level,
      g=>wearing(g,theme,batch.spans,datum,level),level!==0)
    const distant=model(0)
    horizon.push(distant)
    return (eye:Eye,d:number)=>{
      if(d>=1180)return distant
      // A flight along a batch's side can be over a kilometre from
      // the nearest lane even when inside its visibility sphere.
      let nearest=Infinity
      for(const {a,b} of batch.spans){
        const x=eye.x-a.x,z=eye.z-a.z
        const u=Math.min(a.length,Math.max(0,x*a.dx+z*a.dz))
        const h=eye.y-a.y-(b.y-a.y)*u/a.length
        nearest=Math.min(nearest,(x-u*a.dx)**2+(z-u*a.dz)**2+h*h)
      }
      d=Math.sqrt(nearest)
      // Reacquire transient models by key on every visit. Streets evicts
      // these after a few seconds and invalidates the old GPU handles.
      if(d<186) {
        const near=model(2)
        if(streets.request(near,d+17))return near
      }
      if(d>=1180)return distant
      const medium=model(1)
      return streets.request(medium,d)?medium:distant
    }
  })
  const stem=stock('orbital pier',upright)
  const column=stem(Infinity)
  let waiting=true
  const cap=stock('orbital saddle',bearing)
  const knee=stock('orbital offset',crank)
  const seat=stock('orbital transfer shoe',shoe)
  const cross=stock('orbital diaphragm',diaphragm)
  const mast=stock('orbital shoulder',shoulder)
  const gates=radialGates(city,loops)
  const warnings=new Map<string,ReturnType<Stock>>()
  const boards=loops.flatMap((route,i)=>notices(route,gates,i).map(n=>{
    const {text,arrow,reverse}=n,key='approach '+text+' '+arrow+(reverse?' reverse':'')
    let model=warnings.get(key)
    if(!model){
      model=stock(key,(g,t,l)=>turnSign(g,t,l,{text,arrow,reverse}))
      warnings.set(key,model)
    }
    return {notice:n,model}
  }))
  function draw(eye:Eye) {
    // Streets has finished installing the permanent drawings by the
    // first survey. Keep the optical pass out of the chart/worker path.
    // The original stock material remains usable while it loads.
    if(waiting&&column.mesh){
      waiting=false
      void import('./optics').then(({horizonSteel})=>horizonSteel(horizon,column))
    }
    sight.begin()
    for(let i=0;i<chunks.length;i++){
      const {x,y,z,radius}=chunks[i]
      const d=Math.hypot(x-eye.x,y-eye.y,z-eye.z)-radius
      if(!sight.within(i,d)||!streets.visible(x,y,z,radius))continue
      sight.show(i)
      streets.stand(floor[i](eye,d),x,y,z,1,0)
    }
    for(const post of sight.posts){
      const {x,y,z,dx,dz,level,hand}=post
      const h=y-level
      const d=Math.hypot(x-eye.x,z-eye.z,Math.max(level-eye.y,eye.y-y,0))
      if(!streets.visible(x,level+h*.5,z,h*.5+11))continue
      const {c,s}=stemAxes(post),tall=Math.abs(hand)===1
      const rise=h-(tall?16.242:12.463)
      const n=d>1050?1:Math.max(1,Math.round(rise/100))
      // Keep expansion bands at a physical pitch even where the
      // retained levels differ by several hundred metres.
      for(let i=0;i<n;i++){
        const base=level+i*rise/n
        if(n>1&&!streets.visible(x,base+rise/(2*n),z,rise/(2*n)+8))continue
        streets.stand(stem(d),x,base,z,c,s,1,rise/(100*n),1)
      }
      const a=x+hand*dz*eccentricity,b=z-hand*dx*eccentricity
      streets.stand(cap(d),a,y,b,dx,-dz)
      if(post.web)streets.stand(cross(d),a,y,b,dx,-dz)
      if(hand)streets.stand(tall?knee(d):seat(d),a,y,b,Math.sign(hand)*dx,-Math.sign(hand)*dz)
    }
    for(const {notice:{x,y,z,dx,dz,text},model} of boards){
      const sq=(eye.x-x)**2+(eye.y-y-5)**2+(eye.z-z)**2
      if(sq>(text==='marker'?1150:2850)**2||!streets.visible(x,y+5,z,9))continue
      streets.stand(model(Math.sqrt(sq)),x,y,z,dx,-dz)
    }
    for(const {lamps} of loops)for(const {x,y,z,dx,dz} of lamps){
      const range=Math.hypot(eye.x-x,eye.y-y-6,eye.z-z)
      if(range>3890||(range>454&&!streets.visible(x,y+6,z,10)))continue
      // The same daylight switch and cartridge as the trunk motorway.
      streets.stand(mast(range),x,y,z,-dx,dz)
      streets.stand(light(range),x,y,z,-dx,dz)
    }
  }
  return {chunks,joins,draw,hosts:sight.hosts,openings:sight.openings}
}
