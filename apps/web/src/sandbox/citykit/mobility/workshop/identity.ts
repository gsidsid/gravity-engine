// Draw slots live in the municipal traffic bank alone. The dispatcher,
// grade, wheel, contact and optical tables all use the carriage gauge.
// In particular, the depot vehicles own optical channels 6 and 7.
export const expressPlates = 230
export const coachworks = ['parcel', 'linecrew', 'staff', 'pickup', 'vesper', 'nami', 'd7', 'consul', 'mica', 'd2', 'h82', 'sumi'] as const

export function chassis(slot:number){
  if(slot===16)return 5
  if(slot===14)return 1
  if(slot===15||slot===13)return 3
  if(slot===10||slot===17)return 0
  if(slot===11 || slot===12)return 4
  return slot < 6 ? slot : slot - 5
}

// Both the rotating motorway roster and the local timetable retain a
// number for the lifetime of a trip. Pick the body once in that domain,
// before range sorting, upload scheduling or an exchange of detail.
export function coachSlot(id:number,number:number,through=false){
  if(id<0 || id>5)return id
  const unit=Math.imul(number+47*id,0x9e3779b1)>>>27
  // Leave twenty-seven of the thirty-two full-size freight duties
  // refrigerated. Dedicated model draws and stops are never remapped.
  if(id===5)return unit>=27?16:5
  // All scheduled municipal shuttles retain their stop-equipped bodies.
  // Only unrestricted 3.76 m wheelbase highway trips may be a Consul.
  // Only ordinary Ito jobs can take the smaller electric courier.
  // Sweepers (20..31), reserved postal IDs and stops retain their bodies.
  if(id===1&&unit>=14&&unit<20)return 14
  // A small duty pool only in the express staff roster. Crew vehicles
  // never take a stop, regular shuttle, private hire or a local journey.
  if(through&&id===3&&unit<3)return 15
  if(through&&id===3&&unit>=26)return 13
  // The low platform accepts the two-door. The taller wheelhouses,
  // seat heights and optical chart are shared by the glassback and 4x4.
  // Keep all local compact dispatches, including the shelter calls.
  // Two of the thirteen private coupe slots on through roads use SEN.
  if(id===0)return through&&unit<2?17:unit<13?10:0
  if(id===4)return unit<7?9:unit<17?11:unit<24?12:4
  return unit<(id===1?20:id===2?17:14)?id+5:id
}
