// Twenty equal rises between district walks. Three independent framing
// systems meet the same expansion joint and open pedestrian corridor.
import { type Axes,type Coating,type V,add,unit,X } from '../../vessel/geometry'
import { formedTube,metal } from '../../port/metalwork'
import { type Job,forward,slab,signs,vertical } from './fabrication.ts'
import { tint } from './joinery.ts'
import { noise,stepWear } from './wear.ts'
import { legend } from './shiftPlates.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,cast,charcoal,clock,die,gun,nickel,oxide,rect,rivet,screw,
  side,steel,top } from '../mobility/machining.ts'
import { bleed,chip,fretting,rust } from '../mobility/yardwear.ts'

const green=metal.enamel(0x354643), lead=metal.satin(0x404747)
const fir=metal.grit(0x695343), pitch=metal.grit(0x3b3028), repair=metal.grit(0x73654d)
const basalt=metal.grit(0x525452), fired=metal.grit(0x635145), loam=metal.grit(0x79634d)
const salt=metal.ceramic(0x929892), rime=metal.enamel(0x50636f), glass=metal.glass(0x223640)
const foundry=metal.satin(0x724c38), iron=metal.satin(0x474b49), cladding=metal.enamel(0x4c4840)
const brown=metal.grit(0x504437), rubber=metal.elastic(0x282727)
const low=3.493,high=-3.7475,pitchZ=.291,step=.162,apron=3.24
const zAt=(i:number)=>low-i*pitchZ
const ramp=(z:number)=>step*(1+(low-z)/pitchZ)
const slope=step/pitchZ
const crown=zAt(19),heel=zAt(20)
const land:V=[0,apron-.047,(high+heel)*.5]
const section:Axes=[unit([0,1,slope]),X,unit([0,slope,-1])]

export function stair(job:Job){
  deck(job)
  const {g,ice,dry}=job
  const trim=ice?rime:dry?foundry:green
  for(const s of signs){
    // Continuous return handscreens on both decks. The short turned
    // tails are buried in captive, inboard radial saddles.
    const x=s*(ice?.927:dry?.936:.951)
    const h=.925
    const a=3.628,b=-3.635
    const path=(d:number):V[]=>[
      [s*1.067,step+d-.159,a],[x,step+d-.159,a],[x,step+d,a],[x,step+d,low],
      [x,apron+d,crown],[x,apron+d,b],[x,apron+d-.151,b],[s*1.069,apron+d-.151,b]]
    formedTube(g,ice?rubber:dry?nickel:fir,path(h),.032,.054,job.fine?12:7)
    if(ice)formedTube(g,iron,path(.674),.026,.049,job.fine?9:6)
    for(const [z,y] of [[a,step],[b,apron]]){
      g.pipe(trim,[s*1.049,y+.38,z],[s*1.054,y+1.097,z],.049,10)
      g.pipe(steel,[s*1.055,y+.411,z],[s*1.06,y+.023,z+(z<0?.099:-.189)],.041,8)
    }
    for(let j=0;j<=7;j++) {
      const z=zAt(.12+3.11*Math.min(j,6))-(j===7?1.36:0)
      const y=Math.min(apron,ramp(z))
      for(const d of (ice?[.673,h]:[h])){
        const p:V=[x,y+d-.012,z]
        g.pipe(steel,p,[x,p[1]-.089,z],.017,8)
        g.pipe(iron,[x,p[1]-.081,z],[s*1.093,p[1]-.081,z],.022,7)
      }
    }
  }
  if(ice)tunnel(job)
  else if(dry)quarry(job)
  else mill(job)
}

// Dressed landings carry the transition line. No surface extends
// beyond -3.7475, even in inspection. Treads have a 3 mm water gap.
function deck(job:Job){
  const {g,dry,ice,fine}=job
  const y=yard(job.w,job.theme,fine)
  const stock=dry?fired:ice?steel:lead
  slab(g,gun,[0,.051,3.24],dry?1.927:2.19,.102,.506,.059)
  slab(g,stock,land,2.139,.094,heel-high,.043)
  slab(g,iron,[0,3.105,land[2]],2.211,.146,heel-high-.082,.077)
  g.box(steel,[0,3.148,high+.046],[2.071,.122,.067],.013)
  const cover=ice?salt:dry?loam:fir
  for(let j=0;j<6;j++){
    const x=.324*(j-2.5)
    g.box(j===2?basalt:stock,[x,apron,-2.741],[.319,.005,.341],.002)
    if(fine){
      for(let i=0;i<5;i++){
        g.box(cover,[x,apron+.003,-2.87+i*.064],[.283,.004,.027],.001)
      }
      rivet(job,[x,apron,-3.597],top,.013)
      fretting(y,[x,apron,-3.527],top,.213,.067,9,561+j)
    }
  }
  if(fine)stepWear(job,[.319,apron,-3.161],.461,.161,736)
  const tileWidth=ice?2.076:dry?2.018:2.042
  for(let i=0;i<20;i++){
    const z=zAt(i),h=step*(i+1),w=tileWidth
    const tone=tint(cover,.773+.178*noise(71+i*.745))
    g.box(iron,[0,h-.077,z-.145],[w+.105,.059,.268],.011)
    if(ice){
      g.box(tone,[0,h-.034,z-.148],[w,.068,.279],.009)
      g.box(gun,[0,h-.08,z-.034],[w-.121,.158,.021],.007)
      g.box(steel,[0,h-.028,z-.014],[w-.032,.046,.027],.006)
      if(i%3===0)g.box(job.m.glow,[0,h-.113,z-.018],[.948,.019,.016],.006)
    }else if(dry) {
      g.box(brown,[0,h-.041,z-.144],[w,.043,.287],.012)
      for(let k=0;k<3;k++){
        const x=(k-1)*.671
        const block=tint(k===1&&i===5?repair:tone,.881+noise(i*3+k)*.195)
        g.box(block,[x,h-.022,z-.151],[.665,.044,.264],.01)
        if(fine)for(const u of [-1,0,1])
          g.box(fired,[x,h,z-.142+.058*u],[.599,.005,.012],.002)
      }
      g.box(iron,[0,h-.02,z-.018],[w+.023,.042,.032],.004)
      g.box(loam,[0,h-.102,z-.157],[w-.023,.096,.248],.014)
    }else {
      g.box(tone,[0,h-.035,z-.082],[w,.07,.139],.007)
      g.box(i===16||i===9?repair:tint(tone,.897),[0,h-.032,z-.221],[w,.064,.13],.005)
      g.box(lead,[0,h-.032,z-.011],[w+.021,.059,.022],.006)
      if(fine)for(const s of signs)for(const k of [0,1])
        rivet(job,[s*.851,h,z-.212+.126*k],top,.011,steel)
    }
    // The top of the tread stays flush with its leading edge even
    // where a short termination plate wraps over a field repair.
    for(const d of [0,1]){
      const paint=(i===0||i===19)&&!d?oxide:d?charcoal:stock
      g.box(paint,[0,h,z-.038-.022*d],[w-.193,.006,.015],.002)
    }
    if(fine){
      for(const s of signs){
        const b=side(s),p:V=[(w*.5+.039)*s,h-.067,z-.149]
        g.band(cast,p,-.029,.033,.077,0,.007,8,b)
        screw(job,at(p,b,0,0,.033),b,.033)
      }
      fretting(y,[i%3?.271:-.292,h,z-.041],top,.381,.012,13,412+i)
      if(i%3!==2)stepWear(job,[i%2?.33:-.241,h,z-.118],.34,.056,33+i)
    }
  }
}
// Hand-cut paired sleepers bolted to pressed steel side channels. The
// watercourse below the treads terminates in a removable leaf basket.
function mill(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const gutter=metal.satin(0x475451),oak=metal.grit(0x563f31)
  for(const s of signs) {
    const x=1.069*s,b=side(s)
    const point=(z:number,h:number,d=0):V=>[x+d*s,ramp(z)+h,z]
    // Rolled open channel. Inner web rises to receive the mounting
    // strips on the treads; the underside follows the stepped soffit.
    const run=(m:Coating,d:number,h:number,a:number,c:number,w:number,l:number)=>
      g.beam(m,point(a,h,d),point(c,h,d),l,w,.006)
    run(green,.023,.008,3.481,-2.186,.063,.203)
    run(lead,.033,.113,3.471,-2.192,.137,.033)
    run(iron,.033,-.09,3.34,-2.191,.149,.034)
    run(pitch,-.323,-.275,3.096,-2.244,.098,.122)
    g.box(lead,[x,3.147,-2.881],[.179,.19,1.629],.019)
    g.box(pitch,[x-.326*s,3.094,-2.889],[.164,.127,1.567],.014)
    // Raised catch rail running behind the individual pickets.
    const rail=(m:Coating,d:number,h:number,r:number)=>{
      const x0=x+d*s
      formedTube(g,m,[[x0,step+h,3.601],[x0,step+h,low],[x0,apron+h,crown],[x0,apron+h,-3.644]],
        r,.097,fine?11:7)
    }
    rail(steel,0,.829,.022)
    rail(oak,-.009,1.102,.043)
    rail(lead,.014,.239,.031)
    for(let j=0;j<=8;j++) {
      const a=j===8?-3.615:j<7?zAt(19*j/7):crown
      const h=Math.min(apron,ramp(a))
      g.box(iron,[x,h+.523,a],[.082,1.212,.081],.007)
      g.box(green,[x,h+.218,a],[.114,.112,.109],.01)
      if(fine){
        const foot:V=[s*1.161,h+.09,a]
        die(y,gutter,foot,b,[[-.118,-.067],[.118,-.067],[.059,.168],[-.059,.168]],.094,.017,3,iron)
        for(const t of signs)screw(job,at(foot,b,.082*t,-.031),b,.024)
        bleed(y,at(foot,b,.049,.067),b,.112,.026,j+13)
      }
      if(j===0)continue
      const prev=j===8?crown:zAt(19*(j-1)/7)
      const count=j===8?11:6
      for(let i=0;i<count;i++){
        const u=(i+.53)/count,z=prev+(a-prev)*u
        const h=Math.min(apron,ramp(z))
        g.pipe(j===3&&i>3?steel:lead,[x,h+.209,z],[x,h+.833,z],.014,6)
      }
    }
    // A hardwood saddle, two slotted straps and a rebated heel joint
    // connect the grade beam to each stone pad.
    const posts=[2.684,1.013,-.66,-2.191,-3.39]
    for(let k=0;k<posts.length;k++){
      const z=posts[k],h=Math.min(3.149,ramp(z)-.099)
      const p:V=[s*1.03,0,z]
      slab(g,basalt,add(p,[0,.084,0]),.461,.168,.533,.078)
      slab(g,iron,add(p,[0,.19,0]),.358,.098,.432,.067)
      g.box(tint(oak,.88+.197*noise(k*s)),add(p,[0,(h+.267)*.5,0]),[.169,h-.144,.212],.014)
      for(const t of signs){
        g.box(green,add(p,[.094*t,.303,0]),[.033,.229,.244],.005)
        if(h>.936)g.beam(green,add(p,[0,h-.693,0]),add(p,[0,Math.min(3.076,h+.011-.177*t),(k===4?.244:.333)*t]),.102,.093+.009*t,.011)
      }
      const plate=add(p,[.117*s,.314,0])
      for(const d of [-.066,.066])g.pipe(steel,add(plate,[-.262*s,d,0]),add(plate,[.012*s,d,0]),.024,8)
      if(k>0){
        const m=posts[k-1],top=Math.min(3.054,ramp(m)-.137)
        g.beam(steel,[x,.303,m],[x,h-.04,z],.083,.055,.005)
        g.pipe(iron,[x-.079*s,.301,z],[x-.079*s,top,m],.024,8)
        if(fine) {
          for(let i=0;i<3;i++) {
            const r=.391+i*.093
            const mid:V=[x-.079*s,.301+r*(top-.301),z+r*(m-z)]
            g.band(lead,mid,-.039,.048,.046,0,.003,8,vertical)
          }
        }
      }
      if(fine){
        for(const t of signs)for(const d of signs)
          screw(job,add(p,[t*.117,.239,d*.139]),top,.034)
        rust(y,add(plate,[-.0065*s,.024,.057]),b,.073,.085,65+k)
      }
    }
    if(s<0){
      const elbow=(h:number,z:number):V=>[-1.178,h,z]
      formedTube(g,gutter,[elbow(2.884,-3.402),elbow(2.873,-2.23),
        elbow(.514,2.012),elbow(.261,2.361),elbow(.194,2.363)],.073,.092,fine?12:7)
      const basin:V=[-1.139,.143,2.417]
      slab(g,gun,basin,.307,.239,.494,.032)
      slab(g,iron,add(basin,[0,.102,0]),.319,.046,.47,.064)
      for(let i=0;i<7;i++)
        g.box(steel,add(basin,[0,.119,(i-3)*.052]),[.284,.021,.024],.003)
      for(let i=0;i<5;i++){
        const u=i*.22
        const z=-2.23+4.242*u,h=2.873-2.359*u
        g.pipe(steel,elbow(h+.028,z-.049),elbow(h-.028,z+.049),.09,9)
        g.beam(green,elbow(h,z),point(z+.034,-.047),.062,.052,.006)
      }
    }
    if(fine){
      const p:V=[s*1.123,.592,low]
      die(y,iron,p,b,rect(.152,.263),.082,.017,3)
      legend(job,at(p,b,0,.041,.004),'E 07',.127,.082,b)
      chip(y,at(p,b,.017,-.076),b,.076,.054,s+42)
    }
  }
}
// Draw a rectangular plate along a run with both cuts normal to Z.
// The end faces of the snow tunnel mate to the separate flat landing.
function skinRun(job:Job,m:Coating,x:number,a:number,b:number,y:number,w:number,h:number,c=0) {
  const end=(z:number):[number,number,number,number,number,number]=>[z,w*.5,h*.5,c,x,Math.min(apron,ramp(z))+y]
  job.g.loft(m,[end(b),end(a)],[0,0,0],forward)
}

function tunnel(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const enamel=metal.enamel(0x69777d),accent=metal.enamel(0x876752),load=metal.satin(0x3b454b)
  // A single deep box spine. Two welded transverse bents, one at
  // the head and another just aft of midspan, support the tread trays.
  skinRun(job,load,0,2.833,-2.396,-.346,.729,.219,.056)
  skinRun(job,blackSteel,0,2.615,-2.394,-.469,.553,.109,.025)
  skinRun(job,steel,0,3.198,-2.271,-.237,.984,.055,.011)
  for(let i=0;i<20;i++){
    const z=zAt(i+.714),h=(i+1)*step
    g.box(lead,[0,Math.max(.036,h-.139),z],[2.24,i===0?.068:.092,.115],.013)
    if(i>0)g.box(steel,[0,h-.188,z-.042],[1.913,.031,.159],.009)
  }
  for(const [z,h,w] of [[.916,1.171,.753],[-2.93,2.926,1.141]]){
    const a:V=[0,0,z]
    slab(g,basalt,[0,.138,z],w+.53,.276,1.191,.227)
    slab(g,gun,[0,.283,z],w+.414,.151,.923,.115)
    g.loft(rime,[[.316,.401,w*.57,.114],[h*.453,.241,w*.393,.088,.038],
      [h-.127,.264,w*.489,.071,-.111],[h+.129,.421,w*.629,.126,-.104]],a,vertical)
    g.box(steel,[0,h+.082,z-.116],[1.587,.181,.712],.055)
    for(const s of signs) {
      g.beam(iron,[s*w*.371,h*.537,z],[s*.946,h+.147,z-.127],.131,.153,.013)
      g.pipe(steel,[s*w*.521,.32,z+.08],[s*w*.559,h+.061,z+.044],.064,9)
      for(const k of signs){
        g.band(lead,[s*(w*.5+.126),0,z+k*.26],.297,.391,.061,0,.014,9,vertical)
      }
    }
    if(fine){
      for(let j=0;j<3;j++){
        const u=(j-1)*.134
        g.pipe(iron,[u,.261,z+.419],[u,h,z+.231],.049,9)
      }
      if(z<0) {
        const p:V=[0,.974,z+.347]
        die(y,iron,p,forward,rect(.591,.694),.236,.051,4)
        die(y,enamel,add(p,[0,0,.024]),forward,rect(.51,.621),.08,.031,3)
        legend(job,add(p,[0,.147,.03]),'H 07',.356,.121)
        for(let j=0;j<7;j++)g.box(blackSteel,add(p,[0,-.201+j*.031,.027]),[.383,.016,.017],.006)
      }
    }
  }
  const stations=[low,2.476,1.49,.384,-.783,crown,-2.858,-3.618]
  for(const s of signs){
    const b=side(s),t=1.081*s
    for(const [a,l] of [[3.495,crown+.008],[crown-.009,-3.705]]){
      skinRun(job,iron,t,a,l,.053,.171,.296,.018)
      skinRun(job,steel,t,a-.006,l,.589,.146,.071,.016)
      skinRun(job,enamel,t,a-.011,l,.849,.173,.063,.021)
      skinRun(job,gun,t,a-.03,l,.949,.139,.127,.021)
      skinRun(job,enamel,t,a-.02,l,1.899,.146,.081,.012)
      skinRun(job,lead,t,a-.008,l+.019,1.977,.192,.114,.027)
    }
    // Glazing has an offset bottom return. A deliberately solid
    // ventilation cassette divides each side into unequal window bays.
    for(let j=0;j<stations.length;j++){
      const a=stations[j],h=Math.min(ramp(a),apron)
      const p=(x:number,dy:number):V=>[x*s,h+dy,a]
      g.beam(rime,p(1.116,-.133),p(1.116,1.994),.146,.153,.02)
      g.beam(steel,p(1.119,2.014),p(.766,2.362),.124,.139,.021)
      g.box(load,p(1.107,.974),[.203,.147,.216],.027)
      g.box(steel,p(1.163,.344),[.126,.482,.081],.017)
      if(s<0) {
        g.box(load,[0,h+2.359,a],[1.582,.135,.149],.031)
        g.box(lead,[0,h+2.264,a],[.836,.086,.117],.013)
        g.box(job.m.glow,[0,h+2.224,a],[.733,.027,.079],.009)
      }
      if(fine) {
        const d=p(1.223,1.82)
        die(y,lead,d,b,rect(.189,.243),.091,.023,3)
        for(const e of signs)screw(job,at(d,b,0,.088*e),b,.034)
        bleed(y,at(d,b,.047,.078),b,.141,.031,111+j)
        g.band(nickel,p(1.237,.974),-.084,.007,.049,0,.006,10,b)
      }
      if(!j)continue
      const prev=stations[j-1],z=(a+prev)/2
      const station=(x:number,r:number,dy:number,w:number,d:number,m:Coating,c=.013)=>
        skinRun(job,m,x*s,prev-r,a+r,dy,w,d,c)
      const blind=s>0?j===1||j===4:j===3||j===7
      station(1.084,.068,.534,.098,.739,j===2?enamel:rime)
      station(1.114,.054,1.438,.066,.921,blind?gun:glass)
      if(blind) {
        for(let k=0;k<9;k++){
          station(1.162,.071,.994+k*.103,.079,.041,k===8?steel:enamel,.009)
          if(fine)station(1.198,.092,.989+k*.103,.046,.023,nickel,.004)
        }
      }else{
        station(1.136,.061,1.832,.076,.046,blackSteel,.009)
        station(1.107,.062,1.12,.111,.039,steel,.006)
        const v=Math.min(apron,ramp(z))
        g.box(enamel,[s*1.14,v+1.457,z],[.043,.961,.047],.007)
      }
      if(fine) {
        const h=Math.min(apron,ramp(z)),normal=j>5?top:section
        // Downhill ways for the heating loop. Its glazed fuse cover
        // faces outward so it can be inspected from the upper walk.
        const plane=(x:number,dy:number,dz=0):V=>[x*s,h+dy-(j>5?0:slope*dz),z+dz]
        if(j===2&&s<0||j===6&&s>0){
          const p=plane(.411,2.471)
          die(y,lead,p,normal,rect(.443,.463),.132,.041,4)
          die(y,rime,at(p,normal,.019,.016,.014),normal,rect(.341,.361),.047,.034,3)
          for(let i=0;i<5;i++)
            g.box(steel,at(p,normal,.014,-.089+.042*i,.014),[.023,.235,.021],.004,normal)
          for(const side of signs)for(const end of signs)
            screw(job,at(p,normal,side*.191,end*.181),normal,.026)
          chip(y,at(p,normal,-.04,-.196),normal,.164,.017,821)
        }
        if(s>0&&j<6){
          const l=(prev-a)*.5-.021
          for(let k=0;k<2;k++){
            const x=.478+.083*k
            g.pipe(k===1?steel:lead,plane(x,2.424,l),plane(x,2.424,-l),.018,8)
          }
          for(const u of signs){
            const p=plane(.518,2.45,(l-.093)*u)
            die(y,enamel,p,normal,rect(.237,.081),.076,.013,3)
            for(const t of signs)screw(job,at(p,normal,t*.087,0),normal,.018)
          }
        }
        if(j!==4&&j!==1&&j!==7){
          const p:V=[s*1.181,h+.378,z]
          die(y,j===3?rime:load,p,b,rect(.314,.321),.088,.027,3)
          const base=at(p,b,.021,.018,.016)
          die(y,enamel,base,b,rect(.224,.229),.053,.016,3)
          for(const t of signs)screw(job,at(base,b,-.073,t*.074),b,.021)
          bleed(y,at(base,b,-.053,.067),b,.135,.031,j+172)
          g.band(steel,at(base,b,.037,0),-.032,.011,.058,0,.004,10,b)
          g.band(glass,at(base,b,.037,0),.008,.014,.044,0,.002,10,b)
        }
      }
      // Standing seam roof and two diagonal packings. Raised roof ribs
      // taper into the landing collar without overshooting the joint.
      station(.424,.011,2.345,.841,.114,j===4?enamel:rime,.023)
      station(.768,.006,2.377,.071,.084,steel,.012)
      if(s>0)skinRun(job,blackSteel,0,prev-.034,a+.034,2.384,.09,.072,.017)
      for(let k=0;k<6;k++){
        const r=.829+.052*k
        station(r,.008+.001*k,2.316-.049*k,.11,.151,enamel,.019)
      }
      const v=Math.min(apron,ramp(z))
      if(j===4||j===7||j===1){
        const d:V=[s*1.201,v+.467,z]
        die(y,j===7?rime:lead,d,b,rect(.451,.383),.137,.039,3)
        if(fine) {
          legend(job,at(d,b,.033,.073,.005),'R'+String(72+j),.239,.101,b)
          for(let i=0;i<4;i++)g.box(i===0?accent:steel,at(d,b,(i-1.5)*.081,-.079),[.026,.051,.073],.007,b)
          chip(y,at(d,b,-.121,.145),b,.097,.028,kSeed(j,s))
        }
      }
    }
    // Feed and condensate return on the exposed outer sill. Coil ties
    // sit on the same line as the pipe rather than on the stair steps.
    for(const [d,h,r] of [[1.196,.043,.073],[1.211,.24,.037]]){
      formedTube(g,h>.15?nickel:load,[[s*d,.083,3.368],[s*d,ramp(3.341)+h,3.341],[s*d,apron+h,crown],
        [s*d,apron+h,-3.53],[s*1.09,apron+h,-3.549]],r,.107,fine?12:7)
    }
    for(const z of stations.slice(1)){
      const h=Math.min(ramp(z),apron)
      g.box(enamel,[s*1.19,h+.107,z],[.17,.443,.124],.031)
      if(fine)for(const t of signs)screw(job,[s*1.275,h+.111+t*.152,z],b,.027)
    }
  }
}
const blackSteel=metal.satin(0x30393e)
const kSeed=(j:number,s:number)=>j*43+7*s
// The quarry stair is cast into reusable shuttering in short lifts. The
// windward cheek remains tall; the leeside parapet is raked back for light.
// Bolt sleeves repeat at the same pitch as the shutter ties.
function quarry(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const sand=metal.grit(0x726559),dust=metal.grit(0x5c5148),lamp=metal.optic(0xd2a478)
  const crest=metal.enamel(0x684536),pit=metal.grit(0x363332),sleeve=metal.turned(0x776555)
  // Deep transverse diaphragms, kept below the stair trays.
  skinRun(job,basalt,0,2.985,-2.25,-.289,1.934,.088,.021)
  for(let k=0;k<7;k++){
    const z=2.921-1.017*k,h=Math.min(apron-.151,ramp(z)-.387)
    g.box(pit,[0,Math.max(.103,h-.096),z-.017],[2.17,k===0?.16:.212,.212],.019)
    if(k>0)g.box(steel,[0,h-.183,z],[1.973,.071,.247],.014)
  }
  for(const s of signs) {
    const b=side(s),x=1.196*s
    const ground=(z:number)=>s===1?0:Math.max(0,Math.min(apron,ramp(z))*.409-.369)
    const sill=(z:number)=>Math.min(apron,ramp(z))+.113
    const point=(z:number,h:number,dx=0):V=>[x+s*dx,h,z]
    const stations=[3.565,2.601,1.416,.198,-.913,-2.035,-3.047,-3.64]
    for(let j=1;j<stations.length;j++){
      const a=stations[j-1]-.004,d=stations[j]+.004,c=(a+d)*.5,z=(a-d)*.5
      const p=point(c,0),s0=ground(a),s1=ground(d)
      const stock=tint(s===1?sand:dust,.886+.183*noise(j+13*s))
      die(y,stock,p,b,[[-s*z,s0],[s*z,s1],[s*z,sill(d)],[-s*z,sill(a)]],.213,.032,fine?3:1)
      // Chamfered toe plate follows the top of every cast lift.
      const rail=(x:number,u:number,v:number,h:number,w:number,m:Coating)=>
        g.beam(m,point(a-.023,u+(v-u)*.023/(a-d),x),point(d+.023,v-(v-u)*.023/(a-d),x),h,w,.006)
      rail(-.098,sill(a)-.006,sill(d)-.006,.095,.252,brown)
      rail(-.125,sill(a)+.133,sill(d)+.133,.093,.112,foundry)
      rail(-.127,sill(a)+.716,sill(d)+.716,.054,.081,steel)
      rail(-.137,sill(a)+.986,sill(d)+.986,.093,.146,cladding)
      const ties=(z:number)=>{
        const u=ground(z),range=sill(z)-u
        const count=Math.max(1,Math.floor(range/.591)+1)
        for(let i=0;i<count;i++){
          const h=u+range*(i+.5)/count
          const pin=point(z,h)
          g.band(pit,pin,-.066,.003,.047,0,.003,9,b)
          if(fine){
            g.band(sleeve,pin,-.009,.009,.029,.016,.002,8,b)
            if((j+i)%3===1)bleed(y,at(pin,b,.007,-.032),b,.113,.026,j+i*35)
          }
        }
      }
      for(const t of signs)ties(c+(z-.196)*t)
      if(fine&&j>2){
        const p=point(c,ground(c)+.153)
        chip(y,p,b,.224,.113,j+63)
        for(let k=0;k<3;k++){
          const h=sill(c)-.221-k*.168
          fretting(y,point(c,h),clock(b,Math.atan(slope)*s*(j<6?1:0)),z*1.11,.042,9,j*114+k)
        }
      }
      if(s===1){
        const lower=point(c,sill(c)+.427,-.079)
        const t=sill(d)-sill(a)
        // A perforated guard formed with independent returns on each
        // louvre. Deepest members point into the shadow of the rail.
        for(let i=0;i<4;i++){
          const h=.249+i*.115
          rail(-.071+i*.008,sill(a)+h,sill(d)+h,.103,.044,i===2?dust:crest)
        }
        if(fine&&j===4) {
          const p=at(lower,b,0,0,.089)
          die(y,iron,p,b,rect(.351,.24),.099,.021,3)
          legend(job,at(p,b,0,.023,.005),'LOWER',.297,.11,b)
        }
        if(t<.01&&j>5) {
          const p=point(c,.605,.051)
          die(y,cladding,p,b,rect(.491,.682),.108,.042,fine?4:1)
          die(y,lead,at(p,b,0,.064,.021),b,rect(.383,.383),.045,.031,fine?3:1)
          for(let i=0;i<7;i++){
            const h=.041*i-.066
            g.box(steel,at(p,b,0,h,.021),[.037,.323,.022],.004,b)
          }
          if(fine){
            for(const e of signs)for(const k of signs)screw(job,at(p,b,.202*k,.267*e),b,.025)
            rust(y,at(p,b,.082,-.22),b,.114,.054,j+11)
          }
        }
      }
      if(j===6||s===-1&&j===5) {
        const h=sill(c)-.218
        const p=point(c,h,.042)
        die(y,lead,p,b,rect(.478,.236),.162,.021,3)
        if(fine)legend(job,at(p,b,-.039,0,.004),'D 21',.256,.116,b)
        g.band(lamp,at(p,b,.164,0),-.031,.007,.038,0,.006,10,b)
      }
    }
    for(let j=0;j<stations.length;j++) {
      const z=stations[j],h=sill(z)
      const p=point(z,h,-.113)
      g.beam(iron,point(z,h-.122,-.133),point(z,h+.991,-.124),.068,.059,.006)
      if(s>0) {
        g.box(iron,point(z,h+.491,-.068),[.089,.855,.087],.005)
      }
      if(j&&s<0&&z<.6) {
        const dz=j===stations.length-1?.193:0
        const support=point(z+dz,0,-.124)
        const u=ground(z+dz)
        slab(g,dust,add(support,[0,.092,0]),.422,.184,.373,.039)
        slab(g,iron,add(support,[0,.211,0]),.314,.094,.319,.021)
        g.loft(foundry,[[.183,.137,.112,.021],[u*.66+.097,.088,.096,.016],[u+.136,.186,.116,.034]],support,vertical)
        slab(g,iron,add(support,[0,u,0]),.271,.132,.38,.037)
        const near=stations[j-1]
        g.beam(iron,add(support,[0,.176,0]),point(near,ground(near)+.296,-.132),.084,.067,.008)
        if(fine)for(const e of signs)for(const t of signs)
          screw(job,add(support,[e*.117,.258,t*.118]),top,.033)
      }
      if(s<0) {
        for(let k=0;k<5;k++){
          const f=.298+.149*k
          if(j)g.pipe(k===1?nickel:steel,point(z,h+f,-.122),
            point(stations[j-1],sill(stations[j-1])+f,-.121),.013,7)
        }
      }
      if(fine) {
        const p2=add(p,[s*.113,.993,0])
        die(y,brown,p2,b,rect(.144,.178),.107,.021,3)
        screw(job,p2,b,.033)
      }
    }
  }
  sunFins(job)
}
// A retrofit on the west cheek. Individually indexed blades are carried
// on trunnions at the upper chord and tethered to the sill below.
function sunFins(job:Job){
  const {g,fine}=job,b=side(-1)
  const stock=metal.grit(0x614838),backing=metal.satin(0x574941)
  const span=[3.352,2.418,1.211,.107,-1.013,-2.036,-3.491]
  const edge=(z:number)=>Math.min(apron,ramp(z))+2.138
  const p=(z:number,h:number,x=1.151):V=>[-x,h,z]
  for(let j=0;j<span.length;j++) {
    const a=span[j],h=edge(a)
    g.box(backing,p(a,h-1.027),[.111,2.221,.089],.016)
    g.box(iron,p(a,h),[.176,.157,.168],.018)
    if(fine){
      g.band(nickel,p(a,h,1.218),-.034,.038,.057,0,.007,9,b)
      rivet(job,p(a,h,1.256),b,.019)
    }
    if(!j)continue
    const d=span[j-1],start=edge(d)
    g.beam(steel,p(a,h),p(d,start),.083,.113,.014)
    g.beam(iron,p(a,h-.828,1.116),p(d,start-.828,1.116),.061,.049,.011)
    if(j===3) {
      // Only the two empty blade bearings remain in this service bay.
      g.pipe(foundry,p(a,h-.055),p(d,start-.798),.023,8)
      g.pipe(steel,p(a,h-.821),p(d,start-.056),.016,7)
      continue
    }
    const count=j===6?5:4
    for(let i=0;i<count;i++) {
      const z=a+(d-a)*(i+.45)/count,dy=edge(z)
      const lean=.142+(j===2?.09:.024)
      const tilt=.035+.05*noise(i+j*20)
      const highPoint=p(z,dy+.033,1.16+tilt)
      const toe=p(z+lean,edge(z+lean)-1.831,1.17)
      const tone=tint(i===1&&j===4?cladding:stock,.877+.247*noise(i+1.1*j))
      g.beam(tone,toe,highPoint,.146,.051,.011)
      g.beam(backing,add(toe,[.002,.008,.069]),add(highPoint,[0,-.027,.071]),.024,.064,.004)
      g.pipe(steel,add(highPoint,[.106,-.066,0]),add(highPoint,[-.042,-.066,0]),.032,9)
      g.pipe(iron,add(toe,[.081,.01,0]),add(toe,[-.059,.01,0]),.026,8)
      if(fine){
        for(const k of [0,1]){
          const at=k?add(highPoint,[-.039,-.066,0]):add(toe,[-.052,.01,0])
          g.band(foundry,at,-.021,.009,.048,0,.006,9,b)
          screw(job,add(at,[-.009,0,0]),b,.018)
        }
      }
    }
  }
}
