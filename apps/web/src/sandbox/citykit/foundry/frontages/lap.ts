import {add,Y,Z,X,tau,type V} from '../../../vessel/geometry'
import {vertical,front,lateral,steel,sides,strand,bezier,socketHead,shade} from '../form.ts'
import {scuff,weep} from '../wear.ts'
import {iron,black,gum,bronze,vernier,louvre,gland,sector,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,ink,japanned,oak,pitch,arc,tag,coil,handwheel,gauge,bellows} from './hardware.ts'
import {optic,benchMeter,way,gunblue,violet,oxide,cloth,trial,vial} from './optical.ts'

function chuck(b:Bench,p:V,r:number){
  const {g,n,fine}=b
  g.band(nickel,p,-r*.57,r*.279,r,0,.035*r,n*2,lateral)
  g.band(lead,p,-r*.421,-r*.193,r*1.035,r*.967,.028*r,n*2,lateral)
  for(let k=0;k<3;k++){
    const a=tau*k/3,u=Math.cos(a),v=Math.sin(a)
    const at:V=add(p,[.374*r,u*.647*r,v*.647*r])
    g.box(iron,at,[.529*r,.583*r,.29*r],.041*r,[X,[0,u,v],[0,-v,u]])
    g.box(black,add(at,[.167*r,-u*.241*r,-v*.241*r]),[.384*r,.142*r,.231*r],.016*r,[X,[0,u,v],[0,-v,u]])
    if(fine)socketHead(g,add(at,[.2645*r,u*.097*r,v*.097*r]),X,.083*r)
  }
  optic(b,add(p,[r*.59,0,0]),lateral,.377*r,.279*r,violet)
}

// Cross-slide toric grinder, coolant cup and a few still-wet blanks.
// The geared hand feed and spindle are coaxial. Slurry drains to the front.
function wetGrind(b:Bench){
  const {g,n,m,fine}=b
  g.box(pitch,[0,.026,-.011],[.759,.052,.571],.019)
  g.loft(gunblue,[[.047,.41,.291,.032],[.112,.449,.307,.052],
    [.157,.431,.296,.042],[.194,.42,.243,.063]],[0,0,.002],vertical)
  g.box(iron,[0,.191,-.029],[.857,.042,.473],.009)
  way(b,[.019,.226,-.03],.796)
  g.loft(m.panel,[[.192,.101,.176,.028],[.252,.127,.166,.034],
    [.339,.118,.124,.046],[.497,.097,.11,.052],[.531,.074,.063,.021]],[-.284,0,-.035],vertical)
  const p:V=[-.104,.422,-.03]
  g.band(black,p,-.297,-.027,.109,0,.017,n*2,lateral)
  g.band(steel,p,-.087,.041,.081,0,.007,n*2,lateral)
  chuck(b,p,.093)
  g.box(iron,[-.194,.526,-.029],[.068,.044,.04],.005)
  g.band(iron,p,-.321,-.295,.078,0,.007,n*2,lateral)
  g.band(black,p,-.329,-.315,.053,0,.003,n*2,lateral)
  g.band(nickel,p,-.335,-.324,.031,0,.002,6,lateral)
  if(fine){
    for(let k=0;k<6;k++){
      const a=k*tau/6
      socketHead(g,add(p,[-.321,.062*Math.cos(a),.062*Math.sin(a)]),[-1,0,0],.0052)
    }
  }
  sector(g,lead,p,[[-.087,.119],[-.087,.13],[.064,.13],[.064,.119]],n*2,lateral,-1.014,1.113)
  g.box(lead,[.222,.317,-.028],[.192,.131,.237],.011)
  g.band(m.frame,p,.243,.418,.084,0,.004,n*2,lateral)
  g.band(nickel,p,.111,.412,.038,0,.003,n*2,lateral)
  g.band(iron,p,.095,.133,.057,0,.003,n,lateral)
  g.band(cloth,p,.074,.103,.044,0,.004,n,lateral)
  g.band(lead,p,.391,.479,.036,0,.002,n,lateral)
  handwheel(b,add(p,[.482,0,0]),lateral,.101,1.273,iron,false)
  g.band(bronze,[.228,.328,.073],-.042,.081,.036,0,.003,n,front)
  handwheel(b,[.228,.328,.159],front,.075,.684,japanned)
  // Flexible oil line from gravity reservoir. Braided edge sampled on the
  // same continuous path as the capillary.
  const a:V=[-.281,.596,-.199],e:V=[.021,.482,-.034]
  g.band(steel,a,-.412,.123,.028,0,.002,n,vertical)
  g.turn(iron,a,[[-.04,.024],[-.012,.079],[.124,.083],[.141,.072],[.141,0]],n*2,vertical)
  g.band(oxide,a,.103,.123,.086,.078,.001,n*2,vertical)
  g.band(black,a,.139,.167,.048,0,.003,n,vertical)
  const hose=bezier(add(a,[.018,-.06,0]),[.062,.596,-.209],[.021,.688,-.035],e,fine?28:12)
  strand(g,gum,hose,.011,8)
  gland(b,add(a,[.024,-.06,0]),X,.011)
  g.band(nickel,e,-.032,.034,.013,0,.002,n,vertical)
  g.band(black,e,-.029,-.019,.016,0,.001,n,vertical)
  g.box(black,[-.133,.193,.204],[.387,.028,.117],.006)
  g.box(steel,[-.129,.201,.21],[.367,.027,.112],.005)
  for(let i=0;i<4;i++)trial(b,[-.253+i*.08,.218,.231],vertical,i)
  tag(b,[-.072,.123,.308],.173,.043,'TORIC')
  vernier(b,[-.319,.124,.304],.042,.238)
  louvre(b,[.231,.11,.301],.198,.059,3,lead)
  if(fine){
    coil(b,p,lateral,.038,.142,.227,9,.0046)
    for(let j=0;j<8;j++)g.pipe(lead,[-.302+j*.02,.284,.108],[-.302+j*.02,.439,.072],.004,6)
    for(let k=0;k<3;k++)scuff(g,[-.259+k*.093,.212,.081],[-.188+k*.082,.212,.121],Y,.008,73+k,ink)
  }
}

// Enclosed plunge machine. A softened thermal shield wraps the spindle
// and an offset resin cartridge has its own preheating block.
function plunge(b:Bench){
  const {g,m,n,fine}=b,p:V=[.051,0,-.042]
  g.box(gum,[0,.023,-.033],[.593,.046,.482],.012)
  g.loft(m.frame,[[.039,.334,.277,.047],[.108,.362,.294,.069],
    [.272,.351,.252,.054],[.288,.337,.249,.046]],[0,0,-.012],vertical)
  g.box(lead,[-.009,.179,.246],[.623,.177,.088],.021)
  benchMeter(b,[-.056,.182,.287],.371,'RPM')
  vernier(b,[.206,.183,.294],.061,.82)
  g.loft(m.inlay,[[.277,.227,.075,.019],[.479,.199,.068,.024],
    [.664,.253,.124,.038,0,-.067],[.728,.263,.14,.031,0,-.071]],
    [.016,0,-.19],vertical)
  for(const s of sides){
    const x=p[0]+s*.201
    g.band(steel,[x,0,-.082],.193,.703,.021,0,.003,n,vertical)
    g.band(black,[x,0,-.082],.238,.344,.043,0,.004,n,vertical)
    g.band(lead,[x,0,-.082],.527,.642,.044,0,.004,n,vertical)
    b.tube(iron,[[x,.561,-.122],[x,.572,.178],[x,.704,.194],[x,.764,-.009]],.017,.033)
  }
  g.band(black,p,.257,.312,.167,0,.004,n*2,vertical)
  g.band(nickel,p,.305,.347,.158,0,.006,n*2,vertical)
  g.turn(iron,p,[[.328,0],[.328,.142],[.347,.17],[.379,.171],
    [.381,.159],[.353,.144],[.349,0]],n*2,vertical)
  optic(b,add(p,[0,.36,0]),vertical,.075,.036,violet)
  g.band(steel,p,.424,.636,.046,0,.004,n,vertical)
  g.band(cloth,p,.403,.432,.063,0,.006,n*2,vertical)
  g.band(nickel,p,.428,.462,.067,0,.003,n*2,vertical)
  g.band(lead,p,.489,.651,.082,0,.005,n*2,vertical)
  coil(b,p,vertical,.083,.497,.581,6,.0056)
  g.loft(m.panel,[[.581,.228,.164,.031],[.626,.261,.221,.054],
    [.791,.242,.177,.044],[.82,.175,.122,.056]],p,vertical)
  g.box(black,[.058,.688,.165],[.321,.109,.069],.013)
  g.box(arc,[.058,.687,.202],[.289,.067,.013],.003)
  g.box(lead,[.054,.766,.153],[.242,.046,.044],.004)
  tag(b,[.054,.766,.175],.215,.034,'LAP  4')
  g.box(iron,[.046,.82,-.055],[.193,.018,.174],.008)
  g.box(black,[.046,.827,-.055],[.167,.01,.154],.004)
  for(let j=0;j<7;j++)g.box(steel,[.046,.831,-.119+.021*j],[.163,.012,.013],.002)
  for(const s of sides){
    g.band(black,[.051,.699,.034],s*.264-.011,s*.264+.011,.042,0,.003,n,lateral)
    g.band(nickel,[.051,.699,.034],s*.274-.006,s*.274+.006,.028,0,.002,6,lateral)
    if(fine)socketHead(g,[.051+.28*s,.699,.034],[s,0,0],.013)
  }
  const jar:V=[-.293,.269,-.014]
  g.band(lead,jar,-.055,.222,.072,0,.005,n*2,vertical)
  g.band(black,jar,.209,.242,.066,0,.004,n,vertical)
  vial(b,add(jar,[0,.227,0]),violet,1.379)
  b.tube(gum,[[-.293,.729,-.018],[-.293,.838,-.019],[-.023,.821,-.053]],.015,.049)
  if(fine){
    coil(b,jar,vertical,.072,.021,.184,9,.006)
    for(const s of sides)for(let j=0;j<5;j++){
      const x=.053+.033*j*s
      if(j===0&&s<0)continue
      g.box(lead,[x,.686,.211],[.007,.086,.011],.001)
    }
    for(let i=0;i<12;i++){
      const a=tau*i/12
      socketHead(g,add(p,[.113*Math.sin(a),.349,.113*Math.cos(a)]),Y,.0056)
    }
  }
}

// The dry compound uses a low transverse lap, with a cast vacuum shoe
// covering the far half and a belt-driven separator on the return line.
function abrasive(b:Bench){
  const {g,m,fine,n}=b,c:V=[-.13,0,.018]
  g.band(pitch,c,0,.027,.248,0,.005,n*2,vertical)
  g.loft(m.frame,[[.026,.383,.241,.053],[.063,.428,.276,.046],
    [.154,.407,.252,.077],[.162,.38,.218,.067]],[0,0,0],vertical)
  g.turn(iron,c,[[.147,0],[.148,.221],[.176,.246],[.24,.237],
    [.242,.22],[.189,.211],[.188,0]],n*3,vertical)
  g.band(bronze,c,.187,.233,.214,0,.004,n*2,vertical)
  g.band(ink,c,.228,.247,.192,0,.002,n*3,vertical)
  optic(b,add(c,[0,.255,0]),vertical,.082,.043,violet)
  sector(g,m.panel,c,[[.179,.217],[.189,.256],[.31,.269],[.364,.237],[.382,.217]],n*2,vertical,.163,2.943)
  g.band(lead,[-.13,.377,-.162],-.102,.271,.056,0,.008,n,vertical)
  g.band(lead,[-.13,.676,-.162],-.014,.023,.045,0,.004,n,vertical)
  g.band(steel,[-.13,.699,-.162],-.009,.019,.031,0,.002,6,vertical)
  g.band(nickel,[-.13,.599,-.162],-.037,.079,.072,0,.006,n,vertical)
  g.box(lead,[-.13,.55,-.044],[.087,.061,.351],.009)
  g.band(nickel,c,.312,.638,.022,0,.003,n,vertical)
  g.band(japanned,c,.302,.354,.046,0,.003,n,vertical)
  g.band(oak,c,.284,.314,.073,0,.005,n,vertical)
  handwheel(b,add(c,[0,.624,0]),vertical,.117,4.441,bronze)
  const v:V=[.259,0,-.052]
  g.turn(m.inlay,v,[[.15,0],[.15,.112],[.198,.139],[.311,.139],
    [.438,.084],[.563,.119],[.621,.116],[.641,.082],[.641,0]],n*2,vertical)
  for(const y of [.217,.303,.584])
    g.band(lead,v,y,y+.033,y>.4?.124:.147,0,.004,n*2,vertical)
  g.band(black,v,.626,.682,.087,0,.006,n,vertical)
  bellows(b,[[.257,.663,-.053],[.221,.755,-.183],[.107,.671,-.217],
    [.046,.318,-.151]],.036,.069)
  g.band(lead,[.247,.129,.248],-.035,.053,.037,0,.003,n,front)
  handwheel(b,[.247,.129,.309],front,.078,2.182,iron,false)
  g.box(lead,[.237,.123,.201],[.187,.104,.121],.009)
  gauge(b,[.265,.451,.055],.061,.614)
  b.tube(bronze,[[-.327,.187,.144],[-.328,.309,.153],[-.244,.358,.188],[-.185,.29,.153]],.014,.041)
  tag(b,[-.119,.101,.264],.251,.046,'SILICA')
  if(fine){
    for(let i=0;i<16;i++){
      const t=tau*i/16
      socketHead(g,add(c,[.224*Math.cos(t),.241,.224*Math.sin(t)]),Y,.005)
    }
    for(let j=0;j<6;j++){
      const a=.453+j*.444
      socketHead(g,add(c,[.239*Math.cos(a),.357,-.239*Math.sin(a)]),Y,.007)
    }
    for(let j=0;j<6;j++){
      const r=.099+j*.014
      g.band(shade(cloth,.912+.133*Math.sin(j)),c,.246,.2475,r,r-.003,.0004,n*2,vertical)
    }
    weep(g,[.186,.161,.2615],[.002,-.052,0],Z,.011)
  }
}

export function lap(b:Bench){
  if(b.theme==='alpine')wetGrind(b)
  else if(b.theme==='ice')plunge(b)
  else abrasive(b)
}
