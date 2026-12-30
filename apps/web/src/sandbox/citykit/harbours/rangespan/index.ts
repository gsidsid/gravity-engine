import type { Yard } from '../../../urban/admiralty/works'
import type { Book, Volume } from '../plan'
import { fingers, seats, spans } from './layout'
import { arrester } from './arresters'
import { bearing } from './bearings'
import { crosswind } from './crosswind'
import { concourse, railway, vanes } from './express'
import { glacier } from './glacier'
import { entrances, platforms } from './metro'
import { stores, table } from './table'

// The two halves meet the original carrier and elevated city line at
// different heights. Each cantilever, lift and station streams on its own.
export function rangeSpan(book:Book) {
  const schedule:Record<string,Volume[]> = spans
  const issue:Record<string,(d:Yard)=>void> = {
    'weather table':table,
    'crosswind works':crosswind,
    'valley stores':stores,
    'express table':railway,
    'glacier line':glacier,
    'express concourse':concourse,
    'weather vanes':vanes,
    'metro platforms':platforms,
    'metro entrances':entrances,
  }
  for(const [name,site] of Object.entries(fingers))issue[name]=d=>arrester(d,site)
  for(const [name,seat] of Object.entries(seats))issue[name]=d=>bearing(d,seat)
  for(const [name,solid] of Object.entries(schedule))book(name,solid,issue[name])
}
