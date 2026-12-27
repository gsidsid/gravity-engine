import { X, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, coal, sides, steel, tin, web } from './craft.ts'
import { arch, type Point } from './architecture.ts'
import { ash, blueing, bolt, brass, iron, nickel, scuffs } from './fabrication.ts'

const opal=metal.optic(0xffe9bf), inspection=metal.optic(0xcae6eb)
const oxide=metal.enamel(0x6c3e2f), rubber=metal.cord(0x292526)

// Suspended split reflector. The short tube can be run separately for
// continuity checks. Both suspension straps terminate in the ceiling chase,
// well behind the gantry so the sling can still travel across the opening.
export function componentLight(b:Bench){
  const {g,w,m,fine,tube}=b
  for(const x of [-.389,1.043]){
    web(b,iron,x,.062,.033,[[2.789,.714],[2.487,.714],[2.221,.98],[2.166,.98]])
    g.box(m.frame,[x,2.752,.713],[.158,.07,.256],.009)
    g.box(m.inlay,[x,2.249,.981],[.124,.132,.136],.019)
    bolt(b,[x,2.26,1.049],.038)
  }
  tube(rubber,[[-.153,2.782,.807],[-.153,2.522,.807],[-.264,2.522,.807],[-.264,2.167,.807]],.016,.042)
  g.box(blueing,[.324,2.151,.99],[1.762,.125,.37],.017)
  web(b,m.panel,.324,1.813,.029,[[2.084,.752],[2.203,.871],[2.203,1.125],[2.124,1.204],[2.075,1.204]])
  g.box(nickel,[.321,2.096,1.032],[1.713,.058,.348],.011)
  for(const [x,len] of [[.065,1.114],[.901,.457]]){
    g.box(coal,[x,2.063,1.065],[len+.041,.061,.269],.012)
    g.box(x<.5?opal:inspection,[x,2.034,1.082],[len,.049,.245],.014)
  }
  g.box(m.inlay,[.649,2.109,1.217],[.127,.091,.033],.009)
  g.box(m.signal,[.649,2.108,1.233],[.04,.02,.009])
  if(fine){
    for(const x of [-.434,.572,.738,1.079]){
      web(b,steel,x,.014,.009,[[2.127,.906],[2.009,.906],[2.009,1.222],[2.096,1.222],[2.096,1.202]])
    }
    scuffs(b,[-.386,2.092,1.2185],X,Z,.924,.008,67,tin,9)
  }
  w.lamp([.29,1.994,1.067],0xffe8bc,1.08,-.48)
  // Glare visor indexed into the top slot of the rack. Its lens sits
  // forward of the instrument glass, out of the way of the patch leads.
  g.box(iron,[-1.795,2.296,.916],[1.174,.073,.258],.014)
  g.box(m.trim,[-1.796,2.279,1.031],[1.136,.049,.063],.007)
  g.box(m.glow,[-1.794,2.253,.981],[.788,.046,.125],.009)
}

// Stepped defroster and one armoured sidelight on each shoulder of the
// cold-soak chamber. The dogs and circular pressure seal stay accessible.
// Terminate the shield aft of the rolling shutter's vertical tracks.
export function soakLight(b:Bench){
  const {g,w,m,fine}=b
  const x=-1.494
  const rim=(end:number):Point[]=>[[x-.759,end],[x-.759,1.854],[x-.331,2.282],
    [x+.331,2.282],[x+.759,1.854],[x+.759,end]]
  arch(b,m.inlay,rim(1.729),.954,.157,.301)
  arch(b,m.panel,rim(1.746),1.116,.119,.064)
  arch(b,iron,rim(1.762),1.147,.076,.024)
  for(const s of sides){
    const u=x+s*.233
    g.box(m.frame,[u,2.526,.929],[.127,.503,.168],.023)
    g.box(m.trim,[u,2.377,.919],[.169,.117,.194],.016)
    const a=x+s*.385,c=x+s*.692
    arch(b,inspection,[[a,2.228],[c,1.921]],1.16,.046,.029)
    if(fine)for(const t of [.426,.648]){
      const h=2.613-t
      arch(b,steel,[[x+s*(t-.026),h-.026],[x+s*(t+.026),h+.026]],1.174,.012,.041)
    }
  }
  g.box(blueing,[x,2.292,1.157],[.469,.113,.046],.018)
  g.box(m.glow,[x,2.268,1.183],[.372,.037,.019],.006)
  w.lamp([x,2.172,1.224],0xc4e6ef,.807,-.42)

  // Second, warmer bank on the analyzer guides. A folded rear return
  // fastens it to the head unit without masking the top of the display.
  web(b,m.panel,1.328,1.437,.044,[[2.216,.653],[2.341,.653],[2.402,.714],[2.402,.974],[2.287,1.089]])
  g.box(m.frame,[1.327,2.297,.883],[1.371,.124,.391],.023)
  g.box(m.inlay,[1.332,2.251,1.032],[1.352,.101,.165],.021)
  g.box(opal,[1.332,2.22,1.096],[1.179,.046,.081],.01)
  if(fine){
    for(const x of [.745,1.921]){
      g.box(steel,[x,2.232,1.113],[.021,.08,.059],.006)
      bolt(b,[x,2.258,1.1425],.017)
    }
  }
  w.lamp([1.332,2.185,1.123],0xffe9bf,.892,-.41)
}

// A single salvaged, wire-protected tube looks across the payoff reel.
// Open ends on the dust shield keep hot air from collecting at the caps.
export function lineLight(b:Bench){
  const {g,w,m,fine,tube}=b
  const x=-1.441
  for(const s of sides){
    const u=x+s*.561
    g.pipe(ash,[u,2.097,1.074],[u,2.787,1.074],.024,8)
    g.box(m.inlay,[u,2.74,1.074],[.142,.097,.177],.014)
    g.box(blueing,[u,2.117,1.074],[.111,.122,.163],.016)
    g.pipe(brass,[u-s*.084,2.06,1.117],[u+s*.044,2.06,1.117],.083,b.n)
    web(b,iron,u,.044,.021,[[2.102,.947],[2.102,.991],[2.019,.991],[1.95,1.06],[1.95,1.176],[2.019,1.245],[2.129,1.245]])
  }
  web(b,oxide,x,1.307,.023,[[2.077,.911],[2.201,1.035],[2.201,1.151],[2.083,1.269]])
  g.pipe(steel,[x-.579,1.979,1.215],[x+.58,1.979,1.215],.013,8)
  g.pipe(opal,[x-.497,2.06,1.117],[x+.497,2.06,1.117],.06,b.n)
  if(fine)for(const s of sides){
    const u=x+s*.319
    web(b,nickel,u,.015,.01,[[2.116,.956],[2.012,.956],[1.967,1.001],[1.967,1.214],[2.062,1.214],[2.109,1.261]])
  }
  w.lamp([x,1.984,1.138],0xffd08a,.953,-.466)

  // Dust extraction head with vertical throat and removable capture fins.
  // The front lip carries a white inspection lamp, leaving the stroke
  // of the die lever clear to the right.
  g.box(blueing,[.429,2.613,.869],[.32,.347,.311],.03)
  g.box(m.trim,[.429,2.722,.869],[.425,.097,.413],.018)
  arch(b,ash,[[-.172,2.261],[.071,2.504],[.791,2.504],[1.034,2.261]],.944,.056,.456)
  g.box(m.frame,[.428,2.41,.954],[.845,.157,.404],.022)
  g.box(oxide,[.431,2.287,.979],[1.232,.108,.474],.028)
  g.box(coal,[.438,2.236,.934],[1.142,.065,.302],.012)
  for(let j=0;j<(fine?14:6);j++){
    const u=-.021+j*(.931/(fine?13:5))
    g.box(j%4===2?nickel:iron,[u,2.207,.938],[.034,.032,.267])
  }
  g.box(steel,[.444,2.233,1.188],[1.173,.07,.112],.015)
  g.box(inspection,[.441,2.206,1.203],[.953,.052,.116],.012)
  g.box(m.accent,[.831,2.293,1.216],[.247,.033,.014])
  tube(rubber,[[.712,2.785,.971],[.712,2.628,.971],[.572,2.628,.971]],.024,.05)
  w.lamp([.55,2.149,1.152],0xdbebf4,.922,-.424)
}
