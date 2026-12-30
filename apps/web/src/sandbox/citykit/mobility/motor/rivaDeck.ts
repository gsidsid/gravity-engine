import type { V } from '../../../vessel/geometry'
import { type Car, sides, seal, iron, steel } from '../../../urban/fleet/schedule'
import { press } from './pressingDie'

// The two wheel towers and the centre lid share the same tool. The
// inner draw turns down into a 5.6 mm water channel. Its outer flange
// rises over the tyre and runs out on the top land of the lamp panel.
// All heights are measured from the road, independent of headlamp aim.
type Section=[z:number,lid:number,crown:number,ridge:number,peak:number,
  side:number,shoulder:number,sweep:number]
const sections:Section[]=[
  [1.182,.672,.833,.771,.835,.823,.815,-.019],
  [1.212,.676,.869,.779,.86,.855,.814,-.017],
  [1.244,.681,.874,.788,.872,.914,.79,-.012],
  [1.252,.682,.881,.789,.874,.918,.79,-.011],
  [1.312,.686,.888,.795,.885,.932,.794,-.006],
  [1.474,.688,.894,.802,.901,.938,.802,0],
  [1.609,.683,.89,.803,.899,.938,.8,.003],
  [1.74,.674,.879,.801,.886,.936,.791,.006],
  [1.905,.656,.857,.794,.861,.926,.765,.013],
  [2.061,.636,.827,.784,.831,.925,.749,.025],
  [2.195,.618,.797,.771,.799,.932,.741,.049],
  [2.283,.606,.772,.762,.768,.927,.735,.079],
  [2.33,.599,.757,.749,.75,.91,.727,.096],
  [2.351,.596,.75,.743,.741,.9,.719,.101],
  [2.364,.595,.743,.74,.734,.893,.714,.104],
  [2.373,.594,.735,.737,.724,.888,.709,.106],
  [2.369,.593,.72,.735,.708,.883,.706,.105],
]
const road=[0,2,3,5,7,8,9,10,11,12,14,15,16].map(i=>sections[i])
const far=[0,3,5,8,10,12,14,16].map(i=>sections[i])

function draw(s:number,[z,w,h,r,y,l,e,turn]:Section):V[]{
  // Carry the shoulder over the outside reflector before turning it
  // back to the arch. A cubic keeps the centre tangent straight up
  // to the lid break and reserves the tightest turn for the outer lip.
  const setback=.018*Math.max(0,(z-1.3)/1.073)
  const p=(x:number,v:number):V=>{
    const a=Math.min(1,x/w),b=Math.max(0,(x-w)/(l-w))
    return [s*x,v,z-setback*a*a-turn*b*b*b]
  }
  const drop=.011+.004*Math.min(1,(2.373-z)/.35)
  const g=h-drop
  const outer=(u:number,v:number)=>p(r+(l-r)*u,y+(e-y)*v)
  return [
    p(0,h),p(.435*w,h-.0018),p(.728*w,h-.006),
    p(.916*w,g+.0036),p(w-.012,g+.0013),p(w-.0044,g-.0004),
    p(w-.0028,g-.0041),p(w+.0028,g-.0041),p(w+.0046,g-.0006),
    p(w+.013,g+.001),p(w+(r-w)*.56,g+.59*(y-g)),p(r,y),
    outer(.394,.067),outer(.726,.302),outer(.92,.611),
    outer(.99,.863),p(l,e),[s*(l-.014),e-.019,z-setback-turn],
  ]
}

export function rivaDeck(b:Car){
  const {fine,mid,t,ink}=b
  for(const s of sides){
    const skin=(fine?sections:mid?road:far).map(r=>draw(s,r))
    if(!mid){
      // Keep the fender crown and the leading return at traffic range.
      press(b,ink,skin.map(r=>[r[0],r[5],r[11],r[14],r[17]]),s)
      continue
    }
    const rows=fine?skin:skin.map(r=>[r[0],r[2],r[4],r[6],r[7],r[9],
      r[11],r[13],r[15],r[17]])
    const edge=fine?6:3,cowl=fine?2:1
    press(b,seal,rows.slice(0,cowl+1),s,0,edge)
    press(b,ink,rows.slice(cowl),s,0,edge)
    press(b,seal,rows,s,edge,edge+1)
    press(b,ink,rows,s,edge+1)
    if(!fine)continue
    // Washer jets live inside the plenum behind the bonnet seal.
    // Their paired nozzles point up the actual windscreen rake.
    const jet=(x:number,y:number,z:number):V=>[s*x,y,z]
    const x=.341
    t.pipe(iron,jet(x,.856,1.234),jet(x,.88,1.22),.013,10)
    for(const d of [-.005,.005]){
      t.pipe(steel,jet(x+d,.876,1.223),jet(x+d,.883,1.217),.0034,6)
    }
  }
}

// The luggage opening turns the corner in plan. Sweep the ridge and
// shoulder independently of that curve so the highlight reaches the
// foot of the backlight and dies into the rear door below the glass.
export function rivaQuarter(b:Car,s:number,lid:V[]){
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const edge=b.mid?lid.map(([x,y,z]):V=>[x+s*.006,y-.003,z+.001]):lid
  if(b.mid)press(b,seal,[lid,edge],-s)
  const draw=(a:V,r:number,h:number,z:number,w:number,d:number,t:number)=>{
    const [x,y,u]=a
    const inner=(f:number,k:number)=>p(x*s+(r-x*s)*f,y+(h-y)*k,u+(z-u)*f)
    const outer=(f:number,k:number)=>p(r+(w-r)*f,h+(d-h)*k,z+(t-z)*f)
    return [a,inner(.094,.31),inner(.417,.729),p(r,h,z),outer(.488,.096),
      outer(.81,.336),outer(.968,.698),p(w,d,t),p(w-.013,d-.023,t)]
  }
  const rows=[
    // The toe at the end of the lip turns just inside the pressed
    // rear panel at the 814 mm station. Lift it again towards the
    // wing, following the plan of the apron round the light bank.
    draw(edge[5],.719,.879,-2.384,.814,.822,-2.285),
    draw(edge[6],.741,.894,-2.367,.856,.827,-2.252),
    draw(edge[7],.77,.906,-2.336,.88,.833,-2.219),
    draw(edge[8],.802,.917,-2.254,.918,.84,-2.177),
    draw(edge[9],.826,.922,-2.103,.932,.837,-2.094),
    draw(edge[10],.828,.92,-2.058,.934,.838,-2.05),
    draw(p(.732,.886,-2.022),.832,.917,-2.012,.938,.839,-2.005),
    draw(p(.783,.874,-1.906),.84,.904,-1.9,.944,.836,-1.892),
    draw(p(.801,.86,-1.723),.851,.892,-1.717,.952,.824,-1.715),
    draw(p(.803,.847,-1.512),.852,.875,-1.509,.952,.809,-1.507),
    draw(p(.806,.836,-1.383),.843,.858,-1.38,.946,.797,-1.376),
    draw(p(.815,.827,-1.317),.837,.841,-1.317,.914,.789,-1.317),
  ]
  if(!b.mid){
    press(b,b.ink,[0,2,3,4,5,7,9,11].map(i=>{
      const q=rows[i]
      return [q[0],q[3],q[5],q[8]]
    }),s)
    return
  }
  const surface=b.fine?rows:rows.map(q=>[q[0],q[2],q[3],q[5],q[7],q[8]])
  press(b,b.ink,surface,s)
  // Share every vertex of the six bends at the lid shut. A separate
  // flat end plate would intersect the lip where it turns back on itself.
  const hem=surface[0],base=hem[0]
  const turn=[[0,0],[-.006,-.002],[-.014,-.001],
    [-.023,.006],[-.036,.024],[-.061,.072]]
  const roll=turn.map(([h,d],i)=>{
    const a=edge[5-i]
    return hem.map(([x,y,z],j):V=>{
      if(!j)return a
      const span=Math.abs(x-base[0])
      const k=Math.min(1,span/.063)
      const fade=Math.min(1,Math.max(0,(span-.039)/.078))
      const depth=k*(1-.56*fade*fade*(3-2*fade))
      return [x,y+(a[1]-base[1])*(1-k)+h*depth,z+(a[2]-base[2])*(1-k)+d*depth]
    })
  })
  press(b,b.ink,roll,-s)
}
