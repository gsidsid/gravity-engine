// All stations are in the bearing's gate frame. The sills come from the
// original .234 glazing course. Bounds are [left,right,back,front].
export type Deck='lower'|'upper'
export type Region=Deck|'shaft'
export type Rect=[number,number,number,number]
export type Cell=[...Rect,number,number]
export const lower=-383+.234*49
export const upper=-272+.234*66
export const steps=18
export const flights=36
export const rise=(upper-lower)/(steps*flights)
export const flightRise=steps*rise
export const tread=.32
export const near=-37.5, far=near+tread*steps
export const approach=-41.72, turn=-27.52
export const cart:Rect=[-749,-731,-38,-20]
export const stair:Rect=[-768.2,-759.8,approach,turn]
export const link:Rect=[stair[1],cart[0],approach+.04,-38.04]
export const clear=12, head=3.44
export const exitLeft=-768.2,exitRight=-764.4
export const rear=-55
export const mouths={lower:-54.92,upper:-148.89}
export const levels={lower,upper}
export const slots:Rect[]=[[-750.78,-729.22,-38.78,-18.93],[-769.06,-758.94,-42.48,-26.74]]
export const land=(k:number):Rect=>[stair[0],stair[1],k%2?far:approach,k%2?turn:near]
export function flight(k:number){
  const s=k%2?-1:1
  const x=-764-2.3*s
  const a=s===1?near:far
  const y=lower+k*flightRise
  return {x,s,y,a,b:s===1?far:near}
}
export function step(k:number,i:number):Cell{
  const {x,s,a,y}=flight(k)
  const z=a+s*(i+.5)*tread
  const top=y+(i+1)*rise
  return [x-1.9,x+1.9,z-tread*.5,z+tread*.5,top-.216,top]
}
export const decks:Deck[]=['lower','upper']
// Nobody can walk off the unused half of the first or last return.
// The solid stops clear the soffits of the following and preceding runs.
export const endWalls:Cell[]=[
  [-763.641,stair[1],near,near+.268,lower,lower+3.53],
  [stair[0],-764.359,near,near+.268,upper-1.36,upper+head],
]

export function openings():Cell[]{
  const all:Cell[]=[
    [...cart,lower,upper+clear],
    [...stair,lower,upper+head],
  ]
  for(const level of decks){
    const y=levels[level],base=level==='lower'?rear:-149
    all.push(
      [cart[0],cart[1],base,cart[2],y,y+clear],
      [exitLeft,exitRight,base,approach,y,y+head],
      [...link,y,y+head],
    )
  }
  return all
}
