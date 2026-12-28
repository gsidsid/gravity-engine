import { airDam, coldSpine } from './pressworkCargo'
import { reeferSteps } from './service'
import { reeferRack } from './depot'
import { reversing } from '../motor/screenKit'
import type { V } from '../../../vessel/geometry'
import { formedTube } from '../../../port/metalwork'
import { type Car, sides, seal, iron, steel, alloy } from '../../../urban/fleet/schedule'
import { amber, end, flank, front, grit, handle, hydraulic, insert, oil, pin, shell, tail, top, vent } from './form'

function leaves(b:Car){
  reversing(b,0,2.693,-3.047)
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
      // A pass-through insulated hatch, with an inspection light,
      // pressure latches and a protected temperature logger ahead of it.
      handle(b,[1.152,1.696,-.164],f,.192,.084)
      insert(b,hydraulic,[1.157,2.039,-.614],f,.874,.539,.069,.032,.014)
      insert(b,oil,[1.164,2.038,-.614],f,.807,.483,.051,.028,.008)
      insert(b,b.livery,[1.169,2.031,-.614],f,.762,.431,.039,.022,.007)
      if(mid) {
        // Twin recessed creases stiffen the inner panel. A returned
        // reinforcing rail carries both the sensor and lower lock.
        for(const y of [1.94,2.123])
          insert(b,steel,[1.176,y,-.641],f,.587,.037,.009,.027,.005)
        insert(b,iron,[1.161,2.085,-.083],f,.166,.292,.028,.049,.009)
        insert(b,oil,[1.17,2.115,-.083],f,.127,.154,.015,.026,.004)
        insert(b,amber,[1.178,2.15,-.083],f,.083,.027,.008,.017,.003)
        insert(b,hydraulic,[1.166,1.604,-.624],f,.666,.166,.024,.041,.006)
        insert(b,b.accent,[1.171,1.611,-.624],f,.581,.119,.019,.025,.005)
        t.pipe(hydraulic,[1.158,1.482,-1.169],[1.158,2.357,-1.169],.023,12)
        if(fine)for(const y of [1.532,2.303]) {
          t.pipe(iron,[1.158,y-.032,-1.169],[1.158,y+.032,-1.169],.032,14)
          pin(b,[1.171,1.608,y<2?-.426:-.823],f,.014)
        }
      }
      if(mid)for(const y of [1.594,2.258]){
        t.box(steel,[1.143,y,-1.149],[.043,.094,.143],.006)
        if(fine)pin(b,[1.1645,y,-1.148],f,.014)
      }
    }
    // The left shore has one cargo door between two end ribs.
    for(const j of s>0?[0,1,2]:[0,5]){
      const z=-2.599+j*.489
      insert(b,j===1?b.ink:b.livery,[s*1.118,1.912,z],f,.405,1.067,.056,.057,.012)
      if(mid){
        insert(b,hydraulic,[s*1.127,2.164,z],f,.149,.437,.024,.04,.005)
        insert(b,j===1?amber:steel,[s*1.132,1.551,z],f,.192,.038,.009,.041)
        insert(b,grit,[s*1.138,2.167,z],f,.092,.339,.018,.047,.004)
        t.pipe(steel,[s*1.132,1.551,z],[s*1.132,1.966,z],.015,8)
        if(fine) {
          t.box(iron,[s*1.127,1.872,z],[.053,.058,.079],.006)
          pin(b,[s*1.1535,1.872,z],f,.012)
          for(const y of [2.044,2.276])
            t.pipe(steel,[s*1.123,y,z],[s*1.152,y,z],.018,8)
          t.pipe(amber,[s*1.137,2.155,z],[s*1.16,2.155,z],.027,12)
        }
      }
    }
    if(mid)for(let i=0;i<5;i++) {
      const z=-2.663+i*.65
      for(const y of [1.287,2.529]) {
        insert(b,iron,[s*1.144,y,z],f,.073,.104,.016,.047,.004)
        if(fine)pin(b,[s*1.144,y,z],f,.013)
      }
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
    // Each fan draws through a separate inlet. Fold the leading
    // bulkhead around the equipment and return it down the body joint.
    shell(b,iron,[
      [.362,.109,2.326,2.696,.041,.051,s*.873],
      [.582,.102,2.306,2.739,.054,.033,s*.825],
      [1.115,.087,2.349,2.72,.038,.027,s*.813],
      [1.324,.054,2.391,2.684,.026,.021,s*.754],
    ])
    if(mid) {
      t.pipe(steel,[x,1.784,.582],[x,1.951,.582],.069,12)
      const f=flank(s)
      insert(b,hydraulic,[s*1.132,1.917,.215],f,.111,1.142,.027,.117,.007)
      for(const h of [1.422,2.376]){
        insert(b,grit,[s*1.146,h,.218],f,.152,.112,.018,.055,.005)
        if(fine)pin(b,[s*1.146,h,.218],f,.018)
      }
      t.pipe(oil,[s*1.037,1.321,.357],[s*1.037,2.544,.357],.041,12)
      t.pipe(hydraulic,[s*1.039,1.493,.362],[s*1.039,2.137,.362],.045,14)
      t.pipe(steel,[s*1.026,2.529,.368],[s*.879,2.632,.444],.043,10)
      t.box(amber,[s*.823,2.529,1.209],[.079,.086,.171],.018)
      if(fine) {
        for(const z of [.697,.939]) {
          t.box(steel,[s*.91,2.535,z],[.053,.209,.061],.009)
          pin(b,[s*.9365,2.482,z],f,.016)
        }
        for(const x of [.199,.481])
          t.beam(iron,[s*x,2.413,1.433],[s*x,2.657,1.433],.018,.023)
      }
    }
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
  reeferRack(b)
  coldSpine(b)
  airDam(b)
  for(const s of sides){
    reeferSteps(b,s)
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
    if(mid){
      handle(b,[s*1.099,.723,.609],f,.211,.068)
      // Serrated risers below the cab. A polymer guard wraps the
      // compressor, leaving the step and vent lift-out accessible.
      t.beam(iron,[s*1.069,.436,-.209],[s*1.069,.436,1.167],.061,.056,.008)
      t.beam(steel,[s*1.07,.439,.907],[s*1.07,.393,1.243],.089,.067,.011)
      if(b.fine)for(let j=0;j<4;j++)
        t.box(iron,[s*(.625+j*.118),.467,1.287],[.061,.023,.181],.005)
    }
    t.box(steel,[s*.781,.407,1.281],[.558,.114,.238],mid?.019:0)
  }
}
