import { sounderDrive, towBody } from './yardSounder'
import { temper } from './yardTooling'
import { coldDrive } from './yardColdDrives'
import { clad, crown, shoulders, wraparound, foil } from './plating'
import { corporateFace } from '../companies/face'
import { type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import {
  type Vessel, fore, seal, saddle, cassette, objective, louvre, pair,
  steel, lip, joint, glass, dark, carbon, ceramic, brass,
} from './exhibit'

/** Pelagos’ deep sounder carries a suspended instrument frame between two
 * long pressure hulls. The gap remains open ahead of the occupied bridge. */
export function crosswake(p:Vessel) {
  const {t, hull, colour, accent, signal, detail}=p
  const first=t.pos.length/3
  const keel: V=[0,6.72,0]
  t.loft(carbon, [[-14.04,1.37,.74,.56],[-9.53,3.56,1.86,1.19],
    [5.58,4.56,1.83,1.44],[10.42,3.49,1.42,1.16],[12.49,2.38,.97,.56]],keel,fore)
  clad(p,colour,[[-11.37,2.04,1.46,.83,0,.2],[-7.47,4.2,2.14,1.37,0,.42],
    [1.98,4.8,1.96,1.17,0,.36],[7.78,4.53,1.59,1.01],
    [11.23,3.72,.95,.53,0,-.07],[12.7,2.49,.49,.33,0,-.055]],keel,fore,[
    {on:wraparound},{on:shoulders,cuts:[.42,.77]}, {on:shoulders,cuts:[.4]},
    {on:wraparound,cuts:[.61]}, {on:crown},
  ])
  t.loft(hull,[[-7.39,2.28,.37,.23,0,2.51],[-5.81,3.36,.76,.48,0,2.98],
    [-3.26,3.63,.72,.56,0,3.28],[.57,3.72,.41,.32,0,3.56]],keel,fore)
  // Split wraparound bridge. The brow overlaps the deep mirror band, which
  // sweeps down to its machined centre post above the optical transom.
  clad(p,glass,[[-4.22,3.02,1.34,.88,0,2.49],[-.61,3.83,1.52,1.24,0,2.39],
    [2.84,4.07,1.37,1.18,0,2.25],[8.31,3.48,.79,.67,0,1.76],
    [9.74,2.53,.34,.27,0,1.18]],keel,fore,[
    {on:wraparound}, {on:wraparound}, {on:crown,lanes:[.5]}, {on:crown,lanes:[.5]},
  ])
  // Two separate heated windscreens follow the falling centre mullion.
  // The centre pane bed continues under the metal brow.
  clad(p,hull,[[-3.26,2.87,.43,.24,0,3.79],[.92,3.07,.39,.26,0,3.97],
    [3.23,2.82,.27,.19,0,3.62],[4.3,2.38,.11,.08,0,3.38]],keel,fore,[
    {on:crown,cuts:[.27],lanes:[.24,.76]},{on:crown,lanes:[.24,.76]},{on:crown},
  ])
  t.loft(metal.glass(0x284349), [[-3.39,1.29,.13,.07,0,4.08],
    [.94,1.55,.176,.11,0,4.32],[2.95,1.24,.092,.071,0,3.96]],keel,fore)
  t.beam(lip,[0,10.38,3.94],[0,9.238,8.33],.155,.19)
  t.beam(lip,[0,9.32,8.19],[0,8.04,9.76],.153,.154)
  t.loft(dark,[[-13.49,1.68,.48,.36],[-10.65,2.36,1.15,.78],
    [-7.13,2.72,.81,.53]],[0,8.52,0],fore)
  t.loft(hull,[[-2.93,.73,.867,.34],[2.93,.73,.867,.34]],[0,6.54,11.39])
  t.box(joint,[0,6.54,12.259],[4.99,.947,.181],detail?.054:0)
  t.box(signal,[0,6.598,12.329],[3.97,.139,.136])
  if(detail){
    t.loft(joint,[[12.672,1.91,.348,.184],[12.779,1.898,.332,.174]],[0,6.667,0],fore)
    t.box(steel,[0,6.662,12.792],[1.379,.403,.086])
    for(const k of pair){
      t.box(signal,[k*1.256,6.677,12.788],[.787,.134,.068])
      t.box(joint,[k*.246,6.671,12.835],[.217,.167,.064])
      if(detail>1)t.box(glass,[k*.246,6.676,12.868],[.154,.112,.044])
    }
    t.box(brass,[0,6.305,12.356],[1.55,.116,.115])
    // A folded ranging package hangs from the truss at the waterline.
    t.loft(lip,[[-3.38,.61,.39,.22],[-1.08,1.01,.71,.52],[4.63,1.01,.71,.41],
      [5.43,.71,.56,.31]],[0,4.45,0],fore)
    objective(p,[0,4.43,5.434],.51)
  }
  // The machinery bay ends in a recessed thermal exhaust, with two
  // slotted pressure lines on the aft face of the cabin.
  t.loft(steel,[[-13.759,.871,.356,.22],[-10.698,1.641,.549,.44],
    [-8.716,1.59,.383,.241]],[0,9.476,0],fore)
  t.box(joint,[0,8.496,-13.543],[2.631,.739,.219],detail?.078:0)
  if(detail)for(const n of [-1,0,1])t.box(n?steel:accent,[0,8.496+n*.183,-13.641],[2.083,.078,.127])
  for(const k of pair){
    const root: V=[k*9.35,5.37,0]
    hullSide(p,root,k)
    // Shear webs and separate leading-edge conduits either side of the
    // bridge leave a triangular opening over the sounder.
    clad(p,hull,[[3.43,1.42,4.3,.93,.23,0],[7.97,.962,3.61,.58,-.41,-2.64]],
      [0,7.64,-.69],[[k,0,0],[0,1,0],[0,0,1]],[
        {on:foil,cuts:[.31,.76],lanes:[.42]},
      ])
    t.beam(carbon,[k*2.14,7.34,-7.89],[k*8.74,6.95,-11.36],1.63,2.48,.33)
    t.beam(lip,[k*2.54,8.05,-7.27],[k*7.88,7.79,-10.16],.32,.65,detail?.069:0)
    t.beam(steel,[k*3.43,6.25,9.78],[k*7.84,5.87,6.04],.88,1.18,detail?.14:0)
    t.beam(accent,[k*3.19,6.618,9.91],[k*7.86,6.266,5.93],.17,.42)
    // Slashed lateral frames break up the dark canopy from every oblique angle.
    t.beam(colour,[k*3.13,10.711,-1.03],[k*4.29,8.394,-.94],.216,.67,detail?.051:0)
    t.beam(lip,[k*2.65,10.314,3.81],[k*4.296,8.137,4.931],.232,.224)
    t.beam(steel,[k*2.61,9.373,8.08],[k*3.4,8.008,8.19],.155,.246)
    t.beam(accent,[k*3.29,8.042,8.69],[k*4.238,8.578,3.02],.136,.21)
    if(detail>0){
      t.beam(joint,[k*2.63,8.51,-6.82],[k*7.25,7.18,-3.49],.56,.49,.083)
      t.pipe(brass,[k*3.17,8.513,-6.52],[k*7.46,7.32,-3.487],.126,10)
      t.box(joint,[k*1.632,8.339,-11.345],[.784,1.092,1.51],.186)
      t.box(lip,[k*1.991,8.357,-11.277],[.254,.745,1.019])
    }
    outboard(p,k)
    sounderDrive(p,k)
    towBody(p,k)
  }
  temper(p,first,3)
}

function hullSide(p:Vessel,a:V,k:number){
  const {t,hull,colour,accent,signal,detail}=p
  const x=a[0]
  for(const z of [-8.13,5.17])saddle(p,x,z,2.59)
  t.loft(dark,[[-18.47,2.64,2.42,1.21,.46*k,.39],[-11.23,3.42,2.78,1.43],
    [5.66,3.42,2.78,1.43],[13.4,2.8,2.37,1.26,-.57*k,.03],
    [19.2,1.75,1.57,.87,-.91*k,.21],[20.15,1.18,1.06,.54,-.98*k,.27]],a,fore)
  coldDrive(p,[x+.46*k,5.76,-18.43],2.154,3)
  clad(p,hull,[[-18.85,2.16,1.37,1.05,.54*k,2],[-15.7,3.08,2.05,1.59,.39*k,2.057],
    [-12.06,3.31,1.68,.991,.06*k,1.57],[-11.18,3.12,1.403,.96,0,1.26]],a,fore,[
    {on:wraparound,cuts:[.39]},{on:wraparound,cuts:[.58],dogs:shoulders},{on:crown},
  ],true)
  clad(p,colour,[[-11.23,3.26,1.72,1.09,0,1.32],[-8.58,3.66,1.79,1.22,0,1.49],
    [4.64,3.66,1.79,1.22,0,1.49],[7.16,3.28,1.62,1.12,-.066*k,1.31]],a,fore,[
    {on:crown}, {on:[0,2,3,7],cuts:[.126,.438,.667,.901],dogs:shoulders}, {on:crown},
  ])
  clad(p,hull,[[7.27,3.18,1.47,.977,-.06*k,1.39],[13.05,2.91,1.42,.93,-.48*k,1.21],
    [18.24,2.05,1.12,.74,-.849*k,.896],[19.69,1.36,.79,.53,-.943*k,.59]],a,fore,[
    {on:wraparound,cuts:[.31,.78],dogs:shoulders}, {on:wraparound,cuts:[.66]}, {on:crown},
  ])
  t.loft(colour,[[8.8,.58,.31,.21,-.12*k,2.6],[13.62,.61,.299,.2,-.468*k,2.432],
    [17.73,.41,.18,.13,-.74*k,1.998]],a,fore)
  t.loft(hull,[[-10.37,1.83,.771,.352,-1*k,-1.93],
    [5.97,1.83,.771,.352,-1*k,-1.93],[12.98,1.16,.671,.291,-1.16*k,-1.741]],a,fore)
  // The sounding heads are blunt and gasketed. A vertical smoked window,
  // rather than a forward nozzle, encloses each set of nested receivers.
  t.loft(carbon,[[18.74,1.98,1.798,.93,-.91*k,.21],[20.14,1.36,1.18,.52,-.98*k,.267],
    [20.52,1.09,.91,.43,-1*k,.289]],a,fore)
  objective(p,[x-k,5.66,20.466],.73,0x245260)
  t.beam(accent,[x+k*1.92,8.222,7.24],[x+k*1.402,7.989,13.03],.136,.376)
  t.beam(accent,[x+k*1.422,7.996,12.989],[x+k*.29,7.38,18.29],.124,.324)
  // Exposed flank beneath the raised pressure hatch.
  t.box(joint,[x+k*3.614,6.826,1.004],[.24,.966,6.36],detail?.079:0)
  t.box(dark,[x+k*3.753,6.824,1.439],[.181,.76,4.729],detail?.057:0)
  corporateFace(p.g,3,[x+k*3.8435,6.824,1.439],[0,0,-k],[k,0,0],4.446,.593,detail)
  t.box(signal,[x+k*3.741,6.799,-1.543],[.166,.212,.853])
  // Raised, raked, ram-air ducts over the rear cores.
  clad(p,colour,[[-18.9,.69,1.93,.445,.968*k,4.87],
    [-17.17,1.39,2.22,.949,.854*k,4.65],[-14.15,1.425,1.64,.87,.798*k,4.13],
    [-12.58,1.247,.61,.412,.691*k,3.545]],a,fore,[
    {on:[0,2,3,7]}, {on:[0,2,3,7],cuts:[.25,.79]}, {on:shoulders},
  ],true)
  t.loft(glass,[[-19.08,.464,1.31,.309,.968*k,4.94],
    [-18.724,.598,1.455,.404,.968*k,4.94]],a,fore)
  t.beam(accent,[x+k*.911,12.16,-18.73],[x+k*.835,12.255,-17.126],.11,.71)
  t.beam(steel,[x+k*1.888,10.49,-17.79],[x+k*2.781,7.04,-12.76],.336,.439,detail?.072:0)
  t.box(hull,[x,8.564,-1.91],[4.327,.264,11.982],.112)
  cassette(p,x,8.696,1.55)
  louvre(p,x,8.696,-5.22,3.38,4.05,8)
  // A cold-rolled black break between the two ceramic forebody shells.
  // Each shoulder returns over the same 45 degree flat as its end cap.
  t.loft(joint,[[12.938,2.953,1.473,.94,-.473*k,1.211],
    [13.134,2.921,1.46,.927,-.488*k,1.205]],a,fore)
  t.loft(carbon,[[6.66,3.361,1.844,1.232,-.04*k,.04],
    [6.998,3.352,1.814,1.198,-.081*k,.049]],a,fore)
  t.loft(colour,[[15.15,.603,.57,.287,2.239*k,.024],
    [18.448,.282,.431,.177,1.168*k,.061]],a,fore)
  if(detail>0){
    seal(p,[x+k*3.402,4.916,4.214],k)
    // Filter cartridge pocket on the dry side of the sonar blister.
    t.box(joint,[x+k*3.684,6.812,-5.417],[.237,.889,3.777],.074)
    t.box(steel,[x+k*3.802,6.818,-5.433],[.101,.614,3.463])
    for(let j=0;j<6;j++){
      const z=-6.761+j*.529
      t.box(j===0?accent:carbon,[x+k*3.849,6.844,z],[.114,.461,.351])
      if(detail>1)t.box(lip,[x+k*3.899,6.759,z+.044],[.07,.143,.223])
    }
    t.beam(steel,[x+k*3.277,5.272,7.019],[x+k*2.289,5.403,12.813],.26,.186)
    t.beam(joint,[x+k*3.241,4.916,6.969],[x+k*2.305,5.066,12.783],.186,.205)
    t.box(steel,[x+k*3.344,5.151,-4.891],[.294,.692,5.03])
    for(let i=0;i<5;i++)t.box(i===4?accent:joint,[x+k*3.494,5.167,-3.255-.654*i],[.14,.366,.414])
    t.box(joint,[x,8.706,-.896],[3.046,.057,.212])
    // Inspection doors sit in the shadow beneath the upper pressure bay.
    t.beam(lip,[x+.967*k,12.235,-17.035],[x+k*.791,11.118,-14.143],.17,.671)
    t.loft(dark,[[-17.338,.649,.663,.217,2.041*k,4.918],
      [-15.363,.617,.527,.173,2.017*k,4.613]],a,fore)
    for(let i=0;i<3;i++)t.box(i===0?accent:steel,[x+k*2.67,10.289-.115*i,-16.826+i*.481],[.206,.579,.207])
    for(const s of pair){
      t.box(steel,[x+s*1.921,8.695,.826],[.147,.153,5.63],.041)
      t.box(carbon,[x+s*1.071,9.186,-15.642],[.527,.61,2.25],.093)
      t.box(steel,[x+s*1.679,8.683,-1.756],[.458,.107,.19])
      t.beam(joint,[x+s*1.38,8.17,8.119],[x+s*1.16-k*.49,7.938,12.762],.19,.113)
    }
    t.beam(signal,[x+k*1.425,6.515,16.695],[x+k*.801,6.193,18.997],.127,.14)
    t.box(brass,[x+k*3.42,5.522,2.841],[.21,.238,1.077])
    if(detail>1)for(let i=0;i<6;i++){
      const u=x+k*3.468
      t.box(i%3?steel:brass,[u,5.167,.947-i*.397],[.203,.46,.227])
    }
  }
}

/** A removable laboratory on the outer fin. Alpine has split collectors,
 * Ice an insulated umbilical and Badlands a finned deposition sampler. */
function outboard(p:Vessel,k:number) {
  const {t,hull,colour,theme,detail,accent,signal}=p
  const x=16.194*k, axes:[V,V,V]=[[k,0,0],[0,1,0],[0,0,1]]
  t.loft(steel,[[11.34,.861,6.45,.55],[14.06,.877,5.07,.55,.24,-1.531],
    [16.4,.59,2.73,.44,.49,-3.92]],[0,5.64,-6.784],axes)
  clad(p,hull,[[11.934,.552,4.821,.292],[14.04,.747,3.943,.579,.218,-1.31],
    [16.168,.39,1.811,.277,.497,-3.429]],[0,6.328,-7.486],axes,[{on:foil,lanes:[.28,.69]},{on:foil}])
  t.beam(colour,[k*12.23,5.674,-.779],[x,6.132,-8.14],.511,1.062,detail?.119:0)
  t.loft(colour,[[-15.45,.492,.766,.371],[-13.48,1.148,1.27,.867],
    [-8.57,1.148,1.27,.867],[-7.34,.62,.733,.392]],[x,6.401,0],fore)
  if(theme==='alpine'){
    for(const n of pair){
      t.loft(lip,[[-9.19,.494,.72,.31],[-5.91,.428,.43,.25],[-5.43,.341,.37,.19]],
        [x+n*.509,6.533,0],fore)
      t.box(steel,[x+n*.509,6.522,-5.455],[.417,.463,.178])
    }
    t.box(signal,[x,7.672,-11.02],[.216,.121,3.28])
  } else if(theme==='ice'){
    t.loft(hull,[[-13.29,.8,.53,.29],[-8.65,.81,.65,.44],[-6.5,.63,.437,.31]],
      [x,7.606,0],fore)
    t.box(brass,[x,7.617,-6.54],[.527,.523,.245],.058)
    if(detail)for(const n of pair)t.pipe(lip,[x+n*.38,8.115,-12.147],[x+n*.38,8.266,-8.743],.112,8)
  } else {
    t.loft(ceramic,[[-13.046,1.084,.496,.243],[-9.36,1.103,.501,.326],
      [-7.363,.758,.358,.191]],[x,7.318,0],fore)
    louvre(p,x,7.816,-11.217,1.46,3.097,7)
    t.pipe(brass,[x,6.67,-8.32],[x,6.67,-6.163],.459,14,.348)
  }
  t.box(accent,[x+k*1.139,6.538,-10.704],[.122,.281,3.182])
  if(detail)for(const z of [-12.95,-9.14]){
    t.box(joint,[x+k*1.151,6.117,z],[.207,.493,.49],.053)
    if(detail>1)t.box(lip,[x+k*1.288,6.11,z],[.113,.207,.232])
  }
}
