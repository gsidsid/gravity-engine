import type {Works} from '../../port/kit'
import {metal, milled, formedTube} from '../../port/metalwork'
import {type V, type Coating} from '../../vessel/geometry'
import {text} from './booth'
import {type Mount, signs, finish as m, stack, cast, panel, strip} from './section'

const leaves=[0x3b584a,0x52745a,0x5a7447,0x698353,0x849459,0x9ca865].map(c=>metal.grit(c))
const pebbles=metal.grit(0x46433d)
const lacquer=metal.enamel(0x804b31)
const diffuser=metal.optic(0xe5eee0)

// Each blade unfolds from a collar in the soil. Alternating upward
// and drooping leaves share the midrib. A pair of surfaces either
// side of that rib lets skylight trace the bend as the viewer walks.
function tuft(w:Works,x:number,z:number,phase:number,h:number,fine:boolean){
 const seed=(i:number)=>{
  const n=Math.sin(i*17.462+phase*8.27)*1471.672
  return n-Math.floor(n)
 }
 const g=w.g
 for(let i=0;i<(fine?16:9);i++){
  const a=phase+i*2.39996
  const u=Math.cos(a),v=Math.sin(a)
  const t=.43+.55*seed(i),r=h*(.79-.527*t)
  const blade=(s:number,k:number):V=>{
   const d=r*(s+.13), width=(.034+.051*t)*h*(.067+Math.sin(s*Math.PI)**.67)
   return [x+d*u-v*width*k,.619+h*t*(s*(1.63-.63*s)-.019*Math.abs(k)),z+d*v+u*width*k]
  }
  const stock=leaves[Math.floor(seed(37-i)*leaves.length)]
  const n=fine?4:2
  for(let j=1;j<=n;j++){
   const a=(j-1)/n,b=j/n
   if(!fine){
    g.face([blade(a,-1),blade(a,1),blade(b,1),blade(b,-1)],stock,[0,1,0])
    continue
   }
   for(const side of signs){
    const p=[blade(a,0),blade(a,side),blade(b,side),blade(b,0)]
    g.face(p,stock,[0,1,0])
    g.face(p,leaves[0],[0,-1,0])
   }
  }
 }
}

// Insulated planting trough and low windscreen on the outside of each
// flight. The bronze frame carries plant lighting as well as a shielded
// reading lamp for the seat. The top edge is kept below the rail sign.
function border(w:Works,fine:boolean){
 const g=w.g
 stack(w,m.iron,[0,0,0],[-.013,1.207,3.969,.669],[.197,1.256,4.07,.701],[.497,1.323,4.015,.661])
 cast(w,m.brass,[0,.517,0],1.372,.061,4.078,.732)
 cast(w,m.linen,[0,.585,0],1.379,.093,4.074,.738)
 cast(w,pebbles,[0,.639,0],1.207,.034,3.916,.557)
 for(let j=-3;j<=3;j++){
  const k=(j+3)*2.63
  tuft(w,.347*Math.sin(k+.61),j*1.026,k,.92+.2*Math.cos(k*2),fine)
 }
 for(const t of signs) {
  const z=t*3.019
  const point=(x:number,y:number):V=>[x,y,z]
  const curve=[point(-1.216,.581),point(-1.233,2.096),point(-.413,2.524),point(1.086,2.293),point(1.706,1.997)]
  if(fine){
   formedTube(g,m.brass,curve,.058,.293,10)
   cast(w,m.iron,[-1.226,.679,z],.124,.217,.125,.046)
   milled(g,m.graphite,[1.703,1.976,z],.367,.11,.489,.047,.018)
  }else{
   for(let i=1;i<curve.length;i++)g.beam(m.brass,curve[i-1],curve[i],.114)
   g.box(m.graphite,[1.703,1.976,z],[.367,.11,.489])
  }
  g.box(m.opal,[1.703,1.915,z],[.269,.028,.392])
  g.beam(diffuser,point(-.25,2.426),point(.843,2.257),.051,.086)
  w.lamp([1.744,1.819,z],0xffd5a4,1.223,-.49)
 }
 if(!fine)return
 for(const side of signs){
  for(let i=0;i<5;i++){
   const z=(i-2)*1.303
   g.box(lacquer,[1.339*side,.421,z],[.073,.128,1.246],.016)
   g.box(m.graphite,[1.312*side,.301,z],[.092,.061,1.246],.013)
  }
  formedTube(g,m.zinc,[[.863*side,.658,-3.726],[1.036*side,.688,-3.443],[1.036*side,.688,3.443],[.863*side,.658,3.726]],.028,.091,8)
 }
 for(let i=-8;i<=8;i++){
  const side=i%2===0?-1:1
  const x=(.653+.13*Math.cos(i*6.11))*side
  const z=.417*i
  cast(w,pebbles,[x,.681,z],.219,.06,.135,.082)
  tuft(w,x,z,i*1.293,.44+.095*Math.cos(i),false)
 }
}

function standard(w:Works,tint:Coating,id:string,fine:boolean){
 const g=w.g
 cast(w,m.jet,[0,.078,0],.477,.141,.224,.061)
 stack(w,m.iron,[0,0,0],[.142,.398,.171,.074],[.321,.354,.148,.062],[2.134,.342,.147,.039],[2.489,.396,.158,.061])
 if(fine){
  milled(g,m.jet,[0,2.227,.147],1.189,1.423,.19,.117,.037)
  milled(g,tint,[0,2.236,.243],1.129,1.368,.037,.09,.013)
  for(const t of signs){
   g.box(m.zinc,[.236*t,.917,.15],[.043,1.061,.052])
   g.box(m.opal,[.235*t,1.146,.18],[.026,.564,.026])
  }
 }else g.box(tint,[0,2.227,.127],[1.183,1.418,.224])
 text(w,id,[0,2.39,.274],.477,m.opal)
 text(w,'RAIL',[0,1.909,.274],.186,m.cloud)
 panel(w,m.honey,0,.453,.179,.376,.04)
}

export function courts(mount:Mount){
 const {part,pose,far,site}=mount
 if(far)return
 const planters=[]
 for(const side of signs){
  const id=side===1?'A1':'B2',stock=side===1?m.reed:m.copper
  const portal=signs.map(t=>pose(t*8.124,.007,side*40.124,side===1?0:Math.PI))
  part('pedestrian '+id,w=>standard(w,stock,id,false),portal,w=>standard(w,stock,id,true),39)
  for(const t of signs) {
   planters.push(pose(t*19.41,.004,side*34.217,t<0?0:Math.PI))
  }
 }
 part('lamp garden',w=>border(w,false),planters,w=>border(w,true),32)
 part(site.design+' • street level',w=>{
  for(const t of signs)for(const s of signs){
   const z=s*39.13
   strip(w,m.track,t*12.331,.022,z,6.868,.309)
   strip(w,m.amber,t*12.331,.026,z,6.868,.094)
  }
 },[pose()])
}
