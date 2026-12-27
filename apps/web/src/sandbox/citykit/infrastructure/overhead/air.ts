import { type V, Y, add, along } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, socket, line, gasket } from '../stock.ts'
import {
  aft, bearing, bolt, braid, bronzePatina, clip, cubic, grease, iron,
  pinhead, side, slip, spot, stamp, tag, underside, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, rust, salt } from '../aging.ts'
import { blower } from '../roofs/heat.ts'
import { motor } from '../yard/fittings.ts'
import { tendon } from './pressure.ts'
import { hang, plate } from './build.ts'

import { curtain } from './curtain.ts'

/** Floor-facing smoke pickup below a ceiling riser. Negative-pressure
 * shutters seal when the plenum is idle. The crown is the duct register. */
function smoke(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?22:10,c:V=[0,0,0]
  g.band(iron,c,4.391,4.6,.412,.253,.014,n,upright)
  g.band(grease,c,4.31,4.537,.272,0,0,n,upright)
  g.band(m.inlay,c,4.169,4.461,.349,.211,.019,n,upright)
  if(frost){
    g.loft(m.inlay,[[3.684,.448,.866,.039],[4.09,.419,.69,.087],[4.346,.286,.349,.064]],c,upright)
    const q:V=[0,3.671,0]
    stamp(a,m.panel,q,underside,clip(1.764,.906,.077),.127,.019)
    for(const s of signs)blower(a,spot(q,underside,.442*s,0,-.012),underside,.374,s)
    for(const j of signs) {
      const end:V=[.617*j,4.041,.371]
      g.box(iron,end,[.296,.341,.231],cut)
      if(fine) {
        const q=spot(end,front,0,.011,.13)
        stamp(a,m.panel,q,front,clip(.226,.239,.027),.056,.011)
        for(const s of signs)pinhead(a,spot(q,front,0,.079*s),front,.014)
      }
    }
  }else if(dust){
    g.turn(m.tread,c,[[3.564,.994],[3.711,.932],[3.874,.626],[4.155,.447],[4.36,.338],[4.316,.245],[4.072,.311],[3.781,.529],[3.513,.919],[3.564,.994]],n,upright)
    g.band(iron,c,3.518,3.617,1.003,.919,.011,n,upright)
    g.band(m.frame,c,3.907,3.996,.652,.419,.009,n,upright)
    g.band(carbon,c,3.768,3.871,.718,0,.013,n,upright)
    if(fine) {
      g.band(m.trim,c,3.827,3.866,.754,.593,.009,n,upright)
      for(let i=0;i<12;i++){
        const t=i*Math.PI/6
        bolt(a,[.964*Math.cos(t),3.518,.964*Math.sin(t)],underside,.019)
      }
    }
    for(let j=-3;j<=3;j++){
      const x=.169*j,z=Math.sqrt(.607*.607-x*x)
      g.box(m.inlay,[x,3.741,.024],[.125,.124,z*2],cut*.34)
    }
    for(const j of signs) {
      const p:V=[.551*j,3.96,.028]
      g.box(iron,p,[.221,.329,.317],cut)
      if(fine)bearing(a,[.6615*j,3.96,.028],side(j),.114,m.trim)
    }
    if(fine)for(let j=0;j<10;j++){
      const t=j*Math.PI*.2
      g.beam(iron,[.921*Math.sin(t),3.623,.921*Math.cos(t)],[.421*Math.sin(t),4.278,.421*Math.cos(t)],.039,.039,.006)
    }
  }else{
    g.turn(m.inlay,c,[[3.768,.633],[3.824,.699],[4.036,.603],[4.322,.33],[4.357,.163],[4.357,0]],n,upright)
    blower(a,[0,3.808,0],underside,.724,1)
    motor(a,[.422,3.99,.013],side(1),.161,.461,m.frame)
    g.box(iron,[.652,3.891,0],[.372,.153,.272],cut)
    if(fine)line(a,gasket,[[.682,3.957,.101],[.482,4.238,.207],[.396,4.326,.403],[.151,4.384,.202]],.026,.076)
  }
  for(const s of signs){
    const x=.729*s
    plate(a,x,0,.301,.341)
    const y=frost?3.936:dust?3.924:4.018
    g.beam(iron,[x,4.486,0],[.476*s,y,0],.073,.083,cut*.48)
    if(fine) {
      for(const t of signs)tendon(a,[x,4.456,t*.082],[.436*s,y-.171,t*.329],.016,iron)
      if(s===1)g.band(zinc,c,4.381,4.427,.433,.397,.004,n,upright)
    }
  }
}

/** A double fold around a rectangular capture hood. The return bends up
 * inside the shell to a deep register behind the removable baffle bank. */
function captureHood(a:Stock,p:V){
  const {g,m,fine,cut}=a
  const rings=[
    [.071,.281,.254,.054],[-.198,.54,.451,.073],[-.403,.849,.546,.067],
    [-.453,.88,.573,.074],[-.474,.864,.558,.068],[-.474,.774,.492,.064],
    [-.423,.747,.464,.053],[-.163,.381,.312,.041],
  ].map(([y,w,d,k])=>clip(w,d,k).map(([u,v])=>spot(p,underside,u,v,-y)))
  const stocks=[m.inlay,m.panel,zinc,m.trim,iron,m.frame,bluing]
  for(let k=0;k<stocks.length;k++)for(let j=0;j<8;j++){
    const r=rings[k],s=rings[k+1],l=(j+1)%8
    const radial:V=[r[j][0]+r[l][0]-2*p[0],0,r[j][2]+r[l][2]-2*p[2]]
    const hint:V=k===4?[0,-1,0]:k<4?radial:[-radial[0],0,-radial[2]]
    g.face([r[j],r[l],s[l],s[j]],stocks[k],hint)
  }
  g.face(rings[7],carbon,[0,-1,0])
  // The louvers terminate in folded angle rails on the return skin.
  for(const s of signs){
    g.box(iron,add(p,[0,-.394,.214*s]),[.691,.051,.053],cut*.32)
    g.box(m.inlay,add(p,[.304*s,-.393,0]),[.062,.075,.446],cut*.38)
    if(fine)for(const j of signs)bolt(a,add(p,[.281*j,-.474,.26*s]),underside,.015)
  }
  for(let i=-3;i<=3;i++){
    const x=i*.079
    g.loft(i===-2?m.trim:zinc,[[-.403,.19,.018,.006,0,x-.015],[-.361,.191,.014,.006,0,x+.009],
      [-.33,.184,.014,.006,0,x+.009]],p,upright)
  }
  line(a,iron,[add(p,[-.218,-.287,.216]),add(p,[-.213,-.241,.351]),
    add(p,[.167,-.243,.351]),add(p,[.174,-.298,.217])],.022,.038)
  if(fine)g.pipe(gasket,add(p,[-.103,-.242,.351]),add(p,[.101,-.243,.351]),.03,10)
}

/** An exhaust arm over a dirty workbench. The flex section is transported
 * along a cubic centreline. Hinged rails carry the hood independently. */
function snout(a:Stock) {
  const {g,m,cut,fine,frost,dust}=a,n=fine?20:9
  plate(a,-.738,0,.592,.612)
  const c:V=[-.738,4.41,0],elbow:V=[-.293,3.512,.091],mouth:V=[.639,3.341,.081]
  g.band(iron,c,-.325,.067,.148,0,.013,n,upright)
  g.band(m.trim,c,-.206,-.121,.216,.124,.009,n,upright)
  const first=cubic(add(c,[0,-.106,0]),[-.738,3.919,0],[-.647,3.587,.07],elbow,14)
  const second=cubic(elbow,[.011,3.481,.119],[.196,3.576,.081],[.404,3.576,.081],9)
  const hose=[...first,...second.slice(1)]
  for(let i=1;i<=7;i++){
    const t=i*Math.PI/14
    hose.push([.404+.235*Math.sin(t),3.341+.235*Math.cos(t),.081])
  }
  braid(a,hose,frost?.147:.122,frost?m.inlay:bitumen,fine?16:10)
  const pitch=fine?1:3
  for(let i=2;i<hose.length-1;i+=pitch){
    if(frost&&i>=13&&i<22)continue
    const b=along(hose[i-1],hose[i+1])
    g.turn(i%4===0?zinc:iron,hose[i],[[-.012,.113],[-.008,frost?.154:.132],
      [.008,frost?.154:.132],[.011,.113]],fine?14:7,b)
  }
  for(const s of signs){
    const pos=(p:V)=>add(p,[0,0,s*.197]),b=s>0?front:aft
    g.beam(iron,pos(add(c,[0,-.249,0])),pos(elbow),.062,.046,cut*.32)
    const q=add(mouth,[0,.058,0])
    g.beam(m.inlay,pos(elbow),pos(q),.081,.059,cut*.31)
    // Stub trunnions seat on annular hose clamps. No through axle across
    // the intake. Each strut is pinned outside the flexible section.
    for(const p of [add(c,[0,-.249,0]),elbow,q]){
      g.band(iron,p,.111,.231,.078,0,cut*.34,fine?16:8,b)
      if(fine)bearing(a,add(p,[0,0,.231*s]),b,p===elbow?.087:.064,m.trim,12)
    }
    if(!frost){
      const hook=add(elbow,[.123,.127,s*.188]),nose=add(q,[-.143,.122,s*.179])
      g.beam(m.frame,pos(elbow),hook,.052,.037,cut*.29)
      g.beam(m.frame,pos(q),nose,.056,.038,cut*.23)
      g.pipe(slip,hook,nose,.021,fine?10:6)
      g.pipe(dust?m.trim:m.panel,hook,add(nose,[-.236,.028,0]),.043,fine?12:7)
      if(fine)for(const h of [hook,nose])pinhead(a,add(h,[0,0,.023*s]),b,.025)
    }
  }
  for(const [i,p] of [add(c,[0,-.249,0]),elbow,add(mouth,[0,.058,0])].entries())
    g.band(m.frame,p,-.069,.066,.17,.116,cut*.34,n,i===1?along(first[13],second[1]):upright)
  if(frost) {
    captureHood(a,mouth)
    g.box(m.inlay,[-.799,3.994,0],[.417,.487,.384],cut)
    g.loft(m.panel,[[-.539,.129,.214,.049,3.584],[-.234,.184,.238,.054,3.536],[.297,.14,.207,.067,3.55],[.569,.116,.169,.038,3.522]])
    if(fine) {
      g.box(m.frame,[-.176,3.601,.234],[.44,.143,.087],.009)
      vents(a,[-.166,3.614,.291],front,.32,.096,4,iron)
      g.pipe(m.trim,[.123,3.571,.189],[.123,3.582,.259],.044,10)
    }
    line(a,m.trim,[[-.84,3.938,.169],[-.84,3.644,.251],[-.591,3.374,.312],
      [-.244,3.366,.311],[-.234,3.565,.226]],.024,.077)
    if(fine){
      vents(a,[-.812,3.964,.214],front,.226,.217,4,iron)
      bleed(a,[-.887,3.857,.192],front,.064,.059,m.inlay,salt)
      tag(a,[-.789,4.142,.197],front,.229,'isolation')
    }
  }else{
    const r=dust?.424:.341
    g.turn(dust?m.tread:m.inlay,mouth,[[-.471,r],[-.376,r-.019],[-.213,.19],[.093,.118],[.059,.061],[-.207,.123],[-.413,r-.064],[-.473,r-.051]],n,upright)
    g.band(iron,mouth,-.487,-.414,r+.029,r-.071,.01,n,upright)
    g.band(grease,mouth,-.126,-.093,.131,0,.011,n,upright)
    // Replaceable spark arrestor, recessed inside the flare.
    g.band(zinc,mouth,-.368,-.337,r-.093,r-.133,.007,n,upright)
    for(let j=-2;j<=2;j++){
      const x=j*(r-.127)*.368,z=Math.sqrt((r-.121)**2-x*x)
      g.box(dust?m.trim:iron,add(mouth,[x,-.354,0]),[.022,.033,z*2],cut*.19)
    }
    if(fine)for(let j=0;j<8;j++){
      const t=.167+j*Math.PI/4
      bolt(a,add(mouth,[(r-.02)*Math.sin(t),-.487,(r-.02)*Math.cos(t)]),underside,.017)
    }
    if(dust) {
      const pulse:V=[-.776,0,-.196]
      g.turn(m.inlay,pulse,[[2.993,0],[3.014,.101],[3.287,.164],[3.807,.161],[3.911,.12],[3.911,0]],n,upright)
      for(const y of [3.324,3.697])g.band(zinc,pulse,y-.035,y+.031,.18,.142,.008,n,upright)
      g.box(m.frame,[-.547,3.67,-.178],[.441,.083,.164],cut)
      line(a,bronzePatina,[[-.203,3.533,-.036],[-.252,3.309,-.097],[-.704,3.313,-.161]],.041,.087)
      g.box(iron,[-.399,3.851,-.084],[.311,.446,.376],cut)
      motor(a,[-.387,3.864,.05],front,.129,.377,m.tread)
      g.band(m.trim,mouth,-.304,-.212,.331,.141,.016,n,upright)
      // Ceramic pre-separator. The scavenging leg feeds the cone and a
      // second riser carries the fines back to the fan inlet.
      line(a,iron,[[-.758,3.858,-.193],[-.738,4.008,-.205],[-.418,4.008,-.188]],.062,.074)
      g.band(m.tread,pulse,3.068,3.157,.145,.094,.008,n,upright)
      g.box(m.frame,[-.822,3.479,-.05],[.216,.251,.139],cut)
      if(fine){
        tag(a,[-.823,3.517,.024],front,.167,'pressure')
        bleed(a,[-.885,3.469,.0195],front,.043,.104,m.frame,rust)
        for(const x of [-.897,-.745])bolt(a,[x,3.406,.0195],front,.019)
      }
    }else {
      g.pipe(zinc,[-.723,4.11,.224],[-.196,3.546,.322],.021,n)
      g.pipe(iron,[-.511,3.873,.263],[-.208,3.557,.323],.037,n)
      g.beam(m.panel,[-.734,4.158,.161],[-.714,4.109,.232],.111,.077,cut*.37)
      g.beam(m.panel,[-.293,3.512,.287],[-.196,3.565,.318],.071,.047,cut*.32)
      // A sheathed control lead follows the upper side of the linkage,
      // with a slack loop at the elbow and a damper handle on the hood.
      braid(a,cubic([-.739,4.284,.189],[-.988,3.638,.317],[-.537,3.254,.377],[-.257,3.509,.309]),.018,gasket)
      g.band(m.trim,mouth,-.167,-.113,.188,.139,.009,n,upright)
      line(a,zinc,[[.483,3.073,.19],[.472,3.04,.423],[.831,3.044,.419],[.826,3.061,.181]],.019,.055)
      if(fine)g.pipe(gasket,[.521,3.041,.422],[.756,3.043,.42],.029,10)
    }
  }
  if(fine&&!frost) {
    const q:V=[.603,3.261,.191]
    line(a,gasket,[[.355,3.348,.218],[.372,3.187,.357],[.633,3.134,.374],q],.019,.057)
    g.box(iron,[.364,3.389,.211],[.119,.105,.273],.009)
    bolt(a,[.364,3.389,.3475],front,.017)
  }
}

export const air=[
  hang('door-curtain',[3.1,1.118,3.623],[[-1.122,0],[1.122,0]],'Place over the threshold of a service bay with clear air below the slot.',[.362,.317,.641,.141],curtain),
  hang('smoke-pickup',[2,2.01,3.373],[[-.729,0],[.729,0]],'Set below a 506 mm ceiling duct. Leave the shutter path clear.',[.627,.359,.713,.351],smoke,
    [socket('smoke-riser',[0,4.6,0],Y)]),
  hang('fume-arm',[2.2,1.082,2.821],[[-.738,0]],'Bolt behind the workbench with the pickup above the fume source. Reserve the swing arc.',[.718,.641,.731,.206],snout),
]
