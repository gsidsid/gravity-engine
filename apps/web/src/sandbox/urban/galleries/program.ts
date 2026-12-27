import type { PortTheme } from '../../berths/reserve'
import type { Ward } from '../chart'
import type { Section } from './section'

export type Line = {
  trade: 'conduit' | 'exchange' | 'garden' | 'cargo'
  z: number
  width: number
  direction: 1 | -1
}

export function order(g: Section, a: Ward, b: Ward, theme: PortTheme) {
  const factory = a[10]===7 || b[10]===7
  // Commercial streets bring their tenants below ground. Housing has
  // planted courts and food halls. Industry heats the covered streets.
  const mixed = a[10]===5 || b[10]===5
  const seed = (a[11]>>>2) ^ (b[11]>>>6)
  const first = factory || (!mixed && theme==='ice' && (seed & 7)===0)
  const lines: Line[]=[]
  let x=-g.v
  const add=(trade:Line['trade'],width:number,direction:1|-1)=>{
    lines.push({trade,width,z:x+width*.5,direction})
    x+=width
  }
  const shoulder=(span:number, industrial:boolean, sign:1|-1)=>{
    if(span<11.55 || (span<13.13&&!industrial))add('conduit',span,sign)
    else add(industrial?'exchange':'garden',span,sign)
  }
  // Keep double-track freight in a constant-gauge slot. Walks face
  // outwards on both shoulders, against the lifts and access doors.
  const gap=2*g.v
  if(gap<=20.5){
    shoulder(gap,first,1)
  }else if(gap<32.5){
    shoulder(gap-12,first,1)
    add('cargo',12,1)
  }else{
    const tracks=gap>52.8?2:1
    const wing=(gap-12*tracks)/2
    shoulder(wing,first,1)
    add('cargo',12,1)
    if(tracks===2)add('cargo',12,-1)
    shoulder(wing,b[10]===7 || (factory&&a[10]===7),-1)
  }
  // Set two 3m lift lobbies at the ends. Retain 51..80m bays where
  // possible, keeping the same spacing through each continuous hall.
  const half=g.u-3
  const count=Math.max(1,Math.round(half/32))
  return {lines,count,step:half*2/count,seed,half,mixed}
}

export type Order=ReturnType<typeof order>

/** Whole trains of related equipment, with a chamber at each end.
 * The middle of a winter street is a sunken garden. */
export function unit(line: Line, p: Order, i: number) {
  if(line.trade==='garden'){
    if(i===0)return p.mixed?2:0
    if(i===p.count-1)return p.mixed?0:2
    if(i===p.count>>1||i===1)return 1
    return (i+(p.seed&1))%3===2 ? 2 : 0
  }
  if(line.trade==='exchange'){
    if(i===0)return 0
    if(i===p.count-1||i===p.count>>1)return 2
    return 1
  }
  if(line.trade==='cargo')return i===0 || i===p.count-1 ? 1 : 0
  return i===0 ? 2 : i%3===2 ? 1:0
}
