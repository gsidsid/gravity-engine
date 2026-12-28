// Draw slots live in the municipal traffic bank alone. The dispatcher,
// grade, wheel, contact and optical tables all use the carriage gauge.
// In particular, the depot vehicles own optical channels 6 and 7.
export const coachworks = ['parcel', 'linecrew', 'staff', 'pickup'] as const

export function chassis(slot:number){
  return slot < 6 ? slot : slot - 5
}

// Both the rotating motorway roster and the local timetable retain a
// number for the lifetime of a trip. Pick the body once in that domain,
// before range sorting, upload scheduling or an exchange of detail.
export function coachSlot(id:number,number:number){
  if(id<1 || id>4)return id
  const unit=Math.imul(number+47*id,0x9e3779b1)>>>27
  return unit<(id===1?20:id===2?17:id===3?14:15)?id+5:id
}
