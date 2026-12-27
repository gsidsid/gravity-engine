// The public edge follows each deck in plan. Separate stations for the
// inner steel diaphragm and the outer planks let the cut ends weather
// back independently without moving the approach or the survey shoes.
import { type Axes,type V,add,along,mul,sub } from '../../vessel/geometry'
import { type Job,forward,signs } from './fabrication.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,cast,charcoal,clock,die,gun,nickel,rect,rivet,screw,sole,steel,top } from '../mobility/machining.ts'
import { bleed,chip,fretting } from '../mobility/yardwear.ts'
import { legend } from './shiftPlates.ts'
import { noise,stepWear } from './wear.ts'
import { tint } from './joinery.ts'
import { blue,bronze,caution,fir,fired,glass,green,iron,kiln,pitch,salt,sand,silver,stripLight,wire } from './viaductWorks.ts'

type Cut=(x:number)=>[back:number,front:number]
export type Corner=[x:number,z:number]
type Station=[number,number,number,number,number,number]

export function floor(job:Job,width:number,count:number,edges:Cut) {
  const {g,dry,ice,fine}=job,y=yard(job.w,job.theme,fine)
  const frame=ice?blue:dry?iron:green,w=width/count
  const section=(x:number,bottom:number,high:number,inset:number):Station=>{
    const [back,front]=edges(Math.abs(x))
    return [x,(high-bottom)*.5,(front-back)*.5-inset,.009,(bottom+high)*.5,(front+back)*.5]
  }
  const atX=(j:number)=>(j-count*.5)*w
  g.loft(frame,Array.from({length:count+1},(_,j)=>section(atX(j),2.993,3.168,0)))
  // The metal expansion bar ends at the true mating plane. Each of
  // the replaceable strips sits on the steel bed and is fixed from above.
  g.box(gun,[0,3.116,2.324],[2.223,.174,.127],.009)
  g.box(steel,[0,3.198,2.366],[2.112,.084,.092])
  for(let j=0;j<count;j++){
    const x=atX(j+.5),repair=j===2||j===count-5
    const coat=ice?repair?silver:salt:dry?repair?sand:fired:repair?pitch:fir
    const a=atX(j)+.002,b=atX(j+1)-.002
    g.loft(tint(coat,.816+.239*noise(.931*j)),[section(a,3.151,3.24,.011),section(b,3.151,3.24,.011)])
    const [start,end]=edges(Math.max(Math.abs(a),Math.abs(b)))
    const length=end-start-.3,mid=(start+end)*.5
    if(dry||ice) {
      const n=ice?7:5
      for(let i=1;i<n;i++){
        const z=mid+length*(i/n-.5)
        g.box(ice?blue:gun,[x,3.24,z],[w-.097,.004,.021])
        if(dry&&fine)for(const u of signs)
          g.box(iron,[x,3.24,z+u*.071],[w-.187,.003,.019])
      }
    }
    if(!fine)continue
    for(const s of signs)rivet(job,[x,3.24,mid+s*length*.5],top,.014,steel)
    if(j%3===1)fretting(y,[x,3.24,.409],clock(top,1.48),.583,.081,14,978+j)
    if(repair||j===Math.floor(count*.5))stepWear(job,[x-.032,3.24,.718],w*.664,.232,971+j)
  }
  for(const s of signs) {
    g.box(frame,[s*.959,3.238,1.618],[.051,.009,1.443],.003)
    g.box(s>0?nickel:cast,[s*.903,3.241,1.631],[.013,.0048,1.386])
    g.beam(steel,[s*.978,3.065,2.365],[s*.997,3.063,.168],.182,.156,.021)
    g.box(gun,[s*1.061,3.245,2.287],[.147,.212,.162],.017)
    g.box(ice?blue:dry?kiln:bronze,[s*1.061,3.808,2.29],[.086,1.087,.089],.013)
    g.box(steel,[s*1.061,4.328,2.287],[.116,.11,.145],.023)
    if(fine){
      for(const u of signs)rivet(job,[s*1.061+u*.035,3.305,2.368],forward,.015)
      screw(job,[s*1.061,4.383,2.287],top,.034)
    }
  }
  g.box(gun,[0,3.053,2.344],[1.468,.221,.092],.021)
  legend(job,[0,3.052,2.402],'C21',.542,.155,forward,frame)
  for(const s of signs)g.box(job.m.glow,[s*.481,3.053,2.393],[.254,.052,.031],.009)
  stripLight(job,[0,2.977,1.685],sole,1.482)
}

// Closed sides follow the corners in order, viewed clockwise from above
// starting at the right jamb. Individual panels end inside the stanchions
// and use the outward normal for pressed skins, sockets and wear.
export function rail(job:Job,edge:Corner[]) {
  const {g,fine,ice,dry}=job,a=yard(job.w,job.theme,fine)
  const baluster=ice?silver:dry?iron:green,cap=ice?charcoal:dry?steel:fir
  for(const [i,[x,z]] of edge.entries()) {
    if(i>0&&i<edge.length-1) {
      g.box(baluster,[x,3.775,z],[.104,1.199,.099],.016)
      g.box(gun,[x,3.253,z],[.163,.287,.148],.022)
      g.box(steel,[x,4.328,z],[.129,.117,.13],.019)
      if(fine)screw(job,[x,4.3865,z],top,.034)
    }
    if(!i)continue
    const last=edge[i-1]
    const start:V=[last[0],0,last[1]],end:V=[x,0,z]
    const [right,up,out]=along(start,end),b:Axes=[out,right,up]
    const len=Math.hypot(...sub(end,start)),p=mul(add(start,end),.5)
    const point=(dx:number,y:number,dz=0)=>at(p,b,dx,y,dz)
    const base=(y:number)=>add(start,[0,y,0]),tip=(y:number)=>add(end,[0,y,0])
    const lap=i%2*.002
    g.beam(cap,base(4.329),tip(4.329),.084+lap,.091,.015)
    g.beam(baluster,base(3.316),tip(3.316),.138+lap,.074,.013)
    if(ice) {
      die(job,glass,point(0,3.818,.026),b,rect(len-.061,.885),.056,.047,2)
      for(const y of [3.522,4.107]){
        g.box(blue,point(0,y,.036),[.047,len-.063,.084],.009,b)
        g.box(silver,point(0,y+.017,.059),[.027,len-.083,.019],0,b)
      }
    }else if(dry){
      for(let j=0;j<4;j++)g.pipe(wire,base(3.903+.103*j),tip(3.903+.103*j),.012+lap*.41,7)
      const coat=i%3===0?kiln:i%3===1?iron:gun
      die(job,coat,point(0,3.594,.041),b,rect(len-.066,.487),.08,.048,2)
      for(let k=-1;k<=1;k++)
        g.box(i%3===2?cast:iron,point(0,3.594+.103*k,.051),[.04,len-.236,.041],.008,b)
      g.beam(cast,point(-len*.5+.025,3.812,-.041),point(len*.5-.025,4.317,-.041),.055,.036,.009)
    }else{
      g.beam(gun,base(4.149),tip(4.149),.044+lap,.052,.008)
      const n=Math.ceil(len/.145)
      for(let k=1;k<n;k++){
        const u=len*(k/n-.5)
        g.beam(k%3?cast:bronze,point(u,3.371),point(u,4.168),.029,.037,.004)
      }
      g.beam(pitch,base(3.574),tip(3.574),.067+lap,.073,.009)
      if(i%3===0&&len>.728&&Math.abs(p[0])>1.47) {
        die(job,green,point(0,3.778,.077),b,rect(len*.629,.391),.087,.056,2)
        stripLight(job,point(0,3.799,.106),b,len*.497)
      }
    }
    // Continuous dipped fascia and rolling side rub strip at floor level.
    const seat=i===1||i===edge.length-1?.071:.113
    const f=point(0,3.098,seat)
    die(job,baluster,f,b,rect(len+.028,.275+lap),.198,.034,2)
    g.box(gun,point(0,2.989,seat+.009),[.048,len-.047,.036],.006,b)
    if(!fine)continue
    for(const s of signs){
      rivet(job,at(f,b,(len*.5-.095)*s,.068),b,.021)
      if(dry)rivet(job,point((len*.5-.102)*s,3.771,.041),b,.023)
    }
    if(i%3===0)bleed(a,at(f,b,.149*len,.077),b,.147,.139,819+i)
    else chip(a,at(f,b,-.12*len,.031),b,.181*len,.041,622+i)
    if(dry&&i%3===1)g.box(caution,point(0,3.771,.053),[.033,len-.332,.038],.005,b)
  }
}
