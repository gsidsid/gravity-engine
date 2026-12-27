// Two unconnected shells catch crosswind at the survey stations. The
// outer bearing faces carry the air plant. The inner drip lips leave
// an open slot to the sky along the entire route through the lookout.
import { type V } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job,forward,signs,slab,vertical } from './fabrication.ts'
import { at,cast,charcoal,die,gun,nickel,rect,rivet,screw,side,sole,steel,top } from '../mobility/machining.ts'
import { yard } from '../mobility/coachwork.ts'
import { bleed,chip,fretting } from '../mobility/yardwear.ts'
import { legend } from './shiftPlates.ts'
import { fold } from './joinery.ts'
import { blue,glass,marker,pin,salt,silver,stripLight } from './viaductWorks.ts'
import { floor,rail } from './balcony.ts'

function caisson(job:Job,s:number){
  const {g,fine}=job,x=2.124*s,b=side(s)
  const p:V=[x,0,-.086],a=yard(job.w,job.theme,fine)
  slab(g,silver,[x,.119,-.086],1.169,.238,3.917,.326)
  slab(g,gun,[x,.257,-.086],1.029,.132,3.724,.261)
  g.loft(blue,[[.292,1.683,.429,.172],[.563,1.557,.34,.138],
    [1.166,.987,.219,.097,-.209],[1.771,.836,.254,.108,-.307],
    [2.347,1.256,.333,.139,-.14],[2.802,1.849,.433,.166]],p,vertical)
  slab(g,gun,[x,2.799,-.086],1.074,.252,3.827,.164)
  slab(g,silver,[x,2.938,-.086],.959,.221,3.878,.286)
  for(const d of signs){
    // Two independent frost struts bypass the insulated core.
    const z=d*1.386-.079,q:V=[x,0,z]
    g.band(cast,q,.275,.618,.324,0,.037,12,vertical)
    g.band(nickel,q,.58,1.859,.136,0,.019,12,vertical)
    for(let j=0;j<4;j++)g.band(charcoal,q,.616+j*.132,.729+j*.132,.214,.113,.017,12,vertical)
    g.band(salt,q,1.581,2.384,.218,0,.036,12,vertical)
    g.band(steel,q,1.552,1.717,.251,.134,.021,12,vertical)
    g.band(blue,q,2.217,2.734,.302,0,.036,12,vertical)
    if(fine)for(let i=0;i<6;i++){
      const k=i*Math.PI/3
      screw(job,[x+.249*Math.sin(k),.618,z+.249*Math.cos(k)],top,.049)
    }
  }
  const face:V=[s*2.519,1.479,-.343]
  die(job,silver,face,b,[[-.854,-.59],[.726,-.59],[.896,-.279],[.779,.438],[.611,.674],[-.73,.549]],.232,.076,2)
  const q=at(face,b,-.14,.028,.093)
  die(job,blue,q,b,rect(1.231,.932),.142,.098,2)
  die(job,gun,at(q,b,0,.067,.025),b,rect(1.032,.641),.054,.041,2)
  for(let j=-3;j<=3;j++){
    g.box(j===-2?salt:silver,at(q,b,0,.064+.081*j,.061),[.122,.051,.928],.009)
  }
  for(const t of signs) {
    const u=at(face,b,.628,.231*t,.039)
    g.box(cast,u,[.124,.19,.327],.034,b)
    g.box(marker,at(u,b,0,.037,.068),[.029,.108,.06],.007,b)
    if(fine)for(const d of signs)screw(job,at(q,b,.557*d,.381*t),b,.048)
  }
  formedTube(g,steel,[[x,2.789,.93],[2.568*s,2.768,.93],[2.568*s,2.428,.788],
    [2.568*s,1.54,.761],[2.527*s,1.321,.361]],.065,.139,fine?11:7)
  // A sliding heat exchanger faces the lower lane. Its two feed
  // pipes turn into the base, keeping the centre underside clear.
  const inside=side(-s),bank:V=[s*1.724,1.499,-.292]
  die(job,gun,bank,inside,rect(1.274,1.098),.242,.104,2)
  for(const d of signs){
    const feed=at(bank,inside,d*.442,.039,.067)
    die(job,salt,feed,inside,rect(.296,.833),.118,.051,2)
    const z=feed[2]
    formedTube(g,silver,[[x,.247,z-.817],[s*1.682,.417,z-.817],
      [s*1.682,.757,z],[s*1.682,2.258,z],[s*1.682,2.691,z+.381],
      [x,2.888,z+.381]],.048,.121,8)
    for(const v of signs){
      g.band(steel,[s*1.682,1.519+v*.402,z],-.053,.054,.079,.034,.008,10,vertical)
      if(fine)rivet(job,at(bank,inside,d*.553,v*.478),inside,.026)
    }
  }
  for(let j=0;j<7;j++){
    const y=(j-3)*.116
    g.box(j===5?salt:blue,at(bank,inside,0,y,.037),[.103,.488,.071],.013,inside)
  }
  if(!fine)return
  legend(job,at(q,b,0,-.341,.011),'C21',.497,.159,b,gun)
  bleed(a,at(q,b,-.551,.276),b,.388,.077,754)
  chip(a,at(q,b,.391,-.371),b,.149,.042,283)
  fretting(a,[x,.136,1.8725],forward,.384,.051,11,624)
}

function baffle(job:Job,s:number){
  const {g,fine}=job,b=side(s)
  const n=fine?14:7,step=.823,tip=s<0?.994:1.533
  // Arc and straight run share the same tangent at the roof and at
  // the sill. Sweep both returns to preserve the visible underside.
  function stations(z:number,w:number,r:number) {
    const row=(x:number,y:number,nx:number,ny:number)=>({
      a:[s*x,y,z-w*.5] as V,b:[s*x,y,z+w*.5] as V,n:[s*nx,ny,0] as V,
    })
    const arc=Array.from({length:n+1},(_,i)=>{
      const t=i*Math.PI/(2*n)
      return row(1.851+r*Math.cos(t),4.756+r*Math.sin(t),Math.cos(t),Math.sin(t))
    })
    return [row(1.851+r,3.127+r*.041,1,0),...arc,row(tip+.034*r,4.756+r,0,1)]
  }
  for(let j=-2;j<=2;j++){
    const z=step*j-.135
    fold(g,j===0?blue:salt,gun,stations(z,.122,.925),.218)
    if(j===2)continue
    const u=z+step*.5
    fold(g,j===-2?blue:glass,gun,stations(u,step-.039,.824),.107)
    const face:V=[2.79*s,3.82,u]
    die(job,j===1?blue:salt,face,b,[[-.354,-.432],[.29,-.432],[.364,-.318],[.31,.298],[-.216,.394],[-.356,.293]],.172,.047,2)
    die(job,blue,at(face,b,0,-.063,.037),b,rect(.551,.419),.064,.063,2)
    for(let k=-1;k<=1;k++)g.box(k===-1?cast:silver,at(face,b,0,k*.099-.063,.054),[.061,.469,.049],.012,b)
    if(fine){
      for(const d of signs)screw(job,at(face,b,.237*d,.209),b,.036)
      bleed(yard(job.w,job.theme,true),at(face,b,.081,-.292),b,.091,.163,482+j)
    }
    if(j!==-2)continue
    const eye:V=[2.731*s,4.532,u]
    die(job,blue,eye,b,rect(.747,.451),.149,.041,2)
    pin(job,eye,b,.182)
    for(const d of signs)g.box(marker,at(eye,b,.263*d,0,.013),[.033,.044,.259],.009,b)
  }
  for(const d of signs){
    const z=d*.818-.146
    stripLight(job,[s*(tip+.227),5.482,z],sole,s<0?.673:.334)
    g.box(blue,[s*(tip+.108),5.52,z],[.212,.176,1.626],.024)
    for(const t of signs) {
      const u=z+.428*t
      g.box(gun,[s*(tip+.096),5.661,u],[.087,.123,.092],.018)
      if(fine)rivet(job,[s*(tip+.096),5.7225,u],top,.019)
    }
  }
  g.pipe(silver,[s*(tip+.096),5.698,-1.794],[s*(tip+.096),5.698,1.518],.033,9)
  g.box(blue,[s*2.618,3.27,-.135],[.374,.341,3.593],.051)
  g.box(gun,[s*2.828,3.351,-.135],[.139,.127,3.497],.032)
  const x=2.68*s
  for(const y of [4.277,4.759])g.pipe(silver,[x,y,-1.811],[x,y,1.567],.043,9)
  g.box(blue,[2.49*s,4.416,1.531],[.472,1.149,.126],.045)
  stripLight(job,[s*2.489,4.64,1.613],forward,.367)
  legend(job,[s*2.49,4.271,1.605],s<0?'A1':'A2',.363,.234,forward,gun)
}

export function frostBay(job:Job) {
  const {g}=job
  floor(job,5.786,15,x=>[-2.374+Math.max(0,x-2.194)*.768,2.331-Math.max(0,x-2.017)*.809])
  rail(job,[[1.061,2.29],[1.921,2.227],[2.493,1.739],[2.45,.753],[2.447,-.099],[2.454,-.969],
    [2.453,-1.848],[2.039,-2.221],[1.021,-2.226],[0,-2.231],[-1.021,-2.226],[-2.039,-2.221],
    [-2.453,-1.848],[-2.454,-.969],[-2.447,-.099],[-2.45,.753],[-2.493,1.739],[-1.921,2.227],[-1.061,2.29]])
  for(const s of signs){
    caisson(job,s)
    baffle(job,s)
    g.box(blue,[0,2.886,s*1.519],[4.494,.292,.354],.041)
    g.box(silver,[0,2.752,s*1.519],[4.607,.092,.447],.017)
    stripLight(job,[0,2.691,s*1.519],sole,1.204)
    for(const d of signs)g.beam(gun,[s*1.907,2.851,d*1.474],[s*.772,3.082,d*2.24],.188,.178,.021)
  }
}
