import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal,formedTube } from '../../port/metalwork'
import { type Coating,type V } from '../../vessel/geometry'
import { postalFinish } from './postal'
import { bayLatch, bezel } from './dropAccess'

export const iron=metal.carbon(0x2c3539),boot=metal.elastic(0x161819),lead=metal.satin(0x414548)
export const steel=metal.satin(0x858983),peg=metal.turned(0xb5ad99),lens=metal.glass(0x0e1d27)
export const cord=metal.cord(0x6a5449),nickel=metal.turned(0x907351),pulp=metal.grit(0xc1b190)
export const live=metal.optic(0x81c69e),amber=metal.optic(0xd68d44),off=metal.glass(0x441808)
export const pair=[-1,1]

// Common mechanism positions allow a single parcel scanner, receipt rail
// and deposit seal to be stocked for all three cabinets. Z is the
// customer side. The two service locks are only reachable from behind.
export function drawing(g:Works,theme:PortTheme,lod:0|1|2){
  const t=g.g,fine=lod===2,mid=lod>0,n=fine?14:mid?9:6
  const box=(p:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
    t.box(p,[x,y,z],[w,h,d],fine?r:0)
  const pin=(x:number,y:number,z:number,r=.011)=>{
    if(!fine)return
    const s=Math.sign(z)
    t.pipe(peg,[x,y,z-.007*s],[x,y,z+.005*s],r,8)
    t.pipe(boot,[x,y,z+.003*s],[x,y,z+.007*s],r*.49,6)
  }
  const tube=(p:Coating,path:V[],r:number,corner:number)=>formedTube(t,p,path,r,corner,n)
  const knob=(p:Coating,x:number,y:number,z:number,r:number,d:number)=>{
    t.pipe(p,[x,y,z],[x,y,z+d],r,n)
  }
  const hinge=(x:number,y:number,z:number,h:number,r:number)=>{
    t.pipe(lead,[x,y-h*.5,z],[x,y+h*.5,z],r*.73,n)
    for(const s of pair){
      const a=y+s*h*.287
      t.pipe(steel,[x,a-h*.169,z],[x,a+h*.169,z],r,n)
    }
  }
  // The enamel here is on a rain-exposed casting, lighter than the
  // letter-board and the indoor branch office stock in the same town.
  const base=postalFinish(theme)
  const field=theme==='alpine'?metal.enamel(0x276652):base.field
  return {g,t,theme,lod,fine,mid,n,box,pin,tube,knob,hinge,
    frost:theme==='ice',dry:theme==='badlands',...base,field}
}
export type Drop=ReturnType<typeof drawing>

// A pivoting half-drum under an anti-fishing lip. Upper and lower
// stops leave a 730 × 204 mm clear throat. Beyond its dark backstop
// the parcel falls into the locked caddy. No cabinet solid fills it.
function drum(d:Drop){
  const {box,t,trim,field,casework,pin,knob,n,mid,fine,frost,dry}=d
  box(casework,0,1.026,-.085,1.048,1.691,.668,.024)
  box(boot,0,1.039,.249,.818,.286,.038)
  box(lead,0,.632,.331,.999,.61,.21,.018)
  box(iron,0,1.483,.308,1.014,.731,.197)
  const u=.447
  for(const s of pair){
    box(casework,u*s,1.038,.368,.144,.459,.264,.016)
    box(field,u*s,1.046,.487,.101,.33,.076,.008)
    knob(steel,u*s,1.047,.514,.039,.02)
    knob(boot,u*s,1.047,.53,.018,.011)
    if(mid){
      pin(u*s,1.164,.525)
      pin(u*s,.926,.525)
    }
  }
  box(boot,0,1.171,.359,.759,.064,.269)
  box(trim,0,1.183,.487,.821,.047,.094)
  box(lead,0,1.148,.451,.732,.024,.089)
  if(mid){
    // A brush seal and parcel sensor sit behind the lip, clear of the
    // anti-pry flange on the rotating basket.
    for(let j=0;j<13;j++)box(j===11?lens:cord,(j-6)*.051,1.131,.423,.042,.04,.019)
    box(live,-.296,1.148,.498,.087,.012,.02)
  }
  box(steel,0,.93,.364,.757,.064,.214)
  box(boot,0,.947,.371,.742,.035,.198)
  t.pipe(lead,[-.381,.883,.455],[.385,.883,.455],.069,n)
  box(field,0,.772,.469,.756,.25,.074,.023)
  box(boot,0,.825,.513,.653,.109,.029)
  box(trim,0,.859,.542,.603,.038,.092,.007)
  // A deep winter glove needs two independent ridges. The dust shoe
  // uses a comb of sacrificial strips, the rain shoe a single gutter.
  if(frost){
    for(const s of pair)box(casework,s*.162,.853,.578,.227,.044,.043,.006)
    if(mid)for(let j=0;j<3;j++)for(const s of pair)
      box(peg,s*(.101+j*.059),.852,.6,.023,.032,.009)
  }else if(dry){
    for(let j=0;j<7;j++)
      box(j===3?boot:lead,(j-3)*.078,.858,.586,.037,.037,.023)
  }else{
    box(nickel,0,.841,.565,.614,.023,.053,.004)
    for(const s of pair)box(steel,.292*s,.847,.573,.038,.053,.041)
  }
  box(iron,0,.762,.528,.511,.041,.044)
  if(mid){
    box(steel,0,.696,.51,.648,.018,.033)
    const a=frost?live:dry?amber:d.ink
    for(const s of pair){
      t.beam(a,[s*.037,.761,.551],[s*.006,.747,.551],.012,.011)
      pin(s*.343,.704,.506)
    }
  }
  // Removable denomination tray with a visible seal and witness tabs.
  box(boot,0,.492,.434,.946,.293,.05)
  box(field,0,.478,.463,.901,.26,.037,.012)
  for(const s of pair){
    box(trim,s*.386,.481,.482,.05,.167,.02)
    if(fine)for(const a of pair)pin(s*.386,.481+a*.051,.492,.007)
  }
  if(dry||frost){
    const fins=mid?11:5
    for(let i=0;i<fins;i++){
      const x=(i/(fins-1)-.5)*.552
      box(frost?steel:boot,x,.474,.482,.032,.144,.019)
    }
  }else{
    box(lead,0,.487,.481,.534,.114,.02)
    box(steel,0,.51,.491,.381,.031,.022)
  }
}

// Angled scan bay behind a deep weather eye. The wrist rest and
// printed-field receipt let the unit be read from chair height.
function terminal(d:Drop){
  const {box,mid,fine,trim,field,pin,casework}=d
  box(field,0,1.503,.419,.955,.593,.087,.025)
  box(iron,.151,1.485,.471,.555,.411,.112,.037)
  box(boot,.151,1.505,.527,.496,.311,.027)
  box(lens,.157,1.498,.54,.469,.276,.017)
  box(steel,.149,1.686,.531,.561,.042,.153,.008)
  box(casework,.15,1.303,.538,.502,.054,.091)
  box(live,.148,1.333,.544,.231,.018,.025)
  box(boot,-.302,1.462,.475,.253,.324,.087,.022)
  box(trim,-.303,1.561,.521,.194,.076,.043,.01)
  box(iron,-.305,1.56,.542,.152,.023,.019)
  box(lead,-.302,1.419,.521,.182,.131,.032)
  box(lens,-.3,1.422,.54,.121,.068,.028)
  box(amber,-.304,1.471,.538,.087,.01,.015)
  bezel(d)
  if(!mid)return
  // Barcode target. No character decals or invented sale labels.
  for(const s of pair)for(const v of pair){
    box(live,.148+s*.103,1.499+v*.061,.549,.009,.03,.009)
    box(live,.148+s*.088,1.499+v*.074,.549,.034,.009,.008)
  }
  for(let i=0;i<9;i++){
    const x=.147+(i-4)*.019
    box(i%3===2?trim:steel,x,1.499,.547,.007+.002*(i%4),.077,.01)
  }
  box(pulp,-.306,1.548,.559,.096,.007,.038)
  box(pulp,-.305,1.525,.576,.095,.042,.007)
  if(fine){
    for(const s of pair)pin(.148+s*.221,1.308,.5835)
    for(let i=0;i<3;i++)box(lead,-.306,1.518+i*.007,.579,.062-.009*i,.002,.003)
  }
}

export function core(d:Drop){
  const {box,fine,mid,casework,field,pin,hinge,trim,knob,tube,g,ink}=d
  box(boot,0,.054,0,1.022,.108,.958)
  box(lead,0,.16,-.014,1.145,.154,.943,.026)
  box(casework,0,.293,.012,1.046,.19,.877)
  drum(d)
  terminal(d)
  // Real downlight with a narrow lip and an unshaded light origin.
  box(iron,0,1.809,.373,1.03,.097,.435)
  box(boot,0,1.785,.541,.851,.047,.102)
  box(ink,0,1.76,.537,.742,.021,.068)
  g.lamp([0,1.742,.573],ink[0],d.frost?.497:d.dry?.535:.566,-.579)
  // Keyed rear collection cassette with active service latch.
  box(iron,0,1.037,-.423,.983,1.608,.061)
  box(field,0,.851,-.46,.928,1.127,.076,.029)
  box(boot,0,.824,-.496,.811,.997,.021)
  box(casework,0,.825,-.51,.77,.946,.031,.019)
  box(steel,0,.386,-.525,.757,.058,.033)
  tube(trim,[[-.174,.977,-.513],[-.174,.977,-.588],[.177,.977,-.588],[.177,.977,-.513]],.021,.036)
  knob(steel,.302,.804,-.508,.069,-.041)
  knob(boot,.302,.804,-.543,.041,-.017)
  box(peg,.302,.804,-.56,.012,.048,.013)
  for(const s of pair){
    const h=.856+s*.354
    hinge(-.404,h,-.507,.124,.018)
    if(fine){
      pin(.411,h,-.498)
      pin(-.243,.804+s*.327,-.5255)
    }
  }
  bayLatch(d)
  box(trim,0,1.603,-.444,.843,.256,.068)
  box(boot,0,1.603,-.473,.769,.186,.039)
  const fins=mid?13:6
  for(let i=0;i<fins;i++)box(steel,.638*(i/(fins-1)-.5),1.61,-.493,.029,.136,.023)
}
