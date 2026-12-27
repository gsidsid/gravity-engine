import { asset } from '../asset.ts'
import { type V, type Coating, Z, X, Y, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, bench, upright, sides, reed, tin, coal, steel } from './craft.ts'
import { booth, counter, counterTop, floor } from './booth.ts'
import { pendant } from './structure.ts'
import { loaf, basket, mixer, pantry, packet, urn, tongs, flourBag } from './bakery.ts'
import { orderRail, register, serviceBin, queueNumber, handwheel } from './orders.ts'
import { aged, noise, label, brass, blueing, bolt, boltSet, ash, nickel, foil, iron, latch, kilnRed, plate, scuffs } from './fabrication.ts'
import { letters } from './signs.ts'
import { mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { breadStand } from './breadStand.ts'
import { polarPass } from './thermalPass.ts'
import { strand, cubic } from './tailor.ts'

const firebrick=metal.grit(0x6a4233), refractory=metal.grit(0x8b664a)
const charcoal=metal.grit(0x302e2b), mortar=metal.grit(0x504239)
const ember=metal.optic(0xb2401c), copper=metal.satin(0x604636), granite=metal.grit(0x66645d)
const glow=metal.optic(0xf68b39), flour=metal.grit(0xd1c4aa)

function stone({g}:Bench,[x,y,z]:V,a:number,b:number,inside:number,outside:number,
  depth:number,front:Coating,bore:Coating){
  const p=(angle:number,r:number,d:number):V=>[x+r*Math.cos(angle),y+r*Math.sin(angle),z+d]
  const edge=(d:number):V[]=>[p(a,inside,d),p(a,outside,d),p(b,outside,d),p(b,inside,d)]
  const face=edge(0),back=edge(-depth)
  g.face(face,front,Z)
  g.face(back,mortar,[0,0,-1])
  const mid=(a+b)/2
  const hints:V[]=[[Math.sin(a),-Math.cos(a),0],[Math.cos(mid),Math.sin(mid),0],[-Math.sin(b),Math.cos(b),0],[-Math.cos(mid),-Math.sin(mid),0]]
  for(let j=0;j<4;j++)g.face([face[j],face[(j+1)%4],back[(j+1)%4],back[j]],j===3?bore:mortar,hints[j])
}

// A genuine projecting arch. The intrados is lined in dark refractory
// brick, with independent cap stones, a second course and a deeper keystone.
function arch(b:Bench,[x,y,z]:V){
  const {fine,g}=b
  const count=fine?17:9
  for(let i=0;i<count;i++){
    const a=i*Math.PI/count,c=(i+1)*Math.PI/count
    const skin=i===(count-1)/2?refractory:aged(firebrick,.767+noise(i+5.17)*.429)
    stone(b,[x,y,z-.028],a,c,.454,.687,1.198-.003*i,mortar,aged(charcoal,1.122+.483*Math.sin(i*1.056)))
    stone(b,[x,y,z+.009*noise(i+.9)],a+.0032,c-.0032,.448,i===(count-1)/2?.723:.67,.247,skin,aged(skin,.61))
    if(fine){
      stone(b,[x,y,z+.017+noise(i+1.3)*.003],a+.0041,c-.0041,.471,.501,.049,aged(skin,1.131),ash)
      const angle=(a+c)*.5
      g.pipe(iron,[x+.625*Math.cos(angle),y+.625*Math.sin(angle),z-.029],[x+.625*Math.cos(angle),y+.625*Math.sin(angle),z+.016],.008,7)
    }
  }
  if(fine){
    const band=Array.from({length:43},(_,i):V=>{
      const a=i*Math.PI/42
      return [x+.681*Math.cos(a),y+.681*Math.sin(a),z-.032]
    })
    strand(b,copper,band,.023,9)
  }
}

function furnace(b:Bench,x:number){
  const {g,n,fine,tube}=b
  // A recessed firebox. No flat orange billboard. The refractory courses
  // and paired heating rails remain visible through an open grate.
  g.box(mortar,[x,1.316,-1.065],[1.214,.854,.162],.042)
  g.box(charcoal,[x,.993,-.483],[1.131,.094,1.217],.027)
  g.box(iron,[x,1.067,-.372],[.902,.066,1.031],.018)
  for(let row=0;row<5;row++){
    const count=row%2?5:4,w=.972/count
    for(let j=0;j<count;j++){
      const value=.68+.154*Math.sin(2.091*j+row*1.51)
      g.box(aged(refractory,value),[x+(j-(count-1)/2)*w,1.102+row*.117,-.979],[w-.009,.109,.052],fine?.005:0)
    }
  }
  for(const s of sides){
    const u=x+s*.56
    g.box(mortar,[u,1.073,-.397],[.232,.312,1.207],.008)
    for(let j=0;j<3;j++)
      g.box(aged(firebrick,1.146-.125*j),[u,.981+.102*j,.186],[.212,.096,.105],.011)
    g.pipe(iron,[x+s*.362,1.054,-.913],[x+s*.362,1.054,-.071],.019,n)
    g.pipe(ember,[x+s*.421,1.186,-.894],[x+s*.421,1.186,-.09],.024,n)
    g.box(blueing,[x+s*.682,.778,-.278],[.092,.528,1.042],.027)
  }
  for(let j=0;j<(fine?14:7);j++){
    const dx=j/(fine?13:6)-.5
    g.pipe(iron,[x+.872*dx,1.034,-.94],[x+.872*dx,1.034,.017],.014,7)
  }
  for(let i=0;i<3;i++){
    const y=1.173+i*.068
    tube(i===1?glow:ember,[[x-.391,y,-.982],[x-.391,y,-.845],[x+.387,y,-.845],[x+.387,y,-.981]],.013,.057)
  }
  for(const s of sides)g.box(iron,[x+s*.291,1.107,-.152],[.035,.051,.383],.006)
  g.box(ash,[x,1.133,-.149],[.782,.021,.429],.008)
  if(fine)for(let i=0;i<12;i++){
    const u=x+(i%6-2.5)*.126+noise(i+3)*.018
    const z=-.284+Math.floor(i/6)*.089
    g.box(i%5?charcoal:ember,[u,1.148+noise(i+4)*.01,z],[.087,.04+.018*noise(i+1),.071],.014)
  }
  const bridge=1.224
  arch(b,[x,bridge,.233])
  g.box(iron,[x,.934,-.191],[1.402,.079,1.247],.017)
  g.box(granite,[x,.979,.289],[1.431,.058,.692],.018)
  for(const s of sides){
    const u=x+s*.558
    g.box(iron,[u,1.101,.257],[.17,.25,.027],.009)
    g.box(copper,[u,1.109,.259],[.124,.198,.037],.008)
    if(fine)boltSet(b,[u,1.109,.278],.083,.123,.017)
  }
  runoff(b,[x-.12,.986,.635],Z,1.025,.01,oxide,36,27)
  scuffs(b,[x-.511,1.008,.604],X,Y,.929,.023,39,ash,21)
  b.w.lamp([x,1.258,-.482],0xff7128,1.149,-.973)
}

function collector(b:Bench,x:number){
  const {g,m,n,theme,fine}=b
  // Hand-forged sheet collector, folded seam and flue pipe with nested
  // weather collar. Each flashing runs up the side of the chimney.
  const course: Parameters<typeof g.loft>[1]=[
    [1.729,.602,.61,.118],[1.848,.571,.527,.11],[2.008,.442,.412,.102],
    [2.192,.261,.229,.071],[2.217,.225,.201,.062],
  ]
  g.loft(copper,course,[x,0,-.628],upright)
  g.band(ash,[x,0,-.628],2.142,4.19,.188,.163,.011,n*2,upright)
  for(const y of [2.247,2.641,3.84]){
    g.band(nickel,[x,0,-.628],y,y+.047,.205,.183,.005,n,upright)
    g.box(iron,[x,y+.023,-.425],[.117,.044,.035],.004)
    if(fine)bolt(b,[x,y+.023,-.407],.019)
  }
  if(theme==='alpine'){
    g.box(mortar,[x,3.476,-.628],[.511,.839,.501],.018)
    for(let j=0;j<7;j++)g.box(aged(firebrick,.688+.15*noise(j+3)),[x,3.175+.114*j,-.628],[.539,.108,.531],.021)
    g.box(granite,[x,3.941,-.628],[.616,.105,.639],.026)
    for(let j=0;j<7;j++){
      const y=3.175+.114*j
      runoff(b,[x,y+.032,-.3625],Z,.427,.071,mill,33.38*j,9)
      runoff(b,[x-.2695,y+.031,-.628],[-1,0,0],.411,.072,tar,27.39*j,10)
    }
  }else if(theme==='ice'){
    g.turn(iron,[x,0,-.628],[[3.348,.236],[3.415,.411],[3.696,.401],[3.838,.179]],n,upright)
    for(let i=0;i<4;i++)g.band(m.trim,[x,0,-.628],3.42+.073*i,3.464+.073*i,.448,.379,.009,n,upright)
  }else{
    g.turn(refractory,[x,0,-.628],[[3.017,.369],[3.169,.361],[3.456,.241],[3.716,.247],[3.997,.185]],n,upright)
    for(const h of [3.34,3.59,3.868])g.band(copper,[x,0,-.628],h,h+.047,.301,.182,.005,n,upright)
  }
  g.band(mill,[x,0,-.628],4.061,4.097,.236,.167,.011,n,upright)
  g.turn(aged(pewter,.637),[x,0,-.628],[[4.141,.17],[4.159,.279],[4.19,.277],[4.233,.11],[4.236,0]],n,upright)
  for(let i=0;i<6;i++){
    const a=i*tau/6
    g.beam(iron,[x+Math.sin(a)*.196,4.079,-.628+Math.cos(a)*.196],[x+Math.sin(a)*.228,4.176,-.628+Math.cos(a)*.228],.024,.027)
  }
  if(fine){
    for(const s of sides){
      const seam=course.map(([y,d,w,r]):V=>[x+s*(w-r*.819),y,-.628+d-r*.157])
      strand(b,iron,seam,.013,8)
      for(let j=1;j<seam.length-1;j++)bolt(b,seam[j],.024)
    }
    for(const [h,z] of [[1.978,-.162],[2.034,-.205]]){
      g.pipe(steel,[x-.225,h,z],[x+.225,h,z],.018,10)
    }
    if(theme==='badlands'){
      for(let i=0;i<4;i++)g.band(iron,[x,0,-.628],2.369+i*.049,2.391+i*.049,.219,.183,.006,n,upright)
    }
  }
}

function feed(b:Bench,x:number){
  const {g,m,fine,n}=b
  g.box(blueing,[x,.497,-.503],[1.422,.799,1.682],.046)
  g.box(m.trim,[x,.167,-.046],[1.462,.121,.876],.017)
  g.box(iron,[x,.893,.091],[1.413,.128,.631],.024)
  for(const s of sides){
    const u=x+s*.345
    plate(b,[u,.536,.337],.668,.576,.057,aged(m.panel,.849),.038)
    g.box(coal,[u,.554,.369],[.556,.384,.022],.011)
    g.box(iron,[u,.553,.377],[.506,.337,.011])
    if(fine){
      for(const v of [-1,1])g.box(nickel,[u+s*.294,.55+v*.171,.369],[.052,.098,.021],.007)
      boltSet(b,[u,.534,.3654],.55,.474,.023)
    }
  }
  for(let j=-2;j<=2;j++)g.box(ash,[x-.345,.566+j*.055,.385],[.424,.029,.013])
  handwheel(b,[x+.345,.546,.422],.109)
  g.pipe(steel,[x+.345,.546,.376],[x+.345,.546,.467],.019,n)
  if(fine){
    latch(b,[x-.131,.546,.383])
    label(b,[x+.352,.785,.3651],.29,.059,'FUEL',m.accent,coal,true)
    g.box(brass,[x,.885,.414],[.421,.113,.019],.006)
    letters(b,'HOT',[x,.885,.425],.073,coal)
    boltSet(b,[x,.885,.424],.346,.066,.012)
  }
}

function loadingPeel(b:Bench,x:number){
  const {g,n,m,fine}=b
  // The parked peel is cantilevered from a pivot on the hearth. A cast
  // fork at the near end captures the handle while the loaf is loading.
  const a:V=[x+.111,1.158,.269],c:V=[.126,1.318,.727]
  const t=(u:number):V=>[a[0]+(c[0]-a[0])*u,a[1]+(c[1]-a[1])*u,a[2]+(c[2]-a[2])*u]
  g.pipe(reed,a,c,.021,n,.017)
  g.pipe(m.trim,t(.834),t(.855),.023,n)
  g.pipe(m.trim,t(.272),t(.341),.024,n)
  g.pipe(iron,t(.008),t(.106),.029,n)
  g.pipe(ash,t(.858),t(.982),.022,n)
  g.band(tin,[x,1.127,.232],0,.028,.216,0,.007,n*2,upright)
  g.box(iron,[x+.126,1.146,.263],[.135,.042,.077],.011)
  loaf(b,[x,1.154,.232],.18,73)
  for(const k of [.34,.82]){
    const [u,y,z]=t(k),deck=k<.5?1.006:counterTop-.002
    g.band(iron,[u,deck,z],-.008,.014,.068,0,.004,n,upright)
    g.pipe(nickel,[u,deck,z],[u,y-.019,z],.021,n)
    g.box(steel,[u,y-.023,z],[.042,.028,.091],.01)
    for(const s of sides)g.pipe(m.trim,[u,y-.031,z+.036*s],[u,y+.027,z+.036*s],.009,8)
    if(fine)for(const s of sides)bolt(b,[u+.047*s,deck+.014,z],.014,Y)
  }
  if(fine){
    g.pipe(brass,t(.471),t(.487),.022,12)
    g.pipe(brass,t(.771),t(.778),.022,12)
    // A parked spare scraper and oak-handled bench knife, each with a
    // rolled blade, contrasting handle and hanging hole.
    g.box(foil,[x-.279,1.009,.524],[.222,.011,.141],.004)
    g.pipe(reed,[x-.412,1.027,.586],[x-.146,1.027,.586],.02,n)
    g.pipe(iron,[x-.405,1.027,.586],[x-.39,1.027,.586],.023,n)
  }
}

function orders(b:Bench){
  const {g,m,fine}=b
  register(b,[1.678,counterTop,.871],'24')
  queueNumber(b,[1.227,counterTop,1.119],'04')
  orderRail(b,[.334,2.017,.841],1.384,['04','08','12','13'])
  basket(b,[.589,counterTop,.982],.849,.429)
  for(let j=0;j<3;j++)loaf(b,[.382+.006*j,1.054+j*.059,.993+.017*Math.cos(j*3)],.184,23+j)
  for(let j=0;j<2;j++)loaf(b,[.761-.009*j,1.054+j*.062,.986-.008*j],.166,49+j)
  tongs(b,[.061,1.029,1.112],[-.117,1.038,.866])
  packet(b,[-.526,counterTop,1.047],.246,.361,.208,31.4)
  packet(b,[-.779,counterTop,1.071],.199,.293,.176,9.4)
  if(fine){
    urn(b,[1.16,counterTop,.731],.311,.071,aged(m.panel,1.11),'OIL')
    urn(b,[1.019,counterTop,.612],.197,.073,steel,'SALT')
    // Irregular loose flour and crust flakes collect beneath the tongs.
    for(let j=0;j<27;j++){
      const x=-.321+noise(j+8.73)*.448,z=.948+noise(j*2.21)*.249,r=.002+noise(j+4.88)*.007
      g.pipe(j%2?flour:refractory,[x,1.026,z],[x,1.03+.002*noise(j),z],r,5,.002)
    }
  }
}

export const kiln=asset('shopfront','shopfront-ember-flatbread',[4.96,3.622,4.442],{
  use:'Face the bakery into the food court. Vent the chimney vertically. Keep the rear loading door and the public pickup rail clear.',
  clearance:[.22,1.23,1.71,.714],
  sockets:[
    {name:'flue',at:[-1.412,4.236,-.628],normal:[0,1,0]},
    {name:'collection',at:[.052,counterTop,1.163],normal:[0,1,0]},
    {name:'rear-loading',at:[1.644,.102,-1.691],normal:[0,0,-1]},
  ],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine),{g,m}=b
  booth(b,4.96,3.622,'hearth')
  collector(b,-1.412)
  if(theme==='ice')return polarPass(b,-1.412)
  feed(b,-1.412)
  furnace(b,-1.412)
  if(theme==='badlands')return breadStand(b)
  counter(b,.53,.91,3.242,.712,m.panel)
  loadingPeel(b,-1.412)
  orders(b)
  pantry(b,[-.339,1.084,-1.511],.721)
  serviceBin(b,[.374,floor,-.813],'ASH')
  g.box(m.frame,[.627,.521,-.179],[.783,.844,.713],.037)
  g.box(granite,[.627,.949,-.179],[.877,.056,.781],.016)
  mixer(b,[.644,.977,-.191])
  flourBag(b,[-.343,floor,-.879],.247,.713)
  pendant(b,[-.539,2.019,.387],.164,copper)
  pendant(b,[1.517,2.101,.529],.136,kilnRed)
  // Return line for the cooling loop and its banded hose in the service aisle.
  if(fine){
    const a:V=[-.714,.65,-.761],c:V=[-.418,.173,-1.531]
    g.pipe(steel,[-.788,.65,-.761],a,.071,12)
    strand(b,coal,cubic(a,[-.512,.592,-.814],[-.618,.248,-1.271],c,18),.024,9)
    g.pipe(tin,c,[-.418,.173,-1.471],.043,12)
  }
})
