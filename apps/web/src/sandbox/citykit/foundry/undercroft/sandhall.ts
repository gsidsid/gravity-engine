// Open sand walk. One counterweighted arm carries a bank of thin
// refractory shutters over the route. A smaller knife wall under the
// outer end allows grit and heat to bleed out towards the service lane.
import { add, mul, sub, unit, X, Y, Z, type V } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import type { Bench } from '../../market/craft.ts'
import { alloy, carbon, lateral, seal, shade, sides, skin, socketHead, steel, tau, vertical } from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import { rib, type Bay } from './structure.ts'
import {
  aft, amber, anchor, asphalt, bearing, black, bronze, chalk, dropSeat, fire, front, iron,
  lane, lead, left, mark, ochre, rear, right, slab, span, stations, walk,
} from './site.ts'

const zincCover=metal.satin(0x81776a)
const brick=metal.grit(0x73594a)
const cool=metal.enamel(0x39504e)
const dry=metal.grit(0x8c7158)
const flint=metal.ceramic(0x7c604b)
const oxide=metal.enamel(0x693b2b)
const straw=metal.grit(0xb09973)
const brass=metal.turned(0x996f43)
const coal=metal.enamel(0x34312d)
const cable=metal.cord(0x524e46)
const axle:V=[3.47,4.193,-.784]
const west=-3.831

function earth(b:Bench){
  const {g,fine}=b
  walk(b,span)
  // Rear service strips are ballast. Sand falls through the gap leading
  // to the street instead of collecting against the booths.
  for(const x of stations){
    const s=x>0?1:-1
    const base:V=[x,.192,-.916]
    g.loft(brick,[
      [-1.808,.159,.591,.036],[-1.492,.168,.703,.027],
      [1.634,.161,.682,.024],[1.808,.139,.563,.029],
    ],base)
    for(let j=0;j<3;j++){
      const u=x+.343*s+(.109+.912*j-1.11)
      g.box(j===1?dry:brick,[u,.369,-.90],[.899,.096,1.205],.011)
    }
    for(let j=0;j<4;j++){
      const u=x+(.766*j-1.13)
      g.loft(j===0?basalt:asphalt,[
        [-1.731,.172,.124,.018,0,.126],[-1.449,.328,.113,.019,0,.113],
        [1.83,.23,.148,.016,0,.148],[2.14,.247,.179,.011,0,.179],
      ],[u,0,0],front)
      if(fine){
        const p:V=[u,.158,2.14]
        g.box(iron,p,[.431,.19,.043],.008)
        for(const s of sides)anchor(b,add(p,[.149*s,0,.0215]),Z,.022)
      }
    }
  }
  // Deliberately unequal feet. This is a pivoting shade and one
  // freestanding windbreak, with no occupied floor above them.
  const shoe:V=[3.527,.264,-1.828]
  g.box(basalt,shoe,[1.294,.5,1.317],.053)
  cast(g,dry,[3.633,.572,-2.531],aft,1.163,1.096,1.867,fine,
    {lot:6,ties:[3,3],batter:[.101,.143],pitch:.124})
  cast(g,brick,[west,1.674,-.717],front,.846,3.237,1.059,fine,
    {lot:29,ties:[2,6],batter:[.287,.062],pitch:.116})
  cast(g,dry,[.117,1.037,-1.973],aft,.736,2.049,1.504,fine,
    {lot:77,ties:[2,4],batter:[-.086,.133],pitch:.136})
}
function hinge(b:Bench){
  const {g,fine}=b
  const x=axle[0]
  const riser:Bay[]=[
    [-.361,.196,-2.238,.231,.421],
    [-.819,1.238,-1.908,1.061,.393],
    [-.785,2.681,-1.124,2.587,.214],
    [-.541,3.432,-1.013,3.589,.23],
    [-.533,4.157,-1.028,4.199,.265],
  ]
  rib(g,black,x,riser)
  for(const s of sides){
    const profile=riser.map(([a,t,c,r,u]):Bay=>[a,t,c,r,.056,(u-.007)*s])
    profile[0][1]+=.071
    profile[0][3]+=.071
    profile[4][1]-=.04
    profile[4][3]-=.04
    rib(g,oxide,x,profile,.027,.946)
    const centre=add(axle,[.301*s,0,0])
    const ax=s<0?left:right
    g.band(black,centre,-.244,.122,.359,0,.018,fine?31:10,ax)
    g.band(iron,centre,.098,.178,.337,.117,.017,fine?33:10,ax)
    g.band(oxide,centre,.041,.211,.164,0,.006,fine?28:9,ax)
    g.band(bronze,centre,.198,.246,.122,0,.009,8,ax)
    if(fine)for(let i=0;i<12;i++){
      const t=tau*i/12
      socketHead(g,add(centre,[.178*s,.281*Math.cos(t),.281*Math.sin(t)]),ax[0],.021)
    }
  }
  const backbone:Bay[]=[
    [-2.287,2.647,-2.477,2.913,.179],
    [-1.382,3.864,-1.576,4.075,.147],
    [-.239,3.986,-.389,4.461,.153],
    [1.437,4.094,1.411,4.395,.094],
    [2.382,4.251,2.388,4.399,.067],
  ]
  rib(g,coal,x,backbone)
  cast(g,basalt,[3.519,2.643,-2.542],aft,.979,1.501,.586,fine,
    {lot:17,ties:[3,3],batter:[.091,.127],pitch:.11})
  for(const y of [2.086,2.943]){
    g.box(iron,[3.484,y,-2.247],[.967,.083,.666],.007)
    if(fine)for(const s of sides)anchor(b,[3.484+.358*s,y,-2.58],aft[0],.017)
  }
  g.loft(coal,[
    [west-.186,.118,.171,.016,-.083,-.054],[west+.743,.133,.185,.023,-.01,-.028],
    [.462,.148,.202,.016,.012,0],[2.367,.203,.251,.017,.018,.056],
    [3.681,.134,.162,.019,.021,.046],
  ],[0,4.151,.782],lateral)
  dropSeat(b,[0,bearing,lane])
  g.box(iron,[0,4.034,lane],[.46,.178,.329],.016)
}
function bays(b:Bench){
  const {g,fine}=b
  for(const x of stations){
    for(const s of sides){
      const u=x+.759*s
      g.loft(cool,[
        [.314,.146,.263,.019],[.652,.133,.236,.013,-s*.034,.063],
        [1.141,.059,.103,.008,-s*.161,.011],[2.911,.081,.084,.006,-s*.353,-.116],
      ],[u,0,-1.606],vertical)
      g.beam(coal,[u,.742,-1.652],[x-.212*s,1.819,-1.479],.092,.083,.009)
      const y=1.974
      g.box(flint,[u,y,-1.416],[.186,.402,.171],.014)
      g.box(straw,[u,2.797,-1.459],[.264,.131,.134],.013)
      if(fine)for(const sign of sides)anchor(b,[u,y+.136*sign,-1.3305],Z,.015)
    }
    g.box(iron,[x,1.974,-1.474],[1.613,.224,.191],.01)
    g.box(black,[x,2.812,-1.506],[1.751,.112,.118],.011)
    g.box(iron,[x,.689,-1.627],[1.842,.121,.293],.016)
    g.box(lead,[x,1.97,rear-.106],[.401,.51,.176],.016)
    g.box(zincCover,[x,1.97,rear-.034],[.174,.226,.068],.006)
    if(fine)for(const side of sides)for(const sign of sides){
      const at:V=[x+.117*side,1.97+.173*sign,rear-.018]
      g.band(black,at,-.006,.013,.029,.018,.001,13,front)
    }
  }
}

export function sandhall(b:Bench){
  earth(b)
  hinge(b)
  bays(b)
  shadeRack(b)
  apron(b)
  balance(b)
  hangingCloth(b)
  guide(b)
}

// The transverse trunnion and the longitudinal shutter pins are separate
// axes. Pulling the whole roof onto the stops presents its edge to a
// dust front. Every panel can also be cranked out of the stack.
function shadeRack(b:Bench){
  const {g,fine}=b
  const shaft:V=[0,4.193,axle[2]]
  g.band(black,shaft,-3.935,3.793,.123,0,.009,fine?24:9,lateral)
  const upper:V=[west+.086,3.841,-.923]
  g.loft(oxide,[
    [-.725,.269,.479,.033],[-.377,.234,.352,.022],
    [.098,.207,.243,.018,0,-.109],[.384,.232,.215,.023,0,-.148],
  ],upper,vertical)
  const end:V=[west+.072,4.193,axle[2]]
  g.band(coal,end,-.289,.259,.258,0,.017,fine?28:9,lateral)
  g.band(steel,end,-.338,-.281,.167,0,.009,fine?20:8,lateral)
  g.band(brass,end,-.385,-.309,.102,0,.009,7,lateral)
  const spars=[-3.764,-2.581,-1.094,.462,2.047,3.377]
  const lengths=[1.012,1.625,1.877,2.279,2.539,2.41]
  for(let j=0;j<spars.length;j++){
    const u=spars[j],l=lengths[j]
    g.loft(coal,[
      [-1.311,.071,.058,.008,0,4.296],
      [-.792,.084,.133,.012,0,4.223],
      [-.157,.066,.104,.009,0,4.126],[.953,.068,.094,.009,0,4.143],
      [l,.05,.063,.005,0,4.191],
    ],[u,0,0],front)
    g.band(j===3?oxide:iron,[u,4.193,-.784],-.134,.134,.168,.117,.009,fine?18:8,lateral)
    if(fine){
      const c:V=[u,4.196,l]
      g.box(iron,c,[.193,.167,.067],.016)
      socketHead(g,add(c,[0,.011,.0335]),Z,.028)
      weep(g,add(c,[0,.008,.0335]),[.004,-.067,0],Z,.042,j+53)
      for(const t of sides)g.box(zincCover,[u+.109*t,4.184,-1.108],[.104,.252,.061],.007)
    }
    if(!j)continue
    const u0=spars[j-1],w=u-u0
    // Canted ribs shed sand to the west. Successively shorter segments
    // carve a jagged leading edge into the shadow across the street.
    const count=j===1?4:j===5?4:5
    const pitch=w/count
    for(let k=0;k<count;k++){
      const pos=(k+.5)/count,x=u0+w*pos
      const end=Math.min(2.546,l*pos+lengths[j-1]*(1-pos)-.035*(k%3))
      const m=j===2&&k===1?coal:j===4&&k===2?oxide:shade(flint,.806+.206*Math.cos(4.583*j+1.791*k))
      const base:V=[x,4.522,0]
      // Inside the aperture the primary face has a raised, rolled toe.
      // Narrow sections near the nose alternate slits and solid tiles.
      const tile=(a:number,z:number,scale:number,shift:number,at:number)=>{
        const tilt=.107, length=pitch*scale
        const dir:V=[Math.cos(tilt),Math.sin(tilt),0]
        const normal:V=[-Math.sin(tilt),Math.cos(tilt),0]
        g.loft(at===1?shade(m,1.107):m,[
          [a,length/2,.029,.006,shift,-.031+.031*a],
          [z,length/2-.004,.033,.006,shift,.031*z+.007],
        ],base,[Z,dir,normal])
      }
      const start=j===3?-1.567:-1.254
      tile(start,end-.396,.927,0,0)
      if(fine||k%2){
        const spread=.266*pitch
        tile(end-.421,end-.1,.331,-spread,1)
        tile(end-.421,end-.1,.339,spread,1)
      }else tile(end-.421,end-.1,.823,0,1)
      tile(end-.142,end,.939,0,0)
      g.loft(k===0?oxide:lead,[
        [start+.193,.031,.029,.003,-.021,-.097],
        [.783,.033,.041,.004,-.021,-.018],
        [end-.01,.036,.057,.004,-.021,.036],
      ],base,front)
      if(fine){
        // Clevis passing through both sides of the hand change.
        const c:V=[x-.013,4.373,.82]
        g.box(black,c,[pitch*.482,.293,.113],.011)
        anchor(b,add(c,[0,.1465,0]),Y,.014)
        const nose:V=[x-.023,4.55,end]
        g.box(iron,nose,[.081,.094,.033],.003)
        socketHead(g,add(nose,[0,.013,.0165]),Z,.011)
        const a:V=[x-.016,4.381,-1.038]
        g.box(steel,a,[.092,.162,.067],.009)
        g.band(black,a,-.073,.073,.043,0,.004,10,lateral)
      }
    }
    const p:V=[u-w/2,4.335,-1.063]
    g.box(black,p,[w-.019,.127,.146],.009)
    g.box(lead,add(p,[0,.038,.024]),[w-.043,.088,.136],.007)
    if(fine){
      for(let k=0;k<6;k++){
        const t=add(p,[(k-2.5)*w*.152,-.029,-.067])
        g.box(k===2?brass:iron,t,[.117,.079,.039],.004)
      }
    }
  }
  // The near edge carries a small backlit arrow, visible from the lower deck.
  const c:V=[2.721,4.153,2.361]
  g.box(black,c,[1.376,.312,.181],.014)
  g.box(oxide,add(c,[0,-.016,.082]),[1.289,.218,.057],.009)
  mark(b,add(c,[.106,-.016,.1105]),'W 19',.154)
  if(fine)for(const s of sides){
    const pos=add(c,[-.434,-.016,.119+s*.0019])
    g.beam(chalk,pos,add(pos,[.138,s*.059,0]),.018,.024)
    socketHead(g,add(c,[.583*s,-.013,.1105]),Z,.013)
  }
}

// Steel curb and grit traps. The trap is relieved at the centre. Pulling
// the captive stop frees the little tray through the front of the rail.
function apron(b:Bench){
  const {g,fine}=b
  const z=2.251, n=fine?14:6
  const teeth=[-3.734,-2.788,-1.217,-.443,1.079,2.706,3.771]
  g.box(black,[0,.235,1.986],[8.192,.357,.264],.021)
  g.box(oxide,[0,.194,2.176],[8.27,.209,.136],.018)
  for(const [i,u] of teeth.entries()){
    const bent=i===1||i===5
    const height=bent?1.966:1.548
    const x=u+(i%2?.101:-.082)
    g.loft(i===0||i===6?iron:coal,[
      [.191,.094,.262,.012,0,.036],[.498,.078,.178,.019,-.019,.03],
      [1.211,.038,.079,.006,x-u,.098],[height,.049,.058,.006,x-u,.133],
    ],[u,0,z],vertical)
    const heel:V=[u,.326,2.426]
    g.box(iron,heel,[.218,.217,.171],.023)
    if(fine){
      for(const t of sides)socketHead(g,add(heel,[.064*t,.017,.0855]),Z,.018)
      weep(g,add(heel,[.064,.017,.0855]),[-.003,-.071,0],Z,.039,i+13)
    }
    if(bent){
      const collar:V=[x,1.857,2.129]
      g.band(iron,collar,-.12,.119,.091,0,.008,n,lateral)
      for(const t of sides)g.band(bronze,collar,.107*t-.041,.107*t+.041,.108,.073,.006,n,lateral)
      if(fine){
        g.band(lead,collar,-.031,.031,.099,.071,.004,n,lateral)
        socketHead(g,add(collar,[0,0,.099]),Z,.021)
      }
    }
    if(!i)continue
    const a=teeth[i-1],s=teeth[i],centre=(a+s)/2,width=s-a
    const face:V=[centre,.747,2.211]
    const narrow=width<1.11
    if(!narrow){
      const c=add(face,[0,-.097,.026])
      g.loft(blade,[
        [-.218,width*.427,.121,.021],[-.044,width*.469,.149,.017],
        [.223,width*.44,.124,.028],[.267,width*.4,.078,.019],
      ],c,front)
      g.box(black,add(c,[0,.128,.024]),[.835*width,.067,.305],.012)
      const count=fine?19:7
      for(let j=0;j<count;j++){
        const p=add(c,[width*.761*((j+.5)/count-.5),.161,.023])
        g.beam(j===8?lead:oxide,add(p,[-.007,0,-.119]),add(p,[.019,0,.135]),.033,.026,.003)
      }
      const cap=add(c,[0,0,.271])
      g.box(iron,cap,[width*.556,.173,.058],.014)
      g.box(black,add(cap,[0,.011,.022]),[.352,.079,.047],.012)
      g.box(brass,add(cap,[.104,.023,.038]),[.104,.073,.046],.008)
      if(fine)for(const s of sides){
        socketHead(g,add(cap,[s*width*.237,0,.029]),Z,.016)
        scuff(g,add(cap,[.058*s,-.056,.029]),add(cap,[.173*s,-.063,.029]),Z,.012,46+i,steel)
      }
    }else{
      const h=.483
      cast(g,i===3?dry:brick,[centre,.671,2.384],front,width-.176,h,.331,fine,
        {batter:[.114,-.036],lot:41*i,ties:[2,2],pitch:.141})
    }
  }
  // Three tension wires have turnbuckles at opposite ends. The upper
  // contact is a dull, hand-polished alloy and the ends are capped.
  const grip:V=[0,1.484,2.136]
  g.pipe(lead,add(grip,[-3.836,0,0]),add(grip,[3.772,0,0]),.048,n)
  for(const t of sides){
    const pos=add(grip,[t<0?-3.803:3.714,0,0])
    g.band(bronze,pos,-.093,.093,.069,.039,.006,n,lateral)
    const p:V=[t*3.721,.316,2.259]
    g.box(iron,p,[.488,.137,.147],.011)
    if(fine)anchor(b,add(p,[0,0,.0735]),Z,.02)
  }
  for(let i=0;i<3;i++){
    const q:V=[0,.972+i*.147,2.178]
    g.pipe(cable,add(q,[-3.81,0,0]),add(q,[3.703,0,0]),.018,n)
    const p=add(q,[i%2?-2.085:1.387,0,0])
    g.band(brass,p,-.111,.111,.043,.015,.009,n,lateral)
    if(fine)for(const s of sides){
      const stop=add(p,[.143*s,0,0])
      g.band(zincCover,stop,-.05,.05,.028,.017,.005,n,lateral)
      g.band(iron,stop,-.019,.019,.037,.023,.005,6,lateral)
    }
  }
}
const blade=metal.satin(0x645446)


// Mechanical reduction on the inboard side of the pivot. The tensioner
// connects to the two high capstans, clear of the moving tips of the shutters.
function balance(b:Bench){
  const {g,fine}=b,n=fine?18:8
  const lathed=metal.turned(0x8b795a)
  const pawl:V=[3.466,1.763,-.761]
  g.box(iron,pawl,[.591,.806,.416],.031)
  const hub=add(pawl,[0,-.115,.197])
  g.band(coal,hub,-.044,.105,.312,0,.011,n,front)
  g.band(cool,hub,.089,.126,.267,0,.009,n,front)
  g.band(bronze,hub,.111,.173,.097,0,.007,8,front)
  g.band(steel,hub,.147,.184,.067,0,.009,n,front)
  const at=(q:number,r:number,z:number):V=>add(hub,[r*Math.cos(q),r*Math.sin(q),z])
  g.band(alloy,hub,.191,.229,.232,.211,.006,fine?41:11,front)
  for(let j=0;j<4;j++){
    const a=j*tau/4+.218
    g.beam(oxide,at(a,.028,.154),at(a+.327,.221,.211),.031,.051,.006)
  }
  g.pipe(black,at(.562,.206,.203),at(.562,.206,.295),.022,n)
  g.band(fire,at(.562,.206,.268),-.019,.047,.027,0,.006,n,front)
  if(fine){
    for(let i=0;i<26;i++){
      const a=tau*i/26
      const q=at(a,.306,.067)
      g.band(lead,q,-.043,.043,.022,0,.004,8,front)
    }
    for(let i=0;i<6;i++)socketHead(g,at(tau*i/6+.041,.198,.126),Z,.015)
    g.box(oxide,add(pawl,[0,.304,.223]),[.383,.111,.049],.008)
    mark(b,add(pawl,[0,.302,.2475]),'STOW',.058)
  }
  const rod:V=[3.479,0,-.59]
  g.band(seal,rod,2.039,3.184,.143,0,.017,n,vertical)
  g.band(steel,rod,3.081,3.961,.071,0,.011,n,vertical)
  g.band(lathed,rod,3.046,3.242,.174,.069,.012,n,vertical)
  g.box(black,add(rod,[0,3.883,-.112]),[.42,.216,.426],.025)
  for(const y of [2.267,2.753]){
    const pos=add(rod,[0,y,0])
    g.box(cool,add(pos,[0,0,-.191]),[.432,.196,.403],.014)
    g.band(chalk,pos,-.063,.063,.167,.131,.005,n,vertical)
    if(fine)for(const t of sides)anchor(b,add(pos,[.175*t,0,.0105]),Z,.016)
  }
  for(const s of sides){
    const x=s<0?-2.687:2.807
    const upper:V=[x,4.145,s<0?1.581:2.144]
    const lower:V=[x,1.857,2.129]
    g.box(iron,upper,[s<0?.351:1.432,.162,.163],.009)
    g.band(oxide,upper,-.104,.115,.142,0,.007,n,lateral)
    const t=unit(sub(upper,lower))
    for(const sign of sides){
      const a=add(lower,[.074*sign,0,0])
      const q=add(upper,[.074*sign,0,0])
      g.pipe(cable,a,q,.016,n)
      const pos=add(a,mul(t,.379+sign*.123))
      g.pipe(steel,add(pos,mul(t,-.093)),add(pos,mul(t,.092)),.031,n)
      if(fine)for(const k of sides){
        const top=add(pos,mul(t,k*.072))
        g.pipe(lathed,add(top,mul(t,-.022)),add(top,mul(t,.026)),.047,8)
      }
    }
  }
  // Sandproof logic trunk on the other cheek of the pillar, taken clear
  // of the ballast blocks on U bolts. Ends terminate in entry boots.
  const v:V=[3.954,1.578,-1.329]
  g.box(blade,v,[.233,.746,.626],.029)
  g.box(cool,add(v,[.131,.029,.02]),[.069,.526,.542],.019)
  g.box(iron,add(v,[.162,.032,.023]),[.041,.381,.394],.011)
  for(let i=0;i<4;i++){
    const q=add(v,[.186,-.078+i*.074,.031])
    g.box(i===2?amber:coal,q,[.029,.031,.267],.005)
  }
  formedTube(g,coal,[[4.023,1.784,-1.349],[4.023,2.427,-1.349],[4.023,2.787,-.783],
    [4.023,3.968,-.783],[3.721,3.968,-.783]],.043,.138,n)
  if(fine){
    gland(g,[4.023,2.112,-1.349],Y,.043,17)
    gland(g,[4.023,3.331,-.783],Y,.043,17)
    for(const t of sides)for(const sign of sides)socketHead(g,add(v,[.1655,.029+.217*t,.02+.211*sign]),X,.014)
  }
  // A cable pit with an open steel lid and buried conduits behind the
  // rough centre block. Keeping the equipment in the lee slows abrasion.
  const c:V=[.128,1.224,-2.033]
  g.box(black,c,[.563,1.271,.231],.017)
  g.box(zincCover,add(c,[0,-.096,-.121]),[.487,.933,.064],.011)
  for(const s of sides){
    const p:V=[.109+s*.261,0,-2.203]
    g.band(iron,p,.346,1.896,.061,0,.011,n,vertical)
    formedTube(g,lathed,[add(p,[0,.624,0]),add(p,[0,.29,0]),[1.481*s,.29,-2.203],[1.481*s,.29,-1.37]],.048,.139,n)
    g.box(cool,add(p,[0,1.558,.037]),[.152,.197,.494],.012)
    if(fine){
      gland(g,add(p,[0,.844,0]),Y,.061,15)
      anchor(b,add(p,[0,1.558,-.21]),aft[0],.026)
    }
  }
  for(let j=0;j<6;j++)g.box(j===1?ochre:coal,add(c,[0,.021+.061*j,-.146]),[.422,.036,.042],.006)
  const lid=add(c,[0,.681,-.164])
  g.loft(oxide,[
    [-.238,.371,.027,.006,0,-.144],[.194,.387,.028,.007,0,.046],
  ],lid,front)
  if(fine)for(let i=0;i<3;i++){
    const a=add(lid,[-.187+i*.199,.047,.176])
    g.band(iron,a,-.083,.083,.048,.011,.004,n,lateral)
  }
}

// A salvaged kiln curtain intercepts afternoon glare at the west end.
// Both sides are woven independently, with a bound edge between skins.
// Its short, curved hem leaves the lane clear even at the lower corner.
function hangingCloth(b:Bench){
  const {g,fine}=b
  const old=metal.cord(0x554440)
  const newer=metal.cord(0x6d6151)
  const n=fine?37:13,m=fine?29:7
  const strip=(u:number,v:number,offset:number):V=>{
    const bow=Math.sin(Math.PI*u)
    const length=1.106+1.031*(1-u)+.189*bow
    const ripple=Math.cos(3.15*tau*u+.452*v+.416*Math.sin(7*v+3*u))
    const ruffle=.023*Math.cos(7.631*tau*u+3.24*v)
    const torn=.032*Math.sin(tau*u*13.2)*v**5
    return [-3.604+1.988*u+.153*v*(1-u)+.009*v*ripple,
      4.128-.083*bow-v*length+torn,
      -1.991+offset+v*.142+.123*Math.sin(Math.PI*v)*bow+
        (.037+.042*v)*ripple+v*ruffle]
  }
  const layers=[]
  for(const side of sides){
    const rows=Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>strip(i/n,j/m,.005*side)))
    skin(g,rows,(j,i)=>{
      const t=i/n,h=j/m
      const patch=t>.485&&t<.784&&h>.429&&h<.881
      const binding=i===0||i===n||j===m||j===0
      const tone=binding?cable:patch?newer:old
      return shade(tone,.978+.058*Math.cos(.842*i+j*3.038)-.146*h**3,3*Math.sin(.94*i))
    },false,side>0)
    layers.push(rows)
  }
  for(const t of [0,1]){
    skin(g,layers.map(r=>r[t*m]),cable,false,t===0)
    skin(g,layers.map(r=>r.map(row=>row[t*n])),cable,false,t===1)
  }
  const bar:V=[-2.616,4.123,-1.997]
  g.band(coal,bar,-1.193,1.108,.068,0,.011,fine?21:9,lateral)
  for(const x of [-3.733,-2.599,-1.593]){
    g.beam(black,[x,4.173,-.793],[x,4.123,-2.105],.097,.116,.008)
    g.box(lead,[x,4.121,-2.035],[.154,.146,.197],.009)
    if(fine)socketHead(g,[x,4.121,-2.1335],aft[0],.02)
  }
  for(let k=0;k<7;k++){
    const p=strip(k/6,.012,0)
    const c:V=[p[0],4.118,-1.997]
    g.band(k===3?brass:blade,c,-.03,.03,.098,.066,.005,fine?18:8,lateral)
    g.beam(lead,c,add(p,[0,-.079,0]),.036,.047,.003)
    if(fine)g.band(steel,add(p,[0,-.062,0]),-.033,.031,.023,0,.003,11,front)
  }
  if(fine){
    // Reinforced old patch, edge ties and oxidised buckles.
    for(let i=1;i<6;i++){
      const p=strip(i/6,1,.004)
      g.band(brass,p,-.026,.036,.027,.012,.004,14,front)
    }
    for(let i=0;i<m;i++){
      if(i%3===1)continue
      const p=layers[1][i][18],q=layers[1][i+1][18]
      g.pipe(straw,p,q,.003,6)
    }
  }
  // A buried access port on the end block looks outward along the walk.
  const cap:V=[4.074,.682,-1.808]
  g.box(iron,cap,[.149,.551,.833],.026)
  g.box(oxide,add(cap,[.071,.001,.012]),[.081,.483,.737],.014)
  const socket=add(cap,[.133,0,.156])
  g.band(coal,socket,-.061,.035,.173,0,.012,fine?27:8,right)
  g.band(brass,socket,.026,.066,.137,.098,.006,fine?22:8,right)
  g.box(carbon,add(socket,[.051,0,0]),[.062,.147,.051],.008)
  for(let j=0;j<5;j++){
    const p=add(cap,[.113,-.139+j*.064,-.182])
    g.box(slab,p,[.028,.024,.201],.003)
  }
  if(fine){
    for(const s of sides)for(const t of sides)anchor(b,add(cap,[.1115,s*.182,t*.329]),X,.016)
    weld(g,add(cap,[.1115,-.204,-.212]),add(cap,[.1115,-.204,.17]),X,.006,81)
  }
}

// Shade chart. A raised stylus travels over one of four sets of hours,
// beneath a rain lip. The tab on the bottom bar locks the service day.
function guide(b:Bench){
  const {g,fine}=b
  const c:V=[.041,1.453,-.436]
  const p=(x:number,y:number,z:number)=>add(c,[x,y,z])
  g.box(coal,c,[.547,.995,.146],.025)
  g.box(iron,p(0,.01,.071),[.488,.919,.047],.016)
  g.box(cool,p(0,.049,.103),[.44,.781,.031],.009)
  g.box(oxide,p(0,.492,.081),[.568,.058,.237],.007)
  mark(b,p(0,.357,.1185),'SHELTER',.048)
  g.box(black,p(-.032,.027,.116),[.231,.516,.021],.008)
  g.box(amber,p(.139,-.246,.118),[.087,.027,.008],.003)
  g.box(bronze,p(-.072,-.281,.126),[.146,.033,.029],.004)
  for(let row=0;row<4;row++){
    const y=.191-.105*row
    g.box(row===1?chalk:latte,p(-.028,y,.129),[.166,.013,.009])
    if(fine){
      for(let j=0;j<6;j++)g.box(j===2?fire:straw,p(-.105+.031*j,y+.016,.132),[.006,.035,.006])
      mark(b,p(.118,y,.1185),String(8+3*row),.038)
    }
  }
  g.box(lathed,p(.042,.082,.147),[.062,.051,.042],.007)
  if(fine){
    for(const s of sides){
      socketHead(g,p(.186*s,.388,.1185),Z,.01)
      socketHead(g,p(.186*s,-.293,.1185),Z,.01)
      scuff(g,p(-.081,-.371+.017*s,.0945),p(.109,-.392+.017*s,.0945),Z,.013,21+s,coal)
    }
    weep(g,p(-.186,.388,.1185),[.011,-.176,0],Z,.028,21)
  }
}
const latte=metal.grit(0x95795c)
const lathed=metal.turned(0xb6a581)
