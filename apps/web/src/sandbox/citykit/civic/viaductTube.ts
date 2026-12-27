// The winter crossing is an insulated oval tube on opposed frost jacks.
// The outer expansion collars step inward to clamp the glazing. The liner
// and heater buses continue through each joint, independent of detail.
import { type V } from '../../vessel/geometry'
import { formedTube,press,type Lip } from '../../port/metalwork'
import { type Job,forward,signs,slab,vertical } from './fabrication.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,back,cast,charcoal,dark,die,gun,nickel,rect,rivet,screw,side,sole,steel,top } from '../mobility/machining.ts'
import { bleed,chip,fretting,rust } from '../mobility/yardwear.ts'
import { legend } from './shiftPlates.ts'
import { blue,frost,glass,marker,pin,salt,silver,stripLight } from './viaductWorks.ts'

const center=4.45, pitch=1.17

function saddle(job:Job,d:number) {
  const {g,fine}=job,z=2.987*d,n=fine?18:10
  const a=yard(job.w,job.theme,fine)
  // Two closely spaced jack bodies share a broad wind brace. Forks
  // cradle the cold shell instead of extending into the enclosed floor.
  slab(g,silver,[0,.135,z],2.326,.27,1.049,.247)
  slab(g,gun,[0,.271,z],2.195,.112,.912,.201)
  for(const s of signs) {
    const p:V=[.697*s,0,z]
    g.band(blue,p,.248,.511,.424,0,.047,n,vertical)
    g.band(cast,p,.452,1.37,.273,0,.028,n,vertical)
    g.band(nickel,p,1.346,2.197,.178,0,.014,n,vertical)
    for(let j=0;j<5;j++){
      const u=.567+j*.149
      g.band(j===4?blue:charcoal,p,u,u+.117,.308,.247,.019,n,vertical)
    }
    g.loft(blue,[[1.67,.171,.188,.047],[1.887,.247,.264,.051],
      [2.294,.338,.281,.077,0,.192*s],[2.583,.41,.294,.097,0,.284*s],
      [3.261,.317,.167,.044,0,.518*s]],p,vertical)
    const q:V=[s*1.301,2.612,z],b=side(s)
    die(job,silver,q,b,[[-.381,-.127],[-.218,-.346],[.229,-.346],[.378,-.142],[.343,.252],[-.351,.252]],.265,.083,2)
    pin(job,q,b,.197)
    g.beam(salt,[.76*s,1.813,z],[.167*s,2.746,z],.198,.334,.036)
    formedTube(g,silver,[[s*.966,.41,z],[s*1.13,.614,z],[s*1.13,1.46,z],
      [s*1.077,1.751,z],[s*.892,1.912,z]],.066,.132,10)
    for(const h of [.765,1.342])g.box(gun,[1.025*s,h,z],[.322,.099,.152],.017)
    if(!fine)continue
    for(const t of signs){
      screw(job,at(q,b,.269*t,.15),b,.058)
      screw(job,at(q,b,.226*t,-.213),b,.047)
      for(let k=0;k<3;k++){
        const angle=k*.731-.731
        screw(job,[p[0]+.332*Math.sin(angle),.511,z+t*.332*Math.cos(angle)],top,.051)
      }
    }
    chip(a,at(q,b,-.217,.021),b,.093,.047,341)
    bleed(a,at(q,b,.078,-.211),b,.116,.142,931)
  }
  g.box(blue,[0,2.689,z],[2.164,.26,.711],.069)
  g.box(steel,[0,.381,z],[1.304,.165,.407],.027)
  stripLight(job,[0,2.551,z],sole,1.04)
}

function collar(job:Job,j:number) {
  const {g,fine}=job,z=j*pitch,deep=Math.abs(j)%2===1
  const w=deep?2.904:2.766,h=deep?3.379:3.287,r=deep?.986:.932
  const l=deep?.16:.075
  const shell:Lip[]=[
    [-l,2.214,2.757,.647],[-l,2.577,3.123,.815,silver],
    [-l+.025,w-.081,h-.081,r-.041,blue],[-l+.066,w,h,r,salt],
    [l-.063,w,h,r,deep?salt:blue],[l-.018,w-.086,h-.086,r-.043,silver],
    [l,2.584,3.119,.819,blue],[l,2.214,2.757,.647,silver],
    [l-.019,2.182,2.725,.631,charcoal],[-l+.019,2.182,2.725,.631,gun],
    [-l,2.214,2.757,.647,charcoal],
  ]
  press(g,blue,[0,center,z],shell,fine?10:5)
  if(!deep)return
  for(const s of signs){
    const p:V=[s*1.467,4.468,z],b=side(s)
    die(job,blue,p,b,rect(.194,1.143),.071,.039,2)
    for(const t of signs){
      g.box(t>0?job.m.signal:marker,at(p,b,0,t*.404,.005),[.023,.189,.069],.005)
      if(fine){
        for(const v of signs)screw(job,at(p,b,0,.515*t+.018*v),b,.024)
        rivet(job,at(p,b,0,.133*t),b,.024)
      }
    }
    if(!fine)continue
    for(let i=1;i<=6;i++){
      const t=i*Math.PI/14
      const x=.466+.862*Math.cos(t),y=.7035+.862*Math.sin(t)
      for(const d of signs)rivet(job,[x*s,center+y,z+d*(l-.009)],d>0?forward:back,.022)
    }
  }
}

function heating(job:Job,s:number,j:number) {
  const {g,fine,m}=job,b=side(s),z=j*pitch,r=yard(job.w,job.theme,fine)
  const p:V=[1.359*s,3.757,z]
  die(job,blue,p,b,[[-.972,.198],[-.973,-.106],[-.759,-.348],
    [.75,-.348],[.965,-.176],[.965,.198]],.421,.062,2)
  const q=at(p,b,0,-.055,.045)
  die(job,j===0?frost:salt,q,b,[[-.891,.194],[-.811,-.145],[-.673,-.194],[.681,-.194],[.837,-.143],[.891,.194]],.084,.053,2)
  for(const u of signs){
    const v=at(q,b,u*.633,.034,.029)
    die(job,gun,v,b,rect(.316,.202),.047,.031,2)
    for(let n=-2;n<=2;n++)g.box(silver,at(v,b,.055*n,0,.009),[.039,.165,.021],.007)
    if(fine)for(const t of signs)screw(job,at(q,b,u*.424,t*.113),b,.038)
  }
  if(j===0)legend(job,at(q,b,0,.016,.014),'HEAT',.708,.243,b,blue)
  else{
    die(job,blue,at(q,b,0,.018,.017),b,rect(.717,.194),.027,.034,2)
    for(const u of signs)g.box(u>0?charcoal:m.signal,at(q,b,0,.018+.036*u,.022),[.024,.018,.595],.005)
  }
  for(const y of [4.072,4.202,5.126]){
    const x=y>5?1.285:1.323
    g.pipe(y===4.202?blue:silver,[s*x,y,z-1.14],[s*x,y,z+1.14],.049,10)
    for(const d of signs){
      const v=z+d*.663
      g.band(cast,[s*x,y,v],-.048,.048,.067,.032,.011,9,forward)
      g.box(gun,[s*1.271,y,v],[.132,.145,.057],.014)
    }
  }
  // A seized louvre stays shut at the exhaust end. A single kneeling
  // diagonal supports the repair hatch on the opposite glazing bay.
  if(j===-2){
    const q=at(p,b,0,.912,.028)
    die(job,blue,q,b,[[-.914,-.334],[.839,-.334],[.925,.236],[.721,.339],[-.752,.339]],.159,.048,2)
    for(const u of signs){
      const pane=at(q,b,.428*u,0,.024)
      die(job,dark,pane,b,rect(.731,.531),.042,.061,2)
      for(let k=-2;k<=2;k++)g.box(k===-1&&u===1?blue:silver,at(pane,b,0,k*.094,.026),[.091,.051,.671],.009)
      if(fine)bleed(r,at(q,b,u*.031,.094),b,.213,.032,822+u)
    }
  }else if(j===2) {
    const q=at(p,b,0,.939,-.069)
    g.beam(silver,at(q,b,-.861,-.331),at(q,b,-.408,.337),.085,.092,.007)
    for(const u of signs){
      const v=at(q,b,-.636+.225*u,.317*u,.042)
      die(job,blue,v,b,rect(.169,.119),.097,.036,2)
      if(fine)screw(job,v,b,.052)
    }
  }
  if(!fine)return
  if(j===2)rust(r,at(q,b,.241,-.137),b,.139,.032,379)
  chip(r,at(q,b,.241,.154),b,.244,.038,64+j)
  bleed(r,at(q,b,-.429,.084),b,.148,.037,344+j)
}

export function tube(job:Job) {
  const {g,fine}=job
  for(const d of signs){
    saddle(job,d)
    const b=d===1?forward:back
    const p:V=[0,5.61,3.704*d]
    die(job,blue,p,b,[[-.842,.118],[-.579,.269],[.579,.269],[.842,.118],[.689,-.149],[-.689,-.149]],.185,.049,2)
    legend(job,at(p,b,0,.022,.014),'C21',.643,.281,b,gun)
    for(const s of signs)g.box(job.m.signal,at(p,b,s*.529,.012,.017),[.212,.057,.048],.012)
  }
  for(let j=-3;j<=3;j++)collar(job,j)
  for(let j=-2;j<=2;j+=2){
    const z=pitch*j
    press(g,glass,[0,center,z],[
      [-1.107,2.31,2.831,.692],[-1.107,2.546,3.067,.81],
      [1.107,2.546,3.067,.81],[1.107,2.31,2.831,.692],
      [-1.107,2.31,2.831,.692,glass],
    ],fine?12:6)
    for(const s of signs)heating(job,s,j)
    // Recessed roof exchange banks. The central channel carries a
    // heat trace and has individual clamp bars over its outer seals.
    g.box(blue,[0,5.917,z],[1.18,.318,1.951],.108)
    g.box(gun,[0,6.074,z],[.936,.076,1.764],.031)
    for(const s of signs){
      g.pipe(silver,[s*.413,6.113,z-.867],[s*.413,6.113,z+.869],.048,9)
      stripLight(job,[0,5.757,z+.521*s],sole,1.031)
    }
    for(let k=-6;k<=6;k++){
      g.beam(k===1&&j===0?salt:silver,[-.397,6.123,z+.124*k],[.397,6.123,z+.124*k],.062,.088,.011)
    }
    if(fine)fretting(yard(job.w,job.theme,true),[0,6.154,z+.124],top,.654,.058,9,127)
  }
  for(const s of signs){
    const x=s*.927
    for(const h of [3.914,4.165]){
      formedTube(g,h>4?charcoal:steel,[[1.106*s,h,-3.557],[x,h,-3.557],[x,h,3.557],[1.106*s,h,3.557]],
        h>4?.034:.026,.081,fine?12:7)
      for(let j=-2;j<=2;j++)g.beam(nickel,[s*1.172,h-.086,j*pitch],[x,h,j*pitch],.046,.056,.009)
    }
  }
}
