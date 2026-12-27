// Badlands shift clock. Raw water from the surge tank passes through an
// adjustable head valve. Each open cell advances the index by one tooth
// and dumps its charge into the settling trough on the falling side.
import { type V,add,tau } from '../../vessel/geometry'
import { formedTube,metal } from '../../port/metalwork'
import { type Job,forward,signs,slab,vertical } from './fabrication.ts'
import { legend } from './shiftPlates.ts'
import { handwheel } from './millwork.ts'
import { tint } from './joinery.ts'
import { noise,stepWear } from './wear.ts'
import { patina,stains } from './mineral.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,back,brass,cast,clock,die,gun,nickel,
  rect,rivet,screw,shade,side,steel,top } from '../mobility/machining.ts'
import { gauge,stamp } from '../mobility/waybill.ts'
import { sector } from '../mobility/sectors.ts'
import { chip,fretting,rust } from '../mobility/yardwear.ts'

const shale=metal.grit(0x655548),burnt=metal.grit(0x533e31),furnace=metal.grit(0x5a4c41)
const wet=metal.glass(0x293b39),deposits=metal.grit(0x86765c),scale=metal.grit(0x948774)
const iron=metal.satin(0x534d41),boiler=metal.satin(0x684938)
const red=metal.enamel(0x803d2a),alga=metal.enamel(0x37544a),copper=metal.satin(0x846143)
const lead=metal.satin(0x464943),lime=metal.ceramic(0xb7ad94),amber=metal.optic(0xe6aa67)

const centre:V=[-.723,2.248,-.227]
const x0=centre[0],z0=centre[2],pitch=tau/24
const zero=tau/4

// The hub, trough cells and front index turn as a unit. Sloped open
// pockets have separate end cheeks and folded, tangentially set spill
// edges. The entire 24-cell rotor is present in both meshes.
export function bucketRotor(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?72:36
  const atWheel=(a:number,r:number,z:number)=>at(centre,clock(forward,a),r,0,z)
  g.band(iron,centre,-.379,.344,.337,.153,.022,n,forward)
  g.band(gun,centre,-.289,.321,.457,.287,.031,n,forward)
  g.band(lead,centre,.273,.35,.476,.384,.011,n,forward)
  g.band(copper,centre,.322,.38,.296,.181,.011,n,forward)
  g.band(iron,centre,-.281,.263,1.209,1.148,.008,n,forward)
  for(const s of signs){
    g.band(s>0?boiler:lead,centre,.283*s-.043,.283*s+.042,1.532,1.122,.019,n,forward)
    g.band(cast,centre,.327*s-.021,.327*s+.021,1.548,1.487,.006,n,forward)
    g.band(steel,centre,.326*s-.028,.326*s+.029,1.161,1.103,.009,n,forward)
    g.band(nickel,centre,.344*s-.009,.344*s+.01,.413,.387,.004,n,forward)
  }
  for(let j=0;j<24;j++) {
    const a=zero-pitch*j,b=clock(forward,a)
    const p=(r:number,z:number)=>atWheel(a,r,z)
    const t=a+pitch*.49
    g.beam(j%2?copper:boiler,atWheel(t,1.168,0),atWheel(t+.104,1.493,0),.051,.502,.009)
    g.pipe(lead,atWheel(t+.104,1.493,-.292),atWheel(t+.104,1.493,.277),.037,7)
    const face=p(1.324,.352)
    const metal=j===7?red:j%6===0?alga:iron
    die(y,metal,face,b,rect(.28,.289),.061,.026,fine?3:1)
    if(fine||j%3===0){
      const q=clock(b,-tau/4)
      stamp(y,face,q,String(j).padStart(2,'0'),.102,j===0?amber:lime)
    }
    if(j%3===0){
      // Open web wheel. Offset cross ties keep the left and right rods
      // separate where they cross between adjacent fastener circles.
      for(const s of signs){
        const u=a+.139*s
        g.beam(iron,atWheel(u,.371,.186*s),atWheel(a-.207*s,1.17,.229*s),.121,.167,.016)
        g.pipe(cast,atWheel(a-.221*s,.318,.154*s),atWheel(a+.292*s,1.161,.071*s),.037,9)
        g.band(steel,p(.385,.331*s),-.043,.051,.066,0,.008,10,forward)
        g.band(lead,p(1.171,.317*s),-.049,.057,.078,0,.009,12,forward)
      }
    }
    if(!fine)continue
    for(const k of signs)rivet(job,at(face,b,.11*k,-.1),b,.012)
    g.band(lead,p(1.51,.349),-.032,.016,.022,0,.004,7,forward)
    g.band(nickel,p(1.124,.349),-.061,.015,.026,0,.004,8,forward)
    chip(y,at(face,b,-.078,.041),b,.036,.077,291+j)
    if(j%2) {
      // Pale sediment follows the waterline in the loaded half.
      const material=j<10?deposits:lead
      sector(y,material,centre,forward,[[-.243,1.185],[-.241,1.221],[.231,1.231],[.247,1.177]],a-.094,a+.117,5)
    }
  }
}

export function nightWatch(job:Job){
  bucketRotor(job)
  waterPlant(job)
  bush(job)
}

export function waterPlant(job:Job){
  apron(job)
  waitingWall(job)
  weir(job)
  reservoir(job)
  metering(job)
}
// The machined bore is polygonal in the mesh. In the worst angular
// position the bearing touches the middle of a flat. Seat the shoulder
// exactly against the back of the journal, clear of the chamfered rim.
export function bush(job:Job) {
  const n=job.fine?72:36
  const root=.153*Math.cos(Math.PI/n)
  job.g.band(brass,centre,-.424,.346,root,.113,.003,n,forward)
  job.g.band(copper,centre,-.458,-.379,.276,.125,.006,n/2,forward)
}

// The raw-water pool is protected by a returned lip on all four sides.
// The bearing rises on its own sprung caisson behind the water, with the
// shaft passing through the eye of the wheel. The front has no stanchion.
function weir(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?36:16
  const tip=(t:number,h:number,z:number):V=>[x0+t,h,z0+z]
  const atY=(y:number)=>tip(0,y,0)
  slab(g,burnt,atY(.151),3.976,.252,1.718,.224)
  slab(g,iron,atY(.253),3.853,.113,1.612,.153)
  slab(g,wet,atY(.322),3.647,.078,1.476,.099)
  for(const s of signs){
    g.box(shale,tip(0,.377,.746*s),[3.844,.252,.156],.032)
    g.box(furnace,tip(1.827*s,.394,0),[.248,.198,1.399],.044)
    g.box(iron,tip(1.826*s,.491,0),[.24,.042,1.515],.012)
    for(let j=0;j<6;j++){
      const x=(j-2.5)*.563
      g.box(tint(shale,.844+.216*noise(j+.38*s)),tip(x,.501,.757*s),[.552,.042,.224],.009)
      if(fine)rivet(job,tip(x+.199,.522,.768*s),top,.019)
    }
  }
  // Pressure ripples at the lower lip of the last wet bucket.
  if(fine) {
    for(let j=0;j<5;j++){
      const r=.131+j*.1
      g.band(alga,tip(-.211,0,.04),.357,.364,r+.009,r,0,32,vertical)
    }
  }
  const boss=tip(0,0,-1.089)
  slab(g,shale,add(boss,[0,.165,0]),1.141,.269,.744,.127)
  g.loft(boiler,[[.244,.349,.527,.083],[.592,.302,.464,.063],[1.916,.193,.266,.039],
    [2.22,.227,.319,.047],[2.381,.233,.29,.09]],boss,vertical)
  for(const s of signs){
    g.beam(lead,tip(1.342*s,.263,-.931),tip(.143*s,2.066,-1.053),.176,.199,.019)
    g.box(iron,tip(1.339*s,.331,-.926),[.321,.288,.349],.048)
    if(fine)for(const k of signs)
      screw(job,tip(1.339*s+.111*k,.475,-.913),top,.037)
  }
  g.band(lead,centre,-1.441,-.449,.298,0,.034,n,forward)
  g.band(alga,centre,-.694,-.41,.384,.203,.042,n,forward)
  g.band(steel,centre,-1.516,.478,.132,0,.013,n,forward)
  g.band(shade,centre,.415,.581,.253,0,.014,n,forward)
  g.band(cast,centre,.536,.604,.274,.154,.008,n,forward)
  g.band(copper,centre,.568,.623,.138,0,.014,12,forward)
  g.band(iron,centre,.609,.641,.074,0,.011,8,forward)
  if(fine)for(let j=0;j<10;j++){
    const b=clock(forward,j*tau/10)
    screw(job,at(centre,b,.215,0,.604),b,.029)
    screw(job,at(centre,b,.217,0,-1.441),back,.032)
  }
  // A stationary hour hand over the moving register. Its return is
  // kept on the front side of the hub cover throughout the turn.
  const b=clock(forward,.225)
  const p=at(centre,b,0,.042,.525)
  die(y,red,p,b,[[-.108,-.296],[.119,-.281],[.046,.982],[0,1.174],[-.077,.998]],.081,.018,4)
  g.pipe(brass,at(p,b,0,.187,-.013),at(p,b,0,1.04,-.012),.021,10)
  if(fine) {
    die(y,gun,at(p,b,0,.44,.013),b,rect(.095,.193),.023,.021,3)
    for(const s of signs)rivet(job,at(p,b,0,.44+.068*s,.013),b,.014)
    rust(y,at(p,b,-.056,.329),b,.039,.123,33)
  }
}
// The level indicator and overflow pipe are both independent of the
// feed. A leaking seat can be serviced via the capped tee above the valve.
function reservoir(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?32:14
  const tank:V=[1.944,0,-.567]
  const p=(x:number,h:number,z:number):V=>add(tank,[x,h,z])
  slab(g,burnt,p(0,.149,0),1.611,.242,1.754,.219)
  slab(g,iron,p(0,.279,0),1.397,.131,1.481,.17)
  g.band(boiler,tank,.252,.447,.652,0,.029,n,vertical)
  g.turn(alga,tank,[[.384,0],[.397,.424],[.463,.498],[.588,.529],[1.956,.525],
    [2.078,.433],[2.316,.449],[2.731,.631],[2.801,.667],[4.233,.667],[4.343,.63],
    [4.508,.519],[4.607,.291],[4.607,0]],n,vertical)
  for(const h of [.653,1.738,2.773,3.813,4.212]){
    const r=h<2?.531:.671
    g.band(copper,tank,h-.051,h+.052,r+.051,r-.041,.008,n,vertical)
    g.band(nickel,tank,h-.031,h-.004,r+.058,r+.017,.007,n,vertical)
    if(fine)for(let k=0;k<14;k++){
      const b=clock(vertical,tau*(k+.5)/14)
      const q=at(tank,b,r+.038,0,h+.052)
      rivet(job,q,top,.014)
    }
  }
  for(const s of signs)for(const k of signs){
    const x=.463*s,z=.449*k
    g.box(lead,p(x,1.54,z),[.118,2.441,.113],.011)
    g.box(steel,p(x,.414,z),[.218,.214,.211],.029)
    g.beam(boiler,p(x,.711,z),p(-x,2.39,z),.094,.073+k*.005+s*.008,.009)
    g.pipe(iron,p(x,.651,z),p(x,2.552,z),.037,8)
    if(fine)for(const j of signs)
      screw(job,p(x+.073*j,.521,z),top,.031)
  }
  g.band(shade,tank,4.541,4.68,.343,0,.026,n,vertical)
  g.band(iron,tank,4.656,4.731,.379,0,.022,n,vertical)
  g.band(brass,tank,4.721,4.794,.121,0,.008,n/2,vertical)
  g.band(gun,tank,4.768,4.846,.072,0,.012,n/2,vertical)
  formedTube(g,copper,[p(.29,4.501,-.159),p(.37,4.852,-.159),p(.708,4.852,-.159),p(.815,4.528,-.159),
    p(.815,.396,-.159),p(.493,.321,-.159)],.071,.136,n/2)
  for(const h of [.924,2.863,3.863]){
    g.band(iron,p(.815,0,-.159),h-.067,h+.084,.093,0,.009,10,vertical)
    g.pipe(steel,p(.801,h,-.159),p(.469,h,-.148),.043,8)
  }
  // Sight glass. Each unit marker shares the plane of the backing.
  const face=p(.186,3.32,.714)
  die(y,lead,face,forward,rect(.228,.82),.168,.031,3)
  for(const h of [3.011,3.638]) {
    g.pipe(iron,p(.137,h,.522),p(.137,h,.816),.068,9)
    g.band(copper,p(.137,h,.796),-.051,.044,.059,0,.011,10,vertical)
  }
  g.pipe(wet,p(.137,3.042,.796),p(.137,3.601,.796),.033,12)
  g.pipe(alga,p(.137,3.043,.808),p(.137,3.324,.808),.031,9)
  if(fine){
    for(let i=0;i<23;i++)g.box(i>15?deposits:lime,at(face,forward,.062,-.263+i*.023),[i%5?.037:.075,.006,.007])
    patina(job,tank,3.759,.667,3.061,.667,n,-1.047,.789,23)
    for(let k=0;k<10;k++){
      const b=clock(vertical,k*tau/10)
      screw(job,at(tank,b,.317,0,4.731),top,.034)
    }
    const panel=p(-.273,3.266,.695)
    die(y,iron,panel,forward,rect(.41,.514),.281,.027,4)
    legend(job,at(panel,forward,0,.113,.009),'DW 06',.332,.152)
    for(let j=0;j<5;j++)g.box(j===3?steel:shade,at(panel,forward,0,-.063-j*.032),[.26,.019,.022],.004)
    rust(y,at(panel,forward,.134,.015),forward,.068,.037,99)
  }
  // Feed line clears the moving envelope above the index. A bronze
  // nozzle flares at the tip and drops to a closed, replaceable throat.
  const u=x0+.377
  formedTube(g,boiler,[p(-.487,4.047,.312),[u,4.047,z0],[u,3.931,z0]],.079,.097,n/2)
  for(const x of [.176,.378,1.216]){
    const q:V=[x,4.047,z0]
    g.band(iron,q,-.039,.033,.119,0,.013,n/2,side(1))
    if(fine)for(let i=0;i<6;i++)screw(job,at(q,clock(side(1),i*tau/6),.091,0,.033),side(1),.026)
  }
  g.band(copper,[u,0,z0],3.881,3.96,.094,0,.009,n/2,vertical)
  g.band(shade,[u,0,z0],3.867,3.902,.067,.047,.005,10,vertical)
  g.band(cast,[.261,4.047,z0],-.117,.126,.098,0,.011,n/2,forward)
  handwheel(job,[.261,4.047,.013],.139,6)
  formedTube(g,copper,[p(-.266,1.324,.33),p(-.266,1.324,.765),p(-.266,.373,.765),
    [1.096,.373,.138]],.068,.087,n/2)
  const junction=p(-.266,.929,.765)
  g.band(steel,junction,-.163,.166,.113,0,.011,n/2,vertical)
  g.band(iron,junction,-.082,.208,.087,0,.004,n/2,forward)
  gauge(y,add(junction,[0,0,.238]),forward,.126)
}
// The inclined gauge on the west end reads from the sump impulse line.
// Leave a 1.6 m approach ahead of the flush readout and registration mark.
function metering(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const z=1.664
  const p=(x:number,h:number,d:number):V=>[x,h,z+d]
  slab(g,burnt,p(0,.098,0),1.332,.133,.644,.102)
  slab(g,lead,p(0,.17,0),1.022,.098,.461,.061)
  g.loft(boiler,[[.219,.199,.372,.041],[.368,.143,.248,.037],
    [.547,.122,.301,.026,-.04],[.683,.197,.527,.047]],p(0,0,0),vertical)
  g.box(iron,p(0,.726,0),[1.47,.156,.689],.043)
  slab(g,alga,p(0,.814,0),1.511,.084,.731,.113)
  const display=p(.297,.859,.036)
  die(y,gun,display,top,rect(.461,.268),.071,.023,3)
  for(let j=0;j<4;j++){
    const x=.117+j*.117
    g.box(iron,p(x,.862,.047),[.104,.031,.216],.009)
    stamp(y,p(x,.8775,.047),top,'1307'[j],.099,lime)
  }
  const o=p(-.364,.871,.018)
  g.band(steel,o,-.053,.012,.221,.154,.008,18,vertical)
  g.band(shade,o,-.034,.009,.171,0,.014,16,vertical)
  for(let i=0;i<12;i++){
    const a=clock(top,tau*i/12)
    g.box(i===1?amber:nickel,at(o,a,.173,0,.012),[.007,.033,.011],0,a)
  }
  g.pipe(copper,add(o,[-.026,.018,-.037]),add(o,[.126,.015,.116]),.012,7)
  g.band(red,o,.006,.028,.043,0,.004,8,vertical)
  if(fine){
    legend(job,p(.071,.732,.353),'HOUR INDEX',.664,.106)
    for(const s of signs){
      for(const k of signs)screw(job,p(s*.637,.856,k*.231),top,.03)
      chip(y,p(.606*s,.856,.071),top,.051,.114,71+s)
    }
    fretting(y,p(.051,.856,.279),top,1.171,.094,31,127)
  }
  if(fine) for(let j=0;j<7;j++){
    const x=.307+(j-3)*.052
    g.box(j===3?amber:steel,p(x,.858,-.173),[.037,.011,.044],.004)
  }
  formedTube(g,iron,[p(0,.39,-.091),p(0,.137,-.241),p(-.731,.139,-.641),[-.731,.274,.487]],.052,.113,10)
}
// Unequal salvaged pavers and an old bus stop adapted as the shade
// wall. A clear path runs across the front and up both sides.
function apron(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  slab(g,furnace,[0,.017,0],9.731,.034,9.697,.721)
  for(let j=0;j<10;j++)for(let k=0;k<7;k++) {
    const x=1.37*(k-3),z=(j-4.5)*.941
    const trim=(k===0||k===6)&&(j===0||j===9)
    if(trim)continue
    const tinting=tint(j===7&&k===2?burnt:shale,.823+.16*noise(k+34*j))
    slab(g,tinting,[x,.037,z],1.356,.021,.93,.043)
    if(fine&&j>5&&k%2===1)stepWear(job,[x-.251,.0475,z-.163],.466,.251,j*137+k)
  }
  // The gate drain intercepts overflow from the calibration trough.
  for(const s of signs){
    const x=s*2.698
    g.box(gun,[x,.048,1.981],[.234,.011,4.324],.005)
    for(let j=0;j<(fine?62:31);j++){
      const z=-.145+j*(fine?.069:.138)
      g.box(j%9===0?copper:cast,[x,.054,z],[.192,.009,fine?.027:.052],.002)
    }
    for(const d of signs)g.box(iron,[x+.109*d,.053,1.969],[.019,.008,4.31],.003)
  }
  for(let j=0;j<4;j++){
    const x=-2.021+1.323*j
    const h=.558+.155*(j%2)
    // Cast water stops carry slats of salvaged tram flooring.
    slab(g,burnt,[x,.224,-3.784],1.303,.384,.757,.099)
    g.box(lead,[x,.411,-3.761],[1.227,.072,.689],.021)
    for(let k=0;k<4;k++){
      g.box(k===3?shale:boiler,[x,.471,-3.961+k*.147],[1.27,.077,.137],.019)
    }
    g.box(iron,[x,h,-4.108],[1.241,h+.146,.167],.033)
    g.box(shale,[x,h+.22,-4.02],[1.216,.334,.193],.029)
    if(fine){
      for(const t of signs)screw(job,[x+t*.492,h+.207,-3.9235],forward,.034)
      chip(y,[x+.196,h+.327,-3.9235],forward,.165,.08,342+j)
    }
  }
}
// Salvaged bus shelter behind the measuring pool. Its thick sandstone
// ribs support a row of shade blades. The east end has lost its last
// two sections, exposing the fixing plates and the old map cabinet.
function waitingWall(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const ironstone=metal.grit(0x554a41),ash=metal.grit(0x54463d)
  const x=[-2.813,-1.356,.009,1.29,2.69]
  for(let j=0;j<x.length;j++){
    const c=x[j],h=j===4?1.939:2.589
    const p:V=[c,0,-4.407]
    slab(g,furnace,add(p,[0,.174,0]),.573,.306,.756,.108)
    g.loft(ironstone,[[.277,.314,.191,.052],[.912,.23,.153,.037,-.08],
      [h-.32,.157,.093,.021],[h,.26,.118,.024,.092]],p,vertical)
    g.box(iron,add(p,[0,h-.023,.063]),[.294,.132,.584],.017)
    g.beam(boiler,add(p,[0,.43,-.278]),add(p,[0,h-.113,-.137]),.072,.083,.009)
    if(j<4) {
      g.beam(iron,[c,2.634,-4.629],[c,2.482,-2.674],.149,.113,.019)
      g.beam(lead,[c,1.934,-4.251],[c,2.55,-3.521],.092,.088,.009)
      g.pipe(iron,[c,2.649,-4.393],[c,2.901,-4.356],.051,9)
      g.pipe(steel,[c,2.879,-4.351],[c,2.457,-2.788],.018,8)
    }
    if(!j)continue
    const a=x[j-1],mid=.5*(c+a)
    g.box(ash,[mid,1.332,-4.415],[c-a,.721,.113],.011)
    for(let k=0;k<3;k++)g.box(lead,[mid,1.801+k*.146,-4.412],[c-a-.021,.087,.073],.009)
    if(j<4){
      for(let k=0;k<10;k++){
        const z=-4.459+k*.181,h=2.68-.014*k
        const repair=j===2&&k===6
        g.box(repair?steel:tint(boiler,.73+.21*noise(21*k+j)),[mid,h,z],[c-a-.027,.093,.151],.016)
        if(fine){
          g.box(lead,[mid,h+.038,z+.068],[c-a-.076,.044,.027],.006)
          if(k%4===0)for(const s of signs)rivet(job,[mid+s*((c-a)/2-.087),h+.0465,z],top,.016)
        }
      }
      g.box(iron,[mid,2.511,-2.814],[c-a-.034,.244,.134],.023)
      if(fine) {
        for(const s of signs){
          const x=mid+s*((c-a)/2-.147)
          screw(job,[x,2.478,-2.747],forward,.041)
          stains(job,[x,2.46,-2.747],.066,.063,85+s+j)
        }
      }
    }else{
      const p:V=[mid,1.415,-4.219]
      die(y,iron,p,forward,rect(1.198,.521),.234,.041,4)
      die(y,shade,add(p,[0,0,.016]),forward,rect(1.104,.421),.057,.023,4)
      stamp(y,at(p,forward,-.287,.054,.016),forward,'W 16',.108,scale)
      for(let k=0;k<6;k++) {
        g.box(k===1?alga:steel,at(p,forward,.236,.148-k*.059,.016),[.468,.019,.009],.003)
      }
    }
  }
  // Counterweight well access and the twin ferrules of the old pipe.
  const access:V=[-3.51,.049,1.416]
  g.band(iron,access,-.029,.005,.462,0,.003,24,vertical)
  g.band(lead,access,.002,.009,.391,0,.003,24,vertical)
  for(let i=-3;i<=3;i++)g.box(copper,add(access,[.087*i,.008,0]),[.026,.007,.51-.021*i*i],.002)
  if(fine)for(let i=0;i<8;i++){
    const b=clock(top,i*tau/8)
    rivet(job,at(access,b,.418,0,.005),b,.019)
  }
}
