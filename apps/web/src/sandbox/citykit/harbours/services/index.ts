import type { PortTheme } from '../../../berths/reserve'
import type { Book } from '../plan'
import { shorePlant } from './alpine'
import { millPlant } from './copper'
import { coldPlant } from './frost'

/** Add the under-deck plant after the surveyed quays and abutments. */
export function harbourServices(book: Book, theme: PortTheme) {
  if (theme === 'ice') coldPlant(book)
  else if (theme === 'badlands') millPlant(book)
  else shorePlant(book)
}
