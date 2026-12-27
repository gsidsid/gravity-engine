import { metal } from '../../port/metalwork'
import { sides } from './plan'
import { amber, black, cast, door, frame, nickel, plate, type Shop, window } from './shop'

const copper=metal.turned(0x957565)
const steel=metal.grate(0x636869)
const rubber=metal.elastic(0x201f1e)

// Each independent access lock faces a diagonal stop on the ring. The
// four roll-up machine shutters are set above the smaller escape doors.
// All dimensions are measured from the clipped flat, along its normal.
function lock(q:Shop,a:number,i:number) {
  const {id,m,lod,fine}=q
  const setback=id==='serevin'?39.8:id==='tenrib'?39.73:40.06
  const f=frame(q,a)
  const z=setback*Math.SQRT1_2
  const x=i%2?3.22:-3.22
  const width=id==='serevin'?4.48:id==='tenrib'?6.13:5.79
  f.box(m.lining,x,23.304,z+.074,width,2.576,.25)
  f.box(m.stanchion,x,23.207,z+.212,width-.71,2.281,.19)
  f.box(cast,x,24.442,z+.223,width+.51,.362,.668)
  f.box(nickel,x,22.057,z+.397,width+.68,.147,.716)
  f.box(black,-x,23.317,z+.064,4.45,1.63,.216)
  if(!lod)return
  const leaf=(width-.876)*.5
  for(const h of sides){
    f.box(door,x+h*.5*(leaf+.038),23.24,z+.31,leaf,2.16,.108)
    f.box(window,x+h*.5*(leaf+.038),23.776,z+.379,leaf-.245,.37,.046)
    f.box(nickel,x+h*.24,23.09,z+.408,.049,.412,.119)
    f.box(i%2?m.band:amber,x+h*1.09,24.424,z+.579,.59,.079,.094)
  }
  for(let j=-1;j<=1;j++)f.box(plate,-x,23.306+j*.38,z+.235,4.03,.228,.239)
  if(!fine)return
  f.box(rubber,x+width*.5-.143,23.428,z+.239,.259,.471,.184)
  f.box(amber,x+width*.5-.143,23.562,z+.339,.179,.061,.053)
  for(const h of sides){
    f.box(nickel,-x+h*1.45,23.308,z+.362,.076,1.44,.119)
    f.box(steel,x+h*.5*(leaf+.038),22.398,z+.369,leaf-.211,.321,.079)
  }
}

// Glazed return beneath the pearl fins. The copper riser on the
// exposed cheek supplies the flush nozzles along the light well.
function flush(q:Shop,a:number) {
  const {t,m,lod,fine}=q
  const f=frame(q,a)
  const z=29.3*Math.SQRT1_2
  f.box(black,0,32.371,z+.038,14.51,2.8,.285)
  f.box(window,0,32.536,z+.172,13.79,2.127,.239)
  f.box(copper,0,31.276,z+.231,15.01,.488,.656)
  const r=23.3*Math.SQRT1_2
  f.box(m.stanchion,-.906,63.12,r+.04,4.41,52.22,.31)
  f.box(black,-.972,63.94,r+.194,2.38,49.18,.205)
  f.box(copper,-1.827,63.87,r+.292,.476,47.62,.257)
  if(!lod)return
  t.pipe(copper,f.at(-.367,40.68,r+.407),f.at(-.367,86.48,r+.407),.182,fine?16:10)
  for(let j=-3;j<=3;j++) {
    f.box(j%2?m.jacket:m.band,j*1.863,32.67,z+.295,.135,2.316,.162)
    const h=63.17+j*6.86
    f.box(m.lining,-1.02,h,r+.338,2.41,.74,.38)
    f.box(m.armour,-.87,h,r+.55,2.01,.421,.187)
    if(fine) {
      f.box(nickel,-.35,h,r+.645,.591,.224,.153)
      f.box(black,-1.38,h,r+.662,.47,.118,.061)
    }
  }
}

// The foundation intake, tensioner housings and orange upper beam
// use repeated service centres. The lifting rails remain clear.
function tensioner(q:Shop,a:number) {
  const {m,lod,fine}=q
  const f=frame(q,a)
  const z=35.18*Math.SQRT1_2
  const r=33.43*Math.SQRT1_2
  f.box(cast,0,33.884,z+.046,15.84,7.92,.246)
  f.box(black,-2.67,33.819,z+.199,9.53,6.117,.13)
  f.box(m.band,5.07,34.11,z+.211,4.66,6.85,.29)
  f.box(m.lining,0,103.57,r+.046,10.58,3.21,.217)
  for(const h of sides) {
    f.box(plate,h*2.47,103.51,r+.18,4.53,2.34,.215)
    f.box(m.stanchion,h*7.68,34.06,z+.234,1.14,8.51,.687)
  }
  if(!lod)return
  for(let j=-3;j<=3;j++)f.box(j===3?nickel:plate,-2.71,33.81+j*.786,z+.382,9.06,.464,.389)
  for(const h of sides) {
    f.box(cast,-2.67+h*2.39,33.801,z+.572,.386,6.49,.21)
    f.box(cast,5.126+h*1.022,34.178,z+.366,1.19,5.62,.231)
    f.box(steel,5.126+h*1.022,34.449,z+.501,.79,4.59,.133)
    f.box(nickel,h*3.86,103.527,r+.329,.122,2.47,.17)
    f.box(m.band,h*2.4,103.714,r+.302,2.31,.28,.13)
    if(!fine)continue
    for(const j of [-1,1]){
      f.box(nickel,5.126+h*1.022,34.446+j*1.57,z+.624,1.307,.202,.129)
      f.box(cast,h*1.852,103.568+j*.964,r+.339,1.45,.157,.181)
    }
  }
}

// Interlocked armoured pressure doors. The lower sill is crossed by
// two shutter rails while the upper embrasure sits behind a rain hood.
function bunker(q:Shop,a:number,i:number) {
  const {m,lod,fine}=q
  const f=frame(q,a)
  const r=40.06*Math.SQRT1_2
  const z=33.85*Math.SQRT1_2
  const y=31.72*Math.SQRT1_2
  f.box(cast,0,27.071,r+.047,19.948,4.617,.264)
  f.box(black,0,27.7,r+.16,18.703,2.079,.156)
  f.box(plate,0,28.859,r+.244,19.396,.569,.711)
  f.box(black,0,51.418,z+.087,12.944,9.42,.261)
  f.box(m.armour,0,51.324,z+.262,11.847,8.33,.261)
  f.box(black,0,90.322,y+.061,12.177,4.27,.21)
  f.box(m.stanchion,0,90.89,y+.233,10.952,2.74,.37)
  for(const h of sides) {
    f.box(cast,h*5.311,51.371,z+.383,1.62,9.072,.389)
    f.box(i%2?m.stanchion:m.armour,h*7.841,27.779,r+.315,1.749,4.741,.56)
  }
  if(!lod)return
  for(const h of sides) {
    f.box(window,h*3.318,27.582,r+.25,5.86,1.35,.181)
    f.box(steel,h*2.321,52.64,z+.387,3.41,4.94,.192)
    f.box(nickel,h*5.34,51.73,z+.568,.232,6.187,.137)
    for(let j=0;j<4;j++)f.box(m.lining,h*2.31,50.632+j*1.318,z+.48,3.63,.62,.261)
    if(!fine)continue
    for(const u of [-2.82,2.82])f.box(plate,h*5.338,51.648+u,z+.649,.875,.66,.106)
    f.box(m.lining,h*4.26,90.983,y+.434,1.39,2.74,.257)
    f.box(m.band,h*4.25,91.587,y+.567,1.202,.32,.126)
  }
  f.box(door,0,48.367,z+.412,8.73,.733,.286)
  f.box(m.lining,0,90.558,y+.42,6.11,1.52,.163)
  for(let j=-2;j<=2;j++)f.box(plate,1.143*j,90.573,y+.512,.726,1.27,.184)
}

export function returns(q:Shop) {
  for(let i=0;i<4;i++) {
    const a=(i+.5)*Math.PI/2
    lock(q,a,i)
    if(q.id==='serevin')flush(q,a)
    else if(q.id==='tenrib')tensioner(q,a)
    else bunker(q,a,i)
  }
}
