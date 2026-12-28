import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { CityExample } from '../manifest'
import { asset } from '../asset'
import { drawing,core } from './dropGear'
import { wings } from './dropCabinets'
import { top } from './dropCrown'

export function dropTerminal(g:Works,theme:PortTheme,level:0|1|2){
  const unit=drawing(g,theme,level)
  core(unit)
  wings(unit)
  top(unit)
}

/** Each office orders its own winding, roof and locker banks. Reader,
 * chute, collection key and bolt pattern are interchangeable. */
export const postalDrop=asset('kiosk','kiosk-city-post',[2.88,1.30,2.58],{
  use:'Place on a level pad. Face the public apron towards +Z, with a rear service route. Preserve the swing of the collection leaf and access to the cable boot.',
  clearance:[.1,.98,1.54,.34],
  sockets:[
    {name:'supply',at:[0,0,0],normal:[0,-1,0]},
    {name:'use',at:[.157,1.498,.5485],normal:[0,0,1]},
    {name:'deposit',at:[0,1.04,.531],normal:[0,0,1]},
    {name:'pull',at:[0,.859,.588],normal:[0,0,1]},
    {name:'letters',at:[-.951,1.251,.4225],normal:[0,0,1]},
    {name:'locker',at:[1.113,.687,.418],normal:[0,0,1]},
    {name:'collection',at:[.302,.804,-.5665],normal:[0,0,-1]},
    {name:'service',at:[0,.977,-.609],normal:[0,0,-1]},
  ],
},(g,theme,near)=>dropTerminal(g,theme,near?2:0))

export const postalExample:CityExample={
  name:'Neighbourhood postal deposit',
  host:'At a residential side entrance between the walk and a collection lane. Leave at least 1.54 m of turning space in front.',
  placements:[{id:postalDrop.id,at:[0,0,0],yaw:0}],
}
