import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Yard, sides, ink, zinc, rib } from '../../urban/admiralty/works'
import { type Bench, bench } from '../tenants/workbench'
import { pad, cast, recess, weld } from './armour'

const rubber=metal.elastic(0x25282b)
const cloth=metal.cord(0x4a514e)
const parchment=metal.ceramic(0xc9c2ad)
const heat=metal.satin(0x97643e)
const oxide=metal.enamel(0x894933)
const green=metal.enamel(0x35594f)
const ice=metal.ceramic(0xc3cccb)
const lead=metal.enamel(0x394756)
const mesh=metal.grate(0x32393b)
const bronze=metal.satin(0x88755e)
const aqua=metal.optic(0x8ad8ce)
const ochre=metal.optic(0xf5b25e)
const ivory=metal.optic(0xe4dcc3)
const black=metal.carbon(0x192328)
const scan=metal.glass(0x172f37)
const stops={
  alpine:['MARKET','PARK','WEST'],
  ice:['EAST','FERRY','HILL'],
  badlands:['SHOPS','YARD','DOCKS'],
}

// Each wall has a right-handed shop drawing. Depth is measured from the
// booth centre, so the two service faces share the same belt and jamb cuts.
type Route='RETURN'|'DISPATCH'|'LOAD'|'LOCKERS'
const counters={RETURN:'BAG RETURN',DISPATCH:'BAG DROP',LOAD:'TRANSFER',LOCKERS:'CHECK IN'}

// Soft case and hard flight case. The ticket wraps the forward corner of
// the webbing. Both feet of the handle are let into the shell.
function casework(b:Bench,x:number,z:number,base:number,hard:boolean) {
  const {box,pan,lod,fine}=b
  const w=hard?.768:1.032,h=hard?.693:.494,d=hard?.416:.523
  const y=base+h/2-.008,f=z+d/2
  pan(hard?lead:cloth,x,y,z,w,h,d,hard?.054:.091)
  if(!lod)return
  for(const s of sides) {
    const a=x+s*w*.293
    box(hard?weld:rubber,a,y+.008,z,.062,h+.046,d+.037)
    box(ink,x+s*.116,y+h*.5+.021,z,.042,.074,.059)
    if(fine)box(hard?zinc:bronze,a,y+.073,f+.023,.074,.081,.031)
  }
  box(rubber,x,base+h+.045,z,.258,.041,.056)
  box(parchment,x+w*.301,y-.058,f+.026,.105,.151,.023)
  if(!fine)return
  box(ink,x+w*.301,y-.071,f+.039,.079,.047,.009)
  if(hard) {
    box(cast,x,y+.024,f,.244,.129,.038)
    box(zinc,x,y+.041,f+.018,.182,.038,.021)
  } else {
    pan(green,x-.003,y-.037,f,.473,.284,.073,.036)
    box(ink,x-.003,y+.039,f+.038,.401,.019,.016)
  }
}

// Left luggage has individual lockable wells, the lower one with a
// pull-out cradle. The other three bays have deeply inset delivery belts.
function lockers(d:Yard,b:Bench) {
  const {box,pan,lod,fine}=b
  pan(cast,0,1.792,3.143,5.316,2.806,1.557,.171)
  for(const q of sides) {
    const x=q*1.763
    pan(d.hull,x,1.803,3.931,1.654,2.478,.223,.149)
    if(!lod)continue
    box(ink,x-q*.534,1.806,4.047,.217,1.207,.099)
    box(zinc,x-q*.539,1.635,4.093,.097,.542,.118)
    box(d.dim,x-q*.537,2.231,4.102,.128,.057,.044)
    if(fine)for(const h of [1.109,2.542])
      box(weld,x+q*.711,h,4.036,.142,.219,.113)
  }
  box(recess,0,1.667,3.918,1.769,2.317,.105)
  pan(d.spine,0,2.513,3.984,1.668,.988,.218,.076)
  pan(rib,0,.741,4.299,1.673,.294,.813,.093)
  box(weld,0,.88,4.336,1.534,.083,.662)
  casework(b,0,4.243,.9215,true)
  if(lod) {
    box(d.light,0,2.038,4.107,1.418,.063,.095)
    box(ink,0,2.342,4.096,.556,.093,.129)
  }
}

// The return belt has a full-width flight board and a waist-height
// emergency rail. Dispatch narrows through a pair of optical gates
// suspended from the weighing head. Keep the bag path clear below it.
function gantry(d:Yard,b:Bench,returned:boolean,width:number,top:number) {
  const {box,pan,lod,fine,stamp}=b
  const shade=d.ice?ice:d.dry?oxide:green
  const reach=returned?3.758:4.003
  const z=reach+.345
  const w=width-.163
  pan(shade,0,2.613,reach,w,.608,.69,d.ice?.247:d.dry?.095:.174)
  pan(black,0,2.607,z,w-.307,.472,.174,.089)
  const edge=width*.5-.241
  for(const q of sides) {
    const u=q*edge
    pan(d.ice?d.hull:d.dry?bronze:d.lip,u,1.763,reach-.111,.362,1.873,.677,.16)
    pan(ink,u,1.761,reach+.217,.237,1.231,.141,.079)
    if(lod){
      box(returned?d.dim:aqua,u,1.8,reach+.291,.081,returned?.548:.887,.066)
      box(rubber,u,1.061,reach+.232,.276,.248,.207)
      if(fine)for(const h of [1.308,2.273])
        box(zinc,u,h,reach+.282,.153,.075,.086)
    }
  }
  // Broad stainless nose with a replaceable black bumper. Its two ends
  // meet the cheek rails on the actual conveyor bed.
  pan(weld,0,top-.175,4.691,width-.277,.249,.202,.089)
  box(rubber,0,top-.164,4.797,width-.56,.111,.073)
  if(!lod)return
  const face=z+.087
  if(returned) {
    const district=stops[d.theme][2]
    stamp('BELT',ivory,-1.449,2.596,face,.17)
    stamp('03',ochre,-.732,2.608,face,.276)
    box(zinc,-.206,2.602,face,.041,.255,.047)
    stamp(district,aqua,.859,2.612,face,.242)
    // A folding side guide holds the larger bag away from the exit.
    for(const q of sides) {
      const x=q*2.086
      pan(d.spine,x,1.101,3.917,.199,.599,1.29,.073)
      box(weld,x,1.381,3.965,.144,.11,1.281)
      box(ochre,x,1.253,4.551,.092,.119,.052)
    }
  }else{
    stamp('SCAN TAG',aqua,-.194,2.605,face,.226)
    for(let i=0;i<4;i++)
      box(i===3?ochre:zinc,.944+.091*i,2.611,face+.003,.038,.173,.043)
    box(ink,0,2.295,reach+.045,2.644,.135,.374)
    box(aqua,0,2.243,reach+.049,2.255,.089,.088)
  }
  // The inner shutter is heated on Ice. The Badlands unit includes a
  // dust rake. Alpine has a vertical strip curtain on a bronze hanger.
  if(d.ice){
    pan(ice,0,2.208,3.074,w-.819,.318,.572,.126)
    box(heat,0,2.128,3.351,w-1.094,.096,.134)
    box(ochre,0,2.049,3.307,w-1.373,.044,.073)
  }else if(d.dry){
    for(let i=0;i<(fine?4:2);i++){
      const z=2.829+.021*i
      box(bronze,0,2.292-.102*i,z,w-.864,.066,.191)
    }
  }else{
    box(bronze,0,2.121,2.869,w-.543,.088,.131)
    for(const q of sides)box(zinc,q*(width*.5-.56),2.101,2.924,.107,.237,.089)
  }
  if(!fine)return
  for(const q of sides){
    const x=q*(width*.5-.659)
    box(zinc,x,top-.151,4.829,.212,.075,.047)
    box(black,x+.027,top-.154,4.851,.054,.044,.021)
    const u=q*(width*.5-.42)
    box(d.lip,u,2.671,z+.067,.072,.319,.131)
  }
}

function belt(d:Yard,b:Bench,route:Route) {
  const {box,pan,lod,fine,at,t}=b
  const returned=route==='RETURN', load=route==='LOAD'
  const width=returned?4.936:load?3.116:3.824
  const top=returned?.719:load?.982:.828
  // A conveyor bed with recessed nose drum and two crash rails.
  pan(d.spine,0,(top+.201)/2,3.527,width,top-.201,2.331,.117)
  box(rubber,0,top-.037,3.594,width-.25,.108,2.273)
  pan(cast,0,1.736,2.4885,5.418,2.862,.304,.249)
  box(recess,0,1.881,2.667,width-.196,2.252,.176)
  for(const q of sides) {
    const x=q*width/2
    pan(weld,x,top-.064,3.621,.243,.342,2.343,.086)
    if(!returned){
      const a=q*(width*.25+1.307)
      pan(d.hull,a,1.811,3.22,2.776-width*.5,2.845,1.687,.147)
      box(ink,a,1.779,4.052,.256,1.924,.142)
      if(lod)box(load?heat:d.lip,a,1.813,4.121,.092,1.66,.101)
    }
    if(!lod)continue
    box(d.lip,x,top+.105,3.593,.097,.044,2.174)
    box(rubber,x,top-.049,4.778,.179,.151,.108)
    if(fine)box(zinc,x,top-.036,4.828,.072,.053,.021)
  }
  if(returned) {
    casework(b,-.992,4.17,top+.017,false)
    casework(b,.86,3.421,top+.017,true)
  } else if(load) {
    // The through-load position employs a sliding overhead shutter.
    pan(d.service,0,2.829,3.292,3.269,.711,1.194,.169)
    box(d.lip,0,2.479,3.894,2.928,.149,.179)
    casework(b,-.091,3.831,top+.017,true)
    if(lod)for(const q of sides) {
      box(ink,q*1.389,1.891,3.945,.172,1.886,.211)
      box(d.dim,q*1.39,1.963,4.057,.044,.732,.049)
    }
  } else {
    // A separate scale deck across the mouth of the dispatch tunnel.
    box(zinc,0,top+.023,4.183,3.284,.046,.873)
    box(mesh,0,top+.046,4.172,3.145,.015,.765)
    casework(b,-.437,4.123,top+.0535,false)
  }
  if(!load)gantry(d,b,returned,width,top)
  if(!lod)return
  if(load) {
    const n=fine?5:3
    for(let i=0;i<n;i++)box(weld,0,2.607+i*.452/(n-1),3.919,2.642,.056,.095)
  } else {
    // Rubber flaps, individually hung behind the baggage, under a
    // continuous bar. Keep the dark slot visible below the skirt.
    const n=fine?13:7, pitch=(width-.357)/n
    for(let i=0;i<n;i++){
      const h=1.611-.054*(i%3)
      const x=(i-(n-1)*.5)*pitch
      box(i%3===0?cast:rubber,x,2.941-h*.5,2.791,pitch-.015,h,.146)
      if(i%2===0)box(d.ice?d.lip:d.dry?bronze:weld,x,3.042-h,2.859,pitch-.043,.118,.067)
    }
    box(weld,0,2.911,2.869,width-.267,.139,.16)
    if(fine&&!returned)for(let i=0;i<5;i++){
      const z=2.981+i*.157
      t.pipe(weld,at(-1.809,top-.014,z),at(1.807,top-.014,z),.055,8)
    }
  }
}

function delivery(d:Yard,b:Bench,route:Route) {
  const {box,pan,stamp,lod,fine}=b
  for(const q of sides) {
    const a=q*3.067
    pan(d.spine,a,2.109,3.288,1.032,3.793,1.974,.227)
    pan(d.dry?oxide:d.alum,a,2.088,4.284,.707,3.263,.324,.196)
    if(lod) {
      box(ink,a,1.64,4.457,.477,.863,.102)
      box(d.sheen,a,1.751,4.509,.389,.429,.047)
      box(q===1?d.light:weld,a,1.429,4.538,.275,.059,.109)
      box(rubber,a,.767,4.446,.539,.344,.163)
      if(route==='RETURN'||route==='DISPATCH'){
        stamp(q>0?'TAG':'HELP',q>0?aqua:ivory,a,1.848,4.5325,.087)
        box(q>0?d.dim:zinc,a,1.719,4.537,.23,.037,.049)
        pan(d.service,a,2.327,4.457,.528,.326,.171,.092)
        box(q>0?aqua:ochre,a,2.344,4.55,.312,.077,.086)
      }
      if(fine){
        box(ink,a,1.622,4.541,.261,.041,.049)
        for(const h of [2.656,3.394])box(zinc,a,h,4.458,.165,.073,.072)
      }
    }
  }
  pan(d.service,0,3.414,3.369,5.821,1.162,2.091,.243)
  pan(ink,0,3.609,4.426,6.566,.742,.23,.129)
  box(d.light,0,2.925,4.422,4.763,.073,.131)
  stamp(route,d.light,0,3.614,4.541,.468)
  if(route==='LOCKERS')lockers(d,b)
  else belt(d,b,route)
}

// The screen is set behind a raised card reader. Paper comes forward
// through a stainless mouth on the opposite half of the reader shelf.
function reader(d:Yard,b:Bench,x:number) {
  const {box,pan,fine}=b
  pan(cast,x,1.484,4.641,1.127,.713,.329,.105)
  box(d.sheen,x,1.572,4.811,.981,.431,.071)
  box(d.light,x-.189,1.674,4.849,.478,.041,.022)
  box(weld,x,1.249,4.827,1.048,.096,.367)
  if(!fine)return
  box(ink,x+.282,1.338,4.88,.341,.112,.269)
  box(zinc,x+.282,1.387,4.887,.265,.028,.207)
  box(ink,x-.205,1.384,4.859,.435,.092,.153)
  box(parchment,x-.206,1.363,4.939,.314,.021,.107)
  for(const q of sides)box(d.lip,x-.16,1.508+q*.041,4.85,.57+q*.094,.022,.016)
}

// Raised enamel and light-guide diagram. A rail stops inside each station
// socket, so two mitred legs never share the same end cap. The first three
// destinations on the right match the boards at the corresponding tram.
function lineDiagram(d:Yard,b:Bench) {
  const {box,pan,at,t,stamp,lod,fine}=b
  const x=-1.136, main=d.ice?ochre:aqua, branch=d.ice?aqua:ochre
  const title=d.dry?'PORT LINE':d.ice?'NORTH LINE':'RIVER LINE'
  pan(d.ice?ice:d.dry?bronze:green,x,2.271,3.562,2.962,1.969,.246,d.ice?.291:.13)
  pan(ink,x,2.278,3.689,2.754,1.811,.094,d.ice?.223:.085)
  box(d.lip,x,2.833,3.737,2.387,.018,.021)
  stamp(title,ivory,x-.204,2.997,3.736,.18)
  const point=(u:number)=>x+(d.dry?-u:u)
  function rail(m:Coating,path:number[][],spur=false) {
    for(let i=0;i<path.length;i++){
      const [a,y]=path[i],u=point(a)
      if(i) {
        const [p,h]=path[i-1],v=point(p),q=.03/Math.hypot(u-v,y-h)
        // The three-way junction has a double-depth socket. Terminate
        // the spur inside its rim, clear of the 45 degree main line.
        const du=(u-v)*q,dy=(y-h)*q,end=spur&&i===path.length-1?2:1
        t.beam(m,at(v+du,h+dy,3.741),at(u-end*du,y-end*dy,3.741),.036)
      }
      if(spur&&i===path.length-1)continue
      const hub=!spur&&i===3
      const r=hub?.168:i===0||i===path.length-1?.122:.092
      pan(hub?ivory:m,u,y,3.752,r,r,.047,r*.29)
      if(lod&&(hub||fine))box(black,u,y,3.775,r*.459,r*.459,.016)
    }
  }
  if(d.ice){
    rail(main,[[-1.097,2.593],[-.819,2.593],[-.421,2.195],[-.028,2.195],
      [.318,2.541],[.761,2.541],[1.074,2.228]])
    rail(branch,[[.968,1.758],[.409,1.758],[-.028,2.195]],true)
  }else{
    rail(main,[[-1.077,2.147],[-.819,2.147],[-.469,2.497],[-.106,2.497],
      [.234,2.157],[.673,2.157],[1.093,2.577]])
    rail(branch,[[-.981,1.707],[-.503,1.707],[-.106,2.104],[-.106,2.497]],true)
  }
  if(!lod)return
  box(main,x+1.029,3.003,3.742,.193,.081,.028)
  const key=point(d.ice?-.716:.674)
  box(weld,key,1.847,3.738,.687,.03,.028)
  for(const q of sides) {
    const u=key+q*.221
    box(q<0?main:branch,u,1.68,3.742,.124,.109,.025)
    if(fine)stamp(q<0?'A':'B',ivory,u+.123,1.681,3.736,.083)
  }
  if(fine)stamp('TRAM',main,x-.913,2.752,3.736,.081)
}

function tracks(d:Yard,b:Bench) {
  const {pan,box,stamp,lod,fine}=b,x=1.513
  pan(cast,x,2.269,3.621,2.198,1.924,.389,d.dry?.105:.163)
  pan(d.ice?lead:ink,x,2.302,3.839,2.074,1.758,.123,.094)
  stamp('TRACK',d.light,x-.412,2.989,3.9005,.133)
  if(fine)stamp('NEXT',ivory,x+.535,2.989,3.9005,.108)
  const list=stops[d.theme]
  for(let i=0;i<3;i++){
    const y=2.638-i*.381
    const m=i===1?ochre:aqua
    box(i===0?d.service:black,x,y,3.914,1.897,.333,.074)
    box(m,x-.874,y,3.949,.043,.214,.028)
    stamp(i===1?'02':'01',m,x-.609,y,3.951,.167)
    stamp(list[i],ivory,x-.247+.077*list[i].length,y,3.951,.172)
    if(fine)for(let k=0;k<=i;k++)box(i===0?m:weld,x+.867-k*.048,y,3.948,.026,.114,.034)
  }
  if(!lod)return
  box(weld,x,1.552,3.907,1.686,.088,.119)
  for(const q of sides)box(d.lip,x+q*1.018,2.268,3.823,.074,1.29,.154)
}

// The map has its own mounting system. A weather seal in the Alpine
// terminals, a double heated sill on Ice and a slatted hood in dust.
function mapMount(d:Yard,b:Bench) {
  const {box,pan,fine}=b
  if(d.ice){
    pan(d.hull,-1.147,1.343,3.798,3.089,.272,.634,.11)
    pan(ice,1.535,1.328,3.908,2.124,.309,.576,.141)
    box(heat,-1.121,1.338,4.111,2.569,.089,.084)
    box(heat,1.545,1.322,4.188,1.707,.12,.089)
    for(const q of sides)box(ice,-1.137+q*1.49,2.356,3.712,.115,1.678,.197)
  }else if(d.dry){
    for(const q of sides){
      const x=q<0?-1.14:1.532,w=q<0?2.865:2.131
      pan(oxide,x,3.246,3.848,w,.229,.855,.093)
      for(let j=0;j<(fine?3:1);j++)
        box(bronze,x,3.231,4.129+j*.063,w-.224,.229,.038)
    }
    box(oxide,.367,2.263,3.681,.193,1.779,.489)
    box(ink,.365,2.302,3.916,.099,1.315,.118)
  }else{
    box(bronze,.347,2.261,3.675,.159,2.176,.534)
    box(zinc,.351,2.247,3.944,.067,1.621,.072)
    pan(green,-.048,1.353,3.773,5.337,.26,.772,.12)
    box(d.lip,-.083,1.36,4.153,4.991,.108,.116)
    if(fine)for(const q of sides)
      box(ink,.349,2.283+q*.644,3.976,.136,.092,.074)
  }
}

function transfer(d:Yard,b:Bench) {
  const {pan,box,lod,fine,stamp}=b
  lineDiagram(d,b)
  tracks(d,b)
  mapMount(d,b)
  // Inset desk carries a shallow ticket dispenser beside a separate
  // route selector. Neither unit obscures the map at standing height.
  const x=-.646
  pan(d.spine,x,.696,3.88,5.071,.947,1.266,.213)
  pan(d.ice?ice:d.dry?bronze:d.alum,x,1.074,4.119,5.492,.197,1.879,.083)
  pan(black,x,.786,4.559,4.869,.364,.233,.139)
  box(d.lip,x,1.027,5.057,5.013,.053,.073)
  pan(cast,-1.717,1.242,4.613,1.797,.296,.705,.089)
  pan(d.service,.966,1.317,4.656,1.214,.494,.721,.139)
  if(!lod)return
  box(d.glass,-1.718,1.382,4.593,1.629,.054,.489)
  box(ink,-1.715,1.259,4.969,1.479,.123,.057)
  box(black,.961,1.333,5.006,.959,.264,.134)
  stamp('PASSES',ivory,.964,1.384,5.073,.101)
  box(zinc,.968,1.239,5.084,.629,.062,.081)
  box(parchment,.979,1.241,5.156,.336,.012,.207)
  for(const q of sides){
    const a=-1.721+q*.438
    box(q<0?aqua:ochre,a,1.407,4.595,.621,.022,.083)
    box(q<0?aqua:ochre,a,1.259,5.003,.527,.044,.035)
    if(fine){
      box(d.lip,a,1.415,4.745,.552,.031,.062)
      box(zinc,a+.277,1.415,4.476,.079,.033,.071)
    }
  }
  if(fine)for(let i=0;i<4;i++)
    box(d.lip,-2.321+.153*i,.769,4.676,.065,.207,.047)
}

// Baggage and documents are two physically separate operations here.
// The scale floats on dampers over a plinth below desk height. Its axle
// sleeves let a case roll through without striking a projecting jamb.
function scale(d:Yard,b:Bench) {
  const {pan,box,at,t,stamp,lod,fine}=b
  const x=-1.608
  const coat=d.ice?ice:d.dry?oxide:green
  pan(d.spine,x,.403,4.141,2.515,.572,1.634,.177)
  pan(rib,x,.719,4.346,2.246,.186,1.542,.073)
  box(mesh,x,.823,4.294,1.952,.093,1.503)
  pan(d.service,x,1.901,3.633,2.326,2.756,.428,.213)
  pan(recess,x,1.86,3.846,1.896,2.139,.175,.246)
  for(const q of sides) {
    const a=x+q*1.048
    pan(coat,a,1.726,4.077,d.ice?.408:.298,2.414,.818,.145)
    box(d.lip,a,.779,4.643,.194,.227,1.211)
    if(!lod)continue
    box(black,a,1.654,4.482,.129,1.237,.123)
    box(d.light,a,1.667,4.555,.06,.841,.053)
    if(fine)for(const h of [1.153,2.131])
      box(zinc,a,h,4.552,.083,.069,.042)
  }
  pan(coat,x,2.852,4.042,2.416,.809,d.dry?1.353:1.109,d.ice?.313:.146)
  const sign=d.dry?4.7185:4.5965
  pan(ink,x,2.868,sign,2.079,.559,.171,.125)
  stamp('BAGGAGE',ivory,x,2.869,sign+.0855,.213)
  casework(b,x-.122,4.356,.8695,true)
  if(!lod)return
  box(ink,x,2.441,4.286,1.67,.105,.396)
  box(ochre,x,2.389,4.311,1.32,.047,.302)
  box(rubber,x,.454,4.968,1.779,.286,.159)
  stamp('SCALE',d.light,x+.134,.485,5.0475,.109)
  box(zinc,x-.556,.474,5.05,.19,.068,.065)
  const n=fine?8:4
  for(let i=0;i<n;i++) {
    const z=4.648+(i+.5)*.413/n
    const h=fine?.023:.039
    t.pipe(weld,at(x-1.002,.863,z),at(x+1.007,.863,z),h,8)
  }
  // A hard height stop and matching scales on either side of the case.
  for(const q of sides){
    box(weld,x+q*.637,1.791,3.943,.054,1.199,.057)
    for(let i=0;i<(fine?6:3);i++)
      box(i%2?zinc:d.dim,x+q*.583,2.19-i*(fine?.173:.312),3.978,i%2?.129:.216,.022,.041)
  }
  if(d.dry)for(let i=0;i<3;i++)box(bronze,x,2.299-i*.144,4.011,1.385,.071,.263)
  else if(d.ice)pan(ice,x,2.017,3.962,1.037,.319,.175,.128)
  else box(d.lip,x,2.068,3.95,.971,.101,.163)
}

// Recessed passport throat under a thermal shutter. The long front edge
// is a sliding drawer with a smaller receipt tray alongside. Nothing
// projects into the low assist counter on its right.
function passport(d:Yard,b:Bench) {
  const {pan,box,lod,fine,stamp}=b
  const x=.906
  pan(d.service,x,.687,4.013,2.113,.96,1.475,.172)
  pan(black,x,1.086,4.189,2.357,.272,1.942,.111)
  box(d.lip,x,1.04,5.148,1.918,.06,.084)
  const glass=d.ice?lead:d.dry?bronze:green
  pan(glass,x,2.177,3.684,2.472,2.151,.474,d.ice?.452:.218)
  pan(ink,x,2.077,3.924,1.99,1.811,.219,.24)
  for(const q of sides){
    const u=x+q*.893
    pan(d.ice?ice:d.alum,u,1.974,4.181,.381,1.868,.707,.149)
    if(!lod) continue
    box(rubber,u,1.812,4.528,.203,1.062,.129)
    box(q<0?aqua:ochre,u,1.803,4.596,.078,.694,.046)
  }
  pan(d.spine,x,2.821,4.175,2.297,.728,1.034,.169)
  pan(black,x,2.839,4.686,2.068,.539,.185,.131)
  stamp('PASSPORT',aqua,x,2.837,4.7785,.213)
  pan(d.dry?oxide:d.ice?d.hull:green,x,2.263,4.235,1.559,.512,.615,.125)
  box(ink,x,2.034,4.54,1.456,.138,.168)
  box(aqua,x,1.972,4.582,1.144,.054,.118)
  // Metal guides and two optical stops align the document in its cradle.
  pan(rib,x,1.285,4.516,1.293,.197,1.159,.066)
  box(scan,x,1.383,4.611,1.133,.038,.689)
  if(!lod)return
  box(ink,x,1.264,5.094,1.105,.131,.085)
  box(parchment,x+.154,1.264,5.161,.302,.027,.118)
  box(lead,x-.048,1.412,4.658,.373,.05,.264)
  box(parchment,x-.029,1.433,4.664,.345,.026,.251)
  for(const q of sides){
    box(weld,x+q*.52,1.415,4.694,.079,.097,.544)
    box(aqua,x+q*.48,1.442,4.512,.078,.033,.137)
  }
  box(scan,x,1.794,4.036,1.29,.229,.102)
  box(d.dim,x,1.797,4.089,.579,.043,.043)
  if(d.ice){
    for(const q of sides)pan(ice,x+q*.449,2.28,4.56,.513,.292,.166,.127)
    box(heat,x,2.273,4.546,.191,.361,.141)
  }else if(d.dry) {
    for(let i=0;i<3;i++)box(d.lip,x,2.16+.112*i,4.562,1.396,.073,.136)
  }else {
    box(bronze,x,2.268,4.547,1.309,.1,.127)
    for(const q of sides)box(zinc,x+q*.443,2.272,4.602,.139,.248,.093)
  }
  if(fine){
    box(green,x-.091,1.453,4.673,.024,.021,.184)
    for(let i=0;i<4;i++)box(ink,x+.012,1.444,4.609+i*.04,.118,.015,.015)
    for(const q of sides)box(zinc,x+q*.736,2.824,4.785,.036,.223,.032)
    box(ink,x,.717,4.748,1.416,.349,.155)
    box(weld,x,.728,4.823,.563,.097,.094)
  }
}

function counter(d:Yard,b:Bench,s:number,route:Route) {
  const {box,pan,stamp,at,t,lod,fine}=b
  // Real setback between the edge of the hood and the glazing. The
  // sill and the light shelf both return to the pressure bulkhead.
  pan(ink,0,2.267,3.213,6.447,2.933,.342,.271)
  pan(s>0?cast:d.sheen,0,2.332,3.405,5.938,2.427,.148,.196)
  for(const q of sides){
    const x=q*3.176
    pan(d.hull,x,2.218,3.611,.924,3.882,1.319,.246)
    box(d.service,x,2.537,4.271,.521,1.981,.174)
    if(lod){
      if(s<0)box(d.lip,q*1.397,2.391,3.491,.112,2.34,.106)
      box(weld,x,2.518,4.356,.111,1.732,.083)
      if(fine)box(d.light,x,3.147,4.395,.052,.316,.021)
    }
  }
  pan(d.service,0,3.751,3.915,6.861,.87,1.608,.272)
  pan(ink,0,3.769,4.718,6.372,.656,.161,.13)
  stamp(counters[route],d.light,0,3.772,4.7985,.455)
  box(d.light,0,4.228,4.874,7.092,.144,.057)
  if(route==='LOAD')transfer(d,b)
  else if(route==='LOCKERS') {
    scale(d,b)
    passport(d,b)
  }else{
    pan(d.spine,.796,.676,3.901,5.339,.989,1.356,.158)
    pan(d.alum,.796,1.089,4.102,5.853,.232,1.951,.086)
    box(ink,.796,.759,4.585,4.892,.316,.137)
    if(lod)box(weld,.796,1.016,5.069,5.425,.067,.068)
  }
  // 931 mm accessible worktop. Only the back spine and the outboard
  // stile support this end. The clear knee pocket opens to the apron.
  pan(d.service,2.763*s,.532,4.008,1.429,.738,.542,.113)
  box(d.lip,3.533*s,.564,4.617,.169,.575,.781)
  pan(d.alum,2.958*s,.861,4.793,1.578,.14,1.332,.046)
  if(!lod)return
  box(rubber,2.969*s,.937,4.968,.916,.036,.497)
  box(zinc,2.962*s,.944,5.129,.538,.041,.077)
  box(ink,3.115*s,1.302,4.282,.539,.719,.247)
  box(d.sheen,3.113*s,1.361,4.403,.437,.401,.046)
  box(d.dim,3.119*s,1.08,4.405,.296,.044,.074)
  if(s<0) {
    reader(d,b,-.557)
    // Short weighing bed at the two bag desks, fed across the
    // counter between rubber cheeks. The lowered desk stays clear.
    box(rubber,1.862,1.216,4.173,1.678,.067,1.591)
    for(const q of sides)box(weld,1.862+q*.878,1.241,4.166,.127,.168,1.652)
    if(route==='DISPATCH')casework(b,1.857,4.111,1.2495,false)
    if(fine)for(let i=0;i<6;i++){
      const z=4.534+i*.073
      t.pipe(zinc,at(1.021,1.243,z),at(2.706,1.243,z),.029,8)
    }
  }
  if(!fine)return
  // Keep the two original queue stops and optical caps at their
  // surveyed station. These are material inserts, with no point lamps.
  for(const q of sides) {
    const x=q*1.451
    t.pipe(d.lip,at(x,0,5.851),at(x,.972,5.851),.089,8)
    t.pipe(ink,at(x,.942,5.851),at(x,1.115,5.851),.116,12)
    box(d.light,x,1.124,5.851,.193,.027,.129)
  }
}

// The moving-walk elevation is the sliding inspection window looking
// into the dispatch lane. Numbers read in sequence from the hall out.
function inspection(d:Yard,b:Bench,s:number,route:Route) {
  const {box,pan,stamp,lod,fine}=b
  const a=-s*2.367,x=s*.899
  const number=route==='RETURN'?'03':route==='DISPATCH'?'01':route==='LOAD'?'02':'04'
  pan(d.ice?ice:d.dry?d.alum:d.hull,a,2.228,3.931,1.807,3.569,.487,.284)
  pan(d.service,a,2.548,4.189,1.561,1.604,.178,.188)
  stamp(number,d.alum,a,2.557,4.278,.749)
  pan(ink,x,2.491,3.883,4.684,2.166,.359,.283)
  pan(d.sheen,x,2.497,4.059,4.179,1.732,.164,.146)
  box(d.lip,x,1.437,4.072,4.799,.179,.44)
  box(d.spine,x,.911,3.968,4.591,.847,.369)
  if(!lod)return
  box(weld,x+s*.393,2.502,4.149,.147,1.841,.159)
  box(ink,x,3.524,4.057,4.359,.248,.246)
  box(d.light,x,3.536,4.181,3.762,.056,.067)
  box(rubber,x,.969,4.152,4.19,.135,.188)
  box(ink,a,1.168,4.161,.81,.242,.162)
  box(zinc,a,1.152,4.235,.642,.084,.068)
  if(!fine)return
  for(const q of sides){
    box(zinc,x+s*.393,2.503+q*.696,4.231,.069,.203,.033)
    box(d.lip,x+q*1.729,.969,4.239,.116,.202,.088)
  }
}

// Rainwater passes from the projecting eave to a grit basket below the
// paired downpipes. The green awning shelters the mesh beside the drain.
function rainScreen(d:Yard,b:Bench,s:number) {
  const {box,pan,at,t,lod,fine}=b
  const a=s*2.795,x=s*.389
  pan(d.hull,x,2.109,3.954,3.534,3.109,.443,.286)
  pan(mesh,x,2.277,4.162,2.966,1.822,.168,.142)
  pan(green,x,3.418,4.183,3.813,.487,.639,.213)
  pan(rib,a,.893,4.053,1.063,.989,.724,.209)
  pan(green,a,3.794,4.076,1.104,.798,.752,.187)
  for(const q of sides) {
    const u=a+q*.197
    if(lod)t.pipe(q<0?bronze:d.lip,at(u,1.178,4.147),at(u,3.541,4.147),.118,fine?12:8)
    else box(weld,u,2.337,4.137,.189,2.394,.217)
  }
  if(!lod)return
  box(weld,x,1.294,4.245,3.135,.158,.39)
  box(ink,a,.919,4.429,.717,.435,.072)
  box(zinc,a,1.019,4.477,.464,.067,.062)
  for(const y of [1.526,3.249]) {
    box(weld,a,y,4.032,.879,.157,.546)
    if(fine)box(ink,a,y,4.298,.356,.078,.089)
  }
  for(const q of sides) {
    const u=x+q*1.218
    box(d.alum,u,2.229,4.304,.132,1.872,.222)
    if(fine)for(const y of [1.551,3.014])box(bronze,u,y,4.414,.09,.073,.046)
  }
  if(fine)for(let j=0;j<5;j++)box(cast,x,1.681+j*.297,4.241,2.135,.064,.121)
}

// Split defroster cartridge. The white cheeks stand well forward of the
// radiator, exposing a warm return between separate pairs of copper shoes.
function defroster(d:Yard,b:Bench,s:number) {
  const {box,pan,lod,fine}=b
  const x=.973*s
  pan(lead,x,2.224,3.913,4.651,3.825,.424,.311)
  pan(ink,x,2.202,4.147,2.916,2.894,.243,.543)
  for(const q of sides) {
    const u=x+q*1.739
    pan(ice,u,2.257,4.197,.921,3.191,.472,.409)
    box(d.lip,u,.936,4.437,.457,.489,.103)
    box(heat,x,2.159+q*1.035,4.283,2.714,.261,.256)
    if(!lod)continue
    box(ink,u,2.899,4.411,.247,1.23,.146)
    box(d.light,u,2.919,4.49,.102,.938,.062)
    pan(d.hull,x+q*.553,2.164,4.281,.925,1.982,.185,.186)
    if(fine)for(const y of [1.286,3.028]){
      const a=x+q*1.136
      box(weld,a,y,4.422,.241,.364,.121)
      box(zinc,a,y,4.477,.112,.127,.054)
    }
  }
  if(!lod)return
  box(heat,x,2.096,4.314,.169,1.826,.198)
  const n=fine?7:4
  for(let i=0;i<n;i++) {
    const y=1.511+1.285*i/(n-1)
    box(weld,x,y,4.355,1.925,.102,.139)
    if(fine)box(ink,x,y,4.405,.482,.133,.091)
  }
}

// Dust is extracted through a set of downward-facing stainless baffles.
// The two exposed suction pipes continue the paired lines in the vault.
function sandTrap(d:Yard,b:Bench,s:number) {
  const {box,pan,lod,fine,at,t,view:[n,u]}=b
  const x=.937*s
  pan(d.alum,x,1.698,3.997,4.599,2.688,.498,.336)
  pan(rubber,x,1.799,4.211,3.834,1.964,.191,.173)
  pan(cast,x,3.402,3.945,4.522,.975,.552,.219)
  for(const q of sides) {
    const a=x+q*1.782
    pan(oxide,a,3.386,4.181,.578,1.229,.528,.158)
    const y=3.426+q*.183
    if(lod)t.pipe(q<0?bronze:oxide,at(x-1.618,y,4.288),at(x+1.618,y,4.288),.113,fine?12:8)
    else box(d.lip,x,y,4.28,3.281,.192,.204)
    if(lod) {
      box(weld,a,1.798,4.288,.182,1.908,.24)
      box(rib,a,3.528,4.427,.334,.179,.155)
    }
  }
  const count=fine?6:lod?4:3, k=Math.SQRT1_2
  for(let i=0;i<count;i++){
    const y=.971+(i+.5)*1.635/count
    t.box(i===0?d.hull:bronze,at(x,y,4.335),[3.512,.063,fine?.282:.372],0,
      [u,[n[0]*k,k,n[2]*k],[n[0]*k,-k,n[2]*k]])
  }
  if(fine) {
    box(cast,x,1.797,4.424,.127,1.843,.232)
    for(const q of sides)box(zinc,x+q*.828,3.413,4.308,.131,.635,.281)
  }
}

// The optically sealed personnel door is at the counter end, on the
// apron, not in the queue. Equipment is accessed from the same side.
function service(d:Yard,b:Bench,s:number) {
  const {box,pan,lod,fine}=b
  const x=-s*2.368
  pan(ink,x,1.926,3.912,1.808,3.448,.383,.197)
  pan(d.spine,x,1.927,4.1,1.584,3.112,.167,.114)
  pan(d.glass,x,2.485,4.185,1.169,.997,.102,.158)
  box(weld,x,.492,4.188,1.676,.198,.263)
  if(lod){
    box(rib,x+s*.532,1.565,4.185,.259,.747,.102)
    box(zinc,x+s*.525,1.48,4.25,.085,.469,.129)
    box(d.dim,x+s*.531,1.811,4.238,.13,.053,.044)
    if(fine)for(const y of [.946,2.891])
      box(weld,x-s*.778,y,4.161,.141,.2,.136)
  }
  if(d.dry)sandTrap(d,b,s)
  else if(d.ice)defroster(d,b,s)
  else rainScreen(d,b,s)
}

// The eaves sit at the same optical datum under all three vaults. The
// separate top trays stay below the former extract grille at 5.039 m.
function cap(d:Yard,x:number,z:number,s:number) {
  const {box,fine}=d
  pad(d,x,z,9.288,9.791,4.072,4.445,.853,d.ice?ice:d.dry?oxide:green,.069)
  if(d.ice) {
    pad(d,x,z,8.819,9.188,4.361,4.516,.653,lead,.067)
    for(const q of sides) {
      const a=x+q*2.193
      pad(d,a,z,4.169,8.662,4.481,4.675,.677,d.hull,.081)
      if(fine)pad(d,a,z,3.492,6.073,4.625,5.039,.451,ice,.113)
    }
  } else if(d.dry) {
    pad(d,x,z,8.791,9.016,4.371,4.675,.592,d.service,.119)
    if(fine){
      box(mesh,x,4.661,z,5.427,.207,6.739)
      for(let k=-3;k<=3;k++)box(d.lip,x,4.87,z+k*.943,5.558,.338,.361)
    }
  } else {
    pad(d,x,z,8.324,8.359,4.319,4.675,.873,d.alum,.138)
    if(fine){
      pad(d,x-.542*s,z,4.779,6.673,4.622,4.969,.616,d.sheen,.094)
      for(const q of sides)box(weld,x-.542*s,4.941,z+q*1.362,4.997,.196,.117)
    }
  }
}

export function dispatchBooth(d:Yard,s:number,z:number) {
  const x=s*24.815
  const route:Route=s<0?(z<230?'DISPATCH':'RETURN'):(z<230?'LOAD':'LOCKERS')
  const wall=(a:number,c:number)=>bench(d.g,d.theme,d.lod,[x,0,z],[a,0,c])
  pad(d,x,z,8.533,9.024,0,.438,.779,rib,.101)
  // Shorten the centre of the booth on both ends. The front recess
  // receives the desk and the deeper rear notch houses the baggage bed.
  pad(d,x,z+.4,7.143,5.698,.383,4.223,.466,d.service,.091)
  for(const q of sides) {
    const side=wall(q,0)
    side.pan(d.service,0,2.241,3.612,7.581,3.815,.464,.346)
    if(d.mid)for(const k of sides)
      side.pan(d.lip,k*3.556,2.229,3.879,.294,3.791,.517,.126)
  }
  cap(d,x,z,s)
  delivery(d,wall(0,-1),route)
  counter(d,wall(0,1),s,route)
  inspection(d,wall(-s,0),s,route)
  service(d,wall(s,0),s)
}
