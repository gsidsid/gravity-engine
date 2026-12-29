import { headsign, stack, shuttleSill } from './pressworkTram'
import { press, roll } from './pressingDie'
import { windPost } from './pressingCoach'
import { docking, shuttleSkid } from './curbTram'
import { doorShoe, request, access } from './curbDoor'
import { shuttleTrack } from './equipment'
import { heatPump, conduit } from './rooftops'
import { reversing } from './screenKit'
import { type Car, sides, iron, steel, alloy } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { type Frame,monocoque } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { returnWing } from './closures'
import { kadoOptics } from './kadoOptics'
import { black, casting, ceramic, cheek, cool, edge, hem, obsidian, orange, panel, red, white } from './die'

// Low-floor electric feeder. A short, sharply chamfered observation cab
// fronts a plumb standing section. Rear traction electronics exhaust up
// through the divided enclosure over the back axle.
export const tramFrame:Frame={
  rear:-2.519,front:2.561,arch:.448,welt:.041,
  ribs:[
    [-2.644,.302,.939,1.004,.887,.899,1.011,0],
    [-2.512,.281,.981,1.08,.914,.956,1.034,.011],
    [-2.369,.273,.975,1.075,.937,.994,1.053,0],
    [-1.879,.273,.975,1.082,.931,1.008,1.041,0],
    [-1.391,.273,.975,1.074,.929,1.011,1.018,0],
    [-1.245,.258,1.009,1.066,.868,1.012,.979,.017],
    [-.882,.22,1.042,1.043,.849,1.012,.957,.042],
    [-.716,.21,1.029,1.029,.843,1.012,.957,.052],
    [.716,.21,1.029,1.029,.843,1.012,.957,.052],
    [.882,.22,1.042,1.043,.849,1.012,.957,.042],
    [1.245,.258,1.009,1.066,.868,1.012,.979,.017],
    [1.391,.273,.975,1.074,.927,1.011,.994,0],
    [1.878,.273,.975,1.082,.931,.986,.994,0],
    [2.369,.273,.975,1.065,.856,.944,.981,0],
    [2.514,.289,.939,1.014,.841,.899,.956,.024],
    [2.632,.327,.879,.94,.828,.774,.941,0],
  ],
}
const posts:Post[]=[
  [-2.519,-2.173,.797,2.13],[-1.978,-1.894,.904,2.21],
  [-.898,-.885,.947,2.274],[0,0,.947,2.274],[.898,.885,.947,2.274],
  [1.966,1.741,.893,2.238],[2.561,2.055,.778,2.154],
]

function cab(b:Car) {
  const {t,mid,fine}=b
  // The aperture under the windscreen hides the defroster plenum.
  roll(b,b.ink,[
    [b.nose-.435,.8865,.0885,.071,0,.911],[b.nose-.266,.9715,.081,.067,0,.891],
    [b.nose-.109,.9035,.0725,.059,0,.858],[b.nose-.036,.7395,.0445,.034,0,.83],
  ],true)
  // Flush camera cover with an unpainted heater recess. Continue
  // the upper optical line over the two insulated docking pins.
  casting(b,1,black,[[.338,.949,.684,.181,.023],[.054,.909,.671,.162,.018]])
  if(mid) {
    casting(b,1,iron,[[.078,.836,.668,.148,.014],[.038,.809,.67,.128,.013]])
    casting(b,1,obsidian,[[.049,.504,.662,.095,.008],[.027,.491,.661,.082,.006]])
    for(const q of sides) {
      t.pipe(steel,[q*.321,.668,2.833],[q*.321,.668,2.873],.038,fine?16:8)
      t.pipe(black,[q*.321,.668,2.866],[q*.321,.668,2.882],.027,fine?14:8)
      if(fine){
        t.pipe(obsidian,[q*.321,.668,2.879],[q*.321,.668,2.885],.021,12,.018)
        t.box(steel,[q*.338,.711,2.862],[.113,.004,.006])
        t.box(black,[q*.187,.661,2.873],[.011,.069,.009])
      }
    }
    if(fine)t.box(edge,[0,.7005,2.871],[.444,.003,.011])
  }
  docking(b)
  for(const s of sides){
    returnWing(b,1,s)
    shuttleSkid(b,s)
    // Wrap-around impact posts overlap the vent window. The slim
    // survey camera retracts into a shield clear of the door leaves.
    const a:V=[s*.907,.932,2.494],c:V=[s*.809,2.171,2.087]
    if(mid)windPost(b,s)
    else hem(b,b.ink,[[s*.966,.487,2.648],a,c,[s*.898,2.248,1.731]],.106,.129)
    if(!mid)continue
    t.beam(iron,[s*.862,1.743,2.226],[s*1.004,1.794,2.133],.063,.071)
    t.box(black,[s*1.013,1.806,2.107],[.132,.164,.211],.039)
    t.pipe(obsidian,[s*1.016,1.803,2.033],[s*1.016,1.803,1.993],.044,12)
  }
  if(mid) {
    // A drainage trough and defogging duct occupy the space between
    // the wiper spindles and nose. Each side has its own removable end.
    casting(b,1,black,[[.411,1.669,.949,.095,.037],[.254,1.751,.949,.068,.026],
      [.171,1.663,.923,.045,.018]])
    for(const s of sides) {
      t.beam(edge,[s*.066,.934,2.723],[s*.768,.934,2.723],.013,.017)
      if(!fine)continue
      t.box(panel,[s*.854,2.045,2.131],[.102,.118,.136],.018)
      t.box(orange,[s*.891,2.049,2.165],[.048,.036,.061],.009)
      for(let j=0;j<5;j++) {
        const x=s*(.111+j*.144)
        t.beam(iron,[x,.979,2.588],[x+s*.044,.966,2.656],.038,.023,.005)
      }
    }
  }
  // Destination blind, with a dedicated rain visor proud of the glass.
  t.box(iron,[0,2.103,2.127],[1.403,.223,.174],mid?.031:0)
  t.box(black,[0,2.106,2.219],[1.32,.163,.055],mid?.017:0)
  if(mid){
    for(const s of sides)t.box(cool,[s*.513,2.115,2.257],[.138,.024,.011])
  }
}

function returnBank(b:Car) {
  reversing(b,0,2.093,-2.284)
  const {t,mid,fine}=b
  casting(b,-1,black,[
    [.365,1.834,.923,.221,.066],[.186,1.984,.929,.201,.066],
    [.076,1.756,.887,.129,.043],
  ])
  // A single maintenance lid keys into both rear light frames and
  // surrounds the actual 438 x 168 mm registration foil. The frame
  // and rubber gasket remain outside the printable part of the plate.
  casting(b,-1,b.ink,[[.331,.933,.639,.426,.043],[.132,.922,.645,.404,.038],
    [.091,.877,.63,.386,.021]])
  casting(b,-1,iron,[[.23,.546,.498,.246,.018],[.042,.527,.498,.216,.017]])
  casting(b,-1,b.ink,[[.058,.473,.498,.188,.009],[.029,.459,.498,.177,.005]])
  casting(b,-1,panel,[[.386,1.821,.371,.148,.049],[.082,1.881,.366,.113,.039]])
  if(mid){
    casting(b,-1,black,[[.126,.807,.691,.113,.012],[.062,.799,.691,.107,.009]])
    t.box(iron,[0,.69,-2.835],[.652,.074,.033],.006)
    t.box(black,[0,.684,-2.851],[.341,.048,.017],.004)
    t.box(edge,[0,.701,-2.858],[.284,.013,.012])
    if(fine){
      t.box(steel,[0,.777,-2.809],[.768,.009,.008])
      for(const q of sides){
        t.box(iron,[q*.143,.612,-2.843],[.096,.019,.049],.003)
        t.box(ceramic,[q*.143,.609,-2.863],[.074,.01,.016])
        t.pipe(steel,[q*.266,.689,-2.848],[q*.266,.689,-2.856],.012,8)
      }
    }
  }
  for(const s of sides) {
    returnWing(b,-1,s)
    const upright:V[]=[[s*.915,.878,-2.612],[s*.938,1.06,-2.529],[s*.816,2.124,-2.207]]
    hem(b,b.ink,upright,.127,.159)
    if(!mid)continue
    // Bond a dark guard to the D-post. A short reflector is
    // recessed at shoulder height, above ordinary parking damage.
    t.beam(iron,[s*.963,1.095,-2.586],[s*.842,2.058,-2.281],.054,.038,.009)
    t.beam(red,[s*.962,1.169,-2.578],[s*.935,1.381,-2.508],.017,.021)
    t.box(black,[s*.641,.389,-2.811],[.341,.078,.059],.017)
    if(fine) {
      for(const q of sides)t.pipe(alloy,[s*.641+q*.104,.395,-2.833],[s*.641+q*.104,.395,-2.85],.014,6)
      t.box(steel,[s*.64,.388,-2.84],[.147,.013,.014])
      for(const y of [.447,.582])t.pipe(iron,[s*.338,y,-2.805],[s*.338,y,-2.821],.014,8)
    }
  }
  t.box(iron,[0,2.15,-2.199],[1.411,.141,.216],.024)
  t.box(red,[0,2.143,-2.306],[.847,.031,.019])
}

// A low, replaceable tread extrusion is keyed into the step drive.
// Both leaves have a short drain directly ahead of the slider shoes.
function threshold(b:Car,s:number){
  if(!b.mid){
    b.t.box(steel,[s*1.037,.222,0],[.136,.063,1.796])
    return
  }
  const z=b.fine?[-.898,-.876,-.83,.83,.876,.898]:[-.898,.898]
  const rows=z.map(u=>{
    const trim=b.fine?Math.max(0,Math.abs(u)-.863):0
    const p=(x:number,y:number):V=>[s*(x-trim*.57),y,u]
    const row=[p(.947,.202),p(1.067,.191),p(1.093,.191),p(1.104,.198),
      p(1.104,.208),p(1.098,.214),p(1.098,.231),p(1.105,.236),
      p(1.105,.248),p(1.098,.253),p(.959,.253)]
    row.push(row[0])
    return row
  })
  press(b,iron,rows,-s,0,3)
  press(b,edge,rows,-s,3,5)
  press(b,black,rows,-s,5,7)
  press(b,steel,rows,-s,7,10)
  press(b,iron,rows,-s,10)
  for(const i of [0,rows.length-1]){
    const row=rows[i],a:V=[s*1.004,.222,row[0][2]]
    for(let k=1;k<row.length;k++)b.t.face([a,row[k-1],row[k]],iron,[0,0,i?1:-1])
  }
  if(b.fine)for(const q of sides){
    for(const u of [.329,.512,.824]){
      b.t.box(iron,[s*1.098,.222,u*q],[.009,.012,.048])
    }
    b.t.beam(edge,[s*1.099,.225,.052*q],[s*1.099,.225,.251*q],.005,.005)
  }
}

// Fixed bottom and top folds put the two moving leaves, their pressure
// seals and the adjacent waist guard on the same level under the glass.
function leaf(b:Car,s:number,q:number){
  const {mid,fine}=b,hand=-s*q
  if(!mid){
    cheek(b,s,1.067,b.ink,[[q*.031,.269],[q*.751,.269],[q*.812,.33],
      [q*.812,.93],[q*.031,.93]],.048,.009)
    return
  }
  const stations=fine?[.035,.044,.063,.769,.792,.806]:[.035,.068,.781,.806]
  const rows=stations.map(z=>{
    const trim=Math.max(0,.062-z,z-.779)*.40
    const p=(x:number,y:number):V=>[s*(x-trim),y,q*z]
    const row=[p(1.008,.313),p(1.069,.309),p(1.071,.341),p(1.068,.589),
      p(1.065,.598),p(1.062,.6),p(1.062,.61),p(1.069,.616),p(1.069,.888),
      p(1.064,.9),p(1.057,.904),p(1.044,.929),p(1.004,.944)]
    row.push(row[0])
    return row
  })
  if(fine){
    press(b,iron,rows,hand,0,2)
    press(b,b.ink,rows,hand,2,4)
    press(b,steel,rows,hand,4,5)
    press(b,black,rows,hand,5,6)
    press(b,b.ink,rows,hand,6,10)
    press(b,iron,rows,hand,10)
  }else{
    // The shoes and contact strip hide the lower return in traffic.
    for(const row of rows){
      const contour=[0,2,3,5,6,8,9,12,0].map(j=>row[j])
      row.splice(0,row.length,...contour)
    }
    press(b,iron,rows,hand,0,1)
    press(b,b.ink,rows,hand,1,3)
    press(b,black,rows,hand,3,4)
    press(b,b.ink,rows,hand,4,6)
    press(b,iron,rows,hand,6)
  }
  for(const i of [0,rows.length-1]){
    const row=rows[i],a:V=[s*1.029,.603,row[0][2]]
    for(let k=1;k<row.length;k++)b.t.face([a,row[k-1],row[k]],iron,[0,0,i?q:-q])
  }
  // Independent bottom brush, terminating inside the keeper.
  b.t.box(black,[s*1.063,.305,q*.403],[.032,.035,.715])
  b.t.box(edge,[s*1.063,.901,q*.417],[.009,.009,.733])
}

function sliding(b:Car,s:number) {
  const {t,fine,mid}=b
  const x=(d:number)=>s*(b.half-d)
  cheek(b,s,1.054,black,[[-.886,.296],[-.786,.196],[.786,.196],[.886,.296],[.886,.964],[-.886,.964]],.112,.011)
  threshold(b,s)
  for(const q of sides){
    const pos=(z:number,h:number,d:number):V=>[x(d),h,q*z]
    // Glazed sliding leaves. Stiffening frame aligns to the real
    // pillars above the kick panel. Tall stalks guard the push buttons.
    leaf(b,s,q)
    hem(b,iron,[pos(.821,.296,.064),pos(.821,.939,.064),pos(.845,2.246,.149)],.058,.067)
    doorShoe(b,s,q)
    if(mid) {
      request(b,s,q)
      access(b,s,q)
      // Tangential roller shoes run behind the pressure seal under the
      // header. Passengers can see both the warning edge and call reader.
      t.beam(orange,pos(.054,.311,.041),pos(.054,.847,.041),.016,.013)
      t.box(panel,pos(.473,2.299,.046),[.047,.094,.484],.016)
      if(fine) {
        for(const z of [.304,.648]) {
          t.pipe(black,pos(z,2.31,.056),pos(z,2.31,.018),.029,12)
          t.pipe(edge,pos(z,2.31,.023),pos(z,2.31,.012),.012,6)
        }
      }
      t.beam(edge,pos(.062,.959,.095),pos(.062,1.923,.14),.041,.039)
    }
  }
  if(mid) {
    t.box(black,[x(.044),.595,0],[.049,.683,.069],.014)
    t.box(iron,[x(.113),2.272,0],[.142,.126,2.088],.023)
    t.box(white,[x(.048),2.232,0],[.029,.024,1.749],.009)
    t.beam(black,[x(.049),2.209,-.912],[x(.049),2.209,.912],.029,.028,.006)
  }
}

function roof(b:Car) {
  const {t,fine,mid}=b
  // Two independent traction cabinets over the axles, leaving a
  // sunken central trough for coolers and service access.
  for(const s of sides) {
    const z=s*1.202
    roll(b,b.ink,[
      [z-.807,.561,.047,.031,0,2.347],[z-.58,.729,.136,.081,0,2.412],
      [z+.56,.729,.136,.081,0,2.412],[z+.761,.579,.069,.041,0,2.363],
    ],true)
    heatPump(b,z)
    if(!mid)continue
    for(const q of sides) {
      const x=q*.704
      t.box(black,[x,2.42,z],[.059,.133,.98],.018)
      const rows=fine?6:3
      for(let j=0;j<rows;j++) {
        const u=z-.373+j*.746/(rows-1)
        t.beam(steel,[x+q*.019,2.378,u],[x+q*.036,2.461,u+.047],.044,.022,.004)
      }
    }
    hem(b,edge,[[s*.787,2.311,-1.709],[s*.813,2.419,-1.573],[s*.813,2.419,1.509],[s*.78,2.297,1.63]],.053,.066)
    if(fine) for(const z of [-1.273,-.237,.338,1.238])
      t.box(ceramic,[s*.808,2.386,z],[.089,.143,.092],.018)
  }
}

// Close the daylight gap above the low traction deck. Follow the
// liner chords exactly, with a shallow inward draw into the spindle
// box. Everything here lies inboard of the steering envelope.
function innerArch(b:Car,s:number){
  const x=s*(b.track-b.halfTyre-.53*b.r)
  const radius=tramFrame.arch,n=b.fine?32:b.mid?16:10
  for(const z of b.axles){
    const hub:V=[x-s*.027,b.r-.01,z]
    let a:V=[x,b.r,z-radius]
    for(let i=1;i<=n;i++){
      const t=Math.PI*i/n
      const c:V=[x,b.r+radius*Math.sin(t),z-radius*Math.cos(t)]
      if(Math.max(a[1],c[1])>.447)b.t.face([a,c,hub],black,[s,0,0])
      a=c
    }
  }
}

export function tram(b:Car) {
  monocoque(b,tramFrame)
  glasshouse(b,tramFrame,posts)
  salon(b)
  for(const s of sides) {
    innerArch(b,s)
    kadoOptics(b,s)
    sliding(b,s)
    stack(b,s)
    shuttleSill(b,s)
  }
  cab(b)
  headsign(b)
  returnBank(b)
  roof(b)
  conduit(b)
  shuttleTrack(b)
}
