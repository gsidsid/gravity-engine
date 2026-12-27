import type { PortTheme } from '../../berths/reserve'
import { type Coating, type V, cross, sub, tau, unit } from '../../vessel/geometry'
import { type Plate, enamel, insert, lamp, pearl, steel } from './plate'

// Marlowe. The two light studies are open, translucent illustrations.
// Supply continuous normals across a single film. The optical field already
// attenuates its reverse, so there is no coincident second surface.
const {sin,cos,PI}=Math
const trace=(n:number,f:(t:number)=>V)=>Array.from({length:n+1},(_,i)=>f(i/n))
const bell=(t:number)=>sin(PI*t)
function film(p:Plate,n:number,m:number,at:(t:number,u:number)=>V,
  stock:(i:number,j:number)=>Coating,loop=false){
  const g=p.t,first=g.pos.length/3
  const grid=Array.from({length:n+1},(_,i)=>trace(m,u=>at(i/n,u)))
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const row=grid[i]
    const dt=sub(grid[Math.min(i+1,n)][j],grid[Math.max(i-1,0)][j])
    const du=sub(row[j===m?(loop?1:m):j+1],row[j===0?(loop?m-1:0):j-1])
    g.vertex(row[j],unit(cross(dt,du)),stock(i,j))
    if(!i||!j)continue
    const a=first+(i-1)*(m+1)+j-1,b=a+m+1
    g.idx.push(a,a+1,b,b,a+1,b+1)
  }
}

type Leaf=[bearing:number,reach:number,rise:number,span:number,turn:number,arch:number]
// A curled lip and a narrower second limbus meet at the far selvedge.
// The veins originate at the spine, split, and stop inside the margin.
function leaf(p:Plate,origin:V,form:Leaf,index:number,large:boolean){
  const [angle,reach,rise,span,turn,arch]=form
  const hand=index%2?1:-1,phase=angle+.78*index
  const n=large?12:9,m=large?6:4
  const point=(t:number,u:number,d=0):V=>{
    const a=angle+t*turn,c=cos(a),s=sin(a),f=bell(t)
    const lip=t*t*t*t
    const fan=(.07+.96*f+.31*t)*span
    const flute=cos(4.6*u+phase)*.066
    const cross=u*fan*(1+.07*u*hand)
    const r=t*reach+arch*f+fan*(.23*u*u+flute)-d
    const y=t*rise+span*lip*(large?1:.52)*(.26*u*u-.09*cos(5.5*u)+.1*u*hand)
      +fan*(.16*u*sin(t*4.9+phase)-.13*u*u)+d*.26
    return [origin[0]+r*c-cross*s,origin[1]+y,origin[2]+r*s+cross*c]
  }
  film(p,n,m,(t,u)=>point(t,u*2-1),(i,j)=>
    j===0||j===m?steel:i===n?pearl:insert)
  if(large){
    film(p,n,2,(t,u)=>point(t,hand*(1-.69*u),span*.14*bell(t)*u+.19*u),
      (_,j)=>j===2?steel:insert)
  }
  p.path(trace(n,t=>point(t,0)),large?.49:.36,1.19,.85)
  p.path(trace(n,t=>point(t,hand)),large?.42:.29,.97,.11)
  if(large){
    p.path(trace(m,u=>point(1,2*u-1)),.39,1.17,.17)
    p.path(trace(8,t=>point(.28+.72*t,-hand)),.27,.91,.34)
  }
  for(let i=0;i<(large?5:2);i++){
    const u=(i%2?hand:-hand)*(.81+.035*cos(i))
    const h=(large?.19:.21)+i*(large?.107:.236)
    p.path(trace(4,t=>point(h+.31*t,u*t*(1.44-.44*t))),.24,.7,.59)
  }
}

function spine(p:Plate,n:number,at:(t:number)=>V,radius:(t:number)=>number){
  const side=(t:number,a:number):V=>{
    const [x,y,z]=at(t),r=radius(t)
    return [x+cos(a)*r,y,z+sin(a)*r]
  }
  film(p,n,8,(t,u)=>side(t,tau*u),(_,j)=>j===2||j===6?enamel:steel,true)
  for(const t of [0,1]){
    const edge=trace(8,u=>side(t,tau*u))
    edge.pop()
    p.t.face(edge,pearl,[0,2*t-1,0])
  }
  p.path(trace(n,at),.67,1.46,.67)
}

// Long after. A slender, upright winter fan, an opening mountain corolla
// and a low, wide desert bloom each leave an aperture above the centre.
const bracts:Record<PortTheme,Leaf[]>={
  ice:[
    [-.91,18,47,9.8,-.52,4.6],[2.13,19,41,10.2,.57,6],
    [.49,11,54,8.2,-.58,6.9],[-2.21,10,50,7.5,-.42,3.7],
  ],
  alpine:[
    [-1.41,25,33,12.7,.51,7.9],[1.24,26,27,12.2,.66,6.1],
    [2.82,19,46,11.2,-.49,7.6],[-.17,13,50,11,.74,6.8],
    [-2.6,8,40,7.8,-.71,4.7],
  ],
  badlands:[
    [-.89,32,23,14,.33,6.7],[.94,33,20,13.2,-.46,4.5],
    [2.33,26,26,14.1,.29,5.9],[-2.63,30,19,12.8,.74,6],
    [.14,15,41,10,-.66,4.8],[3.02,11,47,9.4,-.64,4.9],
  ],
}

function corolla(p:Plate,theme:PortTheme){
  const start=theme==='ice'?-39:theme==='badlands'?-35:-38
  const receptacle:V=[0,-16,0]
  spine(p,10,t=>{
    const u=Math.min(1,t*1.25)
    return [-5.6*bell(u)+2.5*(1-u),start+(-16-start)*1.25*t,3.3*bell(u*2)]
  },t=>.28+2.72*t+.54*sin(t*6.81))
  const leaves=bracts[theme]
  leaves.forEach((blade,i)=>leaf(p,receptacle,blade,i,true))
  // Off-centre pearl filaments show through the negative space in the cup.
  for(let j=0;j<leaves.length+2;j++){
    const a=j*2.4+.8,h=34+5.22*cos(a*2.68),r=4.23+2.46*sin(a*1.39)
    const run=trace(7,t=>{
      const b=a-.74*t,d=t*r+bell(t)*.79
      return [d*cos(b),-14.4+h*t,d*sin(b)]
    })
    p.path(run,.38,1.36,.8)
    const hi=run[7]
    p.t.pipe(steel,run[0],run[4],.53,5,.34)
    p.t.pipe(insert,run[4],hi,.39,5,.25)
    p.t.pipe(lamp,[hi[0]-.5,hi[1]-1,hi[2]],[hi[0]+.56,hi[1]+1.4,hi[2]+.23],.86,6,.46)
  }
}

// One more morning. The second study is seen edge-on as a rising spiral.
// Two ranks of small leaflets alternate on a bowed rachis in Alpine air,
// become stacked sails in the cold and open into a desert whorl in heat.
function frond(p:Plate,theme:PortTheme){
  const ice=theme==='ice',dry=theme==='badlands'
  const z=ice?2.4:dry?4.3:5.1,extent=dry?33.2:36.1
  const curve=(t:number):V=>[
    (ice?3.3:5.6)*sin(6.35*t-.77),extent*(2*t-1),z*cos(t*5.8+.58),
  ]
  spine(p,16,curve,t=>.34+1.29*bell(.15+t*.85))
  const n=ice?7:dry?10:9
  for(let j=0;j<n;j++){
    const u=j/(n-1),t=.0625+u*.71875
    const length=sin(.79+2.33*u)
    const azimuth=ice?j*2.17-.7:dry?j*2.4:PI*j+.33+u*1.4
    const width=ice?9:dry?8.2:6.92
    const d=ice?16.5:dry?23:21.3
    const arm:Leaf=[azimuth,d*(.37+.63*length),
      (ice?31:dry?16.4:21.1)*(1-.6*u),width*(1.06-.55*u),
      (ice?.77:dry?-.42:.56)*(j%3?1:-.82),2.65+2.06*length]
    leaf(p,curve(t),arm,j,false)
  }
}

export function regeneration(p:Plate,theme:PortTheme,second:boolean){
  if(second)frond(p,theme)
  else corolla(p,theme)
}
