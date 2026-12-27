// The road terminal is installed at human scale, separately from the much
// larger variation in the pier cross-sections. Construction Z=0 is the
// back of the vestibule. The road joint is always 31 metres in front.
import { type Works, tile } from '../port/kit'
import { label, legend } from '../port/legends'
import { metal, milled, press, formedTube } from '../port/metalwork'
import type { PortTheme } from '../berths/reserve'
import { type V, type Coating } from '../vessel/geometry'
import { limbs, loom, seam, zinc, brass, cool, warm, skin, web, panel } from './section'

const front:V=[-1,0,0]
const yellow=metal.grit(0xc29c5c)
const stripe=metal.grit(0xe4d9bc)
const resin=metal.grit(0x737674)
const flags=metal.grit(0x807f77)
const rocker=metal.carbon(0x303b3d)

type Use = 'terminal'|'freight'|'shelter'
// The verge flares into a paved forecourt, with a wide turning apron
// beside the utility berth. Storm water is led away along the two outer
// kerbs. The course is continuous behind the raised wheelchair landing.
function court(g:Works,use:Use,close:boolean){
  const t=g.g
  for(const side of limbs){
    const work=side<0&&use!=='terminal'
    const porch=side>0&&use==='terminal'
    const outer=work?31.62:porch?30.18:use==='terminal'?26.381:23.51
    const rim:[number,number][]=[
      [-31,10.96],[-29.88,work?16.91:12.31],[-27.4,work?23.83:13.77],
      [-22.85,work?28.73:porch?26.92:16.33],[-18.87,outer],[-10.41,outer],[-4.76,outer+3.11],
      [-.17,outer+4.93]
    ]
    for(let i=1;i<rim.length;i++){
      const [a,w]=rim[i-1],[b,v]=rim[i]
      const strip=(lo:number,hi:number,h:number,m:Coating)=>{
        t.face([[(w+lo)*side,h,a],[(w+hi)*side,h,a],[(v+hi)*side,h,b],[(v+lo)*side,h,b]],m,[0,1,0])
      }
      t.face([[0,.048,a],[w*side,.048,a],[v*side,.048,b],[0,.048,b]],work?resin:flags,[0,1,0])
      strip(-.57,-.317,.053,seam)
      strip(-.317,-.298,.055,zinc)
      strip(-.292,0,.052,flags)
      t.face([[w*side,.048,a],[v*side,.048,b],[(v+.14)*side,-.066,b],[(w+.14)*side,-.066,a]],flags,[side,1,0])
      if(close){
        const n=Math.floor(Math.hypot(b-a,v-w)/.222)
        for(let j=0;j<n;j++){
          const k=(.067+(j+.5)*(b-a-.134)/n)/(b-a)
          const x=(w+(v-w)*k-.446)*side,z=a+(b-a)*k
          t.beam(loom,[x-.112*side,.057,z],[x+.119*side,.057,z],.01,.069)
        }
      }
    }
    if(work){
      // Transition to the parked tanker. The front axle can leave the
      // stand without crossing the high kerb of the raised sidewalk.
      const left:V[]=[[-26.9,.273,-19.22],[-26.9,.183,-21.68],[-26.07,.108,-23.84],[-24.16,.093,-25.66],[-21.24,.09,-26.93],[-17.46,.086,-27.54],[-5.8,.082,-27.54]]
      const right:V[]=[[-18.22,.273,-19.22],[-17.91,.183,-20.63],[-16.63,.108,-21],[-15.36,.093,-20.98],[-13.67,.09,-20.49],[-11.74,.086,-19.41],[-7.93,.082,-19.01]]
      for(let i=1;i<left.length;i++){
        const p=left[i-1],q=left[i],r=right[i],s=right[i-1]
        t.face([p,q,r,s],resin,[0,1,0])
        for(const pair of [[p,q],[s,r]]) {
          const [a,b]=pair
          if(close)t.beam(stripe,[a[0],a[1]+.006,a[2]],[b[0],b[1]+.006,b[2]],.008,.099)
          t.face([a,b,[b[0],.014,b[2]],[a[0],.014,a[2]]],flags,[a===p?-1:1,0,-1])
        }
      }
    }
  }
}

function lane(g:Works,use:Use,close:boolean){
  const t=g.g
  function paving(m:Coating,start:number,end:number,w1:number,w2:number,h:number,edge1=0,edge2=edge1){
    t.face([[edge1-w1,h,start],[edge1+w1,h,start],[edge2+w2,h,end],[edge2-w2,h,end]],m,[0,1,0])
  }
  court(g,use,close)
  paving(resin,-31,-23,5.8,5.8,.08)
  paving(resin,-23,-14,5.8,10.6,.08)
  paving(resin,-14,.03,10.6,10.6,.08)
  for(const s of limbs) {
    paving(flags,-31,-23,.85,1.1,.08,6.65*s,6.9*s)
    paving(flags,-23,-14,1.1,3,.08,6.9*s,13.6*s)
    const crossover=s<0&&use!=='terminal'
    paving(stripe,-31,crossover?-27.81:-23,.074,.074,.088,s*5.56)
    paving(stripe,crossover?-18.78:-23,-14,.074,.074,.088,s*(crossover?7.81:5.56),s*10.36)
    paving(yellow,-31,use==='terminal'?-21:-17,.064,.064,.089,s*.14)
    if(use!=='terminal')paving(yellow,-14,-4,.064,.064,.089,s*5.2)
    t.loft(flags,[[-14,0.32,3,.074],[-13.4,.32,3.6,.074,.0,.6],[.06,.32,4.1,.074,.0,1.1]],[13.6*s,-.08,0],[[0,0,1],[0,1,0],[s,0,0]])
    t.beam(zinc,[s*10.69,.214,-13.92],[s*10.69,.214,-.18],.075,.141)
    t.beam(seam,[s*10.45,.093,-13.86],[s*10.45,.093,-2.2],.025,.21)
    if(close)for(let j=0;j<40;j++){
      t.box(loom,[s*10.45,.109,-2.41-j*.291],[.181,.023,.163])
      t.box(loom,[s*10.45,.109,-2.56-j*.291],[.181,.023,.067])
    }
  }
  if(use==='terminal') {
    // A raised landing extends across the whole entrance. No vehicle
    // climbs the kerb or drives into an entrance door.
    web(g,flags,0,21.2,[[-.19,-9.15],[.21,-9.15],[.24,-8.5],[.24,.16],[-.19,.16]])
    // Passenger cars pull past the shelter and leave on the opposite
    // side of a low splitter island. Tangent flares join the two lanes.
    const bend=-17.737
    const p=(a:number,r:number,h:number):V=>[r*Math.cos(a),h,bend+r*Math.sin(a)]
    const count=close?42:14
    for(let k=1;k<=count;k++){
      const a=(k-1)*Math.PI/count,b=k*Math.PI/count
      t.face([p(a,1.842,.091),p(b,1.842,.091),p(b,2.031,.091),p(a,2.031,.091)],yellow,[0,1,0])
      t.face([p(a,1.62,.079),p(b,1.62,.079),p(b,1.544,.244),p(a,1.544,.244)],flags,[Math.cos(a),.267,Math.sin(a)])
      t.face([[0,.244,bend],p(a,1.544,.244),p(b,1.544,.244)],flags,[0,1,0])
    }
    for(const s of limbs){
      paving(yellow,-21,bend,.064,.095,.091,s*.14,s*1.936)
      t.face([[0,.244,bend],p(s>0?0:Math.PI,1.544,.244),[0,.244,-20.44]],flags,[0,1,0])
      t.face([[0,.244,-20.44],[0,.08,-20.49],[s*1.62,.079,bend],[s*1.544,.244,bend]],flags,[s,.15,-.27])
      for(let i=0;i<4;i++){
        const x=s*(6.621+i*.827)
        paving(stripe,-12.331,-10.552,.194,.194,.092,x,x)
      }
    }
    for(let i=-8;i<=8;i++)paving(yellow,-9.88,-9.59,.19,.19,.092,i*1.2,i*1.2+.23)
    paving(yellow,-8.93,-8.66,10.4,10.4,.249)
  } else paving(stripe,-6.14,-5.81,5.32,5.32,.094)
  if(close)for(let i=use==='terminal'?1:0;i<4;i++){
    const z=-19.55-i*2.91
    for(const s of limbs)paving(yellow,z,z-1.06,.099,.099,.092,s*3.48,s*2.46)
  }
}

function rail(g:Works,x:number,z:number,w:number,close:boolean) {
  const t=g.g
  const a=x-w*.5,b=x+w*.5
  if(!close){
    web(g,loom,x,w,[[.18,z-.11],[1.05,z-.092],[1.05,z+.092],[.18,z+.11]])
    return
  }
  for(const u of [a,b]) {
    t.turn(loom,[u,.219,z],[[0,.221],[.083,.221],[.126,.169],[.345,.148],[.362,.091]],14,[[0,1,0],[1,0,0],[0,0,-1]])
    t.pipe(brass,[u,.368,z],[u,.496,z],.168,14)
  }
  formedTube(t,zinc,[[a,.49,z],[a,1.31,z],[b,1.31,z],[b,.49,z]],.055,.213,12)
  t.pipe(loom,[a,.81,z],[b,.81,z],.039,8)
  for(const u of [a+.32,b-.32]){
    t.pipe(brass,[u-.092,1.31,z],[u+.092,1.31,z],.062,12)
  }
}

function barrier(g:Works,s:number,close:boolean){
  const t=g.g
  const x=9.34*s,z=-4.68
  const upright:V=[0,1,0]
  t.turn(loom,[x,.064,z],[[0,.59],[.19,.59],[.49,.407],[1.47,.357],[1.71,.277],[1.78,0]],close?18:6,[upright,[1,0,0],[0,0,-1]])
  if(!close)return
  t.turn(brass,[x,.064,z],[[.464,.436],[.63,.416],[1.24,.394],[1.33,.37]],20,[upright,[1,0,0],[0,0,-1]])
  t.pipe(warm,[x,1.49,z],[x,1.54,z],.39,20)
  t.pipe(zinc,[x,1.54,z],[x,1.56,z],.391,20)
  for(let i=0;i<8;i++){
    const angle=i*Math.PI*.25
    const u=x+.5*Math.sin(angle), v=z+.5*Math.cos(angle)
    t.pipe(zinc,[u,.284,v],[u,.337,v],.039,6)
  }
}

function wall(g:Works,theme:PortTheme,use:Use,close:boolean){
  const t=g.g
  const {white,dark,accent}=skin[theme]
  const cargo=use!=='terminal'
  const mid=5.29
  press(t,dark,[0,mid,0],[
    [.04,17.8,11.32,1.21],[-2.07,17.8,11.32,1.21,seam],[-2.14,17.93,11.45,1.28,zinc],
    [-2.6,18.7,12.2,1.58,accent],[-2.6,20.21,13.6,1.83,white],[-2.22,20.97,14.36,2.21,white],
    [.23,20.97,14.36,2.21]
  ],close?9:1)
  if(cargo) {
    panel(g,tile.shutter,0,5.26,-.081,17.87,10.4)
    for(const s of limbs){
      barrier(g,s,close)
      t.box(loom,[s*9.53,8.11,-2.694],[.72,1.24,.33])
      t.box(warm,[s*9.53,8.11,-2.875],[.34,.719,.056])
      g.lamp([s*9.53,8.11,-2.981],0xffba56,2.26,-1)
    }
    if(close){
      for(let i=0;i<8;i++){
        const y=i*1.286+.66
        t.loft(rocker,[[-8.8,.481,.104,.04,.03],[8.8,.481,.104,.04,.03]],[0,y,-.214])
        t.box(zinc,[0,y+.435,-.319],[17.52,.049,.032])
        for(const s of limbs)t.beam(loom,[s*3.3,y-.35,-.34],[s*4.05,y+.35,-.34],.081,.071)
      }
      for(const s of limbs){
        milled(t,seam,[s*6.41,4.47,-.44],2.63,.69,.25,.244,.057)
        legend(t,s<0?label.warning:label.interlock,[s*6.41,4.47,-.576],2.31,.55,.36,front)
      }
    }
  } else {
    panel(g,tile.glazing,0,5.51,-.083,17.8,10.49)
    for(const s of limbs) {
      rail(g,s*5.516,-8.26,2.84,close)
      rail(g,s*8.864,-8.26,2.84,close)
      // Low marker light is recessed into the top of a wayfinding pillar.
      const x=s*5.14
      web(g,dark,x,1.67,[[.19,-2.78],[.82,-2.78],[5.66,-2.52],[5.96,-1.19],[5.97,-.16],[.19,-.16]])
      g.lamp([x,5.35,-2.794],0xb0e6ef,1.96,-1)
      t.box(cool,[x,5.36,-2.592],[1.26,.101,.072])
      if(close){
        t.beam(zinc,[x+s*.711,.32,-2.812],[x+s*.711,5.46,-2.55],.063,.124)
        t.beam(accent,[x-s*.711,.32,-2.812],[x-s*.711,5.46,-2.55],.102,.163)
        milled(t,loom,[x,3.02,-2.753],1.265,3.83,.292,.113,.048)
        milled(t,metal.glass(),[x,3.12,-2.873],1.082,3.361,.127,.081,.035)
        for(let j=0;j<4;j++)legend(t,(s<0?[label.baggage,label.transit,label.cargo,label.stairs]:[label.stairs,label.transit,label.baggage,label.wayOut])[j],[x,4.374-j*.586,-2.947],.986,.241,.582,front)
        milled(t,zinc,[x,1.594,-2.96],1.01,.326,.136,.063,.029)
        milled(t,seam,[x,1.591,-3.028],.831,.227,.047,.036,.013)
        t.box(cool,[x+.271,1.551,-3.06],[.12,.024,.012])
        t.pipe(loom,[x,.229,-1.623],[x,1.03,-1.623],.883,12)
      }
    }
    t.box(dark,[0,2.07,-.284],[7.62,3.72,.34])
    if(close){
      press(t,zinc,[0,2.016,0],[
        [-.38,6.62,3.9,.306],[-1.89,6.62,3.9,.306,seam],[-2.11,6.88,4.16,.436],
        [-2.11,7.32,4.6,.611],[-2.04,7.46,4.74,.68,white],[-.13,7.46,4.74,.68,accent]
      ],7)
      for(const s of limbs) {
        milled(t,loom,[s*1.654,2.09,-.631],3.279,3.65,.31,.207,.062,6)
        milled(t,metal.glass(),[s*1.654,2.271,-.814],2.979,2.974,.142,.168,.024,6)
        t.box(zinc,[s*1.654,1.303,-.903],[3.16,.099,.063])
        t.box(warm,[s*1.654,3.717,-.913],[2.68,.035,.057])
        t.pipe(zinc,[s*.236,.96,-.985],[s*.236,1.9,-.985],.028,12)
        for(const y of [1.00,1.86])t.pipe(loom,[s*.236,y,-.827],[s*.236,y,-.995],.051,14)
        rail(g,s*7.43,-2.88,2.641,true)
        milled(t,zinc,[s*1.657,.522,-.812],3.132,.33,.067,.042,.017)
        t.box(seam,[s*1.657,.518,-.849],[2.691,.124,.019])
        legend(t,label.identity,[s*1.654,1.637,-.891],.982,.245,.204,front)
        for(let k=0;k<8;k++)t.box(stripe,[s*(.522+k*.323),1.11,-.89],[.046,.046,.021])
        const u=s*3.476
        milled(t,loom,[u,1.52,-2.104],.261,.698,.181,.067,.027)
        milled(t,metal.glass(),[u,1.58,-2.206],.204,.415,.039,.029,.011)
        milled(t,cool,[u,1.284,-2.198],.132,.037,.012,.011,.004)
      }
      milled(t,seam,[0,4.31,-2.28],3.18,.72,.55,.117,.049,4)
      legend(t,label.identity,[0,4.31,-2.566],2.47,.582,.71,front)
      for(let i=0;i<4;i++)t.box(loom,[0,.253,-.731-i*.145],[6.5,.031,.064])
    }
  }
  const luminaire=cargo?warm:cool
  for(const s of limbs){
    const x=12.18*s
    web(g,dark,x,3.58,[[.08,-4.52],[2.26,-4.52],[11.8,-3.29],[12.78,.46],[.08,.46]])
    t.box(loom,[x,3.81,-4.209],[3.01,3.17,.838],close?.083:0)
    panel(g,tile.vent,x,3.81,-4.638,2.78,2.85)
    t.beam(luminaire,[s*10.65,2.99,-4.49],[s*10.65,9.96,-3.58],.134,.182)
    if(!close)continue
    for(const a of limbs)t.beam(zinc,[x+a*1.49,.25,-4.549],[x+a*1.49,2.45,-4.549],.094,.169,.02)
    for(const u of [x+.54*s,x+1.097*s]) {
      formedTube(t,metal.satin(),[[u,5.58,-3.28],[u,5.58,-4.48],[u,9.62,-4.19],[u,9.62,-3.2]],.157,.39,14)
      for(const y of [6.26,8.76]){
        const z=-4.48+.072*(y-5.58)
        t.pipe(loom,[u,y-.102,z+.009],[u,y+.102,z-.009],.202,16)
        t.pipe(zinc,[u,y,z],[u,y,z+.76],.12,10)
      }
    }
    milled(t,seam,[x,1.38,-4.646],2.24,.65,.242,.094,.039)
    legend(t,cargo?label.isolation:label.stairs,[x,1.38,-4.778],2.083,.504,.31,front)
    t.pipe(loom,[s*10.36,.3,-2.54],[s*10.36,8.7,-2.54],.29,14)
  }
  const z=-10.6
  web(g,loom,0,32,[[11.31,z+.69],[11.86,z],[12.41,z],[13.12,.69],[11.31,.69]])
  web(g,white,0,32.61,[[12.32,z-.12],[12.74,z-.12],[13.95,.27],[12.87,.27]])
  web(g,accent,0,33.12,[[11.65,z-.07],[12.08,z-.5],[12.36,z-.5],[12.49,z+.34],[11.65,z+.43]])
  for(const s of limbs){
    t.beam(dark,[s*11.49,7.32,-2.51],[s*11.49,11.86,-9.31],1.176,.921,close?.14:0)
    t.beam(luminaire,[s*10.4,11.49,z-.02],[s*3.16,11.49,z-.02],.143,.151)
    if(close){
      for(const y of [11.29,11.14]){
        for(const u of [6.05,8.54]){
          t.pipe(zinc,[s*u,y,-1.12],[s*u,y,-9.27],.089,13)
        }
      }
      for(const v of [-2.55,-4.42,-6.29,-8.16]) {
        t.box(loom,[s*8.61,11.164,v],[6.44,.314,.282],.068)
        t.box(luminaire,[s*8.61,11.011,v],[3.52,.072,.161])
      }
    }
  }
  t.box(seam,[0,10.18,z+.74],[7.34,2.41,1.734])
  legend(t,use==='shelter'?label.pressure:cargo?label.cargo:label.transit,[0,10.18,z-.419],6.4,1.61,.59,front)
  if(close){
    press(t,zinc,[0,10.18,z],[
      [-.15,6.52,1.73,.125],[-.46,6.52,1.73,.125,loom],[-.49,6.59,1.8,.16],
      [-.49,7.24,2.15,.25],[-.44,7.34,2.25,.3],[.67,7.34,2.25,.3,loom]
    ])
    for(const s of limbs)t.beam(luminaire,[s*3.441,9.71,z-.51],[s*3.441,10.64,z-.51],.058,.085)
  }
}

export function intake(g:Works,theme:PortTheme,use:Use,close:boolean){
  lane(g,use,close)
  wall(g,theme,use,close)
}
