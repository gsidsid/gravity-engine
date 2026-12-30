import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import type { Coating, V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { stock } from '../../../urban/terminal/profiles'

const felt=metal.carbon(0x354245)
const filter=metal.enamel(0x754e39)
const clip=metal.turned(0xa09d8e)
const shoe=metal.satin(0x7e888a)
const scarf=metal.carbon(0x383e43)
const dark=metal.elastic(0x262628)
const copper=metal.enamel(0x9f633b)

// The pressure wall of the box girder rakes 830 mm in 9.72 m. Each
// foot enters that exact face. The upper frame carries the service ducts,
// the lower flange takes the thrust. No projecting part crosses an end cut.
const face=(y:number)=>8.28+(y+3.15)*.83/9.72
type Profile=[x:number,y:number][]
function gusset(g:Works,side:number,hand:number,inner:number,outer:number,
  section:Profile,material:Coating){
  const t=g.g
  const cheek=(z:number):V[]=>section.map(([x,y])=>[hand*x,y,side*z])
  const a=cheek(inner),b=cheek(outer)
  const x=a.reduce((n,p)=>n+p[0],0)/a.length,y=a.reduce((n,p)=>n+p[1],0)/a.length
  t.face(b,material,[0,0,side])
  t.face(a,felt,[0,0,-side])
  for(let j=0;j<a.length;j++) {
    const i=(j+1)%a.length
    const dy=(a[i][1]+a[j][1])*.5-y
    t.face([a[j],a[i],b[i],b[j]],dy>0?shoe:scarf,[(a[i][0]+a[j][0])*.5-x,dy,0])
  }
}

// Only the outer half of each saddle is exposed. A shared pressed cleat
// takes both duct bores to the ribbed rear wall at the quarter stations.
function twinSaddle(g:Works,x:number,a:number){
  const t=g.g
  const rim=[[8.076,-3.548],[8.615,-3.548],[8.886,-3.819],[8.886,-5.205],
    [8.663,-5.428],[7.957,-5.428]]
  const edge=(u:number):V[]=>rim.map(([z,y])=>[u,y,z*a])
  const p=edge(x-.134),q=edge(x+.134)
  t.face(p,felt,[-1,0,0])
  t.face(q,scarf,[1,0,0])
  for(let k=0;k<rim.length-1;k++){
    const h=k===0?1:k>3?-1:0
    t.face([p[k],p[k+1],q[k+1],q[k]],k===2?shoe:felt,[0,h,a])
  }
  t.box(dark,[x,-4.574,8.898*a],[.279,.196,.093])
  t.box(clip,[x,-4.575,8.957*a],[.137,.117,.064])
}

// A fitted acoustic panel for Range, a closed return-air jacket on
// Frost, and an open pair of dust shields over the desert transfer bus.
export function trestleBay(g:Works,theme:PortTheme,lod:number,side:number) {
  const b=g.g,t=stock[theme]
  const ice=theme==='ice',dry=theme==='badlands'
  const at=(x:number,y:number,p:number):V=>[x,y,side*(face(y)+p)]
  const cheek=(l:number,r:number,high:number,low:number,d:number,m:Coating)=>{
    const under=[at(l,high,-.127),at(r,high,-.127),at(r,low,-.127),at(l,low,-.127)]
    const blade=[at(l+.257,high-.146,d),at(r-.257,high-.146,d),
      at(r-.257,low+.108,d),at(l+.257,low+.108,d)]
    b.face(blade,m,[0,0,side])
    for(let k=0;k<4;k++) {
      const i=(k+1)%4
      b.face([under[k],under[i],blade[i],blade[k]],k===0?shoe:k===2?t.dark:t.frame,[0,0,side])
    }
  }
  if(ice)cheek(-16.109,16.109,-5.963,-10.774,.398,t.flank)
  else for(const hand of [-1,1]){
    const start=hand*(dry?4.138:2.437),end=hand*16.643
    const l=Math.min(start,end),r=Math.max(start,end)
    if(dry) {
      cheek(l,r,-7.018,-7.944,.365,filter)
      cheek(l,r,-9.248,-10.056,.306,t.rib)
    } else cheek(l,r,-6.093,-10.49,.261,felt)
  }
  if(lod<2)return
  for(const sign of [-1,1]){
    twinSaddle(g,sign*9,side)
    // The sloping rail lands hard against the end of the last diagonal.
    // Full projected shapes sit at the seat and the exposed heel.
    const point=(x:number,h:number,z:number):V=>[sign*x,h,side*z]
    gusset(g,side,sign,10.171,11.315,ice
      ? [[14.633,-3.229],[15.227,-4.471],[17.642,-4.471],[17.642,-2.4],[14.633,-2.4]]
      : [[13.687,-4.007],[15.841,-4.433],[17.744,-3.234],[17.744,-2.267],[15.021,-2.267]],
      ice?t.frame:dry?filter:shoe)
    b.box(t.rib,point(16.385,-3.365,11.358),[1.319,.383,.17])
    b.pipe(clip,point(16.626,-3.362,11.416),point(16.626,-3.362,11.571),.148,8)
    const toe:Profile=dry
      ? [[.593,-10.779],[1.692,-11.339],[3.887,-10.117],[3.175,-9.426],[1.227,-9.531]]
      : [[.808,-11.509],[2.213,-11.491],[4.454,-9.397],[3.949,-9.014],[.808,-10.093]]
    gusset(g,side,sign,8.826,9.485,toe,dry?copper:ice?t.rib:t.frame)
    b.box(clip,point(1.966,-10.617,9.528),[.419,.436,.156])
    if(dry) {
      b.box(t.frame,at(sign*12.448,-8.617,.158),[.433,4.22,.471])
      b.box(shoe,at(sign*12.444,-8.42,.413),[.517,.693,.242])
      b.box(felt,at(sign*7.349,-8.709,.154),[.347,3.849,.467])
    } else if (ice) {
      for(const k of [5.233,10.528,14.563])
        b.beam(t.frame,at(sign*k,-6.074,.407),at(sign*k,-10.637,.407),.247,.377)
      b.box(scarf,at(sign*9.443,-9.832,.453),[2.741,.396,.265])
      b.box(t.trim,at(sign*9.748,-9.845,.596),[1.084,.167,.087])
    } else {
      b.box(t.frame,at(sign*9.643,-9.871,.273),[13.457,.385,.24])
      b.box(t.flank,at(sign*9.654,-9.84,.396),[13.211,.089,.079])
      for(const k of [5.26,8.953,12.646])
        b.beam(scarf,at(sign*k,-6.302,.265),at(sign*k,-9.982,.265),.234,.214)
    }
  }
}
