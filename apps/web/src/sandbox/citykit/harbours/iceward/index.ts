import type { Book } from '../plan'
import { cliffs } from './cliff'
import { thermalWorks } from './heat'
import { intakeWorks } from './intake'
import { lock } from './lock'
import { metro } from './metro'

// The land, pressure dock and passenger system all use the gate datum.
export function iceward(book: Book) {
  cliffs(book)
  intakeWorks(book)
  lock(book)
  thermalWorks(book)
  metro(book)
}
