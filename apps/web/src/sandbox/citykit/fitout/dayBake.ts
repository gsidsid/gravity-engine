import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { inscription } from '../letterpress/cast'

// Shelters 1 and 3 use the same 2.49 m deep pavement rack. The customer
// stands along +Z. Keep the counter furniture behind its drip edge.
const frame=metal.carbon(0x344047), boot=metal.elastic(0x161a1c)
const glass=metal.glass(0x0b1a22), rail=metal.satin(0x808581)
const bronze=metal.turned(0x987450)
const steel=metal.turned(0xa8a79a), jaw=metal.carbon(0x4e5553)
const warm=metal.optic(0xe2bb7d), go=metal.optic(0x81ab97)
const porcelain=metal.ceramic(0xd6d3bd), paper=metal.grit(0xd4cba8)
const oxide=metal.enamel(0x823f30), tan=metal.grit(0xb48555)
const weave=metal.cord(0x654630), seam=metal.elastic(0x39342f)
const tones=[0xaf653c,0xc78042,0xb78958,0x854326].map(metal.grit)
const pairs=[-1,1]

export function counterBench(g:Works, theme:PortTheme, lod:number) {
  const t=g.g,fine=lod===2,mid=lod>0,cold=theme==='ice',dry=theme==='badlands'
  const shell=metal.enamel(cold?0x9ca9a5:dry?0x8d5b42:0x32615b)
  const line=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
    t.box(m,[x,y,z],[w,h,d],fine?r:0)
  const mark=(word:string,x:number,y:number,z:number,w:number,h:number,m:Coating)=>
    inscription(g,word,[x,y,z+.0017],w,h,m,true,true,0,theme)
  const cap=(x:number,y:number,z:number,r=.013)=>{
    t.pipe(steel,[x,y,z-.009],[x,y,z+.007],r,8)
    t.pipe(frame,[x,y,z+.004],[x,y,z+.009],r*.43,6)
  }
  return {g,t,cold,dry,fine,mid,shell,line,mark,cap}
}
type Bench=ReturnType<typeof counterBench>

// Baked stock seated on the rack. The shallow scoring and cut edges
// are part of the profile and remain visible below the heater louvre.
function loaf(b:Bench,x:number,y:number,z:number,i:number) {
  const {t,fine,mid}=b
  const r=.122+(i*3%5)*.004, m=tones[i%4]
  const a=y+.78*r
  const band=fine?16:mid?10:6
  const at=(u:number,v:number,w:number):V=>[x+u,a+v,z+w]
  t.turn(m,at(0,0,0),[
    [-.188,0],[-.188,.39*r],[-.158,.825*r],[-.083,r],
    [.074,r],[.159,.823*r],[.188,.387*r],[.188,0],
  ],band,[X,Y,Z])
  if(!mid)return
  // Diagonal cuts enter the crust at both ends. Stagger each run.
  for(let j=-1;j<=1;j++){
    const u=j*.087+(i%2?.008:-.004)
    const k=j===0?1:.916
    const p=(k0:number,h:number,d:number)=>at(u+k0,k*r*h,k*r*d)
    t.beam(paper,p(-.027,.273,.909),p(.003,.753,.651),.016,.017)
    if(fine)t.beam(tan,p(.002,.744,.64),p(.025,.968,.118),.014,.024)
  }
}

function tinLoaf(b:Bench,x:number,y:number,z:number,i:number) {
  const {t,fine,mid,line}=b
  // A removable fibre cuff covers the middle of a long rye loaf. The
  // soft end folds into its own seam and the date tab holds it closed.
  t.loft(tones[i%2?3:0],[
    [-.181,.087,.091,.035],[-.137,.123,.132,.042],
    [.132,.122,.132,.037],[.181,.09,.104,.045],
  ],[x,y+.114,z])
  line(i%2?paper:porcelain,x,y+.116,z,.148,.252,.279,.012)
  if(mid){
    line(i%2?oxide:frame,x,y+.181,z+.14,.148,.033,.011)
    line(weave,x,y+.097,z+.141,.094,.038,.009)
    if(fine) {
      line(rail,x+.036,y+.24,z,.013,.008,.217)
      for(let k=0;k<3;k++)line(boot,x-.029+.018*k,y+.053,z+.14,.008,.029,.006)
    }
  }
}

function rounds(b:Bench,x:number,y:number,z:number,i:number) {
  const {t,fine,mid,line}=b
  // The dust-market oven serves folded stacks on shallow ceramic plates.
  const at:V=[x,y,z]
  const n=fine?18:mid?12:8
  t.turn(oxide,at,[[-.007,0],[-.007,.15],[.018,.182],[.037,.18],[.027,.152],[.027,0]],n,[Y,Z,X])
  const count=mid?3+i%2:2
  for(let k=0;k<count;k++){
    const u=x+.009*((i+k)%3-1),v=y+.025+k*.05
    t.turn(tones[(i+k)%3],[u,v,z],
      [[-.004,0],[-.004,.115],[.012,.157],[.033,.153],[.055,.107],[.055,0]],n,[Y,Z,X])
  }
  if(fine)line(paper,x,y+.025+count*.05,z,.063,.018,.293,.005)
}

// All case positions are keyed to the existing counter at 1.029 m.
// Stock and the equipment behind it must remain visible with opaque
// city glass. Use a real open return with two low rails and a hood.
function hotShelf(b:Bench) {
  const {t,line,cold,dry,fine,mid,mark,cap,shell}=b
  const x=-2.727
  line(frame,x,1.084,.759,4.227,.127,.682,.018)
  line(boot,x,1.333,.471,4.006,.389,.067)
  line(shell,x,1.702,.769,4.244,.125,.658,.014)
  line(rail,x,1.757,.756,4.289,.039,.719,.006)
  line(warm,x,1.64,1.053,3.973,.032,.049)
  line(steel,x,1.667,1.111,4.192,.042,.045)
  const stock=cold?tinLoaf:dry?rounds:loaf
  for(const side of pairs){
    const u=x+side*2.051
    line(rail,u,1.384,.77,.113,.578,.683,.014)
    line(frame,u,1.385,1.103,.087,.494,.061)
    if(fine)for(const v of [1.212,1.574])cap(u,v,1.131)
    if(mid)t.pipe(steel,[x-2.071,1.327+side*.129,1.121],[x+2.071,1.327+side*.129,1.121],.013,8)
  }
  // Three trays, independent latches. Keep a narrow reveal between trays.
  for(let j=-1;j<=1;j++){
    const u=x+j*1.325
    line(steel,u,1.156,.782,1.294,.034,.569,.005)
    line(j===0?rail:frame,u,1.103,1.107,1.206,.096,.089,.009)
    line(boot,u,1.103,1.147,.386,.042,.031)
    for(let k=-1;k<=1;k++){
      if(j===1&&k===0&&!cold)continue
      stock(b,u+.417*k,1.171,.796,j*3+k+4)
    }
    if(mid){
      line(boot,u,1.709,1.103,1.176,.095,.019)
      if(fine)for(const s of pairs)cap(u+s*.531,1.709,1.111,.01)
      const kind=(cold?['RYE','SALT','MALT']:dry?['OVEN','WHEAT','CORN']:['SPELT','OAT','RYE'])[j+1]
      mark(kind,u,1.708,1.1125,.851,.064,porcelain)
    }
  }
}

// Pivoting screen, cashless tap reader, thermal receipt roll and bag rail.
function scale(b:Bench) {
  const {line,cap,t,fine,mid,shell,mark,cold,dry}=b
  const x=1.684
  line(frame,x,1.103,.754,1.549,.162,.605,.019)
  line(rail,x,1.174,.741,1.495,.066,.536,.013)
  line(shell,x+.307,1.425,.739,.438,.512,.379,.032)
  line(steel,x-.334,1.275,.745,.697,.148,.513,.019)
  line(boot,x-.344,1.35,.741,.664,.047,.443)
  line(porcelain,x-.345,1.383,.737,.751,.053,.464,.016)
  line(frame,x+.298,1.584,.865,.664,.39,.198,.018)
  line(glass,x+.299,1.578,.954,.579,.288,.057,.008)
  line(boot,x+.298,1.298,.928,.366,.127,.084,.009)
  line(rail,x+.302,1.299,.975,.294,.028,.019)
  line(go,x+.287,1.427,.974,.534,.011,.024)
  if(!mid)return
  const tag=cold?'HOLD':dry?'TARE':'NET'
  mark(tag,x+.286,1.615,.9825,.329,.092,go)
  for(let j=0;j<3;j++)line(j===0?warm:rail,x+.185+j*.108,1.522,.978,.069,.016,.021)
  t.pipe(steel,[x-.402,1.257,.993],[x-.402,1.257,1.04],.052,fine?14:8)
  t.pipe(boot,[x-.402,1.257,1.037],[x-.402,1.257,1.05],.037,fine?14:8)
  if(!fine)return
  for(let j=0;j<4;j++)line(j===3?oxide:frame,x-.205+j*.056,1.259,1.008,.036,.042,.029)
  for(const s of pairs)cap(x+s*.689,1.108,1.054)
  line(paper,x+.303,1.281,1.013,.177,.008,.09)
  line(paper,x+.303,1.25,1.054,.177,.067,.008)
  line(seam,x+.311,1.255,1.058,.113,.012,.004)
}

// Cup magazine with a sprung jaw, a second short stack and the pick-up
// mat on a removable draining tray. The case door swings clear on the left.
function cups(b: Bench) {
  const { line, t, fine, mid, cold, dry, shell } = b
  const x = .142
  line(steel,x,1.059,.746,1.129,.076,.509,.016)
  line(boot,x,1.095,.763,1.07,.035,.456)
  line(shell,x-.266,1.356,.61,.418,.535,.157,.026)
  line(jaw,x-.266,1.63,.71,.46,.064,.376,.013)
  const n = fine ? 16 : mid ? 10 : 6
  for(let j=0;j<3;j++){
    const a=x+[-.261,.049,.333][j], z=.814-j*.036
    const layers=mid ? (j===0?5:j===1?3:1) : 1
    t.turn([cold?porcelain:paper,dry?oxide:porcelain,frame][j],[a,1.104,z],[
      [0,0],[0,.072],[.017,.081],[.166,.104],[.18,.109],[.184,.093],[.026,.065],[.026,0],
    ],n,[Y,Z,X])
    if(!mid)continue
    for(let k=1;k<layers;k++) {
      t.turn(k%2?paper:porcelain,[a,1.253+.023*k,z],[
        [-.011,.089],[.025,.103],[.037,.11],[.044,.097],[-.011,.085],
      ],n,[Y,Z,X])
    }
    if(j===2) {
      t.pipe(boot,[a,1.279,z],[a,1.301,z],.111,n)
      if(fine)line(steel,a-.02,1.301,z+.059,.084,.012,.025,.004)
    }
  }
  if(mid){
    for(const s of pairs){
      const a=x-.26+s*.151
      t.pipe(rail,[a,1.107,.844],[a,1.637,.844],.016,8)
    }
    line(frame,x-.265,1.631,.899,.298,.038,.026)
  }
}

// The front is the service side of the warmed rack. Drop-out filter,
// two service leaves and a separately isolated drawer under the till.
export function dayBake(g:Works, theme:PortTheme, lod:number) {
  const b=counterBench(g,theme,lod),{line,fine,mid,cap,cold,dry,shell}=b
  hotShelf(b)
  scale(b)
  cups(b)
  const datum=-1.368
  line(boot,datum,.533,1.103,7.968,.442,.092)
  line(steel,datum,.336,1.142,8.016,.062,.051)
  for(let k=0;k<5;k++){
    const x=datum+(k-2)*1.577
    const slot=k===(dry?1:cold?3:0)
    const face=slot?frame:k===4?jaw:shell
    line(face,x,.554,1.148,1.54,.37,.053,.008)
    if(!mid)continue
    if(slot) {
      line(boot,x,.558,1.171,1.312,.278,.026)
      for(let j=0;j<(dry?10:5);j++) {
        if(dry)line(rail,x+(j-4.5)*.123,.557,1.182,.054,.229,.025)
        else line(rail,x,.461+j*.049,1.185,1.201,.023,.029)
      }
    }else{
      line(boot,x,.659,1.167,.486,.069,.051)
      line(k===4?bronze:steel,x,.67,1.192,.427,.027,.028,.005)
      if(fine)for(const s of pairs){
        cap(x+.675*s,.426,1.173)
        line(rail,x+s*.493,.382,1.166,.19,.041,.054,.005)
      }
    }
  }
}
