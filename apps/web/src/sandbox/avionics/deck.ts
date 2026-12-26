import type { ComponentProps, ComponentType } from 'react'
import { FlightReadout } from './status'
import { WaypointHud } from './waypointHud'
import { FlightSystems } from '../flightdeck/panel'
import { Editor, ScannerTools } from '../maneuver/editor'
import { OrbitalEditor } from '../orbital/editor'
import { OrbitGrips } from '../orbital/grips'
import { kestrelAssembly } from './assembly'
import { telemetry } from './telemetry'
import { standardAlerts } from './alerts'
import { daylight, type FlightTheme } from './theme'
import type { Vehicle } from './vehicle'

const standardPanels = { FlightReadout, WaypointHud, FlightSystems, Editor, ScannerTools, OrbitalEditor, OrbitGrips }
export type Panels = {
  [K in keyof typeof standardPanels]: ComponentType<ComponentProps<(typeof standardPanels)[K]>>
}

// Composition is explicit so cockpit meshes, input regions, instrument
// components, sensors, alert policy and color can be reused separately.
// Only the stable vehicle key crosses into a worker or a checkpoint.
export const kestrelDeck = {
  vehicle: 'kestrel' as Vehicle,
  assembly: kestrelAssembly,
  panels: standardPanels as Panels,
  sample: telemetry,
  alerts: standardAlerts,
  theme: daylight,
}
export type FlightDeck = typeof kestrelDeck
export function themed(deck: FlightDeck, theme: FlightTheme): FlightDeck {
  const { ship, cockpit } = deck.assembly
  return { ...deck, theme, assembly: { ship, cockpit: { ...cockpit, palette: theme.terrain } } }
}
