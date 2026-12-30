import { formedTube, metal } from '../../port/metalwork'
import { add, along, mul, type V } from '../../vessel/geometry'
import { type Stall, pair, up, nickel, lead, char, cream, ash, gold,
  tin, walnut, porcelain, green, navy } from './arcadeKit'

const brass=metal.satin(0xb8874b),copper=metal.satin(0xa8633c)
const bottle=metal.enamel(0x335746),rubber=metal.elastic(0x2a322f)

// Galvanised six-litre can with a rolled seam and open filler neck.
// Both loops return into the wall, leaving room to tilt the can by hand.
function wateringCan(b:Stall){
  const {box,t,at,rod,detail,ice,dry}=b
  const x=2.914,z=.305,y=.859,o=at(x,y,z)
  const paint=dry?copper:ice?navy:bottle
  const foot:V=[3.014,.913,.362],neck:V=[3.319,1.192,.46],tip:V=[3.366,1.249,.504]
  const axis=along(neck,tip)
  if(!detail){
    t.turn(paint,o,[[-.008,0],[-.008,.116],[.011,.13],[.227,.129],
      [.245,.123],[.262,.084],[.276,.081],[.279,.071],[.262,.07],[.217,.096],[.112,.091],
      [.105,0]],15,up)
    rod(paint,foot,neck,.032,16,.016)
    rod(brass,[3.311,1.185,.455],tip,.019,20,.048)
    formedTube(t,paint,[at(x-.11,1.04,z),at(x-.231,1.061,z),
      at(x-.243,.931,z),at(x-.112,.91,z)],.013,.044,6)
    formedTube(t,brass,[at(x,1.073,z-.106),at(x,1.251,z-.145),
      at(x,1.268,z+.139),at(x,1.072,z+.105)],.011,.064,6)
    return
  }
  t.band(brass,o,.003,.018,.134,.118,0,17,up)
  t.band(nickel,o,.208,.218,.132,.121,0,17,up)
  t.band(brass,o,.267,.28,.086,.076,0,18,up)
  rod(walnut,[x,1.254,z-.076],[x,1.264,z+.08],.018,10)
  rod(brass,[3.021,.917,.364],[3.075,.964,.38],.033,10,.031)
  rod(tin,[3.024,1.069,.34],[3.189,1.069,.423],.007,7)
  const q=at(...tip)
  t.band(gold,q,-.009,.004,.049,.036,0,14,axis)
  t.band(nickel,q,-.004,.006,.041,0,0,13,axis)
  for(let j=0;j<8;j++){
    const a=.7854*j
    const p=add(q,add(mul(axis[1],.028*Math.cos(a)),mul(axis[2],.028*Math.sin(a))))
    t.band(char,p,.004,.008,.004,0,0,6,axis)
  }
  box(walnut,2.916,.962,.431,.097,.064,.022,.003)
  box(brass,2.917,.963,.445,.073,.043,.012)
}

function handTools(b:Stall){
  const {box,rod,detail,t,at}=b
  // Two spring clips hold a broad trowel and a three-tine cultivator.
  if(!detail){
    box(lead,3.984,1.637,-.402,.694,.078,.109)
    rod(ash,[3.845,1.501,-.341],[3.841,1.71,-.339],.026,15,.032)
    rod(walnut,[4.116,1.49,-.336],[4.126,1.698,-.334],.023,14,.033)
    rod(tin,[3.846,1.517,-.342],[3.849,1.39,-.278],.014,12)
    t.loft(nickel,[[1.213,.004,.007,0,.043],[1.281,.013,.066,0,.019],
      [1.399,.022,.058,0],[1.418,.012,.023,0,-.006]],at(3.849,0,-.28),up)
    rod(lead,[4.115,1.503,-.338],[4.112,1.361,-.304],.012,12)
    box(tin,4.112,1.363,-.302,.142,.028,.029)
    for(const k of [-1,0,1])
      rod(tin,[4.112+k*.059,1.368,-.301],[4.112+k*.067,1.243,-.256],.01,12,.005)
    return
  }
  for(const x of [3.842,4.122]){
    box(gold,x,1.634,-.356,.092,.032,.094,.006)
    rod(brass,[x,1.479,-.332],[x,1.526,-.342],.029,10)
    rod(nickel,[x,1.675,-.351],[x,1.675,-.299],.008,9)
  }
  b.beam(lead,[3.849,1.397,-.26],[3.849,1.258,-.243],.008,.013)
  for(const k of pair)
    b.beam(tin,[3.849+k*.052,1.397,-.28],[3.849+k*.064,1.28,-.249],.028,.01)
}

// This lower steel return has a dropped basin. Its lip is formed by
// the counter itself, so the faucet discharges into a real recess.
function wash(b:Stall){
  const {box,at,t,rod,detail}=b
  if(!detail){
    box(char,3.385,.096,.004,2.088,.192,1.501)
    box(green,3.394,.38,.006,2.17,.488,1.632)
    box(tin,3.41,.677,.011,2.228,.152,1.667)
    box(walnut,2.913,.799,.014,1.254,.12,1.746)
    box(lead,3.998,.804,-.559,.922,.116,.592)
    box(tin,4.006,.799,.798,.946,.127,.183)
    box(tin,4.443,.788,.223,.165,.136,.973)
    box(lead,3.956,.757,.223,.876,.045,1.05)
    formedTube(t,brass,[at(3.704,.842,-.376),at(3.704,1.232,-.376),
      at(3.764,1.232,.101),at(3.764,1.134,.101)],.021,.062,7)
    return
  }
  box(rubber,3.967,.779,.245,.718,.014,.871)
  t.band(nickel,at(4.108,.781,.143),-.003,.01,.081,.058,0,13,up)
  t.band(char,at(4.108,.785,.143),-.004,.005,.06,0,0,11,up)
  for(const s of pair)
    box(tin,4.108+.024*s,.791,.143,.013,.006,.107)
  t.band(gold,at(3.704,.855,-.376),-.007,.034,.05,0,.004,12,up)
  rod(nickel,[3.704,.963,-.376],[3.566,.963,-.376],.025,10)
  rod(copper,[3.569,.963,-.436],[3.569,.963,-.314],.013,9)
  t.band(nickel,at(3.764,1.135,.101),-.025,.027,.027,0,.003,10,up)
  box(ash,2.921,.801,.888,1.202,.041,.023)
  for(const [x,w] of [[2.934,1.138],[4.004,.926]]){
    box(b.field,x,.385,.819,w,.414,.042)
    box(lead,x,.513,.841,w*.47,.065,.032)
    box(nickel,x,.52,.859,w*.433,.023,.028)
  }
  box(lead,3.402,.659,.842,2.165,.049,.048)
  box(gold,3.407,.65,.867,2.129,.018,.017)
}

export function potting(b:Stall){
  const {at,box,detail}=b
  wash(b)
  wateringCan(b)
  if(!detail){
    box(walnut,3.938,1.387,-.511,.996,1.084,.146)
    box(b.field,3.903,1.916,-.293,1.161,.121,.632)
    box(ash,3.394,1.745,-.466,.111,.362,.228)
  }else{
    box(porcelain,3.94,1.435,-.438,.919,.751,.029)
    box(lead,3.884,1.853,-.076,1.023,.057,.136)
    box(cream,3.892,1.822,-.068,.912,.021,.081)
    box(b.bead,3.88,1.93,.022,1.092,.043,.027)
    b.g.lamp(at(3.913,1.795,-.063),cream[0],.66,-1)
    b.beam(ash,[3.394,1.616,-.394],[3.394,1.879,-.048],.043,.047)
  }
  handTools(b)
}
