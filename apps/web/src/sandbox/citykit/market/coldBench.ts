import { type V, X, Z, tau } from '../../vessel/geometry'
import { type Bench, sides, coal, steel, forward, upright } from './craft.ts'
import { aged, blueing, bolt, boltSet, brass, buff, capHook, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { encoder, jack, scope } from './radio.ts'
import { harness, mill, pewter, runoff, tar, power } from './salvage.ts'
import { letters } from './signs.ts'
import { strand, cubic } from './tailor.ts'

// A chamber for cold-soaking sealed beacons. The door is drawn shut,
// with six independent dogs bearing on the machined annular seal.
function chamber(b:Bench){
  const {g,m,n,tube,fine}=b
  const x=-1.494,y=1.481,z=1.119,c:V=[x,y,z]
  g.box(m.frame,[x,.459,.601],[1.318,.722,1.068],.047)
  g.box(m.inlay,[x,.513,1.123],[1.263,.536,.177],.049)
  vent(b,[x-.19,.49,1.211],.755,.332,iron,6)
  encoder(b,[x+.371,.49,1.213],.122,-.515)
  label(b,[x+.373,.68,1.2115],.247,.066,'N2',tar,buff,true)
  g.band(m.panel,c,-1.109,.021,.656,0,.041,2*n,forward)
  g.band(m.frame,c,-.078,.117,.694,.537,.017,2*n,forward)
  g.band(steel,c,.079,.155,.588,.476,.016,2*n,forward)
  g.band(coal,c,.098,.169,.507,.398,.012,2*n,forward)
  g.band(m.glass,c,.115,.154,.429,0,.018,2*n,forward)
  // A phosphor target and independent heater tracks are bonded to
  // the viewing glass, their tails captured under the clamping ring.
  for(const s of sides){
    const u=x+s*.469
    g.box(m.inlay,[u,.818,.587],[.161,.491,.894],.019)
    g.box(iron,[u,.849,1.024],[.217,.103,.169],.023)
    tube(m.trim,[[u,.648,.103],[u,.648,-.287],[u,1.682,-.287],[u,1.682,.14]],.052,.139)
    tube(nickel,[[x+s*.611,1.619,.466],[x+s*.611,2.217,.466],[x+s*.157,2.217,.466],[x+s*.157,1.981,.466]],.048,.133)
    g.box(steel,[x+s*.353,y,z+.155],[.115,.009,.007])
  }
  g.band(m.trim,c,.149,.157,.298,.292,0,n*2,forward)
  letters(b,'SOAK',[x,y+.117,z+.156],.069,m.signal)
  letters(b,'238 K',[x,y+.007,z+.156],.091,m.glow)
  for(let i=0;i<10;i++)g.box(i>6?mill:m.signal,[x+(i-4.5)*.037,y-.131,z+.153],[.019,.048,.017])
  for(let i=0;i<(fine?29:11);i++){
    const t=tau*(i/(fine?29:11)+.012)
    const at=(r:number):V=>[x+Math.sin(t)*r,y+Math.cos(t)*r,z+.153]
    g.beam(i%4===0?m.signal:pewter,at(.323),at(i%4===0?.383:.352),.009,.01)
  }
  for(let i=0;i<6;i++){
    const a=tau*i/6,v=Math.sin(a),h=Math.cos(a)
    const at=(r:number,d:number):V=>[x+r*h,y+r*v,z+d]
    g.pipe(iron,at(.632,.064),at(.632,.224),.044,n)
    g.beam(i===3?m.accent:m.inlay,at(.621,.194),at(.492,.194),.077,.084,.011)
    bolt(b,at(.632,.224),.043)
    if(fine){
      g.pipe(nickel,at(.531,.132),at(.531,.177),.032,n)
      for(let k=1;k<5;k++){
        const t=a+tau*k/30
        bolt(b,[x+.552*Math.cos(t),y+.552*Math.sin(t),z+.155],.024)
      }
    }
  }
  if(fine)for(let i=0;i<7;i++){
    const dy=(i-3)*.077,span=Math.sqrt(.419**2-dy**2)
    for(const s of sides)g.box(aged(pewter,.76),[x+s*(span+.226)/2,y+dy+.028,z+.154],[span-.226,.003,.004])
  }
  runoff(b,[x-.174,.71,1.2115],Z,.691,.292,aged(m.inlay,.632),24,22)
  b.w.lamp([x,1.483,1.298],0x8edaeb,.479,-.412)
}

// Slotted strut under an adjustable feedhorn. The machined flare faces
// the aperture and the removable cold head plugs into the test receiver.
function horn(b:Bench){
  const {g,m,n,fine}=b
  const x=.132,z=.686,c:V=[x,1.296,z]
  g.band(m.frame,[x,.986,z],-.004,.064,.32,0,.013,n*2,upright)
  g.band(iron,[x,1.034,z],-.007,.085,.216,0,.017,n,upright)
  g.box(m.inlay,[x,1.175,z],[.186,.174,.163],.024)
  g.pipe(steel,[x-.171,1.202,z],[x+.168,1.202,z],.064,n)
  g.turn(nickel,c,[[-.25,.094],[-.052,.098],[.204,.196],[.258,.238],[.289,.238],[.293,.201],[.211,.179],[.011,.081]],2*n,forward)
  g.band(coal,c,-.021,.029,.087,0,.003,n,forward)
  g.pipe(brass,[x,1.296,z+.017],[x,1.296,z+.231],.018,n)
  g.band(m.trim,c,.217,.253,.044,0,.006,n,forward)
  for(let j=0;j<5;j++)g.band(j===1?m.accent:iron,c,-.237+j*.046,-.214+j*.046,.132,.084,.004,n,forward)
  if(fine)for(let j=0;j<8;j++){
    const a=tau*j/8
    bolt(b,[x+.221*Math.sin(a),1.296+.221*Math.cos(a),z+.29],.012)
  }
  strand(b,coal,cubic([x,1.296,z-.236],[.403,1.196,.161],[.633,1.041,.286],[1.074,1.131,.593],fine?21:10),.019,8)
}

export function coldBench(b:Bench){
  const {g,m,fine,tube}=b
  chamber(b)
  // The glazed gas bottles stay behind the analyzer. Each neck is
  // strapped independently to the rail and feeds the overhead manifold.
  g.box(mill,[-.479,1.497,-1.671],[1.161,1.934,.158],.017)
  g.box(m.frame,[-.491,.552,-1.426],[1.131,.137,.606],.017)
  for(const s of sides){
    const x=-.473+s*.242,c:V=[x,.619,-1.395]
    g.turn(s>0?m.panel:m.inlay,c,[[0,0],[0,.161],[.078,.203],[1.099,.204],[1.204,.188],[1.291,.078],[1.298,0]],b.n,upright)
    g.band(pewter,c,1.279,1.402,.077,0,.013,b.n,upright)
    g.band(m.accent,c,.789,.921,.211,.189,.008,b.n,upright)
    tube(nickel,[[x,1.984,-1.394],[x,2.26,-1.394],[x,2.26,.149],[x,2.362,.149]],.028,.072)
    for(const y of [.379,.979])g.band(coal,c,y,y+.051,.217,.188,.005,b.n,upright)
  }
  g.box(aged(m.panel,.746),[-.482,1.909,-1.211],[1.074,.25,.171],.022)
  for(const s of sides)encoder(b,[-.479+s*.321,1.912,-1.126],.083,.841*s)
  label(b,[-.468,1.909,-1.1255],.321,.083,'PURGE',tar,buff)
  harness(b,[-.807,2.317,.158],[.829,2.417,.598],.277,power,2,.017)
  g.box(blueing,[.726,.789,.664],[2.733,.259,.907],.033)
  g.box(m.trim,[.727,.932,.679],[2.818,.108,.959],.027)
  for(const x of [-.346,1.691]){
    g.box(m.frame,[x,.17,.628],[.668,.141,.733],.023)
    g.box(m.inlay,[x,.468,.618],[.551,.537,.722],.038)
    g.box(m.panel,[x,.466,.981],[.493,.427,.051],.019)
    vent(b,[x,.402,1.004],.371,.222,m.trim,4)
    boltSet(b,[x,.468,1.0065],.439,.372,.02)
  }
  // The tray stop is the public service socket. Two rails carry the
  // overhanging lip without blocking the thermal chamber at the left.
  for(const s of sides){
    const u=-.318+s*.292
    g.box(iron,[u,.712,1.167],[.071,.098,.64],.009)
    g.box(coal,[u,.775,1.264],[.043,.091,.478],.004)
  }
  g.box(nickel,[-.318,.743,1.241],[.614,.062,.529],.009)
  g.box(m.inlay,[-.318,.743,1.492],[.675,.198,.057],.016)
  capHook(b,[-.318,.734,1.516],.281,.081)
  for(let i=0;i<4;i++)g.box(i%2?m.tread:iron,[-.531+i*.134,.789,1.228],[.091,.046,.189],.009)
  label(b,[1.779,.803,1.1175],.432,.092,'RX 07',buff,tar,true)
  scuffs(b,[-.517,.947,1.1585],X,Z,2.362,.012,21,mill,17)
  horn(b)
  // Analyzer on two sliding guides, hanging from the cabin chase.
  for(const x of [.824,1.833]){
    tube(iron,[[x,1.307,.601],[x,2.455,.601],[x,2.455,.138],[x,2.771,.138]],.053,.102)
    g.box(nickel,[x,1.838,.718],[.187,.482,.317],.028)
    g.box(m.frame,[x,2.733,.136],[.278,.118,.302],.029)
  }
  g.box(m.inlay,[1.331,1.85,.782],[1.486,.801,.291],.057)
  scope(b,[1.337,1.877,.946],1.379,.622,'CAL')
  g.box(blueing,[1.349,1.201,.701],[1.471,.435,.711],.037)
  plate(b,[1.343,1.208,1.043],1.393,.343,.083,m.panel,.032)
  for(let i=0;i<3;i++){
    const u=.901+.401*i
    encoder(b,[u,1.223,1.085],.098,i*.721-.317)
    jack(b,[u+.174,1.241,1.084],.041,i===2?m.accent:m.inlay)
    label(b,[u+.201,1.135,1.0845],.142,.056,['IF','RF','LO'][i],tar,buff)
  }
  harness(b,[1.076,1.243,1.102],[1.878,1.245,1.101],.309,m.tread,1,.013)
  strand(b,coal,cubic([1.477,1.237,1.104],[1.16,.892,1.498],[.208,.961,1.302],[.107,1.266,.476],fine?24:11),.016,8)
  tube(m.trim,[[-1.503,2.004,.154],[-1.503,2.362,.154],[.817,2.362,.154],[.817,2.36,.598]],.052,.148)
  g.box(m.frame,[-.512,2.287,.158],[1.121,.247,.274],.037)
  letters(b,'COLD TEST',[-.513,2.299,.299],.101,m.signal)
}
