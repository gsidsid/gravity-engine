import { credit, printFilm } from './matineeFilm'
import { expose } from './matineeReels'
import { type Rig, bronze, ebony, gun, nickel, oak, oil, pair, seal, steel, zinc } from './kit'

// Screw-fixed masks clear both the film edge and the adjacent speakers.
export function matinee(b:Rig,x:number,width:number){
  const {plate,box,ice,dry}=b
  plate(oil,x,1.864,.207,width,1.719,.057,.024)
  const film=printFilm(b)
  expose(film)
  credit(b,film)
  const w=film.w
  for(const s of pair)box(gun,x+s*(w*.5+.013),1.977,.246,.044,1.39,.079)
  box(dry?bronze:ice?zinc:ebony,x,2.635,.251,w+.087,.079,.058)
}

// Access drawers for the lamp and shutter mechanism. Leave one carrier
// partly withdrawn, with the spare gate located in its recess.
export function cabinet(b:Rig,x:number,w:number){
  const {box,ice,fine}=b
  const pitch=(w+.15)/3
  const u=x-pitch,v=x+pitch
  box(ebony,x,.9,.733,w+.269,.557,.033)
  box(oak,u,.907,.756,pitch-.018,.48,.043)
  box(nickel,u,.984,.785,pitch*.291,.035,.051)
  box(steel,v,.904,.751,pitch-.016,.493,.038)
  box(seal,v,.853,.765,pitch*.852,.199,.047)
  for(const s of pair)box(zinc,v,.846+.059*s,.793,pitch*.768,.024,.028)
  box(gun,x,.902,.756,pitch-.027,.509,.038)
  box(ice?zinc:bronze,x,.786,.778,pitch-.084,.126,.087)
  box(ebony,x,.797,.82,pitch*.251,.044,.027)
  if(fine){
    box(steel,x,1.039,.779,pitch-.273,.049,.041)
    box(nickel,x,1.006,.792,.223,.093,.039)
    for(const s of pair){
      b.bolt(v+s*pitch*.416,1.026,.77,.021)
      b.bolt(u+s*pitch*.432,.748,.7775,.017)
    }
  }
}
