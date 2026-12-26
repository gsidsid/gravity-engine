import type { CSSProperties } from 'react'
import { chartPalette, type TerrainPalette } from './terrainPalette.ts'

export type FlightTheme = Readonly<{
  id: string
  accent: string
  text: string
  muted: string
  rule: string
  glass: string
  waypoint: string
  caution: string
  danger: string
  terrain: TerrainPalette
}>

export const daylight: FlightTheme = {
  id: 'daylight', accent: '#a1f5f4', text: '#d3edf2', muted: '#94b6c1', rule: '#8cbac13a',
  glass: '#06171fcc', waypoint: '#ffcf82', caution: '#ffdb9b', danger: '#ffc1b1',
  terrain: chartPalette,
}

// A second palette exercises the same DOM and projected scope independently
// of avionics and hardware. Shape, text and alert priority carry meaning
// even when the pilot cannot distinguish two colors.
export const amber: FlightTheme = {
  ...daylight, id: 'amber', accent: '#ffd097', text: '#f2e1cd', muted: '#cfb99c',
  rule: '#f4d29f42', glass: '#211810ec', waypoint: '#a4edef', caution: '#ffe3ac',
  terrain: {
    ...chartPalette, hull: [251, 212, 160], shadow: [31, 24, 21], sunlit: [115, 81, 55],
    gentle: [82, 93, 63], contour: [224, 171, 105], section: [31, 21, 16],
    deck: [105, 106, 73], rooftop: [113, 85, 63], wall: [83, 58, 43],
    elevation: '#ffdbb0', elevationHalo: '#29160fd6', legend: '#e1c59e',
    path: '#ffcf84', pathHalo: '#29160fd6', request: '#ffe5c0', trial: '#a2eeef',
    selection: '#9ae2df', thrust: '#ffcf8499', retro: '#9ce3fd87',
  },
}
export const themes = [daylight, amber] as const
export const themeFor = (id: string | null) => themes.find(t => t.id === id) ?? daylight

export function themeStyle(t: FlightTheme) {
  return {
    '--ice': t.accent, '--warm': t.caution, '--hud-glass': t.glass, '--hud-danger': t.danger,
    '--hud-pin': t.waypoint, '--chart-accent': t.terrain.path, '--chart-text': t.text,
    '--chart-muted': t.muted, '--chart-rule': t.rule,
  } as CSSProperties
}
