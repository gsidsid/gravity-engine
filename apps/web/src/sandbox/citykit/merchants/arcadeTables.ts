import type { Block } from '../../urban/bazaars/section'
import { formedTube, metal } from '../../port/metalwork'
import { type Stall, stall, cabinet, register, pair, up, forward, gold, lead, char, walnut,
  linen, tan, reed, ash, nickel, tin, brick, porcelain, cream, skin, navy } from './arcadeKit'

const crust=metal.grit(0xaf682b),oat=metal.grit(0xd4974a),flour=metal.grit(0xe5c185)
const malt=metal.grit(0x583224),cerulean=metal.glass(0x42737d),plum=metal.cord(0x6b3743)

// Four different tenancies face out onto the same covered market walk.
// The quick pass includes the main working silhouette of every stall.
export function arcadeTables(b:Block,s:number){
  if(s<0){
    bakery(stall(b,-14.449,27.876,'DAY BREAD'))
    optics(stall(b,-31.117,27.876,'OPTICS'))
  }else{
    coffee(stall(b,14.449,27.876,'COFFEE'))
    cloth(stall(b,31.117,27.876,'WEAVE'))
  }
}

// A removable sign fits inside the counter rail. The street is on +Z.
function plaque(b:Stall,x:number,w:number,h:number,y:number,k:number){
  const {box,plate,stamp,field,bead,detail}=b
  if(!detail){
    plate(bead,x,y,.574,w+.068,h+.056,.165,k)
    plate(field,x,y,.635,w,h,.081,k*.8)
    return
  }
  stamp(x,y+.007,.704,w-.182,h-.113,w<1.9?'name':'signature')
  for(const j of pair)box(gold,x+j*(w*.5-.044),y,.679,.025,h*.417,.023)
}

// Proofing rack with a board for cutting, two sizes of boule and long
// loaves cooling on a detachable upper tray below the heat lamp.
function bakery(b:Stall){
  const {t,box,at,rod,detail,field}=b
  cabinet(b,.008,-.024,4.08,.821,1.273,walnut,ash)
  register(b,1.628,.819,.269)
  plaque(b,-.431,2.53,.446,.47,.034)
  const x=-.66
  if(!detail){
    for(const j of pair){
      box(walnut,x+j*1.199,1.491,-.361,.089,1.394,.126)
      box(ash,x+j*1.201,2.157,-.127,.104,.081,.752)
    }
    box(field,x,2.181,.069,2.595,.135,.395)
    box(ash,x,1.463,-.149,2.562,.091,.874)
    box(malt,x,.849,.153,2.499,.086,.759)
    box(ash,.942,.856,.064,.64,.113,.753)
    for(const j of pair)rod(crust,[x-1.036,1.597,-.149+j*.168],[x+1.024,1.597,-.149+j*.168],.125,11)
    for(let j=0;j<5;j++){
      const a=x-.899+j*.453
      t.turn(j%2?oat:crust,at(a,.883,.181),[[0,0],[0,.153],[.093,.206],[.165,.178],
        [.223,.111],[.24,0]],8,up)
    }
    return
  }
  box(cream,x,2.11,.166,2.348,.034,.107)
  box(malt,x,1.512,.264,2.534,.089,.077)
  box(ash,x,.909,.488,2.462,.095,.073)
  for(const j of pair){
    for(let i=0;i<7;i++){
      const u=x-.837+i*.277,v=-.149+j*.168
      b.beam(flour,[u-.061,1.718,v-.037],[u+.046,1.682,v+.089],.027,.031)
    }
    rod(gold,[x+1.195*j,1.311,-.374],[x+1.197*j,1.463,.19],.024,7)
  }
  for(let j=0;j<5;j++){
    const u=x-.899+j*.453
    for(const k of pair)b.beam(flour,[u-.087,1.089,.185+k*.063],[u+.087,1.102,.202+k*.063],.019,.026)
  }
  for(let j=0;j<6;j++){
    const a=.764+.065*j
    t.loft(j===0?crust:flour,[[-.028,.077,.161,.043],[.029,.077,.161,.043]],at(a,.98,.036))
  }
  box(nickel,.856,.915,.313,.287,.017,.051)
  box(char,1.093,.92,.315,.203,.037,.073)
}

// Copper urn with a draw-off tap. A hand grinder seats its hopper over
// the dosing drawer. The trough under the tap returns to the service side.
function coffee(b:Stall){
  const {t,at,box,rod,detail,field}=b
  cabinet(b,-.446,-.026,3.177,.964,1.236,field,porcelain)
  cabinet(b,1.619,.006,.878,.853,1.167,walnut,tin)
  register(b,1.634,.851,.281)
  plaque(b,-.553,2.253,.569,.526,.129)
  const x=-1.123
  if(!detail){
    box(lead,x,1.029,-.008,1.231,.153,1.081)
    t.turn(gold,at(x,1.093,-.173),[[0,0],[0,.344],[.148,.309],[.221,.364],
      [.793,.362],[.882,.221],[.926,0]],12,up)
    box(field,.533,1.135,-.004,.649,.382,.708)
    rod(char,[.535,1.299,-.061],[.535,1.637,-.061],.153,11)
    rod(malt,[.535,1.59,-.061],[.535,1.933,-.061],.103,13,.234)
    return
  }
  const c=at(x,1.093,-.173)
  t.band(tin,c,.229,.26,.377,.314,0,19,up)
  t.band(tin,c,.716,.757,.375,.318,0,19,up)
  rod(nickel,[x,1.986,-.173],[x,2.045,-.173],.223,12,.102)
  rod(char,[x,2.014,-.173],[x,2.125,-.173],.062,10)
  rod(lead,[x,1.742,.137],[x,1.742,.243],.102,13)
  rod(porcelain,[x,1.742,.218],[x,1.742,.255],.087,11)
  b.beam(brick,[x+.009,1.73,.254],[x-.045,1.787,.253],.011,.015)
  formedTube(t,gold,[at(x,1.517,.157),at(x,1.517,.382),at(x,1.405,.382)],.038,.068,8)
  rod(char,[x,1.509,.288],[x+.076,1.608,.288],.029,7,.047)
  box(char,x,1.103,.351,.594,.034,.269)
  for(let j=0;j<6;j++)box(nickel,x+.089*(j-2.5),1.12,.363,.039,.015,.217)
  rod(porcelain,[x,1.118,.376],[x,1.308,.376],.064,11,.097)
  rod(malt,[x,1.298,.376],[x,1.313,.376],.079,11)
  box(walnut,.517,1.149,.337,.469,.237,.081,.018)
  rod(gold,[.516,1.137,.36],[.516,1.137,.434],.046,8)
  rod(tin,[.535,1.906,-.061],[.535,1.961,-.061],.239,16)
  rod(gold,[.455,1.954,-.058],[.922,2.018,-.057],.026,9)
  rod(walnut,[.914,1.991,-.057],[.914,2.161,-.057],.04,8,.053)
}

// A field scope on a short equatorial table tripod, the lens hood
// toward the corner. The two smaller assemblies are binoculars on pads.
function optics(b:Stall){
  const {t,box,at,rod,detail,field}=b
  cabinet(b,.005,-.009,4.07,.887,1.231,lead,walnut)
  plaque(b,.848,1.762,.447,.511,.026)
  register(b,-1.73,.886,.202)
  const x=.804
  if(!detail){
    for(const [u,v] of [[-.612,.412],[.552,.384],[.133,-.506]]){
      box(char,x+u,.901,v,.153,.043,.174)
      rod(tin,[x+u,.912,v],[x,1.782,.021],.047,9,.065)
    }
    rod(lead,[x,1.63,.024],[x,1.973,.024],.154,12,.111)
    rod(field,[x-.749,1.774,-.197],[x+.713,2.022,.225],.114,16,.182)
    rod(char,[x+.479,1.982,.157],[x+.892,2.053,.276],.194,16,.211)
    box(navy,-.832,.942,.051,1.194,.129,.99)
    return
  }
  rod(cerulean,[x+.863,2.048,.268],[x+.899,2.054,.278],.165,17)
  rod(gold,[x-.296,1.852,-.066],[x-.215,1.866,-.042],.159,15)
  rod(char,[x-.997,1.732,-.269],[x-.724,1.778,-.19],.068,13,.077)
  rod(gold,[x,1.739,.091],[x,1.739,.252],.043,10)
  rod(char,[x,1.739,.229],[x,1.739,.312],.076,13)
  for(const j of pair){
    const u=-.849+j*.284
    box(lead,u,1.049,.065,.463,.119,.292,.014)
    for(const s of pair){
      const c=at(u+s*.104,1.148,.016)
      t.turn(field,c,[[-.264,0],[-.264,.05],[-.178,.062],[-.151,.091],
        [.162,.088],[.288,.099],[.288,0]],9,forward)
      t.band(cerulean,c,.281,.297,.079,0,0,11,forward)
    }
    rod(tin,[u-.112,1.155,.129],[u+.114,1.155,.129],.031,8)
  }
}

// Rolled cloth feeds the cutting board from above. Each hanging length
// has its own ballast hem, selvedge and loose bend over the rail.
function cloth(b:Stall){
  const {box,rod,at,t,detail,field}=b
  cabinet(b,-.729,-.018,2.667,.812,1.263,field,ash)
  cabinet(b,1.352,.006,1.358,.939,1.195,walnut,ash)
  register(b,1.668,.934,.291)
  plaque(b,-.693,2.319,.415,.473,.007)
  if(!detail){
    for(const j of pair)box(walnut,-.727+j*1.194,1.503,-.307,.081,1.465,.114)
    rod(gold,[-2.02,2.128,-.299],[.567,2.128,-.299],.045,9)
    box(skin,-.698,.826,.272,2.037,.048,.581)
  }
  for(let j=0;j<4;j++){
    const x=-1.576+.565*j,y=1.036+[.091,.234,0,.341][j]
    const c=[plum,reed,b.ice?navy:tan,linen][j]
    if(!detail){
      rod(c,[x-.239,2.128,-.299],[x+.243,2.128,-.299],.129,12)
      t.loft(c,[[0,.024,.23,0,.091],[.147,.016,.23,0,.035],
        [2.091-y,.021,.231,0,-.207]],at(x,y,0),up)
      continue
    }
    box(c,x,y+.016,.091,.469,.068,.079,.014)
    for(const s of pair)b.beam(j%2?plum:skin,[x+s*.187,y+.147,.047],
      [x+s*.187,2.082,-.185],.024,.019)
    box(j%2?tan:plum,x,.867,.277,.416,.059,.483,.012)
  }
  if(detail){
    for(let j=0;j<3;j++){
      const x=.867+j*.194
      rod(ash,[x,.925,-.173],[x,1.236,-.173],.044,9)
      rod([reed,plum,linen][j],[x,.948,-.173],[x,1.189,-.173],.083,10)
    }
    box(gold,-.697,.835,.526,2.134,.038,.065)
    for(let j=0;j<17;j++)box(char,-1.676+j*.122,.854,.536,.011,.01,j%4?.021:.043)
  }
}
