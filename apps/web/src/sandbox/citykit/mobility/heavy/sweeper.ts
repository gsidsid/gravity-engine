import { type V, X, Y, Z } from '../../../vessel/geometry'
import { type Car, alloy, iron, sides, steel, seal, tyre } from '../../../urban/fleet/schedule'
import { formedTube } from '../../../port/metalwork'
import { scan } from '../../../motorpool/shop'
import { amber, end, flank, grit, handle, hydraulic, insert, pin, rivet, shell, top, vent } from './form'

// Each brush and its swing link lie between the leading and trailing
// steering cones. The vacuum shoe rides just clear of the cutting edge.
function broom(b:Car,s:number){
  const {t,mid,fine}=b
  const x=.818*s,z=.081*s,n=fine?32:mid?18:12
  const p:V=[x,0,z]
  t.turn(tyre,p,[[.018,0],[.018,.236],[.192,.179],[.192,0]],n,[Y,Z,X])
  t.turn(b.accent,p,[[.166,0],[.166,.173],[.177,.197],[.219,.197],[.245,.176],[.245,0]],n,[Y,Z,X])
  t.pipe(steel,[x,.222,z],[x,.397,z],.092,mid?14:8)
  t.beam(iron,[x,.316,z],[s*.31,.574,z+.124],.099,.114,mid?.015:0)
  if(mid){
    // Separate return cylinder and quick-release hydraulic pin.
    t.pipe(alloy,[x,.371,z],[s*.397,.682,z-.171],.022,10)
    t.pipe(hydraulic,[s*.664,.485,z-.051],[s*.298,.743,z-.211],.042,10)
    t.pipe(rivet,[x-.09,.317,z],[x+.09,.317,z],.039,10)
    const count=fine?31:14
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count
      const tip=(r:number,h:number,v:number):V=>[x+r*Math.sin(a+v),h,z+r*Math.cos(a+v)]
      t.beam(i%7?iron:grit,tip(.237,.017,.044),tip(.176,.178,0),.019,fine?.017:.032)
    }
    if(fine)for(let i=0;i<6;i++){
      const a=Math.PI*i/3
      pin(b,[x+.136*Math.sin(a),.245,z+.136*Math.cos(a)],top,.014)
    }
  }
  const path:V[]=[
    [s*.514,1.246,-.261],[s*.864,1.246,-.261],[s*.864,.697,-.261],
    [s*.669,.417,-.198],[s*.42,.146,-.198],
  ]
  formedTube(t,seal,path,.074,.101,mid?12:7)
  if(mid) {
    const pitch=fine?.023:.062
    for(let j=0;j<(fine?15:6);j++){
      const h=.796+j*pitch
      t.pipe(j===0||j===(fine?14:5)?steel:iron,[s*.864,h,-.261],[s*.864,h+.012,-.261],.081,10)
    }
  }
}

export function sweeper(b:Car){
  const {t,mid,fine,theme}=b
  const rear=end(-1)
  t.box(iron,[0,.147,-.199],[1.187,.133,.221],mid?.026:0)
  t.box(seal,[0,.081,-.174],[1.216,.089,.048])
  t.box(steel,[0,.266,-.18],[.401,.262,.184],mid?.021:0)
  for(const s of sides)broom(b,s)

  // A tilted discharge door closes the rear of a taper-bottomed
  // hopper. Hydraulic lift ears straddle it. The two side pressings
  // are separate from the bolted circular dust separator up top.
  shell(b,b.ink,[
    [-1.937,.683,1.036,1.816,.148,.201],
    [-1.742,.846,.906,2.007,.211,.234],
    [-1.462,.869,.889,2.117,.229,.281],
    [-.603,.869,.889,2.117,.229,.281],
    [-.321,.793,.918,1.996,.188,.2],
    [-.123,.579,1.067,1.695,.134,.137],
  ],[0,0,0],undefined,[iron,steel,b.ink,b.ink,b.accent,b.ink,b.ink,steel])
  t.box(iron,[0,.874,-1.077],[1.028,.161,1.054],mid?.034:0)
  insert(b,iron,[0,1.435,-1.979],rear,1.22,.678,.108,.125,.029)
  insert(b,b.livery,[0,1.453,-1.991],rear,1.098,.506,.089,.046,.012)
  handle(b,[0,1.326,-2.002],rear,.458,.094)
  if(mid)for(let j=-2;j<=2;j++){
    const x=j*.148
    t.beam(j%2?iron:amber,[x-.059,1.482,-1.997],[x+.059,1.6,-1.997],.064,.018)
  }
  for(const s of sides){
    const f=flank(s)
    t.pipe(steel,[s*.697,1.022,-1.675],[s*.591,1.772,-1.901],.032,mid?12:8)
    t.pipe(hydraulic,[s*.734,.935,-1.642],[s*.646,1.431,-1.799],.066,mid?14:8)
    const exposed=s===1
    if(exposed)vent(b,[s*.903,1.48,-1.051],f,.741,.513,8)
    else {
      insert(b,iron,[s*.894,1.488,-1.063],f,.719,.543,.082,.057,.012)
      insert(b,b.accent,[s*.91,1.476,-1.067],f,.653,.442,.059,.029,.008)
      if(mid)handle(b,[s*.921,1.552,-1.071],f,.243,.067)
    }
    t.beam(iron,[s*.823,1.173,-.595],[s*.586,2.134,-.738],.055,.081)
    if(!mid)continue
    for(const h of [-1.411,-.711]) {
      t.beam(steel,[s*.842,1.697,h],[s*.581,2.119,h],.054,.038)
      t.pipe(rivet,[s*.542,2.104,h],[s*.542,2.14,h],.05,10)
    }
  }
  // Badlands has an extra cyclonic intake. Frost has an enclosed
  // throat with a de-icing baffle. Alpine drains through an open comb.
  if(theme==='badlands'){
    t.turn(grit,[0,0,-1.065],[[2.089,0],[2.089,.419],[2.155,.438],[2.19,.39],[2.213,.39],[2.213,0]],mid?24:12,[Y,Z,X])
    t.pipe(steel,[0,2.207,-1.065],[0,2.254,-1.065],.308,mid?24:12)
  } else if(theme==='ice'){
    insert(b,seal,[0,2.155,-1.065],top,.928,.804,.143,.087,.019)
    for(const s of sides)insert(b,b.livery,[s*.22,2.169,-1.065],top,.393,.706,.085,.037,.011)
  } else vent(b,[0,2.149,-1.059],top,.87,.744,9)

  // Raised service light with the moving-fleet scan circuit.
  t.box(iron,[.023,2.196,.914],[1.105,.117,.284],mid?.031:0)
  t.box(amber,[.023,2.283,.914],[1.051,.103,.239],mid?.018:0)
  for(const s of sides) {
    const z=.914+.122*s
    b.rig.strip([-.452,2.281,z],[.502,2.281,z],[0,0,s],.059,scan)
    t.box(alloy,[.023,2.283,z-.016*s],[.967,.075,.021])
    for(const q of sides)t.box(iron,[.025+.473*q,2.281,z-.005*s],[.021,.086,.023])
  }
  if(fine)for(const s of sides)pin(b,[s*.387,2.335,.913],top,.015)
}
