import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { survey } from './skylines/stock'
import { street } from './skylines/entry'
import { hotel, exchange, wind } from './skylines/commerce'
import { institute, observatory } from './skylines/institutes'
import { residence } from './skylines/residence'
import { landmarkSizes } from './skylines/survey'
export { landmarkSizes }

const commissions=[hotel,exchange,institute,wind,observatory,residence]

// These six commissions have a fixed structural grid. The surveyor uses
// their real envelopes, without stretching a transfer or a storey to fit.
export function highrise(g:Works,theme:PortTheme,role:number,u:number,v:number,h:number,detail:boolean,lod=1){
  const size=landmarkSizes[role]
  if(!size||size[0]!==u||size[1]!==v||size[2]!==h)throw Error('Incorrect survey for landmark '+role)
  const site=survey(g,theme,role,u,v,h,detail,lod)
  street(site)
  commissions[role](site)
}
