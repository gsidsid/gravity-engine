import type { Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Mark } from './alignment'
import { radialCut } from '../mobility/interlock.ts'

const salt=metal.stripe(0xd8d4c8),ochre=metal.stripe(0xbf9849)
const shadow=metal.wheelpath(0x24272a),feather=metal.wheelpath(0x303335)
const pitch=metal.asphalt(0x242729),resin=metal.asphalt(0x464846)
const joint=metal.grate(0x434747),steel=metal.satin(0x68747a)
const ivory=metal.ceramic(0xe6e5d4)
const bands=[-1,1] as const

export type Stripe=(paint:Coating,x:number,h:number,z:number,dx:number,dz:number,drift?:number)=>void

// Work in metres along the closed road. Stroke boundaries are cut at
// actual ring joints. Even the 11 m chords of an S bend retain the
// same cadence as the very long tangent leading up to it.
export function intervals(a:Mark,offset:number,pitch:number,size:number,
  doPart:(s:number,len:number,k:number,begin:number,end:number)=>void){
  const finish=a.station+a.length
  for(let i=Math.floor((a.station-offset)/pitch);;i++){
    const start=offset+i*pitch
    if(start>=finish)break
    const u=Math.max(a.station,start),v=Math.min(finish,start+size)
    if(v-u>.003)doPart(u-a.station,v-u,i,(u-start)/size,(v-start)/size)
  }
}

export function paintedLanes(a:Mark,draw:Stripe,lod:number){
  intervals(a,3.78,12.8,4.312,(s,len)=>{
    for(const k of bands)draw(salt,s,.014,k*1.88-.081,len,.162)
  })
  if(!lod)return
  // Flush bridge seam and compression keys. The painted dashes
  // continue across the seal while the metal strips stop at each
  // running band. Do not lay a joint across the open A1 turnout.
  if(!a.opening&&!radialCut(a,1)&&!radialCut(a,-1)){
    intervals(a,18.91,96,.424,(s,len)=>{
      draw(pitch,s,.002,-5.939,len,11.878)
      for(const k of [-3.76,0,3.76]){
        draw(joint,s,.004,k-1.819,len,3.638)
        if(lod===2&&len>.28)for(const j of bands)
          draw(steel,s+len*.5+j*.104-.03,.007,k-1.761,.06,3.522)
      }
    })
  }
  intervals(a,9.619,25.6,.192,(s,len)=>{
    for(const k of bands){
      draw(joint,s,.015,k*1.88-.102,len,.204)
      draw(ivory,s,.024,k*1.88-.062,len,.124)
    }
  })
  // Short pale thermal spray in the outer lanes. Select the repair
  // section by distance, not by mesh index or draw resolution.
  intervals(a,41.34,223.7,6.73,(s,len,i)=>{
    const k=i%3===0?-1:1
    if(i%5===2||a.opening)return
    draw(resin,s,.003,k*3.76-1.251,len,2.502)
    if(lod===2)for(const j of bands)draw(pitch,s,.0041,k*3.76+1.228*j-.024,len,.048)
  })
  // Amber bars count down to the outside edge of sharp bends. Leave
  // the through opening completely clear for the crossing arrows.
  const radius=a.junction&&a.t!=null?Math.abs(a.t):Infinity
  if(radius<170&&radius>55)intervals(a,1.184,7.1,1.169,(s,len)=>{
    for(const k of bands)draw(ochre,s,.015,k*5.406-.15,len,.284)
  })
}

type Braking={through:number,side:number,track:number,reach:number}
const scars=new WeakMap<Mark,Braking[]>()
// Only selected tight curves carry pairs of tyre deposits. A scar
// crosses the chord boundaries as one continuous strand. The middle
// tyre load is greater than at either end of the slide.
export function braking(marks:Mark[],length:number,targets:number[]){
  for(const p of marks)scars.delete(p)
  for(const target of targets){
    const salt=Math.floor(target*1.31)
    if(salt%4!==1)continue
    const reach=12.84+salt%13,side=salt%3===2?-1:1
    const track=(salt%3-1)*3.76,first=target-(reach+9.7)
    let lo=0,hi=marks.length
    const u=first-length*Math.floor(first/length)
    while(lo+1<hi){
      const mid=(lo+hi)>>1
      if(marks[mid].station<=u)lo=mid
      else hi=mid
    }
    let through=marks[lo].station-u
    while(through<reach){
      const m=marks[lo],list=scars.get(m)??[]
      list.push({through,side,track,reach})
      scars.set(m,list)
      through+=m.length
      lo=(lo+1)%marks.length
    }
  }
}

export function deposits(a:Mark,draw:Stripe,lod:number){
  if(!lod)return
  const marks=scars.get(a)
  if(!marks)return
  for(const {through,side,track,reach} of marks){
    for(const j of bands){
      const z=(u:number)=>track+.894*j+(.57*u*u-.18*u)*side
      const pieces=lod===1?5:11
      for(let i=0;i<pieces;i++){
        const p=Math.max(i/pieces,through/reach),q=Math.min((i+1)/pieces,(through+a.length)/reach)
        if(q-p<.001)continue
        const s=p*reach-through,len=(q-p)*reach,drift=z(q)-z(p)
        const m=i===0||i===pieces-1?feather:shadow
        if(lod===1)draw(m,s,.01,z(p)-.095,len,.19,drift)
        else for(const l of [-.119,-.036,.041]){
          if(l===-.036&&(i+side*j)%4===2)continue
          draw(m,s,.01,z(p)+l,len,l===-.036?.049:.068,drift)
        }
      }
    }
  }
}
