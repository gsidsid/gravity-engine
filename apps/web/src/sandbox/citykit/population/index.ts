import type { PortTheme } from '../../berths/reserve'
import type { Piece } from '../../urban/fittings'
import type { Works } from '../../port/kit'
import { drawCityPlacement } from '../index.ts'
import { partners } from '../tenants/partners'
import { support } from './frames'
import { silhouette } from './coarse'
import { frame } from './sites'
import { stops, type Stop, type Task } from './stops'

export type Installation = { task: Task; piece: Piece; extras: Piece[] }

// Add these *after* the original shops and market have been assigned.
// They are whole surveyed assemblies, not individual loose appliances.
export function population(theme: PortTheme, entries: Map<string, Piece>) {
  const installed: Installation[] = []
  const service = theme === 'ice' ? 'shopfront-gasket-exchange' :
    theme === 'badlands' ? 'shopfront-wire-bench' : 'shopfront-lamp-works'
  const industrial = theme === 'ice' ? 'shop-foundry-flashover-works' :
    theme === 'badlands' ? 'shop-foundry-arc-wheel-works' : 'shopfront-chain-house'
  partners(theme, entries, service)
  const trades: Record<Task, string[]> = {
    post: ['kiosk-ledger-return', 'counter daily-life-dispatch-capsule', 'shopfront-case-mender'],
    glycol: [service, 'construction-injection-pump', 'daily-life-water-holster'],
    ash: [industrial, 'shopfront-shard-kiln', 'kiosk-scrubber-swap'],
    express: [service, 'counter kiosk-tag-spindle', 'counter daily-life-tool-cell-cradle'],
    sounder: ['street-furniture-rail-schedule', 'kiosk-district-line', 'street-furniture-shift-clock'],
    lift: ['street-furniture-porters-trolley', 'kiosk-cell-carousel', 'daily-life-laundry-sling'],
    crosscut: ['shopfront-relay-service', 'micro-transit-cut-rescue', 'micro-transit-platform-tug'],
    drift: ['shopfront-bond-store', 'kiosk-freight-tare', 'life-foundry-lockout-kit'],
    threshold: ['street-furniture-tactile-district-map', 'kiosk-index-drum', 'kiosk-relief-locker'],
    bridge: ['construction-sump-pump', 'construction-generator-set', 'shopfront-gasket-exchange'],
    davit: ['construction-facade-stillage', 'shopfront-survey-yard', 'construction-floodlight'],
    relief: ['shopfront-ember-flatbread', 'cafe daily-life-shift-supper', 'cafe daily-life-shift-flask'],
  }
  for (const plan of stops) {
    const { id: task, size: [width, depth, height], clear, members, inspection } = plan
    if (members.some(({id}) => !entries.has(id))) continue
    const piece: Piece = {
      id: 'service court ' + task, width, depth, height, clear,
      stock: members.map(q => q.id), floor: true,
      inspect: !!inspection,
      radius: Math.min(342, 154 + Math.max(width, depth) * 11),
      far: g => build(g, theme, plan, undefined),
      build: (g, close) => build(g, theme, plan, close),
    }
    const extras = trades[task].map(id => entries.get(id)).filter((p): p is Piece => !!p?.floor && !p.stock)
    installed.push({task, piece, extras})
    entries.set(piece.id, piece)
  }
  return installed
}

function build(g: Works, theme: PortTheme, stop: Stop, close?: boolean) {
  const d = support(g, theme, stop, !!close, close !== undefined)
  frame(d)
  if (close === undefined) silhouette(d)
  else for (const member of stop.members)
    drawCityPlacement(g, member, theme, close && !!stop.inspection?.includes(member.id))
}
