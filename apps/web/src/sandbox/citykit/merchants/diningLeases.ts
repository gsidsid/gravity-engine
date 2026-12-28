import additions from '../../urban/estates/commissions.json' with { type: 'json' }

// The lettering, physical room, glazing and address survey resolve the
// very same two tenants. No second list of names inside the renderer.
export const businesses = [
  ['PARCELS', 'BAKERY'],
  ['GROCER', 'PARCELS'],
  ['FLORA', 'TEA'],
  ['PARCELS', 'STUDIO'],
  ['POST', 'DINER'],
  ['CAFE', 'PARCELS'],
  ['PANTRY', 'FLORA'],
  ['FERRY', 'POST'],
  ['GARDENS', 'TEA'],
  ['TICKETS', 'STAGE'],
  ['BOOKS', 'STUDIO'],
  ['FLOWERS', 'MARKET'],
  ['TICKETS', 'GUIDES'],
  ['STUDIO', 'AUDIO'],
  ['TRAVEL', 'BISTRO'],
  ['FLORA', 'PRINT'],
  ['CHARTS', 'CAFE'],
  ['GARDENS', 'ORBIT'],
  ['POST', 'PRINT'],
  ['WATCHES', 'BAKERY'],
  ['LENS', 'TRAVEL'],
  ['STUDIO', 'AUDIO'],
  ['INK', 'BOOKS'],
  ['MEALS', 'PRESS'],
  ['FORGE', 'TOOLS'],
  ['YARD', 'STORES'],
  ['PLANT', 'ISOLATION'],
  ['DEPOT', 'PARCELS'],
  ['REPAIR', 'PARTS'],
  ['HANGAR', 'TICKETS'],
  ...additions.map((entry) => entry.front.map(use=>
    use==='LAW'?'ARCHIVE':use==='RESERVE'?'SUPPLY':use==='OPAL'?'GILT':use)),
]
