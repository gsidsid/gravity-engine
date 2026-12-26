import { type Works, tile } from '../../port/kit'
import { type Coating,type V,X,Y,Z,mul } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import {type Mount, type Design, finish as m, signs, cast, stack, skin } from './section'

import {vestibule,lobbyGlass} from './vestibule'

const gold=metal.enamel(0xb8874d)
const bronze=metal.satin(0x77523d)
const turquoise=metal.enamel(0x32736e)
const smoke=metal.enamel(0x425058)
const porcelain=metal.ceramic(0xe4e1d2)
const warm=0xffda9e

// The roof of the arcade is rolled out of two concave station leaves.
// A displaced lantern admits north light, leaving a true gap between
// the springs. Reinforcing ribs follow the same profile as the top skin.
function crown(z:number){
 const u=(z-1.6)/18.66
 return 41.18-8.37*u*u+1.28*u
}
function vault(w:Works,close:boolean,far:boolean){
 const g=w.g
 const n=far?5:close?24:14
 function curve(start:number,end:number,drop:number):[number,number][]{
  return Array.from({length:n+1},(_,i)=>{
    const z=start+(end-start)*(i/n)
    return [crown(z)-drop,z]
  })
 }
 const rail=curve(-16.98,16.98,1.198)
 for (const [a,b] of [[-16.91,-5.2],[.352,16.91]]){
  skin(w,porcelain,smoke,-69.48,69.48,curve(a,b,0),1.162)
  if(!far){
   const seam=b>10?a:b
   for(const z of [a,b])g.box(m.brass,[0,crown(z)-.398,z],[139.13,.922,.179])
   g.box(m.reed,[0,crown(seam)+.148,seam],[139.3,.388,.417])
   for(const s of signs)skin(w,m.reed,m.iron,s*68.61-.838,s*68.61+.838,curve(a,b,-.144),1.531)
  }
 }
 // Monitor roof over the opening. Leave the side facing incoming light
 // open between its mullions. The clear canopy is a separate draw order.
 skin(w,m.ivory,m.iron,-65.27,65.27,[[41.522,-6.24],[43.281,-1.94],[43.733,1.358]],.498)
 for(const x of far?[-63,-31,0,32,63]:[-63,-46,-31,-20,0,16.08,32,46,63]){
  const bearing=x===0
  const breadth=bearing?1.78:1.48
  skin(w,m.iron,m.talc,x-breadth/2,x+breadth/2,rail,1.066)
  for(const s of signs){
   const z=s*16.34, drop=s<0?1.482:2.447
   const y=crown(z)-drop
   const base:V=[x,12.46,z]
   if(far)g.box(m.iron,[x,(y+12.49)/2,z],[.797,y-12.49,.8])
   else stack(w,m.iron,base,[-.098,.55,.438,.07],[.673,.49,.397,.072],[5.37,.225,.224,.093],[y-13.07,.231,.249,.1],[y-12.22,.461,.461,.135])
   g.beam(m.talc,[x,18.32,z],[x,crown(s*8.1)-3.03,s*8.1],.488,.683)
   if(far)continue
   g.beam(m.reed,[x,18.53,z-.27*s],[x,crown(s*9.1)-4.47,s*9.1],.165,.664)
   g.pipe(m.brass,[x,18.61,z],[x,crown(s*5.1)-3.74,s*5.1],.093,8)
   g.box(m.graphite,[x,17.13,z],[.767,.74,.672],.071)
   g.box(m.opal,[x,17.13,z-s*.344],[.46,.41,.051])
   if(!bearing)w.lamp([x,16.93,z-.95*s],warm,1.928,-.72)
   if(close){
    for(const d of signs){
     g.pipe(m.brass,[x+d*.309,13.09,z],[x+d*.309,17.413,z],.056,10)
     g.pipe(m.zinc,[x+d*.329,13.32,z],[x+d*.329,13.71,z],.087,12)
    }
    for(let j=0;j<6;j++)g.box(m.jet,[x,13.73+.114*j,z],[.718,.057,.623])
   }
  }
  g.beam(m.reed,[x,39.44,-5.51],[x,41.662,-4.29],.35,.421)
  g.beam(m.reed,[x,40.365,.682],[x,43.297,.992],.33,.447)
  if(!far){
   skin(w,m.brass,m.zinc,x-.414,x+.414,curve(-16.86,16.86,2.288),.168)
   for(const t of signs){
    g.beam(m.brass,[x,27.071,t*12.21],[x,32.12,t*3.23],.13,.13)
    g.beam(m.iron,[x,32.118,t*3.225],[x,crown(t*2.4)-1.869,t*2.4],.112,.112)
   }
   g.beam(m.iron,[x,32.11,-3.23],[x,32.11,3.23],.32,.375)
   g.beam(m.opal,[x,31.91,-2.73],[x,31.91,2.73],.085,.192)
  }
 }
 for(const z of [-16.38,16.38]){
  const e=crown(z)-2.53
  g.box(m.reed,[0,e,z],[138.88,.849,.866])
  if(far)continue
  g.box(m.zinc,[0,e-.618,z],[138.52,.423,.613])
  g.box(m.honey,[0,e-.867,z],[135.21,.083,.357])
  for(const t of signs)g.box(m.iron,[0,e-.025,z+t*.534],[137.22,.239,.241])
  const s=Math.sign(z)
  // Secondary departure awnings follow the stair landings.
  skin(w,m.ivory,m.iron,-19.2,19.2,[[e+.26,z],[e-.392,s*20.833],[e-3.291,s*26.8],[e-3.717,s*31.2]].sort((a,b)=>a[1]-b[1]) as [number,number][],.522)
  for(const x of [-18.2,0,18.2])g.pipe(m.brass,[x,e-.527,z],[x,e-4.339,s*30.99],.152,close?12:6)
 }
 if(far)return
 for(const z of [-13,-8,3.2,7.9,12.87]){
  const y=crown(z)-2.163
  g.box(m.iron,[0,y,z],[138.2,.274,.509])
  g.box(m.zinc,[0,y-.231,z],[138.01,.23,.138])
  for(const x of [-56.5,-24.09,10,39.5,55.5]){
   g.box(m.opal,[x,y-.381,z],[8.283,.081,.183])
   w.lamp([x,y-1.45,z],warm,2.275,-.54)
  }
 }
 if(close){
  for(let j=-14;j<=14;j++){
   const x=j*4.62
   for(const z of [-5.912,1]){
    g.pipe(m.brass,[x,crown(z)-1,z],[x,z>0?43.25:41.33,z],.068,9)
   }
   for(const s of signs){
    g.pipe(m.zinc,[x,crown(s*15.11)-1.47,s*15.11],[x,crown(s*9.25)-1.07,s*9.25],.051,8)
   }
  }
 }
}

// The exchange roofs are two unequal suspended backspans. The longer
// truss carries a cooling walk on one side, cantilevered above the track.
function blades(w:Works,close:boolean,far:boolean){
 const g=w.g
 const stations=[-60,-36,0,35,60]
 for(const s of signs){
  const z=s*15.43
  const h=s>0?29.71:32.94
  const side=s>0?m.copper:bronze
  const flight=(u:number,v:number,r:number):[number,number][]=>{
   const profile:[number,number][]=[[h-2.81-r,z],[h-r,s*11.392],[h+2.39-r,s*4.46],[h+2.39-r,s*1.409]]
   return profile.sort((a,b)=>a[1]-b[1]).map(([y,k])=>[y+(k*s<5?v:u),k])
  }
  skin(w,side,m.jet,-69.41,69.41,flight(0,0,0),1.28)
  skin(w,m.iron,m.jet,-68.21,68.21,flight(0,-1.21,1.682),.821)
  for (const x of stations){
   if(far)g.box(side,[x,(h+10.27)/2,z],[.873,h-14.7,.72])
   else stack(w,side,[x,0,z], [12.486,.68,.414,.13],[14.02,.53,.379,.14],[19.13,.281,.295,.092],[h-2.26,.51,.466,.121])
   g.beam(m.iron,[x,18.33,z],[x,h-1.47,s*4.46],.759,1.011)
   if(far)continue
   g.beam(m.zinc,[x,21.42,z],[x,h-2.42,s*8.78],.24,.319)
   g.beam(m.iron,[x,h-5,z],[x,h-2.14,s*8.78],.34,.32)
   g.box(m.cloud,[x,16.281,z-.45*s],[.29,.696,.089])
   w.lamp([x,16.061,z-.73*s],0xa5d8e3,2.248,-.81)
  }
  g.box(m.graphite,[0,h-3.976,z],[141.6,1.468,.931])
  if(far)continue
  for(let i=-5;i<=5;i++){
   const x=12.412*i
   skin(w,m.zinc,m.iron,x-.17,x+.17,flight(.12,.12,0),1.511)
   g.box(m.opal,[x,h-4.778,z],[8.147,.19,.516])
   w.lamp([x,h-5.051,z],0xefe9cf,1.861,-.535)
   if(close){
    for(const t of signs)g.pipe(m.zinc,[x+t*.372,h-.066,s*9.922],[x+t*.372,h+1.33,s*5.01],.065,8)
    for(let j=0;j<13;j++)g.box(m.iron,[x-2.159+j*.36,h+2.72,s*2.72],[.116,.533,2.631])
   }
  }
  for(const z of [s*4.02,s*5.723]){
   g.box(m.iron,[0,h-1.68,z],[137.88,.39,.663])
   g.box(m.honey,[0,h-1.944,z],[136.71,.112,.26])
  }
 }
}

// Measured, recessed glazing is copied into Yard's facade survey. It
// already accounts for room depth, pane reflections, seals and occupied
// office clusters. Outer fins leave the corners and floor returns visible.
function occupied(w:Works,x:number,y:number,z:number,rx:number,rz:number,h:number,skin:Coating,far:boolean){
 const g=w.g
 const inset=2.285
 const floorStep=h/Math.round(h/3.94)
 cast(w,m.jet,[x,y+h/2,z],rx,h,rz,2.61)
 for(const side of signs){
  const plumb=mul(Y,h/2-.394)
  const face=(at:V,axis:V,normal:V)=>{
   const p=at.map((v,i)=>v+axis[i]) as V, q=at.map((v,i)=>v-axis[i]) as V
   const shift=(v:V,s:number)=>v.map((a,i)=>a+s*plumb[i]) as V
   w.sheet(tile.offices,0xffffff,[shift(p,1),shift(q,1),shift(q,-1),shift(p,-1)],normal)
  }
  face([x,y+h*.5,z+side*(rz+.022)],mul(X,rx-inset-.51),mul(Z,side))
  face([x+side*(rx+.022),y+h*.5,z],mul(Z,rz-inset-.51),mul(X,side))
  for(const sign of signs){
   const base=x+(rx-inset-.412)*sign
   g.box(skin,[base,y+h*.5,z+side*(rz+.41)],[.863,h+.11,1.111])
   if(!far){
    g.box(m.brass,[base+sign*.427,y+h*.5,z+side*(rz+.46)],[.145,h-.397,1.066])
    g.box(m.iron,[x+(rx+.4)*sign,y+h*.5,z+side*(rz-inset-.429)],[1.041,h+.21,.823])
   }
  }
  if(far)continue
  for(let j=1;j<h/floorStep-.25;j+=2){
   g.box(m.iron,[x,y+j*floorStep,z+side*(rz+.157)],[2*(rx-inset),.158,.56])
   g.box(m.zinc,[x,y+j*floorStep-.11,z+side*(rz+.45)],[2*(rx-inset),.08,.178])
  }
 }
 stack(w,skin,[x,y,z],[h-.344,rx+.37,rz+.37,2.87],[h-.029,rx+.661,rz+.661,3.16],[h+.274,rx+.591,rz+.591,3.1])
}

// The chamfered blade and its stair tower are a single interlock. The
// fixed lower four storeys leave the ticket hall inset at grade.
function wing(w:Works,design:Design,high:boolean,far:boolean){
 const g=w.g
 const arcade=design==='arcade'
 const skin=arcade?porcelain:bronze, shade=arcade?turquoise:m.copper
 const top=high?(arcade?65:111):arcade?29.3:62.1
 const x=0,z=0
 const rx=15.43,rz=10.66
 if(far)cast(w,m.iron,[0,2.016,0],rx,5.432,rz,2.21)
 stack(w,m.iron,[x,0,z],[4.73,rx,rz,2.21],[6.47,rx+.98,rz+.67,3.23],[8.63,rx+.98,rz+.67,3.23])
 occupied(w,x,8.55,z,rx,rz,14.32,skin,far)
 cast(w,shade,[x,23.63,z],rx+.93,1.751,rz+.814,3.12)
 if(!high&&arcade){
  cast(w,m.talc,[x,25.121,z],rx+1.39,1.151,rz+1.39,3.66)
  cast(w,m.iron,[x-2.69,27.5,z],9.774,3.609,6.29,1.206)
 }else if(arcade){
  occupied(w,-1.088,24.5,z,12.821,9.888,top-24.5,shade,far)
  // A pair of dropped ceramic cheeks sprout from either side, tied
  // together at the top by an overhanging belvedere.
  for(const s of signs){
   stack(w,skin,[x,0,z+s*7.11],[24.3,2.43,3.33,.72,11.41],[42.2,2.19,3.299,.73,11.56],[68.77,1.13,2.331,.591,9.92])
   if(!far)g.beam(m.brass,[12.98,26,10.47*s],[10.71,68.27,9.548*s],.23,.237)
  }
  stack(w,skin,[0,0,0],[63.9,12.572,9.99,2.57],[66.324,15.61,11.67,3.22],[67.193,15.536,11.57,3.17],[67.573,14.966,11.193,3.12])
  occupied(w,-3.441,67.58,0,9.619,7.151,4.55,shade,far)
 }else{
  const cut=high?73.8:43.86
  occupied(w,0,24.481,0,15.01,10.071,cut-24.481,shade,far)
  cast(w,m.iron,[x,cut+.985,0],15.64,1.839,10.798,3.61)
  occupied(w,2.811,cut+1.91,0,11.382,9.77,top-cut-1.91,skin,far)
  for(const s of signs){
   stack(w,m.copper,[-12.751,0,s*6.97],[24.32,2.66,3.391,.7],[cut+7.24,2.66,3.39,.591],[top+6.75,1.13,1.841,.457,5.49])
   g.beam(m.brass,[-15.41,25,s*9],[-15.41,cut+7,s*9],.451,.519)
   if(!far){
    g.beam(m.iron,[-10,cut+5,s*9],[-6.67,top+6.671,s*8.428],.288,.276)
    g.box(m.honey,[-15.676,cut*.5+12.5,s*9],[.113,cut-26,.218])
   }
  }
  stack(w,m.iron,[2.89,0,0],[top,11.61,10.266,2.6],[top+1.747,11.662,10.313,2.6],[top+3.713,9.751,8.92,1.61,1.21])
  cast(w,shade,[7.381,top+4.574,0],5.154,2.255,7.2,1.836)
 }
 const roof=(arcade?high?72.48:29.3:top+5.72)
 const centre=arcade?-2.832:7.46
 const rise=arcade?high?6.04:3.27:high?10.38:6.51
 g.pipe(m.iron,[centre,roof-.24,0],[centre,roof+rise,0],.23,far?5:12,.082)
 if(!far){
  g.box(m.honey,[centre,roof+rise,0],[.258,.269,.246])
  w.lamp([centre,roof+rise+.027,0],0xff865f,.725,.59)
  for(let j=0;j<3;j++)cast(w,m.zinc,[centre+2.684,.327+roof,1.62-j*2.291],1.354,.843,.812,.151)
  for(const s of signs) {
   for(const y of [7.83,23.71]){
    g.box(m.iron,[0,y,s*(rz+.766)],[19.794,.316,.324])
    g.box(m.opal,[0,y,s*(rz+.954)],[19.427,.158,.082])
   }
   for(const sign of signs)g.box(gold,[sign*(rx-2.567),4.227,s*(rz+.112)],[1.15,8.442,.691])
  }
 }
 // Keep the atlas glazing, skip the pedestrian hardware survey at skyline distance.
 if(far)w.faces.length=0
}

export function architecture(mount:Mount){
 const {site,pose,part,far}=mount
 const arcade=site.design==='arcade'
 const roof=arcade?vault:blades
 part(site.design+' • station canopy',w=>roof(w,false,far),[pose()],w=>roof(w,true,false),165)
 const towers=[pose(46,0,31.025),pose(-48,0,-31.025,Math.PI)]
 if(!far){
  part(site.design+' • lobby',w=>vestibule(w,site.design,false),towers,w=>vestibule(w,site.design,true),55)
  part('lobby glass',lobbyGlass,towers)
 }
 for(const [i,p]of towers.entries()){
  part(site.design+(i===0?' • crown':' • pavilion'),w=>wing(w,site.design,i===0,far),[p])

 }
}
