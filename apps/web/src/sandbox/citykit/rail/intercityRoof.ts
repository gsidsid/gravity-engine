import { type Rig, signs } from '../../motorpool/shop'
import { metal } from '../../port/metalwork'
import { Y, X, Z } from '../../vessel/geometry'
import { channel, rail, grate, soot } from './expressFixtures'
import { type Enamel, pressing } from './intercity'

const bright=metal.turned(0x858c8e),dark=metal.carbon(0x23292f)
const lag=metal.elastic(0x354039), pottery=metal.ceramic(0x9eaea9)

// The power decks are below 4.843 m throughout, including insulated
// collars. Two axial extractors face the wet route. Ice encloses the
// same equipment in a pressure-rated lapped cover.
function wet(r:Rig,z:number,s:number){
  const t=r.g.g,n=r.near?26:12
  for(const q of signs){
    const u=z+q*.869
    const x=s*.459
    t.pipe(dark,[x,4.59,u],[x,4.693,u],.777,n)
    t.turn(rail,[x,4.636,u],[
      [.009,.754],[.127,.754],[.166,.715],[.166,.631],[.136,.605],[.031,.605],
    ],n,[Y,Z,X])
    t.pipe(bright,[x,4.681,u],[x,4.774,u],.154,n)
    const m=r.near?4:2
    for(let j=-m;j<=m;j++) {
      const d=j*.521/m,w=2*Math.sqrt(.703*.703-d*d)
      t.box(soot,[x,4.802,u+d],[w,.057,.041])
    }
    if(!r.near)continue
    t.box(rail,[x,4.751,u],[.063,.059,1.358])
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,u0=Math.cos(a),v0=Math.sin(a)
      t.loft(bright,[
        [.119,.018,.045,.008,0,-.019],
        [.419,.022,.114,.009,0,.036],[.558,.017,.086,.009,0,.106],
      ],[x,4.718,u],[[u0,0,v0],Y,[-v0,0,u0]])
    }
  }
  const x=-.863*s
  t.box(dark,[x,4.669,z],[.861,.123,3.334])
  t.box(grate,[x,4.739,z],[.741,.067,3.202])
  for(const q of signs) {
    t.box(bright,[x+q*.393,4.748,z],[.057,.082,3.366])
    if(r.near)for(let j=0;j<5;j++)
      t.box(soot,[x,4.77,z+.153*q+j*q*.297],[.778,.063,.074])
  }
}

function polar(r:Rig,z:number,s:number){
  const t=r.g.g
  for(const q of signs){
    const u=z+q*.911
    t.box(dark,[0,4.665,u],[2.917,.161,1.73])
    t.box(pottery,[0,4.735,u],[2.824,.142,1.614])
    t.box(rail,[0,4.804,u+.623*s],[2.692,.051,.067])
    t.box(lag,[0,4.767,u-.512*s],[2.66,.114,.303])
    if(!r.near)continue
    for(const k of signs) {
      const x=k*1.179
      t.box(soot,[x,4.801,u],[.079,.083,.656])
      t.pipe(bright,[x,4.762,u-.349],[x,4.834,u-.349],.051,8)
    }
  }
}

// Separate split covers, service passage and a square return at the
// crossover. Keep every fastener below the older vent plane.
export function trunkRoof(r:Rig,l:Enamel){
  const t=r.g.g,ice=r.frost
  const skin=metal.ceramic(l.cream),trim=metal.enamel(l.paint)
  const line=metal.enamel(l.line)
  for(const s of signs){
    const z=s*5.189
    pressing(r,skin,[
      [z-2.296,0,4.173,4.516,1.477,.094],[z-1.97,0,4.164,4.611,1.681,.137],
      [z+1.972,0,4.164,4.611,1.681,.137],[z+2.294,0,4.173,4.517,1.477,.094],
    ])
    t.box(rail,[0,4.577,z],[3.014,.122,3.836])
    if(ice)polar(r,z,s)
    else wet(r,z,s)
    const x=s*1.518
    t.pipe(ice?lag:rail,[x,4.546,-3.462],[x,4.546,3.461],ice?.155:.119,r.near?16:8)
    t.box(dark,[0,4.439,s*1.379],[2.533,.221,2.544])
    t.box(trim,[0,4.557,s*1.382],[2.421,.119,2.47])
    t.box(line,[0,4.601,s*.368],[2.293,.063,.141])
    if(!r.near)continue
    channel({t},rail,[s*1.97,4.411,.006],[s,0,0],14.872,.154,.229,.029)
    for(const u of [-5.189,0,5.189]){
      t.box(soot,[s*1.95,4.371,u],[.267,.122,.143])
      t.box(bright,[s*2.151,4.396,u],[.149,.162,.119])
    }
    for(const q of signs) {
      const u=q*1.764
      t.turn(rail,[x,4.546,u],[
        [-.171,.094],[-.171,.18],[-.104,.18],[-.093,.169],
        [.093,.169],[.104,.18],[.171,.18],[.171,.094],
      ],14,[Z,X,Y])
      const lamp=s*1.201
      t.box(rail,[q*.664,4.609,lamp],[.969,.033,.27])
      t.box(grate,[q*.667,4.629,lamp],[.883,.039,.218])
      t.box(soot,[q*1.124,4.575,s*2.215],[.153,.169,.247])
      t.pipe(bright,[q*1.124,4.624,s*2.215],[q*1.124,4.682,s*2.215],.032,6)
    }
    t.box(dark,[0,4.606,z-s*1.773],[2.64,.084,.083])
  }
}
