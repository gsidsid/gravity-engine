import { Hourglass } from 'lucide-react'
import './pace.css'

/** How fast time runs for the ship, from `frame.speed`: percent of real time, where 0 is normal.
 * Nothing shows at normal speed. A screen reader hears of the start and the end, not of each step. */
export function Pace({ speed }: { speed: number }) {
  const slow = speed > 0
  return (
    <>
      <span className="pace-news" role="status">
        {slow && 'Time runs slowly here'}
      </span>
      {slow && (
        <span className="pace" title="This fight is too large for real time, so time runs slowly here">
          <Hourglass aria-hidden />
          <span>
            <b>{speed}%</b> speed
          </span>
        </span>
      )}
    </>
  )
}
