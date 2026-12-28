import { core } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import { corporateFace } from '../companies/face.ts'
import { relay } from '../stackskin/relay.ts'
import { outworks } from './outworks.ts'
import { panes } from './survey.ts'
import { both, seal, iron, edge, nickel, copper, lamp, porcelain, type Drawing } from './stock.ts'

function glazing(d:Drawing){
  const {g,t,h,mid,fine,pg,arc,ice,sand,rim,face}=d
  const {floor:lo,soffit:hi}=h
  for(const {x,z,u,v,w,count,pitch} of panes(h)){
    const p=(a:number,y:number,b=0):V=>[x+a*u-b*v,y,z+a*v+b*u]
    // Steel toes take maintenance carts and support the return-air
    // manifold. An unobstructed vision band rises to the first transom.
    const toe=ice?1.13:.81
    // Miter the return at half of the 45 degree change of direction.
    // Neighbouring segments then share one edge with no double end caps.
    const band=(m:Coating,y:number,height:number,depth:number)=>{
      const q=depth*.5,a=q*(Math.SQRT2-1)
      const low=y-.5*height,high=y+.5*height
      const top=[p(-a,high,q),p(w+a,high,q),p(w-a,high,-q),p(a,high,-q)]
      const foot=[p(-a,low,q),p(w+a,low,q),p(w-a,low,-q),p(a,low,-q)]
      t.face(top,m,[0,1,0])
      t.face(foot,m,[0,-1,0])
      t.face([top[0],top[1],foot[1],foot[0]],m,[-v,0,u])
      t.face([top[2],top[3],foot[3],foot[2]],m,[v,0,-u])
    }
    band(face,lo+toe*.41,toe,.87)
    band(nickel,lo+toe*.94,.14,.93)
    band(iron,hi-.79,1.91,1.07)
    const lintel=pg?hi-6.9:arc?hi-5.46:hi-4.32
    band(rim,lintel,.43,.87)
    for(let j=0;j<count;j++){
      const a=j*pitch
      const big=!j||j%(arc?4:3)===0
      const width=big?.8:.29
      t.box(big?face:rim,p(a,(lo+hi)*.5),[width,hi-lo+.23,width],mid&&big?.061:0)
      if(!mid)continue
      const end=a+pitch
      const outside=big?.44:.18
      t.beam(nickel,p(a,lo+.47,outside),p(a,hi-.5,outside),.129,.147)
      t.beam(seal,p(a+.07,lo+toe+.076),p(end-.07,lo+toe+.076),.16,.278)
      t.beam(iron,p(a+.18,hi-1.99,-.18),p(end-.18,hi-1.99,-.18),.54,.26)
      if(sand&&count>1){
        t.beam(rim,p(a+.1,lintel+.1,.82),p(end-.1,lintel+.1,.82),.266,1.61)
      }
      if(!fine)continue
      const stations=ice?4:3
      for(let b=1;b<stations;b++){
        const y=lo+(lintel-lo)*b/stations
        t.box(rim,p(a,y),[width+.18,.31,width+.22],.04)
        if(big)t.box(iron,p(a,y,width*.5+.131),[.19,.158,.063])
      }
      const x0=a+pitch*.5
      if(j%2)t.beam(lamp,p(x0-.85,lo+.44,-.439),p(x0+.85,lo+.44,-.439),.094,.061)
    }
    // Recessed header lamps. Keep their output underneath the dark
    // service lintel so the full-width illuminated blade is visible.
    t.beam(lamp,p(.65,hi-1.759,.38),p(w-.65,hi-1.759,.38),.102,.18)
  }
  for(const s of both)g.lamp([s*(h.x-h.cut),hi-1.7,h.z+.51],d.hue,2.85,-1)
}

// Elevators arrive on the rear aisle. Everything on the street side of
// the article is clear for looking out. The opaque lift lobbies double
// as data walls for the secondary exhibits at the ends of the hall.
function lobbies(d:Drawing){
  const {g,h,pg,arc,box,plaque,light,mid,post,face,rim,coat}=d
  const {floor:y,soffit:top}=h
  const w=pg?7.7:arc?13.9:10.4
  const x=h.x-w-6.5,z=-h.z+9.83
  const depth=pg?4.4:6.8
  for(const s of both){
    core(g,s*x,z,[
      [y-.42,w,depth,1.2,iron],[y+.61,w,depth,1.2,rim],
      [top-1.4,w,depth,1.2,face],[top+.21,w,depth,1.2,coat]
    ])
    const front=z+depth
    const centre=x*s
    box(iron,centre,y+2.62,front+.14,9.18,5.49,.55,.13)
    for(const side of both){
      const a=centre+side*2.1
      plaque(tile.door,a,y+2.29,front+.438,1,3.9,4.51)
      light(a,y+4.88,front+.445,1.68,.12,1)
      if(!mid)continue
      post(nickel,centre+4.36*side,front+.41,y+.04,y+5.19,.13,.22,.03)
      post(rim,centre+side*(w-1.75),front+.05,y+5.92,top-2.3,.36,.32,.06)
      box(edge,centre+side*5.03,y+1.37,front+.04,.5,.94,.26,.06)
      light(centre+side*5.03,y+1.47,front+.184,.27,.35,1)
    }
    box(rim,centre,y+5.52,front+1.12,10.63,.36,2.87,.067)
    box(lamp,centre,y+5.323,front+2.18,8.21,.07,.22)
    corporateFace(g,h.id,[centre,y+13.8,front],[1,0,0],[0,0,1],w*1.24,7.1,d.lod)
  }
}

function cover(d:Drawing) {
  const {g,h,pg,arc,box,post,mid,fine,ice,sand,face,rim,neon,shell,coat,light,plaque}=d
  const {roof,soffit:lo,cut:k}=h
  const x=h.x+(pg?1.2:2.77),z=h.z+(pg?1.29:2.76)
  core(g,0,0,[
    [lo,x,z,k,iron],[lo+.63,x,z,k,rim],[lo+1.37,x,z,k,seal],
    [roof-.93,x,z,k,face],[roof-.24,x,z,k,coat],[roof,x,z,k,shell]
  ])
  for(const s of both){
    const width=pg?33:arc?48:43
    const y=lo+(roof-lo)*.54
    // Unbroken glass below the illuminated faience. Fix each letter
    // into the long opaque edge of the roof, never across a window.
    corporateFace(g,h.id,[0,y,s*(z+.002)],[s,0,0],[0,0,s],width,roof-lo-3,d.lod)
    light(0,lo+.94,s*(z+.019),width-.27,.116,s)
    if(!arc)for(const hand of both){
      const l=width*.5+3.13,r=x-k-2.1
      const span=r-l
      const n=pg?4:arc?8:6
      for(let j=0;j<n;j++){
        const a=hand*(l+span*(j+.5)/n)
        const m=(pg?j%4===0:arc?j<2:j>3)?rim:shell
        box(m,a,y,s*(z+.088),span/n-.224,roof-lo-2.67,.28,.045)
        if(mid){
          plaque(tile.rib,a,y+.11,s*(z+.248),s,span/n-.77,roof-lo-3.72,0x918f86)
          box(edge,a,y-1.58,s*(z+.349),span/n-.5,.127,.36)
        }
        if(fine)for(const b of both)for(const q of both){
          const a0=a+b*(span/n*.5-.283)
          box(nickel,a0,y+q*(roof-lo-3.08)*.5,s*(z+.25),.174,.174,.11,.046)
        }
      }
    }
    // Steel end bearer and a straight lighting race above the ship.
    box(iron,(x-6)*s,lo-1.27,0,2.21,2.67,(z-6)*2,.19)
    for(const side of both){
      const xx=s*(pg?11.8:arc?14:9.61)+side*.9
      const a=pg?27:arc?34:24
      box(rim,xx,lo-.59,0,1.53,1.41,a*2,.15)
      box(side>0?lamp:neon,xx,lo-1.37,0,1.21,.2,2*a-.42,.066)
      if(mid)for(let j=-4;j<=4;j++){
        box(iron,xx,lo-1.41,j*a/4.61,1.64,.31,.28,.052)
      }
    }
    const n=pg?4:arc?6:8
    for(let j=0;j<n;j++){
      const xx=s*(x-8)*(j+.5)/n
      // Floor-height ribs translate to a single level grid in the
      // ceiling, with recesses at mechanically plausible spacings.
      box(face,xx,lo-.48,0,.56,1.19,2*(z-4),.09)
    }
    box(rim,0,lo-1.92,s*(z-9.43),2*x-9,1.2,1.17,.1)
    box(lamp,0,lo-2.53,s*(z-9.43),2*x-12,.121,.56)
    g.lamp([s*11,lo-1.53,0],0xffeac3,4.1,-1)
  }
  // Roof jobs and aerials keep a perimeter access route. Roof height
  // belongs to a real obstruction lens, never a phantom collision plane.
  const span=pg?13:arc?21:18
  const north=pg?-12:arc?-23:-14
  const reach=ice?6.76:sand?8.7:7.4
  const rise=pg?8.1:arc?6.67:5.2
  const offset=pg?26:arc?52:66
  for(const s of both){
    core(g,s*offset,north,[
      [roof-.21,span,reach,1.33,iron],[roof+.61,span,reach,1.33,coat],
      [roof+rise-.62,span,reach,1.33,shell],[roof+rise,span,reach,1.33,rim],
    ])
    plaque(tile.vent,s*offset,roof+rise*.5,north+reach+.021,1,2*span-4,rise-1.74,0x8e938c)
    if(mid)for(const q of both){
      for(let i=0;i<6;i++)box(iron,s*offset+q*(span-3.17),roof+rise+.28,north+(i-2.5)*1.39,3.69,.62,1.06,.092)
    }
    const far=s*(x-5.17)
    // Two low machine covers on the snow site, sun-excluding
    // horizontal louvers on the desert, open risers in the rain.
    const n=ice?4:sand?11:7
    const dz=ice?3.51:sand?2.31:2.79
    for(let i=0;i<n;i++) {
      const a=i-(n-1)*.5
      box(ice?porcelain:sand?copper:rim,s*(x*.49),roof+.43,a*dz+z*.33,x*.54,1.08,ice?3.28:sand?1.59:2.34,.121)
    }
    const feed=(s<0?4:arc?3:5)-(ice?1:sand?2:0)
    relay(g,d.theme,d.lod,[far,roof,0],h.height-roof-(s>0?0:2.15),feed)
    if(mid&&!arc)for(const q of both){
      const a=z*q-q
      post(rim,far,a,roof-.15,roof+1.81,.41,.5)
      box(metal.optic(0xff5635),far,roof+1.87,a,.32,.27,.39)
    }
  }
}
export function casework(d:Drawing){
  glazing(d)
  lobbies(d)
  cover(d)
  if(d.arc)outworks(d)
}
