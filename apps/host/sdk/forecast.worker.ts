/** Never competes with live packet assembly. Replacing this worker cancels
 * a long synchronous numerical solve without any authority-side effect. */
import init, { Planner } from './pkg/gravity.js'
import type { Forecast } from './flight.js'
const ready = init().then(() => new Planner())
self.onmessage = async ({ data }: { data: Forecast }) => {
  try {
    const planner = await ready
    const answer = planner.evaluate(data.cut, JSON.stringify(data.request))
    self.postMessage({ job: data.request.job, answer: JSON.parse(answer) })
  } catch (cause) {
    self.postMessage({ job: data.request.job, error: String(cause) })
  }
}
