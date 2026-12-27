/** Tip skip. The fork tubes and their two trestles stay with the truck.
 * The pan rotates on outboard trunnions once the rear pawl is released. */
import { type V, type Axes, X, Y, add, along, mul, sub } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, line, gasket } from '../stock.ts'
import {
  type XY, aft, bearing, bolt, braid, bronzePatina, chevrons, clip, iron,
  number, pinhead, rotated, scuff, side, spot, stamp, table, tag, tone, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, patch, repair, rust, salt, seam } from '../aging.ts'
import { basalt, hem, membrane } from '../skins.ts'

function trestles(a:Stock) {
  const {g,m,fine,cut,frost,dust}=a,n=fine?20:8
  for(const s of signs) {
    const b=side(s),hub:V=[s*.921,.597,.104]
    for(const j of signs) {
      const foot:V=[s*.979,.227,j*.446]
      g.box(iron,[s*.88,.221,j*.446],[.347,.106,.137],cut*.52)
      g.beam(m.frame,foot,[s*.982,.598,.104],.102,j<0?.094:.083,cut*.44)
      if(fine){
        g.box(m.trim,foot,[.112,.158,.118],.009)
        bolt(a,add(foot,[s*.055,0,0]),b,.028)
        seam(a,[s*.812,.274,j*.446],[s*.934,.274,j*.446],.007)
      }
    }
    g.band(iron,hub,-.089,.131,.089,0,0,n,b)
    g.band(frost?m.inlay:m.trim,hub,.019,.142,.149,.073,fine?.013:0,n,b)
    if(fine) {
      bearing(a,spot(hub,b,0,0,.14),b,.102,iron)
      for(let i=0;i<5;i++)pinhead(a,spot(hub,b,.122*Math.cos(i*1.257),.122*Math.sin(i*1.257),.142),b,.014)
      bleed(a,[s*.924,.756,-.199],b,.141,.271,m.inlay,frost?salt:dust?rust:carbon)
    }
    // The back brace bears on the heel. The release rod is on the left.
    g.beam(m.frame,[.781*s,.224,-.451],[.739*s,.441,-.573],.078,.091,cut*.4)
  }
  const end:V=[-.736,.497,-.602]
  g.pipe(iron,end,[.758,.497,-.602],.039,n)
  g.beam(m.trim,end,[-.709,.754,-.741],.066,.082,cut*.5)
  g.pipe(gasket,[-.713,.707,-.721],[-.705,.862,-.795],.048,n)
  if(fine){
    for(const j of signs){
      g.box(iron,[j*.579,.477,-.58],[.142,.199,.114],.013)
      bolt(a,[j*.579,.421,-.637],aft,.022)
    }
    g.band(m.accent,[-.706,.833,-.781],-.019,.019,.058,.027,.004,8,along(end,[-.705,.862,-.795]))
  }
}

/** Raised spill back, sprung edge strips and a dented pile of slab ends.
 * Each broken face has its own cleavage plane and embedded bar ends. */
function spalls(a:Stock) {
  const {g,m,fine}=a
  for(let j=0;j<3;j++)g.box(j===1?basalt:repair,[.016*j,.444+.131*j,.042-.033*j],
    [.174,1.575-.083*j,.964-.057*j],.051,rotated(table,.031*j))
  for(const s of signs){
    const c:V=[.633*s,1.243,-.662]
    g.beam(m.frame,[.571*s,.412,-.571],c,.091,.092)
    g.beam(m.trim,c,[.663*s,1.442,-.688],.077,.082)
    if(fine)bolt(a,[.632*s,1.212,-.702],aft,.023)
  }
  for(let j=0;j<3;j++)g.box(j===2?m.trim:iron,[0,1.27+.078*j,-.679],[1.589,.044,.047])
  // A few large pieces determine the silhouette at both distances.
  for(let j=0;j<13;j++) {
    const col=j%3,row=Math.floor(j/3)
    const x=j===12?-.054:(col-1)*.478+.059*Math.cos(5*j)
    const h=[.943,.846,.911,1.071,1.142,1.018,1.088,1.202,1.011,1.275,1.351,1.281,1.397][j]
    const z=[.303,-.145,-.312,.031,-.051][row]+.048*Math.sin(j*3)
    const q:V=[x,h,z],base=rotated(table,j*.719)
    const pitch=.33*Math.sin(j*1.831),sn=Math.sin(pitch),cs=Math.cos(pitch)
    const axis:Axes=[add(mul(base[0],cs),mul(base[2],sn)),base[1],add(mul(base[2],cs),mul(base[0],-sn))]
    const stone=tone(j%3===0?basalt:salt,carbon,.091*(j%6))
    const r=.228+.041*Math.sin(j*1.61)
    // Crushed corners and broken ends. The top cap tapers away from
    // the split, leaving room for the exposed reinforcement.
    const d=j<6?.296:.233,k=.105+.078*Math.cos(j*1.14)
    g.loft(stone,[[-d,r,.194,.041,-.076,.041],[-d*.35,r+.053,.209,k],
      [-.021,r*.93,.144,.074,.029,.043],[0,r*.83,.123,.061,.036,.046]],q,axis)
    if(!fine)continue
    if(j%3!==1) {
      for(let k=0;k<3;k++){
        const p=spot(q,axis,.073*(k-1),.055*Math.sin(j+k),.007+k*.002)
        stamp(a,k===1?repair:basalt,p,axis,clip(.057+k*.004,.043,.011),.024,.004)
      }
    }else{
      const start=spot(q,axis,-.13,-.016,-.042)
      line(a,rust,[start,add(start,[.03,.127,.014]),add(start,[.133,.148,.041])],.015,.042)
      g.pipe(bluing,spot(q,axis,-.075,.041,-.064),spot(q,axis,.011,.184,.076),.011,7)
    }
  }
}

/** Thermal lid. The rolled leaves rest on long side seals, pivot on the
 * rear spindle and are dogged down independently at the discharge edge. */
function hood(a:Stock) {
  const {g,m,fine,cut}=a,n=fine?18:8
  const warp=(u:number,v:number):V=>[(u-.5)*1.936,1.172+.319*Math.sin(Math.PI*v),-.651+1.471*v]
  membrane(a,warp,Y,2,n,.054,m.panel)
  for(const u of [.024,.261,.671,.975])hem(a,k=>warp(u,k),n,.032,zinc)
  g.pipe(iron,[-.994,1.151,-.643],[.994,1.151,-.643],.058,n)
  for(const s of signs){
    const b=side(s),anchor:V=[.948*s,1.079,-.611]
    g.box(m.frame,[.867*s,1.119,.089],[.121,.128,1.556],cut*.72)
    stamp(a,m.inlay,anchor,b,clip(.219,.276,.055),.122,.012)
    g.band(m.trim,anchor,.003,.049,.075,.037,0,n,b)
    const pawl:V=[.63*s,1.108,.832]
    g.box(iron,pawl,[.097,.256,.101],cut)
    g.pipe(zinc,pawl,[.654*s,.993,.929],.039,n)
    const cheek:V=[.958*s,.923,.01]
    stamp(a,m.panel,cheek,b,clip(1.238,.274,.075),.058,.019)
    line(a,m.inlay,[[.853*s,.44,-.571],[.959*s,.858,-.48],[.959*s,.858,.522]],.026,.12)
    if(!fine)continue
    bolt(a,add(pawl,[0,0,.051]),front,.024)
    for(let j=-3;j<=3;j++)pinhead(a,spot(cheek,b,.171*j,.082),b,.016)
    line(a,bronzePatina,[[.961*s,.891,-.413],[.969*s,.982,-.401],[.949*s,.982,.391]],.011,.042)
    g.band(zinc,[s*.597,1.151,-.643],-.136,.131,.086,.052,.009,n)
    bleed(a,spot(cheek,b,.507,.072),b,.065,.173,m.panel,salt)
  }
  g.box(m.inlay,[0,1.071,.824],[1.744,.167,.076],cut)
  if(fine)tag(a,[0,1.071,.866],front,.271,'lift')
}

/** A low open throat allows long cut-offs to slide out. The tall rear rack
 * retains the damaged joists. A cinch bears across the top of the load. */
function scrap(a:Stock) {
  const {g,m,fine,cut}=a
  for(const s of signs){
    const x=.878*s
    line(a,iron,[[x,.736,-.546],[x,1.457,-.714],[x,1.183,.344],[x,.74,.529]],.041,.087)
    for(let j=0;j<5;j++)g.pipe(j%2?rust:bluing,[x,.76,-.476+j*.208],[x,1.415-j*.051,-.549+j*.208],.023,7)
    g.beam(m.trim,[x,1.445,-.696],[x,.799,.243],.061,.042)
    g.box(m.frame,[x,.888,-.501],[.164,.241,.126],cut)
    if(fine)bolt(a,[.96*s,.925,-.502],side(s),.026)
  }
  for(let j=0;j<3;j++)g.pipe(j===2?m.trim:iron,[-.877,1.011+j*.194,-.613-.044*j],[.877,1.011+j*.194,-.613-.044*j],.033,8)
  for(let j=0;j<7;j++) {
    const x=(j%4-1.5)*.361+(j>3?.096:0),y=j<4?.502:.799
    const start:V=[x-.059,y+(j>3?.379:.233)+.007*j,-.467],end:V=[x+.024+.096*Math.sin(j*2),y+.069*Math.cos(3*j),.55+.124*Math.sin(7*j)]
    const axis=along(start,end),length=Math.hypot(...sub(start,end)),center=mul(add(start,end),.5)
    g.box(j===2?rust:iron,center,[length,.307,.047],cut*.53,axis)
    for(const s of signs)g.box(j===4?bluing:m.tread,spot(center,axis,.141*s,0),[length+.019,.037,.254],cut*.44,axis)
    if(fine){
      g.pipe(rust,spot(end,axis,-.139,-.11),spot(end,axis,-.139,.116),.008,6)
      g.pipe(bitumen,spot(end,axis,.137,-.117),spot(end,axis,.137,.106),.009,6)
    }
  }
  for(let j=0;j<3;j++){
    const from:V=[-.699,1.164+.036*j,-.157+j*.094],to:V=[.685,.917+.086*j,.441-j*.111]
    const length=Math.hypot(...sub(to,from))
    g.band(j===1?bluing:rust,from,0,length,.052,.036,fine?.004:0,fine?12:7,along(from,to))
  }
  braid(a,[[-.879,.931,-.392],[-.601,1.347,-.443],[.304,1.362,-.432],[.88,.93,-.461]],.023,bitumen,7)
}

export function bucket(a:Stock) {
  const {g,m,fine,cut,frost,dust}=a
  const rear=frost?1.129:dust?.947:1.261,lip=frost?.991:dust?.698:.802
  const back=frost?-.636:dust?-.601:-.662
  const shape:XY[]=[[-.501,.3],[.517,.3],[.944,lip],[frost?.807:dust?.317:-.054,rear],[back,rear]]
  g.box(m.tread,[0,.309,.015],[1.789,.104,1.141],cut)
  for(const s of signs){
    const b=side(s),x=.924*s
    stamp(a,m.inlay,[x,0,0],b,shape.map(([z,y])=>[-s*z,y]),.087,.014)
    for(let j=2;j<=3;j++){
      const rail=(k:number):V=>[.883*s,shape[k][1],shape[k][0]]
      g.beam(j===3?m.frame:m.trim,rail(j),rail(j+1),.072,j===3?.118:.129,cut*.51)
    }
    if(!frost){
      g.beam(iron,[x,.311,-.457],[x,rear,-.527],.093,.064,cut*.47)
      if(fine)patch(a,[x,dust?.649:.903,-.341],b,.177,.128,dust?rust:repair)
    }
  }
  const throat:V=[0,lip,.936],base:V=[0,.332,.508]
  g.beam(iron,base,throat,.079,1.784,cut)
  g.beam(m.frame,[0,.336,-.5],[0,rear,back],.076,1.796,cut)
  g.box(m.trim,throat,[1.963,.087,.136],cut*.43)
  g.box(m.trim,[0,rear,back],[1.941,.084,.119],cut*.46)
  trestles(a)
  if(frost)hood(a)
  else if(dust)scrap(a)
  else spalls(a)
  const axis=along(base,throat)
  for(let k=-2;k<=2;k++) {
    const offset=add([k*.354,0,0],mul(axis[1],-.046))
    g.beam(k===1?rust:m.frame,add(add(base,offset),mul(axis[0],.027)),add(add(throat,offset),mul(axis[0],-.021)),.074,.09,cut*.39)
    if(fine)bolt(a,[k*.354,lip,1.004],front,.023)
  }
  if(fine){
    chevrons(a,[-.532,lip,1.006],front,.228,.056,5,m.accent)
    number(a,'A32',[.531,lip,1.004],front,.055)
    for(const s of signs) {
      g.beam(m.trim,[.517*s,.362,-.533],[.517*s,rear,back-.047],.063,.084,.008)
      seam(a,[.172*s,lip+.044,.925],[.298*s,lip+.044,.925],.009)
    }
    const wall=along([0,.336,-.5],[0,rear,back])
    const scar=add([.218,(.336+rear)*.5,(back-.5)*.5],mul(wall[1],-.038))
    patch(a,scar,[mul(wall[1],-1),mul(X,-1),wall[0]],.271,.147,scuff)
  }
}
