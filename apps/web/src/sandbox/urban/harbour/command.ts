import { core, web, windows } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { label } from '../../port/legends'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { metal, formedTube, gland, press, milled } from '../../port/metalwork'
import { type Chord, foil, sweep } from '../terminal/profiles'
import { type Wing, sides, hall, entry, girder, cooler, glow, rail, zinc, bronze, alloy, steel, lining } from './shop'
import { railHall } from './rail'
import { orchard } from './gardens'

// North Channel. Harbor control can see out over the deckhouses on the
// neighbouring slips. Its cab projects out of a pair of deep, walkable
// trusses, with a swept thermal break above the inclined windscreen.
function pilotage(b:Wing) {
  const {g,u,h,detail,shell,trim,flank,frame,oxide,dark,cold,dry}=b
  hall(b,0,-54,188,28,0,68,frame,tile.offices,10)
  hall(b,0,2,110,32,0,21,flank,tile.glazing,9)
  entry(b,0,34,label.lift)
  const nose=dry?82:cold?74:79
  const hood:Chord[]=[
    [-u,83,-32,34,7,8],[-197,87,-55,49,10,6],[-138,94,-71,nose-2,14,3],
    [-63,96,-73,nose,14],[61,96,-73,nose,14],[142,95,-70,nose-1,13,3],
    [200,89,-51,55,9,6],[u,86,-31,35,7,7],
  ]
  if(!detail){
    foil(g,hood,shell,trim,dark,flank)
    core(g,0,3,[
      [49,118,38,14,lining,0,-8],[57,159,53,21,frame],[62,182,61,23,oxide],
      [66,176,58,21,shell],[68,168,56,18,frame],
      [79,168,56,18,windows(tile.offices,tile.vent,tile.ribbon,flank)],
      [81,172,58,18,frame],[83,170,60,18,trim],[93,175,66,20,b.glass],[96,173,66,20,frame],
    ])
    for(let j=-10;j<=10;j++){
      const f=j/10
      g.g.beam(j%5===0?shell:frame,[152*f,82,63],[155*f,94,69.6],1.17,j%5===0?2.43:1.22)
    }
    for(const k of sides){
      const x=k*81
      g.g.beam(oxide,[x-65,67,61],[x+65,67,61],1.26,1.11)
      glow(b,x,66.9,61.61,54,.29)
      core(g,k*78,-37,[
        [1,23,24,4,frame],[86,18,18,4,flank],[106,15,19,4,oxide],
      ])
      web(g,shell,x,23,[[0,-29],[0,22],[45,53],[59,54],[59,-16]])
      g.g.beam(frame,[x,7,20],[x,47,54],4.82,5.81)
      for(const z of [36,-43])g.g.beam(oxide,[x,35,z],[k*144,64,z],5.86,8.3)
    }
  }else{
    rail(b,[-154,66,60.36],[154,66,60.36])
    for(let j=-20;j<20;j++){
      const x=7.65*(j+.5)
      g.g.beam(zinc,[x,81,64],[x*1.012,94,70],.52,.73)
    }
    for(const k of sides) {
      for(const x of [-68,-26,26,68]){
        const px=x+4*k
        g.g.beam(alloy,[px,19,27],[px,20,44],1.2,1.91)
        g.g.beam(frame,[px,18,27],[px,19.8,42],.91,.87)
      }
    }
  }
  for(const z of [-39,39])girder(b,[-149,45,z],[149,45,z],[0,15,0],13,2.51,oxide)
  // A two-level dispatch room in the lee of the broad roof. The upper
  // light breaks the silhouette, while the clearance is kept at 131 m.
  hall(b,0,-32,94,24,99,117,frame,tile.ribbon)
  cooler(b,0,116,-34,56,16,h-116)
  if(!detail) {
    core(g,0,-32,[[113,95,25,7,frame],[116,106,31,9,flank],[118,103,29,8,shell]])
    glow(b,0,116.4,-.85,36,.57)
  }
}

const fire=metal.optic(0xff7629)
// Meridian. Three recuperators recover heat from the foundry. The dry
// plant draws above the grit zone. The cold one keeps closed return
// lines under the wind lip. The access hatch faces the covered walk.
function recuperator(b:Wing,x:number) {
  const {g,h,frame,flank,detail,dry,cold,trim,oxide}=b
  const t=g.g
  const collar=h-(dry?18:cold?9:14)
  const head:V=[x,0,-23]
  if(!detail){
    core(g,x,-23,[
      [46,40,43,10,frame],[82,39,40,9,flank],[91,27,26,6,oxide],
      [collar-9,25,25,6,frame],[collar-4,32,33,7,flank],
      [collar,31,33,7,trim],[h-3,29,31,7,windows(tile.vent,tile.rib,tile.vent,frame)],
      [h-1.66,31,32,7,flank],
    ])
    if(cold){
      t.box(oxide,[x,h-.91,-23],[46,1.79,44])
      g.roof(tile.grating,x,h,-23,41,36)
    }
    else {
      t.turn(lining,head,[
        [h-3,23],[h,23],[h,19.8],[h-4,19.8],
      ],14,[Y,Z,X])
    }
    for(const k of sides) {
      const px=x+k*19
      t.beam(frame,[px,82,10],[px,collar,5],4.91,6.46)
      t.pipe(bronze,[px,74,16],[px,116,11],2.38,8)
      glow(b,px,84,18.3,3.52,.81,0xffc390)
    }
    return
  }
  for(const k of sides) {
    const px=x+k*24.5
    formedTube(t,zinc,[
      [px,122,0],[px,122,26],[px,73,26],[px,73,55],[px,49,55],
    ],1.42,5.72,10)
    for(const y of [89,104,114])gland(t,[px,y,26],Y,1.42,8)
    for(let j=0;j<5;j++){
      const level=collar+(.37+.11*j)*(h-collar)
      t.beam(alloy,[x-20,level,-23+k*31],[x+20,level,-23+k*31],.43,1.57)
    }
  }
}

function furnace(b:Wing) {
  const {g,u,v,detail,shell,oxide,frame,trim,dark}=b
  hall(b,0,-61,u-6,31,0,69,dark,tile.vent)
  hall(b,0,4,u-34,40,0,49,frame,tile.rib)
  hall(b,0,62,40,19,0,31,oxide,tile.offices)
  entry(b,0,81,label.lift)
  for(const x of [-163,0,163])recuperator(b,x)
  if(!detail) {
    core(g,0,-6,[
      [47,u-6,73,10,frame],[54,u,82,14,shell],[60,u-2,84,14,oxide],
    ])
    for(const k of sides) {
      const x=k*149
      core(g,x,64,[[0,91,17,4,frame],[4,90,19,4,b.flank],[7,89,18,4,trim]])
      g.g.beam(dark,[x-85,30,49],[x+85,30,49],43.3,12)
      // Glowing ribbons are visible only through the heat baffles.
      for(const y of [19,38])g.g.beam(fire,[x-82,y,55],[x+82,y,55],2.33,1.22)
      for(let i=0;i<12;i++){
        const px=x+(i-5.5)*14
        g.g.beam(b.flank,[px,5,63],[px+k*6,52,57],8.61,9.51)
        if(i%3===1)g.lamp([px,29,64],0xff8436,4.1,-1)
      }
      for(const px of [49,246]) {
        web(g,frame,k*px,17,[[0,48],[0,v-2],[14,v],[61,76],[61,47]])
        g.g.beam(oxide,[k*px,7,89],[k*px,59,75],5.87,8.61)
      }
    }
  }else{
    for(const k of sides){
      const x=k*149
      rail(b,[x-82,7,81],[x+82,7,81])
      for(const y of [13,25,34,42])g.g.pipe(steel,[x-82,y,68],[x+82,y,68],1.26,10)
      for(const j of [-64,0,64])g.g.beam(oxide,[x+j,5,68],[x+j,51,66],2.67,3.26)
    }
  }
  girder(b,[-u+23,44,71],[u-23,44,71],[0,11,0],24,1.83,oxide)
}

// East Slip. Each leaf of the surveying bridge is supported by its own
// angled pedestal. The closed central joint shelters the ruler and the
// counterweighted hook that lowers a test load onto the service deck.
function inspection(b:Wing) {
  const {g,u,h,detail,frame,flank,trim,oxide,shell,ink}=b
  hall(b,0,-46,u-8,20,0,49,frame,tile.vent)
  hall(b,0,-4,70,26,0,17,flank,tile.offices)
  entry(b,0,22,label.cargo)
  for(const k of sides) {
    const x=k*128
    hall(b,x,-6,47,45,0,73,oxide,tile.offices)
    hall(b,x,-5,66,49,67,87,flank,tile.ribbon)
    cooler(b,x,85,-13,56,27,15)
    if(!detail){
      core(g,x,-10,[
        [56,42,41,6,frame],[67,72,55,10,shell],[71,71,53,9,oxide],
      ])
      const end=(j:number)=>x+k*j
      web(g,flank,x,27,[[0,26],[0,57],[14,64],[73,55],[73,34]])
      g.g.beam(oxide,[x,9,59],[x,62,55],6.88,8.67)
      for(const d of [-31,31]){
        const px=end(d)
        g.g.beam(frame,[px,24,33],[end(d*1.67),67,49],6.43,6.97)
        g.g.beam(frame,[px,24,-36],[end(d*1.67),67,-49],6.43,6.97)
      }
      g.g.beam(trim,[x,72,29],[end(-98),h-3,29],4.64,5.73)
      g.g.beam(frame,[x,78,-26],[end(-85),h-3,-26],5.67,6.51)
      glow(b,x,67,45.14,29,.34,ink)
    }else{
      for(const y of [9,17,25,33,41,49,57]){
        g.g.beam(zinc,[x-12,y,62-y*.12],[x+12,y,62-y*.12],1.1,2.16)
      }
      rail(b,[x-54,71,42],[x+54,71,42])
    }
  }
  for(const z of [29,-26])girder(b,[-121,72,z],[121,72,z],[0,16,0],16,2.38,shell)
  hall(b,0,0,86,21,72,86,frame,tile.ribbon)
  if(!detail) {
    core(g,0,0,[[86,66,31,7,frame],[98,58,32,7,oxide],[h,47,33,8,flank]])
    g.g.box(trim,[0,75,34],[31,22,17])
    for(const k of sides)g.g.pipe(steel,[k*9,40,34],[k*9,71,34],.87,6)
    core(g,0,34,[[33,11,8,3,frame],[37,16,9,3,trim],[41,16,9,3,oxide]])
    glow(b,0,37,43.13,9.4,.83)
    g.g.pipe(steel,[-11,32,34],[11,32,34],3.61,12)
  }else {
    for(const k of sides) {
      const x=k*9
      g.g.pipe(bronze,[x,68,27],[x,68,43],3.96,16)
      g.g.pipe(alloy,[x,68,41],[x,68,44],2.71,16)
      g.g.pipe(alloy,[x,43,34],[x,66,34],.99,10)
    }
  }
}

// Signal Wharf. Two bank halls lean back from a single grand entrance.
// A suspended recording floor crosses the lobby. The actual gap below it
// frames the long line of the atrium when viewed across the cutting.
function exchange(b:Wing){
  const {g,u,v,h,shell,flank,oxide,frame,glass,dark,detail,cold,dry}=b
  const a=57,span=u-a
  hall(b,0,-57,u-34,21,0,52,frame,tile.offices)
  hall(b,0,-22,103,21,0,28,oxide,tile.glazing)
  entry(b,0,-1,label.identity)
  for(const k of sides){
    const x=k*(a+span/2)
    const w=span/2
    hall(b,x,-1,w-7,42,0,25,dark,tile.glazing)
    hall(b,x,8,w-4,53,22,64,oxide,tile.offices)
    if(!detail){
      core(g,x,12,[
        [14,w-14,34,8,frame],[24,w-1,54,9,shell],[27,w-1,54,9,flank],
      ])
      core(g,x,9,[
        [58,w-5,49,8,dark],[63,w,57,9,shell],[64,w-4,54,8,oxide],
        [72,w-4,54,8,windows(tile.glazing,tile.ribbon,tile.glazing,frame)],
        [75,w,57,9,flank],[h,w-9,50,7,shell],
      ])
      for(const j of [-1,1]){
        const px=x+j*(w-19)
        web(g,frame,px,11,[[0,27],[0,v-3],[12,v],[65,66],[65,38]])
        g.g.beam(flank,[px,5,75],[px,64,66],3.91,6.72)
        g.g.beam(oxide,[px,11,58],[px-j*24,26,61],4.86,6.37)
      }
      const slots=dry?13:cold?6:9
      for(let j=0;j<slots;j++){
        const px=x+(2*j/(slots-1)-1)*(w-28)
        g.g.beam(cold?oxide:shell,[px,25,63],[px+k*6,61,62],dry?5.4:2.4,2.41)
      }
      glow(b,x,63,66.17,41,.44)
    }else{
      rail(b,[x-w+13,27,65],[x+w-13,27,65])
      for(const y of [30,38,46,54]){
        g.g.beam(bronze,[x-w+14,y,61],[x+w-14,y,61],.37,2.61)
      }
    }
  }
  hall(b,0,11,77,32,44,68,frame,tile.ribbon,8)
  ticker(b)
  if(!detail) {
    core(g,0,17,[
      [33,48,21,6,dark],[45,81,31,7,shell],[47,84,31,7,oxide],
    ])
    const p:Chord[]=[[-86,26,-9,42,5],[-39,20,-7,54,6],[39,20,-7,54,6],[86,26,-9,42,5]]
    foil(g,p,dry?flank:glass,oxide,dark)
    for(const k of sides){
      const x=k*41
      g.g.beam(flank,[x,2.34,43],[k*58,24,35],6.34,7.12)
      g.g.beam(frame,[x,2.34,43],[k*31,21,42],3.7,4.73)
      g.g.pipe(bronze,[x,0,43],[x,3.14,43],6.57,10)
      glow(b,k*39,43,47.23,14,.59)
    }
  }else {
    for(let i=-5;i<=5;i++) {
      const x=6.33*i
      g.g.beam(alloy,[x,19,0],[x,19.71,54],.39,.56)
    }
  }
}

export function control(b:Wing) {
  switch(b.site){
    case 0:return pilotage(b)
    case 1:return furnace(b)
    case 2:return railHall(b,true)
    case 3:return inspection(b)
    case 4:return exchange(b)
    case 5:return orchard(b)
  }
}

// The branch insignia is folded in three dimensions, like the two
// halves of the building. A narrow illuminated edge breaks around the
// returns. The darker flanks leave the volume visible in daylight too.
function ticker(b:Wing){
  const {g,frame,flank,oxide,ink,detail,glass}=b
  const t=g.g
  const face:V=[0,56,43]
  if(!detail) {
    // Slipped bezels, pressure seal and the recessed glass backing.
    t.box(frame,[0,56,42],[98,18,7])
    press(t,oxide,face,[
      [-2.8,105,20,4.5],[4.1,105,20,4.5],[5.3,102,18.2,3.5,flank],
      [5.3,99,16.5,3,flank],[4.74,98,15,2.7,frame],[2.07,98,15,2,frame],
    ],4)
    milled(t,glass,[0,56,45.53],99,15.5,1.36,2.18,.32,3)
    const lit=metal.optic(ink)
    for(let i=-1;i<=1;i++){
      const rings:V[][]=[]
      for(let j=0;j<15;j++) {
        const f=j/14, a=f*Math.PI*2
        const z=50.16+2.46*Math.sin(a)+i*.72
        const y=56+3*Math.cos(a)+i*2.34
        const x=(f-.5)*66+4*i+3.86*Math.cos(a)
        rings.push([[x,y+.76,z],[x,y+.49,z+.61],[x,y-.49,z+.61],[x,y-.76,z],[x,y-.61,45.92],[x,y+.61,45.92]])
      }
      sweep(g,rings,[zinc,lit,flank,frame,frame,steel],oxide)
    }
    for(const k of sides){
      g.lamp([k*19,56,51],ink,3.74,-1)
      const x=43*k
      for(const y of [52,56,60]) {
        const post:V=[x,y,46]
        t.turn(zinc,post,[[-.27,1.46],[1.11,1.46],[1.66,1.23],[1.66,.92],[.92,.93]],8,[Z,X,Y])
        t.pipe(y===56?lit:oxide,[x,y,46],[x,y,47.26],.97,8)
      }
    }
    return
  }
  for(const k of sides) {
    const x=k*52
    for(const y of [51,61]){
      t.beam(frame,[x,y,41],[x+k*6,y,46],1.7,2.31,.42)
      t.pipe(alloy,[x+5*k,y,45],[x+5*k,y,47],1.15,12)
    }
  }
}
