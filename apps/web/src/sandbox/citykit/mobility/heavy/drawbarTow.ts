import type { V } from '../../../vessel/geometry'
import { type Car, iron, seal, steel, sides } from '../../../urban/fleet/schedule'
import { press } from '../motor/pressingDie'
import { formed } from './drawbarForm'
import { flank, grit, hydraulic, oil, pin, top } from './form'

// Traction power bay. The removable upper cover rolls down into a
// replaceable seal below the grille. Keep the plenum flat between the
// handholds and the filter so all three climates use the same hardpoints.
export function plant(b:Car){
  const {t,fine,theme}=b
  formed(b,b.accent,[
    [.688,.249,1.084,1.41,.064,.062,.711],
    [.803,.327,1.034,1.534,.071,.117,.717],
    [.958,.378,1.011,1.591,.073,.111,.711],
    [2.431,.378,1.011,1.591,.073,.111,.711],
    [2.646,.356,1.027,1.565,.065,.109,.706],
    [2.753,.337,1.037,1.516,.06,.095,.711],
    [2.894,.304,1.056,1.428,.048,.072,.712],
    [2.994,.271,1.084,1.351,.039,.048,.711],
  ],[0,0,0],1,grit,b.ink)
  // Double folded sill. An unpainted deflector stands a little proud of
  // the main door, in line with the two leg stays.
  formed(b,hydraulic,[
    [.966,.022,1.064,1.115,.011,.013,1.068],
    [1.11,.034,1.057,1.127,.013,.017,1.074],
    [2.353,.034,1.057,1.127,.013,.017,1.074],
    [2.588,.024,1.069,1.107,.013,.012,1.04],
  ])
  for(const z of [1.043,2.391]){
    t.box(iron,[1.079,1.284,z],[.064,.347,.078],.009)
    t.pipe(steel,[1.084,1.392,z],[1.125,1.392,z],.027,9)
    if(fine)pin(b,[1.125,1.392,z],flank(1),.014,oil)
  }
  if(!fine)return
  // Different intake terminations on each plant. Below the guard is a
  // cleanable strainer for dust, a heated lid for ice, or a water drain.
  if(theme==='badlands'){
    const point:V=[.711,0,1.292]
    t.turn(oil,point,[[1.837,.168],[1.842,.215],[1.858,.225],[1.869,.211]],18,top)
    t.turn(steel,point,[[1.914,.117],[1.931,.109],[1.931,.033],[1.923,.023]],16,top)
    pin(b,[.711,1.931,1.292],top,.026)
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      pin(b,[.711+.196*Math.cos(a),1.922,1.292+.196*Math.sin(a)],top,.012)
    }
  }else if(theme==='ice'){
    for(const z of [1.2,2.146]){
      t.box(iron,[.539,1.626,z],[.116,.066,.102],.011)
      t.pipe(hydraulic,[.469,1.645,z],[.61,1.645,z],.032,10)
      pin(b,[.555,1.677,z],top,.013)
    }
  }else{
    for(const z of [1.344,2.011]){
      t.box(hydraulic,[.706,1.801,z],[.104,.062,.073],.008)
      t.pipe(steel,[.644,1.815,z],[.772,1.815,z],.021,8)
    }
  }
}

// Battery sled with a stiff rolled edge and a recessed centre. The
// removable door and its seal share a flange. The original latch rods,
// terminal cover and isolator are horizontal datums on that centre.
export function chargeCover(b:Car,s:number) {
  formed(b,iron,[
    [-.294,.261,.39,.814,.051,.036,s*.75],
    [-.235,.303,.346,.856,.074,.058,s*.75],
    [-.181,.327,.325,.876,.083,.064,s*.75],
    [1.168,.327,.325,.876,.083,.064,s*.75],
    [1.241,.297,.362,.864,.062,.061,s*.75],
    [1.311,.231,.442,.839,.044,.055,s*.75],
  ])
  const land=(x:number,p:number)=>{
    const w=.608-p,h=.207-p,r=.074-p
    const pt=(u:number,v:number):V=>[s*x,v+.612,.525-s*u]
    const side=(q:number)=>[pt(q*(w-r),-h),pt(q*(w-r*.261),-h+r*.278),
      pt(q*w,-h+r),pt(q*w,h-r),pt(q*(w-r*.261),h-r*.278),pt(q*(w-r),h)]
    const row=side(-1).concat(side(1).reverse())
    row.push(row[0])
    return row
  }
  const rows=[land(1.051,0),land(1.083,0),land(1.091,.011),land(1.093,.018),
    land(1.107,.027),land(1.109,.039),land(1.101,.054)]
  press(b,seal,rows.slice(0,3),1)
  press(b,steel,rows.slice(2,4),1)
  press(b,b.ink,rows.slice(3),1)
  b.t.face(rows.at(-1)!.slice(0,-1),b.ink,[s,0,0])
  if(b.fine){
    // Twin drain slots in the heel and a pull the operator can reach
    // with the ladder in place. No bar across the rungs.
    for(const z of [.22,.437,.654])
      b.t.box(oil,[s*1.102,.491,z],[.009,.023,.142],.003)
    for(const z of [.193,.636])
      b.t.box(hydraulic,[s*1.111,.729,z],[.028,.066,.031],.005)
    b.t.beam(steel,[s*1.123,.737,.182],[s*1.123,.737,.647],.02,.023,.004)
  }
}
