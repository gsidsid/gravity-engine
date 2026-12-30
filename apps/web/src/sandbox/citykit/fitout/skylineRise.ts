import type { PortTheme } from '../../berths/reserve'
import { bearing } from './skylinePrint'
import type { Drawing } from '../../urban/estates/drawing'
import type { District } from '../../urban/strata/station'
import type { Works } from '../../port/kit'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { businesses } from '../merchants/diningLeases'
import { merchant } from '../merchants/shops'
import { signature } from '../merchants/lettering'
import { brass, hands, iron, nickel, seal, steel } from './supportsKit'
import {
  black, boot, carmine, copper, enamel, eye, flex, grey, grit,
  ice, oxide, pale, rose, safety, scarlet, warm,
} from './skylineRig'

function mount(g:Works,theme:PortTheme,fine:boolean) {
  const t=g.g
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
    t.box(m,[x,y,z],[w,h,d],r)
  const lid=(m:Coating,s:number,x:number,y:number,z:number,text:string,w:number,h:number)=>
    castText(t,theme,text,w,h,m,[s,0,0],(u,v,d)=>[x+s*d,y+v,z-s*u],.051,nickel,true)
  return {t,fine,box,lid}
}

// The outer ticket hall of the Arena has a deep occupied floor above it.
// A traveller in the underside channels picks up both illuminated leaves.
// Route all services behind the letters and leave the centre glass open.
export function arenaBlade(b:District) {
  const {t,g,theme,fine}=b
  const a=mount(g,theme,fine)
  const {box,lid}=a
  const x=-31.64,z=b.v-2.532,h=Math.min(9.774,b.plinth*.612)
  const y=h-2.082
  const trim=b.ice?steel:b.dry?oxide:enamel
  const lamp=b.dry?warm:b.ice?ice:rose
  box(black,x,y+.183,z,.314,1.182,3.622)
  box(trim,x,y+.681,z-.136,.382,.293,3.992)
  box(steel,x,y-.394,z,.399,.132,3.827)
  // The lower ticket bronze and its illuminated strokes run on to an
  // exposed cast eye. The other end stops short of the back leaf.
  const pivot=z+1.201
  box(oxide,x,y-.786,z+.633,.302,.286,1.468)
  box(iron,x,y-.533,pivot,.361,.588,.367)
  box(grey,x,y-.571,z+.061,.191,.425,.14)
  t.pipe(iron,[x-.211,y-.739,pivot],[x+.211,y-.739,pivot],.335,fine?14:9)
  for(const s of hands) {
    box(enamel,x+s*.146,y+.119,z,.058,.948,3.557)
    lid(pale,s,x+s*.198,y+.126,z,'ARENA',3.264,.722)
    box(lamp,x+s*.155,y-.778,z+.447,.044,.118,.974)
    box(lamp,x+s*.193,y+.705,z+.751,.024,.081,1.964)
    box(iron,x,y+.158,z+s*1.827,.433,1.238,.139)
    t.band(lamp,[x+s*.206,y-.739,pivot],-.018,.018,.278,.216,0,fine?16:10,[X,Y,Z])
    eye(a,[x+s*.223,y-.739,pivot],[s,0,0],.132)
    const u=x+s*2.118
    box(iron,u,h-.102,z+.161,.307,.27,3.418)
    const v=z+s*1.19
    box(trim,x,h-.091,v,5.782,.22,.211)
    box(grey,x,h-.278,v,.576,.199,.269)
    box(steel,x,h-.845,v,.127,1.091,.159)
    box(black,x,y+.899,v,.324,.265,.317)
    if(!fine)continue
    for(const k of hands){
      eye(a,[x+.148*k,y+.907,v],[k,0,0],.091)
      t.beam(iron,[x+.188*k,h-.29,v],[x+k*.697,y+.775,v],.076,.091)
    }
    box(brass,x+s*.178,y+.168,z-s*1.655,.056,.768,.096)
    box(nickel,u,h-.243,v,.484,.148,.35)
  }
  // Open downward-facing lugs make the sign position adjustable.
  box(trim,x+2.057,h-.478,z+.337,.532,.635,.759)
  flex(a,[x+2.026,h-.743,z+.296],[x,y+.701,z-.721],.586,.042)
  if(!fine)return
  flex(a,[x+2.182,h-.731,z+.134],[x,y+.735,z-.837],.529,.029,copper)
  box(seal,x+2.135,h-.621,z+.718,.328,.207,.103)
  box(scarlet,x+2.197,h-.619,z+.782,.158,.075,.066)
  safety(a,x-2.113,h-.24,z-1.197)
  for(const s of hands){
    const v=z+1.817*s
    box(carmine,x,y+.109,v,.222,.711,.254)
    box(lamp,x,y+.123,v+.125*s,.116,.492,.039)
  }
}

// On Siskin the display stands on the upper edge beam. The narrow
// street elevation hides the letters in a recess behind a fluted blade.
// The mast sits next to the wall and the service walk passes underneath.
function siskin(site:Drawing) {
  const a=mount(site.g,site.theme,site.near),{box,t,lid,fine}=a
  const x=7.186,z=17.151,foot=14.614
  const y=11.948
  const trim=site.hot?oxide:site.cold?enamel:grey
  const light=site.hot?warm:site.cold?pale:ice
  box(black,x,6.113,foot,1.022,.285,.943)
  box(site.concrete,x,6.321,foot,.836,.35,.752)
  box(iron,x,8.069,foot,.368,3.411,.58)
  box(trim,x,8.127,foot+.26,.544,3.319,.114)
  box(steel,x,6.516,foot,.761,.185,.731)
  // A separate heel under the solar shelf picks up the rolled
  // upright. Keep both chords clear of the folding awning and
  // the deep winter window on the storey above.
  const heel=z-.726
  box(iron,x,12.205,heel,.347,6.184,.258)
  box(trim,x,15.319,heel+.033,.488,.201,.344)
  box(trim,x,9.574,14.71,.577,.492,.678)
  box(iron,x,9.553,15.814,.207,.244,2.337)
  box(copper,x,9.402,15.486,.251,.107,1.072)
  box(boot,x,9.747,14.877,.622,.084,.292)
  t.beam(grey,[x,8.238,foot+.085],[x,9.514,heel],.165,.219)
  for(const h of [9.574,14.773]){
    box(steel,x,h,heel+.067,.384,.397,.344)
    eye(a,[x+.183,h,heel+.051],X,.126)
    if(fine){
      eye(a,[x-.183,h,heel+.051],[-1,0,0],.126)
      box(nickel,x,h+.161,heel,.412,.122,.267)
    }
  }
  box(enamel,x,y,z,.193,5.891,1.247)
  box(iron,x,y+.044,z-.633,.361,6.14,.144)
  box(black,x,y+.235,z+.61,.362,6.178,.16)
  box(copper,x,y+.011,z+.687,.184,6.504,.086)
  box(trim,x,y+2.968,z-.055,.433,.18,1.467)
  box(nickel,x,y-2.916,z-.136,.406,.137,1.268)
  box(light,x,y+.31,z+.731,.081,5.601,.042)
  // Short return on the plinth, generous air above the handrail. The
  // brass outrigger and its signal project through an open ring below.
  t.pipe(carmine,[x,y-2.939,z-.443],[x,y-3.452,z-.443],.128,8)
  t.band(iron,[x,y-3.471,z-.192],-.054,.054,.432,.334,0,fine?18:10,[X,Y,Z])
  t.pipe(oxide,[x,y-2.884,z-.191],[x,y-3.455,z-.191],.075,8)
  t.pipe(rose,[x-.112,y-3.467,z-.191],[x+.115,y-3.467,z-.191],.153,fine?12:8)
  for(const s of hands){
    box(black,x+s*.1,y,z,.038,5.612,1.081)
    const title=site.lease.name.toUpperCase()
    for(let i=0;i<title.length;i++) {
      lid(light,s,x+s*.146,y+(2.5-i)*.902,z,title[i],.768,.668)
    }
    box(rose,x+s*.174,y+2.672,z-.599,.028,.74,.065)
    if(!fine)continue
    for(const h of [6.611,8.904]) {
      box(steel,x+s*.247,h,foot,.104,.199,.502)
      eye(a,[x+s*.306,h,foot],[s,0,0],.064)
    }
    box(carmine,x+s*.146,y-2.766,z-.046,.069,.143,.617)
    for(const h of [y+2.424,y+.41,y-1.382,y-2.791])
      box(trim,x+s*.14,h,z+.591,.114,.052,.229)
  }
  flex(a,[x,15.298,heel],[x+.023,14.946,z+.356],.114,.034)
  if(!fine)return
  t.pipe(copper,[x+.196,6.481,foot],[x+.182,9.731,foot],.068,7)
  box(black,x,7.892,foot+.241,.581,.914,.339)
  box(trim,x,7.914,foot+.398,.438,.674,.092)
  box(rose,x+.022,8.108,foot+.437,.219,.068,.041)
  flex(a,[x,8.211,foot+.372],[x,9.122,z-.632],.221,.049,boot)
  flex(a,[x+.114,15.363,heel],[x+.114,14.929,z+.339],.063,.028,copper)
}

// Hammer Yard. The transfer pipes sit in the saddles of two compression
// frames and feed a heat-exchange chest over the setback. Its exchanger
// has a dry drip edge and clearance to pull either end of the core.
function hammer(site:Drawing) {
  const a=mount(site.g,site.theme,site.near),{box,t,fine}=a
  const wall=19.791,x=-38.417,z=22.368,y=10.367
  const end=-23.643
  const paint=site.cold?grey:site.hot?oxide:grit
  const signal=site.cold?ice:warm
  for(const u of [x,end]){
    box(site.concrete,u,6.211,wall,1.295,.47,1.262)
    box(iron,u,6.518,wall,.993,.174,1.027)
    box(black,u,9.998,wall,.488,6.916,.538)
    box(paint,u,13.322,wall+.522,.587,.487,1.804)
    for(const k of hands){
      box(paint,u+k*.236,10.052,wall,.184,7.021,.792)
      if(!fine)continue
      box(steel,u+k*.438,6.468,wall,.096,.353,.539)
      box(nickel,u+k*.165,9.434,wall+.271,.05,3.866,.028)
      eye(a,[u+.324*k,13.302,wall+.135],[k,0,0],.156)
    }
    box(iron,u,11.932,wall,.739,.726,.898)
    t.beam(paint,[u,11.821,wall+.181],[u,12.927,wall+1.357],.237,.21)
    box(steel,u,12.944,wall+.839,.291,.189,1.652)
    box(oxide,u,13.481,wall+.737,.41,1.073,.544)
  }
  // The pipe insulation, steel liner, replacement jacket and sliding
  // expansion joint intentionally change section at different places.
  const main=wall+.691
  t.pipe(paint,[x-.426,13.791,main],[end+.462,13.791,main],.365,fine?12:8)
  t.pipe(black,[x-.359,13.224,main+.52],[end+.517,13.224,main+.52],.199,fine?9:7)
  t.pipe(steel,[-30.443,13.791,main],[-27.613,13.791,main],.387,fine?12:8)
  for(const u of [x-.263,-31.533,end+.256]){
    const r=u> -30?copper:iron
    t.pipe(r,[u-.116,13.791,main],[u+.129,13.791,main],.431,fine?12:8)
    box(oxide,u,13.413,main+.249,.211,.551,1.131)
    t.pipe(r,[u-.157,13.224,main+.52],[u+.159,13.224,main+.52],.24,fine?10:7)
    if(fine) {
      t.pipe(seal,[u-.238,13.791,main],[u-.088,13.791,main],.395,10)
      box(nickel,u,13.384,main+.791,.097,.151,.096)
    }
  }
  // Back into the wall at the left, down to the exchanger at the right.
  box(iron,x-.25,13.719,wall-.181,.943,1.137,1.668)
  box(paint,x-.25,13.537,main,.831,1.245,1.246)
  box(oxide,x-.25,13.777,wall-.722,1.139,1.489,.323)
  const core=-26.193
  box(iron,core,10.081,wall+.552,6.854,2.143,1.238)
  box(steel,core,11.121,wall+.552,6.998,.178,1.444)
  box(black,core,10.146,wall+1.14,6.483,1.773,.244)
  box(paint,core,9.153,wall+.501,7.084,.382,1.557)
  box(oxide,-29.276,10.902,main,.644,3.694,.97)
  t.pipe(iron,[-29.261,12.476,main],[-29.261,13.772,main],.307,8)
  t.pipe(oxide,[-28.391,11.014,main+.432],[-28.391,13.312,main+.432],.16,8)
  box(grey,-28.392,11.536,main+.042,1.187,.791,1.022)
  box(iron,-28.458,11.43,main+.532,.917,.323,.143)
  box(scarlet,-28.216,11.462,main+.592,.244,.108,.057)
  for(const u of [-28.037,-25.191]){
    box(grey,u,10.038,wall+1.253,2.453,1.482,.152)
    for(let j=0;j<(fine?6:3);j++) {
      const h=9.547+j*(fine?.205:.434)
      box(j===2?paint:iron,u,h,wall+1.374,2.341,fine?.106:.226,.174)
      if(fine)box(steel,u,h+.052,wall+1.423,2.28,.027,.121)
    }
  }
  flex(a,[x+.061,13.083,main+.442],[-31.544,13.07,main+.582],1.794,.057,boot)
  flex(a,[x+.174,13.115,main+.453],[-31.497,13.077,main+.592],1.527,.047,copper)
  flex(a,[-31.548,13.091,main+.645],[-28.056,11.584,main+.311],.913,.053)
  if(fine) {
    safety(a,-31.54,13.024,main+.617)
    flex(a,[x+.197,13.11,main+.517],[-31.471,13.096,main+.527],1.886,.026,iron)
    box(paint,-23.479,10.031,wall+1.242,.826,1.813,.378)
    eye(a,[-23.444,10.298,wall+1.422],Z,.218)
    box(carmine,-23.516,9.594,wall+1.404,.58,.203,.095)
    for(const u of [-27.461,-25.383])
      box(nickel,u,11.137,wall+1.232,.241,.277,.188)
  }

  // One lifting frame above the sign. The service hand can run the
  // entire case back under cover without removing the high stay.
  box(iron,x,12.783,22.269,.397,.417,4.639)
  box(oxide,x,12.611,22.108,.516,.124,4.821)
  t.beam(paint,[x,14.748,19.781],[x,12.772,23.91],.23,.241)
  box(black,x,14.03,wall,.489,1.747,.488)
  box(steel,x,14.684,wall,.589,.443,.658)
  box(oxide,x,12.697,24.476,.662,.709,.454)
  box(black,x,12.743,24.713,.499,.455,.119)
  box(scarlet,x,12.788,24.772,.298,.208,.032)
  const p=x+.013
  box(paint,p,y,z,.407,1.862,4.284)
  box(iron,p,y+.953,z,.496,.208,4.521)
  box(oxide,p,y-.914,z+.17,.457,.191,4.027)
  box(grey,p,y-.344,z-2.017,.574,1.652,.518)
  box(oxide,p,y-.001,z+2.114,.558,2.115,.223)
  const owner=merchant(site.theme,businesses[site.index][1])
  for(const s of hands) {
    const q=z+s*1.627
    box(black,x,12.515,q,.546,.319,.695)
    t.pipe(steel,[x,y+.949,q],[x,12.478,q],.084,7)
    box(oxide,x,11.443,q,.416,.278,.403)
    box(black,p+s*.198,y,z+.064,.073,1.555,3.739)
    if(s>0)bearing(site.g,owner,p,y,z,fine)
    else signature(site.g,owner,[p+s*.259,y,z+.069],3.485,1.246,.046,0,'signature',[s,0,0],signal,scarlet)
    box(signal,p+s*.225,y-.921,z+.491,.052,.046,3.281)
    eye(a,[p+s*.278,y-.547,z-2.02],[s,0,0],.166)
    if(!fine)continue
    eye(a,[x+s*.263,12.553,q],[s,0,0],.105)
    eye(a,[x+s*.218,11.417,q],[s,0,0],.095)
    box(steel,p+s*.241,y+.981,z+.461,.053,.091,3.539)
    box(carmine,p+s*.273,y+.349,z+2.105,.067,.769,.246)
    box(iron,p+s*.291,y+.166,z-2.023,.095,.518,.256)
  }
  flex(a,[x+.168,12.547,z+.485],[x+.079,11.294,z-.977],.336,.041)
  if(fine) {
    box(grit,p,y+.31,z+2.231,.513,1.073,.085)
    box(scarlet,p,y+.321,z+2.256,.174,.785,.084)
    for(const u of [x-.186,x+.181])
      t.beam(iron,[u,13.592,21.436],[u,12.808,21.684],.088,.112)
    flex(a,[x-.11,12.48,z-.336],[x-.137,11.32,z-.788],.425,.028,boot)
  }
}

export function roofSigns(site:Drawing) {
  if(site.lease.name==='Siskin')siskin(site)
  if(site.lease.name==='Hammer Yard')hammer(site)
}
