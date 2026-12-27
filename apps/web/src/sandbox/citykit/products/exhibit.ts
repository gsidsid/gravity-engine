import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { X, Y, Z, type Axes, type Coating, type V } from '../../vessel/geometry'

// All three exhibitors use the same cradle shoes and sealed science payload
// locks. Their actual pressure hulls, appendages and instruments are bespoke.
export type Vessel = {
  g: Works
  t: Works['g']
  theme: PortTheme
  detail: number
  hull: Coating
  colour: Coating
  signal: Coating
  accent: Coating
}
export const fore: Axes = [Z, X, Y]
export const rise: Axes = [Y, Z, X]
export const joint = metal.elastic(0x141c21)
export const steel = metal.satin(0x4c5353)
export const carbon = metal.carbon(0x2c3131)
export const dark = metal.enamel(0x242b2d)
export const lip = metal.turned(0x7c7e79)
export const ceramic = metal.ceramic(0xb7afa1)
export const glass = metal.glass(0x10212a)
export const brass = metal.turned(0x94724c)
export const wrap = metal.cord(0x352e28)
export const pair = [-1, 1] as const

/** Stepped, insulated plinths bolted to the museum floor. The tapered saddle
 * enters the underside of a hard point, not the roof of an adjacent part. */
export function saddle({t, detail, accent}: Vessel, x: number, z: number, y: number, scale = 1) {
  const base: V = [x,0,z]
  if(!detail){
    // Retain the ground pad and full load path at long range. The inner
    // steps and shim under the rubber shoe are hidden from this angle.
    t.loft(dark,[[0,2.22,1.54,.51],[.38,2.03,1.35,.42],[y-.46,1.16,.71,.27]],base,rise)
    t.loft(joint,[[y-.56,1.12,.69,.23],[y+.12,1.31,.93,.26]],base,rise)
    t.box(accent,[x,.359,z+2.011],[1.48*scale,.093,.145])
    return
  }
  t.loft(dark, [[0,2.22,1.54,.51],[.19,2.22,1.54,.51],[.38,2.03,1.35,.42],
    [.55,1.43,.95,.34],[y-.46,1.16,.71,.27]], base, rise)
  t.loft(joint, [[y-.56,1.12,.69,.23],[y-.27,1.31,.93,.26],[y+.12,1.31,.93,.26]], base, rise)
  t.box(accent,[x,.359,z+2.011],[1.48*scale,.093,.145])
  if(detail>0){
    // Pairs of machined crossheads distribute the reaction into the
    // flat at the bottom of each keel, clear of its lower mitres.
    for(const f of pair){
      const a=z+f*1.093
      t.loft(steel,[[y-.273,.212,1.137,.083],[y-.123,.337,1.364,.147],
        [y-.061,.329,1.364,.125]],[x,0,a],rise)
      t.box(joint,[x,y+.006,a],[1.836,.156,.397])
      if(detail>1)for(const side of pair){
        t.box(carbon,[x+side*1.098,y-.069,a],[.302,.148,.332])
        t.box(lip,[x+side*1.098,y+.013,a],[.157,.065,.159])
      }
    }
    for(const k of pair){
      t.beam(steel,[x+k*1.17,.32,z-.3],[x+k*.63,y-.28,z+.1],1.14,.27,.067)
      t.box(lip,[x+k*.717,y-.372,z+.39],[.34,.158,.53])
      if(detail>1)for(const f of pair){
        t.pipe(carbon,[x+k*.97,.38,z+f*1.52],[x+k*.97,.586,z+f*1.52],.12,6)
      }
    }
  }
}

// Slot lock for an interchangeable optical cassette. The facing surface is
// carried above the roof by the gasket, with a second pass for the latch dogs.
export function cassette({t, detail, hull, colour, accent}: Vessel, x:number, y:number, z:number) {
  t.loft(joint,[[-.12,1.92,1.24,.44],[.18,1.92,1.24,.44],[.265,1.835,1.155,.39]],[x,y,z],rise)
  t.loft(hull,[[.247,1.674,1.051,.278],[.418,1.674,1.051,.278],
    [.51,1.582,.959,.226]],[x,y,z],rise)
  t.box(colour,[x-.687,y+.514,z],[.24,.038,2.92])
  if(detail>0){
    for(const f of pair){
      t.box(carbon,[x,y+.432,z+f*1.57],[.883,.26,.321],.061)
      t.box(lip,[x,y+.551,z+f*1.581],[.478,.149,.215])
      for(const side of pair){
        t.box(steel,[x+side*1.055,y+.238,z+f*.932],[.346,.196,.43])
        if(detail>1)t.box(steel,[x+side*.771,y+.517,z+f*1.203],[.103,.047,.136])
      }
    }
    t.loft(joint,[[.497,.941,.437,.114],[.535,.941,.437,.114]],[x,y,z],rise)
    t.box(steel,[x+.031,y+.543,z-.143],[.678,.048,1.314])
    t.box(carbon,[x+.074,y+.564,z-.271],[.284,.034,.854])
    t.box(brass,[x+.04,y+.548,z+.714],[.42,.039,.117])
    if(detail>1)for(const f of pair){
      t.box(lip,[x+.055,y+.583,z-.29+f*.313],[.477,.058,.096])
      t.box(joint,[x+.489*f,y+.512,z+1.127*f],[.112,.044,.181])
    }
    t.box(accent,[x+.819,y+.528,z+.769],[.086,.057,.46])
    t.box(joint,[x+.819,y+.523,z+.266],[.078,.045,.406])
  }
}

// Captive seals sit below the two release dogs. The identification
// tabs have a ceramic body and a separate warm, punched lock flag.
export function seal(p:Vessel, at:V, k:number) {
  const {t,detail,colour}=p
  const [x,y,z]=at
  const axis:Axes=[[k,0,0],[0,1,0],[0,0,1]]
  t.loft(joint,[[-.117,.401,1.174,.187],[.154,.401,1.174,.187]],at,axis)
  t.loft(steel,[[.142,.309,1.067,.152],[.225,.309,1.067,.152]],at,axis)
  for(const f of pair){
    t.box(f>0?colour:carbon,[x+k*.227,y,z+f*.716],[.146,.511,.367])
    if(detail>1)t.box(lip,[x+k*.31,y+.031,z+f*.716],[.082,.291,.213])
  }
  t.box(brass,[x+k*.228,y-.049,z],[.067,.296,.528])
}

// An objective with a recessed iris, silver leading ring, enamel index and
// concentric black baffles. The outer carrier stays planar and faceted.
export function objective({t, detail, accent}: Vessel, at: V, r:number, lens=0x31556a) {
  const n=detail>1?32:detail?20:12
  const scale=(i:number)=>i*r
  t.turn(carbon,at,[[-.29,0],[-.29,1],[.37,1],[.48,.89],[.48,.81],[.35,.68],[.14,.68],[.14,0]]
    .map(([i,j]):[number,number]=>[scale(i),scale(j)]),n,fore)
  t.band(lip,at,.32*r,.539*r,.973*r,.874*r,detail?.032*r:0,n,fore)
  t.band(metal.glass(lens),at,.128*r,.203*r,.674*r,0,0,n,fore)
  if(detail){
    t.band(joint,at,.188*r,.339*r,.679*r,.558*r,.017*r,n,fore)
    t.band(accent,at,.331*r,.365*r,.638*r,.594*r,0,n,fore)
    t.band(metal.glass(0x0d1a24),at,.181*r,.232*r,.334*r,0,0,n,fore)
    // Three retaining dogs grip the inner land of the lens bell.
    // Keep the coating references recessed behind the blued rim.
    for(let j=0;j<3;j++){
      const angle=(j*2+.35)*Math.PI/3, c=Math.cos(angle), s=Math.sin(angle)
      const axes:Axes=[[-s,c,0],[c,s,0],Z]
      t.box(carbon,[at[0]+c*.846*r,at[1]+s*.846*r,at[2]+.439*r],
        [.256*r,.168*r,.133*r],0,axes)
      if(detail>1){
        t.box(j?steel:brass,[at[0]+c*.818*r,at[1]+s*.818*r,at[2]+.508*r],
          [.132*r,.078*r,.04*r],0,axes)
        t.box(j?dark:accent,[at[0]+c*.431*r,at[1]+s*.431*r,at[2]+.207*r],
          [.184*r,.041*r,.024*r],0,axes)
      }
    }
    if(detail>1)for(const k of pair){
      t.box(steel,[at[0]+k*.98*r,at[1],at[2]+.09*r],[.191*r,.269*r,.33*r])
    }
  }
}

// A cold, unlit drive bell. Only the retaining frame and ceramic vanes
// surround the central void. Gallery ships do not fly or fire thrusters.
export function bell({t, detail, colour, accent}: Vessel, at:V, r:number){
  const n=detail>1?24:detail?18:12
  t.turn(carbon,at,[[-1.09,.94],[-1.09,1],[-.89,1.07],[-.28,1.07],[.22,.86],[.22,0],
    [-.19,0],[-.19,.49],[-.297,.615],[-1.09,.94]].map(([u,v]):[number,number]=>[u*r,v*r]),n,fore)
  t.band(lip,at,-1.145*r,-.966*r,1.033*r,.917*r,detail?.035*r:0,n,fore)
  t.band(colour,at,-.465*r,-.22*r,1.115*r,.92*r,0,n,fore)
  if(detail){
    t.band(joint,at,-.533*r,-.299*r,.722*r,.497*r,0,n,fore)
    t.band(steel,at,-.599*r,-.519*r,.698*r,.608*r,0,n,fore)
    t.band(accent,at,-.394*r,-.296*r,1.126*r,1.106*r,0,n,fore)
    t.band(joint,at,-.264*r,-.057*r,.493*r,0,0,n,fore)
    if(detail>1)for(let i=0;i<12;i++){
      const a=i*Math.PI/6, u=Math.cos(a), v=Math.sin(a)
      t.beam(i%3?steel:ceramic,[at[0]+1.029*u*r,at[1]+1.029*v*r,at[2]-.937*r],
        [at[0]+1.076*u*r,at[1]+1.076*v*r,at[2]-.512*r],.121*r,.107*r)
    }
  }
}

/** Longitudinal service gutter cut into the skin between adjoining panels. */
export function louvre({t, detail}:Vessel,x:number,y:number,z:number,w:number,d:number,count:number){
  t.loft(joint, [[-.083,d/2,w/2,.14],[.077,d/2,w/2,.14]], [x,y,z], rise)
  const n=detail?count:Math.max(3,Math.floor(count*.5))
  for(let i=0;i<n;i++){
    const step=(d-.22)/n,c=z+(i+.5-n*.5)*step
    t.loft(i===0?lip:steel,[[-w*.427,.071,step*.312,0],[w*.427,.071,step*.312,0]],[x,y+.126,c],
      [X,[0,.9396926,.3420201],[0,-.3420201,.9396926]])
  }
  if(detail>0)for(const f of pair)t.box(carbon,[x+f*(w*.5-.043),y+.127,z],[.095,.194,d-.267])
}
