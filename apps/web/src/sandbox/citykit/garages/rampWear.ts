import { type Coating, type Shell, type V, unit, Y } from '../../vessel/geometry'
import { rampHalf, rampX, step } from './plan'
import { landing } from './parcel'
import { iron, steel, nickel, seal, ochre, sides, type Yard } from './yard'

// The pressure profile has soft shoulders and no rectangular end cap.
// Negative load denotes crushed pale aggregate caught along the rail.
function rubbed(m:Coating,q:number):Coating{
  if(Math.abs(q)<.0003)return m
  const value=m[0]
  const channel=(k:number)=>Math.round((value>>k&255)*(1-q))
  return [(channel(16)<<16)|(channel(8)<<8)|channel(0),
    m[1]-.283*q,m[2]]
}

function bridge(t:Shell,first:number,count:number){
  for(let i=first;i<first+count-1;i++){
    const j=i-count
    t.idx.push(j,i,i+1,j,i+1,j+1)
  }
}

const fine=[[-1,0],[-.664,.173],[-.304,.648],[-.156,.872],[.053,1],[.292,.706],[.584,.267],[1,0]]
const broad=[[-1,0],[-.24,.742],[.094,1],[1,0]]
const lead=(s:number)=>rampX+s*1.656

// Replace the *surface* between the existing white and yellow marks.
// Each original vertical-curve chord retains both endpoints. Only the
// long straight grade needs extra sections, with no change in elevation.
export function roadWear(b:Yard,stations:number[]){
  const {asphalt,t,v,family,fine:near}=b
  const at=(z:number)=>z>b.start?step(v-z):b.run(z)
  const rows=[stations[0]]
  for(let j=1;j<stations.length;j++){
    const a=stations[j-1],d=stations[j]
    const n=a-d>5?(near?Math.ceil((a-d)/2.37):4):1
    for(let k=1;k<n;k++)rows.push(a+(d-a)*k/n)
    rows.push(d)
  }
  const shape=near?fine:broad,columns=2*shape.length+3
  const wide=b.dry?.146:b.ice?.094:.119
  const ink=b.dry?.252:b.ice?.181:.218
  for(const s of sides){
    const centre=lead(s),inside=s<0
    const l=inside?rampX-rampHalf+.402:rampX+.144
    const r=inside?rampX-.144:rampX+rampHalf-.402
    const bias=family*1.717+1.731*s
    for(let j=0;j<rows.length;j++){
      const z=rows[j],y=at(z),d=v-z
      const a=rows[Math.max(0,j-1)],c=rows[Math.min(rows.length-1,j+1)]
      const normal=unit([0,1,(at(c)-at(a))/(a-c)])
      const first=t.pos.length/3
      const mark=(x:number,q:number)=>t.vertex([x,y,z],normal,rubbed(asphalt,q))
      // Drivers approach from an angle and straighten up on the rise.
      // The vertical transition transfers more weight onto the braking
      // side. Salt is pale at the verge, not white in the wheel channel.
      const entry=Math.max(0,1-d/8.271)**2
      const crest=Math.max(0,1-(z-b.end)/6.448)**2
      const drift=(inside?-.112:.158)*entry+.027*Math.sin(.337*d+bias)*(1-crest)
      const brake=(inside?entry:crest)+.286*(inside?crest:entry)
      const edge=wide*(.45+.17*Math.sin(.83*d+bias)+.44*entry)
      mark(l,inside?-edge:edge*.167)
      for(const hand of sides){
        if(hand>0)mark(centre+drift,edge*.105)
        const phase=d*.79+hand*1.14+bias
        const track=centre+drift+.777*hand+.011*Math.sin(phase*1.381)
        const spread=.436+.079*brake+.047*Math.cos(phase)
        const feather=.69+.152*Math.sin(phase*.557)+.136*Math.sin(phase*2.473)+.263*brake
        for(const [u,f] of shape){
          const q=f*ink*(feather+.055*Math.cos(phase*1.81+u*5.61))
          mark(track+u*spread,q)
        }
      }
      mark(r,inside?edge*.167:-edge)
      if(j)bridge(t,first,columns)
    }
  }
}

// Four separate arcs follow the turn into the transverse upper aisle.
// Each starts beyond the open grate and clears the centre dashes. A
// small departure fan disperses the marks as cars leave the curve.
export function turningWear(b:Yard){
  const {t,end,stone,fine:near}=b
  const x=-8.478,shape=near?fine:broad
  const n=near?14:7
  const ink=b.dry?.367:b.ice?.239:.302
  for(const s of sides)for(const hand of sides){
    const radius=x-lead(s)-.777*hand
    const phase=s*2.254+hand*1.738+b.family*.73
    for(let i=0;i<=n;i++){
      const f=i/n,a=.267+(Math.PI*.5-.267)*f
      const turn=Math.sin(f*Math.PI)
      const cos=Math.cos(a),sin=Math.sin(a)
      const load=turn*(.78+.12*Math.sin(phase+13.28*f)+.129*Math.cos(phase+22.42*f))
      const centre=radius+.073*turn*Math.cos(6.5*f+phase)
      const spread=.219+.324*turn+.041*Math.cos(f*10+phase)
      const first=t.pos.length/3
      for(const [u,q] of shape){
        const r=centre-u*spread
        const point:V=[x-r*cos+.209*f*f,landing+.005,end-r*sin]
        t.vertex(point,Y,rubbed(stone,q*ink*load))
      }
      if(i)bridge(t,first,shape.length)
    }
  }
}

// A separate rubbing bar runs from the jamb to the crest. Each gap in
// the protected liner falls behind a saddle, with an open space under
// the cap for movement. The higher service trough stays on the rear run.
export function climbRail(b:Yard){
  const {t,v,end,start,box,run,fine}=b
  const x=rampX-rampHalf
  const rear=end+.847,head=v-10.342
  const steps=Math.ceil((head-end)/6.63)
  const marks=[v-2.713,start-3.32,head]
  for(let j=1;j<=steps;j++)marks.push(head+(rear-head)*j/steps)
  for(let i=0;i<marks.length;i++){
    const z=marks[i],y=run(z)
    box(b.frame,x+.098,y+1.334,z,.255,.458,.243)
    if(fine){
      box(steel,x+.211,y+1.336,z,.091,.316,.212)
      t.pipe(iron,[x+.242,y+1.341,z],[x+.279,y+1.341,z],.042,6)
    }
    if(i>=2){
      box(b.earth,x+.049,y+2.393,z,.221,2.438,.367)
      box(b.frame,x+.148,y+2.66,z,.123,1.447,.23)
      if(fine)box(nickel,x+.208,y+2.673,z,.056,.374,.211)
    }
    if(!i)continue
    const a=marks[i-1]
    const u=(d:number,h:number,r:number):V=>[x+r,run(d)+h,d]
    t.beam(iron,u(a-.053,1.361,.094),u(z+.053,1.361,.094),.464,.239)
    t.beam(b.ice?steel:b.frame,u(a-.079,1.362,.19),u(z+.079,1.362,.19),.181,.087)
    if(i<=2)continue
    t.beam(iron,u(a-.081,2.671,.107),u(z+.081,2.671,.107),.407,.246)
    if(fine){
      t.beam(steel,u(a-.102,2.548,.213),u(z+.102,2.548,.213),.091,.096)
      t.pipe(b.frame,u(a-.06,2.975,.137),u(z+.06,2.975,.137),.069,8)
    }
  }
  // Impact rail across the back wall, outside both paths. Two folded
  // chevrons show the tight uphill turn from the base of the grade.
  const z=-v+.677,centre=lead(1),y=landing+1.234
  box(iron,rampX+.722,y,z,8.542,.508,.24)
  box(steel,rampX+.718,y-.116,z+.109,8.421,.101,.131)
  if(!fine)return
  box(seal,centre,y+.486,z+.034,2.684,1.711,.195)
  for(const u of [centre-.953,centre+.084]){
    for(const s of sides)t.beam(ochre,[u,y+.593+s*.594,z+.139],
      [u+.524,y+.593+s*.07,z+.139],.152,.09)
  }
}
