import { add, X, Y, Z, type Shell, type V } from '../../../vessel/geometry'
import { formedTube, metal, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import { alloy, carbon, front, sides, socketHead, steel, strand, tau, vertical } from '../form.ts'
import { cast } from '../mineral.ts'
import { scuff, weld, weep } from '../wear.ts'
import {
  axle, black, boot, chevron, east, face, glass, iron, jacket, nickel,
  pin, pilot, plumb, salt, screws, tie, x,
} from './machine.ts'

const pine=metal.enamel(0x334642)
const moss=metal.grit(0x636962)
const led=metal.optic(0xe8983e)
const brake=metal.satin(0x845938)
const eye:V=[.11,2.207,-.004]

function counterweight(g:Shell,fine:boolean){
  // Rear maintenance hatch sits above the splash line. The broad flare
  // at the foot is a car-stop shoe independent of the replaceable pillar.
  const base:V=[x,0,-.036],n=fine?36:10
  g.loft(boot,[[0,.218,.221,.029],[.033,.225,.227,.03],[.067,.216,.222,.021]],base,vertical)
  g.loft(iron,[[.032,.221,.218,.031],[.053,.229,.224,.031],[.093,.225,.218,.044],[.14,.196,.191,.04]],base,vertical)
  cast(g,moss,[x,.446,.131],front,.377,.656,.339,fine,{ties:[2,4],batter:[.081,.042],lot:76})
  g.loft(pine,[
    [.682,.139,.149,.023],[.746,.168,.149,.027],
    [.788,.168,.138,.018],[.849,.139,.123,.022],[1.154,.145,.118,.027],[1.223,.092,.089,.014],
  ],base,vertical)
  // The clevis straddles the actuator. Pivot can be drawn from +X.
  for(const s of sides){
    const dx=s*.119
    g.loft(iron,[[1.086,.026,.083,.011],[1.17,.029,.117,.009],
      [1.298,.026,.111,.007],[1.373,.022,.071,.011],[1.397,.022,.038,.009]],
      add(base,[dx,0,0]),vertical)
    g.pipe(nickel,[x+s*.163,.073,.119],[x+s*.163,.146,.119],.018,n)
    if(fine)socketHead(g,[x+s*.163,.146,.119],Y,.012)
  }
  const strip:V=[x,.268,.134]
  g.box(iron,strip,[.364,.099,.031],.007)
  g.box(jacket,add(strip,[0,0,.016]),[.339,.067,.009],.003)
  const cover:V=[x,.562,.144]
  milled(g,black,cover,.198,.261,.036,.012,.005,fine?4:1)
  milled(g,pine,add(cover,[0,0,.019]),.177,.236,.012,.01,.003,fine?4:1)
  g.box(carbon,add(cover,[0,.044,.024]),[.105,.076,.012],.004)
  g.box(glass,add(cover,[0,.046,.032]),[.089,.057,.005],.002)
  g.band(iron,[x,.456,-.204],-.023,.03,.121,0,.006,n,front)
  g.band(pine,[x,.456,-.204],-.042,-.014,.09,0,.009,n,front)
  g.band(boot,[x,.456,-.204],-.048,-.031,.062,0,.003,n,front)
  if(!fine)return
  for(const s of sides){
    const u=x+s*.137
    for(let k=0;k<4;k++){
      const t=k*.018-.026
      const a:V=[u+s*(t-.007),.238,.1545],b:V=[u+s*(t+.008),.298,.1545]
      scuff(g,a,b,Z,.0045,43+k,steel)
    }
    const z=-.203
    socketHead(g,[x+.076*s,.457,z-.042],[0,0,-1],.009)
    socketHead(g,[x+.153*s,.268,.1545],Z,.008)
  }
  stamp(g,'B13',[x,.268,.1545],.038,salt,X,Y,.0014)
  weld(g,[x-.138,.3175,.143],[x+.091,.3175,.144],Y,.003)
  screws(g,add(cover,[0,0,.025]),.141,.201,.0055)
  weep(g,add(cover,[-.071,.1,.025]),[.006,-.133,0],Z,.018,102)
  for(let k=0;k<5;k++){
    const y=.491+.011*k
    g.beam(iron,[x-.051,y-.006,.171],[x+.049,y-.006,.171],.006,.011)
  }
  g.band(iron,cover,.023,.042,.016,0,.002,16,front)
  socketHead(g,add(cover,[0,0,.042]),Z,.008)
  // Passive inspection scale behind the smoked meter lens.
  for(let k=0;k<12;k++){
    const u=x-.034+k*.006
    g.box(k>9?jacket:steel,[u,.627,.1785],[.0014,k%3?.007:.013,.001])
  }
  g.pipe(pilot,[x-.021,.59,.178],[x+.019,.614,.178],.002,6)
  g.band(nickel,[x,.456,-.204],-.063,-.043,.027,0,.003,6,front)
  socketHead(g,[x,.456,-.267],[0,0,-1],.019)
}

function mast(g:Shell,fine:boolean){
  axle(g,.172,fine)
  const n=fine?24:8
  const crown:V=[-.154,2.441,-.018]
  // Parallel stainless stays form a fork over the back of the case.
  // A catenary service loop remains slack through the folding arc.
  for(const s of sides){
    const a:V=[x,1.297,pin[2]+s*.056],b:V=[-.273,1.921,-.011+s*.064]
    const q:V=add(crown,[0,0,s*.047])
    formedTube(g,pine,[a,b,[-.278,2.333,b[2]],q,[.119,2.514,q[2]]],.044,.091,n)
    const lug:V=[-.171,2.211,-.001+s*.063]
    g.pipe(iron,add(b,[0,.29,0]),lug,.035,n)
    g.band(iron,lug,-.041,.041,.061,0,.005,n,east)
    g.pipe(iron,[x-.014,1.673,a[2]],[.011,1.973,-.01+s*.074],.027,n)
    g.band(black,[-.245,1.589,a[2]],-.024,.028,.055,0,.006,n,plumb)
    if(fine){
      const y=2.224,z=b[2]
      g.band(alloy,[-.274,y,z],-.047,.045,.049,.037,.003,21,plumb)
      for(const t of sides)socketHead(g,[-.322,y+.03*t,z],[-1,0,0],.007)
      g.pipe(steel,[-.268,1.843,z],[-.103,1.839,z],.014,12)
      g.pipe(carbon,[-.137,1.818,z],[-.094,1.887,z],.033,10)
    }
  }
  const spine:V=[-.263,1.882,-.012]
  g.box(carbon,spine,[.112,.145,.246],.009)
  const cam:V=[-.264,1.883,.111]
  g.band(iron,cam,-.014,.021,.052,0,.006,n,front)
  g.band(nickel,cam,.016,.033,.037,0,.004,n,front)
  const path:V[]=[[x,1.079,-.108],[-.278,1.193,-.244],[-.298,1.41,-.262],[-.251,1.604,-.105],[-.267,1.89,-.077]]
  formedTube(g,tie,path,.019,.083,fine?16:7)
  if(!fine)return
  socketHead(g,add(cam,[0,0,.033]),Z,.014)
  const loop=Array.from({length:117},(_,i):V=>{
    const t=i/116,a=t*9*tau
    return [-.244-.015*t+.049*Math.cos(a),1.493+.208*t,.031+.049*Math.sin(a)]
  })
  strand(g,brake,loop,.0053,7)
  for(const y of [1.49,1.722]){
    g.band(boot,[-.245,y,.035],-.028,.029,.056,0,.003,n,plumb)
    g.band(steel,[-.245,y,.035],-.008,.008,.059,.05,.002,n,plumb)
  }
  formedTube(g,tie,[[-.266,1.801,-.04],[-.217,1.688,-.189],[.097,1.789,-.178],[.065,1.974,-.061]],.011,.068,10)
}

// Optical engine. Dark pockets remain visible between the live diodes.
// Alternate-depth masks are a physical cut-off for the opposing lane.
function optical(g:Shell,s:number,fine:boolean){
  const axes=face(s),n=fine?56:18
  const light=s>0?pilot:led
  const p=(u:number,v:number,d:number):V=>add(eye,[s*u,v,s*d])
  g.turn(pine,eye,[
    [.052,.24],[.069,.286],[.092,.291],[.118,.286],
    [.125,.267],[.128,.244],[.113,.224],[.102,.216],
  ],n,axes)
  g.band(boot,eye,.108,.128,.244,.215,.002,n,axes)
  g.band(glass,eye,.06,.122,.231,0,.007,n,axes)
  g.band(iron,eye,.104,.132,.257,.241,.004,n,axes)
  g.turn(black,eye,[
    [.123,.243],[.14,.245],[.217,.248],[.263,.248],
    [.264,.239],[.235,.236],[.13,.233],
  ],fine?36:10,axes,-.114,Math.PI+.114)
  for(const d of sides){
    const a=p(d*.239,-.028,.136)
    g.beam(steel,a,p(d*.24,-.028,.26),.014,.017)
    g.pipe(iron,p(d*.239,.018,.137),p(d*.24,-.029,.211),.009,fine?14:6)
  }
  if(!fine){
    chevron(g,p(-.079,0,.119),.157,.017,light,s)
    chevron(g,p(.088,0,.119),.157,.017,light,s)
    return
  }
  g.turn(nickel,eye,[[.251,.247],[.255,.25],[.261,.249],[.262,.245]],38,axes,-.11,Math.PI+.11)
  for(let k=0;k<16;k++){
    const t=tau*(k+.3)/16
    const at=p(.27*Math.cos(t),.27*Math.sin(t),.123)
    socketHead(g,at,axes[0],.008)
  }
  for(let i=-9;i<=9;i++)for(let j=-8;j<=8;j++){
    const u=.021*i,v=.021*j
    if(u*u+v*v>.202**2)continue
    const q=p(u,v,.122)
    const k=i+Math.abs(j)
    const active=Math.abs(j)<6&&((k>=-3&&k<=-1)||(k>=4&&k<=6))
    if(!active){
      g.band(boot,q,-.002,.002,.007,0,0,6,axes)
      continue
    }
    // Spun reflector and a convex lens, shielded by the end of the cup.
    g.turn(iron,q,[[-.002,.009],[.006,.009],[.007,.008],[.004,.0065],[0,.0065]],9,axes)
    g.turn(light,q,[[-.001,.006],[.004,.0068],[.009,.0054],[.011,0]],9,axes)
  }
  // Bronze detent and the louvre housing on each side of the visor.
  for(const d of sides){
    const y=-.011
    const a=p(.246*d,y,.182)
    g.pipe(steel,a,p(.258*d,y,.182),.021,14)
    socketHead(g,p(.258*d,y,.182),[s*d,0,0],.008)
    for(let i=0;i<4;i++){
      const z=.171+i*.02
      const q=p(.242*d,.021,z)
      g.beam(iron,q,p(.229*d,.095,z+.01),.007,.009)
    }
  }
}

export function rain(g:Shell,fine:boolean){
  counterweight(g,fine)
  mast(g,fine)
  const n=fine?56:18
  g.band(carbon,eye,-.085,.085,.276,0,.012,n,front)
  g.band(iron,eye,-.044,.044,.289,.266,.007,n,front)
  for(const s of sides)optical(g,s,fine)
  // Inverted work light under the housing and an independently hinged cap.
  const lamp:V=[.11,1.928,-.015]
  g.box(iron,lamp,[.227,.062,.128],.009)
  g.box(pilot,add(lamp,[0,-.032,0]),[.166,.012,.079],.004)
  g.box(iron,[.107,2.507,-.017],[.233,.079,.186],.009)
  g.box(black,[.112,2.548,-.017],[.202,.026,.158],.004)
  g.box(moss,[.107,2.567,-.017],[.231,.029,.176],.004)
  if(!fine)return
  for(const s of sides)for(const t of sides)socketHead(g,[.107+s*.087,2.5815,-.017+t*.064],Y,.009)
  // Shutter drive box. The front and back locking ears are safety wired.
  const rim:V=[.389,2.182,-.001]
  milled(g,black,rim,.099,.229,.254,.021,.006,3)
  milled(g,iron,add(rim,[.033,0,0]),.05,.186,.201,.016,.006,3)
  for(const s of sides){
    const side=add(rim,[s*.024,.077,.127])
    socketHead(g,side,Z,.009)
    weep(g,side,[-.003,-.09,0],Z,.013,s+18)
    for(const t of sides){
      const p=add(rim,[.058,.071*s,.067*t])
      socketHead(g,p,X,.0065)
    }
  }
  for(let j=0;j<6;j++){
    const y=2.127+j*.021
    g.pipe(iron,[.448,y,-.06],[.448,y,.066],.006,9)
  }
}
