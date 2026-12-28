import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V, Coating } from '../../vessel/geometry'
import { merchant, type Merchant } from './shops'
import { signature, impression } from './lettering'
import { ovenSign } from './bakeSigns'
import { datum, finishes, edgeWear } from './paint'

const steel=metal.satin(0x626660),brass=metal.turned(0xb88a58)
const gum=metal.elastic(0x1c1f1b),joint=metal.satin(0x403e37)
const pair=[-1,1]

// The bakery leases two roof sockets. A reused angle spans them, with
// a short hand-painted field, an independent grain device and two short
// removable hangers. Empty space under the angle opens onto the ovens.
export function bakery(g:Works,theme:PortTheme,lod:number){
  const t=g.g,n:V=[0,0,1]
  const m=merchant(theme,'DAY BREAD'),{field,bead,wall,letter,leaf}=finishes(m)
  if(theme!=='alpine')return ovenSign(g,m,lod)
  const at=datum([-1.823,2.438,1.017],n)
  const box=(p:Coating,x:number,y:number,z:number,w:number,h:number,d:number)=>
    t.box(p,at(x,y,z),[w,h,d])
  const fine=lod===2,cap=.514
  const run=impression(m,3.393,cap,'name')
  const width=run.width+.416,x=.274,h=.636
  box(joint,0,.213,-.096,4.787,.109,.129)
  box(bead,0,.282,-.081,4.281,.052,.118)
  for(const s of pair){
    const stud=s*5.628*.379
    box(steel,stud,.19,-.102,.193,.183,.126)
    if(fine)t.pipe(brass,at(stud,.169,-.043),at(stud,.169,-.023),.031,9)
    const a=x+s*(width*.5-.091)
    box(brass,a,.109,-.097,.077,.403,.108)
  }
  box(field,x,-.009,-.033,width-.09,h,.081)
  for(const s of pair){
    const a=x+s*(width*.5-.052)
    t.pipe(bead,at(a,-.339,-.036),at(a,.316,-.036),.048,lod?12:6)
    if(fine)t.pipe(steel,at(a,-.288,-.036),at(a,-.253,-.036),.053,10)
  }
  if(fine)edgeWear(t,m,(a,b,c)=>at(x+a,b,c),n,width-.243,-.295,.0075)
  const u=x-width*.5-.433
  box(wall,u,.023,-.069,.624,.578,.097)
  box(field,u,-.027,-.031,.571,.597,.067)
  box(brass,u,.284,-.056,.687,.043,.129)
  box(gum,u,.231,-.097,.186,.133,.121)
  signature(g,m,at(u,-.021,.032),.482,.491,.034,lod,'seal',n,leaf)
  signature(g,m,at(x,-.008,.034),3.393,cap,.039,lod,'name',n,letter)
}

// The marker rides over the footway on a return into the overhead
// angle. The two cheeks are folded in plan at 45 degrees. Both aims
// clear the jamb, even on the recessed end bays of a through-passage.
export function flag(g:Works,m:Merchant,x:number,y:number,top:number){
  const t=g.g
  const {field,bead,wall,leaf,letter}=finishes(m)
  const cloth=m.device==='warp'||m.device==='leaf'||m.device==='page'
  const round=m.device==='press'||m.device==='seal'||m.device==='dial'||m.device==='beam'
  const steelwork=(p:Coating,v:number,z:number,a:number,b:number,c:number)=>
    t.box(p,[x,y+v,z],[a,b,c])
  const shank=top-y
  steelwork(joint,(shank+.039)*.5,-.918,.153,shank-.039,.173)
  steelwork(wall,.148,-.779,.211,.326,.494)
  steelwork(steel,.284,-.618,.117,.173,.707)
  steelwork(joint,-.128,-.567,.166,.312,.558)
  const h=cloth?.416:round?.381:.338
  const front:V=[x,y,-.129]
  t.pipe(bead,[x,y-h-.009,front[2]],[x,y+h+.009,front[2]],.041,10)
  // A shallow triangular header and foot are one continuous casting.
  // Include the rear return, otherwise daylight leaks in at grazing angles.
  const VERT:V=[0,1,0]
  const rim=(offset:number):V[]=>[[x-.597,y+offset,-.739],[x,y+offset,-.116],[x+.597,y+offset,-.739]]
  for(const s of pair){
    const cap=rim(s*h),under=rim(s*(h-.042))
    const up:V=[0,s,0]
    t.face(cap,bead,up)
    t.face(under,wall,[0,-s,0])
    for(let k=0;k<3;k++){
      const i=(k+1)%3
      t.face([cap[k],cap[i],under[i],under[k]],bead,k===2?[0,0,-1]:[k?1:-1,0,1])
    }
  }
  steelwork(wall,0,-.726,1.137,2*h-.049,.061)
  for(const s of pair){
    const k=Math.SQRT1_2,n:V=[s*k,0,k],u:V=[k,0,-s*k]
    const at=datum([x+s*.306,y,-.425],n)
    const face=(mat:Coating,v:number,d:number,w:number,height:number,depth:number)=>
      t.box(mat,at(0,v,d),[w,height,depth],0,[u,VERT,n])
    face(wall,0,-.006,.799,2*h-.033,.05)
    if(round){
      t.pipe(bead,at(0,0,.012),at(0,0,.062),.343,32)
      t.pipe(field,at(0,0,.049),at(0,0,.081),.312,32)
      signature(g,m,at(0,0,.095),.439,.439,.02,1,'seal',n,letter)
    }else if(cloth){
      face(field,-.008,.019,.662,.682,.029)
      for(const a of pair)t.pipe(bead,at(-.369,a*.351,.037),at(.369,a*.351,.037),.029,10)
      signature(g,m,at(0,0,.049),.529,.527,.022,1,'seal',n,leaf)
    }else{
      face(field,0,.025,.748,.541,.039)
      face(bead,-.261,.051,.617,.034,.024)
      signature(g,m,at(0,0,.072),.611,.398,.034,1,m.cut==='hire'?'name':'seal',n)
    }
  }
}
