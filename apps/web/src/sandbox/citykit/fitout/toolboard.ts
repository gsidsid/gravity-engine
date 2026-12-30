import { formedTube } from '../../port/metalwork'
import { type Bench, seal, zinc, edge, pair, soot, linen, strip } from '../tenants/workbench'
import { iron, gauge, pull, mesh, casting, tin, brass, chalk, sleeve, varnish, drawer, ledge } from './wallFittings'

// Back of the hire trestle. Sized for 26–55 mm gland spanners. Leave
// an empty hanging pin between the two sets and the shadow of its tool.
function sockets(b: Bench) {
  const { t, at, box, bolt, fine, ice, dry, view } = b
  const beam = 2.337
  const tools = ice ? 6 : dry ? 5 : 8
  const pitch = 2.33 / tools
  box(iron,-2.59,beam,.163,2.556,.147,.126)
  box(zinc,-2.59,beam+.035,.202,2.54,.026,.046)
  for (let i=0; i<tools; i++) {
    const x = -2.59 + (i-(tools-1)*.5)*pitch
    const k = i<3 ? i : i-2
    const r = .093-.0057*k
    const y = beam + .027-r*.57
    const end = 1.393+.053*k
    const peg = beam+.006
    box(seal,x,peg,.219,.093,.119,.053)
    t.pipe(tin,at(x,peg,.221),at(x,peg,.348),.021, fine ? 10 : 6)
    t.pipe(iron,at(x,peg,.334),at(x,peg,.363),.035, fine ? 10 : 6)
    // Empty tool silhouette is paint on the backboard.
    if (i===3) {
      box(iron,x,y-.4,.114,.052,.755,.005)
      t.band(iron,at(x,y,.113),-.001,.004,r,.56*r,0,12,view)
      continue
    }
    const a = ice ? sleeve : i%2 ? tin : zinc
    t.band(a,at(x,y,.282),-.035,.035,r,r*.56,fine ? .006 : 0,fine ? 16 : 10,view)
    box(a,x,(end+y)*.5,.279,r*.65,y-end-r*.91,.037)
    const length = (y-end)*.48
    box(ice ? varnish : dry ? casting : sleeve,x,y-.192-length*.5,.279,r*.78,length,.052)
    // Open jaw. The heel carries into the shank and both forged fingers.
    box(tin,x,end+.016,.281,r*1.72,.071,.047)
    for (const s of pair) {
      const q = x+s*r*.68
      t.beam(tin,at(q,end+.014,.281),at(q+r*.226,end-.093,.281),.041,.044)
    }
    if (fine) {
      box(ice ? edge : b.accent,x,y-.221,.305,r*.77,.027,.007)
      box(soot,x+.009,y-.224-length*.5,.306,.013,length*.64,.005)
      bolt(x,peg,.362,.007)
    }
  }
}

// The right lane supplies the conduit bender. Its mandrels are stored
// upright in a comb so the lane stays clear when the tray pulls forward.
function mandrels(b: Bench) {
  const { t, at, box, fine, lod, view, dry, ice, accent } = b
  const x=1.637,w=1.982
  box(iron,x,1.795,.047,w,2.848,.113)
  ledge(b,x,1.246,.097,w+.036,.287)
  ledge(b,x,2.686,.097,w+.036,.246)
  if (ice) {
    // Heated roller door and its two pressure guides.
    box(casting,x,2.844,.189,w+.022,.244,.332)
    box(zinc,x,2.869,.359,w-.127,.122,.044)
    if (lod) for (let k=0;k<5;k++) {
      box(b.coat,x,2.628-k*.083,.389,w-.142,.078,.035)
      if (fine) box(tin,x,2.602-k*.083,.406,w-.21,.009,.008)
    }
    for (const s of pair) box(b.coat,x+s*(w*.5-.018),1.942,.25,.106,1.625,.342)
    box(seal,x,2.235,.392,w-.134,.055,.049)
  } else {
    const n=dry?3:4
    const step=(w-.09)/n
    for(let i=0;i<n;i++){
      const a=x+(i-(n-1)*.5)*step
      const y=2.958+(i===0?.026:0)
      box(dry ? sleeve : zinc,a,y,.193,step-.029,.281,.214)
      if (lod) pull(b,a,y,.3,step*.465,b.accent)
    }
  }
  box(soot,x,1.466,.209,w-.119,.348,.212)
  for(let i=0;i<5;i++){
    const q=x+.31*(i-2),r=.088+.007*i
    const y=[2.41,2.286,2.477,2.103,2.255][i]
    if(i===1&&dry)continue
    if(i===2&&ice)continue
    t.pipe(i%2 ? casting : zinc,at(q,1.256,.215),at(q,y,.215),r,lod?12:6)
    if(!lod)continue
    t.pipe(soot,at(q,y-.068,.215),at(q,y+.017,.215),r+.006,12)
    t.pipe(tin,at(q,y+.014,.215),at(q,y+.027,.215),r*.74,12)
    t.pipe(i%2?accent:brass,at(q,1.804,.215),at(q,1.894,.215),r+.006,12)
    box(casting,q,1.582,.308,.197,.211,.074)
    if (fine) {
      t.band(tin,at(q,1.56,.347),-.006,.024,.041,.022,.004,12,view)
      t.pipe(iron,at(q,1.56,.339),at(q,1.56,.351),.027,10)
    }
  }
  box(mesh,x,.781,.137,w-.109,.589,.082)
  if (lod) for(let j=0;j<6;j++)
    box(casting,x,.544+j*.089,.194,w-.19,.029,.054)
}

// Narrow service column splits two very different load paths. Two
// isolation valves are reachable without opening the exchange cabinet.
function manifold(b: Bench){
  const {box,t,at,view,ice,dry,stamp,lod,fine,accent} = b
  const x=-.336
  box(sleeve,x,1.977,.049,1.307,3.652,.124)
  box(iron,x,1.683,.096,1.109,2.081,.068)
  box(b.coat,x,2.427,.154,1.185,.572,.193)
  gauge(b,x-.228,2.431,.25,ice?.58:dry?-.55:.191)
  if(lod){
    box(soot,x+.21,2.451,.244,.439,.232,.043)
    stamp(ice?'HEAT':dry?'AIR':'OIL',linen,x+.206,2.45,.2655,.091)
    box(b.lamp,x+.221,2.299,.252,.251,.026,.013)
  }
  for (const s of pair) {
    const u=x+s*.274
    t.pipe(s<0?zinc:brass,at(u,.633,.205),at(u,2.204,.205),.055,lod ? 10 : 6)
    box(casting,u,1.644,.205,.169,.218,.162)
    if(!lod)continue
    t.pipe(edge,at(u,1.644,.266),at(u,1.644,.401),.031,8)
    t.band(s<0?varnish:accent,at(u,1.644,.37),-.017,.017,.124,.099,fine?.005:0,fine?20:10,view)
    for(let j=0;j<3;j++){
      const a=j*2*Math.PI/3
      t.beam(zinc,at(u+Math.cos(a)*.024,1.644+Math.sin(a)*.024,.367),at(u+Math.cos(a)*.113,1.644+Math.sin(a)*.113,.367),.018,.019)
    }
    for(const y of [1.104,1.897]){
      box(iron,u,y,.186,.165,.078,.147)
      t.pipe(tin,at(u,y-.037,.205),at(u,y+.04,.205),.071,10)
    }
  }
  box(zinc,x,.477,.167,1.238,.456,.252)
  if (lod) {
    for (const s of pair) drawer(b,x+s*.297,.477,.29,.566,.357,s<0 ? iron : casting)
    // Frost blankets the feed, Copper returns the spent air over a taller trap.
    const y=ice?3.338:dry?3.661:3.507
    formedTube(t,ice?sleeve:dry?brass:tin,[
      at(x-.294,2.696,.182),at(x-.294,y,.182),at(x+.294,y,.182),at(x+.294,2.694,.182),
    ],ice?.092:.055,.149,fine?12:8)
    box(casting,x,3.023,.183,.984,.107,.197)
  }
}

export function toolboard(b: Bench) {
  const { box, t, at, ice, dry, stamp, lod, fine, wear, accent } = b
  const w=2.802,x=-2.59
  box(soot,x,1.842,.049,w,3.411,.108)
  box(ice?b.coat:dry?chalk:casting,x,1.989,.092,w-.161,1.468,.043)
  ledge(b,x,1.214,.089,w,.316)
  for (const s of pair) {
    box(zinc,x+s*1.338,1.842,.133,.075,3.35,.093)
    box(s<0 ? b.coat : iron,x+s*.649,.648,.16,1.275,.867,.181)
    for(let j=0;j<2;j++) drawer(b,x+s*.649,.465+j*.387,.25,1.226,.336,j ? casting : b.coat)
  }
  if(lod)sockets(b)
  else box(iron,x,2.337,.156,w-.25,.191,.131)
  // Above reach, a gravity return for the chained sharpening stones at
  // Copper, sealed filter cartridges at Frost, open timber bins at Range.
  box(iron,x,3.004,.187,w-.152,.542,.189)
  if(lod) {
    for(let i=0;i<4;i++){
      const q=x+(i-1.5)*.619
      const face=ice?b.coat:dry?iron:chalk
      if(dry) {
        t.pipe(zinc,at(q,3.012,.274),at(q,3.012,.335),.141,14)
        t.band(casting,at(q,3.012,.291),.014,.079,.196,.133,.005,16,b.view)
        t.pipe(iron,at(q,3.012,.327),at(q,3.012,.386),.047,8)
      } else {
        box(face,q,3.007,.286,.578,.438,.192)
        box(seal,q,2.973,.386,.244,.068,.025)
        box(accent,q,3.139,.382,.434,.036,.009)
        if(fine) {
          b.bolt(q-.219,2.862,.382)
          b.bolt(q+.219,2.862,.382)
        }
      }
    }
    strip(b,x,2.648,.112,2.595,b.lamp)
    box(iron,x,3.41,.193,2.571,.271,.203)
    stamp(ice?'INSULATED':dry?'GRINDING':'RETURN TO RACK',linen,x,3.412,.2945,.136)
    wear(x,3.54,.2945,2.47,.055,dry?17:5,5)
  }
  mandrels(b)
  manifold(b)
}
