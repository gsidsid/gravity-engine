import { formedTube, metal, milled } from '../../port/metalwork'
import { type V, add, mul, sub, tau } from '../../vessel/geometry'
import { type Job, forward, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, tint, zinc } from './joinery.ts'
import { fern, herb, reed, scatter, soil, stem } from './botany.ts'
import { noise } from './wear.ts'
import { dial, handwheel, spigot, tag } from './millwork.ts'
import { patina, saltRime, stains } from './mineral.ts'
import { cloth } from './membranes.ts'
import { vine } from './training.ts'

const oak=metal.grit(0x6e4e38)
const bark=metal.grit(0x4c3d2f)
const hoop=metal.satin(0x505656)
const iron=metal.satin(0x40494b)
const enamel=metal.enamel(0x445c52)
const bronze=metal.satin(0x926d4a)
const frost=metal.ceramic(0x9faead)
const blue=metal.enamel(0x435f6e)
const red=metal.enamel(0x8d472e)
const fired=metal.grit(0x875337)
const limestone=metal.grit(0x9a7451)
const slate=metal.grit(0x535052)
const clothDark=metal.cord(0x5c4030)
const weave=metal.cord(0x926f54)
const mix=(p:V,q:V,t:number)=>add(p,mul(sub(q,p),t))

// A former water tunnel. The two oak rings take the roof thrust through
// split iron saddles, and transverse diagonal ties link alternate joints.
function tunnel(job:Job) {
  const {g,fine,m}=job
  const rib=(u:number,z:number):V=>[1.572*Math.sin(u),1.747+1.454*Math.cos(u),z]
  for(const s of signs) {
    const x=s*1.549
    const c:V=[x,0,0]
    slab(g,slate,[x,.093,0],.833,.186,1.826,.168)
    g.loft(bark,[[.135,.819,.372,.09],[.316,.861,.398,.112],[.517,.799,.34,.108]],c,vertical)
    slab(g,soil,[x,.518,.021],.571,.051,1.491,.088)
    for(const z of [-.617,.537]) {
      const a:V=[x,.221,z],b=rib(s*Math.PI/2,z)
      g.beam(oak,a,b,.169,.146,.016)
      g.beam(hoop,[x+s*.281,.184,z],add(b,[s*.056,-.112,0]),.073,.071,.009)
      g.beam(iron,[x+s*.184,.188,z*.26],[x,1.14,z],.056,.051)
      for(const y of [.528,1.159,1.698]) {
        g.box(enamel,[x+s*.018,y,z],[.201,.116,.246],.016)
        if(fine)fastener(g,[x+.014*s,y,z+.123],.03)
      }
      // The vertical root joins the curved section at its actual spring.
      const path=Array.from({length:14},(_,i):V=>{
        const a=i*1.732+z*1.576+s*.69
        if(i<5)return [x+.103*Math.cos(a),.493+i*.251,z+.116*Math.sin(a)]
        return add(rib(s*(13-i)*Math.PI/16,z),[.072*Math.cos(a),-.029+.053*Math.sin(a),.103*Math.cos(a+.37)])
      })
      vine(job,path,2.318*s+z*1.116,true,true)
      if(fine)for(let i=2;i<=12;i+=2) {
        const p=path[i],q=i<5?[x,p[1],z] as V:rib(s*(13-i)*Math.PI/16,z)
        g.pipe(oxide,p,q,.017,7)
      }
    }
    for(let i=0;i<4;i++) {
      const z=(i-1.5)*.322
      fern(job,[x+.018*s,.531,z],.271,.335+.197*noise(i+s),i*2.473+s*.621)
      if(fine) {
        scatter(job,[x,.5435,z],.148,i+s,17)
        herb(job,[x+.064,.534,z+.089],.176,i*.781+s,12)
      }
      g.box(iron,[x+s*.356,.337,z],[.099,.391,.084],.01)
    }
    g.box(enamel,[x,.317,.821],[.447,.236,.121],.019)
    g.pipe(steel,[x,.294,.788],[x,.294,.903],.097,10)
    spigot(job,[x,.294,.902],.109,s<0)
    if(s>0) {
      formedTube(g,bronze,[[x+.196,.331,.813],[x+.216,1.253,.809],[x,1.349,.531]],.029,.131,8)
      g.box(enamel,[x+.196,.861,.8],[.149,.311,.142],.017)
      handwheel(job,[x+.196,.867,.931],.126)
      dial(job,[x+.196,1.113,.808],.076)
    }
  }
  for(const z of [-.617,.537])for(let j=0;j<16;j++) {
    const a=Math.PI*(j/16-.5),b=a+Math.PI/16
    const p=rib(a,z),q=rib(b,z)
    g.beam(tint(oak,.842+.277*noise(j+z)),p,q,.179,.154,.014)
    g.pipe(hoop,add(mix(p,q,.031),[0,0,-.081]),add(mix(p,q,.969),[0,0,-.081]),.037,fine?8:5)
    if(j===0)continue
    if(j%2===0)g.band(enamel,p,-.124,.107,.129,0,fine?.014:0,fine?10:8,forward)
    else g.box(hoop,p,[.136,.131,.251],.014)
    g.band(zinc,p,.099,.133,j%2?.041:.056,0,fine?.009:0,fine?7:6,forward)
    if(fine)fastener(g,add(p,[0,0,.133]),.023)
  }
  for(let j=-7;j<=7;j++) {
    const a=j*Math.PI/16
    const b=(j+1)*Math.PI/16
    g.beam(j%2===0?iron:bark,rib(a,-.748),rib(a,.633),.091,.11,.013)
    if(j%2===0)g.pipe(bronze,rib(a,-.664),rib(b,.553),.029,8)
    if(j%4===0) {
      const p=rib(a,.051)
      g.pipe(blackened,p,add(p,[0,-.174,0]),.067,8)
      g.band(bronze,p,-.197,-.134,.121,0,.011,12,vertical)
      g.band(m.glow,p,-.219,-.186,.073,0,.009,10,vertical)
      if(fine)for(let i=0;i<6;i++){
        const u=i*tau/6
        g.pipe(hoop,add(p,[.104*Math.sin(u),-.181,.104*Math.cos(u)]),
          add(p,[.063*Math.sin(u),-.227,.063*Math.cos(u)]),.008,5)
      }
    }
  }
  // Feed all three lamps from the left-hand isolation box. The two
  // interrupted runs follow the arch beneath the vines, tied to the
  // transverse oak beams with slack between each pair of supports.
  const tap=(j:number)=>add(rib(j*Math.PI/16,.051),[0,-.082,.011])
  for(let j=-7;j<4;j++) {
    const a=tap(j),b=tap(j+1)
    cord(g,cable,a,add(mix(a,b,.37),[0,-.056,.019]),
      add(mix(a,b,.71),[0,-.071,.024]),b,.015,fine?6:3,fine?6:4)
    if(j%4!==0) {
      g.pipe(j%2?oxide:hoop,add(a,[0,-.021,0]),add(a,[0,.076,0]),.025,6)
      if(fine)g.pipe(iron,add(a,[0,-.011,-.027]),add(a,[0,-.011,.036]),.011,6)
    }
  }
  const box:V=[-1.549,1.161,.684]
  g.box(enamel,box,[.234,.315,.179],.029)
  g.box(iron,add(box,[0,.023,.091]),[.16,.184,.052],.013)
  g.box(m.signal,add(box,[0,.073,.119]),[.112,.027,.009])
  cord(g,cable,add(box,[0,.135,-.018]),[-1.668,1.73,.64],[-1.492,1.812,.21],tap(-7),.026,fine?13:6)
  if(fine) {
    tag(job,[-1.549,1.054,.774],'A12',.161)
    for(let j=0;j<3;j++)g.box(blackened,[-1.549,1.132+j*.026,.803],[.107,.013,.019])
    stains(job,[-1.548,.361,.8815],.241,.099,1.395)
    stains(job,[1.61,.387,.8815],.233,.137,2.37)
  }
  // Secondary fruiting shoots reach from the front to rear rib.
  for(let j=-2;j<=2;j++) {
    const path=Array.from({length:6},(_,i)=>add(rib(j*.485,-.609+i*.226),
      [.071*Math.sin(i*2.31),.049*Math.cos(i*1.735),.029*Math.sin(j)]))
    vine(job,path,j*1.917+.314,false,j%2===0)
  }
}
const steel=metal.satin(0x707775)


// A refrigerated seed corridor reuses the two air curtains of an old
// freight vestibule. The planted rail slides forward out of the hood.
// Intake vanes and access panels occupy the windward return, not the walk.
function vestibule(job:Job) {
  const {g,m,fine}=job
  for(const s of signs) {
    const x=s*1.549
    const c:V=[x,0,0]
    slab(g,m.frame,[x,.089,.029],.798,.178,1.847,.173)
    g.loft(blue,[[.109,.782,.374,.11],[.387,.734,.331,.096],[.579,.464,.272,.087,-.314],
      [2.152,.296,.17,.063,-.419,s*.136],[2.739,.423,.331,.117,-.304,-s*.023],
      [3.161,.476,.328,.077,-.188,-s*.103]],c,vertical)
    g.loft(frost,[[.358,.141,.176,.073],[.653,.127,.163,.059,.051],
      [2.309,.091,.098,.043,-.126,s*.046],[2.806,.109,.164,.051,-.059,-s*.206]],
      [x,0,-.109],vertical)
    g.pipe(steel,[x+s*.218,.277,.374],[s*1.636,2.812,.173],.063,10)
    g.pipe(m.frame,[x-s*.183,.497,.199],[s*1.344,2.596,.147],.041,8)
    slab(g,blackened,[x,.413,.407],.641,.296,.791,.103)
    slab(g,soil,[x,.56,.39],.557,.039,.716,.074)
    for(let i=0;i<4;i++) {
      const z=.121+i*.172
      reed(job,[x+.079*Math.cos(i*2.311),.571,z],.52+.139*noise(i*s+2.71),i+s,16,.336)
      if(fine)scatter(job,[x,.5795,z],.057,i*2.39+s,11)
    }
    milled(g,cold,[x,.314,.817],.526,.296,.142,.056,.019,3)
    spigot(job,[x,.316,.881],.129,s<0)
    for(let i=0;i<5;i++) {
      const y=.713+i*.372
      const u=s*(1.727-i*.016)
      g.box(m.frame,[u,y,.242],[.193,.166,.279],.019)
      g.band(steel,[u,y,.354],-.139,.061,.102,0,fine?.013:0,fine?11:8,forward)
      const a:V=[s*1.417,y+.041,.177],b:V=[u,y,.233]
      g.beam(steel,a,b,.053,.059)
      if(fine) {
        g.box(m.glow,[u,y,.416],[.101,.024,.021])
        g.pipe(cold,[u,y-.014,.213],[u,y+.061,.411],.027,8)
      }
    }
    const path=Array.from({length:12},(_,i):V=>[x+.123*Math.cos(i*2.93),.529+i*.19,.309+.103*Math.sin(i*.982)])
    vine(job,path,s*.793,true,true)
    for(const d of signs) {
      const u=s*1.613+d*.13
      g.beam(cold,[u,.291,-.618],[u,2.598,-.526],.167,.127,.019)
      for(let k=0;k<8;k++)g.box(steel,[u,1.063+k*.147,-.624],[.129,.073,.201],.016)
    }
    // Service doors face both the outer street and the walking line.
    // Keep the louver frame outside the 2.2 metre pedestrian opening.
    const z=-.365
    for(const d of signs) {
      const u=s*1.661+d*.162
      g.box(iron,[u,1.39,z],[.073,1.431,.456],.031)
      g.box(blue,[u+d*.036,1.423,z],[.061,1.171,.389],.029)
      for(let j=0;j<9;j++)g.box(j===1?m.inlay:steel,[u+d*.066,.961+.111*j,z],[.047,.067,.283],fine?.009:0)
      g.box(s>0?m.glow:m.signal,[u+d*.071,1.903,z],[.021,.023,.209])
    }
    g.box(m.frame,[s*1.639,.629,-.219],[.532,.164,.498],.037)
    g.box(m.frame,[s*1.619,2.192,-.231],[.504,.149,.473],.024)
    for(let j=0;j<3;j++) {
      const u=x+s*.109*j
      g.pipe(cold,[u,.39,-.655],[u,2.727,-.584],.044,8)
      g.band(iron,[u,.946,-.641],.062,.137,.061,0,.006,9,vertical)
    }
    if(s===1) {
      g.box(m.frame,[1.782,1.467,-.109],[.267,.727,.341],.039)
      g.box(cold,[1.801,1.471,.071],[.22,.647,.09],.029)
      tag(job,[1.807,1.613,.118],'B1',.184)
      handwheel(job,[1.791,1.347,.217],.111)
    }
  }
  // Independent intake and outlet galleries, joined by service ribs.
  g.loft(m.frame,[[-1.862,.14,.584,.088,-.069],[-1.197,.218,.751,.117],
    [-.521,.261,.799,.159],[.719,.223,.766,.174],[1.856,.124,.563,.081,-.071]],[0,2.953,-.063])
  g.box(blue,[0,2.884,.623],[3.218,.282,.316],.061)
  g.box(iron,[0,2.736,.588],[2.916,.173,.323],.046)
  g.box(m.glow,[.167,2.702,.738],[2.193,.041,.054])
  for(let i=0;i<9;i++) {
    const x=-1.437+.356*i
    g.box(porcelain,[x,2.844,.756],[.325,.181,.093],.017)
    g.box(steel,[x,2.855,.807],[.183,.063,.026],.011)
    if(fine) {
      for(const s of signs)fastener(g,[x+s*.131,2.845,.8025],.013)
      if(i%3!==2)stains(job,[x,2.812,.8025],.167,.046,2.17*i+.621,saltRime)
      for(let k=-2;k<=2;k++)g.box(k===2&&i===6?m.accent:iron,[x+k*.031,2.855,.819],[.013,.044,.014])
    }
  }
  for(let j=0;j<3;j++) {
    const x=-1.039+j*1.045
    g.box(blue,[x,3.221,-.36],[.979,.227,.684],.069)
    for(let i=0;i<9;i++)g.box(i===0?m.frame:steel,[x+.099*(i-4),3.337,-.367],[.069,.093,.539],fine?.019:0)
    if(fine)stains(job,[x,3.261,-.018],.367,.103,x+.718,saltRime)
  }
  for(const z of [.061,.456]) {
    g.box(soil,[0,3.19,z],[3.003,.083,.251],.022)
    const path=Array.from({length:19},(_,i):V=>[-1.454+.161*i,3.172+.037*Math.sin(i*2.318),z+.076*Math.cos(i*2.115)])
    vine(job,path,1.177+z,true,true)
  }
  // Short shoots hang below the drip lip over the two shoulders.
  for(const s of signs) {
    const path=Array.from({length:10},(_,j):V=>[s*(1.51-.017*j),3.174-.159*j,.394+.109*Math.sin(j*.871)])
    vine(job,path,1.235+s*1.671,false,true)
    for(let i=0;i<4;i++) {
      const u=s*(1.389-.356*i)
      g.box(m.frame,[u,2.729,-.516],[.211,.126,.387],.019)
      g.box(m.glow,[u,2.664,-.493],[.122,.026,.229],.011)
    }
  }
  g.box(blue,[-.971,2.643,.634],[.522,.223,.294],.031)
  tag(job,[-.974,2.653,.783],'B12',.404)
}
const cold=metal.enamel(0x526d78)
const porcelain=metal.ceramic(0xc0c4bc)


// Flexible shade gate, reefed against the abrasive prevailing wind.
// Front and rear collection edges have opposing falls. A tension stay
// takes the radial pull into the angled struts above each cistern.
function cantilever(job:Job) {
  const {g,m,fine}=job
  const roof=(x:number,z:number):V=>{
    const a=x/1.798,b=z/.862
    return [x*(.962+.038*b*b),2.859+.281*a*a+.082*b*b+.192*a*b+.037*Math.sin(9.21*z)*Math.cos(2.91*x),
      z*(.903+.097*a*a)]
  }
  const count=fine?18:9
  for(let i=0;i<count;i++) {
    const pitch=1.724/count,z=-.862+(i+.5)*pitch
    const paint=i===count-2?m.inlay:tint(weave,.838+.24*noise(i))
    cloth(job,(x,v)=>roof(x,z+v),-1.798,1.798,pitch*.494,paint,.021,fine?24:13)
    if(fine)cloth(job,(x,v)=>add(roof(x,z+.5*pitch+v),[0,.009,0]),-1.794,1.794,.009,clothDark,.033,24)
  }
  for(const s of signs) {
    const x=s*1.549
    slab(g,slate,[x,.083,0],.811,.166,1.798,.163)
    for(const d of signs) {
      const c:V=[x,0,d*.432]
      const n=fine?15:9
      const p=add(c,[-.026*s,.341,.011])
      const q=roof(s*1.797,d*.858)
      g.turn(d>0?fired:limestone,c,[[.1,0],[.118,.323],[.294,.377],[.568,.312],
        [.711,.243],[.772,.293],[.826,.297],[.831,.221],[.684,0]],n,vertical)
      g.band(m.inlay,c,.253,.321,.386,.323,.011,n,vertical)
      g.band(bronze,c,.761,.812,.307,.236,.008,n,vertical)
      g.band(soil,c,.708,.793,.241,0,.008,n,vertical)
      g.pipe(oxide,p,q,.087,10,.056)
      g.pipe(iron,add(c,[.226*s,.19,.021*d]),mix(p,q,.673),.059,9)
      g.beam(m.inlay,add(c,[-.276*s,.159,-.038*d]),mix(p,q,.511),.091,.099,.019)
      g.beam(red,mix(p,q,.657),roof(s*1.108,d*.862),.087,.101,.016)
      g.band(bronze,q,-.074,.081,.112,0,.012,11,forward)
      for(let i=0;i<5;i++) {
        const u=.614+.033*i
        g.pipe(i===3?iron:clothDark,mix(p,q,u),mix(p,q,u+.027),.094,fine?9:6)
      }
      // The take-up cable wraps a sheave at the roof edge. The two
      // ends return to the post on either side of its lashing.
      const p1=mix(p,q,.684),p2=mix(p,q,.774)
      const stud=add(q,[-.041*s,-.048,.042*d])
      cord(g,clothDark,p1,add(p1,[-.141*s,.163,.067*d]),add(stud,[-.078*s,-.143,.011*d]),stud,.013,fine?9:5)
      if(fine) {
        g.pipe(bronze,add(p2,[0,0,-.116]),add(p2,[0,0,.127]),.023,7)
        g.pipe(iron,add(p2,[0,0,.092]),add(p2,[0,0,.111]),.046,9)
        cord(g,weave,add(stud,[.031*s,.012,0]),add(stud,[.089*s,-.073,.053*d]),
          add(p2,[.142*s,.23,.084*d]),add(p2,[0,0,.088*d]),.012,9)
      }
      const root:V=[x,.768,d*.412]
      const path=Array.from({length:11},(_,i):V=>[x+.086*Math.cos(i*2.971),.756+.201*i,
        d*(.449+.097*Math.sin(i*.669)+.018*i)])
      path[0]=root
      vine(job,path,.913*s+d*1.832,true,true)
      for(const v of signs)herb(job,add(root,[.131*v,.013,.071]),.162+.071*noise(v*s),v*2.31+d,14,1.711)
      if(fine) {
        scatter(job,add(c,[0,.793,0]),.186,s*2.812+d,37)
        patina(job,c,.56,.314,.334,.368,n,.364,2.671,s+.346*d,saltRime)
        g.pipe(zinc,add(q,[0,0,-.091]),add(q,[0,0,.094]),.061,7)
      }
    }
    // Two softer shoots spread across the side net, above the old
    // collection line. A bolted iron yoke takes the heavy return hose.
    const root:V=[x,.764,-.431]
    const limb:V[]=[root,[x-.071*s,1.08,-.312],[x+.061*s,1.297,-.053],
      [x+.113*s,1.354,.221],[x+.119*s,1.644,.413],[x+.066*s,1.967,.307],
      [x+.073*s,2.138,.049],[x+.123*s,2.297,-.153],[x+.032*s,2.616,.087]]
    vine(job,limb,3.217+s*1.304,true,false)
    for(let i=0;i<3;i++) {
      const h=1.083+i*.557
      g.pipe(iron,[x+.047*s,h,-.643],[x+.047*s,h,.643],.021,7)
      g.beam(oxide,[x+.071*s,h,-.511],[x+.086*s,h+.479,.527],.031,.027)
    }
    g.box(iron,[x,.361,.018],[.449,.243,.363],.017)
    g.pipe(red,[x-.249,.358,.008],[x+.231,.358,.008],.079,9)
    if(fine)for(const d of signs)for(let i=0;i<9;i++) {
      const a=tau*(i+.174)/9
      const c:V=[x,0,d*.432]
      g.pipe(iron,add(c,radial(a,.374,.284)),add(c,radial(a,.252,.747)),.014,6)
    }
    const posts=Array.from({length:13},(_,i)=>roof(s*1.794,-.862+.144*i))
    stem(job,posts,posts.map(()=>.047),bronze,s+.289,fine?7:5)
    const edge=Array.from({length:19},(_,i)=>roof(-1.798+.1998*i,s*.86))
    stem(job,edge,edge.map(()=>.038),clothDark,s+.993,fine?7:5)
    const wire=Array.from({length:19},(_,i)=>add(roof(-1.537+i*.171,s*.596),[0,-.245,0]))
    stem(job,wire.map(p=>add(p,[0,.049,0])),wire.map(()=>.019),iron,.71+s,fine?6:4)
    vine(job,wire,s*3.318,true,true)
    for(let i=0;i<5;i++) {
      const v=wire[1+i*4]
      g.pipe(oxide,v,add(v,[0,.243,0]),.021,7)
    }
    g.box(iron,[x,.426,.741],[.304,.287,.167],.024)
    spigot(job,[x,.412,.822],.139,s>0)
    if(s<0) {
      g.box(m.inlay,[x-.211,.989,.609],[.234,.341,.186],.021)
      handwheel(job,[x-.21,.976,.809],.121)
      formedTube(g,bronze,[[x-.213,1.07,.559],[x-.287,.467,.724],[x,.429,.734]],.026,.099,8)
    }
  }
}

export function arbor(job:Job) {
  if(job.ice)vestibule(job)
  else if(job.dry)cantilever(job)
  else tunnel(job)
}
