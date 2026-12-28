import { type Rig, signs } from '../../../motorpool/shop'
import { formedTube, metal } from '../../../port/metalwork'
import type { V } from '../../../vessel/geometry'
import { aft, deck, dark, stove, lip, iron, bronze, rubber, oil, amber, mark,
  head, panel, stamp } from './pintleKit'

// The tow pin turns in an oil bath. An eccentric catch holds the
// removable cap and the fork against the replaceable thrust washer.
export function pintle(r:Rig){
  const t=r.g.g,p:V=[0,0,-2.331],accent=metal.enamel(r.accent)
  const n=r.near?24:12
  t.turn(accent,p,[[1.515,0],[1.515,.413],[1.615,.484],
    [1.718,.484],[1.764,.414],[1.764,0]],n,deck)
  t.turn(dark,p,[[1.749,.424],[1.794,.432],[1.818,.396],[1.818,0]],n,deck)
  t.turn(iron,p,[[1.802,.296],[1.874,.312],[1.902,.282],[1.902,0]],n,deck)
  t.turn(oil,p,[[1.889,.189],[1.926,.196],[1.953,.174]],n,deck)
  t.turn(lip,p,[[1.885,.139],[2.147,.139]],n,deck)
  t.turn(metal.enamel(r.paint),p,[[2.091,.111],[2.086,.189],[2.112,.271],
    [2.178,.271],[2.201,.237],[2.201,0]],n,deck)
  if(!r.near)return

  t.turn(bronze,p,[[1.898,.232],[1.914,.227],[1.914,.178],[1.899,.171]],n,deck)
  for(let j=0;j<8;j++){
    const a=Math.PI*.25*j+.148
    head(r,[.363*Math.cos(a),1.818,-2.331+.363*Math.sin(a)],deck,.032)
  }
  // Zinc keeper in the top, with black witness slot. Bare concentric
  // tracks stop at the keeper. Its broad handle can be read from above.
  t.turn(lip,p,[[2.197,.213],[2.204,.208],[2.204,.19],[2.198,.185]],n,deck)
  t.turn(dark,p,[[2.196,.166],[2.207,.16],[2.207,0]],n,deck)
  t.box(oil,[0,2.208,-2.331],[.265,.009,.089])
  t.box(amber,[.022,2.213,-2.335],[.181,.014,.057],.004)
  for(const s of signs)head(r,[-.103,2.207,-2.331+s*.063],deck,.019)

  // A spring-loaded dog straddles the base. One cheek has a socket for
  // the release crank, the other an accessible grease fitting.
  for(const s of signs){
    const x=s*.23
    t.box(stove,[x,1.936,-2.333],[.104,.239,.144],.024)
    t.pipe(iron,[x,2.016,-2.241],[x,2.016,-2.435],.058,12)
    head(r,[x,2.016,-2.435],aft,.031)
    t.pipe(bronze,[x,2.019,-2.342],[s*.148,2.093,-2.341],.034,8)
  }
  t.pipe(bronze,[-.263,1.925,-2.352],[-.326,1.925,-2.352],.028,8)
  t.pipe(lip,[-.32,1.925,-2.352],[-.361,1.947,-2.352],.014,8,.019)
  formedTube(t,iron,[[.236,2.016,-2.333],[.382,2.016,-2.333],
    [.382,2.016,-2.675],[.365,1.769,-2.715]],.024,.058,8)
  t.pipe(rubber,[.382,2.016,-2.393],[.382,2.016,-2.586],.04,10)
  t.box(dark,[.364,1.722,-2.713],[.115,.287,.132],.019)
  t.pipe(amber,[.3,1.815,-2.714],[.432,1.815,-2.714],.035,9)
}

// A perforated walk behind the tow head. The pressed chines go down to
// the deck, while the non-slip transverse bars span the drain underneath.
export function transom(r:Rig){
  const t=r.g.g,m=metal.enamel(r.ivory)
  const x=r.frost?0xc46c32:r.copper?0xb06842:0x486573
  panel(r,aft,[0,1.261,-3.267],dark,1.533,.304,.095,.057)
  panel(r,aft,[0,1.274,-3.285],metal.enamel(x),1.406,.226,.031,.034)
  panel(r,deck,[0,1.561,-3.023],dark,1.391,.293,.204,.042)
  if(!r.near)return
  panel(r,aft,[0,1.277,-3.297],oil,.713,.183,.02,.017,.006)
  const site=r.frost?'F':r.copper?'C':'R'
  // The apron crown stencil is T (cell 1) plus this unit number.
  const unit=String((31+r.id+17)%100).padStart(2,'0')
  stamp(r,[0,1.279,-3.299],aft,site+' '+unit,.566,.126)
  for(const s of signs){
    head(r,[s*.637,1.274,-3.285],aft,.025)
    t.box(m,[s*.503,1.273,-3.286],[.146,.081,.011])
    // The aft ends of the runners come up through the perforated walk.
    t.beam(iron,[s*.58,1.563,-3.095],[s*.463,1.583,-2.744],.067,.058)
    head(r,[s*.578,1.591,-3.09],deck,.023,mark)
  }
  for(let i=-5;i<=5;i++)
    t.box(i%3===0?lip:iron,[.096*i,1.571,-3.022],[.039,.032,.244])
}
