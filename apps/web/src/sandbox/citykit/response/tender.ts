import { metal } from '../../port/metalwork'
import { type Axes,type V,X,Y,Z } from '../../vessel/geometry'
import { casing,folded,tray,sides,iron,charcoal,steel,cast,zinc,copper,caution } from '../crown/shop'
import { hatch } from '../crown/service'
import { type Unit,warning,rubber,white } from './work'

export const berth=-6.28
const along:Axes=[Z,X,Y]
const tread=metal.elastic(0x25272a)

// True rolling contact at y=0. The protected planetary hub projects
// through the tyre sidewall. The inner end picks up the live axle.
function wheels(a:Unit,z:number,r:number) {
  const {g,at,near,lod,cold,block}=a
  const wide=cold?.386:.326
  const gauge=cold?1.607:1.669
  const pitch=near?20:lod?12:8
  if(lod)g.pipe(iron,at(berth-gauge,r,z),at(berth+gauge,r,z),.207,10)
  for(const s of sides){
    const x=berth+s*gauge
    const axes:Axes=[[s,0,0],Y,[0,0,s]]
    const c=at(x,r,z)
    const k=wide
    if(!lod) {
      g.turn(tread,c,[[-k,0],[-k,r],[k,r],[k,0]],pitch,axes)
      continue
    }
    g.turn(tread,c,near?[
      [-k,0],[-k,r*.763],[-k*.951,r*.91],[-k*.721,r],[-.041,r],[-.023,r*.949],
      [.023,r*.949],[.041,r],[k*.719,r],[k*.954,r*.91],[k,r*.777],[k,r*.643],[k*.87,r*.57],
    ]:[[-k,0],[-k,r*.883],[-k*.672,r],[k*.713,r],[k,r*.883],[k,r*.612]],pitch,axes)
    g.turn(a.seam,c,near?[[k*.87,r*.57],[k*1.006,r*.595],[k*1.091,r*.572],[k*1.091,r*.407],
      [k*.891,r*.374],[k*.891,0]]:[[k,r*.612],[k,0]],pitch,axes)
    if(!near)continue
    g.turn(cold?a.insulator:a.red,c,[[k*.88,r*.299],[k*1.149,r*.293],[k*1.209,r*.212],[k*1.209,0]],12,axes)
    for(let i=0;i<6;i++){
      const q=i*Math.PI/3
      const y=r*(1+.504*Math.cos(q)),d=z+.504*r*Math.sin(q)
      block(steel,x+s*k*1.092,y,d,.037,.071,.068)
    }
    // Brake line and keeper run under the longitudinal fender.
    block(iron,x,r*2+.098,z,k*2.233,.114,1.685)
    for(const u of sides) {
      a.bar(cold?a.paint:a.seam,[x,r*2+.09,z+u*.722],[x,r*2-.127,z+u*.939],.127,k*1.967)
    }
  }
}

// A roof-mounted foam monitor on a slewing cradle. The water feed is
// socketed below the trunnion. Leave a dark throat inside the exit lip.
export function monitor(a:Unit,x:number,y:number,z:number){
  const { turn,block,at,g,near,lod,hot }=a
  const n=near?16:lod?10:6
  if(!lod){
    block(iron,x,y+.447,z,.727,.894,.871)
    block(a.red,x,y+.831,z+.867,.384,.364,2.49)
    return
  }
  turn(iron,x,y,z,[[0,.642],[.164,.642],[.257,.533],[.257,0]],n)
  turn(a.red,x,y,z,[[.25,.472],[.439,.472],[.479,.353],[.479,0]],n)
  for(const s of sides) {
    const u=x+s*.298
    block(a.paint,u,y+.721,z,.186,.679,.467,.045)
    g.pipe(zinc,at(x+s*.124,y+.959,z),at(x+s*.441,y+.959,z),.136,n)
  }
  const c=at(x,y+.951,z)
  g.turn(iron,c,[[-.576,0],[-.576,.217],[-.486,.27],[.379,.27],[.436,.204],[1.682,.204]],n,along)
  g.turn(hot?copper:a.red,c,[[1.682,.204],[1.842,.251],[2.013,.251],[2.182,.185],[2.182,.116]],n,along)
  g.turn(charcoal,c,[[2.182,.116],[1.839,.101],[1.839,0]],n,along)
  if(!near)return
  for(const q of [.707,1.453])g.turn(steel,c,[[q,.201],[q,.237],[q+.078,.237],[q+.078,.201]],14,along)
  block(iron,x-.233,y+.716,z+.764,.196,.183,.684,.03)
  block(a.light,x-.233,y+.714,z+1.107,.116,.081,.038)
  a.tube(rubber,[[x,y+.327,z-.14],[x,y+.327,z-.764],[x,y+.56,z-.997],
    [x,y+.764,z-.997],[x,y+.938,z-.823],[x,y+.938,z-.473]],.101,.129,10)
}

// The cab has a laminated split windscreen, a lower deflector and a
// short steel brow. All three share the same stations in side elevation.
function cab(a:Unit,z:number){
  const {block,lod,near,hot,cold,pane,bar}=a
  const x=berth,r=1.937
  const belt=hot?2.614:cold?2.416:2.256
  const rake=hot?.806:cold?.389:.611
  const roof=hot?3.817:cold?4.083:3.899
  const lip=z-rake
  folded(a,x-r,x+r,[
    [z-3.737,1.533,iron],[z-3.737,roof-.31,a.red],[z-3.427,roof,a.paint],
    [lip-.104,roof,a.seam],[lip,roof-.104,pane],[z,belt,a.red],
    [z,1.831,cast],[z-.298,1.533,iron],
  ],a.red)
  block(iron,x,1.065,z-.26,3.817,.737,.913)
  block(a.red,x,1.56,z-.129,4.067,.437,.891,.107)
  if(!lod)return
  const f=z+.306
  block(charcoal,x,1.529,f,2.153,.37,.146,.026)
  block(steel,x,1.414,f+.077,1.826,.066,.062)
  for(const s of sides){
    const U=x+s*1.531
    block(iron,U,1.634,f-.026,.638,.256,.146)
    block(white,U,1.652,f+.031,.473,.107,.064)
    block(warning,U+s*.275,1.613,f+.015,.061,.183,.096)
    // Trapezoidal door glass set behind its own edge posts.
    const q=x+s*r
    const sill=belt+.032
    const line:[number,number][]=[
      [z-3.177,sill],[z-3.177,roof-.257],[lip-.264,roof-.257],[z-.276,sill],
    ]
    const glass=line.map(([v,y]):V=>a.at(q+.021*s,y,v))
    a.g.face(glass,pane,[s,0,0])
    for(let j=0;j<4;j++){
      const [v,y]=line[j],[w,b]=line[(j+1)%4]
      bar(iron,[q+s*.018,y,v],[q+s*.018,b,w],.104+j*.005,.114+j*.005)
    }
    block(a.reflector,q,belt-.178,z-1.829,.057,.168,2.785)
    if(!near)continue
    block(charcoal,q+s*.018,roof-.831,z-2.457,.09,roof-.253-sill,.11)
    block(a.red,q+s*.047,belt-.478,z-1.623,.117,.319,2.481,.026)
    block(steel,q+s*.111,belt-.438,z-2.358,.049,.082,.39)
    block(iron,q+s*.029,belt+.076,z-.547,.099,.146,.241)
    bar(zinc,[q,belt+.076,z-.547],[q+s*.271,belt+.393,z-.671],.062)
    block(a.seam,q+s*.267,belt+.493,z-.67,.219,.424,.172,.033)
  }
  for(const i of [-1,0,1]){
    const u=x+i*1.899
    bar(i?a.red:iron,[u,belt-.11,z],[u,roof-.019,lip],i?.152:.123,.163)
  }
  block(a.seam,x,roof-.051,lip-.053,4.194,.169,hot?.976:.438,.046)
  if(cold) {
    // Heated debris plough rides above the ground at the front axle.
    block(iron,x,.783,z+.371,4.327,.363,.395,.092)
    tray(a,a.band,.302,[[x-2.246,z+.31],[x,z+.89],[x+2.246,z+.31]],.297,.623)
  }
  if(!near)return
  for(let j=0;j<4;j++)block(j%3===1?zinc:a.seam,x,1.478+j*.062,f+.076,1.746,.026,.048)
  for(const s of sides) {
    block(iron,x+s*1.453,roof+.047,z-1.644,.586,.122,.287)
    block(warning,x+s*1.457,roof+.151,z-1.661,.496,.149,.234,.025)
    const height=roof-.104-belt
    const point=(u:number,k:number):V=>[x+s*u,belt+k*height,z-rake*k+.029]
    bar(iron,point(1.445,-.031),point(.254,.176),.046)
    bar(zinc,point(1.727,.122),point(.528,.331),.037)
    const [x0,y0,z0]=point(1.696,.128)
    block(iron,x0,y0,z0-.023,.091,.073,.106)
  }
}

function pumps(a:Unit,start:number,end:number){
  const {block,near,hot,cold,lod}=a
  const l=end-start,x=berth,z=(start+end)*.5
  const top=cold?3.719:hot?2.136:3.42
  casing(a,x,z,[[1.601,3.924,l,.267,iron],[1.876,3.964,l,.279,a.red],
    [top-.113,3.964,l,.279,zinc],[top,3.738,l-.226,.213,a.paint]],a.seam)
  if(hot){
    for(const k of sides) {
      const u=x+k*.88
      a.g.turn(a.paint,a.at(u,top+.682,z),[
        [-4.292,0],[-4.292,.463],[-4.052,.704],[-3.956,.754],
        [3.848,.754],[4.074,.527],[4.074,0]],
        near?20:lod?12:8,along)
      if(!lod)continue
      for(const q of [-3.1,-.843,2.532])block(iron,u,top+.693,z+q,1.627,1.61,.163,.082)
    }
    block(iron,x,3.629,z+3.348,3.811,.221,1.607)
  }
  const base=hot?3.7395:top
  const q=z+3.282
  monitor(a,x,base,q)
  if(!lod)return
  const hatchZ=z+l*.5-3.79
  if(!hot){
    hatch(a,x,hatchZ,top,2.831,3.618,cold?a.insulator:a.red,.147)
    // Stowed extension ladder and weather-tight breathing set case.
    const v=start+2.782
    for(const k of sides)block(steel,x+.724+k*.399,top+.132,v,.088,.289,4.089)
    const count=near?12:5
    for(let i=0;i<count;i++)block(i%6?cast:a.band,x+.726,top+.206,v+3.837*(i/(count-1)-.5),.764,.11,.073)
    hatch(a,x-.577,v,top,1.345,3.902,a.seam,.387)
    if(near)for(const k of sides)block(a.red,x-.581,top+.382,v+k*1.071,1.254,.13,.163)
  }else if(near){
    for(const s of sides){
      a.g.pipe(copper,a.at(x+s*.88,top+.682,z-4.153),a.at(x+s*.88,top+.682,z-4.623),.223,12)
      a.g.pipe(a.red,a.at(x+s*.88,top+.682,z-4.577),a.at(x+s*.88,top+.682,z-4.781),.157,12)
    }
  }
  for(const s of sides) {
    const u=x+s*1.971
    block(a.reflector,u,1.946,z,.073,.12,l-.626)
    if(!hot){
      const n=cold?3:4
      const step=(l-.919)/n
      for(let i=0;i<n;i++) {
        const v=z+step*(i+.5-n*.5)
        block(iron,u,2.611,v,.109,1.017,step-.08)
        block(cold?a.paint:i===2?zinc:cast,u+s*.065,2.594,v,.052,.913,step-.183)
        if(!near)continue
        for(let k=0;k<6;k++)block(k===0?steel:iron,u+s*.091,2.237+k*.144,v,.021,.023,step-.281)
        block(a.red,u+s*.118,2.323,v-.104,.071,.118,.371)
      }
    }else{
      block(iron,u,2.234,z+2.625,.329,.798,2.547)
      block(a.band,u+s*.196,2.316,z+2.59,.091,.43,2.12)
    }
    const v=z-l*.5+.25
    block(iron,x+s*1.358,1.139,v,.71,.711,.372)
    block(warning,x+s*1.365,1.061,v-.185,.512,.257,.062)
    if(!near)continue
    for(const j of [-1,0,1]){
      const v=z+j*.466+.866
      a.g.pipe(steel,a.at(u-s*.208,1.542,v),a.at(u+s*.091,1.542,v),.168,12)
      a.g.pipe(j?iron:caution,a.at(u+s*.071,1.542,v),a.at(u+s*.136,1.542,v),.142,10)
    }
    if(!hot) {
      block(charcoal,x+s*1.526,top+.117,z-.633,.14,.243,6.809)
      block(steel,x+s*1.528,top+.246,z-.633,.075,.075,6.996)
    }
  }
}

export function tender(a:Unit){
  const {block,hot,cold,lod}=a
  const back=cold?-5.518:hot?-4.343:-4.765
  const nose=cold?10.064:hot?9.771:9.814
  block(iron,berth,1.086,(nose+back)*.5,2.772,1.099,nose-back-.439,.076)
  block(charcoal,berth,1.263,back+.213,3.828,.682,.51)
  const axles=cold?[back+1.194,back+3.225,2.023,nose-2.61]:[back+1.386,back+3.597,nose-2.293]
  for(const z of axles)wheels(a,z,cold?.766:.782)
  pumps(a,back,nose-3.776)
  cab(a,nose)
  if(!lod)return
  for(const s of sides) {
    const x=berth+s*1.698
    block(iron,x,.931,nose-.963,.553,.259,.901)
    block(steel,x,.845,nose-.957,.598,.094,.822)
    if(a.near)for(let j=0;j<4;j++)block(rubber,x,.901,nose-1.241+j*.177,.632,.052,.049)
  }
}
