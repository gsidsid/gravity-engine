import { heliostat, returnBank, ocular } from './yardHeliostat'
import { temper } from './yardTooling'
import { coldDrive } from './yardColdDrives'
import { clad, crown, wraparound, foil, leading } from './plating'
import { corporateFace } from '../companies/face'
import type { Axes, Coating, V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import {
  type Vessel, fore, seal, saddle, cassette, objective, louvre, pair,
  steel, lip, joint, dark, carbon, glass, brass, ceramic,
} from './exhibit'

const gold = metal.turned(0x906b42)
const graphite = metal.carbon(0x322f2b)
const black = metal.glass(0x171514)

/** SOLSTICE. The bus and radiant fins live in the shadow of a folding
 * heat shield. Only the instrument pickoff protrudes through the shield.
 * A lateral, tinted observation well faces away from the direct light. */
export function nearsun(p:Vessel){
  const {t,hull,colour,accent,detail}=p
  const first=t.pos.length/3
  const c:V=[0,5.61,0]
  clad(p,graphite,[[-17.611,3.709,2.107,1.43],[-15.07,5.409,2.733,1.686],
    [-9.812,5.707,3.045,1.765],[6.38,5.707,3.045,1.765],
    [13.01,4.128,2.894,1.496],[17.694,2.551,2.413,1.22]],c,fore,[
    {on:[3,4,6,7]}, {on:[3,4,6,7],cuts:[.18,.72]},
    {on:[3,4,6,7],cuts:[.103,.314,.535,.829],dogs:[4,6]},
    {on:[0,2,3,4,6,7],cuts:[.33,.81],dogs:[3,7]}, {on:wraparound,cuts:[.59]},
  ],true)
  clad(p,colour,[[-15.841,4.133,1.284,.932],[-13.39,5.527,1.731,1.361],
    [-4.563,5.75,1.883,1.268],[.411,5.741,1.573,.963],[5.69,4.954,.914,.721]],
    [0,7.287,0],fore,[
      {on:crown}, {on:wraparound,cuts:[.23,.507,.74,.87],dogs:[0,2]},
      {on:wraparound,cuts:[.43,.81]}, {on:crown,cuts:[.41]},
    ],true)
  clad(p,hull,[[-13.74,2.75,1.051,.662],[-9.294,3.319,1.371,.993],
    [-2.146,3.19,1.102,.843],[2.819,2.87,.765,.643]],[0,8.843,0],fore,[
      {on:crown,cuts:[.31,.8]}, {on:crown,cuts:[.14,.51,.68]}, {on:crown,cuts:[.592]},
    ],true)
  clad(p,glass,[[-8.06,3.089,.973,.79],[-5.971,3.569,1.466,1.011],
    [-2.87,3.814,1.414,.799],[2.561,3.007,.87,.561],
    [5.91,1.701,.434,.29]],[0,9.826,0],fore,[
      {on:wraparound}, {on:wraparound}, {on:wraparound,cuts:[.45]}, {on:crown,lanes:[.5]},
    ])
  clad(p,hull,[[-8.094,1.826,.35,.279],[-6.37,2.416,.672,.561],
    [-3.16,2.843,.682,.518],[1.456,2.411,.309,.23],[3.18,1.862,.184,.137]],
    [0,10.904,0],fore,[
      {on:crown}, {on:[0,2]}, {on:crown,cuts:[.29,.81],lanes:[.21,.79]}, {on:crown},
    ],true)
  louvre(p,0,11.581,-4.936,2.61,2.041,5)
  // The heat exchanger is proud of the pressure vessel. Both rails carry
  // the hinge brackets and continue into the shield frame.
  clad(p,steel,[[1.691,2.063,.621,.314],[5.213,2.748,1.002,.681],
    [12.13,2.748,1.002,.681],[15.821,2.429,.671,.547]],[0,8.609,0],fore,[
    {on:crown}, {on:[0,2,3,7],cuts:[.276,.506,.883]}, {on:crown,cuts:[.425]},
  ])
  t.box(carbon,[0,9.563,8.983],[3.804,.271,6.86],.077)
  cassette(p,0,9.698,8.632)
  for(const k of pair){
    t.beam(hull,[k*2.36,11.443,-5.87],[k*3.709,9.118,-6.398],.357,.518,.052)
    t.beam(lip,[k*2.72,11.297,-2.734],[k*3.988,9.036,-2.781],.217,.277)
    t.beam(colour,[k*2.417,10.98,1.729],[k*3.29,8.659,1.91],.318,.411)
    t.beam(accent,[k*4.134,8.935,-10.96],[k*4.467,9.11,-3.092],.263,.27)
    t.pipe(gold,[k*2.24,9.396,4.926],[k*2.24,9.583,15.895],.236,10)
    for(const z of [-7.13,4.969])saddle(p,k*2.939,z,2.565)
    t.loft(dark,[[-18.901,1.798,1.842,.936],[-15.273,2.519,2.487,1.433],
      [-12.669,2.419,2.337,1.092]],[k*2.551,5.41,0],fore)
    coldDrive(p,[k*2.551,5.419,-18.766],1.669,6)
    if(detail){
      seal(p,[k*5.686,5.321,-7.181],k)
      t.box(carbon,[k*4.838,8.367,-9.486],[.694,.65,6.396])
      for(let j=0;j<5;j++) t.box(j===0?accent:steel,[k*4.838,8.711,-11.743+j*.886],[.619,.179,.581])
      for(const z of [5.996,11.619,14.2])t.box(hull,[k*2.218,9.271,z],[.751,.947,.338],.101)
      t.beam(steel,[k*3.372,8.013,-15.413],[k*3.504,8.795,-11.574],.811,1.042,.145)
      t.box(joint,[k*5.683,5.841,-1.049],[.297,1.941,8.134],.103)
      t.box(graphite,[k*5.83,5.87,-1.256],[.174,1.67,6.796],.071)
      corporateFace(p.g,6,[k*5.917,5.87,-1.256],[0,0,-k],[k,0,0],6.326,1.291,detail)
    }
    radiators(p,k)
    shield(p,k)
    heliostat(p,k)
    returnBank(p,k)
  }
  t.loft(joint,[[-14.61,5.556,2.892,1.686],[-14.306,5.617,2.936,1.703]],c,fore)
  if(detail){
    t.box(steel,[0,9.947,-11.747],[2.701,.479,2.469],.077)
    louvre(p,0,10.18,-11.734,2.318,2.109,5)
  }
  // Dense centre module joining the two folding leaves. Its black
  // apodizer masks the telescope without obscuring the broken sight band.
  clad(p,carbon,[[15.061,2.418,2.986,1.961],[17.912,3.918,4.043,1.911],
    [19.752,3.707,4.016,1.891],[20.049,3.41,3.719,1.723]],[0,6.807,0],fore,[
    {on:wraparound,cuts:[.42]},{on:wraparound},{on:crown},
  ],true)
  t.loft(hull,[[19.927,3.359,3.692,1.599],[20.357,2.927,3.26,1.429]],[0,6.807,0],fore)
  t.loft(black,[[20.259,2.33,2.251,1.316],[20.548,2.139,2.062,1.239]],[0,6.768,0],fore)
  objective(p,[0,6.747,20.475],1.826,0x683e2b)
  ocular(p)
  t.box(gold,[0,9.502,20.353],[2.631,.273,.213])
  t.box(joint,[0,4.016,20.331],[2.106,.38,.169])
  if(detail){
    t.box(accent,[0,4.031,20.411],[1.661,.154,.096])
    // Thermal breaks in the instrument head. Bronze shoes press on the
    // shoulders of the ceramic apodizer without entering the clear bore.
    for(const s of pair){
      t.box(graphite,[s*2.467,6.767,20.34],[.446,2.913,.172])
      for(const j of pair){
        t.box(gold,[s*2.452,6.767+j*.916,20.414],[.573,.349,.137])
        if(detail>1)t.box(steel,[s*2.453,6.767+j*.916,20.489],[.352,.166,.097])
      }
    }
  }
  temper(p,first,6)
}

function radiators(p:Vessel,k:number){
  const {t,hull,colour,detail,signal,theme}=p
  const frame:Axes=[[k,0,0],[0,1,0],[0,0,1]]
  clad(p,steel,[[4.343,1.386,1.659,.911],[10.72,.727,1.052,.493,1.743,-2.894],
    [12.549,.497,.832,.37,1.839,-3.459]],[0,6.001,-4.841],frame,[
      {on:foil,cuts:[.34,.722]}, {on:foil},
    ])
  t.loft(dark,[[4.677,.971,1.346,.633],[12.686,.476,.977,.241,1.493,-4.643]],
    [0,5.537,7.479],frame)
  t.beam(brass,[k*4.884,5.814,7.209],[k*11.672,7.352,-7.167],.372,.614,.061)
  clad(p,graphite,[[-13.942,.731,.692,.321],[-9.736,.942,1.476,.678],[3.38,.942,1.476,.678],
    [8.927,.683,.719,.287]],[k*11.78,7.487,0],fore,[
    {on:crown}, {on:wraparound,cuts:[.14,.357,.64,.864]}, {on:crown,cuts:[.54]},
  ],true)
  t.loft(hull,[[-14.43,.523,.373,.261],[-11.72,.773,.72,.403],
    [-9.123,.684,.69,.336]],[k*11.78,8.29,0],fore)
  const blades=theme==='ice'?3:theme==='alpine'?4:5
  // Parallel knife-edge vanes are connected only through the conductive
  // heel. Clear space remains visible between adjacent leaves from aft.
  for(let i=0;i<blades;i++){
    const z=-7.63+i*(11.73/blades)
    const h=theme==='ice'?1.87:theme==='alpine'?2.69:2.93
    const a=12.42+i*.083,u=15.12+Math.min(i,blades-1-i)*.36
    clad(p,i===0||i===blades-1?colour:carbon,[[a,.91,1.092,.404],
      [u,.772,1.041,.357,h*.64,-1.732],[u+1.04,.374,.672,.279,h,-2.394]],
      [0,7.634,z],frame,[{on:foil,cuts:[.716]},{on:foil}],true)
    t.beam(steel,[k*12.174,8.476,z+.211],[k*u,8.384+h*.64,z-1.612],.306,.821)
    if(detail)t.beam(lip,[k*u,8.318+h*.64,z-1.632],[k*(u+1.014),8.007+h,z-2.293],.179,.714)
  }
  t.box(signal,[k*12.681,7.797,2.411],[.274,.172,1.491])
  t.beam(gold,[k*11.512,7.233,6.379],[k*10.513,7.876,15.838],.689,.81,.135)
  t.beam(carbon,[k*4.329,4.462,6.758],[k*12.116,4.462,14.598],1.097,.994,.158)
  if(detail) {
    t.pipe(lip,[k*4.521,4.931,6.671],[k*12.079,4.951,14.436],.161,10)
    t.box(steel,[k*11.844,8.901,-3.184],[1.118,.314,9.274],.116)
    if(detail>1) for(let i=0;i<8;i++)t.box(i%3?carbon:colour,[k*11.817,9.086,.944-i*1.109],[.782,.145,.628])
  }
}

function shield(p:Vessel,k:number) {
  const {t,hull,colour,signal,detail,theme}=p
  const frame:Axes=[[k,0,0],[0,1,0],[0,0,1]]
  const a:V=[0,6.81,0]
  const z=(x:number)=>19.71-(x-3)*.397
  const heights=[[2.31,3.791],[5.118,5.611],[9.369,5.611],[13.887,4.717],[17.36,1.461]]
  const rows=heights.map(([x,h]):[number,number,number,number,number,number]=>[x,h,.697,.344,0,z(x)-.605])
  t.loft(joint,rows,a,frame)
  // A mechanically closed leading edge remains dark through each split.
  // Every face tile is an independent stepped ceramic sandwich set into it.
  const plate=(m:Coating,l:number,r:number,b:number,c:number,d:number,e:number,proud:number)=>{
    const cell=(x:number,low:number,high:number):[number,number,number,number,number,number]=>
      [x,(high-low)*.5,.23,.119,(high+low)*.5,z(x)+proud]
    const rows=[cell(l,b,c),cell(r,d,e)]
    // Each half of a heat shield has a distinct replaceable field.
    // Tapered tips and the narrow band of indicators are single pressings.
    if(proud<.13||proud>.2||r>16) t.loft(m,rows,a,frame)
    else {
      const upper=b>0, inner=l<4, emblem=upper&&k>0&&l>5&&l<8
      const cuts=inner||emblem?[]:upper?[.643]:[.347,.726]
      const lanes=emblem?[]:upper?[.313,.753]:[.231,.664]
      clad(p,m,rows,a,frame,[{on:leading,cuts,lanes}],true)
    }
  }
  for(let i=0;i<4;i++){
    const [x,h]=heights[i],[q,v]=heights[i+1]
    const l=x+.068,r=q-.068
    plate(i===1?colour:hull,l,r,.614,h-.139,.614,v-.139,.172)
    plate(i===3?colour:hull,l,r,.488-h,-.694,.488-v,-.694,.134)
    if(i<3) {
      plate(steel,l+.11,r-.11,-.427,.355,-.427,.355,.096)
      if(detail)plate(i===1?signal:gold,l+.45,r-.45,-.186,.064,-.186,.064,.258)
    }
    if(detail) {
      const c=l+(r-l)*.39,m=h+(v-h)*.39
      // Recessed capture straps bridge the thermal breaks. Upper strap
      // fasteners stay out of the starboard corporate plate.
      if(i<3){
        const q=1/Math.hypot(1,.397),s=.397*q
        const shoe:Axes=[[k*q,0,-s],[0,1,0],[k*s,0,q]]
        const u=r-.136
        for(const f of pair){
          const y=6.81+f*1.814
          const w=z(u)+(f>0?.463:.417)
          t.box(joint,[k*u,y,w],[.728,.346,.169],0,shoe)
          t.box(steel,[k*(u+.091*s),y,w+.091*q],[.556,.212,.1],0,shoe)
          if(detail>1)for(const j of pair){
            t.box(j>0?brass:carbon,[k*(u+.139*s+j*.164*q),y,w+.139*q-j*.164*s],[.096,.12,.067],0,shoe)
          }
        }
      }
      t.beam(carbon,[k*(l+.117),6.81+h-.206,z(l)+.413],
        [k*(r-.117),6.81+v-.206,z(r)+.413],.097,.138)
      t.beam(gold,[k*(l+.149),6.81-h+.57,z(l)+.293],
        [k*(r-.149),6.81-v+.57,z(r)+.293],.161,.236)
      if(detail>1&&i!==3) {
        for(const s of pair){
          t.box(lip,[k*c,6.81+s*(m-.831),z(c)+.36],[.216,.212,.217],.051)
          t.box(steel,[k*(r-.399),6.81+s*1.12,z(r-.399)+.371],[.244,.251,.18])
        }
      }
    }
    t.beam(i%2?steel:graphite,[k*x,6.81+h*.59,z(x)-1.164],
      [k*q,6.81+v*.59,z(q)-1.164],.641,.841,.087)
    if(detail)t.beam(brass,[k*x,6.81-h*.613,z(x)-1.173],
      [k*q,6.81-v*.613,z(q)-1.173],.416,i%2?.569:.493)
  }
  t.loft(colour,[[4.682,.596,.566,.331,5.459,z(4.682)-.5],
    [9.374,.596,.566,.331,5.459,z(9.374)-.5]],a,frame)
  if(k>0){
    const c=1/Math.hypot(1,.397),s=.397*c,x=7.22,h=9.721
    const u:V=[c,0,-s],n:V=[s,0,c]
    t.box(graphite,[x,h,z(x)+.466],[2.89,2.94,.181],.059,[u,[0,1,0],n])
    corporateFace(p.g,6,[x+.0905*s,h,z(x)+.466+.0905*c],u,n,2.57,2.57,detail)
  }
  t.box(steel,[k*6.902,6.638,z(6.902)-1.207],[1.452,9.357,.996],.27)
  if(theme==='ice'){
    t.pipe(lip,[k*8.842,2.139,z(8.842)-1.313],[k*8.842,11.111,z(8.842)-1.313],.362,12)
  }else if(theme==='badlands'){
    for(const h of [4.376,8.519])t.box(gold,[k*12.071,h,z(12.071)-1.226],[.977,1.553,1.078],.183)
  }else t.box(hull,[k*9.942,6.766,z(9.942)-1.25],[1.123,6.76,1.024],.134)
  if(detail>1){
    for(const f of pair)t.box(ceramic,[k*6.958,6.638+f*3.171,z(6.958)-1.571],[1.611,.491,.537],.136)
  }
}
