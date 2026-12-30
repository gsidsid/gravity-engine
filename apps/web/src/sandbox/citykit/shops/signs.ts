import type { Works } from '../../port/kit'
import { metal, milled } from '../../port/metalwork'
import { X, Y, Z, add, mul, type Axes, type Coating, type V } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { standardOf } from '../letterpress/measure'

const channel=metal.satin(0x675e50)

// Mote and Wake have vertical as well as horizontal fascia. The separate
// letters have wider dies so that W and M retain their full cap height.
// Keep a shallow metal return, even on the one-piece distance drawing.
export function word(w: Works, text: string, [x,y,z]: V, height: number, m: Coating, fine: boolean) {
  const width=(text.length===1?1.028:text.length*1.05-.25)*height
  const rise=fine?.018:.004
  const standard=standardOf(w)
  if(standard!=='flight') signCarrier(w,[x,y,z],height,standard,fine)
  castText(w.g,standard,text,width,height,m,Z,(u,v,d)=>[x+u,y+v,z+rise+d],
    rise+.00035,m[2]===70?channel:m,true)
}

// Stock comes in three profiles. Coordinates are relative to the
// replaceable insert's print face, with +Z towards the pavement.
// The extrusion and clamps never depend on a particular legend.
type Stock='alpine'|'ice'|'badlands'
type Shell=Works['g']
const gasket=metal.elastic(0x222629), stud=metal.turned(0x978f82)
const strata={
  alpine: { frame:metal.enamel(0x36423f), edge:metal.satin(0x958775), lamp:metal.optic(0xc4ae87) },
  ice: { frame:metal.carbon(0x354752), edge:metal.satin(0x92a1a3), lamp:metal.optic(0xd6c39f) },
  badlands: { frame:metal.grit(0x60463a), edge:metal.satin(0xa37e58), lamp:metal.optic(0xc59564) },
}
function stock(w:Works, [x,y,z]:V, climate:Stock, fine:boolean) {
  return {g:w.g,p:(a:number,b:number,d:number):V=>[x+a,y+b,z+d],fine,climate,...strata[climate]}
}
type Seat=ReturnType<typeof stock>
const hands=[-1,1] as const

// Extrude a true obround punch through a square-ended web. The inner
// arc and outer rectangle share the same two centres so the cap strips
// meet without a fan over the hole. The cut edge exposes bare stock.
function punch(s:Seat,c:V,w:number,h:number,t:number,axes:Axes=[X,Y,Z]) {
  const {g,frame,edge,fine}=s, [u,v,n]=axes
  const point=(a:number,b:number,d:number)=>add(add(c,mul(u,a)),add(mul(v,b),mul(n,d)))
  const half=h*.5, span=(w-h)*.5, bore=half*.46
  const steps=fine?8:4
  const ring=[] as {inside:V[],outside:V[],normal:V}[]
  for(const hand of [1,-1])for(let j=0;j<=steps;j++){
    const a=Math.PI*(j/steps-.5),x=hand*Math.cos(a),y=hand*Math.sin(a)
    const r=half/Math.max(Math.abs(x),Math.abs(y))
    const arc=(radius:number)=>hands.map(d=>point(hand*span+x*radius,y*radius,d*t*.5))
    ring.push({inside:arc(bore),outside:arc(r),normal:add(mul(u,x),mul(v,y))})
  }
  for(let j=0;j<ring.length;j++){
    const a=ring[j],b=ring[(j+1)%ring.length]
    for(let k=0;k<2;k++)g.face([a.outside[k],b.outside[k],b.inside[k],a.inside[k]],frame,mul(n,hands[k]))
    const out=add(a.normal,b.normal)
    g.face([a.outside[0],b.outside[0],b.outside[1],a.outside[1]],frame,out)
    g.face([a.inside[0],b.inside[0],b.inside[1],a.inside[1]],edge,mul(out,-1))
  }
}

function fastener(g:Shell,c:V,r:number) {
  g.turn(stud,c,[[-.001,r*.92],[.0016,r],[.003,r*.76],[.003,r*.56],
    [.0058,r*.52],[.0058,r*.26],[.0037,r*.21],[.0037,0]],6,[Z,X,Y],0,Math.PI*2,true)
}

// A replaceable batten in a rubber boot, rotated towards the print
// surface. Only the aperture emits. Both ends terminate in dark ferrules.
function batten(s:Seat,c:V,w:number,up:boolean) {
  const {g,fine,lamp,edge}=s
  const k=up?1:-1,n:V=[0,k*.8,-.6],edgewise:V=[0,-.6,-k*.8]
  const axes:Axes=[X,edgewise,n]
  g.box(gasket,c,[w,.034,.025],fine?.002:0,axes)
  const at=(u:number,v:number,d:number)=>add(add(c,mul(X,u)),add(mul(edgewise,v),mul(n,d)))
  const a=w*.5-.014
  g.face([at(-a,-.01,.0129),at(a,-.01,.0129),at(a,.01,.0129),at(-a,.01,.0129)],lamp,n)
  for(const hand of hands)g.box(edge,at(hand*(a+.004),0,0),[.012,.037,.029],fine?.0011:0,axes)
}

// Overhead light bridge. Only the two cleats bear on the skin. The gap
// under the folded hood stays open for removing the batten cartridges.
function bridge(s:Seat,h:number) {
  const {g,p,fine,frame,edge,climate}=s
  const cold=climate==='ice',dry=climate==='badlands'
  const eye=h*.5+.009, post=1.45*h+.062, depth=cold?.141:dry?.212:.172
  const lip=depth-.003
  for(const hand of hands) {
    const x=post*hand,c=p(x,eye-.024,.012)
    if(fine)milled(g,frame,c,.084,.124,.027,.019,.002,3)
    else g.box(frame,c,[.084,.124,.027])
    punch(s,p(x,eye+.01,(depth+.012)*.5),depth-.024,.046,.012,[Z,Y,X])
    if(fine)for(const side of hands)fastener(g,p(x+side*.022,eye-.049,.0255),.009)
  }
  const half=post+(dry?.049:.033)
  g.box(frame,p(0,eye+.042,depth*.5+.007),[half*2,.021,depth-.014],fine?.0021:0)
  // Open rolled drip on the rain shield. Snow and abrasive dust use
  // folded returns of very different depth, with sealed end caps.
  if(!cold&&!dry){
    g.pipe(edge,p(-half-.002,eye+.032,lip),p(half+.002,eye+.032,lip),.014,fine?14:7)
    if(fine)g.box(gasket,p(0,eye+.044,.015),[2*post-.021,.024,.015],.0013)
  } else {
    g.box(edge,p(0,eye+(cold?.031:.024),lip),[half*2+.006,cold?.04:.055,.012],fine?.002:0)
    for(const hand of hands)g.box(frame,p(hand*(half-.005),eye+.028,depth*.5+.01),
      [.014,.053,depth-.018],fine?.0025:0)
    if(fine&&cold){
      for(const d of [.038,.063,.088])g.pipe(edge,p(-post,eye+.052,d),p(post,eye+.052,d),.005,8)
      for(const hand of hands)g.box(frame,p(hand*(post-.004),eye+.054,.063),[.02,.012,.084],.002)
    }
    if(fine&&dry)for(const hand of hands) {
      const x=hand*(post-.065)
      g.box(edge,p(x,eye+.053,depth*.5+.005),[.033,.008,depth-.022],.001)
      g.box(gasket,p(x,eye+.029,lip+.005),[.038,.037,.008],.001)
      fastener(g,p(x,eye+.029,lip+.009),.01)
    }
  }
  const count=dry?3:2, pitch=2*(post-.033)/count
  for(let j=0;j<count;j++)batten(s,p((j-(count-1)*.5)*pitch,eye+.0175,depth-.046),pitch-.012,false)
}

// Wet service tray. Two upright pressure shoes retain the sign from
// its ends. The deep sill sits clear of the existing bleeds and has two
// actual drains, outboard of the sealed, upward-facing light channel.
function tray(s:Seat,h:number) {
  const {g,p,frame,edge,fine,climate}=s,cold=climate==='ice'
  // Drop the nose below the ray to the bottom of the print from a
  // 1.65 m eye 2.2 m out. Taller, deeper snow housings need more drop.
  const drop=cold?.118:.076
  const post=cold?.73:.632, eye=-h*.5-drop, depth=cold?.142:.115
  const outer=post+.042, pan=post-.167
  for(const hand of hands) {
    const x=hand*post
    const c=p(x,.026-drop*.5,.01),rise=h+drop+.01
    if(fine)milled(g,edge,c,.078,rise,.023,.028,.002,3)
    else g.box(edge,c,[.078,rise,.023])
    g.box(frame,p(x,.005-drop*.5,.024),[.053,h+drop-.04,.018],fine?.003:0)
    g.box(gasket,p(x,eye+.012,.022),[.069,.077,.028],fine?.002:0)
    g.box(edge,p(x,eye+.004,depth*.5+.011),[.061,.051,depth-.015],fine?.002:0)
    punch(s,p(hand*(pan+.074),eye-.016,(depth+.022)*.5),.154,depth-.029,.008,[X,Z,Y])
    if(fine){
      fastener(g,p(x,h*.5+.003,.0215),.011)
      g.pipe(edge,p(x-.031,eye+.09,.035),p(x+.031,eye+.09,.035),.012,12)
      g.box(gasket,p(x,eye+.09,.036),[.022,.031,.029],.002)
      fastener(g,p(x,eye+.09,.0505),.0085)
      // Short insulated return to a gland under the wrap, on the feed end.
      if(cold&&hand>0) {
        g.pipe(gasket,p(x,.018,.033),p(x,.103,.033),.009,10)
        for(const y of [.024,.099])g.box(edge,p(x,y,.031),[.032,.014,.029],.002)
      }
    }
  }
  g.box(frame,p(0,eye-.016,(depth+.027)*.5),[pan*2,.012,depth-.019],fine?.0016:0)
  g.box(frame,p(0,eye-.001,depth),[2*outer,.051,.014],fine?.002:0)
  g.box(edge,p(0,eye-.019,depth+.008),[2*outer-.027,.008,.009],fine?.001:0)
  const pitch=(pan-.015)*(cold?1:2)
  for(const hand of cold?hands:[0])batten(s,p(hand*pitch*.5,eye+.005,depth-.044),pitch-.013,true)
  if(fine)for(const hand of hands) {
    g.box(edge,p(hand*post,eye-.004,depth+.007),[.037,.031,.008],.0013)
    fastener(g,p(hand*post,eye-.004,depth+.011),.009)
  }
}

// Lift-out letter blanks. A slotted catch and rolled heel leave the
// centre free, including the approach of the punch to a glass cell.
// Only the suspended stock has a visible reverse. Its rear diagonal
// takes the load to the two chain pickups on the original cross member.
function keeps(s:Seat,h:number) {
  const {g,p,fine,frame,edge,climate}=s
  const hanging=climate==='badlands',frost=climate==='ice'
  const x=hanging?.136:frost?.108:.098
  const top=h*.5+(hanging?.034:.032),foot=-top-(hanging?.019:0)
  for(const hand of hands){
    const a=hand*x
    g.box(edge,p(a,top,.009),[.042,.036,.021],fine?.003:0)
    g.box(frame,p(a,foot,.006),[.033,.025,.015],fine?.002:0)
    if(fine)fastener(g,p(a,top,.0195),.009)
  }
  punch(s,p(0,top,.015),2*x-.023,.028,.006)
  if(frost) {
    g.box(edge,p(0,foot,.013),[2*x+.011,.013,.011],fine?.002:0)
    // End the compressible strip 2 mm inside each 33 mm clamp.
    if(fine)g.box(gasket,p(0,foot-.006,.006),[2*x-.037,.012,.014],.001)
  } else {
    g.pipe(edge,p(-x-.011,foot,.015),p(x+.011,foot,.015),.006,fine?12:7)
  }
  if(!hanging)return
  // The backing is 68 mm behind the print plane, with the suspension
  // centres at ±154 mm. A riveted brace stops the loose blank twisting.
  for(const hand of hands) {
    const a=hand*.154
    g.box(frame,p(a,.173,-.077),[.044,.105,.022],fine?.003:0)
    g.box(edge,p(a,-.211,-.073),[.058,.06,.014],fine?.002:0)
  }
  g.box(edge,p(0,.14,-.09),[.343,.033,.012],fine?.002:0)
  g.beam(frame,p(-.15,-.21,-.082),p(.152,.143,-.082),.024,.015,fine?.002:0)
  if(fine)for(const hand of hands){
    const a=hand*.154
    g.pipe(stud,p(a,.14,-.092),p(a,.14,-.101),.01,8)
    g.pipe(stud,p(a,-.211,-.078),p(a,-.211,-.092),.008,8)
  }
}

// The survey identifies available panel stock by climate and cap size.
// Other inserts (including the 56 mm counter terminal) have no mount.
// All dimensions below are the nominal sizes on the shop drawings.
function signCarrier(w:Works,c:V,h:number,climate:Stock,fine:boolean){
  const shelf=climate==='alpine'?.312:climate==='ice'?.419:.294
  const single=climate==='alpine'?.267:climate==='ice'?.234:.368
  if(h===shelf)bridge(stock(w,c,climate,fine),h)
  else if(h===single)keeps(stock(w,c,climate,fine),h)
  else if((climate==='ice'&&h===.283)||(climate==='badlands'&&h===.218))tray(stock(w,c,climate,fine),h)
}
