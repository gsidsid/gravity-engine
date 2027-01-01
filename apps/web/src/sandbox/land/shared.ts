/** During a handoff, the old and incoming terrain packets point at the
 * same worker-owned climate/paint description. Their mutable tile tables,
 * shadows and placements are never shared. Scope GPU allocations to that
 * identity, the actual scene and the seed to avoid crossing worlds or GPU
 * devices. Drop the allocation as soon as the last window retires. */
export function sharedSurvey<S extends object, K extends object, T extends { dispose(): void }>(
  build: (scene:S, input:K, seed:number) => T,
) {
  type Held = { value:T, count:number }
  const owners = new WeakMap<S,WeakMap<K,Map<number,Held>>>()
  return (scene:S,input:K,seed:number) => {
    let keys=owners.get(scene)
    if(!keys) owners.set(scene,keys=new WeakMap())
    let versions=keys.get(input)
    if(!versions)keys.set(input,versions=new Map())
    let item=versions.get(seed)
    if(!item) {
      item={value:build(scene,input,seed),count:0}
      versions.set(seed,item)
    }
    item.count++
    let live=true
    return {
      value:item.value,
      release(){
        if(!live)return
        live=false
        if(!--item.count) {
          versions.delete(seed)
          item.value.dispose()
        }
      },
    }
  }
}
