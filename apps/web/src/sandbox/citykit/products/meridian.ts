import { delayLine, scanHead, cleanRoom } from './yardInterferometer'
import { temper } from './yardTooling'
import { coldDrive } from './yardColdDrives'
import { clad, crown, shoulders, flanks, wraparound, foil, ridge } from './plating'
import { corporateFace } from '../companies/face'
import type { Axes, V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import {
  type Vessel, fore, seal, saddle, cassette, objective, louvre, pair,
  steel, lip, joint, dark, carbon, brass, ceramic,
} from './exhibit'

const ink = metal.glass(0x1c2023)
const mirror = metal.glass(0x2d3034)
const deep = metal.carbon(0x383439)

/** Long Arc. An offset mapping laboratory balances a long, deployable
 * optical baseline. The open bays separate the two arms in plan and elevation. */
export function meridian(p:Vessel) {
  const {t, hull, colour, accent, detail}=p
  const first=t.pos.length/3
  const keel:V=[-3,5.92,0]
  clad(p,carbon,[[-18.02,3.63,3.09,1.371],[-13.81,4.543,3.08,1.419],
    [-11,4.62,3.06,1.68],[5.61,4.62,3.06,1.68],
    [10.2,3.68,2.82,1.38,.33,.081],[16.74,2.01,1.83,1.09,.65,.14],
    [20.23,1.49,1.39,.88,.83,.162]],keel,fore,[
    {on:flanks,cuts:[.58]}, {on:[3,4,6,7]},
    {on:[3,4,6,7],cuts:[.169,.396,.72,.867],dogs:flanks},
    {on:[3,4,6,7],cuts:[.35]}, {on:[4,6],cuts:[.61]}, {on:[4,6]},
  ])
  for(const z of [-9.38,4.13])saddle(p,-3,z,2.86)
  coldDrive(p,[-3,5.92,-17.99],2.923,5)
  // Recessed dark panes and pale overlaid wind deflectors give the command
  // bridge its stepped profile. The pressure keel tapers below the cabin.
  clad(p,hull,[[-13.11,4.03,.88,.591,0,2.531],[-7.39,4.79,1.18,.845,0,2.61],
    [4.952,4.79,1.18,.845,0,2.61],[10.16,3.46,1.03,.78,.341,2.26],
    [12.05,2.483,.732,.587,.477,1.942]],keel,fore,[
    {on:crown,cuts:[.26,.48]}, {on:wraparound,cuts:[.18,.47,.67,.91]},
    {on:wraparound,cuts:[.38,.79],dogs:shoulders}, {on:crown},
  ])
  t.loft(colour,[[-8.29,2.72,1.31,.82,.09,2.9],[-4.01,3.34,1.62,.94,.091,3.24],
    [3.61,3.09,1.298,.883,.28,3.272],[6.73,2.811,.938,.698,.48,3.332]],keel,fore)
  clad(p,ink,[[-2.754,3.19,.836,.714,.154,4.129],[2.941,3.45,1.26,.752,.242,4.117],
    [5.86,3.32,1.14,.76,.451,3.994],[9.28,2.71,.812,.652,.572,3.532],
    [12.63,1.76,.431,.326,.681,2.54]],keel,fore,[
    {on:wraparound,cuts:[.48]},{on:wraparound},{on:crown,lanes:[.5]}, {on:crown,lanes:[.5]},
  ])
  clad(p,hull,[[-5.79,1.86,.427,.324,.07,4.51],[.72,2.651,.716,.525,.184,4.86],
    [2.88,2.74,.323,.29,.244,5.241],[5.47,2.05,.171,.127,.48,5.132]],keel,fore,[
    {on:crown,cuts:[.236,.729],lanes:[.3,.7]}, {on:crown,lanes:[.28,.72]}, {on:crown,lanes:[.26,.74]},
  ])
  t.beam(accent,[-2.82,11.49,1.49],[-2.56,11.279,5.33],.128,.541)
  t.beam(steel,[-3.081,11.183,5.257],[-2.632,10.248,9.21],.143,.211)
  t.beam(lip,[-2.613,10.31,9.17],[-2.33,8.872,12.67],.146,.147)
  for(const k of pair){
    t.beam(deep,[-2.76+k*2.423,11.34,2.973],[-2.76+k*3.562,9.27,3.516],.269,.232)
    t.beam(lip,[-2.4+k*2.199,10.292,8.919],[-2.4+k*3.19,8.448,8.911],.17,.24)
  }
  // The spectrometer has long blanking shutters and a machined hot mirror.
  clad(p,colour,[[10.52,3.61,1.62,1.118,.375,-.3],[16.74,2.366,1.79,.906,.651,.14],
    [19.48,1.784,1.625,.766,.791,.16]],keel,fore,[
    {on:[0,2,3,4,6,7],cuts:[.29,.757],dogs:flanks}, {on:[0,2,3,4,6,7],cuts:[.636]},
  ])
  clad(p,hull,[[12.27,2.51,.489,.351,.44,1.86],[16.83,2.123,.433,.353,.647,1.722],
    [19.334,1.523,.275,.182,.789,1.592]],keel,fore,[
    {on:crown,cuts:[.61]}, {on:crown,lanes:[.5]},
  ])
  t.loft(steel,[[19.33,1.88,1.688,.823,.792,.159],[20.42,1.529,1.422,.614,.834,.16]],keel,fore)
  objective(p,[-2.166,6.08,20.407],1.085,0x3f3234)
  for(const k of pair) {
    t.beam(deep,[-2.578+k*1.282,8.215,12.54],[-2.216+k*.933,7.933,19.052],.193,.298)
    t.beam(accent,[-2.574+k*2.52,7.066,12.51],[-2.281+k*1.77,7.162,17.27],.16,.273)
    if(detail>0) {
      t.pipe(lip,[-2.501+k*2.091,4.813,13.04],[-2.232+k*1.495,5.071,17.949],.161,10)
      t.beam(joint,[-2.916+k*3.72,9.711,-5.15],[-2.897+k*3.776,9.71,3.581],.102,.209)
    }
  }
  clad(p,deep,[[-17.957,3.21,1.034,.774],[-14.56,3.65,1.572,.896],
    [-10.939,3.787,1.555,.789],[-8.739,3.121,1.038,.56]],[ -3,8.792,0 ],fore,[
      {on:crown,cuts:[.437]}, {on:shoulders,cuts:[.28,.54,.86]}, {on:crown},
    ],true)
  cassette(p,-3,10.35,-12.737)
  // A platinum chine and graphite straps divide the drive section from
  // the long pressure shell. The low port stays exposed through the wing.
  t.loft(deep,[[-16.773,4.092,3.209,1.398],[-16.401,4.116,3.224,1.421]],keel,fore)
  t.loft(joint,[[15.17,2.741,2.146,1.084,.564,.122],
    [15.416,2.683,2.106,1.066,.577,.128]],keel,fore)
  if(detail)for(const k of pair){
    louvre(p,-3+k*2.129,10.352,-12.647,.961,2.956,8)
    seal(p,[-3+k*4.621,5.385,4.069],k)
    t.beam(lip,[-3+k*4.614,5.749,-7.418],[-3+k*4.614,5.749,2.113],.241,.219)
    t.beam(brass,[-3+k*4.614,5.417,-7.006],[-3+k*4.614,5.417,1.476],.145,.153)
    t.beam(steel,[-3+k*4.693,8.829,-5.936],[-3+k*4.693,8.829,3.121],.544,.201)
    t.beam(joint,[-3+k*4.679,8.266,-5.871],[-3+k*4.679,8.266,3.041],.27,.174)
  }
  surveyWing(p)
  laboratory(p)
  delayLine(p)
  cleanRoom(p)
  scanHead(p)
  temper(p,first,5)
}

function surveyWing(p:Vessel){
  const {t,hull,colour,accent,signal,detail}=p
  const at:V=[0,6.12,0]
  // Hollow baseline with a pair of diagonal stays on different planes.
  clad(p,colour,[[.82,1.94,4.08,1.08,.19,-7.411],[4.91,1.58,3.23,.78,.281,-8.17],
    [13.36,.833,1.267,.482,.861,-10.409],[16.27,.644,.894,.461,.891,-10.89]],at,[[1,0,0],[0,1,0],[0,0,1]],[
      {on:foil,cuts:[.46]},{on:foil,cuts:[.18,.63]},{on:ridge},
    ])
  t.loft(hull,[[1.19,.817,1.377,.583,1.44,-5.621],[5.29,.681,1.69,.34,1.55,-6.184],
    [13.793,.462,.812,.327,1.411,-9.721]],at)
  t.beam(carbon,[.85,5.59,2.07],[15.48,6.62,-6.97],1.14,1.567,.207)
  t.beam(lip,[.84,6.19,2.21],[15.47,7.19,-6.811],.315,.79,.072)
  t.beam(accent,[1.03,6.347,2.351],[14.1,7.244,-5.716],.128,.322)
  for(const [x,z,d] of [[5.593,-4.167,5.431],[9.521,-6.342,5.866],[13.312,-8.398,5.481]]){
    t.beam(steel,[x,6.34,z-d*.5],[x,6.431,z+d*.5],.341,.638)
  }
  // The reference optic looks along +Z. The parallel folded diffraction
  // vanes have real air gaps, exposed hinges and an articulated end stop.
  t.loft(dark,[[-15.91,.743,.887,.481],[-13.46,1.45,1.504,.72],
    [-4.83,1.45,1.504,.72],[-2.53,1.021,1.089,.671]],[15.781,6.952,0],fore)
  clad(p,hull,[[-14.27,1.061,.414,.365],[-12.31,1.36,.804,.641],
    [-6.61,1.312,.733,.598],[-4.539,.819,.453,.351]],[15.775,8.146,0],fore,[
      {on:crown}, {on:crown,cuts:[.18,.51,.878],dogs:[1]}, {on:crown},
    ])
  objective(p,[15.78,6.951,-2.547],.82,0x3d3035)
  t.box(signal,[17.211,7.286,-7.54],[.157,.211,3.871])
  t.loft(carbon,[[2.917,.721,2.08,.467,1.677,-9.446],
    [4.12,.693,1.927,.419,2.39,-10.37],[13.61,.62,1.764,.399,2.578,-10.14],
    [15.07,.384,1.29,.247,1.689,-10.165]],at)
  const frames=detail?4:3
  for(let i=0;i<frames;i++){
    const step=9.25/frames, x=4.4+(i+.5)*step
    // Hinges stand at different heights, opening a sightline aft.
    const h=10.72+.341*i
    // A light-tight toe and separate head casting, with open maintenance
    // access behind the optical leaf. The return stays share the hinge
    // barrel. Every mirror has a distinct tilt and top datum.
    const upright:Axes=[[0,1,0],[0,0,1],[1,0,0]]
    t.loft(deep,[[8.72,1.56,step*.461,.287,-10.151,x],
      [9.221,1.511,step*.453,.23,-10.271,x]],[0,0,0],upright)
    t.loft(colour,[[h-.186,1.518,step*.451,.31,-11.113,x],
      [h,1.511,step*.451,.311,-11.193,x],[h+.44,1.043,step*.39,.165,-11.362,x]],
      [0,0,0],upright)
    t.beam(mirror,[x,8.936,-8.738],[x,h,-9.654],.097,step*.796)
    for(const s of pair){
      const u=x+s*step*.392
      t.beam(steel,[u,8.91,-8.689],[u,h-.021,-9.666],.186,.168)
      t.beam(deep,[u,9.156,-11.409],[u,h-.041,-12.214],.184,.153)
      if(detail>1)t.beam(lip,[u,9.154,-11.409],[u,h-.114,-9.965],.113,.098)
    }
    t.box(i===frames-1?accent:lip,[x,h+.454,-11.182],[step*.714,.12,.711])
    if(detail){
      t.box(joint,[x,h-.195,-9.641],[step*.804,.166,.146])
      t.box(brass,[x,9.151,-10.63],[step*.723,.442,3.748],.091)
      if(detail>1)for(let j=0;j<5;j++){
        const u=x+step*(j-2)*.147
        t.beam(lip,[u,8.933,-8.665],[u,h,-9.602],.041,.036)
      }
    }
  }
}

function laboratory(p:Vessel){
  const {t,hull,colour,accent,signal,detail,theme}=p
  const starboard:Axes=[[-1,0,0],[0,1,0],[0,0,1]]
  t.loft(deep,[[6.51,1.74,7.91,1.211],[11.54,1.08,4.771,.703,-.289,1.68],
    [14.381,.688,2.946,.426,-.537,2.483]],[0,5.976,-.521],starboard)
  clad(p,hull,[[6.83,.911,5.586,.733],[10.784,.638,3.29,.441,-.431,1.913],
    [13.61,.42,1.865,.291,-.74,2.67]],[0,7.138,1.299],starboard,[
      {on:foil,cuts:[.491],lanes:[.38,.72]},{on:foil},
    ])
  t.beam(carbon,[-6.49,5.93,-12.18],[-12.719,5.662,-5.06],1.337,1.464,.219)
  t.beam(accent,[-6.513,6.571,-12.297],[-12.746,6.349,-5.161],.226,.816,.074)
  const at:V=[-13.114,5.52,0]
  clad(p,colour,[[-9.273,2.13,1.96,.913],[-5.711,2.93,2.52,1.402],
    [7.609,2.93,2.52,1.402],[11.722,2.579,2.074,1.33],
    [14.28,1.836,1.482,.909]],at,fore,[
    {on:[0,2,3,4,6,7],cuts:[.32,.71]}, {on:[0,2,3,4,6,7],cuts:[.148,.376,.73,.92],dogs:shoulders},
    {on:wraparound,cuts:[.297,.681],dogs:flanks}, {on:wraparound,cuts:[.683]},
  ])
  coldDrive(p,[-13.114,5.51,-9.227],1.714,5)
  saddle(p,-13.114,2.71,3)
  clad(p,hull,[[-6.817,1.93,.732,.497],[-4.582,2.197,.958,.704],
    [6.248,2.197,.958,.704],[9.43,1.608,.763,.541]],[at[0],7.456,0],fore,[
    {on:crown}, {on:crown,cuts:[.128,.47,.766]}, {on:crown,cuts:[.38]},
  ])
  clad(p,ink,[[7.49,1.84,.491,.35],[10.16,1.968,.849,.561],
    [13.911,1.705,.573,.417],[14.967,1.391,.39,.239]],[at[0],6.923,0],fore,[
    {on:wraparound}, {on:wraparound,lanes:[.5]}, {on:crown},
  ])
  t.beam(hull,[at[0],7.97,9.211],[at[0],7.271,15.028],.311,.387,.074)
  t.box(joint,[-16.023,5.763,1.17],[.29,1.617,9.22],.094)
  t.box(deep,[-16.138,5.924,1.65],[.22,.931,6.716],.079)
  corporateFace(p.g,5,[-16.248,5.924,1.65],[0,0,1],[-1,0,0],6.297,.764,detail)
  t.box(signal,[-16.193,5.12,3.91],[.123,.221,2.56])
  t.box(accent,[-16.213,5.751,-2.69],[.184,.807,.412])
  if(theme==='alpine'){
    // Long slit camera with alternating main and reference windows.
    t.loft(deep,[[-3.919,1.06,.692,.511],[-2.964,1.319,.843,.531],
      [4.19,1.319,.843,.531],[5.283,1.116,.634,.487]],[at[0],8.513,0],fore)
    t.box(ink,[at[0],9.374,.637],[1.386,.122,6.157])
    for(const j of [-2.88,-.61,2.18,4.03])t.box(lip,[at[0],9.337,j],[1.95,.271,.217])
  }else if(theme==='ice'){
    t.loft(ceramic,[[-4.291,1.34,.671,.414],[-.63,1.348,1.189,.831],
      [4.18,1.121,.711,.514]],[at[0],8.692,0],fore)
    for(const s of pair)t.pipe(steel,[at[0]+s*.819,8.998,-4.59],[at[0]+s*.819,9.137,4.476],.218,10)
    t.box(ink,[at[0],8.878,4.233],[1.161,.54,.175])
  } else {
    t.loft(carbon,[[-4.03,1.513,.643,.363],[2.171,1.513,.643,.363],
      [5.81,1.006,.31,.286]],[at[0],8.517,0],fore)
    louvre(p,at[0],9.158,-.85,2.12,5.13,9)
    t.box(brass,[at[0],8.663,5.89],[1.219,.336,.28])
  }
  t.loft(joint,[[8.841,2.908,2.468,1.397],[9.104,2.901,2.449,1.389]],at,fore)
  t.loft(steel,[[14.144,1.141,.618,.349],[14.503,.938,.509,.32]],[at[0],5.164,0],fore)
  t.box(joint,[at[0],5.164,14.559],[1.357,.437,.216])
  t.box(signal,[at[0],5.179,14.632],[.891,.17,.131])
  if(detail){
    t.box(brass,[at[0]-2.924,5.213,6.71],[.279,.809,.274])
    t.box(joint,[at[0]-2.914,5.693,6.185],[.231,1.396,.539])
    for(let n=0;n<3;n++)t.box(lip,[at[0]-3.049,5.337+.344*n,6.185],[.174,.194,.351])
    for(const k of pair)t.box(steel,[at[0]+k*1.326,8.419,.441],[.188,.279,9.639],.062)
    if(detail>1)for(let j=0;j<6;j++)t.box(j%2?brass:lip,[-16.111,5.021,.941-j*.473],[.262,.271,.324])
  }
}
