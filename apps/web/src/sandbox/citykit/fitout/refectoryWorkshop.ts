import { type V } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, coal, flax, jade, nickel, olive, paper,
  rust, steel, tea, vertical, wine } from '../merchants/diningRoom'
import { type Room, gun, opal, pearl, slate, soffit, stool, taskbar, trestle } from './refectoryKit'

// The ferry uses a load-rated fairlead. Keep the throat of the sheave
// open. Eight solid webs are behind the rope groove, on the same spindle.
export function fairlead(r:Room,x:number){
  const {t,at,box,dry}=r
  box(coal,x,.141,1.097,3.816,.252,1.321)
  const a=x-.363
  for(const s of pair){
    box(steel,a+.724*s,.309,1.126,.278,.216,1.201)
    t.beam(dry?rust:tea,at(a+.723*s,.321,.963),at(a+.057*s,1.358,.962),.202,.234)
  }
  const axis=at(a,1.351,1.136)
  t.turn(steel,axis,[[-.145,.821],[-.119,.886],[-.036,.891],[.006,.811],
    [.123,.811],[.165,.891],[.228,.883],[.238,.69],[-.131,.693],[-.145,.821]],21,r.view)
  for(let i=0;i<8;i++){
    const k=i*Math.PI/4,c=Math.cos(k),s=Math.sin(k)
    t.beam(r.field,at(a+.147*c,1.351+.147*s,1.196),at(a+.784*c,1.351+.784*s,1.187),.107,.149)
  }
  t.pipe(gun,at(a,1.351,.843),at(a,1.351,1.412),.222,13)
  t.pipe(brass,at(a,1.351,1.367),at(a,1.351,1.506),.131,11)
  const p=x+1.134
  box(steel,p,1.194,.976,.651,1.968,.611)
  box(seal,p,1.659,1.281,.545,.797,.081)
  for(const s of pair)t.pipe(s===1?jade:rust,at(p,1.662+.194*s,1.301),at(p,1.662+.194*s,1.439),.141,10)
  box(nickel,p,2.19,1.076,.813,.121,.943)
  const rail=x-.297
  t.pipe(steel,at(rail,2.637,.406),at(rail,soffit,.406),.061,9)
  box(gun,rail,2.758,.722,4.051,.137,1.326)
  box(r.lamp,rail,2.669,1.217,3.269,.071,.209)
  r.light(rail,2.615,1.346,1.936,1.181)
}

// Test section of a large stop valve. The horizontal bore enters both
// flanges. A two-start stem carries the three-spoke handwheel above it.
export function valveTest(r:Room,x:number){
  const {box,t,at,field}=r
  const z=.943,a=x-.614
  box(gun,x,.164,z,4.614,.302,1.174)
  for(const s of pair){
    const u=a+s*1.103
    box(steel,u,.646,z,.171,.738,.675)
    box(nickel,u,.939,z,.426,.159,.854)
    t.pipe(steel,at(a+s*.407,1.217,z),at(a+s*1.457,1.217,z),.268,11)
    t.pipe(rust,at(a+s*1.319,1.217,z),at(a+s*1.442,1.217,z),.462,13)
    t.pipe(coal,at(a+s*.718,1.217,z),at(a+s*.881,1.217,z),.392,13)
  }
  t.turn(field,at(a,0,z),[[.697,0],[.711,.362],[.893,.474],[1.353,.527],
    [1.616,.399],[1.664,.298],[1.693,0]],15,vertical)
  t.pipe(nickel,at(a,1.634,z),at(a,1.786,z),.388,12)
  t.pipe(brass,at(a,1.737,z),at(a,2.41,z),.086,10)
  for(const s of pair){
    t.beam(steel,at(a+.287*s,1.74,z),at(a+.116*s,2.093,z),.088,.115)
  }
  box(gun,a,2.111,z,.327,.109,.197)
  t.turn(rust,at(a,2.373,z),[[0,.416],[.081,.422],[.083,.362],[.001,.367],[0,.416]],17,vertical)
  for(let i=0;i<3;i++){
    const k=i*2.0944,c=Math.cos(k),s=Math.sin(k)
    t.pipe(rust,at(a+.052*c,2.398,z+.052*s),at(a+.386*c,2.414,z+.386*s),.033,7)
  }
  const u=x+1.553
  box(tea,u,1.157,.641,.802,1.752,.949)
  box(steel,u,1.486,1.103,.718,.638,.132)
  t.pipe(seal,at(u,1.524,1.122),at(u,1.524,1.193),.247,14)
  t.pipe(pearl,at(u,1.524,1.17),at(u,1.524,1.216),.192,12)
  box(rust,u-.071,1.558,1.217,.18,.029,.012)
  t.pipe(steel,at(u,2.033,.609),at(u,soffit,.609),.062,8)
  taskbar(r,x,1.498,3.403,2.75,true)
}

// The drill slides on a machined column. A motor and two-speed belt
// housing sit behind the feed swivel instead of a second showroom desk.
export function pillarDrill(r:Room,x:number){
  const {box,t,at,ice}=r
  const a=x-.354
  box(r.field,a,.128,.891,1.753,.226,1.188)
  box(slate,a,.243,.937,1.309,.053,1.036)
  t.pipe(steel,at(a,.219,.724),at(a,2.458,.724),.123,12)
  for(const y of [.843,1.989])t.pipe(gun,at(a,y,.724),at(a,y+.139,.724),.176,12)
  box(steel,a,.977,1.097,.886,.136,.967)
  box(coal,a,1.046,1.129,.819,.062,.742)
  r.pan(ice?jade:olive,a,2.196,1.05,.822,.451,1.231,.089)
  box(gun,a,2.434,1.041,.874,.118,1.239)
  t.pipe(steel,at(a,1.661,1.447),at(a,2.088,1.447),.121,11)
  t.pipe(brass,at(a,1.489,1.447),at(a,1.737,1.447),.044,9,.082)
  t.pipe(nickel,at(a,1.176,1.447),at(a,1.514,1.447),.026,7)
  t.pipe(nickel,at(a+.307,2.191,1.311),at(a+.58,2.191,1.311),.092,9)
  t.pipe(steel,at(a+.547,2.189,1.314),at(a+.586,1.728,1.569),.023,7)
  t.pipe(rust,at(a+.585,1.713,1.58),at(a+.583,1.819,1.534),.069,8)
  box(steel,a,1.118,1.432,.542,.121,.226)
  const b=x+1.589
  box(gun,b,1.422,.149,1.819,2.449,.156)
  box(ash,b,1.443,.238,1.677,2.246,.109)
  for(let j=0;j<4;j++){
    const u=b-.59+j*.391
    box(brass,u,2.292,.33,.059,.116,.104)
    t.pipe(steel,at(u,2.296,.311),at(u,1.104+.177*j,.317),.021,7)
    t.pipe(rust,at(u,1.118+.177*j,.317),at(u,.765+.177*j,.324),.064,8)
  }
  taskbar(r,x+.174,2.116,2.917,2.71)
}

export function pipeBench(r:Room,x:number,z:number){
  const {box,t,at}=r
  // Clamp, curved bending die, stop shoe, and a long operating handle.
  trestle(r,x,z,2.816,.84,steel,1.113,true)
  box(tea,x-.294,.961,z,1.371,.281,.812)
  t.pipe(coal,at(x-.347,1.068,z),at(x-.347,1.242,z),.349,16)
  t.pipe(nickel,at(x-.347,1.184,z),at(x-.347,1.278,z),.268,16)
  box(steel,x-.199,1.29,z,.648,.077,.122)
  t.pipe(rust,at(x-.347,1.257,z+.012),at(x+.837,1.312,z+.262),.046,9)
  t.pipe(seal,at(x+.791,1.307,z+.253),at(x+1.241,1.328,z+.344),.069,8)
  t.pipe(brass,at(x-.914,1.109,z-.274),at(x+.999,1.114,z-.274),.065,9)
  box(r.field,x+.773,.974,z-.272,.339,.291,.219)
  taskbar(r,x,z+.117,2.134,2.27)
}

export function staffRack(r:Room,x:number){
  const {box,at,t}=r
  box(steel,x,1.318,.193,3.669,2.591,.246)
  for(const s of pair)box(gun,x+s*1.643,1.384,.341,.193,2.383,.201)
  for(const [i,h] of [1.743,1.029,.536,2.161].entries()){
    const y=.367+h,a=x+(i-1.5)*.649
    t.pipe(i%2?brass:nickel,at(a,.264,.483),at(a,y,.483),.081+i*.011,11)
    box(soot,a,.34,.387,.289,.308,.23)
    box(steel,a,.484,.391,.391,.082,.285)
    t.pipe(gun,at(a,y-.114,.472),at(a,y+.013,.472),.164,11)
  }
  box(coal,x,.116,.393,3.438,.211,.637)
  box(steel,x,2.691,.379,3.821,.193,.666)
  box(opal,x,2.589,.57,3.181,.032,.129)
  r.light(x,2.569,.632,1.873,1.144)
}

export function dyeJigger(r:Room,x:number){
  const {t,at,box}=r
  // Cotton follows two rolls and a return under the dye bath.
  box(tea,x,.47,1.008,3.731,.918,1.362)
  box(steel,x,.946,1.031,3.816,.167,1.403)
  box(soot,x,1.029,1.012,3.472,.048,1.117)
  for(const s of pair){
    box(gun,x+1.461*s,1.663,.883,.149,1.773,.193)
    box(steel,x+1.461*s,2.433,.917,.132,.211,.839)
    t.pipe(steel,at(x-1.602,2.434,.913+.309*s),at(x+1.597,2.434,.913+.309*s),.049,7)
  }
  t.pipe(paper,at(x-1.162,2.434,.604),at(x+1.166,2.434,.604),.201,11)
  t.pipe(wine,at(x-1.161,2.434,1.222),at(x+1.168,2.434,1.222),.225,11)
  const line=(i:number,k:number):V=>at(x+i*.24,k===0?2.493:.993,
    k===0?1.42:1.215+.077*Math.cos(1.23*i))
  for(let i=-4;i<4;i++)t.face([line(i,0),line(i+1,0),line(i+1,1),line(i,1)],i===-4||i===3?flax:wine,[0,0,1])
  for(const s of pair){
    box(ash,x+s*1.319,.517,1.683,.621,.407,.089)
    box(rust,x+s*1.313,.523,1.742,.387,.152,.082)
  }
  taskbar(r,x,1.934,3.772,2.829,true)
  stool(r,x+.701,2.19)
}
