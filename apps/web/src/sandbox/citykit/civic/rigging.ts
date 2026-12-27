import { metal, milled, press } from '../../port/metalwork'
import { add, along, type Axes, type V, mul, roll, unit, X, Y } from '../../vessel/geometry'
import { type Job, signs } from './fabrication.ts'
import {
  blackened, bolt, cable, chalk, cord, fastener, felt, quartz, rubber, stamp, zinc,
} from './joinery.ts'

const anodized=metal.satin(0x3c4447)
const powder=metal.carbon(0x202629)
const grille=metal.grit(0x30363a)
const redLamp=metal.optic(0xff7852)

// A tilting light hangs from a captive yoke. Its connector and strain relief
// follow the actual optical axis rather than pointing through the back plate.
export function lantern({g,m,w,fine}:Job,x:number,turn:number,house:boolean) {
  const pivot:V=[x,2.75,-.742]
  const direction=unit([turn,house?-.57:-.511,house?.832:-.825])
  const alongAxis=(a:number)=>add(pivot,mul(direction,a))
  const axes=along(pivot,alongAxis(1))
  const hue=house?m.glow:quartz
  g.pipe(zinc,[x,2.881,-.742],[x,3.015,-.742],.037,7)
  g.box(anodized,[x,2.887,pivot[2]],[.337,.039,.043],fine?.008:0)
  for(const s of signs) {
    const z=pivot[2]
    const p:V=[x+.162*s,pivot[1],z]
    g.beam(anodized,p,[p[0],2.887,z],.064,.02)
    g.pipe(fine?m.trim:anodized,add(p,[-.07*s,0,0]),add(p,[.03*s,0,0]),.039,7)
  }
  if (fine) {
    g.turn(powder,pivot,[
      [-.177,0],[-.177,.082],[-.163,.112],[-.142,.127],[.076,.127],[.106,.138],
      [.189,.138],[.213,.128],[.213,.104],[.169,.103],
    ],14,axes)
    g.turn(zinc,pivot,[[.172,.132],[.184,.145],[.216,.145],[.224,.133],[.224,.108],[.19,.102]],16,axes)
    g.turn(hue,pivot,[[.189,.107],[.213,.072],[.216,0]],15,axes)
    for(let j=0;j<4;j++) {
      const d=-.122+j*.034
      g.band(j===3?m.trim:anodized,pivot,d,d+.016,.136,.121,0,12,axes)
    }
    g.band(zinc,pivot,-.207,-.161,.041,.021,.004,10,axes)
    const plug=alongAxis(-.196)
    cord(g,cable,plug,add(plug,[.129,-.063,.074]),[x+.279,2.932,-.53],[x+.167,2.986,-.737],.012,10)
    for(const s of signs) {
      g.pipe(bolt,[x+.167*s,2.749,-.742],[x+.211*s,2.749,-.742],.022,6)
      const at=(depth:number,a:number,b:number)=>
        add(alongAxis(depth),add(mul(axes[1],a),mul(axes[2],b)))
      const hold=at(.213,s*.131,0)
      // Cut-off flaps pivot in the hinge cast into the outer lens ring.
      g.pipe(anodized,at(.213,s*.131,-.073),at(.213,s*.131,.073),.014,7)
      g.beam(powder,hold,at(.318,s*.196,0),.012,.136)
    }
  } else {
    g.pipe(powder,alongAxis(-.171),alongAxis(.201),.113,8,.134)
    g.pipe(hue,alongAxis(.196),alongAxis(.219),.111,8)
  }
  w.lamp(alongAxis(.248),hue[0],house?.649:1.068,-.831)
}

export function lineArray({g,m,fine}:Job,s:number) {
  const x=s*2.893
  g.box(blackened,[x,2.989,-.936],[.598,.113,.491],.024)
  for(const d of signs) {
    const u=x+d*.216
    g.beam(zinc,[u,2.932,-1.061],[u,3.178,-.891],.061,.049)
    g.beam(anodized,[u,2.989,-1.093],[u,1.979,-1.281],.072,.042)
  }
  for(let i=0;i<3;i++) {
    const rotation=roll(.039+i*.123)
    const axes:Axes=[rotation[2],rotation[0],rotation[1]]
    const origin:V=[x,2.757-i*.34,-1.018-.071*i]
    const point=(u:number,v:number,w:number)=>add(origin,add([u,0,0],add(mul(axes[2],v),mul(axes[0],w))))
    g.loft(powder,[[-.192,.236,.134,.029],[.113,.301,.153,.036],[.192,.299,.138,.026]],origin,axes)
    g.box(anodized,point(0,0,.189),[.557,.243,.028],0,rotation)
    for (const side of signs) {
      const u=side*.139
      const centre=point(u,0,0)
      g.pipe(felt,point(u,0,.192),point(u,0,.229),.102,fine?12:7)
      if(fine) {
        g.turn(zinc,centre,[[.201,.098],[.205,.107],[.22,.107],[.235,.097],[.235,.081]],12,axes)
        g.turn(rubber,centre,[[.228,.091],[.233,.074],[.251,.047],[.252,0]],12,axes)
        // A perforated guard fixed to the cabinet, independent of the cone.
        for(let k=-3;k<=3;k++)g.box(grille,point(u+k*.026,0,.258),[.01,.204,.011],0,rotation)
        for(const d of signs)g.box(anodized,point(u,d*.103,.229),[.207,.016,.077],0,rotation)
        const ear=point(side*.271,0,-.049)
        g.pipe(blackened,add(ear,[-.041*side,0,0]),add(ear,[.046*side,0,0]),.059,9)
        g.pipe(bolt,add(ear,[.043*side,0,0]),add(ear,[.051*side,0,0]),.029,6)
      }
    }
    g.box(i===2?m.signal:m.trim,point(0,-.081,.219),[.027,.034,.047],0,rotation)
  }
  if(fine) {
    const p=(h:number,d:number):V=>[x+s*.211,h,d]
    cord(g,cable,p(2.728,-1.173),p(2.907,-1.693),p(3.196,-1.033),p(3.201,-.903),.018,12)
    cord(g,cable,p(2.722,-1.191),p(2.416,-1.678),p(2.28,-1.543),p(2.021,-1.248),.011,10)
  }
}

function gantry(job:Job) {
  const {g,m,fine}=job
  const width=6.748
  const nodes:V[]=[[0,3.209,-.569],[0,3.209,-.899],[0,2.986,-.742]]
  for (const [,y,z] of nodes) g.pipe(zinc,[-width/2,y,z],[width/2,y,z],.027,fine?9:6)
  for (let j=0;j<(fine?18:9);j++) {
    const step=width/(fine?18:9), x=-width*.5+j*step
    for(let k=0;k<2;k++) {
      const a=add(nodes[k],[x,0,0]),b=add(nodes[2],[x+.5*step,0,0])
      g.pipe(blackened,a,b,.0165,6)
      g.pipe(blackened,b,add(a,[step,0,0]),.014,6)
    }
    if(fine&&j%2===0)
      g.pipe(m.trim,add(nodes[0],[x,0,0]),add(nodes[1],[x+.282,0,0]),.014,6)
  }
  for(const x of [-3.334,0,3.334]) {
    g.box(blackened,[x,3.274,-.758],[.117,.213,.459])
    for(const [,y,z] of nodes)
      g.pipe(m.trim,[x-.081,y,z],[x+.081,y,z],.044,8)
    g.box(anodized,[x,3.111,-.741],[.116,.261,.123])
  }
  if(fine) {
    // The loom is captured above the upper chord. Soft service loops feed
    // the four floor specials between the two outward house lights.
    g.pipe(cable,[-3.352,3.251,-.579],[3.352,3.251,-.579],.029,8)
    for(let i=-5;i<=5;i++) {
      const x=i*.581
      g.box(zinc,[x,3.228,-.574],[.028,.107,.085])
    }
  }
  const units=[[-2.246,.189,0],[-1.639,.013,1],[-.724,.161,0],[.726,-.164,0],[1.64,-.024,1],[2.24,-.21,0]]
  for(const [x,turn,h] of units)lantern(job,x,turn,!!h)
}

function programme({g,m,fine,ice,dry}:Job) {
  // A folded cassette and a stepped bronze return keep the image plane
  // behind a hood. Two punched rails carry the weight into the back wall.
  for(const x of [-1.624,0,1.624]) {
    g.box(zinc,[x,2.038,-3.528],[.122,.788,.478])
    if(fine)for(const s of signs)
      g.box(m.frame,[x,2.038+s*.359,-3.442],[.159,.077,.309])
  }
  const centre:V=[0,2.036,-3.191]
  if(fine) {
    milled(g,anodized,centre,3.82,1.172,.217,.129,.031,4)
    press(g,m.trim,centre,[
      [.091,3.742,1.088,.119],[.119,3.716,1.061,.097],[.124,3.637,.985,.077],
      [.113,3.579,.926,.067,blackened],[.094,3.568,.901,.064],
    ],4)
  } else g.box(anodized,centre,[3.82,1.172,.227],.049)
  const glass=metal.glass(ice?0x152a2f:dry?0x272329:0x192827)
  g.box(glass,[0,2.036,-3.085],[3.58,.928,.025])
  g.box(m.panel,[0,2.621,-3.142],[3.723,.043,.389],fine?.015:0)
  g.box(m.glow,[0,2.598,-3.013],[3.597,.021,.043])
  // The rack code identifies each venue. A channel meter and time bar belong to
  // the active output rack. Meter cells are stacked, with no shared faces.
  stamp(g,ice?'C12':dry?'B12':'A12',[-1.035,2.089,-3.073],.423,chalk,X,Y,.007)
  const bar=(x:number,y:number,w:number,h:number,p:typeof m.trim)=>
    g.box(p,[x,y,-3.07],[w,h,.009])
  bar(-1.472,1.753,.216,.056,m.accent)
  bar(-.999,1.759,.523,.024,m.glow)
  if(fine) {
    stamp(g,'B12',[-.596,1.759,-3.073],.065,m.trim,X,Y,.006)
    for(let i=0;i<17;i++)bar(-.197+i*.105,1.792,.004,i%4===0?.066:.028,zinc)
    for(const s of signs)for(const d of signs)
      fastener(g,[s*1.721,2.036+d*.495,-3.068],.017)
  }
  for(let j=0;j<19;j++) {
    const count=Math.floor(2+6*Math.abs(Math.sin(1.042*j+.383)*Math.cos(j*.189)))
    const x=-.198+j*.093
    if(fine)for(let k=0;k<count;k++)
      bar(x,1.909+.062*k,.069,.049,k===6?redLamp:k===5?m.glow:k===count-1?m.signal:m.trim)
    else bar(x,1.904+count*.029,.064,count*.057,count===7?m.glow:m.trim)
  }
  bar(.633,1.694,1.789,.021,zinc)
  bar(.268,1.717,1.062,.014,m.signal)
  g.box(m.accent,[.799,1.711,-3.061],[.031,.057,.017])
}

export function rig(job:Job) {
  gantry(job)
  for(const s of signs)lineArray(job,s)
  programme(job)
}
