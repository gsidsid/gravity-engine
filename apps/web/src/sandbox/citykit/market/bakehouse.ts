import { type V, type Coating, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, upright, sides, coal, steel } from './craft.ts'
import { type Bay, type Point, arch, bow, clothRoof, endWall, plank, workshopDeck } from './architecture.ts'
import { aged, ash, bolt, brass, iron, label, noise, scuffs, vent } from './fabrication.ts'
import { letters } from './signs.ts'
import { cutout, downpipe, extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, power, runoff, scale, tar, west } from './salvage.ts'
import { strand } from './tailor.ts'

const slate=metal.grit(0x333738),pine=metal.grit(0x483f35),oak=metal.grit(0x382e27)
const mortar=metal.grit(0x534c47),stone=metal.grit(0x655d51)
const copper=metal.satin(0x654837), limestone=metal.grit(0x877562)
const ochre=metal.grit(0x6f503c),brick=metal.grit(0x593b2e)
const shell=metal.ceramic(0x979e9c)

// A full stone return is only needed on the firebox side. Dressed quoins
// meet a staggered bond on the outside of the wall.
function courses(b:Bench,x:number,low:number,z:number,d:number,height:number,stock:Coating){
  const {g,fine}=b
  g.box(aged(mortar,.779),[x,low+height/2,z],[d<.6?.209:.196,height,d],.017)
  const rows=fine?Math.ceil(height/.188):Math.ceil(height/.398),pitch=height/rows
  for(let j=0;j<rows;j++){
    const columns=Math.max(1,Math.round(d/(fine?.397:.749)))
    for(let i=0;i<columns;i++){
      const span=d/columns
      const p=span*(i-(columns-1)/2)
      const n=noise(i+37.04*j)
      const thick=.228+n*.022
      const h=low+pitch*(j+.5)
      g.box(aged(stock,.757+.221*n+.087*Math.sin(j*.218)),[x,h,z+p],
        [thick,pitch-.009,span-.008],fine?.018:0)
      if(fine&&n>.629){
        const side=Math.sign(x)
        runoff(b,[x+side*thick/2,h+pitch*.36,z+p],[side,0,0],span*.716,pitch*.747,aged(stock,.522),28+n*7,6)
      }
    }
  }
}

// The masonry fire wall is all that survives of the old bakery. A welded
// carriage now carries the extraction plant above the public opening.
function alpine(b:Bench,{u,front:f,back:r}:Bay){
  const {g,m,fine,tube}=b
  const plate=aged(m.panel,.673),primer=metal.enamel(0x763927)
  courses(b,-u,.084,-.147,2.946,1.018,stone)
  courses(b,u,.0874,r+.508,1.042,2.751,stone)
  courses(b,u,.091,.657,1.327,.828,stone)
  for(const s of sides){
    const x=u*s
    g.box(slate,[x,1.542,f-.186],[.237,2.829,.246],.022)
    courses(b,x,.082,f-.186,.347,.582,stone)
    g.box(iron,[x,.622,f-.186],[.254,.169,.264],.018)
    g.box(plate,[x,2.812,-.016],[.227,.224,3.351],.021)
    plank(b,iron,[x,1.992],[s*1.537,2.709],f-.183,.133,.167,.014)
    g.box(primer,[x,1.588,f-.068],[.158,1.724,.027],.005)
    for(const v of [.792,2.071,2.398])bolt(b,[x,v,f-.055],.045)
    scuffs(b,[x-.031,.774,f-.0545],Y,Z,1.441,.017,7,pewter,11)
    g.box(mill,[x,1.031,-.106],[.292,.149,2.983],.018)
  }
  g.box(slate,[-u,1.934,-.145],[.183,1.778,2.949],.013)
  for(let j=0;j<7;j++){
    const z=-1.411+j*.421
    const panel=aged(j===2?iron:plate,.789+.32*noise(31+j))
    g.box(panel,[-u-.099,1.933,z],[.051,1.693,.413],.011)
    g.box(mill,[-u-.123,1.935,z-.161],[.055,1.682,.037],.007)
    runoff(b,[-u-.1245,2.667,z],west,.336,1.227,tar,14+7*j,8)
  }
  patch(b,[-u-.1465,1.717,-.418],west,.841,.516,oxide)
  g.box(m.glass,[u,1.782,.362],[.062,1.826,2.031],.017)
  for(let i=0;i<5;i++)g.box(slate,[u,1.805,-.625+i*.51],[.117,1.812,.049],.009)
  for(const h of [1.013,2.034,2.655])g.box(iron,[u,h,.365],[.142,.063,2.112],.009)
  mesh(b,[u+.067,1.824,.128],X,1.421,1.468,.134)
  // Folded snow deck. A box gutter drains the shallow land to the left,
  // with a raised, back-sloped intake and a corrugated return on the right.
  const fold:Point[]=[[-2.373,3.039],[-1.037,3.107],[-.718,3.527],[1.717,3.527],[2.378,3.091]]
  for(const z of [r+.028,f-.327]){
    endWall(b,plate,[[-2.298,2.713],[2.313,2.713],[2.313,3.106],[-2.298,3.022]],z,.131)
    endWall(b,slate,[[-1.123,3.007],[2.312,3.007],[2.312,3.118],[1.709,3.521],[-.713,3.521]],z-.022,.126)
  }
  arch(b,slate,fold,(f+r)/2,.107,f-r+.165)
  arch(b,iron,[[-2.39,3.038],...fold.slice(1,-1),[2.395,3.08]],f+.067,.147,.092)
  for(let j=0;j<(fine?9:4);j++){
    const z=r+(j+.5)*(f-r)/(fine?9:4)
    arch(b,aged(haze,.774),fold.map(([x,y])=>[x,y+.053]),z,.048,.069)
  }
  for(const s of sides){
    g.box(mill,[2.311*s,2.924,.018],[.233,.238,3.438],.022)
    g.box(iron,[2.396*s,3.022,.017],[.106,.083,3.452],.011)
  }
  g.box(tar,[-1.511,2.911,f-.183],[1.496,.973,.454],.04)
  g.box(plate,[-1.521,2.917,f-.069],[1.437,.904,.317],.018)
  g.box(primer,[-1.498,3.363,f-.038],[1.497,.093,.337],.012)
  extract(b,[-1.736,2.916,f-.035],.344)
  vent(b,[-1.051,2.942,f+.077],.382,.562,pewter,7)
  label(b,[-1.064,2.555,f+.0895],.349,.082,'K17',tar,linen,true)
  runoff(b,[-1.691,3.306,f+.0895],Z,.944,.657,tar,28,19)
  // The battered menu box rides on exchangeable steel cleats beneath a
  // louvred inlet. The backlit letters remain visible under the drip edge.
  g.box(mill,[0,2.762,f-.194],[4.592,.334,.281],.026)
  vent(b,[.568,3.237,f-.219],2.179,.354,iron,4)
  for(const x of [-.421,1.536]){
    g.box(iron,[x,2.766,f-.114],[.114,.691,.312],.014)
    g.box(steel,[x,2.956,f+.028],[.068,.222,.069],.011)
  }
  g.box(tar,[.623,2.576,f-.022],[2.703,.634,.233],.041)
  g.box(aged(primer,.916),[.626,2.584,f+.089],[2.611,.564,.031],.012)
  g.box(slate,[.433,2.586,f+.102],[2.166,.483,.026],.008)
  letters(b,'EMBER',[.419,2.591,f+.123],.337,m.glow)
  label(b,[1.722,2.639,f+.1045],.347,.147,'HOT',tar,linen)
  label(b,[1.722,2.458,f+.1045],.323,.101,'04',linen,tar,true)
  for(const x of [-.573,1.415])bolt(b,[x,2.58,f+.115],.033)
  scuffs(b,[-.599,2.377,f+.115],X,Z,1.971,.024,34,pewter,17)
  runoff(b,[.401,2.791,f+.115],Z,1.989,.251,tar,34,27)
  harness(b,[-1.977,2.589,f-.163],[-.547,2.647,f-.024],.391,power,3)
  harness(b,[1.337,3.216,f-.174],[2.189,2.742,f-.171],.304,power,2)
  cutout(b,[-2.039,1.882,f-.142],.479,.617,'K17',aged(haze,.742))
  downpipe(b,-2.371,.811,.242,3.019,.087)
  tube(mill,[[-2.287,.668,.172],[-2.37,.668,.172],[-2.37,.668,.776]],.041,.062)
  tube(power,[[-2.268,2.663,.778],[-2.268,2.663,1.435],[-2.111,2.663,1.435],[-2.111,2.129,1.435]],.024,.068)
  // A pair of condenser returns cross the roof saddle in stepped clamps.
  for(const [j,z] of [-.479,.039].entries()){
    const y=3.898-j*.112
    tube(j?oxide:pewter,[[-1.389,3.114,z+.748],[-1.389,y,z+.748],[1.228,y,z+.748],[1.228,3.504,z+.748]],j?.089:.119,.242)
    for(const x of [-.523,.279,.994]){
      g.box(mill,[x,(y+3.526)/2,z+.748],[.066,y-3.534,.163],.012)
      g.pipe(tar,[x-.037,y,z+.748],[x+.037,y,z+.748],j?.102:.133,b.n)
    }
  }
}
function polar(b:Bench,{u,front:f,back:r}:Bay){
  const {g,m,n,tube,fine}=b
  const arc:Point[]=[[-u,.134],...bow(0,2.214,u,1.599,fine?26:14),[u,.134]]
  const depth=f-r
  arch(b,shell,arc,(f+r)*.5,.183,depth-.128)
  // A pressure arch over centrifuge insulation. Raised strakes transfer
  // snow loads to independent frost shoes on both sides of the opening.
  const rib=(y:number):Point[]=>[[-u,y],...arc.slice(1,-1),[u,y]]
  for(const j of [0,.37,.762,1]){
    const z=r+.078+j*(depth-.108)
    arch(b,j===1?m.inlay:iron,rib(.161),z,.274,.147)
    arch(b,m.trim,rib(.187),z+.074,.222,.031)
  }
  for(const s of sides){
    const x=s*u
    g.box(m.inlay,[x,.246,-.015],[.389,.331,3.251],.048)
    g.box(iron,[x,.398,f-.081],[.403,.48,.232],.049)
    g.box(shell,[x,.908,f+.006],[.277,.944,.155],.044)
    tube(m.trim,[[x,.739,r+.124],[x+s*.155,.739,r+.124],[x+s*.155,.739,f-.159],[x,.739,f-.159]],.039,.072)
    tube(iron,[[x,1.189,r+.164],[x+s*.134,1.189,r+.164],[x+s*.134,1.189,f-.183],[x,1.189,f-.183]],.031,.062)
    for(let j=0;j<6;j++){
      const z=r+.247+j*.516
      g.box(m.accent,[x+s*.115,.752,z],[.144,.114,.056],.016)
      if(fine)bolt(b,[x+s*.187,.752,z],.036,[s,0,0])
    }
    for(const y of [.601,1.103]){
      g.box(ash,[x,y,f+.076],[.201,.118,.034],.013)
      g.box(m.glow,[x,y,f+.094],[.157,.024,.011])
    }
  }
  for(const s of sides)endWall(b,m.frame,[[-2.082,2.63],[2.082,2.63],...bow(0,2.67,2.082,1.045,12).reverse()],s>0?f-.22:r+.161,.094)
  // Heat curtain above a rising shutter. Short heater channels follow
  // the curve, with a removable service cassette in the centre.
  arch(b,m.inlay,bow(0,2.532,2.194,.438,16),f-.092,.19,.216)
  g.box(shell,[0,2.657,f-.091],[4.247,.257,.233],.057)
  g.box(m.frame,[0,2.643,f+.024],[3.719,.147,.057],.015)
  for(let j=0;j<9;j++)g.box(m.glow,[(j-4)*.399,2.631,f+.052],[.333,.033,.012])
  g.box(m.inlay,[0,3.257,f-.167],[2.112,.468,.301],.093)
  g.box(coal,[0,3.259,f-.013],[1.814,.386,.047],.016)
  letters(b,'EMBER',[-.14,3.26,f+.015],.221,m.glow)
  label(b,[.658,3.262,f+.0105],.286,.122,'05',tar,linen)
  // A failed freezer recirculator has been bypassed by an insulated
  // return line on the public face. Scale and soot lie below the vent.
  for(const s of sides){
    const x=s*u
    tube(iron,[[x,1.941,f-.088],[x,1.941,f+.038],[x,2.39,f+.038],[x-s*.471,2.858,f+.038],[x-s*.824,2.858,f+.038],[x-s*.824,2.858,f-.216]],.041,.103)
    const y=.247
    runoff(b,[x,.572,f+.035],Z,.291,.273,aged(iron,.688),58,10)
    g.box(iron,[x,y,f+.033],[.306,.25,.056],.018)
    g.box(aged(pewter,1.21),[x,y,f+.059],[.287,.216,.018],.008)
    scuffs(b,[x-.118,.284,f+.068],X,Z,.231,.024,68,oxide,11)
  }
  cutout(b,[-u,1.525,f-.124],.436,.561,'HT2',iron)
  harness(b,[-u,1.786,f-.041],[-1.903,2.627,f-.053],.123,power,2)
  mesh(b,[u+.092,1.821,-1.037],X,.912,1.084,.141)
  patch(b,[-u-.092,1.611,.141],west,.709,.857,aged(shell,.591))
  runoff(b,[-.178,3.421,f+.0105],Z,1.308,.28,tar,91,16)
  runoff(b,[.072,2.747,f+.0255],Z,3.516,.226,haze,41,32)
  if(fine)for(const s of sides){
    label(b,[s*.739,2.65,f+.053],.204,.069,'HEAT',m.accent,m.seam)
    g.pipe(m.trim,[s*1.374,3.129,f-.266],[s*1.374,3.129,f-.048],.178,n)
    g.pipe(m.glass,[s*1.374,3.129,f-.062],[s*1.374,3.129,f-.038],.127,n)
  }
}

function dry(b:Bench,{u,front:f,back:r}:Bay){
  const {g,m,n,fine}=b
  // Earthen cellar and evaporative windcatcher. The sides are open
  // between the buttresses so air can escape below the canopy.
  for(const s of sides)for(const z of [r+.258,f-.202]){
    const x=u*s
    g.loft(ochre,[[.071,.228,.216,.043],[.347,.229,.218,.044],[2.594,.149,.131,.021],[2.789,.184,.174,.034]],[x,0,z],upright)
    g.box(aged(brick,1.061),[x,.357,z],[.446,.116,.478],.028)
    g.box(cedar,[x,2.727,z],[.397,.134,.428],.018)
    g.box(m.inlay,[x,1.893,z+.168],[.113,.561,.043],.012)
    if(fine)for(let j=0;j<4;j++)g.box(aged(limestone,.903),[x,1.725+j*.099,z+.192],[.061,.021,.017])
  }
  for(const s of sides){
    const x=s*u
    g.box(ochre,[x,.529,-.151],[.247,.881,2.798],.037)
    g.box(copper,[x,.997,-.141],[.296,.092,2.767],.023)
    g.box(oak,[x,2.786,-.013],[.231,.133,3.187],.023)
    for(let i=0;i<9;i++){
      const z=r+.537+i*.268
      g.beam(cedar,[x,1.039,z],[x,2.734,z+.168],.047,.132)
    }
  }
  g.box(ochre,[0,2.899,-.232],[4.686,.213,2.911],.052)
  g.box(brick,[0,3.025,-.241],[4.763,.093,2.974],.022)
  g.box(ochre,[1.433,3.423,-.953],[1.117,.964,1.063],.046)
  for(const s of sides){
    const x=1.433+s*.502
    g.box(cedar,[x,3.957,-.954],[.137,.811,1.039],.023)
    g.box(iron,[x+s*.068,3.847,-.926],[.066,.559,.767],.023)
    for(let j=0;j<5;j++)g.box(limestone,[x+s*.104,3.643+j*.098,-.927],[.067,.044,.759],.007)
  }
  g.box(m.seam,[1.433,3.861,-.879],[.934,.738,1.001],.014)
  for(let i=0;i<6;i++)g.beam(aged(limestone,.858),[.924,3.625+i*.108,-.369],[1.942,3.625+i*.108,-.369],.051,.149,.009)
  g.box(ochre,[1.433,4.299,-.93],[1.236,.168,1.206],.038)
  g.box(limestone,[1.433,4.38,-.931],[1.31,.067,1.286],.016)
  const fly=(a:number,t:number):V=>[(a-.5)*4.724,
    (1-t)*(3.076+.077*Math.cos(Math.PI*a))+t*(3.349-.691*a-.297*Math.sin(Math.PI*a))-.154*Math.sin(Math.PI*t),.342+(f-.268)*t]
  clothRoof(b,fly,aged(m.inlay,.829),cedar,brass,18)
  for(const s of sides){
    const edge=fly(s>0?1:0,1)
    g.pipe(pine,[u*s,2.328,f-.209],edge,.041,n)
    g.pipe(iron,[u*s,2.622,f-.172],[u*s,edge[1]+.044,f-.068],.016,n)
  }
  for(let i=0;i<12;i++){
    const a=fly((i+.5)/12,1)
    const len=.081+.076*noise(i+.061)
    g.box(i%3===0?aged(brick,.823):aged(ochre,.694),[a[0],a[1]-len/2,a[2]],[.352,len+.036,.021],.007)
  }
  g.box(oak,[-1.067,2.536,f-.141],[1.962,.373,.102],.043)
  for(const x of [-1.758,-.379]){
    g.pipe(iron,[x,2.598,f-.138],[x,2.819,.992],.022,8)
  }
  letters(b,'EMBER',[-1.259,2.535,f-.086],.202,aged(linen,1.469))
  label(b,[-.409,2.516,f-.09],.302,.102,'N9',tar,linen)
  mesh(b,[1.432,3.925,-.318],Z,1.081,.721,.126)
  mesh(b,[-u-.078,1.822,-.416],west,1.589,1.371,.135)
  cutout(b,[2.019,1.488,1.413],.547,.732,'BUS',oxide)
  harness(b,[2.067,1.803,1.492],[1.91,2.757,1.008],.139,power,3)
  harness(b,[-2.227,2.629,1.564],[-1.235,2.833,1.212],.442,power,2)
  downpipe(b,-2.374,-.312,.187,2.768,.061)
  patch(b,[u+.124,.461,.194],X,.941,.586,aged(scale,.712))
  runoff(b,[1.431,3.557,-.4215],Z,.949,.395,oxide,45,21)
  runoff(b,[-1.401,2.676,f-.09],Z,1.027,.242,tar,54,16)
  if(fine)strand(b,m.trim,[[-u,2.438,f-.084],[-1.733,2.519,f-.132],[-1.341,2.792,1.157]],.009,7)
}
const cedar=metal.grit(0x624233)
export function bakehouse(b:Bench,p:Bay){
  workshopDeck(b,b.theme==='ice'?{...p,u:p.u-.179}:p)
  if(b.theme==='alpine')alpine(b,p)
  else if(b.theme==='ice')polar(b,p)
  else dry(b,p)
}
