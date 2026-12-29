import { metal } from '../../port/metalwork'
import { type V, Z } from '../../vessel/geometry'
import { pair, soot } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, flax, navy, nickel,
  paper, rust, steel, tea, vertical, wine } from '../merchants/diningRoom'
import { type Room, gun, kiln, opal, slate, task } from './refectoryKit'

const bean=metal.grit(0x4e3024),linen=metal.cord(0xc9b48a)
const enamel=metal.ceramic(0x3c6760),walnut=metal.grit(0x79502f)
const willow=metal.grit(0x707549),cedar=metal.grit(0x405a4c),red=metal.cord(0x873b35)
const gauze=metal.cord(0xe6d1ac),petal=metal.grit(0xe0a16c)

function clock(r:Room,x:number){
  const {t,at,box}=r
  box(gun,x,1.103,.122,1.53,.412,.068)
  box(steel,x,1.289,.159,1.528,.047,.068)
  t.turn(gun,at(x,1.954,.089),[[0,.193],[.052,.216],[.09,.214],[.095,.19],
    [.063,.188]],16,r.view)
  t.pipe(chalk,at(x,1.954,.108),at(x,1.954,.161),.197,16)
  for(let j=0;j<12;j++){
    const a=Math.PI*j/6,c=Math.cos(a),s=Math.sin(a)
    const tick=(d:number,h:number,z:number)=>at(x+d*c-h*s,1.954+d*s+h*c,z)
    const d=j%3?.147:.126
    t.face([tick(d,-.006,.1606),tick(d,.006,.1606),
      tick(.176,.006,.1631),tick(.176,-.006,.1631)],gun,Z)
  }
  t.beam(coal,at(x-.109,2.004,.165),at(x+.014,1.947,.165),.019,.012)
  t.beam(coal,at(x-.009,1.949,.174),at(x+.085,2.057,.174),.01,.012)
  t.pipe(rust,at(x,1.954,.154),at(x,1.954,.192),.018,7)
  // Heat-safe enamel curb and folded cap behind the returns clock.
  // The lower edge remains clear of the service door on its left.
  box(walnut,x,1.936,.11,1.299,1.081,.031)
  box(gun,x,2.448,.243,1.483,.086,.324)
  box(opal,x,2.401,.321,1.187,.029,.079)
  for(const s of pair)box(steel,x+s*.639,1.908,.124,.039,.997,.064)
  r.light(x,2.379,.39,.84,1.146,false,.37)
}

// Two copper green-bean dispensers with closed upper inspection lids,
// tapered weigh hoppers and shut-offs over a removable black catch tray.
function hoppers(r:Room,x:number,w:number){
  const {box,at,t,dry,ice}=r
  box(slate,x,1.504,.146,w,2.279,.101)
  box(ash,x,.414,.352,w-.084,.796,.536)
  box(nickel,x,.807,.383,w+.05,.095,.686)
  box(coal,x,.88,.421,w-.249,.067,.51)
  const a=x-w*.189
  for(const s of pair){
    const u=a+s*.44
    t.turn(s===1?ice?steel:brass:bean,at(u,1.014,.483),[[0,.051],[.104,.064],
      [.324,.253],[.972,.259],[1.041,.192],[1.049,0]],12,vertical)
    for(const y of [1.405,1.924])t.pipe(s===1?gun:brass,at(u,y,.483),at(u,y+.057,.483),.276,12)
    box(steel,u,1.66,.725,.111,.425,.072)
    box(s===1?bean:flax,u,1.658,.762,.069,.336,.028)
    t.pipe(steel,at(u,1.533,.181),at(u,1.533,.436),.093,8)
    t.pipe(brass,at(u,1.057,.487),at(u,1.057,.692),.042,8)
    box(ash,u,1.065,.687,.33,.061,.041)
  }
  const u=x+w*.254
  box(dry?elm:enamel,u,1.518,.199,w*.38,1.096,.102)
  for(let i=0;i<3;i++){
    const y=.926+i*.282
    const side=i===1?-.076:.043
    box(i===1?flax:linen,u+side,y,.447,1.09,.176,.497)
    box(walnut,u+side*.776,y+.052,.697,.473,.079,.029)
  }
  box(brass,x,2.413,.424,w+.022,.138,.721)
  box(opal,x-.033,2.333,.719,w-.278,.044,.106)
  r.light(x,2.312,.723,w*.402,1.084)
}

function ovenTools(r:Room,x:number,w:number){
  const {box,t,at,dry}=r
  box(dry?kiln:elm,x,1.485,.123,w,2.647,.117)
  box(ash,x,.412,.607,w-.096,.792,1.103)
  box(chalk,x,.816,.613,w+.041,.111,1.127)
  const a=x-w*.281
  box(steel,a,1.744,.248,1.447,1.705,.216)
  for(const s of pair){
    const u=a+.338*s
    box(tea,u,1.707,.39,.634,1.56,.139)
    box(soot,u,1.779,.448,.515,1.21,.061)
    for(let j=0;j<5;j++){
      const y=1.277+j*.216
      box(slate,u,y,.493,.516,.032,.074)
      if(j<3||s===1)box(j===1?paper:linen,u,y+.047,.485,.423,.074,.071)
    }
    box(brass,u+.209,1.61,.527,.047,.379,.077)
  }
  const q=x+w*.147
  box(brass,q,2.101,.222,1.778,.086,.139)
  for(const s of pair){
    const u=q+s*.337
    const k=s===1?.223:.265
    t.pipe(flax,at(u,1.444,.284),at(u,2.38,.284),.035,8)
    r.pan(s===1?walnut:flax,u,1.568,.286,k*2,.571,.068,.084)
    box(brass,u,2.131,.329,.087,.157,.044)
  }
  box(kiln,x,2.639,.346,w-.062,.114,.57)
  box(opal,x+.172,2.57,.489,w*.73,.037,.104)
  r.light(x+.242,2.574,.606,w*.451,1.093)
}

// Thin textile scrim behind a branching arrangement. The crossed rails
// belong to the wall, while the vase and leaves sit out on the stone.
function screen(r:Room,x:number,w:number){
  const {t,box,at,dry,ice}=r
  box(walnut,x,1.584,.167,w,2.601,.177)
  const n=3,step=(w-.144)/n
  for(let i=0;i<n;i++){
    const a=x+step*(i-1)
    box(i===1?gauze:linen,a,1.577,.259,step-.043,2.436,.05)
    for(const y of [1.107,1.298,2.466])box(ash,a,y,.295,step-.029,.033,.039)
  }
  box(slate,x,.384,.483,w-.055,.744,.738)
  box(ice?steel:ash,x,.779,.478,w+.044,.137,.786)
  const a=x-.329
  t.turn(ice?tea:dry?kiln:enamel,at(a,.841,.537),[[0,0],[.002,.137],
    [.091,.214],[.359,.217],[.461,.089],[.507,.082],[.507,.059],[.324,.069],[.32,0]],13,vertical)
  const branch=(p:V,q:V,k:number)=>t.pipe(walnut,p,q,k,6,k*.42)
  const neck=at(a,1.138,.54),fork=at(a+.049,1.639,.502)
  branch(neck,fork,.031)
  const spread=Math.min(.35*w,1.53)
  for(const [j,path] of [[-.783,.36],[.927,.318],[.273,.865],[-.36,.676]].entries()){
    const dx=path[0]*spread,dy=path[1]
    const u=a+.049
    const atTwig=(k:number)=>at(u+k*dx,1.639+k*dy,.502+.044*k*(j%2?-1:1))
    branch(fork,atTwig(1),.019)
    for(let i=0;i<6;i++){
      const k=.264+i*.137,node=atTwig(k)
      const sign=i%2?-1:1,facing=j%2===1?1:-1
      const v:V=[node[0]+facing*.157,node[1]+sign*.121,node[2]+.041]
      const m=ice&&j===2?paper:j%2===1&&i===4?petal:i%3?cedar:willow
      t.face([node,at(u+k*dx+facing*.056,node[1]+sign*.096,.612),v],m,Z)
      t.face([node,v,at(u+k*dx+facing*.121,node[1]+sign*.026,.576)],m,Z)
    }
  }
  box(ash,x,2.833,.423,w+.046,.132,.633)
  box(opal,x,2.763,.623,w-.218,.027,.111)
  r.light(x,2.736,.732,w*.465,1.186)
}

function curtain(r:Room,x:number,w:number){
  const {t,at,box}=r
  const height=2.687
  box(soot,x,1.565,.139,w,2.754,.123)
  for(const s of pair){
    const a=x+s*w*.367
    const pt=(i:number,y:number)=>at(a+i*.084,y,.194+.1*Math.abs(i%2))
    for(let i=-6;i<6;i++){
      t.face([pt(i,.418),pt(i,height),pt(i+1,height),pt(i+1,.418)],i%2?wine:red,Z)
    }
    box(brass,a,1.109,.259,1.035,.061,.121)
  }
  box(ash,x,.359,.398,w+.022,.679,.687)
  box(wine,x,.697,.465,w-.087,.141,.701)
  box(wine,x,1.159,.259,w-.203,.862,.147)
  const centre=at(x,1.962,.268)
  t.turn(brass,centre,[[-.117,.498],[.039,.544],[.061,.516],[.058,.458],[-.129,.431]],19,r.view)
  t.pipe(tea,at(x,1.962,.166),at(x,1.962,.294),.467,18)
  // A short fan of gilded piano wire, pinned between the two ribs.
  for(let i=-3;i<=3;i++){
    t.beam(i%2?brass:paper,at(x+.027*i,1.582,.276),at(x+.103*i,2.338-.051*Math.abs(i),.314),.022,.017)
  }
  box(brass,x,2.721,.335,w+.004,.09,.454)
  box(opal,x,2.661,.488,w-.137,.046,.115)
  r.light(x,2.631,.586,w*.443,1.057)
}

// An enlarged monochrome contact print in a painted frame. The elevated
// tram partly eclipses the moon and crosses two steel truss bays.
function prints(r:Room,x:number,w:number){
  const {t,at,box}=r
  box(navy,x,1.533,.116,w,2.528,.123)
  box(steel,x,1.814,.183,w-.183,1.601,.114)
  box(chalk,x,1.816,.242,w-.276,1.49,.041)
  box(slate,x,1.823,.263,w-.486,1.313,.022)
  t.pipe(paper,at(x+.786,2.098,.267),at(x+.786,2.098,.281),.357,21)
  const width=w-.49,sill=1.472
  box(gun,x,sill,.281,width,.087,.041)
  box(nickel,x,1.532,.286,width-.047,.042,.056)
  for(const s of pair){
    const a=x+width*.245*s
    box(coal,a,1.321,.282,.114,.308,.034)
    for(const end of pair)t.beam(gun,at(a,1.248,.282),at(a+.372*end,1.464,.301),.041,.034)
    box(soot,a,1.998,.304,.037,.989,.041)
  }
  box(coal,x,2.219,.283,width,.026,.054)
  for(const s of pair){
    const u=x-.291+s*.771
    r.pan(gun,u,1.81,.316,1.472,.456,.097,.081)
    box(steel,u,2.044,.326,1.236,.064,.087)
    box(nickel,u,1.65,.355,1.419,.048,.036)
    for(let i=0;i<5;i++)box(i===3?steel:chalk,u+.238*(i-2),1.869,.368,.192,.159,.022)
    box(coal,u,1.574,.311,1.004,.102,.079)
  }
  t.beam(coal,at(x+.313,2.032,.318),at(x+.531,2.216,.302),.032,.031)
  box(r.field,x,.358,.304,w-.087,.681,.489)
  box(r.bead,x,.706,.348,w+.019,.088,.55)
  box(steel,x,2.787,.292,w+.023,.116,.455)
  box(task,x,2.719,.443,w-.374,.029,.104)
  r.light(x,2.684,.618,w*.419,1.286,true)
}

function niche(r:Room,x:number,w:number){
  const {t,box,at}=r
  const span=w*.341
  box(walnut,x,.376,.42,w,.726,.721)
  box(linen,x,.761,.477,w-.094,.154,.729)
  box(cedar,x,1.385,.216,w-.066,1.052,.305)
  for(const end of pair){
    const a=x+span*end
    box(ash,a,1.725,.20,.441,1.951,.303)
    t.pipe(brass,at(a,1.319,.332),at(a,1.319,.543),.079,9)
    t.pipe(opal,at(a,1.269,.521),at(a,1.764,.521),.096,11)
    t.pipe(brass,at(a,1.726,.521),at(a,1.838,.521),.117,10)
    r.light(a,1.619,.538,.741,.883)
  }
  // Recessed half-sun of fluted ceramic fan tiles over the cushioned niche.
  const centre=at(x,1.363,.268)
  const pt=(i:number,z:number)=>at(x+span*.85*Math.cos(i*Math.PI/19),
    1.363+1.113*Math.sin(i*Math.PI/19),z)
  for(let i=0;i<19;i++){
    const p=pt(i,i%2?.182:.076),q=pt(i+1,i%2?.076:.182)
    t.face([centre,p,q],i%2?petal:paper,Z)
  }
  box(brass,x,1.401,.247,span*1.769,.077,.223)
}

export function feature(r:Room,x:number,w:number){
  switch(r.name){
    case 'PANTRY':return clock(r,x)
    case 'COFFEE':return hoppers(r,x,w)
    case 'BAKEHOUSE':return ovenTools(r,x,w)
    case 'APRICOT':return niche(r,x,w)
    case 'SPRING':return screen(r,x,w)
    case 'INTERVAL':return curtain(r,x,w)
    case 'DAILIES':return prints(r,x,w)
  }
}
