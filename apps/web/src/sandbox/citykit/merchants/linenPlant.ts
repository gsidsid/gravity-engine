import { formedTube, metal } from '../../port/metalwork'
import type { Axes, Coating } from '../../vessel/geometry'
import { type Bay, shelf } from '../tenants/returnsJoinery'
import { linen, pair, seal, soot, zinc } from '../tenants/workbench'
import { recuperator } from '../tenants/returnsLinen'

const copper=metal.turned(0xb27145),brass=metal.satin(0x966439),nickel=metal.turned(0x939d9b)
const wet=metal.enamel(0x28434a),green=metal.ceramic(0x3f675d),frost=metal.ceramic(0x9caeac)
const cayenne=metal.enamel(0xad5038),paprika=metal.grit(0x8f4b38),rail=metal.carbon(0x36494d)
const slat=metal.grit(0x68462e),oak=metal.grit(0x89603c),amber=metal.optic(0xa37840)
const aqua=metal.optic(0x5a987d),cream=metal.grit(0xbbb298)
const vertical:Axes=[[0,1,0],[1,0,0],[0,0,-1]]

// Sight glass with real ferrules, a float and separate inlet scale. The
// stem runs through the casing. Both shutoffs overlap the tank wall.
function stem(b:Bay,x:number,y:number,z:number,h:number,fill:number){
  const {box,at,t,lod,fine}=b
  box(seal,x,y+h*.5,z,.099,h,.036)
  box(copper,x,y+h*.5,z+.016,.031,h-.017,.019)
  box(b.ice?aqua:amber,x,y+h*fill*.5,z+.026,.018,h*fill-.013,.01)
  if(!lod)return
  for(const j of [0,1]){
    const v=y+j*(h-.061)
    t.pipe(nickel,at(x,v-.008,z+.018),at(x,v+.066,z+.018),.031,fine?10:7)
  }
  box(linen,x,y+h*fill,z+.033,.031,.032,.012)
  if(fine)for(let j=1;j<12;j++)box(zinc,x+.034,y+j*h/12,z+.018,j%3?.013:.03,.008,.006)
}

function cylinder(b:Bay,x:number,y:number,h:number,coat:Coating,fill:number){
  const {t,at,box,lod,fine,bolt}=b
  const n=fine?19:lod?12:8
  t.turn(coat,at(x,y,.17),[[-.005,0],[-.005,.124],[.036,.153],[h-.138,.153],
    [h-.089,.141],[h-.034,.073],[h,.073],[h,0]],n,vertical)
  for(const a of [.057,h-.207]){
    t.pipe(nickel,at(x,y+a,.17),at(x,y+a+.045,.17),.157,n)
    if(lod){
      box(rail,x,y+a+.018,.32,.088,.056,.039)
      bolt(x,y+a+.016,.3395,.01)
    }
  }
  stem(b,x,y+.159,.315,h-.421,fill)
  t.pipe(rail,at(x,y+h-.018,.17),at(x,y+h+.059,.17),.094,n)
}

// The hillside bath uses a pair of independently heated cedar tanks.
// A low copper equaliser links the supply to the shower side return.
function cedar(b:Bay){
  const {x,base,w,top,box,t,lod,fine,at}=b
  const y=base+.189,v=top-.409,h=v-y
  const size=(w-.032)/10
  for(let j=0;j<10;j++)box((j*7)%3?slat:oak,x+size*(j-4.5),y+h*.5,.012,size-.013,h+.31,.059)
  shelf(b,y)
  box(rail,x,top-.132,.143,w-.086,.214,.311)
  box(green,x,top-.151,.285,w-.168,.158,.066)
  for(const s of pair){
    const a=x+s*.269
    const diff=s>0?.291:0
    cylinder(b,a,y,h-diff,s===1?copper:green,s>0?.66:.45)
    t.pipe(copper,at(a,v-diff+.024,.17),at(a,top-.138,.17),.044,fine?12:7)
    if(lod){
      t.pipe(brass,at(a,v-diff+.067,.17),at(a,v-diff+.136,.17),.08,8)
      box(cream,a,top-.171,.318,.19,.049,.008)
    }
  }
  t.pipe(brass,at(x-.286,y+.297,.105),at(x+.284,y+.297,.105),.031,lod?9:6)
  t.pipe(nickel,at(x,y+.295,.089),at(x,y+.295,.312),.057,lod?12:6)
  t.pipe(cayenne,at(x,y+.295,.296),at(x,y+.295,.345),.104,lod?12:7)
  if(fine)for(let j=-1;j<=1;j++)box(rail,x+.037*j,y+.293,.346,.012,.091,.011)
}

// Kivi. Hot water flashes in a vertical return bank above a heavy,
// shallow accumulator. An open shelf of heat stones stays behind glass.
function immersion(b:Bay){
  const {x,w,top,base,box,pan,at,t,lod,fine,bolt}=b
  const v=base+.152,h=top-.257,n=fine?12:lod?9:6
  shelf(b,v)
  pan(wet,x,v+.282,.127,w-.091,.569,.272,.051)
  pan(frost,x,v+.281,.261,w-.175,.478,.071,.034)
  box(soot,x,v+.257,.295,w-.294,.282,.036)
  const a=x-w*.277
  cylinder(b,a,v+.542,h-v-.711,frost,.594)
  t.pipe(copper,at(a,h-.143,.17),at(a,h+.091,.17),.041,n)
  const u=x+.199
  box(rail,u,h-.66,.049,.581,1.321,.116)
  for(let j=0;j<4;j++){
    const p=h-.148-.288*j
    formedTube(t,j===1?copper:nickel,[at(u-.197,p+.093,.089),at(u-.197,p+.093,.248),
      at(u+.197,p+.093,.248),at(u+.197,p-.087,.248),at(u-.197,p-.087,.248),
      at(u-.197,p-.087,.089)],.031,.056,n)
    if(lod){
      box(zinc,u,p,.176,.087,.274,.143)
      box(green,u,p+.007,.261,.072,.226,.056)
      bolt(u,p+.013,.289,.013)
    }
  }
  box(green,x,h+.067,.112,w-.07,.198,.273)
  for(const s of pair)box(zinc,u+.173*s,h+.074,.24,.091,.071,.023)
  for(let i=-2;i<=2;i++){
    const a=x+.142*i,vary=Math.sin(.72*i)
    pan(i%2?zinc:rail,a,v+.218+.019*vary,.311+.009*vary,.164,.126+.017*vary,.062,.041)
    if(lod)pan(i%2?rail:zinc,a-.028,v+.311+.018*vary,.302-.007*vary,.133,.109,.068,.029)
  }
  box(copper,x,v+.108,.325,w-.239,.033,.049)
}

// Tala. The service side of a two-pass water recycler. A replaceable
// mineral cartridge and a sediment trap precede the clean-water buffer.
function recovery(b:Bay){
  const {x,base,top,w,pan,box,t,view,at,lod,fine,bolt}=b
  const y=base+.103,u=x-.289,v=top-.255,z=y+1.031,n=fine?16:lod?10:7
  shelf(b,y)
  cylinder(b,u,y,v-y-.138,paprika,.823)
  t.pipe(brass,at(u,v-.11,.169),at(u,v+.063,.169),.058,n)
  pan(wet,x+.142,y+.458,.077,.471,.924,.174,.035)
  pan(slat,x+.133,y+.488,.181,.384,.789,.167,.051)
  const a=x+.183
  pan(cayenne,a,z-.24,.252,.493,.194,.081,.019)
  for(let j=0;j<3;j++){
    const q=x+.01+.167*j,k=z-.358
    t.pipe(j===2?brass:cream,at(q,k-.442,.212),at(q,k,.212),.072,n)
    t.pipe(rail,at(q,k-.065,.212),at(q,k+.052,.212),.08,n)
    if(lod){
      t.pipe(nickel,at(q,k-.451,.212),at(q,k-.374,.212),.076,n)
      box(j===0?amber:j===1?aqua:zinc,q,z-.246,.293,.084,.034,.016)
      if(fine)bolt(q,z-.186,.2925,.009)
    }
  }
  const p=v-.439
  pan(rail,a,p,.116,.523,.588,.244,.07)
  t.turn(copper,at(a,p,.226),[[0,0],[0,.209],[.045,.209],[.083,.182],[.083,0]],n,view)
  t.pipe(zinc,at(a,p,.292),at(a,p,.326),.133,n)
  t.pipe(ironHub,at(a,p,.317),at(a,p,.349),.079,6)
  pan(slat,x,v+.039,.119,w-.048,.21,.259,.034)
  for(const d of pair){
    const c=a+.176*d
    t.pipe(d===1?brass:zinc,at(c,z-.204,.127),at(c,v+.023,.127),.046,n)
  }
  if(lod)for(let i=0;i<8;i++)box(soot,x+.106*(i-3.5),v+.026,.25,.069,.096,.018)
}
const ironHub=metal.carbon(0x352724)

export function bathPlant(b:Bay){
  if(b.ice)immersion(b)
  else if(b.dry)recovery(b)
  else cedar(b)
}

// Range retains its existing bolted steam recovery shutter. Add a
// service lever over the pivot, and a different latch on either jaw.
function drum(b:Bay){
  recuperator(b)
  const {x,t,at,box,lod,fine,bolt}=b
  const u=x-.147,y=1.648,n=fine?16:9
  box(seal,u,y-.199,.318,.094,.218,.058)
  t.pipe(brass,at(u,y+.226,.297),at(u,y+.226,.349),.081,n)
  t.pipe(rail,at(u,y+.226,.331),at(u,y+.226,.363),.053,6)
  if(!lod)return
  box(wet,u+.407,y+.033,.298,.084,.043,.019)
  box(aqua,u+.409,y+.034,.309,.051,.012,.009)
  box(cayenne,u-.413,y+.029,.307,.036,.134,.034)
  for(const s of pair)bolt(u+.412*s,y-.081,.303,.009)
}

// Yrsa uses a hydraulic linen press. Both chromed rams enter the
// stationary lintel and terminate in separate ram feet. A flexible
// line feeds the rising platen. The front throat is clear for loading.
function platen(b:Bay){
  const {x,base,top,w,t,lod,fine,box,at,pan,bolt}=b
  const y=base+.118,h=top-.161,k=y+.59,n=fine?16:lod?10:6
  shelf(b,y)
  pan(rail,x,y+.199,.145,w-.103,.402,.323,.07)
  pan(frost,x,y+.252,.309,w-.239,.232,.06,.046)
  box(soot,x-.204,y+.244,.337,.614,.114,.033)
  box(aqua,x-.269,y+.248,.354,.218,.039,.015)
  for(const s of pair){
    const a=x+.627*s
    box(wet,a,(y+h)*.5,.082,.141,h-y,.189)
    box(zinc,a,k+.056,.151,.183,.423,.223)
    const u=x+.383*s
    t.pipe(nickel,at(u,k+.364,.173),at(u,h-.052,.173),.063,n)
    t.pipe(frost,at(u,h-.393,.173),at(u,h+.039,.173),.117,n)
    t.pipe(brass,at(u,h-.401,.173),at(u,h-.341,.173),.124,n)
    t.pipe(wet,at(u,k+.291,.173),at(u,k+.454,.173),.108,n)
    t.pipe(rail,at(x+.457+.102*s,y+.249,.325),at(x+.457+.102*s,y+.249,.368),.059,n)
  }
  box(nickel,x,y+.449,.151,w-.132,.143,.317)
  box(soot,x,y+.524,.152,w-.238,.068,.314)
  box(cream,x-.091,k-.029,.212,w-.689,.068,.171)
  pan(wet,x,k+.247,.128,w-.162,.203,.264,.035)
  box(nickel,x,k+.124,.166,w-.227,.073,.29)
  pan(frost,x,h,.107,w-.054,.286,.251,.043)
  box(rail,x,h-.069,.229,w-.173,.082,.045)
  box(tether,x,h-.065,.254,w-.629,.031,.032)
  // The two loops are different lengths so hydraulic supply and exhaust
  // can reach full stroke without sharing a clip.
  for(const s of pair){
    const u=x+.383*s,v=x+.698*s,z=.248+.029*s
    formedTube(t,s===1?copper:seal,[at(u,h-.198,z),at(v,h-.198,z),
      at(v,k+.256,z),at(x+.59*s,k+.256,z),at(x+.59*s,k+.256,.132)],.023,.048,lod?9:6)
    if(lod){
      box(rail,u,h-.276,.28,.137,.094,.034)
      bolt(u,h-.261,.297,.013)
      box(s===1?cayenne:aqua,x+.457+.102*s,y+.25,.366,.067,.025,.01)
      bolt(x+.581*s,h+.059,.2325,.016)
    }
  }
  if(fine)for(let j=-4;j<=4;j++)box(soot,x-.188+j*.051,y+.211,.354,.018,.014,.01)
}
const tether=metal.cord(0x3b312d)

// Copper uses a closed water reclamation drum with a tilted dust trap,
// replaceable coarse strainer and a removable sand can on the cleanout.
function separator(b:Bay){
  const {x,w,base,top,lod,fine,t,at,box,view,pan,bolt}=b
  const y=base+.109,h=top-.228,u=x+.434,v=y+.641,n=fine?18:lod?11:7
  shelf(b,y)
  pan(slat,x,y+.144,.139,w-.179,.297,.291,.044)
  box(rail,x-.23,y+.167,.267,.603,.133,.084)
  box(cream,x-.25,y+.169,.308,.449,.069,.012)
  cylinder(b,u,y+.204,h-y-.422,copper,.48)
  t.pipe(brass,at(u,h-.193,.17),at(u,h+.039,.17),.048,n)
  pan(rail,x-.264,y+.814,.103,.872,1.254,.239,.068)
  pan(paprika,x-.264,v+.296,.215,.747,.904,.132,.046)
  const c=x-.256
  for(const s of pair)box(copper,c+.318*s,v+.342,.264,.044,.921,.062)
  for(let i=0;i<(lod?9:5);i++){
    const d=v+.117+i*(lod?.072:.133)
    box(soot,c,d,.278,.532,.038,.014)
    const p=(a:number,dy:number,z:number)=>at(c+a,d+dy,z)
    t.face([p(-.274,.029,.267),p(.274,.029,.267),p(.274,-.014,.325),p(-.274,-.014,.325)],
      i===0?copper:zinc,[0,.71,-.71])
  }
  t.turn(nickel,at(c,v-.092,.277),[[0,0],[0,.158],[.058,.136],[.058,0]],n,view)
  t.pipe(seal,at(c,v-.092,.312),at(c,v-.092,.349),.073,n)
  box(ochre,c,v-.092,.341,.192,.041,.044)
  pan(rail,x,h+.019,.108,w-.103,.286,.264,.059)
  box(brass,x,h+.026,.24,w-.228,.119,.037)
  if(lod){
    for(const s of pair){
      const a=c+.307*s
      bolt(a,v+.309,.295,.013)
      box(ironHub,x+.538*s,h+.041,.261,.107,.057,.024)
    }
    b.wear(x,h+.062,.2585,.842,.047,5,3)
  }
}
const ochre=metal.enamel(0xb58537)

export function pressPlant(b:Bay){
  if(b.ice)platen(b)
  else if(b.dry)separator(b)
  else drum(b)
}
