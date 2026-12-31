import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Capital } from '../../urban/chart'
import type { Prototype, Streets } from '../../urban/batches'
import type { Eye } from '../../metropolis/intercity'
import { grain } from '../../view/detail'
import { distantDecks } from '../../urban/motorways/section'
import { eccentricity, orbits } from './survey'
import { bearing, crank, shoe, shoulder, upright } from './steel'
import { railBatch } from './railbatch'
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
  const floor=chunks.map((batch,i)=>railBatch(streets,theme,batch,i,horizon))
  const stem=stock('orbital pier',upright)
  const column=stem(Infinity)
  let waiting=true
  const cap=stock('orbital saddle',bearing)
  const outline=loops.length?streets.part('Expressway distant orbital saddle',g=>bearing(g,theme,'outline')):undefined
  const distant=distantDecks(1050+224)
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
  // Reject distant runs before testing individual masts. Each run has
  // its own surveyed envelope, including long stretches over junctions.
  const rows=loops.flatMap(({lamps})=>{
    const groups=[]
    for(let i=0;i<lamps.length;i+=16){
      const run=lamps.slice(i,i+16)
      const {x,y,z}=run[run.length>>1]
      const radius=2520+Math.max(...run.map(p=>Math.hypot(p.x-x,p.y-y,p.z-z)))
      groups.push({x,y:y+6,z,run,radius})
    }
    return groups
  })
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
      floor[i](eye,d)
    }
    const pixel=grain()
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
      // Allow for the offset shoe and the full saddle below the deck.
      const saddle=outline&&distant(post,d-Math.abs(hand)*eccentricity-20,pixel)?outline:cap(d)
      streets.stand(saddle,a,y,b,dx,-dz)
      if(post.web)streets.stand(cross(d),a,y,b,dx,-dz)
      if(hand)streets.stand(tall?knee(d):seat(d),a,y,b,Math.sign(hand)*dx,-Math.sign(hand)*dz)
    }
    for(const {notice:{x,y,z,dx,dz,text},model} of boards){
      const sq=(eye.x-x)**2+(eye.y-y-5)**2+(eye.z-z)**2
      if(sq>(text==='marker'?1150:2850)**2||!streets.visible(x,y+5,z,9))continue
      streets.stand(model(Math.sqrt(sq)),x,y,z,dx,-dz)
    }
    for(const row of rows){
      if((eye.x-row.x)**2+(eye.y-row.y)**2+(eye.z-row.z)**2>row.radius**2)continue
      for(const {x,y,z,dx,dz} of row.run){
        const sq=(eye.x-x)**2+(eye.y-y-6)**2+(eye.z-z)**2
        if(sq>2520**2||(sq>454**2&&!streets.visible(x,y+6,z,10)))continue
        // Fittings behind the driver can illuminate the visible road.
        const r=Math.sqrt(sq)
        streets.stand(mast(r),x,y,z,-dx,dz)
        streets.stand(light(r),x,y,z,-dx,dz)
      }
    }
  }
  return {chunks,joins,draw,hosts:sight.hosts,openings:sight.openings}
}
