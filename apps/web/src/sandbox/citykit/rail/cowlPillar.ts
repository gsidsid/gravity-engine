import { type V, type Coating, type Axes, Y, cross, mul, sub } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { rail } from './expressFixtures'
import { type Pilot, inside, rubber, ironwork, sill, edge, rim } from './pilot'

// The tapered shoulder is the ruled face between the last two full
// stations of the cab pressing. Use its true normal for all fasteners.
const slope=(2.358-2.115)/(11.447-9.689)
const k=1/Math.hypot(slope,1),sin=slope*k
function side(s:number){
  const n:V=[s*k,0,sin],axes:Axes=[n,Y,[-s*sin,0,k]]
  const at=(z:number,y:number,d:number):V=>[
    s*(2.358-(z-9.689)*slope+d*k),y,z+d*sin,
  ]
  return {n,axes,at,s}
}
type Side=ReturnType<typeof side>
type Fold=[inset:number,d:number,stock:Coating]

// Follow the diagonal only where the pressure shell actually slopes.
// The other lands are plumb and square. The last return drops back
// onto the recessed door skin or the base of the sand collector.
function opening(p:Pilot,{s,at,n}:Side){
  const {t,ice,sand,r,body,shell}=p
  const surround=ice?shell:sand?ironwork:rail
  const panel=ice?body:sand?inside:metal.enamel(0x536c70)
  const face=sand?.009:ice?.039:.032
  const folds:Fold[]=r.near?[
    [0,-.026,rubber],[0,.017,rubber],
    [.012,.031,sill],[.019,.052,surround],[.057,.052,surround],
    [.066,face,ice?rim:rubber],
  ]:[[0,-.028,sill],[0,face,surround]]
  let last:V[]=[]
  for(const [a,d,m] of folds){
    const low=2.154+a,high=3.494-a,left=9.736+a,right=10.958-a
    const slope=13.391-a*Math.SQRT2
    const ring=[at(left,low,d),at(right,low,d),at(right,slope-right,d),
      at(slope-high,high,d),at(left,high,d)]
    if(last.length){
      for(let j=0;j<5;j++){
        const e=(j+1)%5
        const axis=mul(cross(sub(last[e],last[j]),sub(ring[e],last[j])),-s)
        t.face([last[j],last[e],ring[e],ring[j]],m,axis)
      }
    }
    last=ring
  }
  t.face(last,panel,n)
}

const reflector=metal.amber(0xe5a541),inlay=metal.ceramic(0xeadbb4)

// The short retroreflective strip is passive. Its rubber surround and
// outboard foot sit on the fixed return ahead of the moving plug.
function marker({t,ice,sand}:Pilot,{at,axes}:Side){
  const z=ice?10.326:sand?10.716:10.433
  const w=sand?.249:.437
  const d=sand?.033:ice?.057:.051
  t.box(sill,at(z,2.284,d),[.071,.102,w],0,axes)
  t.box(ice?inlay:reflector,at(z,2.284,d+.037),[.022,.057,w-.043],0,axes)
}

// Wet-weather return. The shallow side box is a removable silt trap.
// An exposed downcomer runs under the long rain lip into its neck.
function drain({t,body}:Pilot,{at,axes}:Side){
  t.box(ironwork,at(9.961,2.408,.048),[.078,.327,.261],.015,axes)
  t.box(body,at(9.961,2.409,.084),[.031,.239,.217],0,axes)
  t.box(rubber,at(9.959,2.409,.101),[.018,.048,.159],0,axes)
  t.box(rim,at(9.957,2.444,.113),[.021,.031,.187],0,axes)
  t.box(sill,at(9.958,2.602,.052),[.078,.105,.139],0,axes)
  formedTube(t,rim,[at(9.844,3.666,.034),at(9.844,3.432,.081),
    at(9.958,3.18,.081),at(9.958,2.603,.081)],.033,.06,8)
  for(const y of [2.759,3.096]){
    t.box(rail,at(9.958,y,.051),[.067,.059,.171],0,axes)
    t.pipe(rubber,at(9.958,y-.034,.081),at(9.958,y+.034,.081),.04,8)
  }
  t.box(rail,at(10.426,2.506,.037),[.038,.136,.411],0,axes)
  t.box(rubber,at(10.426,2.513,.053),[.023,.073,.279],0,axes)
  t.box(edge,at(10.428,2.549,.059),[.031,.026,.323],0,axes)
}

// Heated feed through a closed vertical bus with two over-centre
// clamps. The orange insulated tab identifies its spring disconnect.
function heater({t,shell,line}:Pilot,{at,axes}:Side){
  t.loft(ironwork,[[.009,.509,.13,.028],[.079,.514,.124,.023],
    [.102,.501,.106,.019]],at(9.949,2.793,0),axes)
  t.box(shell,at(9.947,2.791,.099),[.019,.983,.178],0,axes)
  t.box(rail,at(9.951,3.435,.054),[.061,.301,.072],0,axes)
  for(const y of [2.469,3.103]){
    t.box(rubber,at(9.949,y,.082),[.078,.059,.291],0,axes)
    t.box(rim,at(9.95,y,.117),[.017,.041,.284],0,axes)
    t.box(sill,at(10.094,y,.069),[.086,.103,.081],0,axes)
    t.pipe(edge,at(10.094,y,.103),at(10.094,y,.133),.027,6)
  }
  t.box(rubber,at(10.289,2.559,.053),[.081,.274,.271],0,axes)
  t.box(shell,at(10.29,2.599,.093),[.027,.176,.216],0,axes)
  t.box(line,at(10.289,2.514,.103),[.036,.079,.129],0,axes)
  t.box(sill,at(10.289,2.514,.12),[.012,.021,.079],0,axes)
}

// The air knife is fed from a stack of pitched separator blades.
// A capped dump port sits under their common low point.
function separator({t,body,line}:Pilot,{at,axes,s}:Side){
  for(let j=0;j<5;j++){
    const z=10.761-j*.166,y=2.425+j*.165
    const length=(z-9.864)/k
    const c=(z+9.864)*.5
    t.loft(rail,[[.004,.031,length*.5,0],[.066,.024,length*.5,0,-.036],
      [.084,.015,length*.5-.005,0,-.044]],at(c,y,0),axes)
    t.box(ironwork,at(9.874,y-.016,.043),[.089,.083,.071],0,axes)
  }
  t.box(body,at(9.856,2.792,.083),[.041,.844,.069],0,axes)
  t.box(sill,at(10.076,2.259,.023),[.071,.141,.438],0,axes)
  const p=at(10.032,2.258,0)
  const axis:Axes=[axes[0],Y,mul(axes[2],s)]
  t.turn(ironwork,p,[[.031,.108],[.079,.117],[.094,.104],[.094,0]],12,axis)
  t.turn(rim,p,[[.086,.084],[.108,.079],[.108,0]],10,axis)
  t.box(line,at(10.032,2.257,.104),[.034,.038,.123],0,axes)
}

export function pillar(p:Pilot,s:number){
  const {t,ice,sand,r,shell,line}=p
  const wing=side(s),{at,axes}=wing
  opening(p,wing)
  // The flanking runner is continuous with the bottom of the brow.
  // Turn the upper shoe through the slope break at the quarter-light.
  const weather=ice?shell:sand?ironwork:rim
  const a=at(9.718,3.779,.021),b=at(11.296,2.201,.021)
  t.beam(weather,a,b,.105,.096)
  t.box(rubber,at(9.66,2.969,.027),[.104,1.462,.084],0,axes)
  if(!r.near){
    t.box(ice?shell:sand?rail:line,at(9.969,2.796,.038),[.071,.791,.188],0,axes)
    t.box(sand?line:rim,at(10.49,2.284,.041),[.079,.076,.472],0,axes)
    return
  }
  marker(p,wing)
  t.box(rim,at(9.657,2.979,.079),[.021,1.329,.031],0,axes)
  t.box(sill,at(9.676,2.263,.027),[.117,.128,.112],0,axes)
  t.box(ironwork,at(9.676,2.237,.087),[.026,.057,.074],0,axes)
  t.box(rubber,at(9.677,2.232,.099),[.015,.024,.047],0,axes)
  t.beam(sand?rim:rubber,at(9.753,3.746,.068),at(11.268,2.231,.068),.034,.026)
  for(const z of [9.826,10.406,11.187]){
    const y=13.497-z
    t.box(ice?sill:rail,at(z,y,.067),[.062,.099,.117],0,axes)
    t.pipe(edge,at(z,y,.09),at(z,y,.106),.026,6)
  }
  if(ice)heater(p,wing)
  else if(sand)separator(p,wing)
  else drain(p,wing)
}
