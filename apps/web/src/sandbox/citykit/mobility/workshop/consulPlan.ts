// One set of measurements for the glass drawing and the fitted ray
// intersections. Each station is the foot and the head of one post,
// in longitudinal, vertical and lateral metres to the glazing iron.
export const consulRails:[number,number,number,number,number,number][]=[
  [-2.069,1.024,.902, -1.478,1.423,.753],
  [-1.487,.992,.914, -1.179,1.483,.791],
  [-1.018,.977,.904, -.944,1.493,.794],
  [.144,.964,.902, .116,1.501,.799],
  [1.331,.951,.883, .674,1.438,.763],
]

export const consulSeat=(s:number)=>s>0?.739:.787
export const consulHeight=1.635
export const consulInk=0x262930, consulLine=0x968f83
