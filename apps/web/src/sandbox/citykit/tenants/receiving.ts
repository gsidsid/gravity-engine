import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { V } from '../../vessel/geometry'
import { type Bench, bench, diffuser, edge, ember, glass, linen, oxide, pair, seal, soot, strip, zinc } from './workbench'

const back: V=[0,0,-1]

// See market/structure.rear. These are the centre lines of the sliding
// leaves, not the centres of their approach sockets. The lintel bearing
// face is 116.5 mm behind each shop's structural wall centre.
type Door=[x:number, wall:number, projection:number, service:string]
const doors:Record<string,Door>={
  'shopfront-leaf-press': [-1.806,-1.793,.067,'PAPER'],
  'shopfront-ember-flatbread': [1.59,-1.618,.067,'FLOUR'],
  'shopfront-grain-mill': [1.749,-1.678,.152,'SACKS'],
  'shopfront-stitch-loft': [-1.568,-1.865,.166,'CLOTH'],
  'shopfront-survey-yard': [-1.916,-2.007,.202,'OPTICS'],
  'shopfront-shard-kiln': [-1.97,-2.113,.181,'CLAY'],
}

export function loading(g: Works, theme: PortTheme, id: string, lod: number) {
  const door=doors[id]
  if (!door || !lod) return
  const [x,wall,d,goods]=door
  const b=bench(g,theme,lod,[x,0,wall-.1165],back)
  const {box,pan,stamp,bolt,wear,t,view,at,coat,ice,dry,lamp,fine,accent}=b
  // A folded lintel with a recessed downlight. It clears the upper
  // carrier of the door even on the two shallowest masonry returns.
  const z=d-.017
  pan(soot,0,2.506,.007,1.072,.328,.031,.048)
  t.loft(coat,[[-.003,.549,.091,.047],[z-.017,.526,.091,.047],
    [z,.509,.074,.031]],at(0,2.554,0),view)
  box(seal,0,2.55,z+.002,.773,.132,.009)
  stamp(goods,linen,0,2.55,z+.0065,.091)
  box(soot,0,2.414,d*.37,.914,.113,d*.68)
  diffuser(b,0,2.398,d*.71,.768,lamp)
  box(zinc,0,2.446,d*.71,.876,.029,d*.361)
  // A separate release box is entirely outside the opening. The feed
  // comes down the fixed jamb on the opposite side from the door shoe.
  const s=Math.sign(x), q=s*.589
  box(seal,q,1.734,-.014,.043,1.471,.032)
  pan(zinc,q,1.259,.006,.187,.413,.074,.022)
  pan(soot,q,1.261,.043,.149,.367,.021,.017)
  box(lamp,q,1.374,.055,.092,.043,.008)
  box(accent,q,1.209,.056,.102,.127,.013)
  if (ice) {
    for (const j of pair) box(accent,j*.443,2.568,z+.002,.055,.097,.017)
    box(zinc,q,1.471,.019,.189,.037,.094)
  } else if (dry) {
    for (let j=0;j<3;j++) {
      const v=2.502+j*.043
      for (const k of pair) box(zinc,k*.445,v,z+.003,.076,.016,.014)
    }
  } else {
    box(zinc,0,2.65,d*.344,.977,.028,d*.684)
    for (const k of pair) box(accent,k*.439,2.547,z+.002,.021,.069,.009)
  }
  if (fine) {
    for (const k of pair) {
      bolt(q,1.261+k*.153,.0535,.009)
      box(zinc,q,1.83+k*.337,-.009,.074,.039,.046)
    }
    box(seal,q,1.194,.062,.073,.017,.007)
    wear(0,2.458,d*.8905,.816,.023,7,x)
  }
}

// Narrow extruded weatherhead. Different from a free-standing pavilion
// hood, the entire folded section fits within the thickness of the wind
// screen's rear shoe. The baffles sit above eye height on the tram stop.
function head(b: Bench, y: number, w: number, d: number) {
  const {t,at,view,box,coat,ice,dry,accent,lamp,fine,lod,wear}=b
  const height=ice?.173:dry?.118:.14
  const a=w*.5,h=height*.5,z=d-.029
  t.loft(coat,[[-.012,a,h,.039],[z-.035,a,h,.039],[z,a-.035,h-.019,.02]],
    at(0,y,0),view)
  strip(b,0,y-h-.037,.013,w-.148,lamp)
  if (!lod) return
  if (ice) {
    for (const s of pair) {
      box(accent,s*(a-.103),y,z,.064,height*.626,.031)
      box(edge,s*(a-.166),y,z+.002,.016,height*.716,.016)
    }
  } else if (dry) {
    box(soot,0,y,z+.003,w-.205,.054,.009)
    for (const s of pair) box(zinc,0,y+s*.021,z+.013,w-.231,.011,.021)
  } else {
    box(zinc,0,y+.017,z+.003,w-.214,.027,.014)
    for (const s of pair) box(soot,s*(a-.129),y-.021,z+.002,.056,.017,.009)
  }
  if (fine) wear(0,y+h-.021,z,w-.382,.021,8,w)
}

function route(b: Bench) {
  const {box,pan,stamp,bolt,wear,lamp,accent,coat,lod,fine,ice,dry}=b
  const name=ice?'NORTH LINE':dry?'PORT LINE':'RIVER LINE'
  pan(soot,0,1.427,.024,1.674,1.506,.079,.122)
  pan(coat,0,1.412,.061,1.568,1.382,.068,.079)
  pan(glass,0,1.531,.097,1.434,.983,.031,.039)
  head(b,2.19,1.808,ice?.212:dry?.267:.191)
  stamp(name,lamp,0,1.855,.1125,.128)
  box(zinc,0,1.503,.122,1.162,.059,.036)
  // Directional timetable on the closed bay, clear of the accessible
  // platform, fare reader and existing network diagram on the other end.
  const n=ice?4:dry?5:6
  for (let i=0;i<n;i++) {
    const x=1.072*(i/(n-1)-.5)
    pan(i===1?ember:accent,x,1.504,.149,.122,.131,.063,.027)
    if (lod) {
      box(i===1?soot:linen,x,1.505,.182,.052,.055,.013)
      box(linen,x,1.326,.117,.116,.019,.011)
      box(i<2?zinc:lamp,x,1.258,.118,.075,.019,.013)
    }
  }
  box(soot,0,.906,.104,1.298,.161,.046)
  if (lod) {
    stamp('BOARD OTHER SIDE',linen,0,.906,.127,.073)
    if (fine) {
      wear(0,1.023,.095,1.306,.038,11,n)
      for (const s of pair) bolt(s*.697,.966,.095,.016)
    }
  }
}

// Rear bread delivery and the separate parcel hatch of the exchange.
// A shadow line remains visible above the projecting door pan at all
// three distances. Nothing reaches into the queue on the opposite side.
function shutter(b: Bench, exchange: boolean) {
  const {box,pan,stamp,wear,t,at,bolt,coat,lamp,lod,fine,ice,dry,accent}=b
  const w=exchange?1.573:1.33,h=exchange?1.76:1.364
  const y=1.318,top=y+h/2
  pan(soot,0,y,.026,w,h,.083,.089)
  pan(zinc,0,y,.071,w-.092,h-.121,.051,.076)
  pan(seal,0,y,.091,w-.148,h-.209,.038,.056)
  head(b,top-.018,w+.174,exchange?.173:.212)
  const a=w/2-.144
  if (exchange) {
    for (const s of pair) {
      const x=s*(a*.5+.018)
      pan(coat,x,y+.068,.116,a-.022,1.112,.063,.042)
      if (lod) {
        box(zinc,x,s*.123+1.209,.155,.404,.079,.034)
        for (const k of pair) box(soot,x+k*.163,s*.123+1.209,.166,.054,.094,.03)
      }
    }
    box(soot,0,1.566,.152,w-.462,.176,.034)
    stamp('RETURNS',linen,0,1.566,.169,.108)
    box(accent,0,.68,.118,w-.259,.106,.049)
  } else {
    pan(coat,0,1.272,.117,w-.299,.79,.067,.043)
    pan(soot,0,1.454,.155,w-.481,.176,.032,.019)
    stamp('FLOUR',linen,0,1.454,.171,.109)
    box(zinc,0,.902,.132,w-.16,.081,.089)
    if (lod) {
      for (const s of pair) {
        const x=.25*s
        box(soot,x,1.135,.152,.056,.127,.053)
        box(accent,x,1.127,.179,.078,.045,.03)
      }
      box(zinc,0,1.127,.187,.518,.031,.019)
    }
  }
  if (lod) {
    for (const s of pair) {
      const x=s*(w/2-.089)
      box(seal,x,y-.039,.114,.044,h-.416,.044)
      for (const k of pair) {
        const a=y+k*h*.259
        box(ice?accent:zinc,x,a,.139,.077,.162,.044)
        bolt(x,a,.161,.016)
      }
      if (dry) for (const k of pair) {
        const z=exchange?.145:.149
        const v=y+k*h*.259
        t.beam(oxide,at(x,v,z),at(x-s*.081,v+.08,z),.043,.029)
      }
    }
    box(lamp,.181,top-.222,.113,.215,.025,.009)
  }
  if (fine) {
    wear(0,exchange?.919:1.356,exchange?.1475:.1505,w-.409,.071,9,w)
    wear(0,top-.099,.0965,w-.283,.052,6,h)
  }
}

export function platform(g: Works, theme: PortTheme, type: number, lod: number) {
  if (type===0) head(bench(g,theme,lod,[1.59,0,-1.0015],back),2.541,2.713,.198)
  if (type===1) shutter(bench(g,theme,lod,[1.748,0,-1.0165],back),false)
  if (type===2) route(bench(g,theme,lod,[-5.529,0,-.947],back))
  if (type===3) shutter(bench(g,theme,lod,[-4.631,0,-1.051],back),true)
}
