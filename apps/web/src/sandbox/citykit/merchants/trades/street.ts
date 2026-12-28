import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import { indoors } from '../shelter'
import { fascia } from './fascia'
import { florist } from './growers'
import { grocer } from './mill'
import { press } from './press'
import { cloth } from './cloth'
import { repair } from './repair'
import { audio } from './audio'
import { dispatch } from './dispatch'
import { instrument } from './instrument'
import { frame } from './frame'
import { rig } from './kit'
import { tenancy } from './plan'

const furnishing={audio,instrument,press,cloth,florist,grocer,repair,dispatch}

export function retail(g:Works,theme:PortTheme,index:number,side:number,lod:number){
  const p=tenancy(theme,index,side)
  if(!p)return false
  const room=rig(g,p,lod)
  frame(room)
  fascia(room)
  indoors(g,()=>furnishing[p.use](room))
  return true
}
