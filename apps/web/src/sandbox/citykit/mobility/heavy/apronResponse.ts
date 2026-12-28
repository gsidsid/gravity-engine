import { type Rig, signs, fore, diode, signal, scan } from '../../../motorpool/shop'
import { X, Y, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { castText } from '../../letterpress/cast'
import { responseCells, type ApronCell } from '../motor/apronGlass'
import { sash } from './apronSash'

const frame=metal.carbon(0x2b3339),boot=metal.elastic(0x141b1f)
const alloy=metal.satin(0x7b8280),steel=metal.turned(0xb1b7b5)
const cover=metal.ceramic(0xcbd0c9),grate=metal.grate(0x344146)

// The front corner of each roof terminates in a rain gutter rather than
// a curved return into the door glass. The high spot stays at the original
// electrical socket, even on the adjustable snow bridge.
function roofPanel(r:Rig,c:ApronCell,raised:boolean){
  const {x,z0,visor,roof,w,sill,back,head}=c,t=r.g.g
  const panel=metal.enamel(raised?r.trim:r.paint)
  const width=w-.019
  t.loft(panel,[
    [z0+.041,width-.122,.056,.019],[z0+.163,width,.056,.019],
    [visor-.016,width,.056,.019],[visor+.077,width-.093,.056,.019],
  ],[x,roof-.056,0],[Z,X,Y])
  t.box(frame,[x,roof-.074,visor+.064],[w*2-.129,.092,.104])
  for(const s of signs){
    const x0=x+s*(w-.052),z=z0+.227
    t.box(alloy,[x0,roof-.024,(z+visor)*.5],[.064,.082,visor-z])
    if(!r.near)continue
    t.box(boot,[x0,roof+.021,(z+visor)*.5],[.03,.029,visor-z-.065])
    t.box(steel,[x0,head-.027,back],[.093,.098,.169])
    t.box(boot,[x0,sill+.073,back-.027],[.091,.146,.097])
  }
}

function number(r:Rig,c:ApronCell,code:string,z:number,size:number){
  const t=r.g.g
  t.box(frame,[c.x,c.roof+.014,z],[size,.051,.487])
  if(!r.near)return
  const id=code+String((r.id+26)%100).padStart(2,'0')
  castText(t,r.frost?'ice':r.copper?'badlands':'alpine',id,size-.115,.312,cover,Y,
    (u,v,h)=>[c.x+u,c.roof+.048+h,z-v],.017,alloy,true)
  for(const s of signs)for(const q of signs) {
    const x=c.x+s*(size*.5-.036),a=z+q*.196
    t.pipe(steel,[x,c.roof+.023,a],[x,c.roof+.049,a],.016,6)
  }
}

// Fire appliance. The raised observer monitors the low forward nozzle.
// Keep a continuous central trough for the hose and transfer the cab
// weight to the lower sill on each side rather than spanning the line.
export function rescueCell(r:Rig,side:number,driver:boolean,high:boolean){
  const datum=driver?responseCells.pilot:high?responseCells.high:responseCells.relief
  const c={...datum,x:side*datum.x}
  const {x,y,w,back,z0,z1,roof,sill,head,depth}=c,t=r.g.g
  const skin=metal.enamel(driver?r.paint:r.trim),fuel=metal.enamel(r.accent)
  const low=driver?1.536:1.549
  const a=(sill+.019-low)*.5
  t.loft(skin,[
    [z0+.025,w-.137,a,.07],[z0+.176,w-.011,a,.07],
    [z1-.226,w-.011,a,.07],[z1-.052,w-.185,a,.07],
  ],[x,low+a,0],[Z,X,Y])
  // Aft header and side hatch. Neither box crosses the central monitor.
  const b=(head+.047-low)*.5
  t.loft(skin,[
    [z0+.071,w-.161,b,.077],[z0+.226,w-.006,b,.077],[back+.022,w-.006,b,.077],
  ],[x,low+b+.012,0],[Z,X,Y])
  const z=z0+.417*depth
  t.box(frame,[x,low-.044,z],[w*1.467,.234,depth*.681])
  t.box(boot,[x-side*.087,low-.136,z+.037],[w*1.239,.123,depth*.568])
  sash(r,c)
  roofPanel(r,c,!driver)
  number(r,c,driver?'F':'M',driver?2.404:1.859,w*1.514)
  const a0=x+side*(w-.007),handle=back+.372
  // A positive rail guards the lens against hoses dragged round the nose.
  t.box(frame,[x,y-.411,z1-.057],[.453,.291,.151])
  t.box(boot,[x,y-.519,z1+.017],[.402,.127,.125])
  t.box(cover,[x,y-.577,z1+.026],[.386,.051,.126])
  t.box(alloy,[a0,sill-.172,(back+z1-.367)*.5],[.125,.316,z1-.367-back])
  t.box(skin,[a0+side*.059,sill-.163,(back+z1-.336)*.5],[.037,.238,z1-.437-back])
  t.box(grate,[a0,sill+.038,back-.432],[.094,.586,.486])
  t.box(cover,[a0+side*.046,sill+.251,back-.412],[.038,.106,.519])
  if(driver){
    t.pipe(frame,[x,roof-.029,1.327],[x,roof+.064,1.327],high?.314:.226,r.near?18:10)
  }else{
    // Receiver and pressure filter in the observer's shorter canopy.
    t.box(boot,[x,roof+.016,1.129],[w*1.539,.063,.639])
    t.box(grate,[x,roof+.046,1.127],[w*1.397,.048,.567])
    if(r.near)for(const s of signs){
      const u=x+s*w*.661
      t.box(steel,[u,roof+.061,1.138],[.043,.047,.614])
    }
  }
  if(!r.near)return c
  for(const s of signs) {
    t.box(alloy,[x+s*.143,y-.516,z1+.063],[.036,.077,.06])
    const x1=x+s*w*.643
    t.box(boot,[x1,roof+.011,driver?3.015:2.338],[.068,.054,.398])
    t.box(fuel,[x1,roof+.032,driver?3.018:2.348],[.027,.031,.365])
  }
  r.strip([x-.142,y-.523,z1+.085],[x+.142,y-.523,z1+.085],fore,.021,driver?diode:scan)
  const latch=a0+side*.09
  t.box(boot,[latch,sill-.15,handle],[.066,.136,.327])
  t.box(steel,[latch+side*.03,sill-.145,handle],[.052,.053,.256])
  t.box(fuel,[latch+side*.036,sill-.15,handle-.104],[.063,.084,.069])
  for(let j=0;j<4;j++)
    t.box(alloy,[a0+side*.041,sill+.112-.094*j,back-.447],[.031,.033,.42])
  const z2=z1-.653
  t.box(frame,[latch,sill-.188,z2],[.079,.249,.141])
  t.pipe(steel,[latch+side*.042,sill-.339,z2],[latch+side*.042,sill-.055,z2],.026,8)
  return c
}

// The plough bridge moves up and aft on its original actuators. Do not
// shear the cabin: only the rod ends, vent necks, beacon and optical
// socket need the legacy heights. Set the entire walking plane level.
export function plowCell(r:Rig,shift:number,lift:number,height:(y:number,z:number)=>number){
  const p=responseCells.plow
  const c={...p,y:p.y+lift,sill:p.sill+lift,head:p.head+lift,roof:p.roof+lift,
    z0:p.z0+shift,z1:p.z1+shift,front:p.front+shift,back:p.back+shift,visor:p.visor+shift}
  const {sill,roof,front,z0,w}=c,t=r.g.g
  const issue=r.id%4,skin=metal.enamel(r.paint),line=metal.enamel(r.stripe)
  const floor=1.951+lift,base=(sill+.017-floor)*.5
  t.loft(skin,[
    [z0+.018,w-.293,base,.084],[z0+.266,w-.045,base,.084],
    [front-.141,w-.045,base,.084],[front+.098,w-.284,base,.084],
  ],[0,floor+base,0],[Z,X,Y])
  t.box(frame,[0,sill-.079,front-.107],[2.124,.177,.299])
  t.box(boot,[0,sill-.25,front+.037],[1.719,.16,.143])
  // The rear header lands inside the tray's shoulder. Its floor return
  // sits 57 mm above the exposed plate.
  const heel=floor+.057,shoulder=roof-heel-.041
  t.loft(frame,[
    [z0+.035,.887,.5*shoulder,.096],[z0+.198,1.05,.5*shoulder,.096],
    [c.back+.037,1.05,.5*shoulder,.096],
  ],[0,heel+.5*shoulder,0],[Z,X,Y])
  sash(r,c)
  roofPanel(r,c,issue===1)
  number(r,c,'D',1.373+shift,1.237)
  const beaconAt=.661+shift
  const top=height(3.613,beaconAt)-.068
  t.box(boot,[0,(roof-.026+top)*.5,beaconAt],[.761,top-roof+.026,.741])
  t.box(alloy,[0,top-.018,beaconAt],[.79,.061,.776])
  const vz=(issue===0?.016:issue===2?.847:.361)+shift
  const exhaust=height(3.577,vz)-.048
  for(const s of signs){
    const x=s*.611
    t.box(skin,[x,(exhaust+roof-.036)*.5,vz],[.428,exhaust-roof+.036,.471])
    t.box(boot,[x,exhaust-.026,vz],[.449,.079,.506])
    t.box(grate,[s*.838,roof+.014,1.328+shift],[.347,.048,.585])
    t.box(line,[s*.827,roof+.041,1.521+shift],[.309,.023,.069])
    // Forward marker banks are behind two sacrificial steel brows.
    const z=front+.139,y=sill-.162
    t.box(frame,[s*.638,y,z-.086],[.742,.138,.158])
    t.box(cover,[s*.631,y+.071,z-.062],[.836,.048,.174])
    const count=issue===3?3:5
    for(let j=0;j<count;j++){
      const left=.307+.636*j/count,right=left+.537/count
      for(const u of [left,right])t.box(alloy,[s*u,y,z-.004],[.015,.093,.043])
      r.strip([s*left,y,z],[s*right,y,z],fore,issue===2?.067:.044,issue===0&&!j?diode:signal)
    }
    const u=s*1.091
    t.box(frame,[u,sill-.241,1.714+shift],[.171,.363,1.336])
    t.box(line,[s*1.167,sill-.205,1.692+shift],[.064,.205,1.227])
    if(!r.near)continue
    t.box(alloy,[s*1.204,sill-.201,1.402+shift],[.049,.117,.338])
    t.box(boot,[s*1.228,sill-.212,1.404+shift],[.031,.055,.247])
    for(const j of [-1,0,1]){
      const q=1.308+shift+j*.174
      t.box(alloy,[s*.983,roof+.046,q],[.083,.043,.069])
    }
  }
}
