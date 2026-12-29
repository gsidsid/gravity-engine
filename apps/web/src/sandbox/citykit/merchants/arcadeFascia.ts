import { type Stall, pair, forward, nickel, gold, char, lead, tin, cream, ash, linen,
  walnut, glass, porcelain, cold } from './arcadeKit'

// Only the projection of the letter caps is common. The old service
// beam is behind the face and clear of the lamp and the apron.
const face=2.37

// Trained brass screen. The projecting leaf badge and name rail hang
// separately on the same channel. Daylight passes through the uprights.
function trellis(b:Stall){
  const {box,t,at,rod,stamp,field,bead,detail}=b
  const x=-1.974,y=3.311,c=at(x,y,2.24)
  if(!detail){
    box(lead,-.424,3.927,2.192,5.308,.199,.326)
    box(field,.286,3.276,2.27,3.146,.689,.135)
    t.band(field,c,-.104,.097,.593,0,0,18,forward)
    for(let j=0;j<8;j++){
      const u=-1.206+j*.426
      box(bead,u,3.389,2.18,.054,j%2?.992:1.224,.103)
    }
    return
  }
  t.band(bead,c,.034,.118,.607,.537,.012,28,forward)
  stamp(x,y,face,.817,.745,'seal')
  stamp(.293,3.274,face,2.853,.471,'name')
  rod(gold,[-1.337,2.942,2.313],[1.921,2.942,2.313],.034,11)
  box(lead,.287,3.644,2.311,3.138,.085,.316)
  box(cream,.31,3.617,2.427,2.861,.044,.058)
}

// Twin pivot hangers and a rolled edge lacquer sign. A separate
// pierced drip hangs at the low end, away from the brewing valve.
function infusions(b:Stall){
  const {box,t,at,rod,stamp,field,bead,detail}=b
  const x=.874,y=3.179
  if(!detail){
    for(const u of [-.381,2.159]){
      box(lead,u,3.95,2.176,.308,.179,.496)
      rod(gold,[u,3.921,2.211],[u,3.418,2.211],.032,18)
    }
    box(field,x,3.203,2.213,3.259,.774,.242)
    t.band(field,at(-.749,3.201,2.21),-.107,.123,.386,0,0,19,forward)
    box(bead,2.492,3.199,2.23,.085,.886,.224)
    return
  }
  stamp(-.719,3.218,face,.56,.527,'seal')
  stamp(1.044,y,face,2.431,.536,'name')
  for(const u of [-.381,2.159]){
    box(gold,u,3.564,2.222,.122,.188,.254,.023)
    rod(char,[u,3.586,2.309],[u,3.586,2.359],.034,9)
  }
  for(const j of pair)rod(bead,[-.718,3.206+j*.38,2.302],[2.47,3.206+j*.38,2.302],.032,12)
}

// Folded vellum between turned end stiles and a woven lower tape. The
// left dial is a compass with a single red bearing on a gimballed pin.
function cartographer(b:Stall){
  const {box,rod,at,t,field,bead,detail,stamp}=b
  const x=-2.056,y=3.338,c=at(x,y,2.288)
  if(!detail){
    box(walnut,-.221,3.93,2.199,4.961,.182,.341)
    box(field,.132,3.347,2.251,3.451,.784,.174)
    for(const u of [-1.693,1.991]){
      box(ash,u,3.434,2.194,.116,1.161,.232)
      for(const j of pair)box(tin,u-j*.073,3.331+j*.345,2.215,.382,.056,.119)
    }
    rod(walnut,[-2.289,3.749,2.231],[2.198,3.749,2.231],.085,18)
    rod(walnut,[-2.359,2.932,2.221],[2.215,2.932,2.221],.068,18)
    t.band(lead,c,-.117,.041,.396,0,0,19,forward)
    return
  }
  stamp(.102,3.353,face,3.089,.511,'name')
  t.band(gold,c,.025,.059,.398,.342,.008,26,forward)
  t.band(porcelain,c,.026,.052,.329,0,0,22,forward)
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6,l=j%3?.267:.23
    b.beam(lead,[x+.311*Math.cos(a),y+.311*Math.sin(a),2.342],
      [x+l*Math.cos(a),y+l*Math.sin(a),2.346],.019,.015)
  }
  b.beam(bead,[x-.116,y-.229,2.345],[x+.119,y+.23,2.352],.046,.033)
  rod(gold,[x,y,2.348],[x,y,2.382],.045,11)
  for(const u of [-1.693,1.991])for(const j of pair)
    rod(nickel,[u,3.351+j*.347,2.264],[u,3.351+j*.347,2.352],.032,8)
}

// An overhead freight indicator. A hood shields the black face and
// the amber service light sits behind four physical protective bars.
function weighbridge(b:Stall){
  const {box,plate,at,t,rod,field,bead,detail,stamp}=b
  const x=-.928,y=3.355
  if(!detail){
    for(const u of [-2.704,.907])box(lead,u,3.78,2.167,.139,.496,.268)
    plate(lead,x,y,2.173,4.833,1.03,.319,.104)
    plate(field,x-.134,y,2.303,4.318,.878,.075,.065)
    box(char,x+2.174,y,2.294,.298,.849,.147)
    return
  }
  stamp(x-.122,y,face,3.897,.611)
  box(lead,x,3.884,2.304,4.994,.065,.471)
  box(cold,x-.13,3.85,2.48,4.136,.026,.053)
  for(let j=0;j<4;j++){
    const h=y-.276+j*.187
    box(b.rim,x+2.173,h,2.361,.137,.106,.03)
    box(tin,x+2.174,h+.073,2.379,.199,.028,.101)
  }
  for(const s of pair){
    t.band(bead,at(x-2.296,y+s*.282,2.302),-.047,.041,.065,.032,0,10,forward)
    rod(nickel,[x-2.292,y+s*.283,2.293],[x-2.292,y+s*.283,2.351],.036,6)
  }
}

// Cold-store ceramic lettering on a folded steel lintel, with a louvre
// pack and drain at the kitchen end instead of a second light box.
function quay(b:Stall){
  const {box,stamp,at,t,detail}=b
  const x=.291,y=3.427
  if(!detail){
    box(tin,x,3.894,2.159,5.791,.276,.456)
    box(lead,x,y,2.13,5.592,.781,.266)
    box(b.field,x-.433,y,2.279,4.51,.718,.113)
    box(char,x+2.243,y,2.246,.669,.656,.162)
    return
  }
  stamp(x-.459,y,face,4.198,.494)
  for(let i=0;i<6;i++)box(nickel,x+2.24,3.189+.094*i,2.34,.591,.039,.105)
  box(lead,x-.402,3.789,2.405,4.66,.061,.228)
  box(cold,x-.432,3.762,2.464,4.392,.04,.081)
  box(porcelain,x-.391,3.027,2.289,4.64,.084,.114)
  for(const s of pair)t.band(b.bead,at(x+s*2.68,3.924,2.372),-.031,.045,.078,.038,0,11,forward)
}

// An open iron frame filled with individually fired plaques. The seal
// is on its own tall test tile, offset below the line of the other feet.
function stoneware(b:Stall){
  const {box,stamp,detail,t,at,field,bead,wall}=b
  const x=-.237,y=3.395
  if(!detail){
    box(lead,x-.391,3.939,2.158,4.917,.151,.302)
    for(const u of [-2.342,-1.483,1.026])box(tin,u,3.723,2.111,.044,.547,.101)
    box(walnut,x,y,2.159,3.267,.686,.203)
    box(field,-2.351,3.271,2.235,.784,1.152,.207)
    return
  }
  for(let j=0;j<5;j++){
    const u=x+(j-2)*.637
    box(j===0||j===4?wall:field,u,y,2.286,.627,.634,.098,.014)
  }
  stamp(x,y+.021,face,2.884,.445,'name')
  stamp(-2.354,3.322,face,.58,.598,'seal')
  for(const j of pair)t.band(bead,at(-2.345+j*.255,2.849,2.331),-.036,.017,.039,0,0,9,forward)
  box(linen,x,3.111,2.317,2.979,.026,.046)
  box(glass,x-.101,3.947,2.318,3.661,.078,.05)
}

const facings=[trellis,infusions,cartographer,weighbridge,quay,stoneware]
export const fascia=(b:Stall,k:number)=>facings[k](b)
