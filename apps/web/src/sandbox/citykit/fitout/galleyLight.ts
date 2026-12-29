import { metal } from '../../port/metalwork'
import { Z, type Coating } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { brass, coal, nickel, steel, vertical } from '../merchants/diningRoom'
import { type Room, gun, opal } from './refectoryKit'

const iron=metal.enamel(0x313b39), auburn=metal.turned(0x845336)
const russet=metal.ceramic(0x76392b), ivory=metal.optic(0xf6d8af)
const pewter=metal.satin(0x8c8980), bakelite=metal.carbon(0x302822)

// A pressed edge touching the parent face along its lower return. Thin
// plates and stampings do not need a second shell buried in the cabinet.
export function fold(r:Room,m:Coating,x:number,y:number,z:number,w:number,h:number,d=.003){
  const {t,at}=r
  const low=y-h*.5, high=y+h*.5
  t.face([at(x-w*.5,low,z-.0004),at(x+w*.5,low,z-.0004),
    at(x+w*.5,high,z+d),at(x-w*.5,high,z+d)],m,Z)
}

// Enamel over the end booth, spun brass and porcelain over the table
// service. Only the bottom of the bowl is optical. The cable, neck and
// ceiling rose seat in each other and share the electrical centreline.
export function dinerLamp(r:Room,x:number,z:number,house:boolean,short:boolean){
  const {box,t,at}=r
  const y=house?2.088:short?2.221:2.102
  const radius=house?.231:short?.146:.188
  const steelwork=house?iron:r.dry?auburn:brass
  box(coal,x,3.262,z,.154,.083,.152)
  box(house?gun:brass,x,(3.252+y+.191)*.5,z,.018,3.252-y-.191,.018)
  t.turn(steelwork,at(x,y,z),house?
    [[.009,radius-.059],[.007,radius-.021],[.018,radius],[.059,radius-.006],
      [.112,.078],[.189,.068],[.224,.024],[.224,0]]:
    [[.004,radius-.059],[.002,radius-.013],[.017,radius],[.174,.054],[.211,.051],[.217,0]],10,vertical)
  t.turn(house?ivory:opal,at(x,y,z),[[-.047,0],[-.009,radius-.039],[.035,radius-.015]],10,vertical)
  r.light(x,y-.05,z,house?1.025:.943,house?1.169:short?.898:1.074)
}

// A long open folded reflector over the cook's pass. The two drop rods
// seat on an actual feeder channel and feed the darker turned end caps.
export function passLight(r:Room,x:number,z:number){
  const {t,box,at}=r
  box(iron,x,3.265,z,1.862,.089,.118)
  for(const s of pair){
    const a=x+s*.798
    box(steel,a,2.908,z,.022,.681,.024)
    box(iron,a,2.596,z,.089,.107,.112)
  }
  t.loft(pewter,[[2.394,1.129,.163,.034],[2.456,1.128,.168,.043],
    [2.559,1.044,.081,.026]],at(x,0,z),vertical)
  box(iron,x,2.394,z,2.189,.053,.291)
  box(opal,x,2.367,z+.03,2.099,.035,.16)
  box(nickel,x,2.42,z+.167,2.094,.023,.017)
  for(const s of pair)box(bakelite,x+s*1.093,2.432,z+.003,.057,.101,.332)
  r.light(x,2.348,z+.044,1.239,1.229,false,.78)
}

// A low brass reading light avoids the mural and high windows. The
// outward rail intercepts the view into the rear of the glass diffuser.
export function diningRail(r:Room,x:number,z:number){
  const {box,t,at}=r
  for(const s of pair){
    const a=x+s*.566
    box(auburn,a,3.259,z,.141,.075,.101)
    box(brass,a,2.915,z,.017,.706,.018)
    t.beam(brass,at(a,2.59,z),at(a+s*.204,2.431,z),.019,.025)
    box(auburn,a,2.51,z,.067,.148,.051)
  }
  box(iron,x,2.452,z,1.678,.092,.121)
  box(ivory,x,2.392,z+.006,1.564,.046,.101)
  box(brass,x,2.433,z+.069,1.691,.044,.031)
  for(const s of pair) box(auburn,x+s*.813,2.421,z,.074,.133,.143)
  r.light(x,2.365,z+.024,1.169,.968,false,.506)
}

// A cantilevered ceramic warming dome. Its glow exits under the
// rolled hem. The feed stays clear of the plate handoff to the right.
export function warmer(r:Room,x:number,z:number){
  const {t,at,box}=r
  const u=x-.741
  box(iron,u,1.032,z-.197,.193,.061,.181)
  box(brass,u,1.438,z-.197,.046,.868,.049)
  box(brass,u+.296,1.851,z-.194,.628,.045,.056)
  t.beam(auburn,at(u,1.578,z-.197),at(u+.311,1.852,z-.197),.035,.031)
  const v=u+.526
  box(bakelite,v,1.77,z-.197,.069,.185,.079)
  t.turn(russet,at(v,1.519,z-.197),[[.002,.11],[0,.196],[.013,.228],[.06,.223],
    [.159,.109],[.186,.071],[.186,0]],11,vertical)
  t.turn(opal,at(v,1.519,z-.197),[[-.026,0],[-.005,.131],[.033,.213]],10,vertical)
  r.light(v,1.482,z-.143,.572,1.331)
  // Ticket rail along the safe edge of the counter. Its docket is
  // trapped under a sprung clip; nothing hangs in front of the food.
  box(seal,u+.041,.937,z+.39,.399,.042,.039)
  box(pewter,u+.064,.943,z+.411,.184,.038,.022)
  box(r.wall,u+.059,.875,z+.412,.126,.137,.012)
  fold(r,bakelite,u+.055,.883,z+.418,.082,.012)
  fold(r,auburn,u+.046,.856,z+.418,.059,.011)
}

// Low angled bezel against the rail, glass inset with two contact zones.
export function reader(r:Room,x:number,z:number){
  const {box,t,at}=r
  box(iron,x,1.063,z,.288,.132,.221)
  box(steel,x,1.147,z-.063,.096,.12,.078)
  box(bakelite,x,1.253,z-.051,.368,.221,.093)
  box(soot,x,1.257,z-.004,.34,.197,.013)
  fold(r,r.field,x,1.261,z+.0025,.303,.159,.004)
  fold(r,r.bead,x-.076,1.296,z+.005,.119,.031)
  fold(r,pewter,x+.073,1.225,z+.0034,.106,.014)
  t.beam(nickel,at(x-.151,1.169,z+.009),at(x+.149,1.169,z+.009),.014,.025)
}

// Front service unit on this dining room's griddle. The washable
// baffles hinge down in two long banks. A switch and isolation loop at
// the right end leave the release tongues clear in the middle.
export function filterBox(r:Room,x:number){
  const {box,at,t}=r
  const chimney=x-.512*1.253
  box(iron,chimney,2.68,.543,.679,.51,.092)
  box(pewter,chimney,2.94,.344,.804,.059,.47)
  box(bakelite,chimney,2.741,.586,.471,.242,.043)
  fold(r,pewter,chimney,2.744,.6075,.404,.191,.019)
  box(steel,chimney,2.556,.589,.576,.047,.041)
  box(pewter,x+.008,2.335,.741,2.497,.051,.048)
  box(iron,x,2.221,.761,2.396,.181,.073)
  for (const s of pair){
    const u=x-.18+s*.468
    box(soot,u,2.225,.792,.911,.139,.043)
    for(let j=0;j<3;j++)
      fold(r,s<0?pewter:steel,u,2.182+j*.042,.8135,.856,.033,.021)
    box(nickel,u+.371*s,2.16,.817,.102,.044,.027)
    box(brass,x+s*1.164,2.222,.799,.037,.176,.041)
  }
  const u=x+.954
  box(bakelite,u,2.209,.798,.251,.129,.034)
  fold(r,rustSwitch,u+.049,2.209,.815,.06,.095,.029)
  fold(r,nickel,u-.054,2.219,.815,.064,.04,.011)
  box(steel,x-.012,2.018,.74,2.427,.029,.054)
  for(const s of pair) {
    const a=x+s*1.139
    box(brass,a,1.985,.646,.06,.119,.173)
    t.beam(steel,at(a,1.992,.685),at(a,2.083,.769),.022,.037)
  }
  // The fixture itself belongs to the griddle. Bias its existing warm
  // wash along the grease trough at the front, away from the old wall.
  r.light(x,1.931,.644,1.121,1.246,false,.827)
}
const rustSwitch=metal.enamel(0x954628)
