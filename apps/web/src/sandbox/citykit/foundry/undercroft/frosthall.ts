// Cold districts use an occupied warm strip inside an open spandrel.
// A supply bridge presses an air seal against the windward half railing.
// It returns through the low drum and oil separator behind each tenancy.
import { add, unit, Y, Z, type V } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import { type Bench } from '../../market/craft.ts'
import { alloy, carbon, lateral, seal, shade, sides, skin, socketHead, steel, tau, vertical } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import { rib, onBay, type Bay } from './structure.ts'
import {
  aft, amber, anchor, bearing, black, bronze, chalk, cool, dropSeat, front, iron,
  ivory, lane, lead, left, mark, rear, right, span, stations, walk,
} from './site.ts'

const oxide=metal.enamel(0x8e4b30)
const zinc=metal.satin(0x7f8584)
const insulator=metal.ceramic(0x999c96)
const guard=metal.enamel(0x394749)
const blued=metal.carbon(0x363c3e)
const membrane=metal.elastic(0x434746)
const ribs=[-3.691,.157,3.522]

function sole(b:Bench) {
  const {g,fine}=b
  walk(b,span)
  for(const side of sides){
    const u=side*2.511
    g.box(blued,[u,.21,-.812],[3.404,.368,1.144],.033)
    g.box(iron,[u,.394,-.721],[3.399,.051,.924],.007)
    g.box(zinc,[u,.208,1.91],[3.421,.322,.264],.027)
  }
  g.box(blued,[0,.196,-.513],[1.69,.354,.631],.018)
  g.box(lead,[0,.386,-.51],[1.76,.059,.512],.007)
  g.box(guard,[0,.227,1.932],[1.689,.294,.235],.021)
  for(const [i,x] of ribs.entries()){
    g.loft(i===1?guard:carbon,[
      [-2.287,.344,.157,.037,0,.179],[-1.638,.433,.21,.047,0,.21],
      [-.417,.362,.121,.023,0,.121],[1.363,.261,.123,.009,0,.131],
      [2.303,.353,.157,.012,0,.157],
    ],[x,0,0],front)
    const foot:V=[x,.301,2.194]
    g.box(guard,foot,[.511,.229,.44],.029)
    if(fine)for(const s of sides){
      anchor(b,add(foot,[.167*s,-.018,.22]),Z,.029)
      weep(g,add(foot,[.167*s,-.017,.22]),[.009,-.073,0],Z,.044,i*63+s)
    }
  }
}

const fold:Bay[]=[
  [1.954,.229,2.398,.229,.218],[1.882,.729,2.388,.762,.246],
  [2.041,1.611,2.433,1.632,.13],[2.049,3.109,2.472,3.127,.151],
  [1.873,3.544,2.261,3.797,.161],[1.813,3.939,1.868,4.318,.185],
  [.461,4.027,.427,4.552,.174],[-.273,3.944,-.388,4.434,.171],
  [-.768,3.467,-1.158,4.098,.219],[-.902,2.948,-1.528,3.104,.194],
  [-.733,1.109,-1.773,1.041,.313],[-.677,.283,-1.832,.261,.319],
]
function bridges(b:Bench){
  const {g,fine}=b
  for(const [j,x] of ribs.entries()){
    const profile=fold.map(([a,r,c,t,d],i):Bay=>{
      const dx=j===1?-.181*Math.sin(i*.33):j===0?.119*i/11:-.112*i/11
      const z=j===1&&i<5?.031:0
      return [a+z,r,c+z,t,d*(j===1?1.174:1),dx]
    })
    rib(g,blued,x,profile)
    for(const s of sides){
      const line=profile.map(([a,r,c,t,d,dx],i):Bay=>{
        const foot=i===0||i===profile.length-1?.045:0
        return [a,r+foot,c,t+foot,.026,(dx??0)+s*d]
      })
      rib(g,iron,x,line,.082,.951)
    }
    for(let i=0;i<profile.length-1;i++){
      const a=profile[i],q=profile[i+1]
      const length=Math.hypot(q[0]-a[0],q[1]-a[1])
      const t=Math.min(.101,.016/length)
      const cover=[onBay(a,q,t,a[4]+.028),onBay(a,q,1-t,q[4]+.028)]
      const stock=i===1&&j===1?oxide:i>6?zinc:i===0?lead:insulator
      rib(g,stock,x,cover,.834,i===6?1.12:1.086)
      if(fine&&i!==0&&i!==9){
        const strap=[onBay(a,q,.447,a[4]*.529+q[4]*.471+.051),
          onBay(a,q,.493,a[4]*.483+q[4]*.517+.051)]
        rib(g,guard,x,strap,.926,1.147)
        for(const s of sides){
          const [a,y,c,t,r,dx=0]=strap[0]
          // The strap teeth project into the pressure cover. A removable
          // bolt head lies outside the rubbing face on each long plate.
          if(length>.601){
            const centre=x+dx+s*(r-.073)
            const normal=unit([0,t-y,c-a])
            const j=onBay(profile[i],profile[i+1],.247,0),topping=i===6?1.12:1.086
            const base:V=[centre,j[1]+topping*(j[3]-j[1]),j[0]+topping*(j[2]-j[0])]
            socketHead(g,base,normal,.016)
          }
        }
      }
    }
  }
  // The leading edge of the supply case hangs from the heavy end webs.
  const at:V=[-.131,4.246,.767]
  g.loft(guard,[
    [-3.739,.301,.428,.125,0,.09],[-3.179,.348,.66,.17,.005,.053],
    [-1.8,.261,.606,.138,.062,-.104],[.731,.274,.682,.095,.084,-.117],
    [3.28,.359,.619,.061,.032,-.097],[3.853,.231,.483,.045,.015,-.061],
  ],at,lateral)
  dropSeat(b,[0,bearing,lane])
  for(const j of [0,2]){
    const x=ribs[j]
    const side=j-1
    g.box(black,[x+.244*side,4.238,.674],[.246,.81,1.142],.101)
    g.box(zinc,[x+.357*side,4.212,.663],[.151,.683,.989],.047)
  }
}

function walls(b:Bench) {
  const {g,fine}=b
  for(const x of stations){
    g.box(seal,[x,1.96,-1.712],[2.662,2.983,.271],.097)
    for(const s of sides){
      const u=x+.97*s
      g.box(guard,[u,1.92,-1.592],[.269,3.202,.54],.049)
      g.box(zinc,[u,1.97,-1.347],[.211,2.809,.071],.016)
      g.box(blued,[u,1.976,-1.564],[.239,3.083,.352],.029)
    }
    for(let i=0;i<5;i++){
      const c:V=[x,1.967+(i-2)*.557,-1.47]
      const w=i===2?1.064:.98
      g.loft(i===2?guard:membrane,[
        [-.158,w-.06,.219,.055],[-.063,w,.266,.039],
        [.079,w,.263,.027],[.117,w-.043,.231,.024],
      ],c,front)
    }
    g.box(iron,[x,1.97,rear-.044],[.573,.277,.067],.018)
    g.box(zinc,[x,1.97,rear-.017],[.269,.197,.034],.006)
    if(fine)for(const s of sides)for(const t of sides){
      socketHead(g,[x+.207*s,1.97+.079*t,rear-.0105],Z,.011)
    }
  }
}

export function frosthall(b:Bench){
  sole(b)
  bridges(b)
  walls(b)
  rails(b)
  condensers(b)
  diffuser(b)
  frostBreaks(b)
}

// Impact beam and heated arm rest. One manually reset discharge lever per
// heater coil. The outside cover is set down to make space for a boot.
function rails(b:Bench) {
  const {g,fine}=b
  const contact=metal.turned(0x99836c)
  const offset=2.019
  for(let i=0;i<2;i++){
    const west=i===0
    const lo=ribs[i]+.133,hi=ribs[i+1]-.167,x=(lo+hi)/2,d=hi-lo
    const plate:V=[x,.593,offset]
    g.loft(blued,[
      [-d/2-.131,.222,.133,.031],[-d*.386,.318,.181,.077],
      [.322*d,.316,.186,.041],[d*.5+.128,.163,.109,.021],
    ],plate,lateral)
    const run:V=[x,1.44,2.114]
    const length=d*.5+.119
    g.pipe(contact,add(run,[-length,0,0]),add(run,[length,0,0]),.064,fine?18:8)
    const core=add(run,[0,-.158,.014])
    g.box(guard,core,[length*2,.211,.224],.039)
    g.box(black,add(core,[0,-.069,.088]),[d,.081,.074],.007)
    g.box(amber,add(core,[0,-.077,.123]),[d*.951,.028,.011],.003)
    for(const sign of sides){
      const a=add(run,[sign*(length-.316),0,0])
      g.band(iron,a,-.062,.062,.087,.052,.008,fine?18:8,lateral)
      if(fine){
        g.band(blued,a,-.046,.046,.093,.08,.004,18,lateral)
        socketHead(g,add(a,[0,0,.092]),Z,.017)
      }
    }
    const count=west?4:3
    const pitch=(d-.234)/count
    for(let k=0;k<count;k++){
      const side=k===0?-1:1
      const u=x+(k-(count-1)/2)*pitch
      const p:V=[u,.749,2.136]
      const stain=(k===0&&west)||(k===2&&!west)
      rib(g,stain?guard:lead,u,[
        [1.882,.331,2.156,.331,pitch*.398],
        [1.926,.876,2.219,.901,pitch*.479],
        [2.049,1.091,2.209,1.122,pitch*.448],
      ])
      g.box(blackened,add(p,[0,-.063,.076]),[.756*pitch,.177,.053],.018)
      const blades=fine?13:5
      for(let j=0;j<blades;j++){
        const xx=u+.641*pitch*((j+.5)/blades-.5)
        g.beam(j===3?bronze:iron,[xx-.019,.622,2.243],[xx+.032,.754,2.243],.023,.018)
      }
      if(fine){
        g.box(stain?oxide:blued,[u,.897,2.219],[.612*pitch,.129,.027],.006)
        g.box(zinc,[u-.173*pitch,.888,2.231],[.157*pitch,.105,.039],.007)
        mark(b,[u+.079*pitch,.897,2.2325],stain?'DRAIN':'HA'+(k+1),.051)
        for(const s of sides)socketHead(g,[u+s*.319*pitch,.694,2.2385],Z,.016)
        scuff(g,[u+.197*pitch,1.307,2.24],[u+.259*pitch,1.303,2.24],Z,.006,k,alloy)
      }
      const bracket:V=[u+side*pitch*.383,1.063,2.097]
      g.box(zinc,bracket,[.086,.443,.142],.012)
      if(fine)socketHead(g,add(bracket,[0,.081,.071]),Z,.017)
    }
    // Shield the west edge against pressure from a crosswind. The stack
    // narrows at eye height. Its bottom half masks the exposed return coil.
    if(west){
      const u=-2.774
      g.loft(guard,[
        [.819,.609,.107,.017],[1.582,.673,.132,.047],
        [2.626,.555,.148,.026,-.077],[3.22,.406,.098,.019,-.238],
      ],[u,0,2.362],vertical)
      const rail:V=[u-.038,2.259,2.476]
      g.box(black,rail,[.836,1.389,.083],.019)
      g.box(membrane,add(rail,[0,-.149,.031]),[.744,.856,.066],.009)
      const bands=fine?15:8
      for(let j=0;j<bands;j++){
        const y=1.762+.682*j/(bands-1)
        const p:V=[u-.038,y,2.539]
        g.loft(j===0?oxide:zinc,[
          [-.345,.013,.036,.003,-.001], [.306,.015,.034,.003,.004],
        ],p)
      }
      g.box(guard,add(rail,[0,.453,.056]),[.721,.337,.054],.012)
      mark(b,add(rail,[0,.472,.083]),'12',.232,chalk)
      const reset=add(rail,[.487,-.607,.017])
      g.band(black,reset,-.133,.043,.072,0,.006,fine?19:8,front)
      g.band(oxide,reset,.036,.058,.052,0,.006,fine?19:8,front)
      g.beam(oxide,add(reset,[0,.023,.057]),add(reset,[-.013,-.113,.057]),.043,.03,.003)
      if(fine){
        mark(b,add(rail,[0,.209,.0415]),'EAST RETURN',.062,chalk)
        for(const s of sides)for(const t of sides){
          const pos=add(rail,[s*.379,t*.631,.0415])
          socketHead(g,pos,Z,.012)
          if(t>0)weep(g,pos,[-.009*s,-.211,0],Z,.032,73+s)
        }
      }
    }
  }
}
const blackened=metal.satin(0x262a2c)


// Two positive displacement blowers are slung under the insulated bays.
// Offset separators allow the cold return and supply lines to pass.
function condensers(b:Bench){
  const {g,fine}=b
  const n=fine?22:8
  for(const [index,x] of stations.entries()){
    const s=index===0?-1:1
    const c:V=[x,.814,-2.043]
    const p=(d:number,y:number,z:number)=>add(c,[s*d,y,z])
    for(const u of [-.96,.91]){
      const shoe=p(u,-.493,.061)
      g.box(blued,shoe,[.222,.196,.763],.017)
      g.box(steel,add(shoe,[0,-.084,.418]),[.296,.119,.781],.016)
      if(fine){
        for(const t of sides)anchor(b,p(u+.062*t,-.503,-.3205),aft[0],.018)
        weep(g,p(u-.062,-.514,-.3205),[0,-.048,0],aft[0],.041,39)
      }
    }
    const centre=add(c,[0,-.021,.05])
    g.band(guard,centre,-1.197,1.209,.449,0,.059,n,lateral)
    g.box(guard,p(0,-.081,.412),[2.474,.474,.456],.048)
    // Offset compressor fins, safety clutch and insulated flex boot.
    for(let k=0;k<3;k++){
      const u=[-.904,.157,.877][k]
      const a=p(u,-.021,.05)
      const stock=k===2?oxide:zinc
      g.band(blued,a,-.095,.095,.472,.38,.015,n,lateral)
      g.band(stock,a,-.069,.069,.484,.459,.01,n,lateral)
      if(fine){
        const flange=add(a,[0,-.162,-.439])
        g.box(lead,flange,[.173,.103,.074],.012)
        for(const t of sides)socketHead(g,add(flange,[.047*t,0,-.037]),aft[0],.014)
        g.box(iron,add(a,[0,-.394,-.214]),[.161,.129,.112],.014)
      }
    }
    const nt=fine?11:4
    for(let k=0;k<nt;k++){
      const a=p(-.679+.665*(k+.5)/nt,-.021,.05)
      g.band(k===2?steel:iron,a,-.012,.012,.487,.415,.004,n,lateral)
    }
    const bottle=p(.566,.814,-.118)
    const height=index===0?1.293:1.855
    const chiller=metal.satin(0x586266)
    g.turn(chiller,bottle,[
      [-.546,.059],[-.413,.141],[-.339,.193],[-.297,.218],
      [height-.311,.218],[height-.246,.207],[height-.213,.17],
      [height-.118,.083],[height-.028,.071],[height-.028,0],
    ],n,vertical)
    for(let i=0;i<2;i++){
      const a=add(bottle,[0,i?height-.438:.049,0])
      g.band(guard,a,-.059,.059,.243,.217,.007,n,vertical)
      g.box(lead,add(a,[0,-.002,.256]),[.408,.138,.336],.014)
      if(fine){
        g.band(zinc,a,-.041,.041,.248,.23,.005,n,vertical)
        for(const t of sides){
          const ear=add(a,[.233*t,0,.092])
          g.box(iron,ear,[.095,.126,.146],.011)
          anchor(b,add(ear,[0,0,-.073]),aft[0],.016)
        }
      }
    }
    const supply=add(bottle,[0,height-.043,0])
    formedTube(g,bronze,[supply,add(supply,[0,.321,0]),add(supply,[-s*.379,.321,0]),
      add(supply,[-s*.379,.321,.716])],.049,.113,n)
    if(fine){
      gland(g,add(supply,[0,.086,0]),Y,.049,17)
      gland(g,add(supply,[-.379*s,.321,.172]),Z,.049,17)
    }
    const trunk=p(-.717,1.916,.033)
    g.loft(carbon,[[-1.657,.214,.186,.073,0,-.09],
      [-1.286,.196,.181,.061,0,-.037],[-.083,.139,.143,.037,0,-.021],
      [.634,.169,.155,.026,0,-.039],[.887,.148,.158,.039,0,-.334],
    ],trunk,vertical)
    for(const y of [-1.109,-.839,-.611,-.287,.31]){
      const q=add(trunk,[0,y,.067])
      g.box(blued,q,[.424,.105,.443],.014)
      if(fine){
        g.box(zinc,add(q,[0,0,-.218]),[.371,.069,.022],.004)
        for(const t of sides)anchor(b,add(q,[.147*t,0,-.229]),aft[0],.012)
      }
    }
    const joint=p(-.359,2.809,.303)
    g.box(guard,joint,[2.224,.291,.576],.022)
    const fan:V=[x-.188*s,2.108,-1.927]
    g.band(black,fan,-.128,.154,.298,0,.024,n,aft)
    g.band(zinc,fan,.119,.193,.326,.269,.016,n,aft)
    g.band(iron,fan,.124,.211,.101,0,.017,n,aft)
    g.band(oxide,fan,.204,.223,.061,0,.004,n,aft)
    for(let i=0;i<7;i++){
      const a=tau*i/7
      const pos=(v:number,r:number,d:number):V=>add(fan,[r*Math.cos(v),r*Math.sin(v),-d])
      g.beam(lead,pos(a,.083,.166),pos(a+.37,.294,.166),.048,.039,.007)
      if(fine){
        socketHead(g,pos(a,.296,.193),aft[0],.012)
        g.pipe(blackened,pos(a,.307,.196),pos(a,.046,.217),.005,6)
      }
    }
    if(fine)for(const q of [.126,.163,.192,.226,.259])g.band(blackened,fan,.199,.206,q+.004,q-.004,.002,26,aft)
  }
}

// A box-girder main has separate outlets. The eastern evaporator is still
// jacketed. The western one has a replacement manifold and exterior filter.
function diffuser(b:Bench){
  const {g,fine}=b, n=fine?16:6
  for(const [i,x] of stations.entries()){
    const s=i===0?-1:1
    const a:V=[x-s*.148,4.118,-.643]
    const crown=add(a,[0,.437,0])
    // Deep return line bridges and a regulator on the intake deck.
    g.loft(blued,[
      [-1.466,.658,.186,.074,0,-.301],[-1.183,.586,.263,.062,0,-.269],
      [-.511,.471,.291,.039,0,.022],[.11,.391,.218,.037,0,.122],
      [.849,.373,.248,.031,0,.197],
    ],a,front)
    const coupler=add(a,[0,-.316,-1.131])
    g.box(lead,coupler,[1.127,.288,.637],.057)
    if(fine){
      for(let j=0;j<4;j++){
        const head=add(a,[-.549+.366*j,-.283,-1.466])
        g.band(iron,head,-.048,.017,.072,0,.007,n,aft)
        socketHead(g,add(head,[0,0,-.017]),aft[0],.034)
        scuff(g,add(head,[-.081,-.038,0]),add(head,[.057,-.068,0]),aft[0],.022,45+j)
      }
    }
    const bonnet=add(crown,[0,-.201,.112])
    g.loft(i===1?insulator:zinc,[
      [-.122,.409,.554,.096],[.174,.42,.458,.058],[.287,.366,.389,.049],
    ],bonnet,vertical)
    const head=add(bonnet,[0,.288,0])
    g.band(iron,head,-.039,.071,.321,0,.017,n,vertical)
    g.band(blued,head,.033,.103,.245,0,.007,n,vertical)
    g.band(i===1?oxide:lead,head,.084,.119,.213,0,.006,n,vertical)
    g.box(iron,add(head,[0,.11,0]),[.327,.098,.071],.008)
    if(fine)for(let k=0;k<8;k++){
      const a=tau*k/8
      socketHead(g,add(head,[.278*Math.cos(a),.071,.278*Math.sin(a)]),Y,.021)
    }
    const air:V=[i?x+.045:x-.155,4.079,1.343]
    const w=i===0?1.316:1.027
    g.loft(blued,[
      [-.561,w+.059,.266,.039,0,.099],[-.094,w,.232,.037,0,.09],
      [.172,w-.061,.174,.032,0,.039],[.372,w-.117,.09,.029,0,-.048],
    ],air,front)
    g.box(black,add(air,[0,-.076,.374]),[w*1.631,.11,.044],.012)
    g.box(i?cool:ivory,add(air,[0,-.062,.399]),[w*1.578,.051,.01],.003)
    g.box(lead,add(air,[0,-.022,.074]),[w*1.91,.083,.736],.008)
    // Individual nozzle slots project from the angled nose. Give the
    // supply fins an honest through gap rather than a painted grate.
    const vents=fine?27:10
    for(let j=0;j<vents;j++){
      const pos=add(air,[((j+.5)/vents-.5)*w*1.643,-.159,.324])
      g.beam(j===3?iron:zinc,add(pos,[.018,.061,-.044]),
        add(pos,[-.023,-.093,.11]),fine?.036:.058,.023,.004)
    }
    if(fine){
      for(let j=0;j<5;j++){
        const q=add(air,[(j-2)*w*.367,.112,.193])
        g.box(zinc,q,[w*.298,.064,.179],.009)
        for(const t of sides)anchor(b,add(q,[.113*w*t,0,.0895]),Z,.011)
      }
    }
  }
  // Retention collars on the header. The wider unit points downstream
  // so its inspection aperture is accessible from the east landing.
  for(const s of sides){
    const x=s<0?-3.97:3.841
    const pos:V=[x,4.207,.682]
    const ax=s<0?left:right
    g.band(black,pos,-.07,.138,.314,0,.021,n,ax)
    g.band(insulator,pos,.123,.173,.262,.181,.018,n,ax)
    g.band(guard,pos,.128,.171,.14,0,.007,n,ax)
    g.band(oxide,pos,.157,.226,.093,0,.009,7,ax)
    if(fine)for(let k=0;k<9;k++){
      const a=k*tau/9
      socketHead(g,add(pos,[.173*s,.22*Math.cos(a),.22*Math.sin(a)]),ax[0],.012)
    }
  }
  const x0=-3.193
  const trunk:V=[x0,0,2.27]
  formedTube(g,guard,[
    [x0,1.224,2.27],[x0,3.394,2.27],[x0,3.854,1.894],[x0,4.457,1.379],[x0,4.457,.744]
  ],.168,.333,n)
  for(const y of [1.387,3.343]){
    const at=add(trunk,[0,y,0])
    g.band(iron,at,-.084,.084,.207,.146,.01,n,vertical)
    g.box(blued,add(at,[-.317,0,-.025]),[.471,.153,.204],.029)
    if(fine){
      g.band(oxide,at,-.034,.034,.214,.201,.004,n,vertical)
      for(const t of sides)anchor(b,add(at,[-.343+.116*t,0,.077]),Z,.012)
    }
  }
  const lines=[0,1,2]
  for(const k of lines){
    const x=.039+k*.088
    const leg=2.365-k*.073
    const y=4.511+.055*k
    formedTube(g,k===1?bronze:seal,[[x,2.178,leg],[x,3.26,leg],[x,4.267,1.809],
      [x,y,1.457],[x,y,.486],[x+.427,y,.486],[x+.427,4.328,.486]],
      .028,.119,n)
    if(fine)gland(g,[x,3.094,leg],Y,.028,17)
  }
  // Replaceable armoured service box on the heated centre blade.
  const c:V=[.056,2.068,2.429]
  g.box(guard,c,[.463,.616,.203],.033)
  g.box(lead,add(c,[0,-.028,.089]),[.401,.473,.083],.018)
  g.box(blackened,add(c,[0,-.028,.125]),[.369,.409,.031],.009)
  mark(b,add(c,[0,.087,.1405]),'AIR',.083)
  g.box(amber,add(c,[0,-.04,.144]),[.219,.026,.012],.003)
  if(fine){
    for(const s of sides)for(const t of sides)anchor(b,add(c,[.156*s,-.028+t*.17,.1405]),Z,.011)
    for(let j=0;j<3;j++){
      const pos=add(c,[-.089+j*.089,-.14,.144])
      g.box(j===0?oxide:steel,pos,[.062,.049,.009],.002)
    }
  }
}

// Removable thermal blankets. Pinch the quilt at the lacing and give the
// surface a second, independent pattern of needle scars. A rough upper
// cord casts its own shadow against the compressed hem.
function frostBreaks(b:Bench){
  const {g,fine}=b
  const wrap=metal.cord(0x57574e)
  const sample=(u:number,v:number,k:number,x:number):V=>{
    const u1=u*6,v1=v*2
    const height=Math.sin(u1*Math.PI)**2*Math.sin(v1*Math.PI)**2
    const drape=.005*Math.cos(tau*(u+k+v))+.003*Math.sin(34.24*u+36.74*v+13.1*k)
    const hem=Math.sin(v*Math.PI)**.5*Math.sin(u*Math.PI)**.5
    return [x+(u-.5)*1.781,1.967+k*.557+(v-.5)*.422,-1.371+hem*(.029+.016*height+drape)]
  }
  for(const x of stations){
    const s=x<0?-1:1
    for(const k of [-2,-1,1,2]){
      const count=fine?36:8,h=fine?12:4
      const rows=Array.from({length:h+1},(_,j)=>Array.from({length:count+1},(_,i)=>sample(i/count,j/h,k,x)))
      const tone=k===-1&&s<0?wrap:membrane
      skin(g,rows,(j,i)=>shade(tone,.926+(j%6?.141:-.077)+(i%6?.01:-.088)+.052*Math.cos(11*i-4*j)))
      if(fine)for(const t of sides){
        const end:V=[x+.867*t,1.967+k*.557,-1.348]
        g.box(guard,end,[.064,.417,.04],.005)
        for(const k of [-1,0,1]){
          const pos=add(end,[0,k*.151,.02])
          anchor(b,pos,Z,.01)
        }
      }
    }
    const reset:V=[x+.64*s,1.97,-1.351]
    g.box(black,reset,[.286,.226,.052],.018)
    g.box(lead,add(reset,[0,0,.024]),[.218,.176,.027],.007)
    if(fine)mark(b,add(reset,[0,.017,.0375]),s<0?'A4':'B4',.081)
  }
  // Condensate drain and low-pressure regulator. A capillary runs back
  // to the pilot valve inside the winter lid.
  const c:V=[3.563,2.061,2.456]
  g.box(guard,c,[.438,.907,.124],.02)
  const n=fine?28:9,face=add(c,[0,.244,.058])
  g.band(zinc,face,-.026,.043,.164,0,.009,n,front)
  g.band(black,face,.023,.059,.151,.112,.004,n,front)
  g.band(chalk,face,.032,.053,.128,0,.004,n,front)
  g.band(lead,face,.051,.064,.034,0,.004,n,front)
  const point=(r:number,a:number,d:number):V=>add(face,[r*Math.cos(a),r*Math.sin(a),d])
  g.beam(oxide,point(.02,.971,.059),point(.093,.971,.059),.012,.007)
  const knob=add(c,[.037,-.204,.051])
  g.band(black,knob,-.019,.04,.084,0,.004,n,front)
  g.band(oxide,knob,.033,.066,.067,0,.006,8,front)
  g.box(zinc,add(knob,[0,0,.068]),[.021,.091,.019],.002)
  if(fine){
    for(let i=0;i<21;i++){
      const a=-.532+i*.209
      g.beam(i<=4?oxide:iron,point(i%5?.087:.069,a,.053),point(.104,a,.053),.0031,.003)
    }
    for(const s of sides)for(const t of sides){
      const q=add(c,[.171*s,.387*t,.062])
      socketHead(g,q,Z,.013)
    }
    mark(b,add(c,[.019,-.35,.062]),'BLEED',.043)
    weep(g,add(c,[.084,.117,.062]),[.002,-.158,0],Z,.044,39)
  }
  formedTube(g,bronze,[[3.751,2.116,2.394],[3.928,2.116,2.394],[3.928,1.282,2.394],
    [3.928,1.282,2.062],[3.523,1.282,2.062]],.021,.085,fine?13:6)
  for(const y of [1.476,1.956]){
    const at:V=[3.928,y,2.394]
    g.band(zinc,at,-.029,.029,.043,.017,.002,n,vertical)
    g.box(blued,add(at,[-.159,0,-.029]),[.343,.056,.073],.004)
    if(fine)socketHead(g,add(at,[-.091,0,.0075]),Z,.011)
  }
}
