import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type Shell, X, Z } from '../../vessel/geometry'
import { station, type Station } from '../fitout/ballastKit.ts'
import { fixtureLight } from '../merchants/fixtureLight.ts'
import { serviceChart } from '../streetside/servicesLight.ts'
import { workStrips, type WorkStrip } from './taskOptics.ts'

const zinc=metal.satin(0x918e81), bright=metal.turned(0xb7b5ad), lining=metal.elastic(0x1f2524)
const enamel=metal.enamel(0x315457), black=metal.carbon(0x363b3a), oxidised=metal.satin(0x8c6044)
const rim=metal.turned(0xbb9156), cold=metal.enamel(0x435e72), alarm=metal.enamel(0xb64c34)
const ivory=metal.ceramic(0xc3c0ac), bronze=metal.enamel(0x87523c), straw=metal.enamel(0xbc8a3b)
const hands=[-1,1]

// The old workshop pieces already have a metric texture on every face.
// The hood and its reflector are in a shadow too small to resolve in the
// street grid. Record the low diffuse fill on the sheltered *stock*, as in
// the market halls. Only the new lenses and returns use the switched chart.
function fill(w:Works,first:number,ice:boolean,lamps:readonly WorkStrip[]){
  const {pos,norm,flats}=w.g, amount=fixtureLight(w,first)
  const sign=ice?1:-1
  for(let j=0,k=first*3;j<amount.length;j++,k+=3){
    const y=pos[k+1],ny=norm[k+1]
    if(ny<-.635||(ice&&ny>.33))continue
    let light=0
    for(const f of lamps){
      if(y<f.floor||y>f.h-.004)continue
      const u=f.end?-pos[k+2]:pos[k]
      const dn=f.end?norm[k]:norm[k+2]
      if(dn<-.075)continue
      const rise=f.h-y,depth=f.d-.007-(f.end?pos[k]:pos[k+2])
      const spill=Math.max(0,Math.abs(u-f.u)-f.width*.5+.025)
      if(depth<.002||depth>.411||rise>=f.reach)continue
      const reach=spill/(.089+.373*rise+.17*depth)
      if(reach>=1)continue
      const projection=(ny*rise+dn*depth)/Math.hypot(rise,depth,spill,.024)
      const mask=(1-reach*reach)*(1-(rise/f.reach)**2)*(1-(depth/.411)**2)
      light+=f.flux*mask*(.523*Math.max(0,projection)+.487*Math.max(0,dn))
    }
    if(light>.012)amount[j]=sign*Math.min(77,Math.round(76*light))
  }
  // Carry the same panel designation out to the unlit ends of a plane.
  // An interpolated material ID would otherwise cut the wash off sharply.
  for(const [v,n] of flats){
    if(v<first)continue
    const end=v+n-first
    for(let j=v-first;j<end;j++)if(amount[j]){
      for(let k=v-first;k<end;k++)if(!amount[k])amount[k]=sign
      break
    }
  }
}

// The lens is folded down below the cut-off. A tiny second facet returns
// the light to an operator whose eye is above the brow. A continuous
// folded cover, pressure strip, interlocked end castings and a captive
// screw pair let the front come off without pulling out the machine.
function hood(g:Shell,f:WorkStrip,id:number,colour:Coating,fine:boolean){
  const {h,u,d,width:w,root}=f
  const {fold,block,nut}=station(g,[0,0,0],f.end?X:Z)
  const rear=root-.0115
  block(black,u,w-.023,h+.014,h+.033,rear,d-.009)
  fold(colour,u,w,[[h+.019,d-.016],[h+.019,d+.001],[h+.032,d+.002],
    [h+.043,d-.012],[h+.056,rear-.002],[h+.029,rear-.002]],true)
  block(lining,u,w-.037,h+.012,h+.023,d-.041,d-.0006)
  const {uv}=g.content(),begin=uv.length
  fold(metal.ceramic(id===12?0xbdcdd3:0xd5c9ad),u,w-.058,[
    [h+.015,d-.031],[h,d-.027],[h,d-.011],[h+.005,d-.001],[h+.014,d],
  ],true)
  for(let i=begin+1;i<uv.length;i+=2)uv[i]=serviceChart(id,true)
  for(const s of hands){
    const p=u+s*(w*.5-.0135)
    block(colour,p,.024,h-.005,h+.028,d-.043,d+.003)
    if(fine){
      nut(zinc,p,h+.008,d+.003,.0057,.0017)
      fold(bright,p,.019,[[h+.014,d+.0012],[h+.016,d+.0033],[h+.018,d+.0028]])
    }
  }
  if(fine&&w>.34){
    // The bent clips close on the extrusion. Leave the centre of the
    // lens clear of the two spring retainers.
    for(const s of hands){
      const t=u+s*(w*.5-.047)
      fold(zinc,t,.0075,[[h+.021,d-.034],[h-.001,d-.031],[h-.002,d-.013],
        [h+.004,d+.0008],[h+.012,d+.0014],[h+.022,d-.001]])
    }
  }
}

function dial(s:Station,u:number,y:number,d:number,r:number,fine:boolean){
  const {point,t}=s,at=point(u,y,d),n=fine?24:12
  t.turn(zinc,at,[[0,r*.83],[r*.23,r],[r*.38,r],[r*.469,r*.903],[r*.469,r*.777],
    [r*.326,r*.777]],n)
  t.turn(ivory,at,[[r*.359,r*.84],[r*.359,0]],n)
  const count=fine?13:5
  for(let j=0;j<count;j++){
    const phi=-2.17+4.34*j/(count-1)
    const a=Math.sin(phi),b=Math.cos(phi),ri=j===0||j%3===0 ? .506 : .607
    const tick=(k:number)=>point(u+a*k*r,y+b*k*r,d+.36*r)
    t.beam(j===count-1?alarm:black,tick(ri),tick(.716),.027*r,.042*r)
  }
  t.beam(alarm,point(u+.13*r,y-.21*r,d+.389*r),point(u-.342*r,y+.492*r,d+.389*r),r*.048,r*.064)
  t.pipe(black,point(u,y,d+r*.294),point(u,y,d+r*.424),r*.092,8)
}

// A saltproof well and its capillary sight tube land on the outer
// barrel hoops. The painted public V2 tag is on the opposite axis.
function bath(s:Station,fine:boolean){
  const {t,point,block,nut,fold}=s
  const p=.032,y=.555
  block(black,p,.202,.432,.684,1.382,1.46)
  for(const v of [.483,.744]){
    block(enamel,p,.342,v-.023,v+.029,1.333,1.457)
    if(fine)for(const a of hands)nut(rim,p+a*.142,v,1.454,.011,.006)
  }
  dial(s,p,y,1.437,.116,fine)
  const c=.236
  for(const v of [.231,.746]){
    block(oxidised,c,.09,v-.019,v+.021,1.283,1.467)
    t.pipe(rim,point(c,v,1.433),point(c,v,1.525),.027,8)
    t.turn(zinc,point(c,v,1.433),[[.064,.029],[.075,.031],[.082,.026]],8)
  }
  const tube=(m:Coating,a:number,b:number,r:number)=>
    t.pipe(m,point(c,a,1.495),point(c,b,1.495),r,8)
  tube(ivory,.24,.732,.013)
  tube(enamel,.247,.443,.015)
  if(!fine)return
  for(const a of hands)t.pipe(bright,point(c+a*.018,.24,1.499),point(c+a*.018,.733,1.499),.004,6)
  for(const v of [.275,.698])tube(black,v-.012,v+.009,.025)
  for(let j=0;j<11;j++)tube(j===4?alarm:oxidised,.313+.032*j,.317+.032*j,.0165)
  fold(oxidised,p,.257,[[.656,1.425],[.678,1.49],[.673,1.516],[.666,1.519]])
}

// The pressman's switch is clear of the swinging lever and the keeper.
// Fold the latch guard back into the frame, with a palm stop low enough
// to operate while standing behind the safety mesh.
function crusher(s:Station,fine:boolean){
  const {t,block,nut,point,fold}=s
  const brow=station(t,[0,0,0],Z)
  for(const u of [-.254,.204]){
    brow.block(black,u,.051,1.547,1.643,-.085,.223)
    brow.fold(bronze,u,.056,[[1.516,-.054],[1.526,.052],[1.582,.193],
      [1.612,.258],[1.639,.213],[1.619,-.051]],true)
    if(fine)brow.nut(zinc,u,1.576,.175,.01,.014)
  }
  // The guard is worn where the user lifts it. It is a separate
  // rotating part, with no bridge across the ram or hinge pins.
  brow.fold(zinc,-.089,.535,[[1.367,.229],[1.356,.244],[1.356,.267],
    [1.37,.272],[1.382,.264],[1.383,.236]],true)
  const u=.148,y=1.143
  block(black,u,.167,.964,1.302,.406,.45)
  block(straw,u,.152,.979,1.276,.443,.467)
  block(oxidised,u,.14,1.241,1.29,.445,.482)
  for(const a of hands){
    fold(zinc,u+.068*a,.023,[[1.038,.457],[1.071,.531],[1.081,.538],
      [1.207,.538],[1.223,.516],[1.237,.462]],true)
    if(fine)nut(lining,u+.046*a,1.263,.482,.007,.004)
  }
  const c=point(u,y,0)
  t.turn(lining,c,[[.456,.058],[.476,.058],[.482,.048],[.482,.023],[.504,.023]],fine?20:10)
  t.turn(alarm,c,[[.499,.017],[.506,.043],[.516,.049],[.53,.045],
    [.535,.038],[.535,0]],fine?24:12)
  t.pipe(black,point(u,.854,.44),point(u,.998,.44),.019,8)
  block(lining,u,.068,.957,.995,.424,.474)
  if(!fine)return
  nut(zinc,u,1.014,.466,.009,.004)
  for(const h of [.893,.938]){
    t.pipe(oxidised,point(u,h-.008,.44),point(u,h+.009,.44),.023,8)
  }
  t.turn(ivory,c,[[.529,.031],[.531,.032],[.536,.031],[.536,.028],[.53,.028]],24)
  block(black,u,.02,1.141,1.146,.534,.5365)
}

// A clamp bridges the edge of the printer's sheet-metal dust screen.
// The feed slot and spoke openings remain visible from the avenue.
function stencil(s:Station,fine:boolean){
  const {point,t,block,fold,nut}=s
  for(const a of hands){
    const u=-.036+a*.15
    block(black,u,.035,1.763,1.812,-.501,-.434)
    fold(oxidised,u,.026,[[1.779,-.518],[1.806,-.519],[1.817,-.499],
      [1.817,-.439],[1.81,-.395],[1.798,-.385]])
    if(fine)t.pipe(zinc,point(u,1.803,-.486),point(u,1.822,-.486),.009,6)
  }
  // The sprung bail is on the solid stiles just above the louvres.
  // Surface wear is confined to the centre of the moving grip.
  for(const u of [-.172,.167]){
    block(black,u,.051,.684,.733,1.439,1.474)
    t.pipe(oxidised,point(u,.709,1.464),point(u,.709,1.503),.012,8)
    if(fine)nut(bright,u-.016,.693,1.474,.005,.003)
  }
  t.pipe(black,point(-.182,.709,1.498),point(.176,.709,1.498),.014,8)
  t.pipe(zinc,point(-.122,.709,1.498),point(.108,.709,1.498),.016,10)
  // A folded channel drains into the two uprights beside the fins.
  for(const a of hands){
    const u=-.008+a*.249
    fold(oxidised,u,.016,[[.334,1.443],[.353,1.474],[.657,1.481],
      [.675,1.463],[.675,1.444]],true)
    if(fine)for(const y of [.37,.624])nut(zinc,u,y,y<.5?1.474:1.478,.005,.004)
  }
  block(black,.349,.111,.3462,.404,1.437,1.458)
  block(oxidised,.35,.102,.351,.399,1.456,1.463)
  block(straw,.363,.047,.363,.386,1.462,1.466)
  if(!fine)return
  for(const u of [-.107,.092])t.pipe(rim,point(u-.008,.709,1.498),point(u+.006,.709,1.498),.0175,10)
  for(let k=0;k<3;k++)block(lining,.317,.023,.359+k*.011,.363+k*.011,1.462,1.4645)
  const stop=point(.351,.532,0)
  t.turn(black,stop,[[1.48,.022],[1.489,.031],[1.495,.031],[1.499,.023],[1.499,0]],12)
  block(bright,.351,.018,.529,.535,1.498,1.501)
}

// Only 20 mm between the ends of the inspection plates and the thermal
// shell's signed side. Countersink the thermostat, stagger the two air
// returns, leave the bottom door blank for catchment-pan removal.
function dryBox(s:Station,fine:boolean){
  const {block,fold,nut,t,point}=s
  const u=-.042,y=1.606
  block(lining,.012,.301,1.497,1.695,.577,.592)
  block(cold,.011,.29,1.501,1.689,.591,.594)
  // A satin operator dial nestles into the cold-formed surround.
  const c=point(u,y,0),n=fine?28:14
  t.turn(zinc,c,[[.591,.079],[.599,.082],[.605,.075],[.605,.063],[.596,.063]],n)
  t.turn(ivory,c,[[.598,.072],[.598,0]],n)
  for(let j=0;j<9;j++){
    const a=(j-4)*.513
    const spot=(r:number)=>point(u+r*Math.sin(a),y+r*Math.cos(a),.5983)
    t.beam(j>6?alarm:cold,spot(j%2 ? .051 : .045),spot(.06),.0026,.0037)
  }
  t.beam(black,point(u-.012,y-.014,.6005),point(u+.033,y+.042,.6005),.0038,.0058)
  nut(zinc,u,y,.6,.009,.004)
  // Captive blade and dead-front fuse. The chamfered edge is kept on
  // the lamp side to reflect the strip as the operator approaches.
  block(black,.098,.071,1.531,1.661,.593,.597)
  for(const a of hands){
    fold(a<0?zinc:alarm,.098+a*.015,.024,[[1.548,.596],[1.55,.6],[1.581,.605],
      [1.643,.602],[1.645,.596]],true)
  }
  for(const row of [0,1]){
    const v=row ? .977 : 1.286
    const x=row ? .037 : -.009
    block(lining,x,.272,v-.093,v+.095,.578,.593)
    for(let i=0;i<4;i++){
      const lo=v-.082+.043*i
      fold(row?cold:zinc,x,.255,[[lo,.601],[lo+.004,.6075],[lo+.012,.6075],
        [lo+.036,.59],[lo+.029,.589]],true)
    }
    block(cold,row?-.127:.157,.033,v-.086,v+.077,.573,.596)
    if(fine)for(const a of hands)nut(bright,row?-.127:.157,v+a*.056,.596,.007,.004)
  }
  if(!fine)return
  for(const h of [.664,.976,1.288,1.6]){
    block(zinc,-.137,.051,h-.116,h-.101,.5794,.596)
    block(black,-.138,.028,h-.112,h-.107,.593,.597)
    for(const a of hands)nut(black,.179,h+a*.093,.5901,.007,.005)
  }
  block(lining,-.064,.171,.645,.681,.581,.593)
  block(zinc,-.065,.148,.643,.668,.59,.603)
  block(cold,-.065,.125,.646,.66,.599,.604)
}

export function taskFitting(theme:PortTheme,id:string){
  const strip=workStrips.find(p=>p.theme===theme&&p.id===id)
  if(!strip)return
  const {number,lamps}=strip
  return (w:Works,first:number,fine:boolean)=>{
    const g=w.g,{uv}=g.content(),start=uv.length
    fill(w,first,theme==='ice',lamps)
    const colour=number===9?enamel:number===10?bronze:number===11?black:cold
    for(const f of lamps)hood(g,f,number,colour,fine)
    const end=station(g,[0,0,0],X)
    if(number===9)bath(end,fine)
    else if(number===10)stencil(end,fine)
    else if(number===11)crusher(end,fine)
    else dryBox(end,fine)
    const chart=serviceChart(number)
    for(let i=start+1;i<uv.length;i+=2)if(uv[i]===-1)uv[i]=chart
  }
}
