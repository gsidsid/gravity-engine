/// <reference lib="webworker" />
import {incoming,type Connection} from '../simulation/opening.ts'

const handle=incoming(()=>self.close())
self.onmessage=({data}:MessageEvent<Connection>)=>handle(data)
