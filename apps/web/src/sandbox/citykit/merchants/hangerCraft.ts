import { metal } from '../../port/metalwork'
import { Y } from '../../vessel/geometry'
import { blank, bronze, iron, nickel, pair, type Cheek, type Outline } from './hangerKit'

const hide=metal.grit(0x67412b),vellum=metal.grit(0xc9b98f)

// Bookbinder's board with a sewn headband. The fore-edge, page block
// and back cover step down independently below the front cover.
export function ledger(b:Cheek){
  const {at,t,x,y,s,box,arm,pin,bead,field,wall}=b
  arm(-.084,.038,-.062,.064)
  box(hide,s*.019,.009,-.065,.655,.559,.027)
  box(vellum,s*.007,.002,-.039,.641,.534,.045)
  box(field,0,0,-.012,.686,.592,.024)
  box(bead,s*.326,.011,-.009,.017,.556,.031)
  box(wall,-s*.299,0,-.003,.051,.608,.032)
  box(bead,-s*.265,0,.002,.008,.568,.007)
  box(bronze,0,-.264,.001,.491,.009,.006)
  for(const a of pair){
    pin(bronze,-s*.298,a*.235,.007,.013,.016)
    box(hide,s*.177,a*.269,-.036,.06,.032,.041)
  }
  // Both cheeks hinge on the same round spine facing the street.
  if(s>0){
    t.pipe(hide,[x,y-.335,-.219],[x,y+.312,-.219],.052,14)
    for(const k of [-.284,.242]){
      t.pipe(bronze,[x,y+k,-.219],[x,y+k+.036,-.219],.058,14)
    }
  }
  // A single folded bookmark protrudes from the trailing end.
  box(bead,s*.173,-.299,-.033,.046,.075,.011)
  pin(hide,s*.173,-.322,-.031,.007,.008)
  t.pipe(wall,at(s*.327,-.224,-.044),at(s*.327,.221,-.044),.009,7)
}

// A pair of drops sharing a rail, each tensioned across the maker's
// print. Vary the return at the selvage, and turn the cloth back over
// the rod at the head. The weighted hems are well above the clear floor.
export function cloth(b:Cheek){
  const {t,s,u,n,at,arm,pin,field,bead,wall,m,box}=b
  const fabric=metal.grit(m.ground),thread=metal.grit(m.edge)
  const fall=m.business==='textile'?.351:m.business==='tea'?.279:.316
  const h=.293
  const panel=(a:number,d:number,hem:number):[number,number,number,number,number,number]=>
    [a,(h+hem)*.5,.004,0,(h-hem)*.5,d-.004]
  t.loft(fabric,[
    panel(-.321,-.022,fall+.023),panel(-.281,.011,fall+.015),panel(-.236,0,fall),
    panel(.236,0,fall),panel(.27,-.012,fall+.008),panel(.315,.009,fall-.017),
  ],at(0,0,0),[u,Y,n])
  box(thread,0,-fall+.021,0,.461,.016,.009)
  box(field,0,-fall+.039,-.001,.422,.006,.008)
  for(const a of pair){
    box(thread,a*.224,.006,.001,.009,.481,.006)
    box(bead,a*.214,.292,-.012,.075,.072,.041)
    pin(nickel,a*.214,.27,.004,.009,.013)
  }
  t.pipe(wall,at(-.348,.307,-.009),at(.348,.307,-.009),.023,10)
  for(const a of pair)t.pipe(bronze,at(a*.337,.307,-.009),at(a*.36,.307,-.009),.029,9)
  arm(.307,.091,-.032,.046,true)
  box(iron,s*.093,.311,-.028,.064,.059,.073)
}

// Cast leaves have their own backs. The three islands are carried by
// a narrow stem and two forks, with no panel in the gaps between them.
export function sprig(b:Cheek){
  const {t,at,arm,field,wall,box,pin}=b
  arm(-.112,0,-.059,.052)
  box(iron,0,-.035,-.055,.038,.43,.034)
  box(wall,0,-.214,-.052,.073,.082,.053)
  pin(bronze,0,-.218,-.031,.013,.015)
  for(const a of pair){
    const lobe:Outline=[[.012,-.249],[.179,-.212],[.28,-.099],[.299,.15],[.113,.116],[.014,-.02]]
    if(a<0){
      lobe.reverse()
      for(const p of lobe)p[0]=-p[0]
    }
    t.beam(wall,at(a*.004,-.212,-.057),at(a*.192,-.019,-.04),.028,.028)
    blank(b,field,wall,-.044,0,lobe)
  }
  blank(b,field,wall,-.047,0,[[0,.016],[.096,.182],[0,.305],[-.096,.182]])
}

// The grocer's drop has a glazed lower bullnose and two straps. Its
// contact patches are at the top, unlike the centre-mounted radial signs.
export function orchard(b:Cheek){
  const {t,at,arm,wall,field,bead,box,pin,m}=b
  const shield=(width:number,top:number,drop:number)=>{
    const points:Outline=[[-width,top]]
    for(let i=0;i<=16;i++){
      const a=i*Math.PI/16
      points.push([-width*Math.cos(a),-.071-drop*Math.sin(a)])
    }
    points.push([width,top])
    return points
  }
  const outer=m.business==='produce'?metal.grit(m.edge):bead
  blank(b,outer,wall,-.042,-.011,shield(.287,.233,.262))
  blank(b,field,wall,-.022,0,shield(.261,.219,.23))
  arm(.316,.015,-.034,.043,true)
  t.pipe(wall,at(-.311,.318,-.018),at(.311,.318,-.018),.023,10)
  for(const a of pair){
    box(hide,a*.202,.263,-.017,.05,.168,.061)
    pin(bronze,a*.202,.205,.007,.011,.013)
    t.pipe(bronze,at(a*.292,.318,-.018),at(a*.327,.318,-.018),.028,10)
  }
}
