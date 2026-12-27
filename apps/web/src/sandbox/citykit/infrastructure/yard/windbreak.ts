/** The battered side is to local +X. Pivoting steel louvres intercept
 * drifting grit. The leeward stays carry a foldable rain cover and the
 * spare strip rolls up onto the third crossarm. */
import { type V, add, Y } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, gasket } from '../stock.ts'
import {
  bearing,bolt,clip,iron,pinhead,scuff,side,stamp,table,
  tone,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,patch,repair,rust } from '../aging.ts'
import { hem,membrane,felt,rawhide,wetWood } from '../skins.ts'

export function sandGate(a:Stock) {
  const {g,m,fine,facets:n,cut}=a
  // A partial canopy along the blast side leaves room to crane gear
  // vertically onto the front third without unshackling the cover.
  const cover=(u:number,v:number):V=>[
    1.352*(u-.5),2.219+.063*u-.037*Math.sin(Math.PI*u)-.031*Math.sin(Math.PI*v),
    -1.64+1.623*v+.019*Math.sin(2*Math.PI*u)*v,
  ]
  membrane(a,cover,Y,fine?18:6,fine?7:3,.022,tone(rawhide,bitumen,.42),felt)
  for(const v of [0,.5,1]){
    g.beam(iron,add(cover(0,v),[0,-.038,0]),add(cover(1,v),[0,-.038,0]),.099,.089,cut*.47)
    if(fine) {
      hem(a,u=>cover(u,v),12,.014,bitumen)
      for(const k of [.153,.787]) {
        const p=cover(k,v)
        g.box(m.trim,p,[.08,.059,.084],.006)
        bolt(a,add(p,[0,.0295,0]),table,.016)
      }
    }
  }
  for(const s of signs){
    const x=.677*s,b=side(s),top=2.219+.063*(s+1)*.5
    // Rear pair of posts is through-bolted into the folding bales.
    // Diagonal stays brace the nose against wind taken by the screen.
    for(let j=-2;j<=2;j++){
      const z=.831*j,h=j<1?top:1.361
      g.box(m.inlay,[x,(h+.318)*.5,z],[.088,h-.318,.09],cut*.48)
      g.box(iron,[x,h-.017,z],[.14,.121,.142],cut*.67)
      g.box(m.trim,[x,1.217,z],[.131,.197,.136],cut*.47)
      if(fine){
        bearing(a,[.7425*s,1.213,z],b,.049,bluing)
        bolt(a,[.747*s,h-.014,z],b,.03)
        if(j<1) {
          stamp(a,iron,[.735*s,2.031,z],b,clip(.163,.194,[.043,.011,.033,.015]),.084,.009)
          for(const k of signs)pinhead(a,[.735*s,2.031+.053*k,z],b,.019)
        }
      }
      if(j===2)continue
      const span=(t:number):V=>[x,.829-.084*4*t*(1-t),z+.831*t]
      hem(a,span,fine?12:5,.019,bitumen)
      if(fine){
        for(const t of [.109,.809])g.pipe(scuff,span(t),span(t+.071),.031,n)
      }
    }
    g.beam(m.trim,[x,top-.096,.012],[x,.551,1.653],.067,.076,cut*.27)
    g.pipe(m.trim,[.591*s,1.231,-1.725],[.591*s,1.231,1.742],.034,n)
    for(const z of [-1.662,-.831,0,.831,1.662])g.pipe(iron,[.591*s,1.231,z],[x,1.231,z],.027,n)
    if(fine){
      for(const z of [-1.712,1.719]) {
        g.band(gasket,[.591*s,1.231,z],-.033,.031,.046,0,.007,n,front)
      }
      const p:V=[.68*s,.706,1.527]
      g.pipe(bluing,add(p,[-.066*s,0,0]),add(p,[.065*s,0,0]),.046,11)
      pinhead(a,add(p,[.065*s,0,0]),b,.031)
    }
    // Wire apron is intentionally shorter on the windward side. Dust
    // spilling from the lower baffle can drain without fouling the trough.
    const apron=(t:number,v:number):V=>[
      x+.029*s*Math.cos(3*t)*Math.sin(v*Math.PI),
      .463+(.502+.209*t)*v-.066*Math.sin(t*Math.PI),.024+1.612*t,
    ]
    membrane(a,apron,[s,0,0],fine?15:6,4,.013,felt)
    hem(a,t=>apron(t,1),fine?16:6,.018,wetWood)
    if(s<0){
      const coverSide=(u:number,v:number):V=>[
        -.676-.039*Math.sin(v*Math.PI)*Math.sin(u*Math.PI),
        .443+.559*v-.071*Math.sin(Math.PI*u),-1.643+1.609*u,
      ]
      membrane(a,coverSide,[-1,0,0],fine?16:6,3,.019,tone(felt,rawhide,.34))
      hem(a,t=>coverSide(t,1),fine?16:6,.021,bitumen)
      g.pipe(bluing,[x,1.953,-1.657],[x,1.953,-.016],.043,n)
      for(const i of [-1.244,-.414]){
        g.band(felt,[x,1.953,i],-.346,.351,.089,0,.013,n,front)
        if(fine)for(const j of signs)
          g.band(m.trim,[x,1.953,i],.196*j-.033,.196*j+.033,.101,.078,.006,n,front)
      }
    }else{
      for(const z of [-1.245,-.414]){
        stamp(a,m.inlay,[.711,.592,z],b,clip(.769,.425,[.03,.043,.077,.032]),.085,.018)
        if(fine){
          for(const j of signs)for(const h of [.471,.71])bolt(a,[.711,h,z+.292*j],b,.023)
          if(z< -1)patch(a,[.711,.603,z],b,.282,.263,repair)
          else bleed(a,[.711,.719,z+.294],b,.113,.289,m.inlay,rust)
        }
      }
      // Each swept blade pivots on the same adjustable tie bar. A loose
      // salvaged slat is visible by its oxide edge and altered pitch.
      for(let k=0;k<7;k++){
        const y=.894+.179*k
        const theta=k===4?.268:.414,c=Math.cos(theta),d=Math.sin(theta)
        g.box(k===4?repair:k%2?m.trim:m.panel,[.672,y,-.827],[.048,.164,1.623],cut*.36,
          [[c,d,0],[-d,c,0],[0,0,1]])
        if(fine){
          g.pipe(k===4?rust:bluing,[.672-.077*d,y+.077*c,-1.613],[.672-.077*d,y+.077*c,-.039],.012,8)
          g.box(iron,[.727,y,-.332],[.092,.086,.092],.009)
          pinhead(a,[.773,y,-.332],b,.024)
        }
      }
      g.box(iron,[.729,1.422,-.332],[.051,1.383,.061],cut*.25)
      g.pipe(zinc,[.727,1.911,-.342],[.727,2.013,-.183],.026,n)
      g.pipe(gasket,[.729,1.993,-.224],[.729,2.051,-.123],.034,n)
    }
  }
}
