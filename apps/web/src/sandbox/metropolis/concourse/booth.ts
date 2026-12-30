import { type Works, up } from '../../port/kit'
import { metal, press, milled, captive, formedTube } from '../../port/metalwork'
import { letters } from '../../frontage/sign'
import { standardOf } from '../../citykit/letterpress/measure'
import { type Coating, X, Y, Z, type V } from '../../vessel/geometry'
import {type Mount,finish as m, signs, panel, cast, floor } from './section'

const ink=metal.enamel(0x1c3442),oak=metal.enamel(0x8c4e31)
const chrome=metal.turned(0xb1aca2)


// Keep every key on the same cap line, in the local civic typeface.
// Lit route keys and painted vehicle plates use different finishes.
export function text(w:Works,str:string,at:V,h:number,coat:Coating=m.opal) {
 letters(w,str,at,X,[0,-1,0],h,coat[0],coat[2]===m.opal[2],standardOf(w))
}
function clock(w:Works,x:number,y:number,z:number,close:boolean) {
 const g=w.g,p:V=[x,y,z]
 g.turn(m.graphite,p,[[-.13,0],[-.13,.489],[-.09,.523],[.061,.523],[.12,.464],[.12,0]],close?48:16,[Z,X,Y])
 g.turn(m.brass,p,[[.087,.499],[.151,.457],[.151,.413],[.12,.396]],close?48:16,[Z,X,Y])
 for(let j=0;j<(close?60:12);j++){
  const a=j*Math.PI*2/(close?60:12),mark=(r:number):V=>[x+r*Math.sin(a),y+r*Math.cos(a),z+.131]
  const major=!close||j%5===0
  g.beam(major?m.honey:m.zinc,mark(major?.301:.359),mark(.389),major?.027:.009,.012)
 }
 g.beam(m.cloud,[x-.124,y-.116,z+.151],[x+.192,y+.163,z+.151],.029,.021)
 g.beam(m.opal,[x+.056,y-.062,z+.174],[x-.219,y+.238,z+.174],.022,.015)
 g.pipe(m.brass,[x,y,z+.122],[x,y,z+.203],.041,16)
}

// Small information panel with three independent routes and changeovers.
// Route keys use light, stroke and order rather than an arbitrary texture.
function map(w:Works,x:number,y:number,z:number,close:boolean){
 const g=w.g
 if(close){
  milled(g,m.iron,[x,y,z],2.62,1.484,.21,.157,.021)
  press(g,chrome,[x,y,z+.08],[[0,2.549,1.411,.133],[.055,2.504,1.366,.109],[.052,2.401,1.248,.096],[.017,2.384,1.231,.086,m.graphite]])
 }else g.box(m.iron,[x,y,z],[2.619,1.482,.19])
 panel(w,ink,x,y,z+.111,2.402,1.249)
 const point=(a:number,b:number):V=>[x+a,y+b,z+.119]
 for(let j=0;j<3;j++){
  const v=.275-j*.287,coat=[m.cloud,m.green,m.honey][j]
  text(w,['A1','B2','C3'][j],point(-.931,v),.144,coat)
  const elbow=.204-j*.318
  const line=[point(-.691,v),point(elbow,v),point(elbow+.121,v+.121),point(1.047,v+.121)]
  for(let k=1;k<4;k++)g.beam(coat,line[k-1],line[k],.023,.011)
  if(close){
   for(const u of [-.623,.449,.765,.997]){
    const p=point(u,v+(u>0?.121:0))
    g.pipe(m.ivory,p,[p[0],p[1],p[2]+.012],.047,12)
    g.pipe(ink,[p[0],p[1],p[2]+.011],[p[0],p[1],p[2]+.018],.02,10)
   }
  }
 }
 if(close)for(const t of signs)for(const u of signs)captive(g,[x+t*1.244,y+u*.534,z+.128],.048,false)
}

function interior(w:Works,bar:boolean,close:boolean) {
 const g=w.g,mark=bar?oak:ink
 g.box(mark,[0,2.046,-4.766],[10.786,4.212,.297])
 g.box(m.iron,[0,4.076,-2.413],[10.88,.39,4.746])
 cast(w,m.jet,[0,4.398,-1.912],5.761,.478,3.34,.427)
 cast(w,m.zinc,[0,4.121,-1.854],5.72,.112,3.257,.419)
 cast(w,m.ivory,[0,3.796,-1.641],5.546,.594,3.082,.322)
 cast(w,mark,[0,3.517,-1.648],5.614,.271,3.109,.348)
 for(const s of signs){
  g.box(m.iron,[s*5.219,1.71,-2.463],[.397,3.531,4.718])
  g.box(m.brass,[s*5.173,1.728,-.043],[.227,3.421,.263])
  g.box(m.cloud,[s*5.196,1.811,.096],[.058,2.717,.058])
  g.box(m.opal,[s*2.481,3.374,-1.728],[3.678,.068,.175])
  w.lamp([s*2.481,3.19,-1.717],0xffca8e,2.535,-1.068)
 }
 // Counter with a recessed kick, raised brass nosing and an end return.
 const x=-1.161
 cast(w,m.graphite,[x,.131,-1.227],3.352,.268,.441,.127)
 cast(w,mark,[x,.594,-1.214],3.432,.775,.473,.189)
 cast(w,m.brass,[x,.943,-1.23],3.502,.078,.519,.216)
 cast(w,m.ivory,[x,1.051,-1.229],3.607,.164,.614,.246)
 panel(w,m.honey,x,.818,-.728,6.315,.044)
 for(const s of signs){
  g.box(mark,[x+s*2.089,1.346,-1.351],[.164,.571,.173])
  g.box(m.jet,[x+s*2.089,1.525,-1.16],[.824,.596,.119],close?.046:0)
  panel(w,m.dusk,x+s*2.089,1.525,-1.091,.764,.55)
  panel(w,m.green,x+s*2.089,1.516,-1.082,.29,.046)
 }
 // A sliding door, two fixed lights and a projecting service window.
 for(const u of [-4.761,-2.416,.001,2.42,3.696,4.902]){
  g.box(m.iron,[u,1.678,-.112],[.124,3.388,.193])
  if(close){
   g.box(m.zinc,[u,1.696,-.005],[.056,3.34,.064])
   g.box(m.brass,[u,2.765,-.003],[.138,.067,.108])
  }
 }
 for(const u of [2.113,2.722,3.17])g.box(m.iron,[0,u,-.106],[9.91,.077,.186])
 for(const u of [3.078,4.276]){
  panel(w,m.jet,u,.212,-.052,1.113,.346)
  g.box(m.brass,[u,1.32,-.052],[1.134,.091,.141])
  if(close){
   formedTube(g,chrome,[[u,1.31,-.045],[u,1.31,.141],[u,1.018,.141],[u,1.018,-.045]],.025,.069,9)
   g.box(m.green,[u,2.203,-.032],[.211,.038,.024])
  }
 }
 panel(w,ink,-1.157,.361,-.102,7.18,.693)
 panel(w,mark,0,3.745,1.457,9.73,.562)
 text(w,bar?'BAR':'RAIL',[0,3.754,1.471],.371)
 for(const s of signs){
  g.box(m.opal,[s*2.992,3.376,.839],[3.416,.121,.107])
  w.lamp([s*2.96,3.244,1.031],0xffdab4,2.619,-.618)
 }
 if(!close)return
 // Each face is machined once and re-used at the second unit.
 for(let j=0;j<37;j++){
  g.box(m.brass,[j*.187-4.54,.361,-.065],[.059,.591,.116])
 }
 for(let j=0;j<7;j++){
  const u=-4.252+j*1.417
  g.box(m.graphite,[u,4.471,-1.748],[.89,.482,3.625],.038)
  for(let k=0;k<6;k++)g.box(m.zinc,[u,4.713,-.428-.514*k],[.78,.083,.084])
 }
 for(const s of signs)for(let j=0;j<12;j++)g.box(oak,[s*4.989,1.711,-.667-j*.309],[.165,3.383,.132])
 for(const s of signs)g.box(m.zinc,[s*3.016,3.046,-3.11],[3.601,.066,.316])
 if(bar){
  const paints=[ink,m.brass,m.reed,m.copper,m.ivory]
  for(let j=0;j<3;j++){
   const y=.801+j*.589
   cast(w,m.brass,[-1.568,y,-4.193],3.183,.057,.311,.054)
   g.box(m.honey,[-1.568,y-.052,-4.211],[6.201,.047,.071])
   for(let k=0;k<17;k++){
    const p:V=[-4.372+k*.348,y+.03,-4.218]
    const stock=paints[(Math.floor(k/4)+j)%5]
    g.turn(stock,p,[[0,.085],[.019,.096],[.261,.096],[.312,.043],[.408,.043],[.429,0]],10,up)
    g.turn(m.ivory,p,[[.103,.097],[.206,.097]],10,up)
   }
  }
 }else map(w,-1.36,2.016,-4.249,true)
 clock(w,3.64,2.24,-4.491,true)
 for(const x of [-4.927,-1.128,2.611,4.446])g.pipe(m.zinc,[x,2.916,-3.198],[x,3.959,-3.198],.044,10)
}
function panes(w:Works){
 panel(w,m.clear,-1.157,1.429,-.119,7.135,1.369)
 panel(w,m.clear,3.655,1.263,-.121,2.356,1.678)
 panel(w,m.clear,0,2.662,-.118,9.647,1.046)
}

export function ticketing(mount:Mount){
 const {pose,part,far}=mount
 if(far)return
 for(const s of signs){
  const bar=s===1
  const p=pose(22.45,floor,s*17.229,bar?Math.PI:0)
  part('booth slab',w=>{
    cast(w,m.ground,[0,-.338,-2.56],5.488,.676,5.27/2,.126)
    for(const t of signs){
     stackPier(w,t)
    }
  },[p])
  part(bar?'café':'ticket office',w=>interior(w,bar,false),[p],w=>interior(w,bar,true),59)
  part('booth glass',panes,[p])
 }
}
function stackPier(w:Works,t:number){
 const g=w.g
 g.beam(m.iron,[t*4.47,-1.095,-4.411],[t*4.47,-5.683,1.417],.541,.551)
 g.box(m.iron,[t*4.47,-.919,-1.271],[.613,.615,6.49])
 g.box(m.iron,[t*4.47,-6.487,-4.427],[.644,12.171,.79])
}
export {clock,map}
