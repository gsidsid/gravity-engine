// The pressure car is an annular double shell. It runs in the same
// shaft as the rain car but has a heated ring that locks to the building.
// Partial rings have a real cylindrical bore and closed radial cheeks.
import {add,mul,Y,Z,type Axes,type Coating,type V} from '../../../vessel/geometry'
import {formedTube,metal} from '../../../port/metalwork'
import {front,shade,sides,tau,forge} from '../form.ts'
import {sector} from '../kiosk/fixtures.ts'
import {hardStop,sill,slippers,compressorLamp} from './cabframe.ts'
import {
  black,bolt,bolts,boot,brass,circle,cold,ice,label,left,nickel,
  oil,opaque,point,red,right,steel,trunnion,white,type Bench,
} from './frame.ts'
const centre:V=[0,1.619,0]
const jacket=metal.ceramic(0x858b87)
const liner=metal.elastic(0x434b4a)
const blue=metal.enamel(0x324449)
const ferric=metal.satin(0x41434a)
const plum=metal.enamel(0x674039)
const coldGlass=metal.glass(0x414848)
const brown=metal.satin(0x655a4e)
const p=point(centre)
function arc(a:number,r:number,z:number):V{
  return p(Math.cos(a)*r,Math.sin(a)*r,z)
}
function axis(a:number):Axes{
  return [Z,[Math.cos(a),Math.sin(a),0],[-Math.sin(a),Math.cos(a),0]]
}
const radial=(a:number)=>axis(a)[1]
function segment(b:Bench,m:Coating,a:number,extent:number,z:number,span:number,r:number,d:number){
  const h=span/2
  const k=Math.min(.019,span*.173,d*.24)
  sector(b.g,m,centre,[
    [z-h,r],[z-h,r+d-k],[z-h+k,r+d],
    [z+h-k,r+d],[z+h,r+d-k],[z+h,r],
  ],Math.max(3,Math.ceil(extent*(b.fine?14:6))),front,a-extent/2,a+extent/2)
}

export function cryocar(b:Bench){
  slippers(b,ice)
  sill(b,blue)
  capsule(b)
  landing(b)
  cavity(b)
  jacketWork(b)
  suspension(b)
}

function capsule(b:Bench){
  const {g,fine}=b,m=fine?76:32
  g.turn(blue,centre,[
    [-1.174,1.414],[-1.174,1.457],[-1.132,1.476],
    [-.813,1.499],[-.67,1.516],[.613,1.516],[.729,1.499],
    [1.104,1.48],[1.164,1.441],[1.164,1.414],[-1.174,1.414],
  ],m,front)
  g.band(black,centre,-1.181,-.949,1.45,0,.046,m,front)
  g.band(ice,centre,-.987,-.914,1.381,0,.031,m,front)
  g.band(boot,centre,-.806,.793,1.527,1.476,.016,m,front)
  for(const z of [-.786,.689]){
    g.band(black,centre,z-.071,z+.071,1.567,1.454,.012,m,front)
    g.band(steel,centre,z-.041,z+.043,1.579,1.55,.008,m,front)
  }
  // Different panel lengths keep all the service seams clear of the
  // side window. The lower two skins are sacrificial ceramic runners.
  for(const [i,[a,extent,z,w]] of [
    [.132,.623,.147,.874],[.907,.807,-.042,1.191],[1.597,.526,-.083,1.256],
    [2.418,1.044,-.282,.848],[2.42,.886,.364,.383],
    [3.287,.584,-.11,1.151],[3.99,.768,-.094,1.212],[4.758,.693,-.071,1.239],
    [5.427,.711,-.272,.848],[5.419,.641,.441,.211],
  ].entries()){
    const coat=i===6||i===7?ferric:i===4?blue:shade(jacket,.849+.141*Math.cos(31*i))
    const r=1.508,d=i===7?.071:.056
    segment(b,coat,a,extent,z,w,r,d)
    if(fine){
      for(const t of sides){
        const q=a+t*(extent*.5-.066)
        const c=arc(q,r+d-.006,z)
        g.box(black,c,[w*.717,.032,.042],.004,axis(q))
        for(const k of sides){
          const foot=add(c,[0,0,.313*w*k])
          const u=radial(q)
          g.pipe(steel,add(foot,mul(u,-.011)),add(foot,mul(u,.033)),.029,13)
          bolt(b,add(foot,mul(u,.033)),u,.013)
        }
      }
    }
  }
  // Two slit windows in the upper flank. Their elastic return is cut
  // back behind a thick outside bezel to limit rime.
  for(const [a,z,extent,w] of [[.176,-.445,.44,.424],[5.442,.215,.517,.206]]){
    segment(b,black,a,extent,z,w,1.494,.103)
    segment(b,coldGlass,a,extent-.067,z,w-.068,1.583,.034)
    if(fine){
      segment(b,nickel,a+.149,.016,z,w-.073,1.605,.025)
      for(const t of sides)segment(b,oil,a,extent-.061,z+.326*w*t,.033,1.612,.023)
    }
  }
  // Progressive locking gasket. The stops carry the pressure in the
  // inner frame so that seals remain renewable with the car on guides.
  g.band(steel,centre,1.023,1.204,1.53,1.389,.021,m,front)
  g.band(boot,centre,1.098,1.259,1.461,1.369,.017,m,front)
  g.band(nickel,centre,1.215,1.271,1.413,1.379,.006,m,front)
  g.band(black,centre,1.182,1.248,1.569,1.452,.014,m,front)
  for(const [index,a] of [-.821,-.343,.215,.691,1.183,1.951,2.588,3.107,3.634,4.029].entries()){
    const angle=axis(a)
    const r=index===6?1.51:1.526
    segment(b,index===2?plum:ice,a,.278,1.251,.148,r-.081,.178)
    const c=arc(a,r,1.299)
    g.box(black,c,[.087,.136,.222],.011,angle)
    g.band(index===2?brass:steel,c,.017,.059,.061,0,.007,b.n,front)
    if(fine){
      bolt(b,add(c,[0,0,.059]),Z,.021)
      for(const t of sides)bolt(b,arc(a+t*.112,r,1.325),Z,.017)
    }
  }
  // Split bus to the pressure lock. A stop sector arrests the hinged
  // lock bar before it can foul the lower floor.
  for(const a of [.411,1.414,2.811,3.831,5.737]){
    segment(b,brown,a,.172,.986,.724,1.445,.128)
  }
}

function landing(b:Bench){
  const {g,fine,n}=b
  // The inner flat is level across the doorway. A replaceable tongue
  // makes up the last few centimetres to the host bearing strip.
  g.loft(blue,[
    [-1.261,.773,.069,.031,0,.248],[-.884,.917,.108,.042,0,.226],
    [.887,.991,.126,.044,0,.214],[1.217,.869,.101,.039,0,.229],
  ],[0,0,0],front)
  for(const s of sides){
    const x=.716*s
    g.box(black,[x,.137,-.027],[.329,.233,2.179],.041)
    g.box(boot,[x,.061,.036],[.206,.122,1.814],.033)
    const skid=point([x,0,1.021])
    g.box(ice,skid(0,.176,.074),[.421,.214,.237],.023)
    g.box(black,skid(.012,.165,.203),[.327,.133,.141],.011)
    if(fine)bolts(b,skid(.012,.165,.2735),.244,.079,.017)
  }
  g.box(black,[0,.343,.013],[1.767,.063,2.435],.008)
  g.box(steel,[0,.361,.091],[1.647,.039,2.302],.007)
  const plates=7
  for(let i=0;i<plates;i++){
    const z=(i-3)*.31+.12
    g.box(i===1?blue:liner,[0,.371,z],[1.549,.022,.302],.003)
    const count=fine?13:5
    for(let k=0;k<count;k++){
      const p:V=[1.389*((k+.5)/count-.5),.381,z]
      g.box(k===2?oil:boot,p,[.037,.005,.231],.001)
    }
  }
  const guard=point([-.995,.375,.906])
  g.box(blue,guard(),[.269,.352,.361],.039)
  const cover=add(guard(),[-.032,.051,.177])
  g.band(black,cover,-.013,.041,.104,0,.007,n,front)
  g.band(brass,cover,.027,.084,.083,0,.012,8,front)
  if(fine)circle(b,add(cover,[0,0,.041]),front,.093,6,.009)
}

function jacketWork(b:Bench){void b}
function suspension(b:Bench){void b}

// Lined pressure lobby. The rear hatch is sealed with a manually
// removable dog. The outer floor is broad enough for a service trolley.
function cavity(b:Bench){
  const {g,fine,n}=b,m=fine?54:24
  g.band(black,centre,-.994,-.842,1.228,0,.023,m,front)
  g.band(ferric,centre,-.858,-.811,1.174,.971,.012,m,front)
  g.band(blue,centre,-.868,-.789,1.006,0,.024,m,front)
  for(let i=0;i<6;i++){
    const a=tau*i/6+.199
    const hinge=arc(a,1.072,-.789)
    g.box(i===4?plum:steel,hinge,[.107,.237,.192],.023,axis(a))
    const end=add(hinge,[0,0,.0535])
    trunnion(b,end,.067,front,brass)
    if(fine){
      for(const t of sides)bolt(b,arc(a+t*.191,1.08,-.811),Z,.019,oil)
    }
  }
  // Removable octagonal handwheel and a pressure equalization slot.
  const hub=point(p(0,.059,-.772))
  g.band(boot,hub(),-.044,.047,.234,0,.021,n,front)
  g.band(steel,hub(),.037,.132,.112,0,.016,n,front)
  g.band(brown,hub(),.119,.159,.087,0,.007,8,front)
  g.band(red,hub(),.117,.163,.31,.278,.007,8,front)
  for(let i=0;i<4;i++){
    const a=tau*i/4+.11
    const at=(v:number,r:number,d:number):V=>hub(r*Math.cos(v),r*Math.sin(v),d)
    g.beam(oil,at(a,.061,.103),at(a+.183,.296,.14),.037,.039,.006)
    if(fine)bolt(b,at(a,.139,.047),Z,.012)
  }
  const inlet=point([.021,2.264,-.791])
  g.box(black,inlet(),[.603,.209,.089],.017)
  g.box(opaque,inlet(.001,.014,.042),[.527,.14,.036],.009)
  label(b,inlet(0,.014,.06),'SEALED',.087,cold)
  const jets=fine?17:8
  const seatBelt=point([0,.862,-.732])
  g.box(black,seatBelt(),[1.039,.294,.166],.031)
  for(let i=0;i<jets;i++){
    const c=seatBelt(.867*((i+.5)/jets-.5),0,.081)
    g.box(i===4?brown:steel,c,[.029,.191,.041],.005)
  }
  // Frost blanket between split hoops. Four ceramic cartridges are
  // reachable behind the handrails, clear of the boarding envelope.
  for(const z of [-.587,.446,.941]){
    g.band(black,centre,z-.044,z+.048,1.441,1.363,.014,m,front)
    g.band(jacket,centre,z-.031,z+.029,1.369,1.331,.007,m,front)
    if(fine)for(let j=0;j<10;j++){
      const a=.137+j*.612
      if(Math.sin(a)<-.744)continue
      const q=arc(a,1.354,z+.032)
      g.box(oil,q,[.056,.071,.116],.008,axis(a))
      bolt(b,add(q,[0,0,.028]),Z,.013)
    }
  }
  for(const s of sides){
    const x=s*1.009
    const arm=point([x,1.427,.066])
    const ax=s===1?left:right
    g.box(ice,arm(s*.176,-.263,0),[.221,.326,1.551],.032)
    g.box(black,arm(s*.083,-.226,0),[.14,.296,1.398],.018)
    const rib=fine?19:7
    for(let j=0;j<rib;j++){
      const q=arm(s*.022,-.235,1.276*((j+.5)/rib-.5))
      g.box(j===4?plum:steel,q,[.053,.159,.034],.004)
    }
    formedTube(g,nickel,[arm(.247*s,0,-.581),arm(-.053*s,0,-.581),arm(-.053*s,0,.681),
      arm(.274*s,0,.681)],.033,.096,n)
    g.band(boot,arm(-.053*s,0,0),-.362,.376,.043,.028,.006,n,front)
    for(const z of [-.581,.681]){
      const bracket=arm(.221*s,0,z)
      g.box(black,bracket,[.317,.353,.119],.024)
      if(fine)for(const t of sides)bolt(b,add(bracket,[-.1585*s,.119*t,0]),ax[0],.019)
    }
    const strut=point([.882*s,1.951,.782])
    g.beam(ice,strut(.418*s,-.266,0),strut(-.083*s,.693,0),.139,.133,.027)
    formedTube(g,oil,[strut(.38*s,-.207,0),strut(.029*s,-.207,0),strut(-.257*s,.436,0),
      strut(-.101*s,.547,0)],.029,.081,n)
    // Insulated fold-down bench legs are bolted into the deck.
    const bench=point([.813*s,.757,.071])
    g.box(steel,bench(),[.349,.226,1.24],.046)
    g.box(blue,bench(.089*s,.266,0),[.182,.513,1.218],.031)
    for(const t of sides){
      g.box(boot,bench(-.021*s,-.197,t*.394),[.157,.378,.119],.017)
      const cuts:[number,number,number,number,number,number][]=[
        [-.281,.049,.136,-.009,0,3.3],[-.194,.078,.173,.008,0,3.4],
        [.176,.071,.166,.003,-.013,3.8],[.28,.047,.112,-.013,0,3],
      ]
      forge(g,liner,bench(-.041*s,.139,.292*t),[Z,Y,[-1,0,0]],cuts,fine?19:8)
      if(fine){
        const q=bench(-.097*s,-.201,t*.394)
        bolt(b,q,ax[0],.014)
      }
    }
    if(s===-1){
      const pad=arm(-.127,.352,-.217)
      g.box(black,pad,[.181,.549,.171],.021)
      hardStop(b,add(pad,[0,-.031,.089]),steel)
      g.beam(steel,pad,arm(-.061,0,-.217),.113,.071,.009)
    }
  }
  // Low glare lighting between the ceiling ribs.
  for(const z of [-.261,.451]){
    g.box(black,p(0,1.324,z),[.827,.198,.183],.023)
    compressorLamp(b,p(0,1.229,z),.689,white)
  }
}
