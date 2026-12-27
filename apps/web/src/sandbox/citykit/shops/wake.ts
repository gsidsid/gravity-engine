import { pass } from './wake/pass.ts'
import { retention } from './wake/retention.ts'
import type { Shop } from './joinery.ts'
import { shell } from './wake/shell.ts'
import { kitchen } from './wake/kitchen.ts'
import { counter } from './wake/counter.ts'
import { stools } from './wake/stools.ts'
import { rails } from './wake/rails.ts'
import { thermal } from './wake/thermal.ts'
import { sails } from './wake/sails.ts'

export { soup } from './wake/service.ts'

export function wake(s: Shop) {
  shell(s)
  kitchen(s)
  counter(s)
  pass(s)
  stools(s)
  if (s.theme === 'alpine') rails(s)
  else if (s.theme === 'ice') thermal(s)
  else sails(s)
  retention(s)
}
