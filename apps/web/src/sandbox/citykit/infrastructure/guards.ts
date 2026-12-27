/** Noninterchangeable climate kits for the mast lift. The cold-site web is a
 * pressurised boot between two captive guide rails, not a rigid wall around
 * the moving link. The desert shade bears on a single central cantilever. */
import { type V, Y, add } from '../../vessel/geometry.ts'
import { type Stock, signs, gasket, upright } from './stock.ts'
import { bronzePatina, clip, ferrule, iron, pinhead, side, slip, spot, stamp, zinc } from './precision.ts'
import { carbonWeave, felt, frostGlass, hem, linen, membrane, sailcloth } from './skins.ts'

export function winterLift(a:Stock) {
  const {g,m,fine}=a
  // The upper pair of arms is above the spray line. The lower pair works
  // inside a concertina seal; folds are narrower at the moving end.
  const n=fine?8:5,pitch=.998/n
  for(let i=0;i<n;i++) {
    const y=.645+pitch*i
    const taper=.062*i/n
    g.loft(i%2?m.inlay:felt,[[y,1.018-taper,.522,.14],[y+pitch*.45,1.132-taper,.633,.156],
      [y+pitch*.77,1.087-taper,.598,.149],[y+pitch,1.013-taper,.52,.139]], [0,0,0],upright)
    if(fine)g.loft(frostGlass,[[y+pitch*.394,1.124-taper,.622,.158],
      [y+pitch*.449,1.146-taper,.643,.159],[y+pitch*.502,1.131-taper,.637,.148]], [0,0,0],upright)
  }
  g.box(m.frame,[0,1.671,0],[1.127,.101,2.078],.036)
  for(const s of signs) {
    for(const t of signs) {
      const p:V=[s*.59,0,t*1.044]
      g.band(slip,p,.536,1.727,.033,0,.006,10,upright)
      g.band(m.panel,p,.601,1.021,.061,.023,.014,12,upright)
      g.band(m.accent,p,.913,.986,.068,.051,0,10,upright)
    }
    // Clear upper wind cheek and a hand-height heat trace.
    const b=side(s),p:V=[s*.646,3.728,-.47]
    stamp(a,m.inlay,p,b,[[.618*s,-.446],[.619*s,.348],[.411*s,.693],
      [-.325*s,.478],[-.715*s,.079],[-.714*s,-.44]],.067,.019)
    stamp(a,m.glass,spot(p,b,0,0,.012),b,[[.578*s,-.131],[.577*s,.337],
      [.389*s,.629],[-.297*s,.438],[-.648*s,.063],[-.65*s,-.147]],.023,.009)
    g.beam(m.trim,[s*.656,4.415,-.88],[s*.656,4.215,-.132],.041,.041)
    if(fine) {
      g.pipe(bronzePatina,spot(p,b,-.597*s,-.086,.015),spot(p,b,.554*s,-.086,.015),.012,8)
      for(let j=-2;j<=2;j++)pinhead(a,spot(p,b,.221*j,-.19),b,.016)
    }
  }
  g.box(m.inlay,[0,3.147,-1.153],[1.311,.418,.136],.029)
  stamp(a,m.glass,[0,3.646,-1.237],[[0,0,-1],[-1,0,0],Y],clip(1.244,.906,.124),.036,.012)
  for(const s of signs)g.pipe(slip,[s*.622,3.141,-1.211],[s*.622,4.059,-1.211],.029,8)
}

export function dryLift(a:Stock) {
  const {g,m,fine}=a
  const warp=(u:number,v:number):V=>[
    1.38*u-.69,4.998+.173*v+.142*Math.sin(u*Math.PI)+.071*Math.cos(2*Math.PI*v)*(1-u)-.146*u*(1-v),
    -1.268+2.531*v,
  ]
  const n=fine?8:4
  for(let j=0;j<3;j++) {
    const at=(u:number,v:number)=>warp((j+u)/3,v)
    membrane(a,at,Y,3,n,.018,[sailcloth,linen,m.inlay][j],carbonWeave)
    hem(a,v=>at(0,v),n,.019,gasket)
  }
  hem(a,v=>warp(1,v),n,.017,gasket)
  for(const s of signs) {
    const u=(s+1)/2
    const mast:V=[s*.626,4.786,-.858]
    g.beam(m.frame,[s*.626,3.023,-1.158],mast,.069,.081,.009)
    g.beam(m.trim,[s*.63,3.454,-.451],mast,.053,.067)
    g.beam(m.inlay,mast,warp(u,.964),.046,.067,.009)
    g.pipe(m.trim,mast,warp(u,.012),.035,10)
    const stay=warp(u,.822)
    g.pipe(iron,[s*.632,3.933,1.181],stay,.012,6)
    g.pipe(m.accent,mast,add(mast,[0,.088,0]),.051,8)
    g.beam(m.frame,[s*.624,.544,-.694],[s*.536,1.659,.912],.048,.073)
    if (fine) {
      ferrule(a,stay,[0,1,-.311],.016,slip)
      for(let j=0;j<4;j++){
        const z=.495+j*.121
        g.box(m.panel,[s*.659,.467,z],[.067,.122,.087],.009)
      }
    }
  }
  for(const v of [0,1])hem(a,u=>warp(u,v),n,.027,zinc)
}
