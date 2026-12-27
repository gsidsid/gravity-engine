// Split left/right foldback. The sloped baffles face local -Z towards the
// stage. The public side carries the patch bays and the hinged kick stands.
import { type V, type Axes } from '../../../vessel/geometry'
import { type Yard, pair, nose } from '../../mobility/coachwork.ts'
import { at, cast, charcoal, clock, dark, die, gun, nickel, rivet, screw, side, steel, top, type XY } from '../../mobility/machining.ts'
import { bleed, chip, fretting } from '../../mobility/yardwear.ts'
import { stamp } from '../../mobility/waybill.ts'
import { cover, journal, slideWear } from '../../workshop/tooling.ts'
import { cone, horn } from './drivers.ts'
import { basalt, belt, brassplate, cable, ivory, knob, led, oxide, shell, slate, socket, stage, tilt, timber, trim, wire } from './stock.ts'

const slope:Axes=[[0,.8,-.6],[-1,0,0],[0,.6,.8]]

function baffle(a:Yard,s:number,x:number) {
  const {g,ice,dust,fine}=a, v=(y:number,z:number):V=>[x,y,z]
  const section:XY[]=[[-.203,.113],[-.189,.067],[-.147,.042],[.155,.042],[.216,.083],
    [.216,.252],[.184,.296],[.132,.305],[.053,.305]]
  die(a,ice?shell(a):basalt,[x-.238,0,0],side(-1),section,.476,.019,fine?3:1)
  const panel=tilt(a,v(.209,-.075),slope)
  cover(panel,gun,[0,0,.009],nose,.465,.309,.015,.027)
  if(ice) {
    cone(panel,[0,0,.009],.134)
    for(const k of pair) {
      horn(panel,[k*.17,.035,.009],.059,.164)
      cover(panel,trim(a),[k*.204,0,.036],nose,.023,.289,.031,.008)
      if(fine){
        for(let i=0;i<5;i++)panel.g.box(i===3?led:dark,[k*.167,-.061-.012*i,.012],[.039,.006,.009])
      }
    }
  } else if(dust){
    for(const k of pair)cone(panel,[k*.108,.026,.009],.099,true,true)
    horn(panel,[0,-.102,.009],.281,.054)
    for(const k of pair)cover(panel,brassplate,[0,.012+.132*k,.024],nose,.394,.012,.019,.005)
  } else {
    cone(panel,[s*.064,0,.009],.133)
    horn(panel,[-s*.147,.052,.009],.122,.138)
    horn(panel,[-s*.147,-.079,.009],.116,.093)
  }
  if(!fine)return
  for(const i of pair)for(const j of pair) {
    screw(panel,[i*.211,j*.13,.009],nose,.014)
    chip(panel,[i*.192,j*.129,.009],nose,.021,.013,215+i+j+s)
  }
  // Raised corner gussets take knocks before the exposed surround.
  for(const d of pair){
    const m=ice?trim(a):dust?brassplate:steel
    const q:V=[x+d*.243,.126,.163]
    cover(a,m,q,side(d),.061,.116,.009,.013)
    for(const i of pair)rivet(a,at(q,side(d),0,i*.037),side(d),.006)
    g.box(m,[x+.211*d,.299,.143],[.042,.019,.094],.006)
  }
}

function patch(a:Yard,s:number,x:number){
  const {g,fine,dust,tube}=a
  const p:V=[x,.159,.226]
  cover(a,steel,p,nose,.369,.163,.026,.022)
  cover(a,gun,[x,.163,.232],nose,.348,.142,.014,.014)
  const b:V=[x-s*.113,.174,.232]
  socket(a,b,nose,.021,true)
  socket(a,[x-s*.048,.174,.232],nose,.021)
  knob(a,[x+s*.018,.174,.232],nose,.017,s*.712)
  const link:V=[s*.021,.078,.18]
  tube(wire(a),[at(b,nose,0,0,.036),[x-s*.113,.139,.298],[x-s*.189,.068,.275],
    [s*.063,.071,.234],link],.007,.028)
  if(!fine)return
  stamp(a,[x+s*.096,.173,.232],nose,s<0?'A1':'B2',.037,ivory)
  for(const d of pair){
    for(const k of pair) {
      const q:V=[x+.151*k,.163+.052*d,.232]
      rivet(a,q,nose,.006)
      if(d>0)bleed(a,q,nose,.031,.007,491+k+s)
    }
    g.box(d===1?led:oxide,[x+.02*d,.121,.233],[.021,.005,.005])
  }
  fretting(a,[x+s*.103,.112,.232],nose,.071,.007,6,137+s)
  const q:V=[x,.287,.189]
  g.beam(dust?belt:cast,[x-.139,.287,.189],[x+.139,.287,.189],.027,.069,.003)
  for(let i=0;i<9;i++){
    const k=x+(i-4)*.018
    g.box(i===2?brassplate:steel,[k,.291,.223],[.011,.021,.014],.001)
  }
  // A folded rubber lip over the rear cable bundle and two worn strain
  // guards mark the part of the wedge that is dragged into position.
  for(const d of pair){
    const c:V=[x+.211*d,.148,.224]
    cover(a,trim(a),c,nose,.031,.107,.013,.006)
    for(const t of pair)screw(a,at(c,nose,0,.033*t),nose,.011)
    fretting(a,at(c,nose,.011,0),clock(nose,Math.PI/2),.084,.004,7,452+s+d)
  }
  for(const d of pair){
    const u=at(q,top,.103*d,0,.0135)
    screw(a,u,top,.017)
  }
}

function timberBox(a:Yard,s:number,x:number) {
  const {g,fine,tube}=a
  const c:V=[x+s*.266,0,0],b=side(s)
  die(a,timber,c,b,[[-.25*s,.027],[-.197*s,.211],[.117*s,.316],[.204*s,.233],[.174*s,.034]],.035,.028,fine?3:1)
  const p=at(c,b,0,.16,.006)
  cover(a,gun,p,b,.254,.082,.014,.021)
  tube(cast,[at(p,b,-.082,0,-.009),at(p,b,-.082,0,.029),at(p,b,.082,0,.029),at(p,b,.082,0,-.009)],.011,.016)
  if(!fine)return
  for(const k of pair) {
    screw(a,at(p,b,.108*k,.017),b,.016)
    slideWear(a,at(c,b,.094*k,.087),b,.089,.062,k+s+238)
  }
  g.pipe(steel,[x-.182,.058,-.125],[x+.183,.058,-.125],.014,14)
  fretting(a,at(c,b,0,.055),b,.253,.023,12,s+58)
}

function heater(a:Yard,s:number,x:number) {
  const {g,fine,tube}=a
  const out=side(s), c:V=[x+s*.282,.172,-.013]
  die(a,trim(a),c,out,[[-.251*s,-.139],[-.203*s,.138],[-.087*s,.171],
    [.191*s,.121],[.257*s,-.074],[.183*s,-.139]],.064,.032,fine?4:1)
  cover(a,slate,at(c,out,0,0,.005),out,.253,.17,.012,.017)
  for(let j=0;j<(fine?6:3);j++) {
    const y=fine?-.06+.024*j:-.046+.041*j
    g.box(j===3?brassplate:cast,at(c,out,0,y,.004),[.019,.201,.014],.002,out)
  }
  tube(steel,[[x+.194*s,.268,.113],[x+.18*s,.338,.109],[x-.174*s,.338,.109],[x-.201*s,.266,.101]],.014,.042)
  if(!fine)return
  for(const k of pair){
    const q=at(c,out,.1*k,.106)
    screw(a,q,out,.017)
    bleed(a,q,out,.047,.013,k+s+159)
  }
  const roof:V=[x,.31,.093]
  g.box(shell(a),roof,[.406,.024,.102],.007)
  for(let i=0;i<10;i++)g.box(i===7?brassplate:gun,[x-.162+.036*i,.323,.092],[.018,.006,.064],.002)
}

function cage(a:Yard,s:number,x:number) {
  const {g,tube,fine}=a
  // The guard sits outboard of the drivers. Two indexed tilt pins go
  // through the rails into the wedge, inside the sprung bumper.
  const sideX=x+s*.267
  tube(brassplate,[[sideX,.04,-.237],[sideX,.178,-.224],[sideX,.345,.075],[sideX,.343,.197],[sideX,.044,.237]],.019,.052)
  g.pipe(cast,[sideX,.051,-.232],[sideX,.056,.234],.019,fine?12:7)
  g.beam(steel,[sideX,.068,-.181],[sideX,.259,.079],.032,.027,.004)
  const q:V=[sideX,.172,-.042]
  g.pipe(nickel,[x+s*.214,.172,-.042],q,.021,fine?14:7)
  journal(a,q,side(s),.052)
  if(!fine)return
  const u=clock(side(s),s*.603)
  const c=at(q,u,.093,0,.013)
  g.beam(cast,at(q,u,.018,0,.011),c,.021,.014,.002)
  g.pipe(oxide,c,at(c,u,0,0,.028),.012,10)
  for(const k of pair)g.band(charcoal,[sideX,.062,.22*k],-.021,.024,.029,.011,.002,14,top)
}

export const monitor=stage(a=>{
  const {g,ice,dust,fine}=a
  // A blind floor gland kept inside the footline feeds both cabinets.
  g.band(charcoal,[0,0,-.161],0,.058,.046,0,.003,fine?16:8,top)
  cover(a,gun,[0,.073,.004],top,.101,.385,.051,.023)
  cover(a,cast,[0,.112,.134],top,.111,.13,.067,.012)
  for(const s of pair) {
    const x=.302*s
    if(ice) {
      cover(a,dark,[x+.025*s,.054,.021],top,.534,.514,.054,.043)
      heater(a,s,x)
    } else if(dust) {
      for(const k of pair)cover(a,gun,[x+.025*s,.054,k*.181],top,.534,.159,.054,.022)
      cage(a,s,x)
    } else {
      for(const k of pair)cover(a,gun,[x+.025*s,.054,k*.103],top,.534,.109,.054,.018)
      timberBox(a,s,x)
    }
    baffle(a,s,x)
    patch(a,s,x)
  }
  if(fine) {
    socket(a,[0,.112,.134],top,.026)
    g.box(cable,[0,.074,-.053],[.018,.013,.143],.004)
    for(const s of pair)screw(a,[s*.036,.112,.179],top,.014)
  }
})
