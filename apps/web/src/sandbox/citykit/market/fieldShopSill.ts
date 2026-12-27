import { X, Y, Z } from '../../vessel/geometry'
import { type Bench, sides, web, steel, coal } from './craft.ts'
import { arch } from './architecture.ts'
import { aged, ash, blueing, bolt, brass, iron, nickel, scuffs } from './fabrication.ts'

// A folded apron covers the exposed deck edge without blocking the drain.
// Three replaceable sections with their feet on the street side of the sole.
// The return at z=1.842 sits just over the stainless trench rail.
function threshold(b:Bench){
  const {g,m,theme,fine}=b
  const breaks=theme==='badlands'?[-2.461,-.664,1.426,2.461]:
    theme==='ice'?[-2.461,-.765,.783,2.461]:[-2.461,-1.086,1.681,2.461]
  for(let j=0;j<3;j++){
    const x=(breaks[j+1]+breaks[j])*.5, span=breaks[j+1]-breaks[j]-.012
    web(b,j===1?m.trim:iron,x,span,.023,[[.101,1.842],[.101,1.864],[.024,1.941],[0,1.941]])
    if(fine){
      const pitch=span/Math.ceil(span/.098)
      for(let i=0;i<Math.ceil(span/.098);i++){
        const u=x-span*.5+(i+.5)*pitch
        web(b,(i+j)%4===3?nickel:ash,u,.024,.009,[[.096,1.887],[.048,1.935]])
      }
    }
  }
  for(const side of sides){
    const x=side*2.597
    // Cast end stops engage the sole behind the gutter. The tall indexing
    // block at the back transfers the side frame's load into the shoe.
    g.box(blueing,[x,.062,1.698],[.286,.119,.516],.019)
    g.box(m.frame,[x,.1705,1.573],[.239,.159,.27],.023)
    web(b,m.trim,x,.163,.024,[[.249,1.572],[.249,1.672],[.118,1.803],[.118,1.89]])
    bolt(b,[x,.261,1.629],.047,Y)
    g.box(m.accent,[x,.081,1.951],[.15,.029,.019],.005)
    if(fine)scuffs(b,[x-.066,.081,1.9605],X,Z,.114,.009,143,steel)
  }
}

// The tool drawers are bolted into two transverse runners, with space for
// the earth return and probe cable between them. The two steel hoops
// keep trolley wheels away from the table legs.
function skid(b:Bench){
  const {g,m,fine}=b
  for(const s of sides){
    const x=.382+.698*s
    g.box(blueing,[x,.157,.828],[.831,.12,.69],.012)
    g.box(aged(m.panel,.72),[x,.248,.855],[.783,.113,.652],.017)
    g.box(iron,[x,.217,1.183],[.811,.119,.038],.008)
    g.box(coal,[x,.226,1.202],[.566,.038,.016])
    if(fine)scuffs(b,[x-.247,.181,1.202],X,Z,.446,.013,33,steel)
    const leg=.383+s*1.201
    web(b,nickel,leg,.128,.038,[[.271,1.149],[.271,1.238],[.131,1.378],[.106,1.378]])
    g.box(m.frame,[leg,.125,1.263],[.227,.055,.357],.011)
    bolt(b,[leg,.1525,1.406],.031,Y)
  }
  // The central recess remains open to the earth sockets and drawer.
  g.box(iron,[.382,.816,1.131],[.53,.045,.081],.009)
  g.box(m.glow,[.382,.792,1.153],[.41,.026,.042],.006)
  g.box(blueing,[.382,.167,.954],[.497,.136,.246],.024)
  g.box(m.inlay,[.382,.198,1.077],[.451,.061,.029],.006)
  for(const x of [.193,.571])bolt(b,[x,.198,1.0915],.028)
}

// A return-air cassette closes the cold bench below the horn. Raised on
// two runners, the exchanger can slide out between the original feet.
// Its hot line returns to the anti-icing manifold behind the fascia.
function exchanger(b:Bench){
  const {g,m,tube,fine}=b
  for(const s of sides){
    const x=.686+s*.482
    g.box(m.frame,[x,.149,.712],[.111,.11,.842],.022)
    g.box(steel,[x,.205,.735],[.146,.056,.781],.011)
  }
  g.box(m.inlay,[.683,.403,.646],[1.267,.377,.742],.049)
  g.box(coal,[.671,.392,1.009],[1.174,.31,.066],.025)
  for(let j=0;j<5;j++){
    const y=.282+j*.052
    web(b,j===4?m.panel:m.trim,.559,.864,.019,[[y+.022,1.033],[y+.022,1.081],[y-.009,1.112]])
  }
  g.box(m.panel,[1.144,.398,1.054],[.189,.306,.07],.019)
  g.box(blueing,[1.142,.431,1.089],[.095,.153,.021],.008)
  g.box(m.glow,[1.142,.453,1.099],[.041,.072,.013])
  g.box(iron,[.699,.615,.664],[1.082,.12,.513],.024)
  tube(brass,[[1.137,.319,1.078],[1.137,.319,1.164],[1.137,.184,1.164],[1.32,.184,1.164],[1.32,.096,1.164]],.022,.047)
  if(fine){
    for(const x of [.164,.926])g.box(steel,[x,.392,1.115],[.021,.273,.024],.005)
    for(const x of [.204,1.168])bolt(b,[x,.233,1.105],.027,Y)
  }
}

// The release pedal sits under a rolled toe guard on the public side of
// the die. A hinged catch pan spans the two tray feet for cable offcuts.
function swarf(b:Bench){
  const {g,m,fine,tube}=b
  g.box(ash,[-.253,.145,.918],[1.19,.093,.448],.015)
  web(b,iron,-.307,.522,.023,[[.323,.916],[.183,.916],[.183,1.418],[.305,1.418]])
  for(const x of [-.566,-.049])g.box(m.frame,[x,.236,1.165],[.021,.137,.518],.005)
  for(let j=0;j<4;j++){
    const x=-.48+j*.106
    g.pipe(j===1?brass:coal,[x,.209,1.085],[x+.078,.253,1.382-j*.036],.025,8)
  }
  const x=.753
  g.box(blueing,[x,.143,1.235],[.683,.087,.574],.016)
  arch(b,m.panel,[[.469,.166],[.469,.323],[.544,.398],[.962,.398],[1.037,.323],[1.037,.166]],1.226,.036,.331)
  g.pipe(iron,[.566,.239,1.118],[.944,.239,1.118],.061,b.n)
  web(b,steel,x,.271,.042,[[.242,1.107],[.242,1.341],[.199,1.384],[.199,1.456]])
  g.box(m.accent,[x,.396,1.384],[.312,.044,.032],.006)
  tube(coal,[[1.064,.163,1.098],[1.264,.163,1.098],[1.264,.334,1.098],[1.264,.334,.954]],.022,.057)
  if(fine){
    for(let k=0;k<4;k++)g.box(aged(ash,1.1),[x,.222,1.399+k*.016],[.237,.012,.009])
    for(const s of sides)bolt(b,[x+s*.264,.1865,1.463],.034,Y)
  }
}

export function fieldShopSill(b:Bench){
  if(b.theme==='ice')b.w.heatedFloor(()=>{threshold(b);exchanger(b)})
  else {
    threshold(b)
    if(b.theme==='alpine')skid(b)
    else swarf(b)
  }
}
