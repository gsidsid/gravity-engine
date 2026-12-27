import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { type Yard, sides, ink, zinc, rib } from '../../urban/admiralty/works'
import { inscription } from '../../urban/estates/front'
import { alphabet } from '../market/signs'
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

// The station signs use the same heavy channel type as the terminal.
// Press both faces from the same die. The back of the zinc enters the
// panel by 17 mm and the diffuser projects 62 mm, even on approach.
function header(b:Bench,word:string,stock:Coating,y:number,z:number) {
  const {t,g,at,view:[n,u]}=b
  const face:typeof t.face=(points,m,[a,h,r])=>
    t.face(points.map(([i,j,k])=>at(i,j,k)),m,[a*u[0]+r*n[0],h,a*u[2]+r*n[2]])
  const die:typeof t=Object.create(t,{face:{value:face}})
  const press:typeof g=Object.create(g,{g:{value:die}})
  inscription(press,word,[0,y,z+.024],5.83,.524,stock,true,true,.038)
}

// Retain the fine stencil and its numeric glyphs on the equipment.
// The ordinary shop stamp stands only 2.4 mm off the bed. Give these
// aprons machined metal returns and a separate, raised reading surface.
function nameplates(b:Bench):Bench['stamp'] {
  const {at,t,view:[n,u]}=b
  return (word,stock,x,y,z,height)=>{
    if(!b.lod&&height<.4)return
    const size=height/8,depth=Math.min(.059,Math.max(.01,.108*height))
    for(let i=0;i<word.length;i++){
      const a=x+(i-(word.length-1)*.5)*size*7.1
      for(const {rim,start,end} of alphabet[word[i]]??[]){
        const layer=(r:number)=>rim.map(([h,k])=>at(a+h*size,y+k*size,z+r))
        const face=layer(depth),back=layer(-.004)
        t.face(face,stock,n)
        for(let j=0;j<4;j++){
          if(j===1&&!end||j===3&&!start)continue
          const k=(j+1)%4,dx=rim[k][0]-rim[j][0],dy=rim[k][1]-rim[j][1]
          t.face([face[j],face[k],back[k],back[j]],dx>0?cast:weld,[dy*u[0],-dx,dy*u[2]])
        }
      }
    }
  }
}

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

// A specimen carrier has a continuous black pressure seam, two recessed
// latches and a thermal witness on the front. The feet sit on the belt.
function cooler(b:Bench,x:number,z:number,base:number) {
  const {pan,box,lod,fine}=b
  pan(lead,x,base+.093,z,.689,.204,.48,.064)
  pan(ice,x,base+.318,z,.711,.384,.493,.074)
  box(rubber,x,base+.502,z,.674,.079,.507)
  pan(ice,x,base+.582,z,.766,.131,.526,.059)
  if(!lod)return
  for(const q of sides){
    const a=x+q*.262
    box(weld,a,base+.455,z+.253,.098,.248,.069)
    box(heat,a,base+.39,z+.286,.059,.088,.042)
    box(lead,x+q*.134,base+.667,z,.051,.097,.093)
  }
  box(black,x,base+.716,z,.297,.056,.089)
  box(lead,x,base+.298,z+.247,.274,.153,.054)
  box(aqua,x-.053,base+.3,z+.277,.097,.038,.025)
  if(fine) {
    box(parchment,x+.059,base+.301,z+.281,.085,.111,.032)
    box(ink,x+.053,base+.321,z+.297,.055,.032,.017)
  }
}

// Shallow two-tine tow pallet. A horizontal filter cartridge can travel
// in its own cradle. The empty return shows the two rubber saddles.
function pallet(b:Bench,x:number,z:number,base:number,loaded:boolean) {
  const {box,pan,at,t,lod,fine}=b
  pan(bronze,x,base+.074,z,1.274,.166,.671,.061)
  box(mesh,x,base+.15,z,1.166,.062,.533)
  for(const q of sides){
    const a=x+q*.408
    box(rubber,a,base+.184,z,.131,.107,.617)
    box(black,a,base+.076,z+.33,.256,.074,.047)
    if(lod)for(const p of sides)pan(oxide,a,base+.262,z+p*.264,.166,.232,.137,.049)
  }
  if(!loaded)return
  const y=base+.456
  t.pipe(weld,at(x-.567,y,z),at(x+.593,y,z),.224,fine?14:8)
  for(const q of sides){
    const a=x+q*.408
    t.pipe(black,at(a-.047,y,z),at(a+.047,y,z),.242,fine?14:8)
    if(lod)box(heat,a,y-.039,z+.239,.129,.102,.045)
  }
  if(fine) {
    box(parchment,x-.042,y,z+.221,.239,.084,.025)
    box(ink,x-.031,y,z+.231,.129,.026,.011)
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
  if(d.ice)cooler(b,-.122,4.341,.9215)
  else if(d.dry)pallet(b,.053,4.289,.9215,false)
  else casework(b,0,4.243,.9215,true)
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
    if(d.ice) {
      cooler(b,-.276,4.213,top+.017)
      pallet(b,1.058,3.601,top+.017,false)
    } else if(d.dry) {
      pallet(b,-.481,3.897,top+.017,true)
      casework(b,1.23,4.201,top+.017,false)
    } else {
      casework(b,-.992,4.17,top+.017,false)
      casework(b,.86,3.421,top+.017,true)
    }
  } else if(load) {
    // The through-load position employs a sliding overhead shutter.
    pan(d.service,0,2.829,3.292,3.269,.711,1.194,.169)
    box(d.lip,0,2.479,3.894,2.928,.149,.179)
    if(d.ice)casework(b,.427,4.002,top+.017,false)
    else if(d.dry)pallet(b,-.288,4.123,top+.017,false)
    else casework(b,-.091,3.831,top+.017,true)
    if(lod)for(const q of sides) {
      box(ink,q*1.389,1.891,3.945,.172,1.886,.211)
      box(d.dim,q*1.39,1.963,4.057,.044,.732,.049)
    }
  } else {
    // A separate scale deck across the mouth of the dispatch tunnel.
    box(zinc,0,top+.023,4.183,3.284,.046,.873)
    box(mesh,0,top+.046,4.172,3.145,.015,.765)
    if(d.ice)cooler(b,.517,4.196,top+.0535)
    else if(d.dry)casework(b,.091,4.117,top+.0535,true)
    else casework(b,-.437,4.123,top+.0535,false)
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
  header(b,route,d.light,3.614,4.541)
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
  if(d.ice)cooler(b,x+.296,4.307,.8695)
  else if(d.dry)pallet(b,x-.135,4.184,.8695,false)
  else casework(b,x-.122,4.356,.8695,true)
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

// A long equipment trunk sits across the live rollers. The two latch
// bridges cross the lid seam. A paper waybill is caught under the clip.
function trunk(b:Bench,x:number) {
  const {pan,box,lod,fine}=b
  pan(lead,x,1.413,4.203,1.492,.589,.697,.097)
  pan(weld,x,1.731,4.194,1.519,.173,.731,.054)
  box(rubber,x,1.661,4.549,1.369,.038,.066)
  if(!lod)return
  for(const q of sides){
    const u=x+q*.544
    box(cast,u,1.473,4.197,.113,.707,.773)
    box(zinc,u,1.661,4.586,.132,.18,.059)
    if(fine){
      box(black,u,1.627,4.616,.078,.081,.031)
      pan(bronze,x+q*.641,1.239,4.542,.147,.125,.081,.042)
    }
  }
  pan(black,x+.183,1.448,4.556,.414,.159,.081,.044)
  box(weld,x+.182,1.473,4.606,.292,.036,.057)
  box(parchment,x-.249,1.43,4.559,.267,.239,.041)
  box(ink,x-.249,1.535,4.573,.156,.067,.072)
  if(fine)for(let j=0;j<4;j++)
    box(black,x-.337+j*.042,1.411,4.58,j===2?.027:.014,.102,.011)
}

// Clear aperture 1800 by 1200 mm. The running surface is y=1.128,
// the soft edge below the lifting gauge y=2.328. Guide centres are
// 2.076 m apart, with 138 mm of steel each side of the datum.
function gauge(d:Yard,b:Bench) {
  const {pan,box,t,at,lod,fine,stamp}=b
  const x=1.155,skin=d.ice?ice:d.dry?oxide:green
  pan(d.spine,x,.657,3.952,2.458,.899,1.726,.155)
  pan(black,x,.953,4.296,2.082,.267,1.686,.091)
  pan(rubber,x,2.061,3.601,2.651,2.32,.281,.28)
  pan(mesh,x,1.972,3.728,1.925,1.611,.183,.239)
  for(const q of sides) {
    const a=x+1.038*q
    pan(weld,a,2.068,4.192,.276,2.318,.973,.079)
    pan(skin,x+1.275*q,2.066,4.042,.259,2.393,d.ice?1.313:1.028,.12)
    box(rubber,a,2.087,4.678,.182,1.862,.119)
    box(d.lip,a,1.117,4.823,.208,.16,.714)
    if(lod) {
      box(zinc,a,1.824,4.738,.038,1.172,.059)
      box(black,a,2.541,4.755,.195,.437,.19)
      box(ochre,a,2.466,4.848,.106,.064,.057)
      if(fine)for(let j=0;j<=5;j++)box(j%2?weld:ivory,a+q*.039,1.304+j*.18,4.769,
        j%2?.064:.099,.019,.032)
    }
  }
  pan(skin,x,2.948,4.069,2.571,.654,1.255,d.ice?.249:.143)
  pan(ink,x,2.999,4.699,2.08,.398,.148,.105)
  stamp('OVERSIZE',ivory,x,3.008,4.773,.208)
  pan(d.lip,x,2.554,4.357,1.966,.404,.586,.084)
  box(rubber,x,2.36,4.446,1.798,.064,.361)
  const n=fine?10:lod?5:0
  for(let j=0;j<n;j++){
    const z=3.81+j*1.254/(n-1)
    t.pipe(weld,at(x-.958,1.098,z),at(x+.958,1.098,z),.03,8)
  }
  if(!lod)box(weld,x,1.096,4.383,1.921,.064,1.316)
  if(d.ice){
    cooler(b,x-.415,4.122,1.128)
    cooler(b,x+.419,4.343,1.128)
  }else if(d.dry)pallet(b,x+.142,4.297,1.128,true)
  else trunk(b,x-.037)
  if(!lod)return
  box(black,x,2.526,4.644,1.666,.165,.116)
  box(aqua,x,2.516,4.704,1.413,.043,.044)
  box(weld,x,.668,4.819,1.694,.237,.169)
  box(ink,x,.674,4.901,.955,.143,.068)
  stamp('SCALE',d.light,x,.677,4.935,.092)
  if(d.ice) {
    for(const q of sides)pan(ice,x+q*.536,2.171,3.931,.765,.297,.314,.135)
    box(heat,x,2.051,4.062,1.603,.073,.151)
  }else if(d.dry) {
    for(let j=0;j<3;j++)box(bronze,x,2.317-.127*j,3.838,1.72,.078,.192)
  }else {
    box(bronze,x,2.231,3.811,1.672,.113,.171)
    for(const q of sides)box(d.lip,x+q*.669,2.074,3.853,.14,.358,.167)
  }
}

// A separate load diagram and tag printer let the customer size a crate
// without reaching through the gate. The drawing follows the 3:2 opening.
function manifest(d:Yard,b:Bench) {
  const {pan,box,stamp,lod,fine}=b
  const x=-1.529
  pan(d.service,-1.192,.712,3.9,1.941,1.006,1.393,.159)
  pan(d.alum,-1.196,1.101,4.146,1.873,.208,1.871,.082)
  pan(d.dry?bronze:d.ice?d.alum:d.lip,x,2.257,3.628,2.138,1.899,.391,d.ice?.314:.136)
  pan(ink,x,2.265,3.852,1.981,1.726,.142,.124)
  stamp('180 X 120 CM',ivory,x,2.875,3.923,.152)
  pan(black,x,2.098,3.942,1.263,.87,.086,.087)
  box(aqua,x,2.563,3.947,1.344,.042,.086)
  for(const q of sides)box(aqua,x+q*.636,2.115,3.968,.049,.883,.092)
  if(!lod)return
  pan(d.service,x,2.041,3.997,.991,.59,.081,.046)
  box(weld,x,2.186,4.039,1.025,.045,.041)
  for(const q of sides)box(ochre,x+q*.331,2.058,4.053,.057,.603,.066)
  reader(d,b,-1.021)
  box(black,-1.221,1.561,4.858,.428,.133,.057)
  stamp('TAG',aqua,-1.224,1.563,4.8865,.091)
  if(fine)for(let j=0;j<5;j++) {
    const a=x+.768
    box(zinc,a,1.777+j*.175,3.929,j%2?.069:.12,.024,.031)
  }
}

// Locker A is open for collection. The short tray runs out on two tracks.
// The recovered piece carries its own tag or temperature witness.
function releases(d:Yard,b:Bench) {
  const {pan,box,lod,fine,stamp}=b
  const coat=d.ice?ice:d.dry?bronze:green
  pan(d.spine,1.443,2.123,3.634,2.519,2.176,.392,.243)
  pan(rubber,1.44,2.166,3.861,2.249,1.821,.162,.153)
  for(const q of sides) {
    const x=1.465+q*1.155
    pan(coat,x,2.125,4.115,.211,1.959,.776,.096)
    if(fine)for(const y of [1.559,2.704])
      box(weld,x,y,4.506,.123,.106,.072)
  }
  pan(coat,1.461,2.952,4.132,2.398,.471,.947,d.ice?.211:.117)
  box(cast,1.459,2.956,4.605,2.093,.273,.121)
  const a=.927,bay=1.991
  stamp('A',ochre,a,2.958,4.6655,.173)
  stamp('B',ivory,bay,2.958,4.6655,.173)
  pan(weld,1.46,1.976,4.103,.122,1.724,.743,.052)
  pan(d.alum,bay,1.984,4.224,.933,1.478,.693,.111)
  pan(black,bay,2.157,4.578,.603,.692,.097,.096)
  box(weld,bay,2.062,4.638,.371,.092,.151)
  box(d.dim,bay,2.33,4.635,.214,.079,.057)
  pan(d.service,a,1.341,4.467,.988,.224,1.187,.079)
  box(mesh,a,1.443,4.485,.854,.072,1.031)
  box(ochre,a,2.707,4.289,.771,.069,.373)
  if(d.ice)cooler(b,a-.041,4.576,1.479)
  else if(d.dry)casework(b,a+.018,4.339,1.479,true)
  else pan(cloth,a,1.727,4.436,.766,.523,.48,.121)
  if(!lod)return
  for(const q of sides){
    box(zinc,a+q*.467,1.358,4.68,.068,.126,.834)
    box(cast,bay+q*.314,1.533,4.567,.107,.244,.087)
  }
  if(!d.ice&&!d.dry){
    for(const q of sides)box(rubber,a+q*.13,2.028,4.432,.047,.156,.063)
    box(ink,a,2.093,4.4315,.286,.046,.076)
    pan(bronze,a,1.665,4.682,.427,.229,.079,.038)
    box(black,a,1.72,4.726,.352,.053,.047)
    box(parchment,a-.188,1.892,4.672,.127,.214,.047)
    if(fine)box(black,a-.193,1.874,4.701,.078,.05,.023)
  }
  if(!fine)return
  for(let j=0;j<4;j++)box(j===1?ivory:zinc,bay-.155+.103*j,1.909,4.629,.061,.047,.041)
  if(d.dry)for(let j=0;j<3;j++)box(oxide,a,2.579-.111*j,4.07,.877,.08,.362)
  else if(d.ice)box(heat,a,2.476,3.982,.766,.149,.174)
  else box(d.lip,a,2.392,3.97,.638,.083,.193)
}

function claims(d:Yard,b:Bench) {
  const {box,pan,lod,fine,stamp}=b
  pan(d.spine,.724,.657,3.921,5.252,.939,1.37,.232)
  pan(d.alum,.475,1.105,4.103,5.187,.186,1.954,.077)
  box(black,.563,.827,4.597,4.631,.199,.158)
  // The deep upper shelf keeps the forms dry. The two stainless pockets
  // take different formats, with the folded edges visible above the lips.
  const x=-1.307
  pan(d.ice?lead:d.dry?bronze:green,x,2.263,3.643,2.621,1.967,.423,.236)
  pan(rib,x,2.199,3.858,2.338,1.619,.197,.16)
  pan(d.hull,x,2.976,4.12,2.776,.551,d.dry?1.137:.874,d.ice?.227:.121)
  const face=d.dry?4.6885:4.557
  pan(ink,x,2.979,face,2.387,.417,.151,.112)
  stamp('CLAIMS',ivory,x,2.985,face+.0755,.239)
  pan(black,-.629,2.191,4.047,.818,.963,.266,.125)
  stamp('FORM',d.light,-.635,2.467,4.18,.119)
  box(ink,-.616,2.097,4.186,.571,.143,.118)
  box(parchment,-.633,2.078,4.298,.416,.044,.221)
  for(let j=0;j<2;j++){
    const a=-2.024+.627*j,y=2.19-j*.079
    pan(weld,a,y,4.041,.559,.643,.254,.075)
    box(parchment,a,y+.137,4.153,.442,.488,.123)
    pan(d.service,a,y-.116,4.238,.529,.371,.203,.073)
    if(!lod)continue
    box(j?ochre:aqua,a,y-.101,4.337,.289,.044,.034)
    if(fine)for(let k=0;k<3;k++)box(ink,a,y+.313-.047*k,4.215,k===0?.241:.312,.017,.018)
  }
  releases(d,b)
  // Slotted register and hinged writing pad on the passenger's side.
  pan(cast,-.542,1.378,4.712,1.052,.428,.623,.096)
  pan(d.sheen,-.542,1.429,5.018,.846,.246,.107,.061)
  stamp('RELEASE',aqua,-.539,1.438,5.0715,.101)
  if(!lod)return
  box(rubber,-1.611,1.199,4.582,.869,.07,.683)
  box(parchment,-1.663,1.241,4.581,.566,.029,.523)
  box(weld,-1.643,1.261,4.369,.356,.047,.085)
  box(zinc,-.555,1.272,5.059,.542,.07,.109)
  if(fine){
    box(ink,-1.229,1.236,4.584,.063,.049,.396)
    for(let i=0;i<4;i++)box(d.lip,-1.702,1.255,4.465+.078*i,.342,.016,.022)
  }
}

function counter(d:Yard,b:Bench,s:number,route:Route) {
  const {box,pan,at,t,lod,fine}=b
  // Real setback between the edge of the hood and the glazing. The
  // sill and the light shelf both return to the pressure bulkhead.
  pan(ink,0,2.267,3.213,6.447,2.933,.342,.271)
  pan(s>0?cast:d.sheen,0,2.332,3.405,5.938,2.427,.148,.196)
  for(const q of sides){
    const x=q*3.176
    pan(d.hull,x,2.218,3.611,.924,3.882,1.319,.246)
    box(d.service,x,2.537,4.271,.521,1.981,.174)
    if(lod){
      box(weld,x,2.518,4.356,.111,1.732,.083)
      if(fine)box(d.light,x,3.147,4.395,.052,.316,.021)
    }
  }
  pan(d.service,0,3.751,3.915,6.861,.87,1.608,.272)
  pan(ink,0,3.769,4.718,6.372,.656,.161,.13)
  header(b,counters[route],d.light,3.772,4.7985)
  box(d.light,0,4.228,4.874,7.092,.144,.057)
  if(route==='LOAD')transfer(d,b)
  else if(route==='LOCKERS') {
    scale(d,b)
    passport(d,b)
  }else if(route==='DISPATCH'){
    gauge(d,b)
    manifest(d,b)
  }else claims(d,b)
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
  const wall=(a:number,c:number)=>{
    const b=bench(d.g,d.theme,d.lod,[x,0,z],[a,0,c])
    b.stamp=nameplates(b)
    return b
  }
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
