// Applied only to a separately labelled runner control, never to the clean baseline.
// The existing pilot, navigation, worker, artwork and hot drawing code remain intact.
// Uses the same virtual-Metal cold tile rehearsal as the trial, during loading only.
import {cpSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const path='apps/web/src/sandbox',from=join('.study',path)
for(const name of ['view/radiance.ts','renderer/tileWarm.ts','light/portOpening.ts'])cpSync(join(from,name),join(path,name))
function patch(name,pairs){
  const file=join(path,name)
  let code=readFileSync(file,'utf8')
  for(const [a,b] of pairs){
    if(code.split(a).length!==2)throw Error('Unmatched stage in '+file+' at '+a)
    code=code.replace(a,b)
  }
  writeFileSync(file,code)
}
patch('renderer/landing.ts',[
  ["import { Mesh }","import { terrainBusy } from './tileWarm.ts'\nimport { Mesh }"],
  ["mesh.onBeforeDrawObservable.add(() => {\n    if (scene.metadata?.portCapture) trial.reflected",
   "mesh.onBeforeDrawObservable.add(() => {\n    if (terrainBusy(scene)) return\n    if (scene.metadata?.portCapture) trial.reflected"]
])
patch('view/scene.ts',[
  ["import {landingPending}","import {tileWarm} from '../renderer/tileWarm'\nimport {landingPending}"],
  ["const radiance=createRadiance(scene,port.root)","const warmTiles=lumen?tileWarm(scene,engine):undefined\n const radiance=createRadiance(scene,port.root,warmTiles)"],
  ["\n  scene.render()\n","\n  const finishTiles=preparing&&flight&&low&&planetScene?.ground?warmTiles?.begin():undefined\n  let trial=false\n  try {\n    scene.render()\n  } finally {\n    trial=finishTiles?.()??false\n    if(trial)lumen?.cut()\n  }\n"],
  ["const complete=!!(!ready&&dockReady","const complete=!!(!trial&&!ready&&dockReady"]
])
