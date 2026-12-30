import { type Coating, type V, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, down, rear, sides, seal, iron, nickel, steel } from './yard'
import { sideDoor } from './salesPlan'

const oxide=metal.satin(0x695442),worn=metal.satin(0x6c746f)
const surface=.039,edge=2.764
const bell=(x:number)=>Math.max(0,1-x*x)**2

// Pedestrian polish broadens at the two doorways. A short cross path
// links the right payment machine and the charging-bay control opposite.
// The protected rear edge retains its dry cast texture and matrix colour.
function wear(b:Yard,x:number,d:number,course:number):Coating{
  const dry=b.dry,ice=b.ice,bed=b.asphalt
  const a=Math.min(d,2*b.v-d),s=b.family*.741
  const grain=.046*Math.sin(5.75*course+s)+.022*Math.cos(7.92*x+.86*d-s)
  const lead=bell(a/4.36),door=bell((d-2.117)/1.521)
  const shoulder=bell((d-sideDoor)/1.393)*Math.max(0,Math.min(1,x+.87))
  const wash=lead*(.51+.27*Math.cos(x*4.1+.77*a)+.24*Math.sin(2.471*x+3.4*a))
  const drift=.071*Math.sin(s+.73*d)+door*.239+shoulder*.584
  const pass=bell((x+.897-drift)/1.527)+bell((x-.842-drift)/1.284)
  const turn=pass+.73*door+.94*shoulder
  const rim=bell((Math.abs(x)-2.733)/.682)
  const ash=(dry?.19:ice?.04:.102)*rim*(.32+.68*lead)
  const q=1+grain+ash-(dry?.087:ice?.051:.123)*turn-(dry?.046:ice?.056:.273)*wash
  const ch=(i:number)=>Math.round((bed[0]>>i&255)*q)
  const color=ch(16)<<16|ch(8)<<8|ch(0)
  return [color,Math.min(.91,bed[1]-.122*turn+ash*.54-(dry?.041:ice?.065:.248)*wash),bed[2]]
}

// The entire top is a tessellated wearing course. Resilient transverse
// seals follow the casting lengths. Their ends stop at the continuous
// perimeter channels. No transparent road decals or floating overlays.
function panels(b:Yard,x0:number,x1:number,offset:number){
  const {v,t,fine}=b,n=Math.max(2,Math.ceil((x1-x0)/(fine?.458:1.073)))
  const joints=[.197]
  const step=b.dry?3.11:b.ice?5.257:4.154
  for(let a=1.573+offset;a<2*v-1.681;a+=step)joints.push(a)
  joints.push(2*v-.184)
  const joint=fine?(b.ice?.022:.031):.047
  const seam=b.ice?worn:b.dry?iron:seal
  const line=(m:Coating,from:number,to:number)=>{
    const p=(x:number,d:number):V=>[x,surface,v-d]
    t.face([p(x0,from),p(x1,from),p(x1,to),p(x0,to)],m,Y)
  }
  line(b.dry?oxide:worn,0,.071)
  line(iron,.071,.14)
  line(steel,.14,joints[0])
  for(let i=1;i<joints.length;i++){
    const d0=joints[i-1],d1=joints[i]-joint
    const rows=fine&&(d0<8.6||d1>2*v-4)?Math.ceil((d1-d0)/.741):1
    for(let j=0;j<=rows;j++){
      const d=d0+(d1-d0)*j/rows
      for(let k=0;k<=n;k++){
        const x=x0+(x1-x0)*k/n
        const id=t.vertex([x,surface,v-d],Y,wear(b,x,d,i+offset))
        if(j&&k){
          const a=id-n-2
          t.idx.push(a,id-1,id,a,id,a+1)
        }
      }
    }
    line(seam,d1,joints[i])
  }
  line(iron,2*v-.184,2*v-.081)
  line(b.dry?oxide:worn,2*v-.081,2*v)
}

// Galvanised slotted drain. Both grooves are genuinely recessed.
// The narrowest shoe crossing encounters a 12 mm slot, 6 mm deep,
// with a full metal land between slots and a tied plate at each end.
function gutter(b:Yard,s:number){
  const {v,fine,ice,dry,t}=b
  const end=2*v,far=3.38,axis=2.991,half=.111
  const profile: [number,number,Coating][]=[
    [-half,.039,iron],[-.092,.039,worn],[-.048,.039,seal],[-.045,.033,seal],
    [-.039,.033,iron],[-.036,.039,dry?oxide:steel],[.036,.039,seal],
    [.039,.033,seal],[.045,.033,iron],[.048,.039,worn],[.092,.039,iron],[half,.039,iron]
  ]
  const p=(x:number,d:number,h=surface):V=>[s*x,h,v-d]
  const area=(m:Coating,x:number,z:number,l:number,r:number)=>
    t.face([p(x,l),p(z,l),p(z,r),p(x,r)],m,Y)
  const pad=ice?5.08:dry?2.473:3.759
  const ranges=ice?[[.221,pad],[end-2.669,end-.256]]:
    dry?[[.374,pad]]:[[.264,pad],[end-1.924,end-.336]]
  let previous=0
  for(const [l,r] of ranges){
    area(worn,edge,far,previous,previous+.099)
    area(b.asphalt,edge,far,previous+.099,l)
    area(b.asphalt,edge,axis-half,l,r)
    area(dry?oxide:iron,axis+half,far,l,r)
    for(let i=1;i<profile.length;i++){
      const [x,h,m]=profile[i-1],[u,k]=profile[i]
      t.face([p(axis+x,l,h),p(axis+u,l,k),p(axis+u,r,k),p(axis+x,r,h)],m,
        [s*(h-k),u-x,0])
      if(k===surface&&h===surface)continue
      for(const d of [l,r]){
        const q=[p(axis+x,d),p(axis+u,d)]
        if(k!==surface)q.push(p(axis+u,d,k))
        if(h!==surface)q.push(p(axis+x,d,h))
        t.face(q,iron,d===l?rear:Z)
      }
    }
    if(fine){
      const n=Math.max(2,Math.ceil((r-l)/.983))
      for(let j=0;j<=n;j++){
        const d=l+.047+(r-l-.094)*j/n
        b.box(j===0||j===n?worn:steel,s*axis,.037,v-d,.257,.009,.059)
        if(j===0||j===n)for(const sign of sides){
          const x=s*axis+sign*.083
          t.pipe(nickel,[x,.04,v-d],[x,.042,v-d],.017,6)
        }
      }
    }
    previous=r
  }
  area(b.asphalt,edge,far,previous,end-.098)
  area(worn,edge,far,end-.098,end)
}

export function wearingCourse(b:Yard){
  const {v,t}=b
  const x=b.ice?.027:b.dry?.782:-.143,w=b.ice?.031:.021
  const point=(x:number,y:number,z:number):V=>[x,y,z]
  // Retain the floor sides and underside on the survey slab. Nothing
  // projects onto the pavement or through the shop or service jambs.
  const l=-3.38,r=3.38
  t.face([[l,0,v],[r,0,v],[r,0,-v],[l,0,-v]],b.earth,down)
  for(const s of sides){
    const a=s*3.38,z=s*v
    t.face([[a,0,v],[a,0,-v],[a,surface,-v],[a,surface,v]],b.asphalt,[s,0,0])
    t.face([[l,0,z],[r,0,z],[r,surface,z],[l,surface,z]],iron,[0,0,s])
    gutter(b,s)
  }
  panels(b,-edge,x-w,0)
  panels(b,x+w,edge,b.dry?.539:b.ice?0:1.731)
  t.face([point(x-w,surface,v),point(x+w,surface,v),
    point(x+w,surface,-v),point(x-w,surface,-v)],b.ice?steel:iron,Y)
}
