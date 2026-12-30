import { type Yard, rib, sides, zinc } from '../../../urban/admiralty/works'
import { pad, beacon, slab, weld } from '../../fabric/armour'
import { basalt, cold, marine, pier, rescue, sodium, trench } from '../../summits/section'
import { type Book, interval } from '../plan'
import { inland, returnWall } from '../reveal'
import { pilaster, lining } from '../tracery'
import { coil, gallery, shutter, walk } from './works'
import { heatCaps } from './exchange'
import { apron, heatDeck } from './heatDeck'

export function thermalWorks(book:Book) {
  // A dry trench below the public gallery, open through to the ground.
  // The service cross-head below it follows the south abutment rather
  // than turning the full space between the two jaws into a solid.
  book('Frost brine cut',[
    interval(2736,3136,-2508,-1016,-417,-68),
    interval(3732,4140,-2624,-1858,-399,-54),
    interval(3654,3865,-1968,-1356,-323,-66),
    interval(3087,3934,-1640,-1031,-350,-85),
    interval(3176,3701,-1487,-1045,-93,47),
    interval(2770,2980,-1513,-1070,-80,107),
    interval(3769,4113,-2540,-1947,-67,169),
  ],trenchWorks)
  book('Frost heat recovery',[
    interval(2820,3746,-2740,-1923,-234,295),
    interval(2900,3690,-2776,-2134,272,420),
    interval(2988,3586,-2720,-2207,401,505),
    interval(2992,3148,-2674,-2342,488,618),
    interval(3403,3569,-2662,-2296,488,567),
    ...[-2389,-2483,-2577].flatMap(z=>[
      interval(3080,3235,z-16,z+16,499,572),
      interval(3188,3485,z-16,z+16,490,524),
    ]),
  ],boiler)
}

function trenchWorks(d:Yard) {
  const {box,t,mid,fine}=d
  // Recesses between the service decks reveal the grounded rock. The
  // inboard leg carries the public lift, the other returns into the bank.
  pad(d,2928,-1773,374,1459,-415,-178,39,basalt,4.6)
  pad(d,2928,-1773,384,1466,-182,-72,42,marine,3.77)
  pad(d,3938,-2241,392,753,-398,-57,46,d.spine,4.41)
  pad(d,3759,-1662,202,605,-322,-69,35,basalt,2.95)
  pad(d,3511,-1346,838,579,-348,-169,47,d.service,5.9)
  pad(d,3510,-1342,842,592,-175,-88,43,d.spine,3.15)
  const side=returnWall(d,3120,-2091)
  for(const u of [-197,-42,113,268]){
    shutter(side,u,-274,-5.62,111,139)
    gallery(side,u,-124,-.36,115,32,65+u)
    if(fine)walk(side,u-61,u+61,-149,.49)
  }
  // Low services beneath the apron. Separate the power room from the
  // intake gallery by a broad pressure relief joint and maintenance walk.
  gallery(d,2928,-123,-1040.74,231,37,52)
  for(const x of [2826,3022])coil(d,x,-1043.98,-375,-201,73,4)
  for(const x of [3210,3404,3598,3792]) {
    shutter(d,x,-255,-1056.94,151,124)
    pilaster(d,x+85,-1056.97,-318,-193,23,14.51,d.lip,1,x===3404)
  }
  gallery(d,3515,-126,-1046.38,643,33,38)
  if(mid)walk(d,3169,3855,-148,-1046.49)
  pad(d,3438,-1268,512,423,-91,21,34,d.hull,3.17)
  for(const x of [3288,3438,3588]){
    shutter(d,x,-34,-1056.59,118,84)
    if(mid)lining(d,x,14,-1057.06,119,10,3,marine,4)
  }
  // Snow fences channel melt into an open warm grate with separate
  // coils. The visible gap is framed by the two collector headers.
  for(const s of sides)t.pipe(weld,[3247,31,-1264+122*s],[3631,31,-1264+122*s],
    12.68,fine?20:10)
  for(let i=0;i<9;i++){
    const x=3261+44*i
    box(trench,x,25,-1264,26,15.7,279,3.51)
    box(i===6?rescue:d.lip,x,35,-1264,17,13.2,192,2.16)
    if(mid)for(const a of sides)
      box(weld,x+a*6,41,-1264,3.61,4.07,177,.58)
  }
  pad(d,2874,-1294,202,424,-76,72,21,d.lip,2.39)
  gallery(d,2874,34,-1082.29,124,25,39)
  for(const x of [2819,2929]){
    pad(d,x,-1294,61,303,70,94,8,marine,1.5)
    beacon(d,x,93.97,-1187,2.93)
  }
  pad(d,3929,-2245,311,567,-64,149,39,marine,3.14)
  const out=returnWall(d,4084.5,-2245)
  for(const x of [-181,-60,61,182])coil(out,x,-.46,-35,113,73,4)
  gallery(d,3929,93,-1961.87,189,33,41)
}

function boiler(d:Yard) {
  const {box,t,mid,fine}=d
  // Warm equipment is keyed into the seam below the weather station.
  // A dark chamber at the mouth accepts the vertical return lines.
  pad(d,3283,-2344,915,784,-229,279,47,basalt,5.25)
  const front=-1952
  for(const x of [2914,3652]) {
    pilaster(d,x,front-.35,-186,259,81,25.39,d.spine,1,true)
    box(rib,x,56,front+14.36,31,199,17,2.9)
  }
  slab(d,[3283,6,614,362,[38,38,74,74]],front-18,front+3,trench,2.36)
  for(let i=0;i<6;i++){
    const x=3033+100*i
    coil(d,x,front+2.71,-115,126,79,4+i)
    if(mid){
      box(marine,x,147,front+4.8,76,17.7,11.2,2.13)
      box(i===4?sodium:cold,x,149,front+10.21,41,2.65,1.38)
    }
  }
  gallery(d,3283,232,front-.64,591,41,69)
  if(fine)walk(d,2991,3575,196,front+.33)
  pad(d,3295,-2460,778,618,274,413,43,marine,3.97)
  d.g.heatedFloor(()=>apron(d))
  pad(d,3287,-2470,589,489,407,498,41,d.hull,4.23)
  gallery(d,3287,460,-2226.02,424,36,41)
  const rear=inland(d,3287,-2714.5)
  if(mid)lining(rear,0,452,-.36,398,51,8,d.spine,3)
  // An unequal pair of collector hoods flanks an open interstage
  // pipe run. Sleeves penetrate the caps and engage both end walls.
  for(const s of sides){
    const x=s<0?3069:3486,h=s<0?596:545,z=s<0?-2505:-2484
    pier(d,d.spine,[x-69,x+69,490,h,z-155,z+155],14,2.69,{
      front:[[500,h-12,'return',14]],rear:[[502,h-12,'return',16]],
    })
    pad(d,x,z,148,319,h-5,h+8,17,marine,1.4)
  }
  // The uncovered structural collars collect snow. Thermally active
  // blades, grilles, vehicle ways and melt channels retain their stock.
  d.g.heatedFloor(()=>{
    heatCaps(d)
    heatDeck(d)
  })
  for(const z of [-2389,-2483,-2577]){
    // Two square flanges take the expansion joint across a 45° offset.
    const shell=z===-2483?zinc:d.lip, n=fine?22:12
    // Each pipe ends inside its gland. Leave the bend core to the
    // casting so the outer facets never share a face across the turn.
    t.pipe(shell,[3084,557,z],[3167.58,557,z],10.3,n)
    t.pipe(shell,[3178.5,552.5,z],[3214.5,516.5,z],10.3,n)
    t.pipe(shell,[3225.42,512,z],[3482,512,z],10.3,n)
    for(const [x,y] of [[3174,557],[3219,512]]){
      box(marine,x,y,z,26.11,25.63,27.17,4.52)
      if(mid)box(zinc,x,y,z+13.45,12.22,11.17,1.67,1.51)
    }
    for(const x of [3258,3370]){
      box(weld,x,506,z,22,29.37,29.17,3.7)
      if(mid)box(cold,x,520,z,7.49,1.76,17.24)
    }
  }
}
