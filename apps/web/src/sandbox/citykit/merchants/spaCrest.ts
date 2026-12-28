import { metal } from '../../port/metalwork'
import { type Bench, pair, edge, zinc, soot, diffuser } from '../tenants/workbench'
import { impression, signature } from './lettering'
import { diecut } from './diecut'
import type { Merchant } from './shops'

const brass=metal.satin(0xb97c3f),dark=metal.carbon(0x17342e)
const patina=metal.grit(0x386759),bronze=metal.turned(0xe1a458)
const terracotta=metal.grit(0x923d28),indigo=metal.grit(0x113438)
const green=metal.enamel(0x377770),black=metal.grit(0x121918)
const lime=metal.grit(0xd2b680),steam=metal.optic(0x275a52)

export function spaCrest(b:Bench,m:Merchant){
  const {at,g,t,box,bolt,lod,fine,view,wear}=b
  const [n]=view
  if(!b.ice&&!b.dry){
    // Aven. Foundry seal locked into the left-hand cleanout of the
    // mineral manifold. The outer nut is worn bright around its edge.
    const x=-1.154,y=.032
    const profiles=lod?fine?44:28:16
    t.turn(patina,at(x,y,0),[[-.019,0],[-.019,.454],[.011,.491],[.054,.491],[.061,.455],[.061,0]],profiles,view)
    t.turn(brass,at(x,y,0),[[.052,0],[.052,.468],[.067,.472],[.083,.469],[.087,.42],[.087,0]],profiles,view)
    t.pipe(dark,at(x,y,.079),at(x,y,.098),.409,profiles)
    t.pipe(steam,at(x,y,.095),at(x,y,.102),.377,profiles)
    if(fine)for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI*.25
      bolt(x+.438*Math.sin(a),y+.438*Math.cos(a),.087,.017)
    }
    signature(g,m,at(x,y,.143),.673,.669,.05,lod,'seal',n,bronze)
    // Copper runs discharge at the side of the staggered heater bank.
    for(let i=0;i<3;i++){
      const v=.249-i*.218,u=.072+.197*i
      t.pipe(i===1?patina:brass,at(-.782,v,.046),at(u+.113,v,.046),.048,lod?14:8)
      box(dark,u,v,.04,.167,.173,.108)
      if(lod)t.pipe(bronze,at(-.49,v,.046),at(-.422,v,.046),.059,12)
    }
    box(soot,-.45,.038,.009,.096,.661,.054)
    for(let j=0;j<10;j++){
      const u=.161+.152*j
      const h=.351+.059*j
      box(j%4===2?patina:green,u,.039,.021,.116,h,.11)
      if(lod)box(brass,u,.023-h*.5,.052,.119,.041,.098)
      if(fine)wear(u,.016+h*.5,.076,.094,.114,3,j+.4)
    }
    return
  }
  if(b.ice){
    // Four fired pressings, fitted individually to the heating rail.
    // Each cradle follows the actual cut of its own letter, including
    // counters. Leave air around the down tubes at the extreme right.
    const x=-.422,y=.082
    const w=2.206,h=.537
    const {p,scale}=impression(m,w,h,'name')
    const tiles=[metal.ceramic(0x175552),metal.enamel(0x279478),
      metal.ceramic(0x243f42),metal.ceramic(0x306d61)]
    box(zinc,x,y+.319,.016,2.468,.134,.074)
    diffuser(b,x,y+.372,.047,2.241,metal.optic(0x4c9189))
    const spans=p.sorts.map(({origin,form})=>{
      const xj=form[1].filter((_,j)=>j%2===0)
      return [x+(origin+Math.min(...xj))*scale,x+(origin+Math.max(...xj))*scale]
    })
    for(const [i,[left,right]] of spans.entries()){
      const lo=i?(spans[i-1][1]+left)*.5+.009:left-.073
      const hi=i+1<spans.length?(right+spans[i+1][0])*.5-.009:right+.073
      const u=(lo+hi)*.5,a=hi-lo
      const down=[.465,.372,.525,.423][i]
      box(tiles[i],u,y+(.344-down)*.5,.013,a,.344+down,.082)
      box(dark,u,y-down+.032,.046,a-.022,.024,.023)
      if(lod){
        box(edge,u,y+.332,.057,a*.469,.047,.027)
        bolt(u,y-down+.084,.054,.013)
      }
    }
    signature(g,m,at(x,y,.093),w,h,.055,lod,'name',n,metal.turned(0xc2ddce))
    for(let i=0;i<3;i++){
      const u=.904+.253*i
      box(soot,u,.104,.017,.198,.771,.089)
      t.pipe(i===0?patina:zinc,at(u,-.351,.046),at(u,.557,.046),.079,lod?14:8)
      for(const s of pair)t.pipe(i===1?edge:dark,at(u,.094+s*.353-.034,.046),
        at(u,.094+s*.353+.033,.046),.096,lod?14:8)
    }
    return
  }
  // Tala. The old diagonal stripe survives on the lime wash, beyond
  // the calligrapher's new stroke. Tubes are concealed behind faience.
  diecut(b,lime,terracotta,.013,-.009,
    [-1.743,.39,-1.516,-.371,1.195,-.399,1.37,.382,1.164,.472,-1.112,.485])
  diecut(b,terracotta,indigo,.024,-.005,
    [-1.807,.469,-1.571,-.411,-1.241,-.436,-1.486,.468])
  diecut(b,indigo,black,.03,-.006,[-1.381,.417,-1.156,-.408,-1.106,-.414,-1.312,.428])
  signature(g,m,at(.035,.068,.021),2.131,.581,.013,lod,'name',n,indigo)
  if(fine){
    wear(-.066,.413,.013,2.328,.06,20,11.7)
    wear(-.004,-.289,.013,2.121,.083,13,2.8)
    wear(-1.567,.403,.024,.132,.117,4,.71)
  }
  for(let j=0;j<3;j++)for(let i=0;i<2;i++){
    const u=1.408+.281*i,y=.346-.296*j
    box((i+j)%3===1?green:j===1?terracotta:dark,u,y,.014,.262,.269,.07)
    if(lod)diecut(b,(i+j)%2?lime:brass,terracotta,.054,.044,
      [u-.093,y,u,y+.094,u+.093,y,u,y-.094])
  }
}
