import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { commandYard } from '../fabric/command'
import { academy, commuter, cooperative, gardens, medical } from './campus'
import { street } from './entrance'
import { terminal } from './terminal'
import { foundry, mine } from './works'

const upper=[commuter,academy,medical,gardens,commuter,mine,cooperative,foundry]

// Outer station plot, 84 × 46 m. +Z is the public front. The district
// supplies the level pavement below the ticket hall and both approaches.
export function transfer(g:Works,theme:PortTheme,detail:number,purpose:number) {
  // Street-facing retail and public rooms in the transfer building use
  // the same surveyed ribbon glass as the surrounding urban storefronts.
  const d=commandYard(g,theme,detail,true)
  const use=upper[purpose]?purpose:4
  terminal(d,use)
  upper[use](d)
}

// Street lift, 9 × 3.3 m. Local +Z points across the sidewalk.
export function entrance(g:Works,theme:PortTheme,detail:number,pattern=0) {
  street(commandYard(g,theme,detail),pattern)
}
