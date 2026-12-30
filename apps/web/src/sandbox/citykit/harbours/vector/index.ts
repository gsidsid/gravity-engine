import type { PortTheme } from '../../../berths/reserve'
import type { Book } from '../plan'
import { copper } from './copper'
import { frost } from './frost'
import { range } from './range'

// The flight deck, surveillance instruments and outlying receiver
// stream independently. Every site shares the gate frame of its host.
export function vector(book:Book,theme:PortTheme) {
  if(theme==='ice')frost(book)
  else if(theme==='badlands')copper(book)
  else range(book)
}
