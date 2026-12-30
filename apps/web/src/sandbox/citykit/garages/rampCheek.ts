import { metal } from '../../port/metalwork'
import { rampHalf, rampX } from './plan'
import { type Yard, iron, nickel, ochre, seal, sides, steel } from './yard'

const zinc=metal.satin(0x96998e),skid=metal.grit(0x515757)
const red=metal.enamel(0xa34c2d),coal=metal.elastic(0x202321)

// The approach is level up to the first point of vertical curvature.
// Size the sacrificial side liners from the actual local road datum.
// Vertical service joints and top rail stay plumb and level.
function liners(b:Yard,edge:number){
  const {box,v,t,fine,ice,dry}=b
  const n=ice?3:dry?5:4,step=7.631/n
  const top=4.337
  const finish=dry?b.frame:ice?zinc:b.earth
  for(let i=0;i<n;i++){
    const d=2.706+(i+.5)*step,z=v-d
    const floor=b.run(z),h=top-floor-1.139
    box(iron,edge+.041,top-h*.5,z,.143,h,step-.026)
    box(finish,edge+.114,top-h*.5-.007,z,.118,h-.125,step-.088)
    if(!fine)continue
    // A return at each opening protects cables behind the replacement
    // shield. The worn rub surface is separate from the concrete wall.
    box(skid,edge+.162,floor+1.519,z,.092,.451,step-.18)
    box(steel,edge+.201,floor+1.531,z,.068,.172,step-.246)
    const p=z+.5*step-.116
    box(b.frame,edge+.179,top-h*.5,p,.101,h-.156,.103)
    for(const y of [floor+1.832,3.977]){
      t.pipe(steel,[edge+.205,y,p],[edge+.249,y,p],.044,6)
    }
    if(i===0||i===n-1){
      box(b.paint,edge+.176,3.328,z,.103,.883,step*.51)
      box(seal,edge+.221,3.346,z,.052,.727,step*.418)
      for(let j=0;j<5;j++)box(steel,edge+.246,3.114+j*.106,z,.04,.045,step*.372)
    }
  }
  // Scuppers face the high side of the slope. A clipped duct follows
  // the lintel over the wall lining, never across the vehicle route.
  box(b.frame,edge+.077,top+.189,v-6.507,.303,.468,7.781)
  if(!fine)return
  t.pipe(zinc,[edge+.233,4.425,v-10.222],[edge+.233,4.425,v-2.633],.078,10)
  for(let j=0;j<3;j++)box(iron,edge+.186,4.447,v-3.093-j*3.159,.273,.219,.102)
}

export function rampCheek(b:Yard){
  const {box,v,fine,ice,dry,t}=b
  liners(b,rampX-rampHalf)
  // Deep reveal behind the fully parked shutter. The cross member sits
  // above its existing lower seal and picks up the side jambs.
  const w=2*rampHalf
  box(iron,rampX,4.562,v-1.838,w+.042,.428,1.022)
  box(b.frame,rampX,4.381,v-2.37,w+.186,.302,.279)
  for(const s of sides){
    const x=rampX+s*3.53
    box(b.frame,x,2.424,v-2.127,.283,4.192,1.221)
    box(ice?b.skin:dry?red:zinc,x-s*.124,2.826,v-2.16,.094,2.603,.842)
    box(skid,x-s*.014,.217,v-2.18,.294,.39,.862)
    box(iron,x-s*.065,.823,v-2.109,.356,1.021,1.204)
    box(ochre,x-s*.091,1.225,v-1.51,.339,.162,.104)
    if(!fine)continue
    box(nickel,x-s*.166,2.817,v-1.816,.046,2.42,.112)
    box(iron,x-s*.189,2.906,v-2.144,.077,1.813,.443)
    for(const y of [2.234,3.518]){
      box(steel,x-s*.211,y,v-2.163,.063,.192,.418)
      t.pipe(seal,[x-s*.216,y,v-2.148],[x-s*.275,y,v-2.148],.065,8)
    }
    // Flush reflectors return the same side colours as the fixed gate
    // signals. The casing adds no light source or active sign surface.
    box(s>0?b.paint:red,x-s*.253,1.024,v-1.859,.062,.128,.531)
  }
  if(!fine)return
  const runs=ice?2:dry?5:3
  for(let i=0;i<runs;i++){
    const z=v-1.449-(i+.5)*.779/runs
    box(ice?b.skin:dry?b.earth:steel,rampX,4.336,z,w-.489,.148,.475/runs)
  }
  for(const s of sides){
    const x=rampX+s*1.557
    box(seal,x,4.374,v-2.291,1.696,.269,.227)
    box(zinc,x,4.263,v-2.254,1.284,.12,.227)
    for(const d of sides)box(iron,x+.436*d,4.209,v-2.258,.286,.08,.137)
  }
}
