import { LocateFixed, MapPin, Navigation2, X } from 'lucide-react'
import { rangeLabel, type Tick, type Triple } from '../simulation/schema'
import { deg } from '../simulation/frames'
import { bearingTo, groundPoint, type SurfaceMark } from './waypoint'
import './waypoint.css'

type Props = {
  tick: Tick, pin?: SurfaceMark, map: boolean, surface: boolean
  center: (position: Triple) => void
  clear: () => void
}

function coordinates([x, y, z]: Triple) {
  const lat = deg(Math.atan2(z,Math.hypot(x,y))), lon = deg(Math.atan2(y,x))
  return Math.abs(lat).toFixed(2) + '°' + (lat<0?'S':'N') + ' ' +
    Math.abs(lon).toFixed(2) + '°' + (lon<0?'W':'E')
}

export function WaypointHud({ tick, pin, map, surface, center, clear }: Props) {
  if (!pin && !(map && surface)) return null
  const { state } = tick.craft
  const route = pin && bearingTo(state,tick.pose,pin)
  const bearing = route?.bearing === undefined ? undefined :
    String(Math.round(route.bearing)%360).padStart(3,'0') + '°T'
  const turn = route?.turn
  const direction = turn === undefined ? '' : Math.abs(turn)<1 ? 'Ahead' :
    Math.round(Math.abs(turn)) + '° ' + (turn<0?'left':'right')
  const location = pin && coordinates(pin.fixed)
  return <div className="waypoint" data-mode={!map?'flight':surface?'surface':'orbit'}
      role="group" aria-label="Surface waypoint">
    {map && surface && <button type="button" aria-label="Center on Kestrel" title="Center on Kestrel"
      onClick={()=>center(state.position_m)}><LocateFixed size={16}/></button>}
    {pin && route ? <>
      {map && <button type="button" aria-label="Center on waypoint" title="Center on waypoint"
        onClick={()=>center(groundPoint(pin,state.time_s))}><MapPin size={16}/></button>}
      <span className="waypoint-name" title={location}>{pin.name??'Waypoint'}</span>
      {map && surface && <span className="waypoint-location">{location}</span>}
      <span className="waypoint-bearing" aria-label="Waypoint bearing"
          title={bearing ? 'True bearing' : undefined}>
        {bearing ?? (route.distance<1?'Overhead':'Antipode')}
      </span>
      <span className="waypoint-range" aria-label="Surface distance"
        title="Great-circle distance">{rangeLabel(route.distance)}</span>
      {!map && turn !== undefined && <span title={direction} role="img" aria-label={direction} className="waypoint-turn">
        <Navigation2 size={15} fill="currentColor" style={{transform:'rotate('+turn+'deg)'}}/>
      </span>}
      <button type="button" aria-label="Clear waypoint" title="Clear waypoint" onClick={clear}><X size={15}/></button>
    </> : <span className="waypoint-invite"><MapPin size={14}/>Select a point on the globe</span>}
  </div>
}
