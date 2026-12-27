import { type V, type Axes, type Coating, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, pair, nose, tail, wire } from './coachwork.ts'
import {
  back, burnish, cast, charcoal, code, dark, die, gun, ivory, leather,
  mix, nickel, oxide, rect, rivet, screw, shade, shell, side, sienna, steel, top,
} from './machining.ts'

const fore: Axes=[X,Y,Z]
const olive=metal.cord(0x3e493f)
const tape=metal.cord(0x393730), ceramic=metal.ceramic(0xc8c5b0)

function shoe(a:Yard) {
  const {g,m}=a
  // Two rails meet a common yoke. The screw tensions the split ahead of
  // the forward-facing cable feed, clear of the deflector at either side.
  const stem:V=[0,.779,-.114]
  const path:[number,number][]=[[-.189,-.042],[-.157,-.079],[.157,-.079],[.189,-.042],
    [.189,.041],[.152,.089],[-.152,.089],[-.189,.041]]
  die(a,gun,stem,top,path,.035,.019,4)
  die(a,m.panel,[0,.795,-.114],top,rect(.363,.139),.022,.029,5)
  g.turn(steel,stem,[[.01,.044],[.021,.065],[.028,.065],[.03,.052],[.031,.03]],28,top)
  g.turn(burnish,stem,[[.023,0],[.023,.037],[.06,.037],[.065,.031],[.065,0]],24,top)
  g.band(dark,stem,.049,.058,.043,.034,.002,20,top)
  for(const s of pair) {
    const x=s*.084
    for(const d of pair)screw(a,[x,.795,-.114+d*.042],top,.013)
    g.pipe(m.trim,[s*.053,.834,-.114],[s*.053,.855,-.114],.027,14)
    g.beam(cast,[s*.039,.847,-.114],[s*.053,.855,-.205],.026,.023,.005)
    g.beam(nickel,[s*.039,.847,-.114],[s*.038,.857,-.002],.018,.023,.004)
  }
  g.band(shade,stem,.06,.079,.062,0,.003,20,top)
  g.pipe(nickel,[-.078,.847,-.114],[.078,.847,-.114],.017,14)
  for(const s of pair)screw(a,[s*.078,.847,-.114],side(s),.023)
}

function upholstery(a:Yard,p:V,style:Coating) {
  // Front and rear radii follow the changes in foam thickness. The welt is
  // an actual rounded strip around the perimeter, with a rolled end binding.
  const {g}=a
  shell(a,gun,p,nose,[
    [-.159,.051,.01,0,.013,.65],[-.145,.125,.018,0,.009,.73],
    [-.11,.151,.02,0,.003,.72],[-.044,.135,.021,0,-.003,.72],
    [.037,.097,.019,0,-.002,.69],[.126,.053,.013,0,.01,.8],[.181,.027,.008,0,.016,.9],
  ],32)
  shell(a,style,p,nose,[
    [-.166,.048,.009,0,.044],[-.161,.097,.021,0,.044,.76],
    [-.146,.142,.03,0,.042,.7],[-.119,.161,.036,0,.038,.7],
    [-.089,.159,.039,0,.034,.67],[-.04,.135,.035,0,.028,.69],
    [.013,.106,.034,0,.026,.75],[.067,.072,.029,0,.031,.79],
    [.137,.056,.025,0,.031,.81],[.173,.049,.022,0,.03,.85],[.194,.034,.015,0,.031,.93],
    [.199,.013,.008,0,.032],
  ],36)
  const [x,y,z]=p
  const hem:Coating=mix(sienna,ivory,.18)
  for (const s of pair) {
    const points:V[]=[
      [x+s*.028,y+.032,z-.162],[x+s*.091,y+.032,z-.162],[x+s*.143,y+.031,z-.143],
      [x+s*.16,y+.027,z-.117],[x+s*.158,y+.027,z-.091],
      [x+s*.134,y+.021,z-.041],[x+s*.105,y+.021,z+.012],
      [x+s*.071,y+.024,z+.067],[x+s*.055,y+.025,z+.139],[x+s*.049,y+.026,z+.17],
      [x+s*.034,y+.028,z+.193],[x+s*.008,y+.028,z+.199],
    ]
    a.tube(hem,points,.0027,.012)
    // Short paired bar tacks follow the shoulder radius. The stitches are
    // anchored along the piping itself, including the transition to the nose.
    for(let i=1;i<points.length;i++) {
      const [px,py,pz]=points[i-1], [qx,qy,qz]=points[i]
      const count=Math.floor(Math.hypot(px-qx,py-qy,pz-qz)/.014)
      for(let j=0;j<count;j++) {
        const t=(j+.41)/count
        const pt:V=[px+(qx-px)*t+s*.001,py+(qy-py)*t,pz+(qz-pz)*t]
        g.beam(charcoal,[pt[0],pt[1]-.003,pt[2]-.001],[pt[0],pt[1]+.003,pt[2]+.001],.0019,.0018)
      }
    }
  }
  g.box(oxide,[x,y+.034,z-.166],[.036,.014,.005],.0016)
  g.box(ceramic,[x+.006,y+.034,z-.169],[.012,.004,.002])
}

// Soft rear roll on a separate rack. The retaining straps compress recessed
// waist sections, the release buckles are accessible above the tail light.
function pack(a:Yard) {
  const {g,m,tube}=a
  const c:V=[0,.756,-.328]
  const fabric=olive
  for(const s of pair) {
    const x=s*.116
    tube(cast,[[x,.777,-.163],[x,.704,-.291],[x,.704,-.382],[x,.741,-.389]],.012,.032)
    g.pipe(nickel,[x,.706,-.314],[x,.58,-.339],.008,10)
  }
  for(const z of [-.301,-.366])
    g.pipe(m.trim,[-.125,.706,z],[.125,.706,z],.013,14)
  shell(a,fabric,c,fore,[
    [-.157,.039,.052,0,0,.73],[-.149,.057,.065,0,.002,.75],
    [-.126,.059,.067,0,.001,.69],[-.114,.057,.066,0,.001,.63],
    [-.094,.054,.062,0,0,.63],[-.079,.054,.062,0,0,.66],
    [-.056,.063,.068,0,-.002,.74],[.031,.061,.069,0,-.001,.72],
    [.065,.059,.066,0,.002,.7],[.082,.054,.062,0,0,.65],
    [.097,.054,.062,0,0,.65],[.119,.058,.067,0,.001,.7],
    [.141,.057,.066,0,.002,.71],[.159,.046,.058,0,.003,.76],
  ],24)
  for(const s of pair) {
    const x=s*.089
    const strap:V[]=[[x,.694,-.35],[x,.704,-.395],[x,.803,-.395],
      [x,.817,-.366],[x,.817,-.276],[x,.693,-.268],[x,.694,-.35]]
    for(let i=1;i<strap.length;i++)
      g.beam(tape,strap[i-1],strap[i],.008,.022+(i%2)*.0007)
    const lip:V=[x,.762,-.403]
    die(a,dark,lip,back,rect(.035,.05),.014,.006,2)
    die(a,cast,[x,.766,-.408],back,rect(.028,.029),.007,.004,2)
    g.box(s<0?oxide:m.trim,[x,.764,-.408],[.013,.014,.004])
    g.band(mix(fabric,gun,.31),c,s*.156-.005,s*.156+.005,.048,.039,.002,16)
    // Cap the drawcord in its end pocket.
    g.pipe(wire,[s*.15,.756,-.33],[s*.171,.756,-.33],.011,12)
    g.pipe(m.trim,[s*.17,.756,-.33],[s*.176,.756,-.33],.012,10,.009)
  }
  die(a,leather,[0,.767,-.399],back,rect(.078,.039),.013,.004,2)
  code(a,[0,.767,-.399],back,'R31',.016,ceramic)
  for(const s of pair)rivet(a,[s*.031,.766,-.399],back,.0022,nickel)
}

function tailLamp(a:Yard) {
  const c:V=[0,.63,-.377]
  die(a,gun,c,back,rect(.224,.071),.042,.028,5)
  die(a,dark,[0,.63,-.38],back,rect(.191,.057),.009,.024,4)
  die(a,metal.glass(0x65231a),[0,.63,-.384],back,rect(.183,.048),.012,.02,4)
  for(let j=-6;j<=6;j++) {
    const center:V=[j*.0124,.63,-.385]
    a.g.box(j===0 ? ivory : tail,center,[.008,j%2===0?.024:.019,.004],.001)
  }
  for(const s of pair) {
    a.g.beam(cast,[s*.083,.64,-.33],[s*.119,.69,-.341],.019,.017,.003)
    screw(a,[s*.101,.63,-.377],back,.011)
  }
}

export function passenger(a:Yard) {
  shoe(a)
  upholstery(a,[0,.876,-.114],leather)
  pack(a)
  tailLamp(a)
}
