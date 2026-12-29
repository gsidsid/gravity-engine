import type { PortTheme } from '../../../berths/reserve'
import type { Merchant } from '../../merchants/shops'

// These are body builders, distinct from the utility selling current or
// a tenant operating a workshop. Use draw slots here, never wheel gauges.
// Returning the same builder on delivery, in the street, at a dealership
// and on the forecourt keeps the model's identity independent of paint.
export type Marque='ROTHE'|'SEN'|'HARROW'
const list:readonly [Marque,string][]=[
  ['ROTHE','Riva'],   ['HARROW','S2'],    ['HARROW','H60'],
  ['SEN','Kado'],     ['ROTHE','Ordo'],   ['HARROW','H60C'],
  ['SEN','Ito'],      ['HARROW','H42'],   ['SEN','Soji'],
  ['HARROW','D4'],    ['ROTHE','Vesper'], ['SEN','Nami'],
  ['HARROW','D7'],    ['ROTHE','Consul'], ['SEN','Mica'],
  ['HARROW','D2'], ['HARROW','H82'], ['SEN','Sumi'],
]
export function manufacturer(id:number):Marque{return list[id][0]}
export function modelName(id:number){return list[id][1]}

const appointments:Record<Marque,Omit<Merchant,'theme'|'name'|'business'>>={
  ROTHE:{device:'escapement',cut:'book',finish:'lacquer',ground:0x3e181f,edge:0xb68864,ink:0xe9e5d7},
  SEN:{device:'tidal',cut:'bus',finish:'ceramic',ground:0x0b5358,edge:0x41b8af,ink:0xe6f1da},
  HARROW:{device:'clevis',cut:'hire',finish:'sheet',ground:0x292a2c,edge:0x995132,ink:0xf4ac29},
}
export function salesMark(theme:PortTheme,owner:Marque):Merchant{
  return {theme,business:'cells',name:owner,...appointments[owner]}
}

// Every capital supports all three municipal concessions. The contract
// for the main port approach is awarded separately from the city lots.
export function fastCharge(theme:PortTheme,family?:number):Marque{
  if(family===99)return 'ROTHE'
  if(family===100)return 'SEN'
  if(family===101)return 'HARROW'
  return theme==='ice'?'SEN':theme==='badlands'?'HARROW':'ROTHE'
}
