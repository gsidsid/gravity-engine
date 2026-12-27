import leases from '../leases.json' with { type: 'json' }
import additions from './commissions.json' with { type: 'json' }

export const firstAddition=124
export const familyLimit=firstAddition+additions.length
// Retain the original published family numbers for old surveys.
export const clients=[...leases,...additions]
export function estateIndex(family:number) {
  return family>=firstAddition ? family-firstAddition+leases.length : family-16
}
