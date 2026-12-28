import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Z, type V } from '../../vessel/geometry'
import { type Bench, bench, ember, glass, linen, oxide, pair, seal, soot, strip, zinc } from './workbench'

const sail = metal.grit(0x947f64)
const wool = metal.grit(0x63685e)
const unbleached = metal.grit(0xb6ab8e)
const canvas = metal.grit(0x4a514f)
const left: V=[-1,0,0]

// Broth. A heated pass light and individual order flags hung in front
// of the 506 mm extractor. The lower lip hides the luminous tape from
// anyone standing directly across the counter, but leaves its pool open.
function pass(b: Bench) {
  const {t,at,across,box,pan,bolt,wear,coat,accent,lamp,lod,fine,ice,dry}=b
  const w=dry?2.297:ice?2.06:2.194
  const h=ice?.353:.269
  const level=ice?4.209:dry?4.052:4.134
  const a=w*.5-.187
  for (const s of pair) {
    const x=s*a
    const bottom=level+h*.25
    box(soot,x,(4.945+bottom)/2,.139,ice?.124:.077,4.945-bottom,.115)
    if (!lod) continue
    pan(coat,x,4.881,.119,.226,.132,.214,.019)
    t.beam(zinc,at(x,level+.098,.146),at(x-s*.289,4.83,.15),.046,.038)
    bolt(x,4.856,.226)
  }
  // Asymmetric side returns. The leading edge is a continuous folded
  // section across the entire queue, including at street silhouette LOD.
  const h2=h*.5
  t.loft(coat,[[-w*.5,h2-.065,.089,.029,.056,-.024],
    [-w*.5+.199,h2,.127,.038],[w*.5-.093,h2,.127,.038],
    [w*.5,h2-.041,.09,.025,.021,-.037]],at(0,level,.142),across)
  const mid=level-h2
  box(seal,0,mid+.022,.16,w-.35,.118,.209)
  strip(b,0,mid-.068,.055,w-.447,lamp)
  box(accent,0,mid-.046,.261,w-.372,.054,.029)
  if (dry) {
    for (let j=0;j<3;j++) {
      const x=(j-1)*.583
      t.beam(zinc,at(x-.19,level+.088,.068),at(x+.184,level+.464,.069),.054,.049)
      t.beam(oxide,at(x+.184,level+.464,.069),at(x+.365,level+.111,.069),.032,.045)
    }
  } else if (ice) {
    box(soot,0,level+.19,.152,w-.411,.11,.171)
    for (const s of pair) box(accent,s*(a-.164),level+.199,.24,.067,.118,.037)
  } else {
    box(zinc,0,level+.143,.14,w-.296,.036,.196)
    box(coat,0,level+.158,.199,w-.313,.024,.056)
  }
  if (!lod) return
  pan(soot,-.28,level+.026,.273,.95,.166,.045,.028)
  for(let i=0;i<9;i++)box(i===0?accent:zinc,-.68+.101*i,level+.027,.296,.067,.095,.013)
  box(seal,.49,level+.02,.273,.452,.144,.039)
  for (let j=0;j<3;j++) {
    const x=.357+j*.128
    box(j===1?ember:glass,x,level+.021,.297,.088,.096,.033)
    if (fine) {
      box(zinc,x,level+.07,.312,.104,.017,.019)
      bolt(x,level-.044,.2925,.01)
    }
  }
  wear(-.189,mid-.021,.2755,1.243,.044,9,7.19)
}

// Baths. Clean linen is visible above the flap of a separate dirty-linen
// chute. It occupies only the blind return of the changing room. The
// weather posts and the east advertising glass are on independent seats.
function towels(b: Bench) {
  const {t,at,view,box,pan,stamp,bolt,wear,lod,fine,coat,accent,lamp,ice,dry}=b
  pan(soot,0,1.523,.04,1.341,2.137,.11,.117)
  pan(coat,0,1.549,.1,1.244,1.964,.057,.079)
  pan(seal,0,1.976,.132,1.052,.63,.044,.053)
  const h=ice?.152:dry?.081:.108
  t.loft(coat,[[-.008,.69,h/2,.035],[.252,.69,h/2,.035],
    [.297,.637,h*.37,.019]],at(0,2.58,0),view)
  strip(b,0,2.58-h*.5-.038,.095,.953,lamp)
  pan(soot,0,1.073,.124,1.079,.542,.051,.076)
  pan(zinc,0,1.142,.161,.983,.326,.063,.045)
  pan(seal,0,1.173,.202,.87,.202,.03,.024)
  stamp('RETURN',linen,0,1.173,.217,.126)
  box(accent,0,.969,.218,.873,.043,.122)
  for (const s of pair) {
    box(zinc,.479*s,1.015,.186,.069,.177,.124)
    if (lod) t.pipe(soot,at(.478*s,.995,.232),at(.478*s,.995,.254),.028,7)
  }
  const stacks=ice?2:dry?4:3
  for (let j=0;j<stacks;j++) {
    const pitch=.92/stacks
    const x=pitch*(j-(stacks-1)*.5)
    const depth=j%2?.097:.131
    const n=ice?2:dry?3:j===1?2:3
    const step=ice?.197:.135
    for (let k=0;k<n;k++) {
      const m=(k+j)%3?unbleached:wool
      const y=1.714+(k+.5)*step
      pan(m,x,y,.143+depth*.5,pitch-.012,step-.009,depth,.037)
      if (fine) box(sail,x,y-.021,.143+depth,pitch-.067,.013,.014)
    }
    if (lod) {
      box(dry?oxide:linen,x,1.711+n*step*.5,.145+depth,.049,n*step-.013,.013)
      box(seal,x,1.816,.151+depth,.086,.063,.012)
    }
  }
  if (ice) {
    for (const s of pair) {
      box(accent,s*.542,1.97,.174,.049,.709,.153)
      if (lod) box(soot,s*.541,1.787,.247,.075,.072,.048)
    }
  } else if (dry) {
    for (let j=0;j<4;j++) {
      box(zinc,0,1.454+j*.052,.154,.964,.023,.088)
      if (fine) box(oxide,0,1.449+j*.052,.199,.876,.017,.013)
    }
  } else {
    box(zinc,0,1.652,.217,1.085,.059,.197)
    box(accent,0,1.658,.313,1.051,.069,.038)
  }
  if (!lod) return
  for (const s of pair) bolt(s*.543,.709,.1285,.018)
  box(zinc,0,.696,.155,.903,.063,.068)
  wear(0,.676,.1285,.865,.09,11,2.8)
  wear(0,2.58+h*.24,.297,.903,.028,9,5.2)
}

// Steam Press. The low-slung dispatch rail carries covered flatwork
// bundles above the pickup table. One bare carriage is parked at the
// outer stop. The gap behind the rail clears the radiant heat bank.
function line(b: Bench) {
  const {t,at,across,pan,box,wear,stamp,bolt,ice,dry,lod,fine,coat,accent,lamp}=b
  const w=ice?2.532:dry?2.844:2.688
  const count=ice?3:dry?5:4
  for (const s of pair) {
    const x=s*(w/2-.196)
    box(coat,x,4.046,.155,.124,.516,.176)
    if (lod) {
      t.beam(zinc,at(x,3.873,.173),at(x-s*.297,4.301,.164),.061,.071)
      bolt(x,3.968,.243,.017)
    }
  }
  box(soot,0,3.746,.149,w,.196,.18)
  box(zinc,0,3.664,.227,w-.012,.062,.088)
  box(accent,0,3.807,.239,w-.067,.024,.041)
  strip(b,0,3.755,.235,w*.51,lamp)
  if (lod) {
    pan(soot,-w*.367,3.744,.239,.538,.111,.037,.022)
    stamp('READY',linen,-w*.367,3.744,.2575,.083)
  }
  for (let i=0;i<count;i++) {
    const pitch=(w-.113)/count
    const x=pitch*(i-(count-1)/2)
    const centre=3.523
    pan(zinc,x,3.628,.152,.21,.143,.201,.039)
    box(soot,x,3.555,.142,.097,.155,.096)
    if (i===count-1) {
      box(accent,x,3.481,.169,.208,.058,.119)
      if (lod) bolt(x,3.628,.2525,.016)
      continue
    }
    const width=pitch-.064
    const length=(ice?.845:dry?.671:.769)+.067*Math.cos(i*2.83)
    const y=centre-length/2
    const depth=ice?.298:dry?.176:.231
    const skin=ice?canvas:dry?sail:i%2?unbleached:wool
    t.loft(skin,[[-width*.5,length*.5-.071,depth*.5-.039,.023],
      [-width*.5+.07,length*.5,depth*.5,.054],[width*.5-.07,length*.5,depth*.5,.054],
      [width*.5,length*.5-.071,depth*.5-.039,.023]],at(x,y,.188),across)
    pan(soot,x,centre-.024,.186,width-.024,.092,depth+.038,.023)
    if (!lod) continue
    const z=.188+depth/2
    const band=ice?.094:.066
    box(i===1?accent:linen,x,y-.102,z,width-.166,band,.017)
    box(soot,x+.033,y+.079,z,.171,.148,.018)
    box(linen,x+.033,y+.082,z+.009,.142,.117,.009)
    if (fine) {
      stamp('0'+(i+1),soot,x+.033,y+.082,z+.0135,.061)
      wear(x,y-.124,z,width-.222,.091,5,i+1)
      for (const s of pair) bolt(x+s*(width/2-.073),centre-.018,z+.017,.012)
    }
  }
}

export function counter(g: Works,theme: PortTheme,name: string,lod: number){
  if(name==='BROTH')pass(bench(g,theme,lod,[-.473,0,1.15],Z))
  if(name==='BATHS')towels(bench(g,theme,lod,[-2.07,0,-.859],left))
  if(name==='STEAM PRESS')line(bench(g,theme,lod,[1.759,0,1.121],Z))
}
