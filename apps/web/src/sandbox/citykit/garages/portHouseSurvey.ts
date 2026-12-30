import type { PortTheme } from '../../berths/reserve'

import { type PlantSeat as Seat, serviceFlights, stepSeats } from './plantStairPlan.ts'

// Solid fields only. A driver coming off the port road goes down the
// right lane, across the open back and returns on the left. The 4.65 m
// gauge follows the whole turn, not just the centre of the charger.
const halls:Record<PortTheme,Seat[]>={
  alpine:[
    [-14.63,14.63,-17.16,-9.66,0,5.81],
    [-14.25,-8.88,-16.97,-10.91,5.56,11.74],
    [-13.73,-10.02,1.42,4.68,0,6.98],
    [11.26,14.51,1.42,4.68,0,6.98],
    [-14.62,14.62,-14.43,8.12,5.25,8.47],
  ],
  ice:[
    [-14.64,14.64,-17.12,-9.61,0,8.72],
    [-14.59,-10.22,-9.91,7.63,0,8.68],
    [11.46,14.62,-9.93,7.63,0,8.71],
    [-14.73,14.73,-16.93,8.32,4.97,9.23],
    [-10.73,-4.55,-16.99,-10.46,9.18,13.8],
    [4.56,10.73,-16.99,-10.46,9.18,13.8],
  ],
  badlands:[
    [-14.57,14.58,-17.11,-9.74,0,4.95],
    [-14.55,-9.86,-7.93,-3.84,0,8.87],
    [11.38,14.45,-7.97,-3.82,0,8.87],
    [-14.63,14.63,-8.13,7.92,5.77,8.91],
    [-13.84,-7.76,-17.03,-10.14,4.92,14.77],
    [-6.59,2.84,-16.91,-10.64,4.91,9.97],
    [5.4,13.94,-16.94,-10.52,4.9,11.21],
  ],
}

for(const theme of ['alpine','ice','badlands'] as const){
  const [rear,...rest]=halls[theme]
  halls[theme]=[...stepSeats(rear,serviceFlights[theme]),...rest]
}

export function portHouseBoxes(theme:PortTheme):Seat[]{
  return halls[theme]
}
