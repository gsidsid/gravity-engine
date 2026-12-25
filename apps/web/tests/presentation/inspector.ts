// An independently imported inspector and component. The generic view host
// does not know about this field or the units chosen by the instrument.
import Ajv from 'ajv'
import { field, type Tool, type Component } from '../../src/presentation/views.ts'

const thermometer: Component<{ kelvin: number }> = {
  namespace: 'fixture.thermometer',
  version: 2,
  validate: new Ajv().compile<{ kelvin: number }>({
    type: 'object',
    required: ['kelvin'],
    additionalProperties: false,
    properties: { kelvin: { type: 'number', minimum: 0 } },
  }),
  migrate: (old, version) =>
    version === 1 && typeof old === 'number' ? { kelvin: old / 1000 } : undefined,
}

export type InspectorHost = { out: HTMLOutputElement }
export const instrument: Tool<InspectorHost> = {
  id: 'thermometer',
  mount({ out }) {
    return {
      update({ snapshot, stale, ageUs }) {
        const entity = snapshot.entities[0]
        const sample = entity && field(entity, thermometer)
        out.textContent = sample
          ? sample.kelvin.toFixed(1) +
            ' K · ' +
            snapshot.frame +
            ' · ' +
            snapshot.source +
            ' · ' +
            ageUs +
            ' μs' +
            (stale ? ' · stale' : '')
          : 'No observation'
      },
      dispose() {
        out.textContent = ''
      },
    }
  },
}
