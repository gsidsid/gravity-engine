import { type V } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, coal, elm, nickel, olive, rust, steel, tea, vertical } from '../merchants/diningRoom'
import { type Room, gun, opal, pearl, slate, soffit, task } from './refectoryKit'

// Machinists' cabinet. The second drawer is just open. A bench grinder
// sits at the inboard end, with a tool rest clear of the wheel.
export function toolChest(r:Room,x:number,z:number){
  const {box,t,at}=r
  const coat=r.ice?tea:r.dry?rust:olive
  const a=x-.176
  for(const s of pair){
    const u=a+s*.777
    for(const edge of pair){
      const q=z+.347*edge
      box(steel,u,.221,q,.187,.174,.103)
      t.pipe(seal,at(u,.126,q-.066),at(u,.126,q+.062),.119,12)
      t.pipe(nickel,at(u,.126,q+.051),at(u,.126,q+.079),.052,8)
    }
  }
  box(slate,a,.293,z,2.114,.132,.952)
  box(coat,a,.751,z,2.047,.871,.894)
  box(soot,a-.228,.761,z+.431,1.477,.774,.081)
  for(let i=0;i<4;i++){
    const u=a-.225,y=.478+i*.189,f=z+(i===2?.598:.491)
    box(coat,u,y,f-.056,1.422,.167,.187)
    box(nickel,u+.037,y+.039,f+.052,1.201,.035,.056)
    if(i===2)box(seal,u,y+.064,f-.052,1.317,.051,.134)
  }
  box(gun,a+.757,.764,z+.447,.451,.768,.049)
  box(coat,a+.752,.766,z+.469,.403,.719,.039)
  box(nickel,a+.625,.842,z+.507,.05,.304,.061)
  box(ash,a,1.213,z,2.163,.102,.958)
  box(steel,a,1.269,z-.379,2.066,.143,.094)
  // Grinding motor on a bolted saddle and twin guards.
  const b=a+.297
  box(gun,b,1.306,z,.619,.111,.532)
  t.pipe(tea,at(b-.251,1.481,z),at(b+.254,1.481,z),.172,12)
  t.pipe(nickel,at(b-.458,1.479,z),at(b+.457,1.479,z),.056,8)
  for(const s of pair){
    const u=b+.378*s
    t.pipe(steel,at(u-.066,1.48,z),at(u+.069,1.48,z),.209,13)
    t.pipe(seal,at(u-.052,1.481,z),at(u+.05,1.481,z),.227,14)
    box(nickel,u,1.346,z+.229,.152,.193,.047)
    box(steel,u,1.442,z+.233,.196,.044,.117)
  }
  const c=a-.703
  box(coal,c,1.301,z+.037,.497,.109,.632)
  box(rust,c,1.343,z-.046,.391,.058,.369)
  // Wide spun reflector on a short downrod. The only bright face is
  // recessed behind a turned black lower lip.
  const q=at(b,2.277,z+.126)
  t.pipe(gun,at(b,2.505,z+.126),at(b,soffit,z+.126),.032,8)
  t.turn(coat,q,[[-.026,.336],[.028,.34],[.21,.152],[.233,.081],
    [.326,.08],[.33,0]],14,vertical)
  t.turn(steel,q,[[-.036,.339],[.009,.347],[.016,.315],
    [.001,.285],[-.036,.288],[-.036,.339]],14,vertical)
  const disc:V[]=[]
  for(let i=0;i<14;i++){
    const k=i*Math.PI/7
    disc.push(at(b+.317*Math.cos(k),2.26,z+.126+.317*Math.sin(k)))
  }
  t.face(disc,task,[0,-1,0])
  r.light(b,2.249,z+.126,1.267,1.573,true)
}

// Canted bearer for pipe ends. Stops prevent the offcuts rolling out.
// Open mouths face the glazing. The two long lengths project from the
// rear rack past a shorter, flared piece at the side.
export function offcuts(r:Room,x:number,z:number){
  const {box,t,at}=r
  box(gun,x,.119,z,2.468,.211,1.165)
  box(rust,x,.248,z+.002,2.575,.115,1.181)
  box(soot,x,.317,z,2.319,.068,1.066)
  for(const s of pair){
    const u=x+1.174*s
    box(steel,u,.663,z-.017,.093,.813,.957)
    box(nickel,u,1.071,z-.011,.134,.057,.99)
  }
  for(const [dx,y,q,radius,len] of [[-.838,.639,.497,.303,.927],[-.258,.615,.719,.276,1.261],
    [.204,.519,.521,.185,.814],[.758,.689,.602,.354,1.191],[-.509,1.059,.554,.25,.987]]){
    const p=at(x+dx,y,z+q)
    const m=dx<-.73?rust:dx<0?brass:dx>.5?tea:steel
    const bore=radius*.817
    t.turn(m,p,[[-len,radius],[-.117,radius],[-.088,radius*1.046],
      [-.017,radius*1.046],[.001,radius*.99],[.001,bore+.011],
      [-.027,bore],[-len,bore],[-len,radius]],13,r.view)
    t.pipe(soot,at(x+dx,y,z+q-len+.025),at(x+dx,y,z+q-len+.072),bore+.012,12)
  }
  // A shaded inspection head swings from the left-hand cheek rather
  // than occupying the aisle or suspended storage volume.
  const u=x-1.172
  t.pipe(steel,at(u,.871,z-.179),at(u,1.751,z-.179),.038,9)
  t.pipe(brass,at(u,1.649,z-.242),at(u,1.649,z-.099),.081,9)
  t.beam(nickel,at(u,1.637,z-.161),at(x-.323,1.981,z+.293),.061,.064)
  const a=x-.31
  box(tea,a,1.937,z+.329,.837,.163,.306)
  box(gun,a,1.857,z+.328,.886,.048,.326)
  box(opal,a,1.821,z+.353,.744,.041,.184)
  r.light(a,1.787,z+.375,.773,1.383,false,.204)
}

// A rope-ending press opposite the ferry winding drums. The opening in
// the die is real and the crimp jaws are separate from the backup ring.
export function crimper(r:Room,x:number,z:number){
  const {box,t,at}=r
  const u=x-.328
  box(gun,x,.103,z,2.532,.182,1.011)
  box(olive,u,.517,z,1.247,.772,.821)
  box(tea,u,.55,z+.411,.879,.549,.077)
  box(seal,u,.774,z+.455,.462,.074,.046)
  box(steel,u,.945,z,1.414,.139,.949)
  const y=1.507
  t.turn(gun,at(u,y,z),[[-.316,.549],[.229,.55],[.254,.591],[.366,.591],
    [.373,.411],[.315,.392],[-.313,.391],[-.316,.549]],18,r.view)
  t.turn(nickel,at(u,y,z),[[.32,.411],[.393,.424],[.403,.371],[.28,.357],[.32,.411]],18,r.view)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a)
    t.beam(i%2?steel:brass,at(u+.416*c,y+.416*s,z+.312),
      at(u+.194*c,y+.194*s,z+.314),.139,.114)
    t.pipe(nickel,at(u+.511*c,y+.511*s,z+.343),at(u+.511*c,y+.511*s,z+.401),.029,7)
  }
  const a=x+.784
  box(steel,a,.926,z-.166,.578,1.566,.558)
  box(seal,a,1.423,z+.12,.387,.412,.082)
  t.pipe(rust,at(a,1.488,z+.146),at(a,1.488,z+.252),.104,9)
  t.pipe(brass,at(a,.879,z-.062),at(a,1.873,z-.062),.044,9)
  t.pipe(rust,at(a,1.824,z-.062),at(a+.021,2.064,z+.324),.045,8)
  // Downward light protected inside the welded return over the press.
  box(olive,a,1.719,z-.161,.642,.089,.671)
  box(elm,u,2.39,z-.137,1.657,.139,.514)
  for(const s of pair){
    const q=u+.649*s
    box(steel,q,2.855,z-.281,.057,.899,.059)
    box(gun,q,2.346,z-.132,.061,.183,.543)
  }
  box(rust,u,2.339,z-.009,1.232,.095,.342)
  box(opal,u,2.289,z+.033,1.14,.062,.183)
  r.light(u,2.246,z+.032,.927,1.286,false,.363)
}

// Two pressure test nozzles and a drip sink behind a vitreous apron.
export function washstand(r:Room,x:number,z:number){
  const {t,at,box}=r
  const u=x-.164
  box(slate,u,.134,z,2.177,.234,.738)
  box(tea,u,.517,z,2.334,.671,.957)
  box(steel,u,.81,z+.024,2.472,.149,1.036)
  box(pearl,u,.914,z+.022,2.498,.132,1.051)
  box(seal,u-.419,.984,z+.064,1.323,.047,.671)
  box(nickel,u-.403,1.006,z+.064,1.271,.027,.638)
  box(steel,u,1.067,z-.447,2.474,.334,.136)
  for(const s of pair){
    const a=u+s*.536
    box(tea,a,.521,z+.481,1.009,.468,.052)
    box(nickel,a-.218*s,.678,z+.518,.211,.043,.031)
  }
  // The spout ends above the catchment. No pipe crosses its outlet.
  const a=u-.479
  t.pipe(brass,at(a,.974,z-.315),at(a,1.707,z-.315),.029,8)
  t.pipe(nickel,at(a,1.681,z-.332),at(a,1.681,z+.156),.023,8)
  t.pipe(brass,at(a,1.713,z+.14),at(a,1.541,z+.14),.031,8)
  for(const s of pair){
    const b=a+.253*s
    t.pipe(steel,at(b,1.151,z-.491),at(b,1.151,z-.298),.056,8)
    box(rust,b,1.192,z-.315,.135,.037,.067)
  }
  const q=u+.625
  box(gun,q,1.059,z+.012,.587,.189,.654)
  t.pipe(steel,at(q,1.102,z-.017),at(q,1.454,z-.017),.112,10)
  t.pipe(pearl,at(q,1.337,z-.017),at(q,1.569,z-.017),.168,11)
  box(tea,q,1.493,z+.137,.186,.067,.069)
  // The light stems rise directly out of the two end caps.
  for(const s of pair)box(steel,u+1.118*s,1.557,z-.417,.052,.768,.083)
  box(tea,u,1.98,z-.29,2.372,.148,.439)
  box(task,u,1.898,z-.149,2.214,.047,.115)
  r.light(u,1.858,z-.131,.833,1.198,true,.724)
}
