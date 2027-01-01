// The upper city is reached at surveyed bridge mouths. Crossing paint,
// drainage and the stop lines all share the same road polygon. At the end
// of a freight lane a transfer lift serves the lower city. Streets without
// a bridge do not send traffic over an unguarded edge.
import type { Eye } from '../metropolis/intercity'
import type { Road } from '../simulation/sites'
import {undercrofts} from './undercroft'
import type { PortTheme } from '../berths/reserve'
import { type Works, tile } from '../port/kit'
import { type V } from '../vessel/geometry'
import { polygon } from '../frontage/stock'
import { stock } from './terminal/profiles'
import type { Capital,Ward } from './chart'
import { bastion } from './bastion'
import { vaultDistricts } from './soffit'
import { bearingDistricts } from './bearing'
import { undercity } from './undercity'
import type { Streets } from './batches'
import { avenues } from './pavement/avenue'
import { skyline } from './pavement/sections'
import { palette } from './pavement/surface'
import { paving } from './pavement/courts'
import { accessLots } from '../citykit/access/routes'
import { winterLots } from '../citykit/access/frostSites'

export { paving }

const spot=(x:number,z:number)=>Math.round(x*20)*8_000_000+Math.round(z*20)
const directions=[[1,0],[-1,0],[0,1],[0,-1]]
const minusY:V=[0,-1,0]
const sides=[-1,1]

export function* sillSteps({walks,wards}:Capital, outward?:Float32Array){
 const ends=new Map<number,number>()
 for(const [j,[x,,z,a,,b,,mode]] of walks.entries()){
   if((j&1023)===1023)yield
   const type=mode===0?2:1
   // Two bits for the mouth, one for its end, the rest for the span.
   ends.set(spot(x,z),8*j+type)
   ends.set(spot(a,b),8*j+4+type)
 }
 const masks:number[]=[]
 for(const [x,z,u,v,,,c,s,,,use] of wards){
   if((masks.length&1023)===1023)yield
   let mask=0
   if(use>=4&&use<12){
    for(let i=0;i<4;i++){
      const [a,b]=directions[i]
      const gate=ends.get(spot(x+a*u*c+b*v*s,z-a*u*s+b*v*c))
      if(gate){
        mask|=(gate&3)<<(2*i)
        if(outward){
          const slot=(gate>>2)*2
          outward[slot]=a*c+b*s
          outward[slot+1]=b*c-a*s
        }
      }
    }
   }
   masks.push(mask)
 }
 return masks
}

export function sills(city:Capital,outward?:Float32Array){
 const work=sillSteps(city,outward)
 let piece=work.next()
 while(!piece.done)piece=work.next()
 return piece.value
}

export function parapet(g:Works,theme:PortTheme,program:number,lod:number){
 undercity(g,theme,program,lod)
 const {dark,frame,trim}=stock[theme]
 g.g.face(polygon(0,0,[168,102,6,-32]),dark,minusY)
 if(lod){
   // Transverse beam flanges are also the suspension rails for the
   // services that feed the market. Access is from the stair at each end.
   for(let i=-3;i<=3;i++){
     const x=i*43
     g.g.box(frame,[x,-33.91,0],[1.04,3.82,199])
     g.g.box(dark,[x,-36.05,0],[2.7,.5,199])
     g.g.box(trim,[x,-36.37,0],[1.31,.15,198.8])
     if(lod>1){
       for(let k=-4;k<=4;k++)for(const a of sides){
        const at:V=[x+a*.8,-33.9,k*21.7]
        g.g.box(frame,at,[.57,3.8,.206])
       }
     }
   }
 }
}

export function distantStreet(g:Works,theme:PortTheme,plaza:boolean){
 skyline(g,palette(theme),1,plaza)
}

// Stop gates are complete assemblies, not flat stripes. One metre of
// shoulder remains between the protective posts and the lift tracks.
function terminal(g:Works,theme:PortTheme,broad:boolean,fine:boolean){
 const {shell,frame,dark,trim,light}=stock[theme]
 const width=broad?7.23:5.19
 const height=broad?5.9:3.86
 for(const j of sides){
   const x=j*width
   g.g.box(frame,[x,height*.5,-1.29],[.87,height,2.42],.19)
   g.g.box(shell,[x,height*.57,-2.63],[.81,height*.81,.47],.113)
   g.g.box(trim,[x,1,-2.9],[.814,.91,.13],.046)
   g.g.box(light,[x,height-.61,-2.88],[.49,.17,.086],.022)
   if(fine){
     g.g.box(dark,[x,1.6,-2.873],[.462,.57,.109],.033)
     g.g.box(light,[x,1.681,-2.93],[.295,.181,.023],.008)
     for(const a of sides){
      const a1:V=[x+a*.266,.08,-3.46],a2:V=[x+a*.266,1.036,-3.46]
      g.g.pipe(trim,a1,a2,.062,12)
      g.g.pipe(frame,[a1[0],0,a1[2]],a1,.105,12)
      g.g.pipe(frame,a2,[a2[0],a2[1],-2.76],.062,12)
     }
   }
 }
 g.g.box(dark,[0,height*.5,-.43],[width*2-.82,height,.82])
 if(broad){
  g.sheet(tile.shutter,0x98a2a8,[[-width+.46,0,-.863],[width-.46,0,-.863],[width-.46,height-.75,-.863],[-width+.46,height-.75,-.863]],[0,0,-1])
 }else{
  for(const j of sides){
   const p=j*width*.323
   g.g.box(stock[theme].glass,[p,1.64,-.898],[width*.623,3.28,.13],.035)
   g.g.box(light,[p,1.1,-.97],[width*.548,.048,.032])
  }
 }
 g.g.box(frame,[0,height-.33,-1.79],[2*width+.4,.66,3.54],.225)
 g.g.box(trim,[0,height-.22,-3.65],[width*1.71,.198,.24],.055)
 g.g.box(light,[0,height-.68,-3.27],[width*1.42,.061,.11],.012)
}

function barrier(g:Works,theme:PortTheme,close:boolean){
 // The rails run along the surveyed edge. Keep the top continuous across
 // rack joints with the signal wire under the coping.
 const {frame,shell,light,dark}=stock[theme]
 g.g.box(frame,[0,.152,-.24],[100,.304,.48])
 g.g.box(dark,[0,.667,-.194],[100,.758,.092])
 g.g.box(shell,[0,1.091,-.21],[100,.131,.181],.039)
 for(let j=0;j<10;j++){
  const x=-45+10*j
  g.g.box(frame,[x,.658,-.316],[.201,.839,.26])
  if(j%3===1)g.g.box(light,[x,.862,-.46],[.129,.18,.053])
  if(close){
   g.g.box(frame,[x,.198,-.424],[.367,.397,.21],.018)
   g.g.box(dark,[x,.421,-.442],[.24,.056,.118])
  }
 }
}

export function levels(streets:Streets,city:Capital,theme:PortTheme,blocks:Float32Array,mouths=sills(city),roads:readonly Road[]=[]){
 const bases=new Map<number,[number,number,number][]>()
 const hang=vaultDistricts(streets,city,theme)
 for(const [id,[i,x,z]] of (city.bearings??[]).entries()){
   const list=bases.get(i)??[]
   list.push([x,z,id])
   bases.set(i,list)
 }
 const under=undercrofts(streets,theme,city,roads)
 const mount=bearingDistricts(streets,city,theme,roads)
 const basement=[0,1,2,3].map(k=>streets.part("bastion "+k,g=>bastion(g,theme,k,0)))
 const outer=[0,1,2,3].map(k=>streets.part('arcade '+k,g=>parapet(g,theme,k,0)))
 const surface=avenues(streets,theme,city)
 const stops=[false,true].map(broad=>streets.part('stair '+broad,g=>terminal(g,theme,broad,false)))
 const railing=streets.part('parapet false',g=>barrier(g,theme,false))
 function edge(w:Ward,mask:number,distance:number){
   const [x,z,u,v,y,,c,s]=w
   const fine=distance<112
   const detail=fine&&streets.part('parapet true',g=>barrier(g,theme,true))
   const rail=detail&&streets.request(detail,distance+24)?detail:railing
   for(let k=0;k<4;k++){
     const [a,b]=directions[k],along=k<2
     const entry=(mask>>(k*2))&3
     const dx=c*b-s*a,dz=s*b+c*a
     const east=x+c*a*u+s*b*v,south=z-s*a*u+c*b*v
     if(!entry&&w[10]!==12){
       const gate=stops[+along]
       const model=fine?streets.part('stair close '+along,g=>terminal(g,theme,along,true)):gate
       streets.stand(streets.request(model,distance)?model:gate,east,y,south,dx,dz)
     }
     const r=entry===2?9.8:entry===1?4.55:w[10]===12?0:along?7.7:5.65
     const span=(along?v*96/102:u*162/168)-r
     const piece=Math.max(1,Math.round(span/77))
     for(const side of sides)for(let j=0;j<piece;j++){
       const d=side*(r+(j+.5)*span/piece)
       streets.stand(rail,east+d*dx,y,south-d*dz,dx,dz,span/(100*piece))
     }
   }
 }

 return function draw(i:number,distance:number,eye:Eye,quarter:boolean){
   const w=city.wards[i]
   const [x,z,u,v,y,,c,s,,,use]=w
   const plaza=use===12
   const type=plaza?1:use-4
   const mask=mouths[i]
   const piers=bases.get(i)
   if(piers){
     for(const [a,b,id] of piers){
       const tx=x+c*a+s*b,tz=z-s*a+c*b
       hang(id,w,tx,tz,eye)
       mount(id,w,tx,tz,eye)
     }
   }
   if(!under(i,w,distance,eye)&&!piers){
     const placeBase=(lod:number)=>{
       const block=streets.part('bastion '+type+'/'+lod,g=>bastion(g,theme,type,lod))
       if(!streets.request(block,distance+84))return false
       streets.add(block,blocks,i*32+16)
       return true
     }
     if(!((distance<177&&placeBase(2))||(distance<1260&&placeBase(1))))streets.add(basement[type],blocks,i*32+16)
   }
   const set=(lod:number)=>{
     const wall=streets.part('arcade '+type+'/'+lod,g=>parapet(g,theme,type,lod))
     if(!streets.request(wall,distance+28))return false
     streets.add(wall,blocks,i*32)
     return true
   }
   if(!((distance<135&&set(2))||(distance<721&&set(1))))streets.add(outer[type],blocks,i*32)
   let covered=false
   if(distance<965&&eye.y>y-38){
     // Contact shade and approaches now belong to specific street
     // addresses. The reusable surveyed avenue stays until this is ready.
     const top=streets.part('paving '+i,g=>paving(g,...top.court!),true)
     if(!top.court){
       const lots=accessLots(city,w)
       const plots=theme==='ice'&&!plaza?winterLots(streets,city,i,lots):lots
       top.court=[theme,u,v,mask,plaza,type,plots,w[11]]
     }
     if(streets.request(top,distance)){
       streets.stand(top,x,y,z,c,s)
       covered=true
     }
   }
   if(distance<786)edge(w,mask,distance)
   if(!covered)surface(i,mask,quarter,distance)
 }
}
