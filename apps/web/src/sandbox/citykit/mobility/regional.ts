import type { Eye } from '../../metropolis/intercity'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Capital } from '../../urban/chart'
import { place, type Prototype, type Streets } from '../../urban/batches'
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
import { sections } from './survey'

export type Stock=(distance:number)=>Prototype
type Draw=(g:Works,detail:number)=>void
export function supplies(streets:Streets) {
  const inventory=new Map<string,Stock>()
  return (name:string,draw:Draw,transient=false):Stock=>{
    let stock=inventory.get(name)
    if(stock)return stock
    const get=(level:number)=>streets.part('Interurban '+name+'/'+level,g=>draw(g,level),transient||level>0)
    const base=get(0)
    let detail:Prototype|undefined,middle:Prototype|undefined
    stock=(d:number)=>{
      if(d<228&&streets.request(detail??=get(2),d+20))return detail
      if(d<1510&&streets.request(middle??=get(1),d))return middle
      return base
    }
    inventory.set(name,stock)
    return stock
  }
}

export function regionals(city:Capital,theme:PortTheme,streets:Streets) {
  const stock=supplies(streets)
  const matrix=new Float32Array(16)
  const motorway=airport(city)
  const install=junctions(motorway,theme,streets,stock)
  const services=[...lines(city),...motorway.roads].map(line=>{
    const {dx,dz,length,mode,profile,level}=line
    const deck=stock('chord '+mode,(g,l)=>interline(g,theme,l,mode))
    const path=sections(line)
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
    return {line,dx,dz,deck,path,terminals,supports}
  })
  return (eye:Eye)=>{
    install(eye)
    for(const {line,dx,dz,deck,path,terminals,supports} of services){
      const {x,z,length}=line
      const relative=(eye.x-x)*dx+(eye.z-z)*dz
      const nearest=Math.max(0,Math.min(length,relative))
      if((x+nearest*dx-eye.x)**2+(z+nearest*dz-eye.z)**2>28500**2)continue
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
        streets.add(deck(d),matrix)
      }
    }
  }
}
