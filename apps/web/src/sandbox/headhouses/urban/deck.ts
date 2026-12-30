// The clear zone is an uninterrupted, full-depth landing surface. All
// paint, taxiway lights and service markings are cut into this one face.
import type {PortTheme} from '../../berths/reserve'
import type {Works} from '../../port/kit'
import type {V,Coating} from '../../vessel/geometry'
import {finish,stock} from '../../frontage/stock'
import {octagon,Inlay,type Plan} from '../../frontage/inlay'
import {outlines,write} from '../../frontage/sign'
import {skin,limbs,loom,seam,zinc} from '../section'
import {chart} from './survey'

const threshold=-28.6
export const serialOffset=threshold
const blank=octagon(0,0,8,3.78,.95)
const ink=0x293038
const white=0xe0deca
const cyan=0x92e6e2

// The same authority master is used on every landing surface. Lay out
// the complete serial once, so its bearings, baseline and pair spacing
// stay centred on the replaceable plate. Inlay partitions the paint and
// backing at the same level as the load-bearing deck.
export function serial(g:Works,id:number){
 const cut=new Inlay(blank,ink)
 const label=String(id).padStart(2,'0')
 const h=Math.min(5.2,13.6/outlines(label,'flight').width)
 write(cut,label,0,0,h,white,finish.paint,'flight')
 cut.render(g)
}

function surface(g:Works,theme:PortTheme,close:boolean){
 const plan=chart[theme]
 const ice=theme==='ice',dry=theme==='badlands'
 const base=ice?0x767e83:dry?0x766860:0x767876
 const inset=ice?0x424f57:dry?0x4e4540:0x505858
 const line=ice?0xe99a46:dry?0xe8b86f:0xcee1cf
 const d=new Inlay(plan.deck as Plan[],inset)
 const band=(scale:number,tone:number,process:number)=>d.cut(plan.deck.map(([x,z])=>[x*scale,z*scale]),tone,process)
 band(.983,ink,finish.drainage)
 band(.969,base,finish.plate)
 d.cut(octagon(0,0,35.63,35.63,16.8),line)
 d.cut(octagon(0,0,35.22,35.22,16.57),inset,finish.nonslip)
 d.cut(octagon(0,0,21.92,21.92,5.03),ink,finish.thermal)
 d.cut(octagon(0,0,21.49,21.49,4.811),base,finish.refractory)
 // A broken datum, nose sight and tail line work from either side
 // without a helicopter glyph or a foreshortened landing circle.
 for(const s of limbs){
   d.stroke([s*3.9,0],[s*10.4,0],.91,white)
   d.stroke([0,3.9*s],[0,(s>0?11.9:9.45)*s],.91,white)
   d.stroke([0,14.4],[4.22*s,10.43],.82,white)
   d.stroke([s*11.15,-46.1],[s*11.15,-36.7],.55,line)
   for(const v of limbs){
      d.stroke([18.93*s,8.7*v],[18.93*s,15.16*v],.8,white)
      d.stroke([19.23*s,14.5*v],[14.5*s,19.23*v],.8,white)
      d.stroke([15.16*s,18.93*v],[8.7*s,18.93*v],.8,white)
      for(const [u,z] of [[14,32.57],[32.57,14]]){
        const a=u===14?1.24:.14,b=u===14?.14:1.24
        if(close)d.cut(octagon(s*u,v*z,a+.18,b+.18,.109),stock.ebonite,finish.machined)
        d.cut(octagon(s*u,v*z,a,b,.052),cyan,finish.guide)
        g.lamp([s*u,.071,v*z],cyan,2.03,-1)
      }
      if(close){
        const x=13.94*s,z=13.94*v
        d.cut(octagon(x,z,.693,.564,.216),ink,finish.mooring)
        d.cut(octagon(x,z,.493,.391,.157),stock.satin,finish.machined)
        d.cut(octagon(x,z,.324,.199,.074),stock.gap,finish.drainage)
        d.stroke([x-.32,z],[x+.32,z],.094,stock.satin,finish.machined)
      }
   }
   for(let j=0;j<3;j++)d.stroke([s*.12,-38.6-j*2.48],[s*5.74,-40.32-j*2.48],.733,white)
   d.cut(octagon(s*9.061,threshold,.226,2.36,.063),line)
   for(let j=0;j<3;j++){
     const x=(12.942+j*2.01)*s
     d.cut(octagon(x,-44,.353,2.041,.047),line)
     if(close)d.cut(octagon(x,-46.413,.316,.073,.023),cyan,finish.guide)
   }
 }
 const [step]=plan.stairs
 const [x,z,w,h]=plan.service
 d.cut(octagon(x,z,w+.5,h+.49,1.76),line)
 d.cut(octagon(x,z,w+.24,h+.25,1.62),ink,finish.nonslip)
 d.cut(octagon(step,37.7,3.98,1.9,.8),ink,finish.nonslip)
 d.stroke([step-3.3,36.13],[step+3.3,36.13],.222,line)
 const [crew]=plan.crew
 d.stroke([crew-4.8,37.873],[crew+4.8,37.873],.143,line)
 if(close){
   for(let k=0;k<9;k++)d.stroke([step-3.062+k*.769,36.41],[step-3.062+k*.769,37.24],.394,white)
   for(const s of limbs){
     d.stroke([s*29.168,1.571],[s*29.168,-1.571],.123,white)
     for(let j=0;j<5;j++){
       const x=s*(7.8+j*.54)
       d.stroke([x,22.42],[x+.374*s,23.23],.289,line)
     }
   }
 }
 d.cut(blank.map(([x,z])=>[x,threshold+z]),null)
 d.render(g)
}

export function deck(g:Works,theme:PortTheme,close:boolean){
 const {dark,white,accent}=skin[theme]
 const outline=chart[theme].deck
 const t=g.g
 const band=(y:number,r:number)=>outline.map(([x,z]):V=>[r*x,y,r*z])
 let prev=band(chart.base,.887)
 t.face(prev,dark,[0,-1,0])
 // Steel return along the drip edge, then a deeply shaded, ventilated
 // mechanical storey between the upper and lower transfer beams.
 const sections:[number,number,Coating][]=[
   [-14.28,.895,loom],[-12.07,.948,white],[-11.66,.948,accent],
   [-11.19,.914,seam],[-7.76,.914,dark],[-6.72,.946,loom],
   [-3.66,.985,white],[-3.15,.985,dark],[-2.21,.971,seam],
   [-1.48,.998,accent],[-.53,.998,white],[0,1,zinc]
 ]
 for(const [y,r,m] of sections){
   const ring=band(y,r)
   for(let i=0;i<ring.length;i++){
     const j=(i+1)%ring.length
     const [x,,z]=ring[i],[u,,v]=ring[j]
     t.face([ring[i],ring[j],prev[j],prev[i]],m,[v-z,0,x-u])
     if(y===-7.76){
       const point=(q:number,h:number,reach=0):V=>[x+(u-x)*q+x*reach,h,z+(v-z)*q+z*reach]
       const n=close?Math.ceil(Math.hypot(u-x,v-z)/14):2
       for(let k=1;k<n;k++)t.beam(white,point(k/n,-11.59,.021),point(k/n,-6.84,.031),.93,.991)
       if(close){
         for(const h of [-8.113,-10.83])t.pipe(zinc,point(0,h,.011),point(1,h,.011),.137,8)
         t.beam(loom,point(.15,-8.527,.006),point(.74,-8.527,.006),.654,.441)
       }
     }
   }
   prev=ring
 }
 surface(g,theme,close)
}
