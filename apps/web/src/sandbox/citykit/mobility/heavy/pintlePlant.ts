import { type Rig, signs } from '../../../motorpool/shop'
import { formedTube, metal } from '../../../port/metalwork'
import { deck, aft, dark, lip, iron, bronze, oil, amber, mark, head, panel, draw } from './pintleKit'

// The service module is lifted out of the starboard runner. The square
// location blocks and the dry-break flange stay with the chassis.
export function auxiliary(r:Rig){
  panel(r,deck,[.91,1.718,-2.329],dark,.687,1.372,.235,.096)
  if(r.copper)collector(r)
  else if(r.frost)warmBox(r)
  else exchanger(r)
}

// Two banks of bare heat exchange fins and a folded breech guard. The
// return pipes enter through slots in the lower part of the guard.
function exchanger(r:Rig){
  const t=r.g.g
  t.box(oil,[.912,1.796,-2.328],[.598,.171,1.164])
  for(const s of signs){
    const x=.909+s*.281
    t.box(metal.enamel(r.paint),[x,1.837,-2.348],[.101,.278,1.166],r.near?.024:0)
    if(r.near){
      t.box(lip,[x,1.976,-2.401],[.061,.013,.745])
      for(const q of signs)head(r,[x,1.976,-2.352+.487*q],deck,.022,dark)
    }
  }
  const count=r.near?11:6
  for(let j=0;j<count;j++){
    const z=-2.769+j*.866/(count-1)
    const y=1.912+.028*Math.sin(Math.PI*j/(count-1))
    t.box(j%2?iron:lip,[.91,y,z],[.49,.094,r.near?.036:.065])
  }
  panel(r,aft,[.909,1.824,-2.943],iron,.564,.233,.146,.061,.014)
  if(!r.near)return
  t.box(dark,[.911,1.834,-2.945],[.242,.091,.014])
  for(const s of signs){
    const x=.909+s*.186
    t.pipe(oil,[x,1.82,-2.924],[x,1.82,-2.972],.056,12)
    formedTube(t,bronze,[[x,1.82,-2.964],[x,1.82,-3.066],[x,1.538,-3.066]],
      .029,.047,9)
    t.pipe(iron,[x,1.56,-3.066],[x,1.641,-3.066],.04,9)
    t.pipe(lip,[x,1.621,-3.066],[x,1.646,-3.066],.046,9)
  }
  for(const z of [-2.535,-2.124])
    t.beam(dark,[.62,1.991,z],[1.204,1.991,z],.04,.031)
}

// Insulation ends below a porcelain inspection lid. Two split metal
// bands compress the lid against a thick gasket. The inlet and strain
// relief are protected by a low return at the rear, above the salt line.
function warmBox(r:Rig){
  const t=r.g.g
  if(r.near){
    draw(r,deck,[.917,1.706,-2.321],metal.enamel(r.paint),[
      [-.055,.552,1.093,.132],[.068,.634,1.224,.157],[.211,.634,1.224,.157],
      [.235,.614,1.209,.149,iron],[.247,.606,1.205,.134,oil],
      [.267,.624,1.222,.144,mark],[.303,.609,1.197,.153,mark],[.331,.543,1.125,.14,mark],
    ],4)
  }else{
    t.box(metal.enamel(r.paint),[.917,1.824,-2.321],[.622,.241,1.197])
    t.box(mark,[.917,1.984,-2.321],[.607,.101,1.194])
  }
  for(const s of signs){
    const z=-2.312+s*.319
    t.box(iron,[.917,2.042,z],[.625,.026,.063])
    for(const k of signs){
      const x=.917+k*.307
      t.box(iron,[x,1.894,z],[.028,.305,.061])
      if(r.near)t.box(dark,[x,1.915,z],[.061,.094,.086],.007)
    }
  }
  panel(r,aft,[.918,1.843,-2.963],oil,.334,.17,.096,.046)
  t.box(amber,[.824,1.842,-2.966],[.082,.089,.02])
  if(!r.near)return
  t.pipe(iron,[.985,1.841,-2.95],[.985,1.841,-3.025],.065,12)
  formedTube(t,amber,[[.985,1.841,-3.01],[.985,1.841,-3.126],[.985,1.43,-3.126]],
    .025,.064,9)
  t.pipe(oil,[.985,1.489,-3.126],[.985,1.593,-3.126],.04,10)
  t.box(amber,[.916,2.039,-2.331],[.361,.012,.096])
  for(const k of signs){
    head(r,[.723,2.055,-2.312+k*.319],deck,.018,oil)
    head(r,[1.111,2.055,-2.312+k*.319],deck,.018,oil)
  }
}

// Intake separator and downstream dust pot. Their different outlet
// diameters are clear above the Copper cab's flank armour.
function collector(r:Rig){
  const t=r.g.g,casework=metal.enamel(0x99523b),band=metal.satin(0xba8f59)
  t.box(dark,[.916,1.774,-2.322],[.483,.176,1.154])
  for(const s of signs){
    const z=-2.299+s*.294,w=s===1?.206:.274
    const q=s===1?2.118:2.059
    const center:[number,number,number]=[.913,0,z]
    const n=r.near?20:9
    t.turn(casework,center,[[1.793,w-.065],[1.879,w],[q-.062,w],[q-.037,w-.046]],n,deck)
    t.turn(s===1?iron:band,center,[[q-.068,w-.024],[q-.061,w+.008],
      [q-.025,w+.018],[q,w-.007],[q,0]],n,deck)
    if(!r.near)continue
    t.turn(oil,center,[[q-.006,w*.67],[q+.008,w*.635],[q+.008,0]],16,deck)
    t.turn(dark,center,[[q+.001,w*.416],[q+.018,w*.459],[q+.03,w*.426],[q+.03,0]],12,deck)
    head(r,[.913,q+.03,z],deck,.03)
    for(let k=-2;k<=2;k++){
      const x=.913+k*.053
      t.box(iron,[x,1.942,z-w*.973+.005*k*k],[.022,.087,.035])
    }
    t.pipe(band,[1.076,1.921,z],[1.215,1.921,z],.043,9)
  }
  if(r.near){
    formedTube(t,bronze,[[1.21,1.921,-2.593],[1.274,1.921,-2.593],
      [1.274,1.921,-2.005],[1.182,1.921,-2.005]],.024,.043,9)
    for(const z of [-2.46,-2.143]){
      t.box(dark,[1.234,1.791,z],[.093,.27,.046])
      t.pipe(iron,[1.275,1.921,z-.018],[1.275,1.921,z+.018],.034,9)
    }
  }
}
