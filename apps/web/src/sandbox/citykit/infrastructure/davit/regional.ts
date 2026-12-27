/** Three load paths for the same lifting gauge. The alpine machine uses
 * twin lattice rails and normal stays. Ice replaces the lattice with a sealed
 * hydraulic lance. The desert drive uses a high kingpost and radiating wheels. */
import { type V, type Axes, X, Y, add, mul, along, cross } from '../../../vessel/geometry.ts'
import { type Stock, signs, steel } from '../stock.ts'
import { bearing, bolt, bronzePatina, carbide, clip, ferrule, iron,
  number, pinhead, scuff, side, spot, stamp, zinc } from '../precision.ts'
import { carbonWeave, felt, frostGlass, hem, linen, membrane, sailcloth } from '../skins.ts'
import { at, axle, crown, dir, normal, reach } from './drive.ts'

const beam: Axes=[dir,X,normal]

function cold(a:Stock){
  const {g,m,fine}=a
  // Saddle, main sleeve and the narrower sliding stage. The upper crown of
  // the sleeve is lower than the live line at every travel station.
  g.loft(m.inlay,[[-.193,.258,.129,.046],[.183,.297,.275,.112],
    [1.639,.231,.254,.109],[2.494,.219,.211,.087]],axle,beam)
  g.loft(m.panel,[[-.114,.277,.187,.103],[.319,.303,.281,.157],
    [1.643,.263,.276,.146],[2.326,.251,.241,.11]],axle,beam)
  g.loft(m.trim,[[2.282,.258,.247,.083],[2.494,.253,.223,.076],[2.568,.196,.178,.062]],axle,beam)
  g.loft(steel,[[2.489,.183,.127,.073],[4.086,.151,.118,.043]],axle,beam)
  const count=fine?13:7, pitch=1.059/count
  for(let i=0;i<count;i++) {
    const u=2.532+i*pitch
    g.loft(i%2?frostGlass:m.inlay,[[u,.201,.153,.069],[u+pitch*.404,.226,.192,.081],
      [u+pitch,.187,.143,.076]],axle,beam)
  }
  for(const s of signs) {
    const b:Axes=[mul(X,s),mul(dir,-s),normal]
    g.beam(m.frame,at(.131*s,3.448,.016),at(.177*s,reach,.013),.218,.109,.019)
    g.band(m.panel,crown,s*.194-.068,s*.194+.068,.163,0,.018,16)
    g.beam(m.panel,at(.141*s,1.341,-.18),at(.384*s,1.724,-.199),.168,.158,.019)
    const p=at(.294*s,1.101,.011)
    stamp(a,m.frame,p,b,clip(1.569,.235,.103),.114,.018)
    stamp(a,m.inlay,spot(p,b,0,0,.014),b,clip(1.424,.184,.074),.034,.013)
    if(fine){
      number(a,s===1?'R31':'L31',spot(p,b,0,0,.014),b,.093)
      for(const j of signs)for(let k=0;k<3;k++)
        pinhead(a,spot(p,b,j*(.461+.081*k),0,.014),b,.017)
      g.pipe(m.accent,at(s*.203,.364,-.197),at(s*.184,2.337,-.227),.021,10)
    }
  }
  // Finned engine hood in five rolled leaves, slung between deck cradles.
  const surface=(u:number,v:number):V=>[
    .888*(u*2-1),
    1.978+1.248*Math.pow(Math.sin(.124+u*(Math.PI-.248)),.579)+.071*Math.sin(v*Math.PI),
    -2.611+1.173*v,
  ]
  const n=fine?22:10
  membrane(a,surface,Y,n,5,.074,frostGlass,m.inlay)
  for(const v of [0,.241,.503,.739,1])hem(a,u=>surface(u,v),n,.039,v===1?m.accent:m.trim)
  for(const s of signs){
    const edge=(s+1)*.5
    g.beam(m.frame,surface(edge,.16),[.822*s,1.509,-2.362],.123,.108,.018)
    g.beam(iron,surface(edge,.846),[.539*s,1.442,-1.418],.142,.123,.018)
    g.pipe(scuff,surface(edge,.009),surface(edge,.993),.054,10)
    if(fine) {
      for(let j=0;j<4;j++) {
        const u=.093+j*.248
        const q=surface(edge,u)
        g.pipe(m.trim,q,[.902*s,1.84,q[2]],.041,8)
        g.pipe(m.accent,[.898*s,1.841,q[2]],[.898*s,1.846,q[2]+.119],.032,8)
      }
    }
  }
}

function thermalWheel(a:Stock,s:number) {
  const {g,m,fine}=a,b=side(s)
  const c: V=[.814*s,2.381,-1.936], n=fine?36:16
  g.pipe(m.frame,[.403*s,2.237,-1.933],c,.112,14)
  g.turn(m.trim,c,[[-.061,.561],[-.069,.621],[-.047,.662],[.034,.677],[.076,.634],[.076,.579],
    [.027,.547],[-.061,.561]],n,b)
  g.band(iron,c,-.063,.077,.241,0,.021,n,b)
  g.band(m.accent,c,.046,.081,.6,.552,.006,n,b)
  // Heat dissipation vanes have a long leading edge and a late return.
  // They are fixed to the frame, separately from the central flywheel.
  for(let j=0;j<12;j++){
    const rad=2*Math.PI*j/12
    const r=add(mul(b[1],Math.cos(rad)),mul(b[2],Math.sin(rad)))
    const u=cross(r,b[0])
    g.loft(j%2?m.panel:bronzePatina,[[.193,.019,.029,.008,.022,-.023],
      [.422,.013,.061,.007,.018,.023],[.582,.008,.084,.005,-.011,.127]],c,[r,b[0],u])
    if(fine)bolt(a,add(c,add(mul(r,.621),mul(b[0],.075))),b,.019,scuff)
  }
  bearing(a,spot(c,b,0,0,.069),b,.211,carbide)
  if(fine) {
    for(const angle of [.601,2.503,4.661]) {
      const point=spot(c,b,.671*Math.cos(angle),.671*Math.sin(angle))
      const target:V=[point[0]-.249*s,1.619,point[2]]
      g.beam(iron,target,point,.055,.064,.007)
      ferrule(a,point,b[0],.031)
    }
  }
}

function dry(a:Stock){
  const {g,m,fine}=a
  for(const s of signs) {
    thermalWheel(a,s)
    const b=side(s), post:V=[.538*s,3.664,-1.502], foot:V=[.517*s,1.482,-.811]
    const rear:V=[.522*s,1.617,-2.51], attachment=at(.216*s,3.591,.109)
    g.beam(m.frame,foot,post,.113,.124,.016)
    g.beam(m.trim,rear,post,.124,.122,.011)
    g.pipe(m.inlay,post,attachment,.021,10)
    g.pipe(iron,add(post,[0,-.311,-.162]),at(.269*s,2.041,.121),.019,10)
    g.band(m.trim,post,-.131,.074,.129,0,.011,14,b)
    bearing(a,spot(post,b,0,0,.069),b,.092,iron)
    g.beam(m.trim,at(.201*s,3.641,.023),attachment,.132,.129)
    if(fine) {
      for(const [p,q] of [[attachment,post],[post,attachment]]) {
        const axis=along(p,q)
        g.turn(zinc,p,[[.032,.023],[.107,.058],[.169,.058],[.239,.041],[.267,.018]],10,axis)
      }
      g.pipe(bronzePatina,add(post,[s*.088,0,0]),add(rear,[s*.076,0,0]),.031,10)
    }
  }
  g.pipe(m.frame,[-.554,3.664,-1.502],[.554,3.664,-1.502],.079,12)
  const hood=(u:number,v:number):V=>[
    (u*2-1)*(.708+.175*v),3.752-.722*v+.113*Math.sin(v*Math.PI)-.093*Math.cos(2*u*Math.PI),-1.519-v*1.082,
  ]
  membrane(a,hood,Y,8,5,.028,sailcloth,felt)
  for(const u of [0,.207,.504,.793,1])hem(a,v=>hood(u,v),5,.022,u===.504?linen:carbonWeave)
  for(const s of signs){
    const edge=(s+1)*.5
    g.beam(m.frame,hood(edge,.942),[.852*s,2.732,-2.445],.065,.061)
    g.beam(zinc,hood(edge,0),[s*.551,3.664,-1.502],.051,.065)
  }
}

export function weatherDavit(a:Stock) {
  if(a.frost)cold(a)
  if(a.dust)dry(a)
}
