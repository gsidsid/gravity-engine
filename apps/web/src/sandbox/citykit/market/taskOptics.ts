import type { PortTheme } from '../../berths/reserve'

// A strip in the end assembly is measured in its own facade axes.
// +U = -Z on the right-hand return and +X on the operator face.
// All dimensions refer to the underside of the cut-off, in metres.
export type WorkStrip = {
  end:boolean
  u:number
  h:number
  d:number
  width:number
  root:number
  floor:number
  reach:number
  flux:number
}
type Setting = { theme:PortTheme; id:string; number:number; rgb:string; lamps:WorkStrip[] }

export const workStrips:Setting[]=[
  {
    theme:'alpine', id:'shopfront-brine-window', number:9, rgb:'.892,1.,.911',
    lamps:[{end:true,u:.049,h:.823,d:1.622,width:.752,root:1.465,floor:.117,reach:.79,flux:1.15}],
  },
  {
    theme:'badlands', id:'shopfront-stencil-trade', number:10, rgb:'1.,.826,.648',
    lamps:[
      {end:true,u:.076,h:.779,d:1.516,width:.62,root:1.431,floor:.166,reach:.706,flux:1.07},
      {end:true,u:-.036,h:1.747,d:-.308,width:.371,root:-.467,floor:.858,reach:1.033,flux:1.48},
    ],
  },
  {
    theme:'badlands', id:'kiosk-flask-credit', number:11, rgb:'1.,.743,.481',
    lamps:[
      {end:false,u:-.086,h:1.595,d:.414,width:.69,root:.186,floor:.878,reach:.847,flux:1.02},
      {end:true,u:.101,h:1.334,d:.595,width:.21,root:.424,floor:.892,reach:.489,flux:.737},
    ],
  },
  {
    theme:'ice', id:'daily-life-storm-wardrobe', number:12, rgb:'.79,.913,1.',
    lamps:[
      {end:false,u:.309,h:1.784,d:.399,width:.244,root:.31,floor:.923,reach:.94,flux:.916},
      {end:true,u:.019,h:1.758,d:.605,width:.385,root:.546,floor:.913,reach:.936,flux:1.115},
    ],
  },
]
