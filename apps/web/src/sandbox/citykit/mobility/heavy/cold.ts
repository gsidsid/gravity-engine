import type { V } from '../../../vessel/geometry'
import { formedTube } from '../../../port/metalwork'
import { type Car, sides, seal, iron, steel, alloy } from '../../../urban/fleet/schedule'
import { amber, end, flank, front, grit, handle, hydraulic, insert, pin, shell, tail, top, vent } from './form'

function leaves(b:Car){
  const {t,mid,fine}=b
  const axis=end(-1)
  // Wipe-clean insulated leaves land on the unbroken rear door frame.
  // The exposed locking rods enter the header and bottom shoot bolts.
  insert(b,iron,[0,1.928,-3.051],axis,1.902,1.506,.062,.103,.016)
  for(const s of sides){
    const x=s*.467
    insert(b,seal,[x,1.929,-3.074],axis,.927,1.453,.047,.062,.009)
    insert(b,b.ink,[x,1.932,-3.091],axis,.886,1.387,.041,.04,.013)
    insert(b,b.livery,[x,1.992,-3.109],axis,.741,1.098,.043,.032,.012)
    const u=s*.148
    t.pipe(steel,[u,1.238,-3.129],[u,2.635,-3.129],.029,mid?14:8)
    for(const y of [1.283,2.594]){
      t.box(iron,[u,y,-3.133],[.104,.137,.119],mid?.011:0)
      if(fine)pin(b,[u,y,-3.1925],axis,.017)
    }
    t.beam(hydraulic,[u,1.819,-3.138],[s*.378,1.716,-3.14],.084,.048,mid?.011:0)
    t.box(iron,[s*.394,1.721,-3.123],[.136,.163,.07],mid?.018:0)
    t.box(tail,[s*.823,2.629,-3.118],[.152,.063,.091],mid?.012:0)
    if(!mid)continue
    for(const y of [1.473,2.151,2.46]){
      t.box(steel,[s*.848,y,-3.104],[.277,.084,.049],.006)
      t.pipe(alloy,[s*.949,y-.068,-3.121],[s*.949,y+.068,-3.121],.031,fine?12:8)
      if(fine)pin(b,[s*.791,y,-3.1285],axis,.013)
    }
    for(let i=0;i<3;i++){
      insert(b,steel,[s*.56,2.166+i*.082,-3.117],axis,.422,.028,.006,.023)
    }
    if(fine)handle(b,[s*.536,1.721,-3.121],axis,.207,.081)
  }
}

function refrigeratedBox(b:Car){
  const {t,mid,fine}=b
  // The under-slung cooling plates ride on a floating bed. Wide upper
  // chamfers leave protected gutters for the refrigeration feeds.
  shell(b,iron,[
    [-2.991,.829,1.017,1.211,.038,.042],
    [-2.716,.971,.976,1.213,.067,.041],
    [.212,.971,.976,1.213,.067,.041],
    [.534,.827,1.021,1.21,.048,.043],
  ])
  shell(b,b.ink,[
    [-3.013,.991,1.139,2.74,.096,.151],
    [-2.897,1.088,1.089,2.832,.118,.224],
    [.287,1.088,1.089,2.832,.118,.224],
    [.449,.936,1.146,2.703,.086,.108],
  ],[0,0,0],undefined,[seal,iron,b.livery,b.ink,b.livery,b.ink,b.livery,iron])
  for(const s of sides){
    const f=flank(s)
    // Replaceable carrier rails are distinct from the thinner panel
    // joints. The right side has a full-depth curbside loading hatch.
    for(const v of [1.287,2.529]){
      insert(b,b.accent,[s*1.127,v,-1.286],f,3.204,.077,.017,.068,.006)
      if(mid)insert(b,steel,[s*1.135,v+.011,-1.286],f,3.141,.023,.006,.022)
    }
    t.box(hydraulic,[s*.736,2.837,-1.282],[.141,.065,3.051],mid?.017:0)
    if(s>0){
      insert(b,iron,[1.133,1.915,-.583],f,1.378,1.113,.082,.109,.017)
      insert(b,b.ink,[1.149,1.912,-.583],f,1.318,1.042,.066,.044,.012)
      handle(b,[1.152,1.696,-.164],f,.192,.084)
      if(mid)for(const y of [1.594,2.258]){
        t.box(steel,[1.143,y,-1.149],[.043,.094,.143],.006)
        if(fine)pin(b,[1.1645,y,-1.148],f,.014)
      }
    }
    const n=s>0?3:6
    for(let j=0;j<n;j++){
      const z=-2.599+j*.489
      insert(b,j===1?b.ink:b.livery,[s*1.118,1.912,z],f,.405,1.067,.056,.057,.012)
      if(mid){
        insert(b,hydraulic,[s*1.127,2.164,z],f,.149,.437,.024,.04,.005)
        insert(b,j===1?amber:steel,[s*1.132,1.551,z],f,.192,.038,.009,.041)
      }
    }
    if(mid)for(let i=0;i<5;i++) {
      const z=-2.663+i*.65
      t.box(steel,[s*.759,2.842,z],[.178,.069,.084],.012)
      if(fine)pin(b,[s*.759,2.8765,z],top,.013)
    }
  }
  leaves(b)
}

// Front evaporator bridge. The truck roof ends below this removable
// assembly, leaving the return ducts and the intake accessible in-situ.
function plant(b:Car){
  const {t,theme,mid,fine}=b
  shell(b,b.accent,[
    [.291,.74,2.253,2.699,.103,.069],
    [.582,.874,2.248,2.826,.124,.091],
    [1.082,.874,2.309,2.826,.098,.091],
    [1.391,.756,2.328,2.722,.068,.059],
  ])
  for(const s of sides){
    vent(b,[s*.355,2.535,1.43],front,.618,.257,6,steel)
    const x=s*.631
    const p:V[]=[[x,1.631,.342],[x,1.631,.582],[x,2.101,.582],
      [s*.503,2.229,.69],[s*.503,2.503,.69]]
    formedTube(t,seal,p,.064,.083,mid?12:7)
    if(mid)t.pipe(steel,[x,1.784,.582],[x,1.951,.582],.069,12)
  }
  if(theme==='alpine'){
    for(const s of sides)t.turn(iron,[s*.294,0,.822],[[2.807,0],[2.807,.203],[2.851,.203],
      [2.851,.149],[2.836,.149],[2.836,0]],mid?24:12,top)
  } else if(theme==='ice'){
    insert(b,b.livery,[0,2.863,.827],top,1.047,.432,.08,.069,.017)
    if(mid)for(let j=-3;j<=3;j++)t.box(steel,[j*.137,2.864,.827],[.061,.021,.316],.005)
  } else {
    for(const s of sides)vent(b,[s*.899,2.594,.849],flank(s),.389,.211,5)
  }
  if(fine)for(const s of sides)pin(b,[s*.677,2.535,1.391],front,.015)
}

export function coldChain(b:Car){
  const {t,mid}=b
  refrigeratedBox(b)
  plant(b)
  for(const s of sides){
    // Each chill circuit has its own compressor, battery and disconnect.
    const f=flank(s)
    shell(b,grit,[
      [-.357,.233,.433,.846,.053,.068,s*.729],
      [-.224,.326,.353,.96,.065,.069,s*.729],
      [.909,.326,.353,.96,.065,.069,s*.729],
      [1.184,.271,.438,.87,.071,.047,s*.729],
    ])
    t.box(iron,[s*.468,.689,.431],[.286,.391,1.219],mid?.035:0)
    vent(b,[s*1.091,.669,.059],f,.438,.332,5)
    insert(b,b.accent,[s*1.087,.682,.609],f,.483,.321,.046,.068,.009)
    if(mid)handle(b,[s*1.099,.723,.609],f,.211,.068)
    t.box(steel,[s*.781,.407,1.281],[.558,.114,.238],mid?.019:0)
  }
}
