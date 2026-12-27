import { asset, type CityAsset, type CityPlacement } from '../asset.ts'
import type { V } from '../../vessel/geometry'
import { type Bench, bench } from './craft.ts'

type Trade='daily-life'|'shopfront'|'kiosk'
type Build=(b:Bench)=>void

export function part(
  trade:Trade,id:string,extent:[width:number,depth:number,height:number],
  use:string,clearance:CityPlacement['clearance'],joint:[name:string,at:V,normal:V],build:Build,
):CityAsset{
  const [name,at,normal]=joint
  return asset(trade,trade+'-'+id,extent,{use,clearance,sockets:[{name,at,normal}]},
    (w,site,fine)=>build(bench(w,site,fine)))
}
