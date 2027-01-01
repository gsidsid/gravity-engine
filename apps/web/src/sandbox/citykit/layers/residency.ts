import type { Prototype } from '../../urban/batches'
import type { Prepared } from '../../port/prepared'

// Prepared data on the upload path. The same attributes are kept for
// context restoration. Count one copy, independent of the GPU backend.
export function bufferBytes({data:d, panel, glazing}:Prepared) {
  return d.position.byteLength + d.normal.byteLength + d.uv.byteLength +
    d.uv2.byteLength + d.color.byteLength + (panel?.byteLength ?? 0) +
    (glazing?.edges?.byteLength ?? 0) + (glazing?.rises?.byteLength ?? 0) +
    (Array.isArray(d.indices) ? 8*d.indices.length : d.indices.byteLength) +
    (d.plate?.byteLength ?? 0) + (d.light ? d.light.bent.byteLength+d.light.transfer.byteLength : 0)
}

const size = (p:Prototype) => (p.bytes ?? 0) + p.data.byteLength + (p.sources?.byteLength ?? 0)

// A busy street used about 130 MiB of wall and close-up buffers on a
// three-capital visit. Keep a second street for turning the camera. This
// allowance is for *unused* prototypes, never the visible population.
const reserve = 128*1024*1024
export class IdleDrawings {
  private spare:Prototype[]=[]
  private bytes=0

  consider(p:Prototype, tick:number, loading?:Prototype) {
    // A fresh upload can become visible on the next survey. Leave a few
    // surveys of grace for work finishing during a fast pan or LOD change.
    if(!p.transient || p.placements || p===loading || p.count || !p.mesh || tick-p.used<=8)return
    this.spare.push(p)
    this.bytes+=size(p)
  }

  release(models:Map<string,Prototype>) {
    if(this.bytes>reserve){
      this.spare.sort((a,b)=>a.used-b.used || size(b)-size(a))
      for(const p of this.spare){
        if(this.bytes<=reserve)break
        if(models.get(p.key)!==p)continue
        this.bytes-=size(p)
        models.delete(p.key)
        p.mesh!.dispose(false,false)
      }
    }
    this.spare.length=0
    this.bytes=0
  }
}
