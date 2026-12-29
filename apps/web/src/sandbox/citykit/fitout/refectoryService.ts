import { metal } from '../../port/metalwork'
import { pair, seal, soot } from '../tenants/workbench'
import { ash, brass, chalk, coal, elm, flax, jade, nickel, paper, rust,
  steel, tea, vertical, wine } from '../merchants/diningRoom'
import { atRail } from '../merchants/diningServiceware'
import { chair } from '../merchants/diningSeams'
import { type Room, gun, opal, pearl, slate, soffit, stool, taskbar, trestle } from './refectoryKit'

const silver=metal.turned(0xbfc6c0),berry=metal.ceramic(0x8e3b30)
const crumb=metal.grit(0xd5a060),sugar=metal.ceramic(0xebe0c8),sponge=metal.grit(0xbe8546)
const sage=metal.cord(0x69734a),pecan=metal.grit(0x62422c)

// A return to the back kitchen, with a sprung push door. Keep the
// diagonal path between the street tables and this threshold clear.
function serviceDoor(r:Room){
  const {box,t,at}=r,x=-r.w*.5+.861
  const fire=metal.grit(r.dry?0x63443d:r.ice?0x3a4b4b:0x444730)
  box(soot,x,1.163,.149,1.168,2.297,.136)
  box(fire,x,1.14,.204,1.023,2.188,.071)
  box(steel,x,.293,.242,1.011,.459,.018)
  const wipe=metal.grit(0x656561)
  for(let i=0;i<17;i++){
    const u=x-.267+.218*Math.cos(i*7.103),v=.114+.191*(.5+.5*Math.sin(2.68*i))
    t.face([at(u,v,.2508),at(u+.177+.067*Math.sin(2.29*i),v+.008,.2522),
      at(u+.039,v+.006,.2524)],i%4?wipe:silver,[0,0,1])
  }
  box(nickel,x+.373,1.12,.24,.122,.464,.047)
  box(steel,x-.047,1.61,.237,.434,.486,.054)
  box(seal,x-.047,1.61,.266,.391,.439,.027)
  box(tea,x-.047,1.61,.282,.355,.401,.011)
  for(const s of pair){
    box(silver,x-.038+s*.077,1.614,.288,.01,.381,.008)
    box(gun,x+.497,1.153+s*.819,.247,.047,.164,.074)
  }
  box(nickel,x-.269,2.129,.258,.336,.092,.091)
  t.beam(gun,at(x-.376,2.166,.293),at(x-.045,2.188,.416),.036,.031)
  t.beam(steel,at(x-.064,2.2,.415),at(x+.135,2.269,.209),.033,.032)
  // Hard-worn landing for the returns, with two slide-in bus tubs,
  // a loose tea towel and an open runner below the steel drainboard.
  const a=-1.799
  box(slate,a,.451,.138,1.479,.861,.089)
  for(const s of pair)box(steel,a+s*.718,.451,.602,.044,.872,.062)
  box(gun,a,.233,.385,1.504,.051,.529)
  box(steel,a,.789,.396,1.517,.048,.528)
  for(const s of pair){
    const q=a+s*.334
    box(s<0?sage:gun,q,.375,.412,.608,.261,.427)
    box(steel,q,.504,.418,.641,.039,.455)
  }
  box(silver,a,.866,.395,1.543,.121,.598)
  box(pecan,a-.22,.938,.491,.62,.048,.327)
  box(sage,a+.159,.945,.552,.261,.043,.355)
  box(sage,a+.162,.792,.709,.256,.319,.034)
  box(ash,a+.158,.678,.724,.258,.022,.018)
}

// Planetary mixer on a steel table. A spun bowl is cradled in a stirrup
// with its own trunnions. The gearbox overhangs a liftable hook.
function mixer(r:Room,x:number,z:number){
  const {t,box,at}=r
  trestle(r,x,z,2.282,.832,elm,.86,true)
  const u=x+.297
  box(slate,u,.874,z,1.061,.099,.659)
  r.pan(chalk,u+.321,1.198,z,.232,.603,.453,.061)
  r.pan(r.dry?tea:rust,u,1.526,z,.971,.249,.432,.081)
  box(coal,u-.162,1.429,z,.392,.104,.351)
  t.pipe(steel,at(u-.161,1.25,z),at(u-.161,1.411,z),.081,10)
  t.turn(silver,at(u-.173,.913,z),[[0,0],[0,.131],[.077,.198],[.227,.244],
    [.29,.244],[.293,.218],[.231,.214],[.066,.131],[.048,0]],14,vertical)
  t.pipe(steel,at(u-.161,1.102,z),at(u-.162,1.337,z),.026,7)
  t.pipe(chalk,at(u-.173,.972,z),at(u-.173,1.079,z),.195,11)
  for(const s of pair){
    box(gun,u+.077,1.074,z+.171*s,.505,.054,.046)
    t.pipe(brass,at(u-.155,1.078,z+.17*s),at(u-.155,1.078,z+.269*s),.049,8)
  }
  box(coal,u+.309,1.334,z+.221,.172,.112,.051)
  t.pipe(rust,at(u+.309,1.336,z+.236),at(u+.309,1.336,z+.283),.038,8)
  const a=x-.597
  t.loft(flax,[[.829,.132,.137,.037],[.932,.171,.165,.045],[1.144,.179,.123,.049],
    [1.245,.134,.026,.016]],at(a,0,z),vertical)
  box(ash,a,1.231,z+.005,.317,.061,.081)
  box(paper,a,1.054,z+.138,.21,.103,.042)
  taskbar(r,x-.03,z+.113,1.71,2.258,false)
}

function patisserie(r:Room,x:number,z:number){
  const {box,t,at}=r
  box(ash,x,.109,z,2.175,.191,.734)
  box(tea,x,.435,z,2.35,.666,.829)
  box(r.leaf,x,.463,z+.409,2.184,.476,.043)
  box(pecan,x,.777,z,2.483,.159,.947)
  box(nickel,x,.867,z,2.406,.057,.872)
  for(const s of pair){
    const u=x+1.147*s
    box(brass,u,1.224,z-.309,.055,.713,.057)
    box(brass,u,1.069,z+.376,.061,.397,.064)
    t.beam(brass,at(u,1.236,z+.38),at(u,1.561,z-.187),.052,.052)
  }
  box(ash,x,1.567,z-.216,2.433,.067,.429)
  box(opal,x,1.521,z-.136,2.178,.039,.096)
  r.light(x,1.498,z-.093,1.149,1.312)
  const a=x-.659
  t.pipe(brass,at(a,.887,z),at(a,1.031,z),.087,10)
  t.pipe(pearl,at(a,1.017,z),at(a,1.072,z),.313,13)
  t.pipe(crumb,at(a,1.057,z),at(a,1.206,z),.22,14)
  t.pipe(sugar,at(a,1.107,z),at(a,1.132,z),.228,14)
  t.pipe(sugar,at(a,1.189,z),at(a,1.238,z),.225,14)
  for(const s of pair)t.pipe(berry,at(a+.083*s,1.229,z+.038),at(a+.083*s,1.274,z+.038),.051,8,.024)
  box(ash,x+.324,.916,z+.029,1.128,.062,.699)
  for(let j=0;j<5;j++){
    const u=x+.123+.236*(j%3),v=z+(j>=3?-.073:.174)
    t.turn(j===1?sponge:crumb,at(u,.939,v),[[0,0],[0,.061],[.067,.091],
      [.076,.082],[.076,.034],[.051,0]],9,vertical)
    t.pipe(j%2?berry:sugar,at(u,.993,v),at(u,1.033,v),.044,8,.026)
  }
  box(brass,x,.99,z+.417,2.318,.035,.039)
}

// A long bench runs towards the window, seating on either side. Prints
// still carry their deckled mount and are lit by the same drawing lamp.
function editorial(r:Room,x:number,z:number){
  const {box}=r
  trestle(r,x,z,1.081,.796,ash,2.043)
  for(const s of pair){
    chair(r,x+.741*s,z+.42*s,.457,x+.934*s,s<0?r.wall:wine,s+2)
    box(s===1?paper:flax,x+.073*s,.812,z+.45*s,.756,.036,.577)
    box(s===1?slate:tea,x+.102*s,.835,z+.43*s,.62,.019,.427)
    box(chalk,x+.124*s,.849,z+.483*s,.389,.011,.149)
  }
  atRail(r,x-.11,.796,z,1,2)
  taskbar(r,x,z,1.023,2.089,true)
}

function smallTable(r:Room,x:number,z:number,late:boolean){
  const {t,at,box}=r
  const high=late?.614:.954
  t.turn(coal,at(x,0,z),[[.011,0],[.012,.32],[.043,.309],[.106,.082],[high-.064,.077],
    [high-.047,.21],[high-.046,0]],11,vertical)
  t.pipe(brass,at(x,high-.062,z),at(x,high-.025,z),.461,16)
  t.pipe(late?ash:pecan,at(x,high-.039,z),at(x,high,z),.477,16)
  atRail(r,x,high,z+.018,late?0:1,4)
  if(late){
    for(const s of pair){
      const u=x+.791*s
      t.pipe(ash,at(u,.017,z-.122),at(u,.128,z-.122),.206,9)
      t.turn(s===1?wine:leatherCase,at(u,0,z-.122),[[.091,0],[.101,.242],[.161,.267],
        [.411,.269],[.477,.24],[.482,0]],11,vertical)
      t.pipe(brass,at(u,.141,z-.122),at(u,.162,z-.122),.269,11)
    }
    // A stepped opal fitting with a cast bronze spine.
    t.pipe(brass,at(x,2.074,z),at(x,soffit,z),.022,7)
    for(let i=0;i<3;i++){
      const y=2.04+i*.116
      t.pipe(opal,at(x,y,z),at(x,y+.127,z),.19+i*.079,13)
      t.pipe(brass,at(x,y+.086,z),at(x,y+.111,z),.215+i*.079,13)
    }
  }else{
    stool(r,x-.589,z-.259,ash)
    stool(r,x+.589,z+.159,sage)
    box(r.field,x,2.339,z,.139,.28,.139)
    t.pipe(brass,at(x,2.387,z),at(x,soffit,z),.014,7)
    t.turn(jade,at(x,2.071,z),[[0,.254],[.023,.273],[.148,.163],[.199,.061],[.205,0]],13,vertical)
    t.pipe(nickel,at(x,2.062,z),at(x,2.081,z),.268,13)
    t.pipe(opal,at(x,2.039,z),at(x,2.074,z),.242,13)
  }
  r.light(x,2.039,z,.958,1.096)
}
const leatherCase=metal.cord(0x7c4832)

function hearth(r:Room,x:number,z:number){
  const {t,at,box}=r
  t.pipe(ash,at(x,.013,z),at(x,.137,z),.684,14)
  t.turn(r.ice?nickel:pecan,at(x,0,z),[[.099,0],[.10,.587],[.422,.421],[.477,.419],
    [.499,.548],[.518,0]],15,vertical)
  t.pipe(steel,at(x,.509,z),at(x,.576,z),.593,15)
  t.pipe(seal,at(x,.562,z),at(x,.594,z),.349,13)
  t.turn(gun,at(x,.573,z),[[0,0],[.038,.18],[.122,.241],[.263,.227],
    [.301,.152],[.312,0]],15,vertical)
  t.pipe(brass,at(x,.875,z),at(x,.931,z),.064,9)
  t.pipe(gun,at(x+.171,.704,z),at(x+.389,.889,z),.072,9,.038)
  for(const s of pair)box(ash,x+.2*s,.991,z,.034,.424,.049)
  box(pecan,x,1.173,z,.427,.055,.068)
  for(const s of pair){
    box(elm,x+1.036*s,.121,z,.451,.233,.983)
    r.pan(sage,x+1.033*s,.268,z,.484,.119,.994,.051)
    box(tea,x+1.033*s,.231,z+.478,.496,.037,.056)
  }
}

export function furnishings(r:Room){
  switch(r.name){
    case 'PANTRY':return serviceDoor(r)
    case 'BAKEHOUSE':return mixer(r,-.176,r.d-1.169)
    case 'COFFEE':return smallTable(r,.042,r.d-1.482,false)
    case 'APRICOT':return patisserie(r,-.221,r.d-1.022)
    case 'DAILIES':return editorial(r,-.524,r.d-1.629)
    case 'INTERVAL':return smallTable(r,-.258,r.d-1.414,true)
    case 'SPRING':return hearth(r,.278,r.d-1.516)
  }
}
