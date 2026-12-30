// One set of measurements for the glass drawing and the fitted ray
// intersections. Each station is the foot and the head of one post,
// in longitudinal, vertical and lateral metres to the glazing iron.
export const consulRails:[number,number,number,number,number,number][]=[
  [-2.069,.984,.893, -1.478,1.482,.766],
  [-1.487,.984,.907, -1.201,1.482,.789],
  [-1.018,.984,.907, -1.018,1.482,.797],
  [.144,.984,.905, .144,1.482,.799],
  [1.331,.984,.891, .674,1.482,.781],
]

export const consulSeat=(s:number)=>s>0?.739:.787
export const consulHeight=1.635
export const consulInk=0x262930, consulLine=0x968f83
