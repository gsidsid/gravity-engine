import {Works} from './load.mjs'
import {capture,select} from './check.mjs'
import {islands} from '../infrastructure/contact.mjs'
const [group='all',pattern='',climate='',level=''] = process.argv.slice(2)
let draws=0, issues=0
for(const a of await select(group,pattern)) {
  const notes=new Map()
  for(const theme of (climate?[climate]:a.themes)) for(const fine of (level?[level==='near']:[false,true])) {
    const w=new Works(), done=capture(w)
    a.draw(w,theme,fine)
    const detached=islands(w.g,done())
    for(const pieces of detached) {
      const p=pieces[0]
      const name=pieces.length+' '+p.method+' @ '+p.low.map((x,i)=>((x+p.high[i])*.5).toFixed(4)).join(',')
      if(!notes.has(name)) notes.set(name,[])
      notes.get(name).push(theme[0]+(+fine))
    }
    issues+=detached.length
    draws++
  }
  if(notes.size)console.log(a.id,notes.size,[...notes].slice(0,20).map(([k,v])=>'\n  '+v.join(' ')+' '+k).join(''))
}
console.log({draws,issues})
process.exitCode=issues?1:0
