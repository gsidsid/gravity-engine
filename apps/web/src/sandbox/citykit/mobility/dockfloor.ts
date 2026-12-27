// Three ways to provide a 89 mm high contact plane. Bolted granite and
// pultruded guides on slopes, floating thermal pan on the ice, open rail
// beds and a separate timber bridge where sand must escape underneath.
import { type V,type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair } from './coachwork.ts'
import { cast,clock,dark,die,gun,mix,nickel,oxide,
  rect,rivet,screw,shade,steel,top } from './machining.ts'
import { fretting,rand } from './yardwear.ts'

const basalt=metal.grit(0x53534d),grit=metal.grit(0x65625b),scale=metal.grit(0x483b31)
const mill=metal.carbon(0x393e40),oxideSkin=metal.satin(0x6e5541)

// In each bay the rubber runs over two narrow, flush, replaceable strips.
// No bolt or drain cover may rise above the bottom tangent of either tyre.
function track(a:Yard,x:number) {
  const {g,m,fine,ice,dust}=a
  for(const s of pair) {
    const tire=x+s*.078,u=x+s*.157
    g.box(ice?m.inlay:dust?oxideSkin:gun,[tire,.08,.128],[.111,.018,.803],fine?.004:0)
    if(fine) {
      const noise=rand(s+100*x+356)
      for(let j=0;j<19;j++) {
        const z=-.248+j*.041
        for(const k of pair) {
          const c:V=[tire+k*(.043+noise()*.002),.088,z+noise()*.003]
          g.box(j%3?shade:steel,c,[.003,.003,.022],0,clock(top,.04*k))
        }
      }
    }
    // Lateral capture section. The entry approach flares at the ramp.
    const body=dust?m.trim:ice?m.frame:mill
    if(dust) {
      g.pipe(steel,[u,.114,-.34],[u,.114,.442],.016,fine?16:6)
      a.tube(nickel,[[u,.082,.39],[u,.116,.423],[u,.116,.471],[u+s*.028,.068,.557]],.012,.018)
      for(let j=0;j<5;j++){
        const z=.394-.171*j
        g.beam(oxideSkin,[u+s*.054,.054,z],[u,.114,z],.029,.026,fine?.004:0)
        if(fine)g.band(gun,[u,.114,z],-.014,.014,.021,.014,.001,12,nose)
      }
    } else {
      g.loft(body,[[-.375,.023,.028,.006,0,.098],[.395,.022,.028,.009,0,.098],
        [.466,.022,.025,.007,s*.011,.099],[.563,.024,.016,.004,s*.044,.073]], [u,0,0],nose)
      if(fine)g.beam(nickel,[u,.124,-.318],[u,.124,.394],.006,.012,.001)
      if(ice) {
        g.pipe(m.accent,[u-s*.021,.103,-.361],[u-s*.021,.103,.449],.009,fine?12:6)
        if(fine)for(let j=0;j<10;j++)
          g.band(steel,[u-s*.021,.103,j*.078-.292],-.005,.005,.012,.008,.001,10,nose)
      }
    }
    if(fine) for(let j=0;j<4;j++) {
      const z=-.246+.188*j
      screw(a,[u,dust?.13:.126,z],top,.013)
    }
  }
  g.loft(dust?scale:steel,[[.518,.138,.012,.003,0,.073],[.535,.155,.013,.004,0,.076],
    [.737,.217,.006,.002,0,.007]], [x,0,0],nose)
  if(fine)for(const s of pair){
    const u=x+s*.141
    g.beam(cast,[u,.085,.536],[u+s*.049,.015,.728],.009,.026,.002)
  }
}

function drain(a:Yard,p:V,n:number,w:number,frame:Coating=cast) {
  const {g,fine}=a
  const [x,y,z]=p
  g.box(shade,[x,y-.008,z],[w,.02,n*.029])
  if(!fine)return
  for(let i=0;i<n;i++){
    const u=z+(i-(n-1)*.5)*.029
    g.box(i%7?frame:mix(frame,scale,.48),[x,y,u],[w+.005,.014,.012],.001)
  }
  for(const s of pair)g.box(steel,[x+s*w*.448,y+.004,z],[.009,.016,.029*n+.005],.001)
}

function slab(a:Yard) {
  const {g,fine,m}=a
  g.loft(basalt,[[-.74,.849,.027,.01,0,.027],[-.624,.9,.026,.009,0,.026],
    [.498,.9,.026,.007,0,.026],[.678,.83,.006,.003,0,.006]], [0,0,0],nose)
  g.box(dark,[0,.051,.034],[1.761,.024,.959],fine?.008:0)
  g.box(steel,[0,.071,-.544],[1.713,.051,.299],fine?.006:0)
  const blocks=[[-.795,.166],[-.455,.501],[-.195,.01],[0,.368],[.193,.009],[.455,.501],[.796,.164]]
  for(const [x,w] of blocks) {
    for(const s of pair) {
      const z=.038+s*.242
      g.box(w<.011?cast:x===0?grit:basalt,[x,.065,z],[w,.027,.478],fine?.004:0)
      if(fine&&w>.1){
        for(const k of pair)rivet(a,[x+k*w*.37,.0785,z+s*.188],top,.008)
        fretting(a,[x,.0785,z-s*.181],top,w*.63,.013,9,s*13+x*512)
      }
    }
  }
  for(const s of pair) {
    drain(a,[s*.791,.081,.058],19,.095)
    const x=.671*s
    g.box(m.tread,[x,.078,.075],[.058,.01,.707],.002)
    if(fine)for(let j=0;j<6;j++) {
      const z=.345-.101*j
      g.beam(j===4?oxide:m.trim,[x-.021,.083,z+.021],[x+.021,.083,z-.019],.003,.016)
    }
    g.beam(mill,[.752*s,.025,.519],[.804*s,.026,.59],.036,.109,.005)
  }
  drain(a,[0,.078,-.152],10,.211)
  if(fine){
    die(a,gun,[0,.084,.297],top,rect(.231,.231),.018,.022,3)
    for(let j=0;j<3;j++) for(const s of pair) {
      const z=.4-.076*j
      g.beam(j===0?m.accent:nickel,[s*.076,.084,z],[s*.008,.084,z-.042],.003,.024)
    }
  }
}

function heater(a:Yard) {
  const {g,m,fine}=a
  // Five sill beams separate the electrical tray from the frozen sidewalk.
  for(const x of [-.795,-.45,0,.45,.795]){
    g.loft(m.frame,[[-.717,.054,.022,.006,0,.022],[-.56,.061,.022,.006,0,.022],
      [.379,.059,.021,.004,0,.021],[.549,.044,.016,.003,0,.027]],[x,0,0],nose)
  }
  g.loft(gun,[[-.719,.808,.016,.007,0,.05],[-.562,.896,.026,.01,0,.052],
    [.474,.891,.026,.008,0,.052],[.581,.794,.013,.005,0,.043]],[0,0,0],nose)
  drain(a,[0,.079,.135],23,.18)
  g.box(m.inlay,[0,.077,-.529],[1.672,.065,.241],fine?.015:0)
  for(const s of pair) {
    const x=s*.724
    g.box(m.panel,[x,.09,.062],[.16,.03,.83],fine?.009:0)
    g.box(m.frame,[s*.195,.087,.054],[.132,.032,.848],fine?.007:0)
    a.tube(nickel,[[x+.041,.109,-.356],[x+.041,.102,.439],
      [x-.041,.102,.439],[x-.041,.107,-.356]],.01,.032)
    if(fine)for(let j=0;j<15;j++){
      const z=-.259+j*.045
      g.box(j%5===1?m.accent:cast,[s*.182,.105,z],[.104,.008,.012],.001)
      g.box(steel,[x,.104,z+.004],[.116,.009,.019],.001)
    }
  }
}

function sleepers(a:Yard) {
  const {g,fine,m}=a
  const n=rand(946)
  for(const z of [-.56,-.285,.116,.484]){
    g.box(mill,[0,.02,z],[1.776,.04,.083],fine?.005:0)
    if(fine)for(const s of pair){
      g.pipe(steel,[s*.845,.036,z],[s*.845,.051,z],.027,12)
      screw(a,[s*.845,.051,z],top,.022)
    }
  }
  g.box(scale,[0,.058,-.536],[1.656,.084,.267],fine?.012:0)
  // Open framing and slat gaps continue all the way through the platform.
  for(const s of pair) {
    for(const d of pair){
      const x=s*.455+d*.127
      g.box(forged,[x,.046,-.044],[.106,.047,1.161],fine?.005:0)
    }
    for(let j=0;j<6;j++) {
      const x=s*(.652+.036*j)
      g.box(j%2?oxideSkin:scale,[x,.06,-.021],[.027,.053,1.107],fine?.003:0)
    }
    for(let j=0;j<(fine?13:4);j++){
      const z=-.2465+j*(fine?.063:.238)
      g.box(j%3===0?steel:cast,[s*.202,.051,z],[.187,.038,fine?.038:.133],fine?.004:0)
    }
    const x=s*.412
    g.box(m.frame,[x,.054,.014],[.042,.038,1.021],.002)
  }
  for(const s of pair)g.box(forged,[s*.086,.026,.069],[.029,.032,.906],fine?.004:0)
  for(let j=0;j<11;j++){
    const z=-.276+j*.076
    const stock=mix(scale,m.trim,n()*.46)
    g.box(stock,[0,.061,z],[.258+n()*.019,.054,.062],fine?.004:0)
    if(fine)for(const s of pair)rivet(a,[s*.103,.088,z],top,.007)
    fretting(a,[0,.088,z+.014],top,.133,.007,5,301+j)
  }
}
const forged=metal.satin(0x594d41)

export function dockfloor(a:Yard) {
  if(a.ice)heater(a)
  else if(a.dust)sleepers(a)
  else slab(a)
  if(a.dust)a.g.pipe(gun,[0,0,-.508],[0,.044,-.508],.009,a.fine?14:6)
  a.g.band(steel,[0,0,-.508],.023,.118,.047,0,.003,a.fine?16:8,top)
  for(const s of pair)track(a,s*.455)
}
