import { altered, incident, reach as wearRange, routeKey } from './abrasion/places'
import { grain } from '../../view/detail'
import { distantDecks } from '../../urban/motorways/section'
import type { Eye } from '../../metropolis/intercity'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Capital } from '../../urban/chart'
import { place, type Prototype, type Streets } from '../../urban/batches'
import { localArms } from '../roadlights/regional'
import { maintenance } from '../interline/maintenance'
import { interline } from '../interline'
import { bay } from '../interline/bay'
import { interlinePier } from '../interline/piers'
import { forecourt } from '../transfers/forecourt'
import { approach } from '../transfers/approach'
import { transfer } from '../transfers'
import { lines, localPoint, pointOn } from './lines'
import { airport } from './arterial'
import { junctions } from './highway'
import { galleryCentre, r2Platform } from './r2Art'
import { approachPlan } from './approach'
import { gateCut } from '../garages/portPlan'

export type Stock=(distance:number)=>Prototype
type Draw=(g:Works,detail:number)=>void
export function supplies(streets:Streets) {
  const inventory=new Map<string,Stock>()
  return (name:string,draw:Draw,transient=false):Stock=>{
    let stock=inventory.get(name)
    if(stock)return stock
    const get=(level:number)=>streets.part('Interurban '+name+'/'+level,g=>draw(g,level),transient||level>0)
    const base=transient?undefined:get(0)
    // The street pool disposes unused transient meshes. Resolve by key
    // on a return visit, including the most detailed bridge subassemblies.
    stock=(distance:number)=>{
      if(distance<286){
        const near=get(2)
        if(streets.request(near,distance+20))return near
      }
      if(distance<1830){
        const medium=get(1)
        if(streets.request(medium,distance))return medium
      }
      return base??get(0)
    }
    inventory.set(name,stock)
    return stock
  }
}

export function regionals(city:Capital,theme:PortTheme,streets:Streets) {
  const stock=supplies(streets)
  const distant=distantDecks(1830+224)
  const matrix=new Float32Array(16)
  const shoulder=stock('shoulder closure',(g,l)=>maintenance(g,theme,l))
  const motorway=airport(city)
  const install=junctions(motorway,theme,streets,stock)
  const services=[...lines(city),...motorway.roads].map(line=>{
    const {dx,dz,length,mode,profile,level}=line
    const key=routeKey(line.x,line.z)
    const outline=mode===4?undefined:stock('distant chord '+mode,g=>interline(g,theme,'outline',mode))(Infinity)
    const path=approachPlan(line).course.map(p=>{
      // Dedicated reader plates, tolls, speed bars and work zones remain
      // on their surveyed seats. Retire the old four repeating skid cuts.
      const gap=gateCut(line,p.at,p.length)
      const available=!gap&&!p.works&&!p.control&&p.wearing<5
      const worn=available?incident(theme,key,p.at,p.length,line.purpose,mode):undefined
      const wear=mode===3||available?0:p.wearing
      const part=gap?' entry '+p.index:''
      const deck=stock('chord '+mode+'/'+wear+part,(g,l)=>interline(g,theme,l,mode,wear,undefined,gap))
      // Include the grade in the span length and both decks in its depth.
      return {...p,deck,worn,outline:available?outline:undefined,radius:.5*Math.hypot(p.length,p.rise)+25}
    })
    const terminals=line.from<0?[]:[0,1].map(end=>{
      const [x,y,z]=pointOn(line,end*length)
      const w=city.wards[end?line.to:line.from]
      const [hx,hz]=localPoint(w,-59,-40)
      const height=y-level[end],sign=end?-1:1
      const purpose=end?4:line.purpose
      const hall=stock('ticket office '+[line.purpose,mode,end],(g,l)=>{
        transfer(g,theme,l,purpose)
        approach(g,theme,l,line.purpose,mode,end)
        forecourt(g,theme,l,line.purpose,mode,end)
      })
      const shaft=stock('exchange '+mode+'/'+height,(g,l)=>bay(g,theme,l,mode,height))
      const apron=mode===2?stock('regional platforms', (g,l)=>r2Platform(g,theme,l)):undefined
      return {x,y,z,hx,hz,w,hall,shaft,height,sign,apron}
    })
    const supports=line.feet.map(([i,seat])=>{
      const [x,y,z]=pointOn(line,length*i/(profile.length-1))
      const height=y-seat
      const bent=stock('bearing '+mode+'/'+height,(g,l)=>interlinePier(g,theme,l,mode,height))
      return {x,y,z,bent,height}
    })
    const lights=line.from<0?undefined:localArms(line,theme,streets,stock)
    return {line,dx,dz,path,terminals,supports,lights}
  })
  return (eye:Eye)=>{
    install(eye)
    const pixel=grain()
    for(const {line,dx,dz,path,terminals,supports,lights} of services){
      const {x,z,length}=line
      const relative=(eye.x-x)*dx+(eye.z-z)*dz
      const nearest=Math.max(0,Math.min(length,relative))
      if((x+nearest*dx-eye.x)**2+(z+nearest*dz-eye.z)**2>28500**2)continue
      lights?.(eye,relative)
      for(const t of terminals){
        const {x,y,z,hx,hz,w,shaft,hall,height,sign}=t
        if(t.apron){
          const a=x+dx*sign*galleryCentre,b=z+dz*sign*galleryCentre
          if(streets.visible(a,y-11,b,36))
            streets.stand(t.apron(Math.hypot(a-eye.x,y-11-eye.y,b-eye.z)),a,y,b,sign*dx,-sign*dz)
        }
        if(streets.visible(x,y-height*.5,z,height*.5+50)){
          const distance=Math.hypot(x-eye.x,z-eye.z,Math.max(0,eye.y-y,w[4]-eye.y))
          streets.stand(shaft(distance),x,y,z,sign*dx,-sign*dz)
        }
        if(streets.visible(hx,w[4]+21,hz,70))
          streets.stand(hall(Math.hypot(hx-eye.x,hz-eye.z,w[4]-eye.y)),hx,w[4],hz,w[6],w[7])
      }
      for(const p of supports){
        if(!streets.visible(p.x,p.y-p.height*.5,p.z,p.height*.5+23))continue
        const d=Math.hypot(p.x-eye.x,p.z-eye.z,Math.max(0,eye.y-p.y,p.y-p.height-eye.y))
        streets.stand(p.bent(d),p.x,p.y,p.z,dx,-dz)
      }
      for(const p of path){
        if(!streets.visible(p.x,p.y-8,p.z,p.length*.5+25))continue
        const d=Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)
        place(matrix,0,p.x,p.y,p.z,dx,-dz,p.length/64)
        // Only the longitudinal basis inclines. Vertical cuts keep both
        // rail heads, the box girder and the road sealed at grade changes.
        matrix[1]=p.rise/64
        const event=p.worn
        const model=event&&d<wearRange?altered(streets,'Interurban steel '+line.mode+'/'+event.seed,d,286,
          (g,lod)=>interline(g,theme,lod,line.mode,0,event)):undefined
        const far=p.outline&&distant(p,d-p.radius,pixel)?p.outline:undefined
        streets.add(model??far??p.deck(d),matrix)
        if(p.works){
          // The work truck and barriers are not stretched to fit a span.
          place(matrix,0,p.x,p.y,p.z,dx*p.works,-dz*p.works)
          matrix[1]=p.rise/p.length*p.works
          streets.add(shoulder(d),matrix)
        }
      }
    }
  }
}
