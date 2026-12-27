import { type Yard, ink, rib, zinc, sides } from '../../urban/admiralty/works'
import { cast, intake, jamb, lamp, legend, pad, safety, screw, slab, weld } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { bronze, frost, glass, jade, routes, shade, slip } from './finishes'

const boards=['','FLIGHT LINE','COLD CHAIN','SEED BANK','LUGGAGE','ORE ASSAY','REPAIRS','BILLETS']
const receiving=['','CREW CALL','BIO RETURN','MARKET','DEPOT','SAMPLES','SPARES','TOOL ROOM']

// An exchange counter occupies a single stall. The west half is cut back
// for a shelf. The return has either the rail lockers or a haulage scale.
export function dispatch(d:Yard,use:number,mode:number,city:boolean) {
  const {box,mid,fine,t}=d
  const stripe=routes[use].paint
  const x=city?1.082:-.873
  pad(d,x,2.914,5.634,4.94,0,.284,.381,d.spine,.077)
  pad(d,x,2.773,5.161,4.421,.223,3.324,.343,d.hull,.085)
  // The sill has a rubber return under a stainless document tray.
  slab(d,[x-.72,1.826,3.214,1.465,.173],4.908,5.092,glass,.048,ink)
  jamb(d,[x-.72,1.826,3.301,1.519,.224],4.962,.256,.116,d.service)
  box(ink,x-.719,1.071,5.253,3.013,.183,.638,.042)
  box(weld,x-.717,1.151,5.315,3.164,.083,.678,.026)
  slab(d,[x+1.638,1.521,1.115,2.582,.127],4.892,5.124,d.spine,.067,d.alum)
  slab(d,[x+1.643,1.95,.828,.855,.101],5.096,5.156,d.sheen,.015)
  pad(d,x,3.534,5.898,6.536,3.26,3.652,.589,d.service,.087)
  slab(d,[x,3.388,5.339,.842,.105],6.506,6.954,shade,.056,d.lip)
  box(stripe,x-2.236,3.381,6.966,.478,.609,.101)
  legend(d,(city?receiving:boards)[use],x+.313,3.374,6.972,4.081,.494,frost)
  box(d.light,x-.31,3.217,5.674,3.866,.131,.232)
  for(const s of sides) {
    t.beam(d.lip,[x+s*2.249,2.491,4.916],[x+s*2.249,3.343,5.768],.163,.192,.036)
    const u=x+s*2.12
    box(ink,u,.199,7.283,.405,.398,.428,.036)
    box(cast,u,.661,7.29,.319,1.014,.304,.053)
    box(safety,u,1.035,7.294,.342,.141,.31)
  }
  // A rail ticket exchange has an armoured bank of through-lockers.
  // Haul roads use a remote stamped weigh slip from the kerbside instead.
  if(mode===2){
    const q=x+(city?-1:1)*3.53
    pad(d,q,3.34,1.421,2.966,0,2.57,.194,d.service,.093)
    const side=returnWall(d,q,3.34,city?-1:1)
    for(let i=-1;i<=1;i++){
      const u=.846*i
      slab(side,[u,1.35,.792,2.088,.105],.671,.788,city?d.alum:stripe,.048,d.lip)
      if(mid)for(const s of sides) {
        const y=1.351+.504*s
        side.box(ink,u,y,.796,.669,.874,.046)
        side.box(d.hull,u,y,.826,.604,.798,.064,.021)
        side.box(s===1?jade:bronze,u+.154,y+.166,.864,.187,.074,.054)
      }
    }
  }else{
    const q=x+(city?-1:1)*3.56
    pad(d,q,7.67,1.212,1.129,0,.291,.171,d.spine,.041)
    box(weld,q,1.283,7.665,.432,2.306,.697,.053)
    const y=mode===3?2.485:1.535
    slab(d,[q,y,1.053,.951,.123],7.618,8.206,cast,.061,d.alum)
    box(d.glass,q,y+.115,8.211,.852,.432,.105)
    box(lamp,q,y+.129,8.274,.569,.065,.087)
    box(ink,q,y-.212,8.299,.652,.114,.239)
    if(mid)box(stripe,q,2.383,7.682,.518,.229,.755,.042)
  }
  if(!mid)return
  const side=returnWall(d,x,2.773,city?1:-1)
  intake(side,0,1.188,2.589,2.605,1.078,7)
  for(const s of sides){
    box(rib,x-.717+s*.72,1.844,5.113,.082,1.318,.122)
    box(d.alum,x+s*1.624,3.693,3.31,.125,.151,5.462)
    box(stripe,x+s*1.647,3.277,6.728,.216,1.117,.272,.034)
    if(fine)for(const k of sides)screw(d,x+s*2.509,3.388+.23*k,6.953,.053)
  }
  box(d.sheen,x-.446,2.244,5.104,2.398,.167,.063)
  box(zinc,x+1.312,1.242,5.164,.079,.346,.153,.012)
  // Offset air inlet and field-replaceable filter cassette.
  pad(d,x+.431,2.581,2.344,2.793,3.567,4.227,.257,d.spine,.064)
  intake(d,x+.431,3.92,3.981,1.861,.443,5)
  if(!fine)return
  for(let i=0;i<7;i++)box(i===0?(d.ice?bronze:d.feature):d.lip,x-.911+i*.276,.638,5.027,.188,.502,.149,.014)
  for(let i=0;i<5;i++)box(slip,x+.431,4.241,1.726+.416*i,1.933,.051,.344)
}

// The ore and steel sidings have a travelling hoist. In other yards
// service tools are suspended from a closed light tray on the same ways.
export function gantry(d:Yard,use:number,city:boolean) {
  const {box,t,mid,fine}=d
  const ore=use===5||use===7
  const h=ore?5.802:use===6?5.04:4.466
  const a=3.718,b=city?9.35:7.48
  const z=(1.18+b)*.5
  const stripe=routes[use].paint
  for(const s of sides) {
    const x=s*a
    for(const q of [1.18,b]){
      pad(d,x,q,1.056,1.301,0,.376,.188,d.spine,.086)
      pad(d,x,q,.681,.921,.297,1.148,.133,cast,.064)
      box(d.lip,x,h*.5+.369,q,.442,h-.391,.534,.041)
      box(stripe,x,.845,q,.723,.281,.986,.046)
      if(!mid)continue
      box(ink,x,h*.5+.615,q+.272,.183,h-1.741,.081)
      t.beam(weld,[x,h-1.121,q],[x-s*1.184,h+.063,q],.239,.297,.036)
      if(fine)for(const k of sides)
        t.pipe(zinc,[x+k*.371,.308,q+.409],[x+k*.371,.453,q+.409],.072,6)
    }
    box(d.spine,x,h+.159,z,.654,.539,b+.358,.064)
    box(stripe,x,h+.434,z,.468,.137,b+.263)
    box(d.light,x-s*.283,h-.09,z,.128,.177,b-1.762)
  }
  for(const q of [1.18,b]){
    box(cast,0,h+.223,q,7.322,.473,.783,.063)
    box(d.alum,0,h+.328,q+.381,6.542,.112,.092)
  }
  if(ore||use===6){
    const c=city?b-1.555:3.218
    const x=use===7?1.727:-1.482
    box(safety,0,h+.718,c,8.113,.636,1.192,.087)
    box(ink,0,h+.665,c+.608,7.448,.225,.083)
    slab(d,[x,h+.583,1.666,1.141,.216],c-.81,c+.879,d.service,.066,d.lip)
    for(const s of sides){
      t.pipe(zinc,[x+s*.23,h+.377,c],[x+s*.23,h-.887,c],.053,8)
      box(d.lip,x+s*.72,h+.668,c+.891,.172,.481,.087)
    }
    box(cast,x,h-.81,c,.834,.372,.619,.068)
    box(stripe,x,h-1.013,c,1.453,.157,.557,.036)
    if(mid)for(const s of sides){
      box(d.lip,x+s*.596,h-1.138,c,.155,.302,.467,.033)
      box(safety,x+s*.503,h-1.293,c,.291,.119,.417,.022)
    }
  }else if(d.dry){
    // Solar shade with spaced perforated blades. Dust can blow through.
    for(let i=0;i<7;i++){
      const q=.693+i*b/6
      box(i===1?stripe:d.hull,0,h+.592,q,8.394,.214,b*.115,.048)
    }
  }else{
    pad(d,0,z,8.526,b+.769,h+.421,h+.774,.568,d.hull,.081)
    if(d.ice){
      // The heater loops run along the edge above a closed wind cheek.
      slab(returnWall(d,0,z,1),[0,2.986,b-1.356,3.133,.317],3.598,3.795,d.alum,.066)
      for(const s of sides)box(bronze,s*3.891,h+.79,z,.202,.139,b-.611)
    }else{
      box(slip,-3.92,h+.733,z,.481,.269,b-.156,.056)
      t.pipe(weld,[-4.044,.137,1.33],[-4.044,h+.805,1.33],.127,mid?12:7)
    }
    if(mid)for(let i=-2;i<=2;i++)box(d.lip,i*1.394,h+.78,z,.082,.082,b+.041)
  }
  if(!mid)return
  for(const s of sides){
    slab(d,[s*a,2.496,.714,1.159,.138],b+.138,b+.552,d.service,.043,d.alum)
    box(ink,s*a,2.496,b+.573,.483,.901,.119)
    for(let i=-1;i<=1;i++)box(i===s?jade:rib,s*a,2.497+i*.261,b+.627,.314,.151,.084,.018)
    if(fine)for(const k of sides)screw(d,s*a,2.496+k*.498,b+.551,.042)
  }
}

// A ground-school car approaches a collimator between two measured rows
// of photoeyes. Empty lanes stay readable from a pilot's orbit.
export function sightLine(d:Yard) {
  const {box,mid,t}=d
  for(const s of sides){
    const x=s*2.14
    pad(d,x,1.234,1.142,1.338,0,.448,.257,d.spine,.073)
    box(weld,x,1.987,1.273,.345,3.488,.481,.047)
    for(let i=0;i<4;i++){
      const z=4.388+i*3.263
      const u=s*(3.486-i*.127)
      box(ink,u,.112,z,.761,.224,.797,.038)
      box(safety,u,.748,z,.241,1.241,.281,.043)
      box(d.alum,u,.916,z,.253,.191,.297)
      box(cast,u,1.328,z,.461,.413,.482,.046)
      box(jade,u-s*.223,1.328,z,.088,.182,.242)
    }
    if(mid)t.beam(cast,[x,.32,.841],[x,1.141,1.662],.163,.181,.036)
  }
  slab(d,[0,2.31,5.682,3.182,.356],1.353,1.729,shade,.072,d.lip)
  for(const s of sides)for(const k of sides){
    box(frost,s*1.147,2.319+k*1.05,1.771,1.583,.173,.121)
    box(frost,s*2.03,2.319+k*.746,1.768,.175,.746,.132)
  }
  t.band(d.feature,[0,2.31,1.762],-.072,.112,.917,.761,.029,mid?32:12,[[0,0,1],[1,0,0],[0,1,0]])
  box(lamp,0,2.31,1.767,1.124,.107,.117)
  box(lamp,0,2.31,1.793,.107,1.124,.146)
  box(slip,0,4.007,1.665,5.459,.328,1.501,.079)
}
