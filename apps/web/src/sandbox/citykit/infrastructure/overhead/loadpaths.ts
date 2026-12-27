/** Suspension hardware for active service machinery. Tube ends stay on
 * the district grid. The plant moves on different restraints behind them. */
import { type V, add } from '../../../vessel/geometry.ts'
import { type Stock, upright, front, across, signs, gasket } from '../stock.ts'
import { aft, bearing, bolt, iron, scuff, side, slip, spot, underside, zinc } from '../precision.ts'
import { bleed, bluing, rust, salt } from '../aging.ts'
import { keeper, tendon } from './pressure.ts'

function seat(a:Stock,x:number,post:boolean){
  const {g,fine,m,frost,dust,cut}=a,n=fine?16:8
  const y=post?3.931:5.174,z=post?.397:.632,r=post?.241:.184
  const q:V=[x,y-r-.047,0]
  if(post)keeper(a,[x,y,0],r,.137,m.trim)
  else for(const j of signs)keeper(a,[x,y,.315*j],r,.127,m.inlay)
  g.box(frost?m.trim:dust?iron:m.frame,q,[.153,.117,2*z+.091],cut*.42)
  if(fine) {
    g.box(gasket,add(q,[0,.051,0]),[.158,.024,2*z+.063],.006)
    for(const b of signs) {
      const p=add(q,[0,-.0585,b*(z-.038)])
      // On a water main the locknuts sit on the sides rather than
      // encroaching on the clearance limit below the beam.
      if(post)bolt(a,p,underside,.024)
      else bolt(a,[x,q[1],.6775*b],b>0?front:aft,.019)
    }
  }
  if(post) {
    g.box(iron,[x,4.424,-.069],[.138,.083,.699],cut*.57)
    g.band(m.trim,[x,4.466,-.197],-.087,.089,.124,.077,.009,n,across)
  }
  return q
}

export function suspension(a:Stock,x:number,post:boolean) {
  const {g,m,fine,cut,frost,dust}=a,n=fine?16:8
  const q=seat(a,x,post),s=Math.sign(x),cap=post?5.2:6.22
  const height=cap-q[1],z=post?.371:.611
  const h:V=[x,cap,0],b=side(s)
  if(frost){
    // Broad seat and a pair of cranked bulkhead legs. The hollow middle
    // remains open for the traced lines and the inspection trolley.
    g.loft(m.frame,[[-.194,.416,.092,.036],[-.066,.534,.203,.043],[0,.523,.188,.04]],h,upright)
    for(const j of signs){
      const d=j>0?front:aft
      const hip:V=[x-.131*s,cap-.411,.661*z*j]
      const foot=add(q,[0,.047,z*j])
      const root=add(h,[0,-.07,.249*j])
      g.beam(m.inlay,hip,root,.197,.199,cut)
      g.beam(iron,hip,foot,.141,.159,cut*.47)
      g.box(m.trim,foot,[.201,.184,.146],cut)
      g.beam(m.panel,add(hip,[0,-.164,.056*j]),add(foot,[0,.171,-.026*j]),.179,.216,cut*.66)
      g.box(m.frame,hip,[.247,.234,.23],cut)
      if(fine) {
        const nose=add(hip,[0,0,.115*j])
        bolt(a,nose,d,.044)
        bleed(a,spot(nose,d,-.044,.024),d,.038,.091,m.frame,salt)
        bearing(a,add(foot,[0,.027,.073*j]),d,.047,zinc)
        g.box(zinc,add(h,[s*.114,-.114,j*.422]),[.143,.112,.132],.012)
        bolt(a,add(h,[s*.114,-.17,j*.422]),underside,.023)
      }
    }
  }else if(dust){
    // A pinned rocker hangs between two load slings. The upper saddle
    // pivots to take unequal load on repurposed building sockets.
    g.band(iron,h,-.111,0,.211,0,.011,n,upright)
    g.band(m.trim,h,-.149,-.083,.166,0,.009,n,upright)
    const axle=add(h,[-.018*s,-.271,.035])
    g.box(m.frame,add(h,[0,-.194,.003]),[.196,.217,.214],cut)
    g.band(m.inlay,axle,-.192,.195,.141,0,.017,n,across)
    for(const j of signs){
      const foot=add(q,[0,.091,z*j])
      const u=add(axle,[.137*j,0,.077*j])
      const v=add(foot,[.021*j,0,0])
      g.box(m.tread,foot,[.212,.274,.151],cut*.62)
      g.beam(m.trim,u,v,.069,.063,cut*.51)
      tendon(a,add(axle,[-.104*j,.024,.048*j]),add(foot,[-.038*j,0,0]),.021,bluing)
      g.band(iron,foot,-.125,.124,.079,0,.011,n,across)
      if(fine){
        bearing(a,add(foot,[.12*s,0,0]),b,.061,zinc)
        const top=add(h,[.145*s,-.111,.096*j])
        bolt(a,top,underside,.021,j>0?rust:zinc)
      }
    }
    if(fine) {
      bearing(a,add(axle,[.193*s,0,0]),b,.091,iron)
      g.band(zinc,axle,.116,.151,.157,.102,.007,n,b)
    }
  }else{
    // One captured jack screw per shoe. The forged A-frame climbs around
    // the service bore to a cross pin below the threaded stem.
    g.box(iron,add(h,[0,-.042,0]),[.472,.084,.336],cut*.52)
    g.band(m.frame,h,-.19,-.07,.137,0,.012,n,upright)
    const pivot=add(q,[0,.556*height,post?.113:0])
    g.pipe(slip,add(h,[0,-.142,0]),pivot,.044,n)
    g.band(m.inlay,pivot,-.078,.147,.087,0,.013,n,upright)
    g.band(iron,pivot,-.157,.151,.096,0,.013,n,across)
    for(const j of signs){
      const v=add(q,[0,.101,z*j]),k=add(pivot,[.08*j,0,0])
      const knee:V=[x+.047*j,pivot[1]-.162,z*j]
      g.beam(scuff,k,knee,.083,.057,cut*.54)
      g.beam(m.trim,knee,v,.073,.061,cut*.41)
      g.band(iron,knee,-.047,.046,.058,0,.007,n,across)
      if(fine)bolt(a,add(knee,[.044*s,0,0]),b,.027)
      g.band(m.frame,v,-.063,.067,.071,0,.008,n,across)
      g.box(iron,add(v,[0,-.026,0]),[.077,.118,.161],cut*.49)
      if(fine){
        bolt(a,add(v,[s*.059,0,0]),b,.037)
        for(const k of signs)bolt(a,add(h,[.176*k,-.084,.104*j]),underside,.019)
      }
    }
    if(fine) {
      for(let i=0;i<7;i++)g.band(zinc,h,-.206-.026*i,-.194-.026*i,.058,.034,.003,n,upright)
      g.band(iron,pivot,.122,.206,.097,.041,.007,6,upright)
      bearing(a,add(pivot,[s*.147,0,0]),b,.068,m.trim)
    }
  }
}
