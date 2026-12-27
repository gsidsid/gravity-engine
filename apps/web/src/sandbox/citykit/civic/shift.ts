// Factory shift clocks. The concourse and gate both see a working face.
// Front shows local 05:52 and reverse shows the 06:00 handover.
// No local-time dependency during mesh generation.
import { metal } from '../../port/metalwork'
import { type Axes,type V,type Coating,tau,add,mul,cross,sub } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { type Yard,nose,pair,yard } from '../mobility/coachwork.ts'
import {
  at,back,brass,cast,clock,dark,die,gun,ivory,nickel,
  oxide,rect,rivet,screw,shade,shell,side,steel,top,
} from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { bleed,chip,fretting,rust } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'
import { alphabet } from '../market/signs.ts'
import { cord } from './joinery.ts'

const ink=metal.enamel(0x20292b),clay=metal.grit(0x55514a),black=metal.carbon(0x202222)
const iron=metal.satin(0x3c4243),wax=metal.ceramic(0xc7c0a7),rain=metal.enamel(0x374746)
const faded=metal.grit(0xa5a28c),umber=metal.grit(0x674d41),white=metal.ceramic(0xb7c1be)
const apron=metal.satin(0x455461),hull=metal.enamel(0x617070),twine=metal.cord(0x444343)
const lamp=metal.optic(0xc8d3b9),fire=metal.optic(0xe0a76a),loam=metal.satin(0x735947)
const faces:[Axes,Axes]=[nose,back]

export function shiftClock(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)polar(a)
  else if(a.dust){
    foundryClock(a)
    drum(a,change[1],false)
    drum(a,change[2],true)
  }
  else normal(a)
}

// Face datum is the dial itself. Graduations are seated on the dial,
// the hands run on three separate coaxial bushes in front of the markers.
function dial(a:Yard,p:V,b:Axes,gate:boolean) {
  const {g,fine}=a,n=fine?64:20
  const q=(x:number,y:number,z=0)=>at(p,b,x,y,z)
  g.band(ink,p,-.024,0,.538,0,.009,n,b)
  g.turn(iron,p,[[-.018,.496],[-.005,.485],[.012,.487],[.019,.499],
    [.058,.505],[.067,.525],[.062,.556],[.008,.576],[-.045,.571]],n,b)
  g.band(nickel,p,.051,.071,.534,.518,.003,n,b)
  g.band(dark,p,.026,.055,.551,.538,.002,n,b)
  // On the gate face a brass sector marks the changeover interval.
  const start=gate?1.57:1.57+tau*8/60
  sector(a,gate?brass:oxide,p,b,[[-.004,.468],[.005,.469],[.006,.484],[-.004,.484]],
    start-.023,start+.396,15)
  if(fine){
    g.band(steel,p,-.002,.002,.293,.291,0,n,b)
    for(let i=0;i<60;i++) {
      const s=clock(b,-i*tau/60)
      if(i%5)g.box(i%2?faded:wax,at(p,s,0,.451,.001),[.004,.006,.032],0,s)
      if(i%4===2)rivet(a,at(p,s,0,.528,.071),b,.0065,steel)
    }
  }
  for(let j=0;j<12;j++){
    const r=clock(b,-j*tau/12),cardinal=j%3===0
    const h=cardinal?.089:.056
    g.box(cardinal?lamp:wax,at(p,r,0,.468-h/2,.002),[.009,cardinal?.028:.02,h],.003,r)
    if(fine){
      const text=String(j||12)
      stamp(a,at(p,r,0,cardinal?.336:.35),b,text,cardinal?.062:.041,cardinal?wax:faded)
      for(const t of pair)rivet(a,at(p,r,t*.023,.452),b,.0038,nickel)
    }
  }
  if(fine){
    stamp(a,q(0,.174),b,gate?'SHIFT':'LOCAL',.044,wax)
    stamp(a,q(0,.115),b,gate?'FURNACE  02':'SYNCHRO  14',.015,steel)
    stamp(a,q(.158,-.128),b,'230V',.015,faded)
    bleed(a,q(-.297,.231),b,.134,.036,751)
    chip(a,q(.202,-.317),b,.059,.019,831)
  }
  // Hands share a central pin but never a running surface.
  const minute=gate?0:52,hour=gate?6:5+minute/60
  const small=clock(b,-hour*tau/12),large=clock(b,-minute*tau/60)
  g.band(steel,p,-.008,.076,.029,0,.004,16,b)
  die(a,nickel,q(0,0,.031),small,[[-.032,-.067],[.032,-.067],[.024,.214],
    [0,.261],[-.024,.214]],.012,.008,fine?3:1)
  die(a,wax,q(0,0,.047),large,[[-.02,-.096],[.02,-.096],[.014,.383],
    [0,.425],[-.014,.383]],.012,.006,fine?3:1)
  if(fine){
    die(a,ink,at(p,small,0,.123,.032),small,rect(.016,.144),.003,.004,2)
    die(a,cast,at(p,large,0,.19,.048),large,rect(.008,.263),.002,.002,2)
    const sweep=clock(b,gate?1.97:2.438)
    g.box(oxide,at(p,sweep,0,.121,.063),[.007,.007,.637],.001,sweep)
    g.band(oxide,at(p,sweep,0,-.145),.056,.069,.031,.023,.002,16,b)
    for(const r of [.052,.074])g.band(steel,p,r-.003,r+.003,.036,.026,.001,16,b)
  }
  g.band(brass,p,.072,.092,.032,0,.005,12,b)
  if(fine)screw(a,q(0,0,.092),b,.035,cast)
}

function normal(a:Yard) {
  const {w,g,n,fine,tube}=a,k=fine?4:1
  const head:V=[-.143,2.988,0]
  die(a,clay,[0,.154,0],top,[[-.641,-.251],[-.418,-.361],[.612,-.359],
    [.788,-.198],[.761,.272],[.543,.379],[-.61,.364]],.154,.03,k)
  die(a,gun,[.076,.177,0],top,rect(1.168,.613),.053,.04,k)
  // Cast wet-side frame. The fork takes the weight from one side so
  // the head can be lifted clear of the clock train from the loading walk.
  die(a,rain,[0,0,.148],nose,[[.186,.158],[.716,.154],[.707,2.764],
    [.571,3.031],[.48,2.398]],.321,.041,k)
  g.box(black,[.558,1.431,.038],[.159,2.47,.375],.024)
  g.beam(iron,[.102,.178,.012],[.516,2.361,.042],.114,.201,.021)
  for(const s of pair){
    const z=s*.177
    g.beam(cast,[.526,2.785,z],[.286,2.224,z],.133,.051,.013)
    g.beam(iron,[.661,3.091,z],[.386,3.091,z],.094,.137,.013)
    g.beam(gun,[.317,2.329,z],[-.171,2.429,z],.075,.062,.012)
    g.beam(black,[-.062,2.391,z],[.384,1.912,z],.064,.036,.009)
  }
  g.band(steel,head,-.163,.163,.631,0,.021,n*4,nose)
  g.band(rain,head,-.136,.14,.647,.567,.012,n*4,nose)
  // Broken drip visor. The water is directed over the outside edge.
  sector(a,rain,head,nose,[[-.331,.62],[.336,.62],[.343,.643],
    [.314,.662],[-.302,.662],[-.34,.647]],.523,3.562,58)
  for(const [i,b] of faces.entries()){
    sector(a,iron,head,b,[[.303,.644],[.337,.638],[.345,.664],[.331,.674],[.302,.672]],i?Math.PI-3.593:.514,i?Math.PI-.514:3.593,48)
    dial(a,at(head,b,0,0,.172),b,!!i)
  }
  // Pulley cover and cable counterweight, with a guide on the left and
  // the impulse relay on the right.
  const drum:V=[-.201,2.113,.006]
  g.band(black,drum,-.117,.113,.188,0,.013,n*2,nose)
  g.band(steel,drum,-.012,.036,.195,.158,.003,n*2,nose)
  g.beam(iron,[-.303,2.408,0],[-.201,2.076,.006],.141,.146,.018)
  for(const b of faces){
    g.band(rain,drum,.087,.136,.172,.074,.009,n*2,b)
    g.band(brass,drum,.09,.149,.062,0,.01,n,b)
    if(fine){
      screw(a,at(drum,b,0,0,.149),b,.057)
      for(let j=0;j<7;j++)screw(a,at(drum,clock(b,j*tau/7),0,.14,.136),b,.021)
    }
  }
  const x=-.391
  g.pipe(twine,[x,.862,0],[x,2.114,0],.012,8)
  g.pipe(steel,[-.012,.266,0],[-.012,2.113,0],.013,n)
  g.band(iron,[x,0,0],.544,1.033,.112,0,.014,n*2,top)
  for(const y of [.571,.962])g.band(cast,[x,0,0],y-.031,y+.04,.127,.073,.008,n,top)
  g.band(brass,[x,0,0],.996,1.106,.044,0,.005,n,top)
  g.band(gun,[x,0,0],.174,.295,.079,0,.019,n,top)
  tube(iron,[[x-.109,.172,-.134],[x-.119,1.81,-.131],[x-.074,2.099,-.093],[-.252,2.106,-.084]],.026,.088)
  die(a,iron,[.399,.842,.248],nose,rect(.426,.778),.452,.044,k)
  die(a,rain,[.391,.81,.279],nose,rect(.377,.671),.051,.031,k)
  die(a,dark,[.382,.953,.293],nose,rect(.312,.247),.031,.024,k)
  for(let j=0;j<6;j++)g.box(j===2?nickel:cast,[.381,.867+j*.035,.296],[.248,.019,.021],.004)
  g.band(steel,[.487,.621,.278],-.014,.031,.053,0,.004,n,nose)
  tube(black,[[.65,.18,-.12],[.747,.298,-.116],[.746,2.156,-.115],
    [.703,2.336,-.127],[.618,2.491,-.121]],.038,.114)
  w.lamp([-.193,3.588,.295],lamp[0],.471,-.579)
  if(!fine)return
  stamp(a,[.31,.626,.279],nose,'AC',.063,wax)
  stamp(a,[.39,.527,.279],nose,'TIMING  RELAY',.019,faded)
  for(const s of pair) {
    for(const t of pair) {
      screw(a,[.389+s*.151,.81+t*.303,.279],nose,.019)
      screw(a,[.063+s*.48,.177,t*.236],top,.043)
    }
    chip(a,[.58,1.481+s*.186,.2255],nose,.056,.033,481+s)
  }
  for(let j=0;j<6;j++){
    const y=.379+j*.318
    g.band(steel,[.746,y,-.115],-.018,.02,.053,.027,.002,n,top)
    g.box(iron,[.692,y,-.116],[.133,.031,.042],.004)
  }
  rust(a,[-.34,.177,.169],top,.185,.069,411)
  bleed(a,[.298,.805,.279],nose,.141,.048,52)
  fretting(a,[.388,.506,.279],nose,.305,.022,18,25)
  cord(g,dark,[.217,.632,.087],[.055,.494,.145],[.227,.26,.067],[.319,.207,.074],.016,14)
}
// Trim the painted numeral to each half-leaf. Untrimmed neighbouring
// strokes meet at the same mitre; omit their internal walls. The gap
// belongs to the hinge and remains open across every digit.
function numeral(a:Yard,p:V,b:Axes,num:string,stock:Coating) {
  const {g}=a
  type Corner={x:number,y:number,cap:boolean}
  const vertex=({x,y}:Corner,z:number)=>at(p,b,x,y,z)
  for(const {rim,start,end} of alphabet[num])for(const s of pair){
    const path:Corner[]=[]
    for(let i=0;i<4;i++){
      const [x,y]=rim[i],[u,v]=rim[(i+1)%4]
      const edge=i===0||i===2||(i===1?end:start)
      const left=s*y-.196,right=s*v-.196
      if(left>0)path.push({x:x*.039,y:y*.061,cap:edge})
      if((left>0)!==(right>0)){
        const t=left/(left-right)
        path.push({x:(x+t*(u-x))*.039,y:s*.196*.061,cap:left>0||edge})
      }
    }
    if(path.length<3)continue
    const top=path.map(c=>vertex(c,.0017))
    g.face(top,stock,b[0])
    for(let j=0;j<path.length;j++){
      if(!path[j].cap)continue
      const k=(j+1)%path.length
      const r=top[j],q=top[k]
      g.face([r,q,vertex(path[k],-.001),vertex(path[j],-.001)],stock,cross(sub(q,r),b[0]))
    }
  }
}

function flaps(a:Yard,p:V,b:Axes,text:string) {
  const {g,fine}=a,k=fine?4:1,n=fine?20:8
  die(a,black,p,b,rect(1.446,.721),.147,.041,k)
  die(a,dark,at(p,b,0,.023,.014),b,rect(1.392,.606),.046,.031,k)
  for(const s of pair)g.band(lamp,at(p,b,0,s*.064+.026),-.018,.056,.019,0,.003,12,b)
  for(let i=0;i<4;i++){
    const digit=text[i],x=.317*(i-1.5)+(i<2?-.047:.047)
    const q=(dx:number,y:number,z:number)=>at(p,b,x+dx,.019+y,z)
    const color=i===1?hull:ink
    for(const s of pair) {
      die(a,color,q(0,.14*s,.056),b,rect(.288,.266),.042,.013,k)
      g.box(cast,q(.144*s,0,.061),[.021,.019,.091],.003,b)
      if(fine){
        // The next two leaves and spring clips show around the margins.
        for(const j of [0,1]){
          g.box(j?steel:apron,q(0,(.267+j*.008)*s,.028-j*.011),
            [.009,.269,.02],.002,b)
          const u=j?.121:-.121
          die(a,steel,q(u,.237*s,.059),b,rect(.018,.051),.017,.004,2)
          rivet(a,q(u,.229*s,.059),b,.0068)
        }
        for(let j=0;j<4;j++){
          const dx=s*(.063+.018*j)
          g.pipe(j===1?nickel:iron,q(dx-.008,0,.058),q(dx+.008,0,.058),.0076,8)
        }
      }
    }
    g.pipe(steel,q(-.15,0,.055),q(.15,0,.055),.0059,n)
    numeral(a,q(0,0,.056),b,digit,i===1?ivory:white)
  }
  if(!fine)return
  for(let i=0;i<8;i++)screw(a,at(p,b,(i-3.5)*.182,-.322),b,.021)
  stamp(a,at(p,b,-.484,-.317),b,'HZ 50',.017,faded)
}

function polar(a:Yard) {
  const {g,n,fine,w,tube}=a,k=fine?3:1
  const center:V=[0,2.987,0]
  // Two thermal columns in widened load shoes. Shielded crossover pipes
  // return hot fluid from the top bearing to the small pump in the left leg.
  for(const s of pair){
    const x=.456*s
    die(a,cast,[x,.146,0],top,rect(.536,.762),.146,.088,k)
    die(a,apron,[x,.184,-.025],top,rect(.409,.592),.054,.052,k)
    shell(a,apron,[x,0,-.038],top,[
      [.137,.151,.234,0,0,.62],[.302,.163,.193,0,.011,.68],
      [1.328,.104,.082,.153*s,.147,.82],[2.176,.102,.111,.14*s,.122,.73],
      [2.61,.173,.228,.082*s,-.017,.59],
    ],fine?28:12)
    g.pipe(black,[x,.223,.114],[s*.577,2.716,.125],.076,n)
    for(let j=0;j<5;j++){
      const y=.418+.446*j,t=(y-.223)/2.493,u=x+t*.121*s
      g.band(steel,[u,y,.114+.011*t],-.029,.036,.088,.062,.006,n,top)
      g.beam(iron,[u,y,.101],[u+.016*s,y,-.172],.051,.074,.006)
    }
    for(const t of pair) {
      const p:V=[x+t*.158,.184,.185]
      g.band(iron,p,-.011,.019,.034,0,.003,10,top)
      if(fine)screw(a,add(p,[0,.019,0]),top,.037)
    }
    tube(steel,[[x,.302,-.178],[x,.151,-.146],[s*.292,.143,-.12],[0,.157,-.107]],.053,.114)
    g.beam(steel,[x,.201,-.128],[s*.607,.701,-.153],.064,.108,.008)
  }
  die(a,gun,[0,.142,-.098],top,rect(.791,.283),.137,.054,k)
  g.band(iron,[0,0,0],0,.081,.121,0,.008,n,top)
  g.beam(iron,[-.56,2.299,-.095],[.552,2.299,-.095],.126,.102,.018)
  g.beam(apron,[-.573,1.126,-.18],[.516,2.258,-.121],.121,.063,.011)
  g.beam(cast,[-.486,.465,-.108],[-.005,1.693,-.106],.078,.078,.012)
  tube(twine,[[-.512,.946,.132],[-.356,1.209,.042],[-.279,1.432,-.094],[.576,2.349,-.145]],.027,.098)
  g.box(gun,[-.519,.757,.122],[.406,.836,.331],.029)
  die(a,hull,[-.538,.759,.304],nose,rect(.357,.755),.062,.061,k)
  die(a,iron,[-.512,.855,.319],nose,rect(.233,.333),.029,.026,k)
  for(let j=0;j<9;j++)
    g.box(j===7?nickel:gun,[-.512,.738+j*.029,.321],[.171,.016,.024],.004)
  die(a,white,[-.525,.541,.319],nose,rect(.271,.131),.029,.021,k)
  // Unequal roof pitches send meltwater away from both faces.
  die(a,apron,[0,0,.215],nose,[[-.794,2.606],[-.704,2.476],[.645,2.476],
    [.792,2.625],[.79,3.336],[.436,3.621],[-.74,3.505]],.455,.046,k)
  for(const [i,b] of faces.entries()){
    const q=(x:number,y:number,z=0)=>at(center,b,x,y,z)
    die(a,hull,q(0,0,.256),b,rect(1.56,.853),.14,.048,k)
    flaps(a,q(0,0,.284),b,i?'0600':'0552')
    g.box(steel,q(0,-.418,.269),[.117,1.454,.038],.013,b)
    g.box(iron,q(-.17,.451,.23),[.089,.964,.097],.013,b)
    g.box(white,q(.421,.451,.226),[.08,.212,.093],.014,b)
    if(fine){
      stamp(a,q(-.161,.456,.2745),b,i?'SHIFT CHANGE':'LOCAL TIME',.048,white)
      stamp(a,q(.424,.451,.266),b,'72',.057,apron)
      for(const t of pair){
        const z=t*.74
        for(const y of [-.327,.333])screw(a,q(z,y,.255),b,.025)
        bleed(a,q(z,.157,.256),b,.126,.015,319+t+i*4)
      }
      fretting(a,q(-.153,-.419,.3275),b,.747,.016,16,541+i)
    }
  }
  // Folded snow knife, upstand and heat trace.
  die(a,iron,[0,0,.382],nose,[[-.816,3.481],[.477,3.582],[.744,3.678],
    [.732,3.705],[-.814,3.55]],.748,.015,k)
  g.beam(cast,[-.785,3.536,.335],[.675,3.674,.335],.066,.06,.013)
  g.beam(white,[-.783,3.535,-.315],[.676,3.673,-.315],.073,.064,.012)
  for(const s of pair){
    die(a,cast,[.791*s,2.983,-.008],side(s),rect(.432,.597),.046,.042,k)
    g.box(apron,[.785*s,2.941,-.004],[.051,.402,.338],.021)
    if(fine){
      for(let i=0;i<6;i++){
        const y=2.831+.051*i
        g.box(iron,[s*.813,y,-.018],[.034,.029,.287],.006)
      }
      for(const t of pair){
        rivet(a,[.791*s,3.194,t*.104],side(s),.014)
        rivet(a,[.791*s,2.747,t*.121],side(s),.014)
      }
    }
    tube(hull,[[.532*s,2.043,.089],[.552*s,2.184,.269],[.487*s,2.427,.184],[.457*s,2.538,.16]],.032,.067)
    g.band(steel,[.573*s,0,.122],2.164,2.318,.098,0,.012,n,top)
  }
  g.box(iron,[.112,2.418,-.024],[.647,.228,.518],.034)
  g.box(lamp,[.112,2.427,.225],[.479,.048,.053],.01)
  w.lamp([.112,2.404,.258],lamp[0],.593,-.579)
  if(!fine)return
  for(let j=0;j<9;j++){
    const x=-.715+j*.153
    g.beam(j===2?iron:steel,[x,3.563+.1*(x+.72),-.31],[x,3.563+.1*(x+.72),.327],.021,.027,.003)
  }
  for(const s of pair){
    for(const t of pair)screw(a,[-.538+s*.134,.759+t*.338,.304],nose,.022)
    g.pipe(gun,[.406*s,2.395,.054],[.451*s,2.541,.046],.041,n)
    rust(a,[.461*s,.146,.316],top,.123,.03,486+s)
  }
  stamp(a,[-.528,.544,.319],nose,'HEAT',.062,ink)
  chip(a,[-.518,1.098,.304],nose,.083,.028,633)
  bleed(a,[-.644,.704,.304],nose,.115,.054,349)
}
// Transverse schedule drums. Six indexed flats put the running time on
// one side and the next change on the opposite side. The protected flats
// can carry advance warnings or the minute offset for a split shift.
export const change=[1.443,2.307,3.171],pitch=.048,pitchR=pitch/(2*Math.sin(Math.PI/18))
const shaftX=.469
export function chainPath(){
  const links:V[]=[]
  const [low,,high]=change
  for(let i=0;i<36;i++)links.push([shaftX,low+i*pitch,pitchR])
  for(let i=0;i<9;i++)links.push([shaftX,high+pitchR*Math.sin(i*tau/18),pitchR*Math.cos(i*tau/18)])
  for(let i=0;i<36;i++)links.push([shaftX,high-i*pitch,-pitchR])
  for(let i=0;i<9;i++)links.push([shaftX,low-pitchR*Math.sin(i*tau/18),-pitchR*Math.cos(i*tau/18)])
  return links
}

function chainLoop(a:Yard){
  const {g,fine,n}=a,b=side(1),links=chainPath()
  const [low,,high]=change
  if(fine)links.forEach((p,j)=>{
    const next=links[(j+1)%links.length]
    const t=Math.atan2(next[1]-p[1],p[2]-next[2])
    const c:V=mul(add(p,next),.5)
    const ax=clock(b,t)
    for(const s of pair){
      const h=s*(j%2?.019:.026)
      g.box(j%2?steel:iron,at(c,ax,0,0,h),[.008,.065,.023],.003,ax)
    }
    g.band(j%4?black:steel,p,-.022,.022,.012,0,.001,8)
    g.pipe(nickel,[shaftX-.034,p[1],p[2]],[shaftX+.034,p[1],p[2]],.0068,7)
  })
  else for(const s of pair)g.box(iron,[shaftX,change[1],s*pitchR],[.056,high-low,.031],.006)
  for(const h of change){
    const p:V=[shaftX,h,0]
    g.band(iron,p,-.063,.058,.079,0,.008,n)
    g.band(loam,p,-.014,.014,pitchR-.011,.062,.004,fine?36:n)
    g.band(nickel,p,.035,.07,.061,0,.006,n)
    if(fine){
      for(let j=0;j<18;j++){
        const t=(j+.5)*tau/18
        const d=clock(b,t)
        g.box(cast,at(p,d,pitchR-.005,0),[.026,.032,.017],.003,d)
        if(j%3===0)rivet(a,at(p,d,.096,0,.014),b,.012)
      }
      screw(a,at(p,b,0,0,.07),b,.041)
    }
  }
  // Windward chain guard, hinged for cleaning.
  die(a,umber,[.546,2.309,-.126],b,rect(.172,2.059),.031,.062,fine?4:1)
  for(const h of change){
    g.box(gun,[.453,h,-.208],[.232,.051,.053],.007)
    if(fine)screw(a,[.546,h,-.161],b,.029)
  }
}

export function drum(a:Yard,y:number,hours:boolean) {
  const {g,n,fine}=a,p:V=[-.088,y,0],k=fine?4:1
  g.band(black,p,-.326,.326,.354,0,.012,6)
  for(const s of pair){
    const d=.34*s
    const cheek=side(s),seat:V=[p[0]+d,y,0]
    g.band(iron,seat,-.024,.032,.36,.298,.004,fine?36:12,cheek)
    g.band(loam,seat,-.028,.019,.313,.057,.008,n*2,cheek)
    g.band(steel,seat,.009,.11,.087,0,.012,n,cheek)
    if(fine)for(let j=0;j<12;j++){
      const q=clock(cheek,j*tau/12)
      screw(a,at(seat,q,.319,0,.032),cheek,.027)
      if(j%2)g.beam(steel,at(seat,q,.06,0,.017),at(seat,q,.253,0,.017),.023,.039,.003)
    }
  }
  for(const [j,b] of faces.entries()){
    const c=at(p,b,0,0,.316),m=hours?umber:ink
    die(a,m,c,b,rect(.608,.316),.021,.021,k)
    stamp(a,c,b,hours?j?'06':'05':j?'00':'52',.272,hours?wax:fire)
    if(fine){
      for(const s of pair)for(const t of pair)rivet(a,at(c,b,.278*s,.118*t),b,.009)
      fretting(a,at(c,b,0,-.141),b,.453,.009,17,j+321)
      bleed(a,at(c,b,-.27,.062),b,.12,.032,83+j)
    }
  }
}

function hood(a:Yard,y:number,hours:boolean){
  const {g,fine}=a,p:V=[-.088,y,0],k=fine?4:1
  g.pipe(nickel,[-.581,y,0],[.518,y,0],.06,a.n)
  for(const [j,b] of faces.entries()){
    // The overhang leaves the swept radius of every corner clear.
    for(const s of pair){
      die(a,loam,at(p,b,0,s*.291,.401),b,rect(.827,.184),.08,.022,k)
      die(a,iron,at(p,b,0,s*.226,.417),b,rect(.688,.051),.057,.01,k)
      if(fine)for(const t of pair)screw(a,at(p,b,.373*t,s*.279,.401),b,.028)
    }
    if(fine){
      stamp(a,at(p,b,0,.318,.401),b,hours?j?'CHANGE':'HOUR':j?'NEXT':'MIN',.057,wax)
      for(const s of pair)chip(a,at(p,b,s*.244,-.338,.401),b,.142,.027,148+s+j*5)
    }
  }
}
export function foundryClock(a:Yard) {
  const {g,n,fine,w,tube}=a,k=fine?3:1
  die(a,clay,[-.018,.137,0],top,rect(1.563,.782),.137,.062,k)
  die(a,iron,[-.023,.165,.02],top,rect(1.361,.632),.049,.038,k)
  // Cast pedestal narrows toward the drive. The left return of the fork
  // houses the stepper and the two contactors. Cables run on a rear saddle.
  g.loft(umber,[[.136,.619,.295,.081],[.35,.571,.241,.042,-.044],
    [.74,.304,.193,.027,-.266],[1.558,.301,.171,.028,-.266],
    [1.861,.492,.228,.046,-.085]],[-.019,0,0],top)
  for(const s of pair){
    g.beam(iron,[.414,.163,s*.212],[.255,1.785,s*.129],.086,.073,.011)
    g.beam(loam,[.271,.191,s*.223],[.334,.564,s*.208],.059,.068,.01)
    g.box(steel,[.319,1.773,s*.162],[.129,.174,.151],.019)
    const x=s<0?-.539:.354
    g.box(iron,[x,2.724,0],[.074,1.852,.69],.018)
    for(const t of pair){
      const z=t*.337
      g.box(loam,[x,2.708,z],[.116,1.831,.089],.019)
      g.beam(shade,[x*.96,1.669,t*.173],[x,2.087,z],.057,.071,.009)
      if(fine){
        for(const height of [2.007,2.573,2.902,3.479])rivet(a,[x+.057*s,height,z],side(s),.018)
      }
    }
  }
  // Slotted brake motor and machine coupling on the low jackshaft.
  const motor:V=[.143,change[0],0]
  g.band(ink,motor,-.207,.213,.179,0,.013,n*2)
  g.band(steel,motor,.182,.24,.14,0,.014,n)
  g.band(gun,motor,.231,.34,.066,0,.006,n)
  if(fine)for(let i=0;i<16;i++){
    const b=clock(side(1),i*tau/16)
    g.box(cast,at(motor,b,0,.18,.028),[.241,.017,.042],.004,b)
  }
  die(a,iron,[-.301,.999,.218],nose,rect(.482,.82),.213,.051,k)
  die(a,loam,[-.301,.999,.259],nose,rect(.431,.775),.069,.036,k)
  die(a,black,[-.298,1.117,.285],nose,rect(.355,.364),.045,.026,k)
  for(let j=0;j<7;j++)
    g.box(j===4?nickel:iron,[-.299,.984+j*.044,.288],[.276,.021,.039],.005)
  die(a,clay,[-.299,.774,.28],nose,rect(.294,.134),.043,.014,k)
  tube(twine,[[-.417,1.251,.127],[-.531,1.508,.225],[-.69,1.707,.221],
    [-.681,3.284,.076],[-.565,3.462,.053]],.047,.157)
  for(const h of [1.884,2.648,3.36])
    g.box(iron,[-.615,h,.148],[.236,.064,.187],.013)
  g.box(ink,[-.095,1.868,0],[1.023,.152,.744],.028)
  g.box(loam,[-.079,3.587,0],[1.197,.102,.812],.026)
  die(a,iron,[-.097,3.667,0],top,rect(1.296,.818),.068,.044,k)
  for(let i=0;i<7;i++){
    const x=-.642+i*.173
    g.beam(i===1?cast:loam,[x,3.667,-.356],[x,3.667,.356],.031,.043,.004)
  }
  hood(a,change[1],false)
  hood(a,change[2],true)
  chainLoop(a)
  w.lamp([-.093,2.572,.413],fire[0],.396,-.579)
  for(const y of change.slice(1)){
    const seat:V=[-.551,y,0]
    g.band(steel,seat,-.077,.038,.151,0,.013,n)
    g.band(iron,seat,-.088,-.055,.112,0,.005,n)
    if(fine)for(let j=0;j<6;j++){
      const d=clock(side(-1),j*tau/6)
      screw(a,at(seat,d,.121,0,.077),side(-1),.021)
    }
  }
  if(!fine)return
  for(const s of pair){
    for(const t of pair) {
      screw(a,[.562*s,.165,t*.242],top,.049)
      screw(a,[-.301+.169*s,.999+t*.337,.259],nose,.021)
    }
    rust(a,[.591*s,.137,-.327],top,.151,.04,11+s)
    chip(a,[-.298+.136*s,1.342,.259],nose,.076,.023,61+s)
  }
  stamp(a,[-.299,.774,.28],nose,'CLUTCH',.047,wax)
  fretting(a,[-.312,.653,.259],nose,.293,.021,15,762)
  bleed(a,[-.225,.916,.259],nose,.087,.047,483)
  g.pipe(steel,[.292,.179,-.196],[.263,1.414,-.158],.026,10)
  cord(g,dark,[-.311,1.266,-.14],[-.105,.947,-.451],[.254,.599,-.294],[.311,1.391,-.096],.022,17)
}
