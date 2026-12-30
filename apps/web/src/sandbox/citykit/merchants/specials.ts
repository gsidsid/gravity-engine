import type { PortTheme } from '../../berths/reserve'

// Paper and illuminated price strips come from one kitchen. Keep this
// data independent of the 3D assemblies for the atlas worker.
export const specials:Record<PortTheme,[string,string]>={
  alpine:['Cedar miso','Barley tart'],
  ice:['Kombu nabe','Smoked cod'],
  badlands:['Sumac saj','Ember dhal'],
}
