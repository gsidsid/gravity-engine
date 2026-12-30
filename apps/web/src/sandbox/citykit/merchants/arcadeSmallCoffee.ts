import type { Coating } from '../../vessel/geometry'
import { formedTube, metal } from '../../port/metalwork'
import { type Stall, cabinet, register, pair, up, forward, cream, porcelain, lead,
  char, gold, nickel, walnut, tin, reed, brick, green, tan } from './arcadeKit'

const bronze=metal.satin(0xa7653a),grounds=metal.grit(0x462c21)
const crema=metal.grit(0x9e602d),smoke=metal.glass(0x46382f)

function cup(b:Stall,x:number,y:number,z:number,c:Coating,r:number,h:number,hot=false){
  const {t,at}=b
  t.turn(c,at(x,y,z),[[-.003,0],[-.003,r*.62],[.012,r*.68],[h-.023,r],
    [h,r],[h,r-.006],[h-.026,r-.007],[.012,r*.5],[.012,0]],13,up)
  formedTube(t,c,[at(x+r*.87,y+h*.8,z),at(x+r+.032,y+h*.8,z),
    at(x+r+.03,y+h*.357,z),at(x+r*.68,y+h*.244,z)],.006,.012,6)
  if(hot)t.band(crema,at(x,y,z),h-.019,h-.012,r-.003,0,0,15,up)
}

function grinder(b:Stall){
  const {at,box,rod,detail,field,t}=b
  const x=-1.693
  if(!detail){
    box(char,x,.923,-.049,.402,.087,.544)
    box(field,x,1.112,-.161,.241,.331,.252)
    rod(lead,[x,1.192,-.082],[x,1.322,-.082],.133,18)
    t.turn(smoke,at(x,1.314,-.082),[[0,0],[0,.073],[.113,.159],[.278,.15],[.278,0]],11,up)
    return
  }
  const origin=at(x,1.307,-.082)
  t.band(nickel,origin,-.068,-.04,.14,.121,0,16,up)
  t.band(lead,origin,.269,.287,.157,.134,.003,17,up)
  rod(walnut,[x,1.572,-.082],[x,1.603,-.082],.14,16,.124)
  rod(gold,[x,1.599,-.082],[x,1.636,-.082],.03,10)
  rod(tin,[x,1.243,-.012],[x,1.243,.089],.063,11,.044)
  rod(char,[x,1.254,.055],[x,1.142,.108],.036,10,.031)
  t.turn(tin,at(x,.963,.111),[[0,0],[0,.063],[.143,.074],[.143,.069],
    [.026,.058],[.026,0]],12,up)
  rod(grounds,[x,1.085,.111],[x,1.096,.111],.071,12)
  for(const k of pair)box(nickel,x+.068*k,.977,.105,.047,.032,.211)
  box(brick,x+.118,1.098,-.106,.019,.049,.086)
}

function machine(b:Stall){
  const {t,box,plate,at,rod,detail,field,ice,dry}=b
  const x=-.656
  const enamel=ice?green:dry?bronze:field
  if(!detail){
    box(lead,x,1.019,-.022,.952,.111,.751)
    box(enamel,x,1.254,-.198,.893,.412,.365)
    box(enamel,x,1.467,-.05,.964,.222,.637)
    for(const j of pair){
      box(tin,x+j*.46,1.306,-.116,.046,.542,.56)
      const h=x+j*.178
      rod(nickel,[h,1.302,.181],[h,1.394,.181],.074,16)
      rod(bronze,[h,1.529,.138],[h,1.727,.138],.066,14,.056)
      const tip=1.913+j*.041
      rod(tin,[h,1.681,.138],[h+.167,tip,.207],.014,10)
      rod(walnut,[h+.132,tip-.055,.192],[h+.213,tip+.07,.226],.022,12,.032)
    }
    return
  }
  // Enamel bridge, dial recessed into a beaded bezel, valve and
  // insulated steam wand. Keep a real gap below the filter baskets.
  plate(lead,x,1.462,.271,.872,.143,.039,.027)
  box(cream,x,1.348,.077,.755,.024,.046)
  b.g.lamp(at(x,1.316,.081),cream[0],.454,-1)
  t.band(bronze,at(x,1.472,.268),.013,.052,.068,.049,.004,15,forward)
  rod(porcelain,[x,1.472,.287],[x,1.472,.311],.052,14)
  b.beam(char,[x+.008,1.462,.311],[x-.025,1.502,.312],.005,.006)
  box(char,x,1.072,.211,.788,.026,.274)
  for(let j=0;j<11;j++)box(tin,x-.341+.068*j,1.084,.206,.039,.009,.223)
  for(const j of pair){
    const h=x+j*.178
    box(gold,h,1.463,.291,.166,.037,.011)
    box(cream,h-.034,1.465,.298,.041,.013,.008)
    t.band(lead,at(h,1.33,.182),-.019,-.003,.083,.061,0,13,up)
    rod(tin,[h,1.278,.182],[h,1.317,.182],.044,12,.073)
    rod(gold,[h,1.247,.182],[h,1.294,.182],.011,8)
    rod(nickel,[h,1.309,.232],[h+j*.048,1.3,.356],.012,8)
    rod(walnut,[h+j*.038,1.302,.33],[h+j*.094,1.282,.472],.023,9,.03)
    rod(char,[h-.072,1.689,.141],[h+.072,1.689,.141],.018,9)
    rod(lead,[x+j*.362,1.463,.272],[x+j*.362,1.463,.352],.037,12)
    rod(nickel,[x+j*.362,1.463,.344],[x+j*.362,1.463,.359],.023,10)
    // Retaining rail for preheated cups above the boiler.
    for(const d of [-.29,-.045])rod(tin,[x+j*.403,1.559,d],[x+j*.403,1.642,d],.01,7)
  }
  for(const d of [-.29,-.045])rod(nickel,[x-.412,1.636,d],[x+.412,1.636,d],.009,8)
  formedTube(t,gold,[at(x+.396,1.388,.113),at(x+.396,1.264,.154),
    at(x+.508,1.222,.193),at(x+.508,1.115,.193)],.012,.025,8)
  rod(char,[x+.394,1.342,.128],[x+.396,1.279,.151],.02,10)
  cup(b,x-.178,1.089,.181,porcelain,.046,.078,true)
  cup(b,x+.096,1.578,-.154,porcelain,.044,.078)
  cup(b,x-.176,1.577,-.172,b.wall,.051,.093)
}

function pickup(b:Stall){
  const {box,t,at,rod,detail,ice}=b
  const u=.129
  if(!detail){
    box(walnut,u,.996,.118,.379,.073,.768)
    box(lead,.989,1.059,-.347,.579,.213,.336)
    rod(porcelain,[.826,1.102,-.365],[.826,1.388,-.365],.059,13,.085)
    return
  }
  // A copper pour-over collar on the stand above the server
  // cradles a ribbed cone above the open carafe.
  rod(bronze,[u,1.022,-.167],[u,1.421,-.167],.017,10)
  rod(bronze,[u,1.37,-.18],[u,1.37,-.013],.019,9)
  t.band(gold,at(u,1.366,.086),-.014,.017,.114,.07,0,17,up)
  t.turn(ice?porcelain:green,at(u,1.29,.086),[[0,.02],[.034,.042],[.14,.112],
    [.15,.112],[.15,.106],[.04,.036],[0,.014],[0,.02]],16,up)
  t.turn(smoke,at(u,1.031,.086),[[0,0],[0,.083],[.04,.097],[.144,.063],
    [.181,.057],[.202,.069],[.202,.059],[.174,.049],[.071,.074],[.071,0]],15,up)
  formedTube(t,char,[at(u+.049,1.214,.086),at(u+.14,1.194,.086),at(u+.135,1.109,.086),
    at(u+.082,1.094,.086)],.009,.02,7)
  // The return keeps cups and a waxed takeaway packet clear of the
  // entire forward handing surface on this side of the counter.
  for(let i=0;i<5;i++){
    const y=1.221+.038*i
    t.band(reed,at(.826,y,-.365),-.005,.007,.077+i*.003,.06,0,12,up)
  }
  b.plate(walnut,.992,1.069,-.179,.53,.164,.034,.014)
  box(tin,1.13,1.077,-.158,.175,.023,.024)
  box(tan,1.111,1.253,-.375,.166,.191,.137,.013)
  box(brick,1.113,1.34,-.352,.176,.034,.087)
}

export function coffee(b:Stall){
  cabinet(b,-1.689,.011,.697,.891,1.175,walnut,tin)
  cabinet(b,.386,-.016,3.279,.969,1.23,b.field,porcelain)
  register(b,1.691,.968,.19)
  grinder(b)
  machine(b)
  pickup(b)
}
