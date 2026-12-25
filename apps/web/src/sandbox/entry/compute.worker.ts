/// <reference lib="webworker" />
import entry from '../../../../../examples/surface/entry.json' with { type: 'json' }
import init, { surface } from '../../pkg/gravity.js'
import { study } from './model.ts'

type Request = { shield?: number; speed?: number }
let ready: ReturnType<typeof init> | undefined

function scenario({ shield = 80, speed = 600 }: Request) {
  if (
    !Number.isFinite(shield) ||
    shield < 0 ||
    shield > 80 ||
    !Number.isFinite(speed) ||
    speed < 400 ||
    speed > 750
  )
    throw Error('Expected 0–80 kg of coating and 400–750 m/s descent speed')
  // Keep the authored schedule, physical constants and all other initial values.
  // The bare fixture has no coating material, as opposed to one with zero mass.
  const input = structuredClone(entry)
  const cell: { coating?: { mass_kg: number } } = input.model.craft.cells[0]
  if (shield === 0) delete cell.coating
  else if (cell.coating) cell.coating.mass_kg = shield
  input.initial.velocity_m_s[0] = -speed
  return JSON.stringify(input)
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const input = scenario(data)
    await (ready ??= init())
    self.postMessage(study(surface(input)))
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
}
