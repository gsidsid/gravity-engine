import {flightPaint as p} from '../vessel/finish'
import {Shell,along,roll,tilt,tau,type Coating,type V} from '../vessel/geometry'
import type {AirLane} from '../simulation/aviation'
import type {Theme} from '../simulation/worlds'

// One unit in the fabricator is a metre at tender scale. The flight
// adapter selects an operating size within the surveyed volume. +X is
// forward, Y up, Z starboard, as on the player's ship.
const up=along([0,0,0],[0,1,0])
const gunmetal:Coating=[0x39434b,.34,.68]
const frame:Coating=[0x554e47,.42,.52]
const flash:Coating=[0xff3417,.18,7]
const gate:Coating=[0xa8f0ff,.23,8]
const tps:Coating=[0x81766b,.47,.21]
type Skin={stripe:Coating,hull:Coating,trim:Coating,utility:Coating}
function livery(theme:Theme,mk:number):Skin{
 const colors:Record<string,readonly number[]>={
   ice:[0xbcbdb3,0x8d9aaa,0xfcaa34,0xd3512e],
   badlands:[0xbdb2a1,0x91897c,0xc05429,0x476a6f],
   alpine:[0xb3bdb9,0x718082,0x30949b,0xe9912c],
 }
 const [a,b,c,d]=colors[theme]??colors.alpine
 return {hull:[mk?a:b,.391,.166],trim:[mk?b:a,.42,.25],
    stripe:[mk===1?c:d,.337,.086],utility:[mk===2?d:c,.398,.174]}
}

// A straight-through fan duct, wall thickness, intake guard, rotating
// compressor disk and insulated outboard fairing on each lifting station.
function fan(g:Shell,x:number,z:number,s:number,r:number,skin:Skin){
 const at:V=[x,.37,z]
 const rim=(m:Coating,points:[number,number][],n=32)=>
    g.turn(m,at,points.map(([y,b])=>[y*r,b*r]),n,up)
 rim(p.carbon,[[-.61,.71],[-.29,.87],[.39,.91],[.57,.81],[.57,.694],[.26,.65],[-.61,.65]])
 rim(skin.hull,[[-.29,.91],[-.15,1],[.28,1.02],[.51,.925],[.56,.805]])
 rim(skin.stripe,[[.34,1.002],[.41,.977]])
 rim(p.steel,[[.5,.913],[.59,.862],[.59,.711],[.48,.688]])
 rim(gunmetal,[[-.62,.668],[-.48,.825],[-.3,.913],[-.24,.911]])
 rim(p.shadow,[[.225,.654],[.225,.015]])
 rim(p.graphite,[[.219,.254],[.44,.218],[.58,.115],[.598,.003]])
 rim(p.nickel,[[.54,.153],[.549,.15]])
 rim(gate,[[-.553,.65],[-.621,.694],[-.629,.626],[-.594,.612],[-.594,.012]],24)
 for(let j=0;j<6;j++){
    const a=j*tau/6,c=Math.cos(a),n=Math.sin(a)
    const point=(b:number,h:number):V=>[x+b*r*c,.37+h*r,z+b*r*n]
    g.beam(p.tungsten,point(.199,.353),point(.739,.487),r*.055,r*.076)
    g.box(p.steel,point(.811,.608),[.118,.069,.129])
    const t=point(.955,-.031)
    g.pipe(p.carbon,[t[0],-.11,t[2]],[t[0],.86,t[2]],.082,8)
 }
 g.loft(skin.trim,[[-1.18,.09,.125,.046,0,-.43*s],[-.61,.44,.31,.12,0,-.094*s],
   [.43,.461,.383,.172,0,-.061*s],[1.07,.19,.119,.084,0,-.41*s]],[x,.42,z+s*.934*r])
 g.box(s>0?p.aqua:p.nav,[x+.068,.571,z+s*(.934*r+.304)],[.52,.079,.041],.009)
}

// A triangular, swept trailing spar with a chamfered fillet at its root.
function empennage(g:Shell,x:number,z:number,s:number,skin:Skin,flare:number){
 const root=[x,1.31,z] as V
 const section=(a:number,h:number,b:number):V=>[root[0]+a-h*.55,root[1]+h,root[2]+s*(h*flare+b)]
 function foil(m:Coating,y:number,a:number,b:number,t:number,h:number,c:number,d:number,r:number){
   const point=(top:boolean,rear:boolean,face:number)=>top?section(rear?c:d,h,face*r):section(rear?a:b,y,face*t)
   for(const face of [-1,1])
     g.face([point(false,true,face),point(true,true,face),point(true,false,face),point(false,false,face)],m,[0,0,s*face])
   for(const back of [false,true])g.face([point(false,back,-1),point(true,back,-1),point(true,back,1),point(false,back,1)],m,[back?-1:1,back?-.5:.5,0])
   g.face([point(true,false,1),point(true,true,1),point(true,true,-1),point(true,false,-1)],m,[0,1,0])
 }
 foil(p.graphite,-.72,-1.47,2.21,.52,.37,-1.48,1.85,.39)
 foil(skin.hull,.37,-1.48,1.85,.39,2.71,-.92,.838,.157)
 foil(skin.stripe,2.71,-.92,.838,.157,3.07,-.837,.67,.11)
 foil(p.steel,3.07,-.837,.67,.11,3.44,-.747,.39,.081)
 g.beam(flash,section(-.712,3.455,0),section(-.34,3.455,0),.061)
 g.beam(p.carbon,section(-1.44,.496,.358),section(-1.05,2.31,.211),.127,.136)
}

function drive(g:Shell,x:number,z:number,r:number){
 const at:V=[x,.57,z]
 const ring=(m:Coating,profile:[number,number][])=>g.turn(m,at,profile.map(([a,b])=>[r*a,r*b]),24)
 ring(p.graphite,[[-.71,.84],[-.29,1],[.57,1],[.97,.781]])
 ring(p.steel,[[-.35,1],[-.282,1.071],[-.04,1.06],[.009,1]])
 ring(p.tungsten,[[-1.01,.73],[-.698,.869],[-.293,.961]])
 ring(p.carbon,[[-.46,.98],[-1.11,.78],[-1.12,.651],[-.728,.54]])
 ring(p.neon,[[-.973,.647],[-.952,.631],[-.886,.581]])
 ring(gate,[[-.78,.618],[-.78,.028]])
 for(let j=0;j<12;j++){
   const a=j*tau/12,u=Math.cos(a)*r,v=Math.sin(a)*r
   g.beam(j%3===0?p.steel:frame,[x-r*.759,.57+.91*u,z+.91*v],[x+r*.484,.57+.985*u,z+.985*v],.102,.108)
 }
}


// Raised observation blister, with a small under-nose lidar and a crew
// escape seam. The frame follows the same sweep as the heat shield.
function bridge(g:Shell,skin:Skin,x:number,y:number,z:number){
 const root:V=[x,y,z]
 g.loft(skin.trim,[[-2.51,.39,.78,.27,-.17],[-1.24,1.08,1.41,.53,.19],
   [.45,1.13,1.48,.63,.13],[2.98,.441,.79,.232,-.33],[3.29,.239,.657,.203,-.394]],root)
 g.loft(p.canopy,[[-1.61,.438,1.187,.246,.781],[-.357,.532,1.472,.31,.875],
   [.772,.503,1.484,.311,.69],[2.697,.205,.938,.167,.024],[2.89,.081,.802,.06,-.114]],root)
 g.loft(skin.hull,[[-1.655,.127,1.13,.082,1.19],[-.257,.082,1.204,.044,1.412],
   [.871,.087,1.128,.061,1.227]],root)
 for(const s of [-1,1]){
   g.beam(p.graphite,[x+.718,y+1.17,z+s*1.196],[x+1.119,y+.32,z+s*1.406],.093,.096)
   g.beam(p.carbon,[x+2.59,y+.09,z+s*.96],[x+1.5,y+.23,z+s*1.29],.082,.122)
   g.beam(p.graphite,[x-.239,y+1.36,z+s*1.255],[x-.31,y+.143,z+s*1.518],.09,.15)
   g.box(p.lamp,[x+2.91,y-.347,z+s*.695],[.393,.088,.193],.033)
   g.pipe(p.tungsten,[x+2.827,y-.611,z+s*.625],[x+3.71,y-.698,z+s*.678],.057,9,.031)
 }
 g.turn(p.carbon,[x+3.16,y-.51,z],[[0,.22],[.141,.236],[.218,.209],[.219,.01]],12)
 g.pipe(p.cyan,[x+3.3,y-.51,z],[x+3.39,y-.51,z],.119,12)
}

// The lighter slings its payload below a through truss. A box convoy
// and a pair of return flasks use different mechanical attachment points.
function lighter(g:Shell,skin:Skin,mk:number){
 g.loft(gunmetal,[[-9.2,.451,1.262,.227],[-6.6,.828,2.181,.412],[6.68,.874,2.07,.481],[9.99,.398,1.171,.319]], [0,.69,0])
 g.loft(skin.hull,[[-8.9,.38,1.121,.16],[-5.32,.47,2.01,.26],[5.04,.49,1.912,.23],[9.58,.24,.827,.15]], [0,1.427,0])
 bridge(g,skin,7.1,1.76,0)
 g.box(skin.stripe,[-.9,1.964,0],[11.19,.123,1.077],.038)
 for(const s of [-1,1]){
    const offset=s*2.06
    const z=s*1.667
    drive(g,-8.541,s*1.297,1.021)
    g.beam(p.graphite,[-7.48,1.15,offset],[6.77,1.34,offset],.621,.589,.098)
    g.beam(skin.trim,[-6.762,.069,s*3.17],[5.57,.069,s*3.17],.517,.328,.082)
    for(let j=0;j<8;j++){
       const a=-6.41+j*1.45
       const p0=[a,1.231,offset] as V
       const p1=[a+.654,.096,s*3.17] as V
       g.beam(frame,p0,p1,.23,.31)
       g.beam(skin.hull,p1,[a+1.45,1.231,offset],.239,.323)
       g.pipe(p.steel,[a,1.723,z],[a+1.441,1.723,z],.156,8)
    }
    if(mk===1){
       const origin:V=[-.587,-1.79,z]
       g.turn(skin.hull,origin,[[-6.536,.324],[-6.207,.872],[-5.52,1.343],[-4.94,1.46],[4.98,1.46],[5.592,1.331],[6.212,.79],[6.412,.294]],24)
       for(let j=-2;j<=2;j++){
          g.turn(j===0?skin.stripe:p.steel,origin,[[j*2.44-.201,1.453],[j*2.44-.131,1.55],[j*2.44+.126,1.55],[j*2.44+.207,1.453]],24)
       }
       g.pipe(p.tungsten,[-7.21,-1.79,z],[6.01,-1.79,z],.372,14)
       for(const side of [-1,1])g.pipe(p.bronze,[side*5.27-.57,-1.79,z],[side*5.28-.57,.143,z],.29,12)
    }else{
      const count=mk===0?3:4
      const w=11.986/count
      for(let j=0;j<count;j++){
         const x=-6.615+w*(j+.5)
         const tint=j%2===0?skin.stripe:mk===0?tps:skin.trim
         g.box(tint,[x,-1.602,z],[w-.143,3.164,3.21],.242)
         g.box(p.carbon,[x,-1.602,s*3.286],[w-.429,2.328,.049],.021)
         g.box(tint,[x,-1.602,s*3.341],[w-.596,2.121,.119],.023)
         for(let i=0;i<6;i++)g.beam(j%2?skin.trim:frame,[x+(i-2.665)*(w-.783)/6,-2.62,s*3.433],[x+(i-2.331)*(w-.783)/6,-.553,s*3.433],.119,.143)
         for(const h of [-.217,-2.99]){
           g.beam(p.steel,[x-w*.442,h,s*3.231],[x+w*.442,h,s*3.231],.186)
           for(const edge of [-1,1])g.box(gunmetal,[x+edge*w*.41,h,s*3.226],[.301,.366,.299],.041)
         }
      }
    }
    for(const end of [-1,1]){
      const x=end*5.962-.38
      g.loft(skin.hull,[[-1.373,.48,1,.366],[-1,.758,1.44,.42],[1.02,.553,1.342,.211],[1.46,.214,.997,.119]],[x,.693,s*3.169])
      g.beam(p.graphite,[x,1.07,s*2.84],[x+end*.56,.32,s*6.54],.959,1.623,.098)
      g.beam(skin.hull,[x,1.444,s*2.7],[x+end*.56,.679,s*6.52],.364,1.472,.076)
      g.beam(gunmetal,[x,.14,s*2.69],[x,-2.981,s*3.013],.377,.338,.051)
      fan(g,x+end*.77,s*7.55,s,1.981,skin)
    }
    empennage(g,-6.687,s*3.299,s,skin,.589)
 }
}

function ferry(g:Shell,skin:Skin,mk:number){
 g.loft(p.graphite,[[-10.17,.624,.798,.373,-.14],[-7.46,1.602,2.199,.781,.12],
   [-3.74,2.03,2.42,1.13,.25],[5.75,1.96,2.386,1.159,.162],[9.61,1.013,1.602,.69],[11.18,.287,.94,.24,-.31]])
 g.loft(skin.hull,[[-10.6,.331,1.34,.227],[-6.84,.812,2.606,.487],[6.14,.927,2.55,.722],[9.76,.55,1.778,.267],[11.35,.179,.68,.106]], [0,-.734,0])
 g.loft(skin.trim,[[-8.76,.351,1.515,.239,.74],[-3.7,.47,2.27,.322,1.711],[5.39,.469,2.119,.291,1.732],[9.41,.143,1.109,.1,.79]])
 bridge(g,skin,7.101,1.48,0)
 for(const s of [-1,1]){
   g.loft(p.canopy,[[-7.41,.228,.219,.122],[-4.6,.601,.367,.21],[4.86,.569,.29,.18],[7.89,.21,.154,.104,0,-s*.55]],[0,.74,s*2.111])
   g.loft(skin.stripe,[[-8.3,.131,.187,.081],[-4.2,.147,.238,.054],[5.62,.141,.227,.053],[8.47,.073,.134,.051,0,-s*.632]],[0,.09,s*2.342])
   for(let j=0;j<15;j++){
      const x=-5.43+j*.761,z=s*(2.487-.0027*(x+3)**2)
      g.beam(skin.trim,[x-.19,1.347,z],[x+.11,.143,z],.105,.119)
      if(j!==10&&j%3!==mk)g.box(p.warm,[x+.243,.861,z],[.38,.056,.069])
   }
   for(const x of [-4.53,.642,4.036]){
      g.box(skin.hull,[x,.71,s*2.468],[.96,1.742,.198],.064)
      g.box(p.canopy,[x,.864,s*2.599],[.52,.567,.053],.022)
      g.box(p.carbon,[x,.169,s*2.575],[.42,.098,.053],.02)
   }
   g.loft(skin.hull,[[-2.76,.129,.111,.068,0,s*6.24],[-1.18,.209,1.341,.112,0,s*5.286],[.175,.38,2.02,.199,0,s*3.37],[3.65,.361,1.47,.068,0,s*1.25],[5.189,.19,.41,.029,0,s*.74]], [-4,.148,0],roll(-s*.086))
   g.beam(p.steel,[-4.67,.031,s*6.093],[-4.18,.15,s*2.11],.61,1.677,.099)
   g.beam(skin.trim,[4.33,-.21,s*1.61],[3.791,.432,s*4.382],.66,1.06,.082)
   fan(g,3.72,s*5.354,s,1.486,skin)
   fan(g,-5.781,s*7.661,s,2.149,skin)
   drive(g,-8.98,s*1.443,.996)
   empennage(g,-7.003,s*1.918,s,skin,.774)
 }
 g.box(skin.utility,[-.583,2.238,0],[8.692,.263,1.08],.083)
 for(let i=0;i<9;i++)g.box(p.graphite,[-3.515+i*.471,2.353,0],[.225,.11,.831],.046)
}

function tender(g:Shell,skin:Skin,mk:number){
 const pilot=mk===0?-1:1
 g.loft(skin.trim,[[-8.8,.627,.853,.418],[-5.872,1.729,1.87,.991],[1.7,1.831,2.61,.961],[6.871,1.381,2.17,.693],[9.68,.586,.965,.397]])
 bridge(g,skin,4.441,1.53,pilot*1.187)
 drive(g,-8.137,0,1.503)
 // A telescoping survey probe and a sprung reel beam opposite the crew.
 const z=-pilot*1.872
 g.pipe(p.graphite,[.723,1.713,z],[8.439,1.713,z],.628,19,.372)
 g.pipe(p.tungsten,[7.881,1.713,z],[10.412,1.713,z],.273,18,.184)
 g.pipe(p.nickel,[10.414,1.713,z],[11.415,1.713,z],.134,12,.089)
 g.pipe(p.cyan,[11.414,1.713,z],[11.507,1.713,z],.063,12)
 for(const s of [-1,1]){
   fan(g,-4.327,5.521*s,s,2.214,skin)
   fan(g,4.844,4.367*s,s,1.61,skin)
   g.loft(skin.hull,[[-6.523,.847,.938,.513,0,0],[-4.469,1.046,1.118,.52,.022,0],[.761,.881,1.016,.461,.075,-s*.183],[6.988,.646,.641,.354,.087,-s*.617],[7.773,.227,.424,.184,.141,-s*.684]],[0,.074,s*2.691])
   empennage(g,-5.11,s*2.347,s,skin,.259)
   g.beam(skin.stripe,[-3.544,1.158,s*2.796],[5.113,.93,s*2.343],.212,.437,.056)
   g.pipe(p.tungsten,[-4.721,-.41,s*4.122],[4.554,.05,s*3.187],.138,12)
   g.beam(gunmetal,[-4.329,-.093,s*3.103],[-4.273,.294,s*4.199],.517,.723)
   g.beam(skin.stripe,[4.91,.037,s*2.209],[4.871,.32,s*3.78],.329,.671)
   g.turn(mk===2?tps:skin.utility,[-.988,-1.416,s*1.621],[[-5.949,.067],[-5.799,.665],[-5.119,1.01],[4.981,1.01],[5.445,.855],[5.784,.393],[5.789,.003]],20)
   for(let k=0;k<4;k++){
     const x=k*2.37-4.632
     g.pipe(p.steel,[x,-1.41,s*1.621],[x+.24,-1.41,s*1.621],1.092,16)
     g.box(p.carbon,[x,-.116,s*3.421],[1.29,.791,.201],.086)
     for(let j=0;j<5;j++)g.box(p.steel,[x+.226*j-.447,-.105,s*3.53],[.127,.606,.149],.034,tilt(.172))
   }
 }
 g.box(gunmetal,[-1,1.576,0],[4.981,.916,2.83],.307)
 g.turn(p.steel,[0,2,0],[[0,1.04],[.09,1.136],[.19,1.136],[.33,.81],[.33,0]],21,up)
 g.pipe(p.graphite,[0,2.214,0],[-.962,3.216,0],.386,12)
 g.loft(skin.stripe,[[-2.173,.139,.339,.076],[-1.67,.426,.57,.142],[.883,.411,.57,.162],[1.48,.247,.361,.119]],[-.966,3.161,0])
 g.box(p.canopy,[.517,3.123,0],[.21,.457,.663],.073)
 g.box(flash,[-2.481,3.606,0],[.374,.086,.12])
}

export function supportCraft(role:AirLane['fleet'],theme:Theme,issue:number){
  const g=new Shell(true), skin=livery(theme,issue)
  switch(role){
    case 'lighter':lighter(g,skin,issue);break
    case 'ferry':ferry(g,skin,issue);break
    case 'tender':tender(g,skin,issue);break
  }
  return g
}
