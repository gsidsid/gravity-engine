// Ember's polar shop. Inlet and outlet sit on the same side of the ovens.
// Slatted decks carry the hot bread to a waist-high, insulated pickup bank.
import { X, Y, Z } from '../../vessel/geometry'
import { type Bench, coal, sides, steel } from './craft.ts'
import { counterTop as top, floor } from './booth.ts'
import { loaf, basket, packet, tongs } from './bakery.ts'
import { terminal, letters } from './signs.ts'
import { aged, ash, bezel, blueing, bolt, boltSet, capHook, foil, iron, label, latch, nickel, plate, scuffs, vent } from './fabrication.ts'
import { linen, mill, runoff, tar } from './salvage.ts'

function tunnel(b:Bench,x:number){
  const {g,m,n,tube,fine}=b
  g.box(m.frame,[x,.182,-.371],[1.279,.164,1.461],.046)
  g.box(aged(m.panel,.783),[x,.566,-.482],[1.352,.701,1.741],.051)
  plate(b,[x,.568,.391],1.269,.585,.077,m.inlay,.053)
  vent(b,[x-.141,.551,.429],.866,.412,iron,7)
  latch(b,[x+.474,.56,.427])
  g.box(blueing,[x,1.341,-.559],[1.251,.993,1.201],.023)
  for(const s of sides){
    const u=x+s*.592
    g.box(m.inlay,[u,1.391,.129],[.167,1.018,.647],.033)
    g.box(m.panel,[u,1.407,.454],[.136,.932,.072],.022)
    for(let j=0;j<2;j++){
      const h=1.13+.416*j
      bolt(b,[u,h-.089,.49],.037)
      g.box(tar,[u,h,.488],[.084,.117,.023],.008)
      g.box(j?m.signal:m.glow,[u,h,.499],[.031,.082,.012])
    }
    tube(nickel,[[u,1.841,-.421],[u,2.077,-.421],[u,2.077,-.632],[x,2.077,-.632]],.035,.076)
  }
  // Dryer hoods, heating strips and conveyor flights. One tray has run
  // all the way out, one is parked with the load clear of the heat bars.
  for(let j=0;j<2;j++){
    const y=.986+j*.416, length=j?.39:.844
    const end=.364+length
    g.box(coal,[x,y+.151,.049],[1.067,.309,.138],.017)
    for(let k=0;k<2;k++)g.pipe(k?m.glow:m.accent,[x-.531,y+.21,.149+k*.118],[x+.532,y+.21,.149+k*.118],.019,n)
    g.box(steel,[x,y+.302,.219],[1.158,.122,.499],.022)
    g.box(aged(m.inlay,.791),[x,y+.307,.477],[1.029,.079,.042],.013)
    label(b,[x-.301,y+.306,.498],.278,.053,j?'HOLD':'OUT',tar,linen,true)
    for(const s of sides){
      const u=x+s*.472
      g.box(iron,[u,y-.016,(end+.092)/2],[.071,.117,end-.092],.012)
      g.box(m.trim,[u,y+.037,(end+.113)/2],[.082,.021,end-.09],.006)
      g.pipe(ash,[u-.046,y-.009,end-.039],[u+.046,y-.009,end-.039],.038,9)
      bolt(b,[u,y-.013,end],.032)
    }
    const count=j?8:14
    for(let k=0;k<count;k++){
      const z=end-.047-.078*k
      g.pipe(k%3?nickel:foil,[x-.461,y+.006,z],[x+.461,y+.006,z],.036,fine?12:7)
    }
    for(const s of sides)loaf(b,[x+s*.218,y+.041,end-(s<0?.236:.344)],.178,32+s+j*6)
  }
  // Header, guide rollers and the pair of folding shelf brackets.
  g.box(m.panel,[x,1.816,.082],[1.346,.199,.846],.031)
  g.box(m.frame,[x,1.821,.492],[.82,.149,.072],.016)
  letters(b,'186',[x-.193,1.826,.531],.09,m.glow)
  for(let i=0;i<7;i++)g.box(i>4?iron:m.glow,[x+.024+.048*i,1.826,.529],[.025,.046,.019])
  for(const s of sides){
    const u=x+s*.482
    g.beam(m.frame,[u,.357,.418],[u,.951,1.105],.061,.055,.009)
    g.box(m.inlay,[u,.363,.433],[.128,.177,.099],.017)
    bolt(b,[u,.358,.4825],.039)
  }
  scuffs(b,[x-.493,1.291,.498],X,Z,.963,.012,23,steel,11)
  b.w.lamp([x,1.178,.314],0xff843d,.814,-.591)
}

function hotLockers(b:Bench){
  const {g,m,fine}=b
  // Two independent drawers above the counter and a deeper lower bank.
  // Gaskets, pulls and the amber unlatched lamps follow each front panel.
  const width=2.858,x=.621
  g.box(blueing,[x,.192,.887],[width-.269,.196,.641],.031)
  g.box(m.inlay,[x,.592,.891],[width-.062,.766,.691],.031)
  g.box(steel,[x,.982,.907],[width,.09,.819],.022)
  g.box(m.frame,[1.252,1.481,.924],[1.389,.932,.689],.032)
  g.box(m.panel,[1.251,1.944,.921],[1.431,.096,.731],.021)
  function drawer(u:number,y:number,z:number,w:number,h:number,id:string,open=false){
    const travel=open?.293:0
    plate(b,[u,y,z],w,h,.048,coal,.037)
    if(open){
      g.box(nickel,[u,y-.113,z+.148],[w-.073,.064,.312],.008)
      for(const s of sides)g.box(iron,[u+s*(w/2-.047),y-.068,z+.152],[.032,.148,.297],.007)
      loaf(b,[u,y-.083,z+.167],.131,11)
    }
    const d=z+travel+.061
    plate(b,[u,y,d-.023],w-.037,h-.039,.065,m.panel,.029)
    g.box(m.inlay,[u-.052,y+.037,d+.013],[w-.247,.095,.033],.009)
    capHook(b,[u-.051,y+.043,d+.023],w*.391,.079)
    g.box(ash,[u+w/2-.083,y,d+.01],[.079,h-.112,.024],.008)
    g.box(open?m.glow:m.signal,[u+w/2-.083,y+.037,d+.026],[.034,.076,.013])
    label(b,[u-.066,y-.081,d+.0095],.225,.067,id,tar,linen,true)
    if(fine){
      boltSet(b,[u-.051,y,d+.0095],w-.261,h-.125,.015)
      runoff(b,[u-.079,y+h*.398,d+.0095],Z,w-.29,h*.548,aged(m.panel,.827),y*38,11)
      scuffs(b,[u-w*.377,y-.031,d+.0095],X,Z,w*.521,.031,y*13,iron,9)
    }
  }
  for(let j=0;j<2;j++){
    for(let i=0;i<2;i++)drawer(.932+i*.644,1.273+j*.399,1.264,.634,.387,'B'+(i+2*j+1),i+j===0)
    for(let i=0;i<3;i++)drawer(-.404+i*.697,.417+j*.337,1.237,.684,.329,'A'+(i+3*j+1))
  }
  vent(b,[1.663,.533,1.234],.487,.421,iron,6)
  label(b,[1.661,.827,1.2365],.414,.112,'RETURN',tar,linen,true)
  // The handoff ledge is open under an overhead heat curtain. Nothing
  // projects into the collection socket, even with drawer B1 extended.
  g.box(m.frame,[-.746,1.475,.661],[.126,.963,.186],.017)
  g.box(m.inlay,[-.074,1.932,.911],[1.447,.157,.697],.019)
  g.box(coal,[-.074,1.93,1.257],[1.353,.118,.032],.014)
  letters(b,'PICK UP',[-.106,1.931,1.276],.081,m.signal)
  for(let i=0;i<3;i++)g.box(m.glow,[-.08,1.849,.724+.194*i],[1.192,.029,.066],.011)
  b.w.lamp([-.081,1.786,.963],0xffc275,.819,-.444)
  terminal(b,[-.581,1.379,.927],.348,'TAP')
  g.box(m.inlay,[-.583,1.087,.959],[.274,.123,.25],.017)
  basket(b,[.129,top,.832],.612,.448)
  packet(b,[.011,1.054,.834],.204,.296,.21,18,'B2')
  packet(b,[.245,1.054,.81],.185,.261,.192,11,'B3')
  tongs(b,[.383,1.032,1.217],[.139,1.04,1.132])
  scuffs(b,[-.453,top,1.241],X,Y,.961,.052,17,iron,21)
}

export function polarPass(b:Bench,x:number){
  tunnel(b,x)
  hotLockers(b)
  const {g,m,tube}=b
  // Rear fermenter with removable cartridge faces and a supply manifold.
  g.box(mill,[.181,floor+.883,-.831],[1.419,1.77,.869],.06)
  g.box(m.inlay,[.182,1.954,-.873],[1.38,.24,.734],.03)
  for(let i=0;i<4;i++){
    const y=.371+i*.421
    g.box(m.frame,[.171,y,-.409],[1.266,.379,.092],.033)
    bezel(b,[.17,y,-.368],1.21,.344,.029,iron)
    g.box(m.glass,[.174,y,-.367],[1.114,.253,.026],.012)
    g.box(m.signal,[.609,y,-.352],[.103,.029,.013])
  }
  tube(m.trim,[[-.337,1.963,-.72],[-.337,2.269,-.72],[-1.432,2.269,-.72]],.057,.103)
  tube(m.trim,[[.612,1.991,-.764],[.612,2.63,-.764],[.612,2.63,.741],[.612,1.966,.741]],.042,.13)
}
