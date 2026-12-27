import { plinth, type Yard } from '../../../urban/admiralty/wing/framing'
import { station } from '../../freightwing/station'
import { type Station, type Point, tile, metal, plate, rail, rect,
  pocket, marking, sides, guard, beacon } from './sill'
import { grove } from './larch'
import { escalator } from './flight'

const chalk = metal.ceramic(0xdcd5bc)
const limestone = metal.grit(0xbcb8a1)
const slate = metal.grit(0x424f4d)
const bronze = metal.satin(0x97744f)
const glass = metal.glass(0x39575a)
const warm = metal.optic(0xefd2a3)
const deep = metal.enamel(0x284b45)
const level = 39.62

// Pressure fingers extend to the same four apron stations as the former
// interchange. The outboard pair share a short throw. The middle pair
// have elongated rain hoods and hot-air grilles for the longer boarding.
function finger(d: Station,x: number,index: number) {
  const {front:f, top, dark, steel, seal, band, mid, fine, glow}=d
  const z=index===1||index===2?144.4:141.3
  const w=33.466
  const knee: Point[]=[[x-w,0],[x-w,12.273],[x-w+6.318,18.591],
    [x+w-6.318,18.591],[x+w,12.273],[x+w,0]]
  rail(f,knee,4.829,121.866,z+4.531,chalk,slate,dark)
  rail(f,knee,1.184,z+4.531,z+5.213,bronze,steel)
  plate(f,[[x-w+.321,.038],[x+w-.321,.038],[x+w-.321,11.721],
    [x+w-6.876,18.276],[x-w+6.876,18.276],[x-w+.321,11.721]],
    121.811,z,deep,steel,.864,band)
  const name=['BAGGAGE','REGIONAL','ORBITAL','CUSTOMS'][index]
  marking(d,x,12.914,z,30.537,5.936,name)
  for (let i=-1;i<=1;i++) {
    const q=x+13.741*i
    pocket(d,f,q-6.212,q+6.212,.01,9.73,z,tile.glazing,1.564,fine?4:2)
    if(!mid)continue
    const v=z+1.877
    plate(f,rect(q-3.833,q+3.833,.02,5.084,.584),z+.132,v,dark,steel,.143)
    for(const s of sides) {
      const a=q+s*1.673
      plate(f,rect(a-1.558,a+1.558,.047,4.672,.232),v-.059,v+.276,glass,bronze,.104)
      rail(f,[[a-1.246,3.681],[a+1.244,3.681]],.177,v+.189,v+.385,warm,seal)
      if(!fine)continue
      const b=q+s*.568
      d.t.pipe(steel,[b,1.534,v+.421],[b,2.744,v+.421],.068,7)
      for(const h of [1.57,2.697])d.t.pipe(steel,[b,h,v+.264],[b,h,v+.437],.062,7)
    }
    if(!fine)continue
    rail(f,[[q-3.926,5.363],[q+3.927,5.363]],.853,z+1.077,v+3.937,steel,dark,seal)
    rail(f,[[q-3.27,5.162],[q+3.271,5.162]],.221,v+3.81,v+4.047,warm,seal)
    d.g.lamp([q,5.102,v+4.061],warm[0],2.896,-1)
  }
  for (const s of sides){
    const a=x+s*25.687
    rail(f,[[a,.184],[a,12.057]],5.628,z-.36,z+2.746,slate,steel)
    rail(f,[[a,1.264],[a,10.769]],1.046,z+2.671,z+3.126,glow,dark)
    const u=x+s*16.192,h=18.591+4.829/2
    plate(top,rect(u-6.692,u+6.692,-z-1.461,-124.115,2.847),h-.232,h+1.861,steel,slate,.366)
    pocket(d,top,u-5.573,u+5.573,-z+.461,-125.577,h+1.861,tile.vent,1.271,mid?3:1)
    if(mid)marking(d,x+s*20.795,12.929,z,6.841,5.677,'ABCD'[index])
  }
}

// Side lights stop short of the glazed umbilical. The high bypass is
// set behind the overhang, with twin lift cars rising to the garden.
function arrivals(d: Station) {
  const {yard,front:f,back,top,dark,leg,seal,steel,mid,fine}=d
  plinth(yard,yard.p.frame,0,-11,215,134,level,19.53)
  for(const [i,k] of [-.766,-.241,.241,.766].entries())finger(d,192.33*k,i)
  for(const s of sides) {
    const side=d.end(s)
    for(const [a,b] of [[-121.66,-27.133],[28.772,99.832]]) {
      const l=s===1?-b:a,r=s===1?-a:b
      pocket(d,side,l,r,7.218,32.461,215,tile.ribbon,3.981,mid?8:3)
    }
    const x=s*94.261
    plate(f,rect(x-8.736,x+8.736,.029,48.733,2.211),118.412,133.683,slate,leg,.828,limestone)
    for(const j of sides){
      const u=x+j*3.613
      rail(f,[[u,2.162],[u,46.713]],6.185,133.332,134.289,glass,dark)
      const q=s===j?28.344:6.321
      plate(f,rect(u-3.278,u+3.278,q-3.814,q+3.814,.816),134.02,135.364,deep,steel,.481,chalk)
      rail(f,[[u-2.611,q-1.814],[u+2.648,q-1.814]],.337,135.163,135.711,warm,dark)
      if(!fine)continue
      for(let i=0;i<8;i++){
        const h=3.947+i*5.721
        rail(f,[[u-3.498,h],[u+3.498,h]],.244,134.123,134.471,bronze,seal)
      }
    }
    plate(top,rect(x-10.348,x+10.348,-137.181,-115.491,3.421),47.036,50.747,chalk,slate,.723,bronze,dark)
    for(const [a,b] of [[21.47,82.559],[105.85,192.266]]) {
      const l=s===1?a:-b,r=s===1?b:-a
      pocket(d,f,l,r,23.268,36.657,123,tile.ribbon,4.071,mid?7:3)
      rail(f,[[l,37.697],[r,37.697]],2.336,122.824,130.626,limestone,slate,seal)
      rail(f,[[l+1.621,37.014],[r-1.667,37.014]],.342,130.439,130.863,warm,dark)
    }
  }
  for(let i=-3;i<=3;i++){
    const x=i*54.383
    pocket(d,back,x-22.72,x+22.72,1.234,18.212,145,tile.shutter,3.164,mid?3:1)
    pocket(d,back,x-23.638,x+23.638,20.571,34.34,145,tile.offices,2.591,mid?5:2)
  }
  pocket(d,f,-11.219,11.219,.017,17.316,123,tile.glazing,6.476,mid?5:2)
  plate(f,rect(-20.171,20.171,22.847,36.472,3.548),122.839,130.567,deep,leg,.751,bronze)
  marking(d,0,29.607,130.567,39.41,8.327,'TRANSFER')
}

// The permanent building ends at the deep glazed wall. Two galleries
// project independently under the open trellis, leaving a triple-height
// well opposite the public lifts.
function spine(d: Station) {
  const {top,front:f,back,mid,fine,dark,steel,seal,leg}=d
  const front=-23.573, rear=-135.819
  const body=rect(-201.739,201.739,-front,-rear,13.241)
  plate(top,body,level-.259,116.514,slate,leg,2.381,limestone)
  const bays=[[-186.127,-82.358],[-77.991,23.214],[27.813,186.446]]
  for(const [i,[l,r]] of bays.entries()){
    const q=(l+r)*.5
    for(const [j,[b,h]] of [[42.289,67.123],[71.146,90.731],[93.471,111.641]].entries()){
      pocket(d,f,l,r,b,h,front,j===1?tile.offices:tile.glazing,4.061,mid?(fine?13:7):3)
      if (j===0 || mid) {
        const x0=l+2.658,x1=r-2.674
        rail(f,[[x0,h+.511],[x1,h+.511]],1.425,front-.174,front+7.611,bronze,dark,seal)
        rail(f,[[x0+.714,h+.164],[x1-.711,h+.164]],.315,front+7.464,front+7.852,warm,leg)
      }
    }
    pocket(d,back,-r,-l,45.132,78.482,-rear,tile.ribbon,4.63,mid?8:3)
    pocket(d,back,-r,-l,82.163,109.88,-rear,i===1?tile.vent:tile.offices,3.711,mid?7:2)
    const h=116.514,z=-93.523, w=(r-l)*.5-3.96
    plate(top,rect(q-w,q+w,-z-23.824,-z+23.824,5.162),h-.21,h+3.416,steel,dark,.641)
    const m=i===2?3:2
    for(let j=0;j<m;j++){
      const a=q-w+3.824,b=q+w-3.871,stride=(b-a)/m
      const x=a+(j+.5)*stride
      pocket(d,top,x-stride*.462,x+stride*.462,-z-18.822,-z+18.774,h+3.416,
        i===1?tile.vent:tile.grating,2.617,mid?4:1)
    }
  }
  for (const s of sides) {
    const a=78.163*s
    pocket(d,d.end(s),a-38.265,a+38.265,45.754,75.284,201.739,tile.ribbon,3.881,mid?7:3)
    pocket(d,d.end(s),a-38.264,a+38.264,81.294,109.417,201.739,tile.offices,4.532,mid?6:2)
    beacon(d,172.462*s,-115.311,119.93,124.671,s===1)
  }
}
// The load path runs through paired rainwater piers. The inside leg
// contains a copper downpipe, and the other catches the canopy chord.
function pier(d: Station,x: number,z: number,h: number,s: number) {
  const {front:f,top,seal,dark,leg,steel,t,mid,fine}=d
  const knot=h-23.725
  const frame:Point[]=[[x,level-.181],[x,knot],[x+s*19.896,knot+19.896]]
  rail(f,frame,11.824,z-19.174,z,limestone,slate,dark)
  rail(f,frame,7.516,z,z+1.341,deep,leg)
  const seat=x+s*3.357
  plate(top,rect(seat-11.387,seat+11.387,-z-5.681,-z+21.652,5.313),level-.12,level+6.158,
    chalk,slate,.674,bronze)
  const q=x-s*6.291
  t.pipe(bronze,[q,level+5.718,z-8.736],[q,h-1.262,z-8.736],2.443,mid?12:7)
  const p:Point[]=[[x,level+7.443],[x,knot-.508],[x+s*13.439,knot+12.931]]
  rail(f,p,2.329,z+1.18,z+1.797,seal,dark)
  rail(f,[[x,level+8.761],[x,knot-2.676]],.686,z+1.692,z+2.162,warm,dark)
  if (!mid) return
  for (let j=0;j<5;j++) {
    const y=level+7.394+j*(knot-level-11.326)*.25
    t.pipe(steel,[q,y-.713,z-8.736],[q,y+.717,z-8.736],2.896,fine?12:8)
    if(fine)for (const a of sides) {
      const u=x+a*2.621
      rail(f,[[u-.839,y],[u+.839,y]],.421,z+1.032,z+1.732,bronze,dark)
    }
  }
}

// There is no opaque roof across the planting. Individually flashed
// rooflights bridge the main girders. Gaps between louvres and glass
// remain open to the sky, bringing light into the three-storey space.
function canopy(d: Station,l: number,r: number,z: number,h: number,west: boolean) {
  const {top,front:f,dark,leg,steel,seal,mid,fine}=d
  const rear=-45.731, b=-z+12.888, y=h-6.726
  const depth=17.881
  const tie=h-3.217
  const eave=rect(l,r,-z,-z+depth,6.892)
  plate(top,eave,y-4.136,h,chalk,limestone,1.624,chalk,slate)
  plate(f,rect(l+8.246,r-8.181,y-2.657,h-1.726,2.337),z-.108,z+1.236,
    deep,dark,.612,bronze)
  for(const s of sides){
    const a=s<0?l+12.831:r-31.859
    rail(f,[[a,y+.784],[a+18.43,y+.784]],1.468,z+1.061,z+1.581,warm,dark)
    beacon(d,s===1?r-12.418:l+12.174,z-7.461,h,h+2.256,s>0)
  }
  const n=west?6:5, stride=(r-l-22.489)/n
  const base=l+11.174
  for(let i=0;i<=n;i++){
    const x=base+stride*i
    const q=rect(x-4.127,x+4.127,b,-rear,3.219)
    plate(top,q,y-.614,h+1.221,limestone,slate,.841,chalk,dark)
    rail(top,[[x,b+3.641],[x,-rear-4.456]],1.976,h+1.137,h+1.634,bronze,dark)
    if(!i)continue
    const a=x-stride+3.477,c=x-3.369
    const w=c-a
    // Retain true 3.5 m ventilation gaps and an open centre strip.
    const slots=west?5:4
    const pitch=(-rear-b-3.66)/slots
    for(let k=0;k<slots;k++){
      const p=b+1.831+k*pitch
      if (k===2)continue
      plate(top,rect(a,c,p,p+pitch-3.533,1.366),tie-.287,tie+.431,glass,
        steel,.192,steel,glass)
      if(mid)for(const end of sides) {
        const u=end===1?p+.743:p+pitch-4.328
        rail(top,[[a+.538,u],[c-.511,u]],.834,tie+.292,tie+1.184,bronze,dark)
      }
      if(!fine)continue
      for(const u of [a+w*.33,a+w*.67]){
        rail(top,[[u,p+.579],[u,p+pitch-3.948]],.334,tie+.368,tie+.856,leg,seal)
      }
    }
  }
  // Rear bearings transfer roof load into the solid spine. The right
  // shelter is seated a full storey below the western roof.
  const foot=west?116.321:109.735
  plate(top,rect(l+8.141,r-8.262,26.124,47.932,4.834),foot,h-.42,slate,steel,1.145,limestone)
  if(west) {
    pocket(d,f,l+18.422,r-18.854,117.566,h-2.637,-26.124,tile.ribbon,2.821,mid?11:3)
    const x=l+59.972
    marking(d,x,h-5.732,z+1.236,54.433,6.324,'HIGH GARDENS')
  }else if(mid) {
    const a=l+44.372,c=r-41.273
    for(let i=0;i<16;i++){
      const x=a+i*(c-a)/15
      rail(f,[[x,y-1.318],[x,y+3.414]],1.417,z+1.028,z+1.898,i%4===0?chalk:bronze,seal)
    }
  }
}

// The lower gallery reaches the first line of piers. Independent upper
// bridges are cut back, keeping a free view through the middle well.
function terrace(d: Station,l: number,r: number,y: number,z: number,upper: boolean) {
  const {top,front:f,dark,seal,mid,fine}=d
  plate(top,rect(l,r,-z,28.483,6.841),y-5.641,y,chalk,limestone,1.353,bronze,slate)
  const k=y-3.387
  rail(f,[[l+8.134,k],[r-8.169,k]],1.976,z-.278,z+1.307,deep,dark)
  rail(f,[[l+10.628,k-.368],[r-10.64,k-.368]],.542,z+1.238,z+1.624,warm,seal)
  guard(d,f,l+8.252,r-(upper?8.534:16.643),y,z-2.043)
  grove(d,l+10.633,r-10.337,y,z-16.673,upper?5:4,upper?13.173:19.468,upper?31:24)
  if(!mid)return
  const n=fine?9:5
  for(let i=0;i<n;i++){
    const q=l+10+(r-l-20)*(i+.5)/n
    rail(f,[[q,y-5.887],[q,y-1.312]],1.314,z-.647,z+1.791,bronze,dark,seal)
  }
}

export function conservatory(yard: Yard) {
  const d=station(yard)
  const {top,front:f,leg,steel,dark,mid,fine}=d
  arrivals(d)
  spine(d)
  // Deliberately different structural bays, lengths and cornice heights.
  canopy(d,-210.227,22.117,81.831,131.277,true)
  canopy(d,31.996,210.326,64.612,115.727,false)
  for(const [x,z,h,s] of [[-189.627,74.386,131.277,1],[3.524,73.261,131.277,-1],
    [50.279,57.813,115.727,1],[191.529,58.163,115.727,-1]]) pier(d,x,z,h,s)
  // A service lift at the rear of the split carries both walkways.
  plate(f,rect(17.238,38.164,level-.193,119.241,5.456),-34.678,20.631,deep,slate,1.62,bronze,dark)
  pocket(d,f,20.177,35.313,level+2.761,113.841,20.631,tile.glazing,3.987,mid?3:1)
  terrace(d,-194.862,-60.516,80.482,42.129,false)
  terrace(d,32.116,193.622,71.263,32.92,true)
  // Local columns support the gallery edges; the open pathway between
  // their footprints runs unimpeded to the rain shelter and the lifts.
  for (const [x,z,h] of [[-177.379,35.114,76.432],[-78.218,35.342,76.491],
    [48.717,25.182,67.536],[176.271,24.994,67.554]]) {
    plate(top,rect(x-4.991,x+4.991,-z-5.478,-z+5.147,2.736),level-.146,h,leg,deep,.611,chalk)
    rail(f,[[x,level+1.638],[x,h-1.976]],1.164,z+5.216,z+5.882,warm,dark)
  }
  const y=level+.132
  plate(top,rect(-207.477,207.414,-116.721,22.517,12.274),level-.189,y,limestone,slate,.126,chalk)
  // The promenade falls back to the lift and the lower glass wall.
  // The edge strips end at the reveals so neither gate has a step.
  const ramp=(l: number,r: number,z: number,run: number)=>{
    const s=Math.sign(run)
    const path:Point[]=[[-z-run,level-.021],[-z+.289*s,level-.021],
      [-z+.289*s,y-.004],[-z+.032*s,y-.004]]
    if(run<0)path.reverse()
    plate(d.end(1),path,l,r,slate,limestone,0,slate,slate)
  }
  ramp(-75.184,75.184,116.716,4.921)
  ramp(-176.147,178.083,-22.411,-1.471)
  escalator(d,y,80.482)
  // Landscaped approach. Leave generous walkways to the lift banks
  // and a clear central sight-line from the Transfer sign.
  grove(d,-164.147,-90.732,y,60.674,4,24.421,8)
  grove(d,-66.751,-13.136,y,29.167,3,30.244,19)
  grove(d,66.916,172.343,y,46.377,5,20.644,37)
  for(const s of sides){
    const l=s===1?115.283:-189.823,r=s===1?189.823:-115.283
    grove(d,l,r,y,98.262,4,12.852,s===1?45:6)
    const a=94.261*s
    const p:Point[]=[[a,-116.173],[a,-90.343],[a+18.524*s,-71.819],[a+18.524*s,-64.371]]
    rail(top,p,4.576,y-.131,y+.211,slate,dark)
    rail(top,p,.764,y+.211,y+.323,bronze,leg)
    if (mid) {
      guard(d,f,l+1.317,r-1.317,level,119.637)
      for(let i=0;i<(fine?12:5);i++){
        const u=l+2.524+(r-l-5.048)*i/(fine?11:4)
        rail(top,[[u,-115.919],[u,-113.528]],.694,y-.118,y+.287,i%3?steel:warm,dark)
      }
    }
  }
}
