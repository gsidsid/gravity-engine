// node scripts/flight-study/terrain-review.mjs DIRECTORY [DIRECTORY ...]
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const dirs = process.argv.slice(2)
if (!dirs.length) throw Error('Supply at least one complete terrain shader run')
for (const dir of dirs) {
  const data = JSON.parse(readFileSync(join(dir, 'shader.json'), 'utf8'))
  const { width, height, rows, summary, work, rings=[] } = data
  const faces=data.trial==='faces', prepass = !!summary.prepass, noise = !!summary.noise
  const material=data.trial==='contact-material'
  const mode = material ? 'sand' : faces ? 'rows' : prepass ? 'prepass' : work ? 'order' : 'dune'
  assert.equal(data.approved, false)
  assert.equal(rows.length, material ? 36 : faces ? 48 : work ? 12 : 24)
  assert.equal(summary.repeat.pixels, 0)
  if(material)assert.ok(summary.planted.pixels&&summary.wet&&data.info.compile.sand)
  assert.ok(faces ? summary.omitContact.maxima[0] : work ? !summary.reverseCheck.pixels && summary.omitContact.pixels : summary.flood.pixels)
  const names = material ? ['Contact','Sand contact','Flooded contact','Flooded sand','Planted contact','Forced sand'] :
    faces ? ['Full patch','Row clipping','Height bound','X wedge 12 m','X wedge 28 m'] : work
    ? ['Tiles first', 'Contact first', 'Tiles alone', 'Contact alone', 'Contact passing', 'Tiles passing',
       ...(prepass ? ['Depth prepass','Strict depth'] : []),...rings.map(r=>'Outer '+r.cells+' cells')]
    : ['Warm', 'Dune', ...(noise ? ['Noise on warm'] : []), 'Flooded warm', 'Flooded Dune']
  const labels = ['Reflection', 'Normal', 'Base colour', 'Material']
  for (const [i,row] of rows.entries()) {
    assert.equal(row.file,String(i).padStart(2,'0')+'.png')
    assert.ok(row.covered >= (faces?0:1) && row.covered <= width * height)
    const raw = readFileSync(join(dir,row.file))
    assert.equal(raw.toString('ascii',1,4),'PNG')
    assert.equal(raw.readUInt32BE(16), 4 * width)
    assert.equal(raw.readUInt32BE(20), names.length * height)
    row.image = 'data:image/png;base64,' + raw.toString('base64')
  }
  for (const [key,stats] of Object.entries(summary)) {
    assert.equal(stats.views,rows.length)
    assert.equal(rows.reduce((n,r)=>n+r.diff[key].pixels,0), stats.pixels)
    assert.equal(rows.filter(r=>r.diff[key].pixels).length,stats.affected)
  }
  if (prepass) {
    const prior=rows.find(r=>r.prior)?.prior
    assert.ok(prior?.strict.pixels>0 && prior.prepass.pixels===0)
  }
  if(faces){
    for(const [k,v] of Object.entries(work))
      assert.equal(rows.reduce((sum,r)=>sum+(r.shot.active?r.work[k]:0),0),v)
    assert.ok(work.rows<work.baseline&&work.wedge12<work.rows)
  }
  const [w,h] = data.viewport ?? [width,height]
  const title = material ? 'Dune contact shading' : faces ? 'Reflection face coverage' : work ? 'Contact draw order' : 'Dune shading'
  const json = JSON.stringify({ rows, names, labels, width, height, mode, rings }).replaceAll('<','\\u003c')
  const output = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Flight · ${title}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0c1117;color:#f5f7fb;font:16px/1.5 system-ui}
main{max-width:1250px;margin:auto;padding:40px 4vw}h1{margin:2px 0 14px;letter-spacing:-.04em}
b{color:#7ee3d1}p,small{color:#b6c3d2}button,select{color:inherit;background:#172433;border:1px solid #385365;padding:9px;border-radius:5px;font:inherit}
button{cursor:pointer}nav{display:flex;flex-wrap:wrap;gap:7px;align-items:center}select{max-width:100%}
section{display:grid;grid-template-columns:minmax(90px,1fr) repeat(4,minmax(80px,2fr));gap:4px;text-align:center;min-width:565px;align-items:center}
img{width:100%;display:block;image-rendering:pixelated}#grid{grid-column:2/6}#grid img{height:100%}
aside{overflow:auto;margin:20px 0}article{display:flex;gap:16px;flex-wrap:wrap}article div{padding:9px 16px;background:#14202c;border-radius:6px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;font-variant-numeric:tabular-nums;padding:8px;border-bottom:1px solid #273847}
</style><main>
<b>FLIGHT STUDY · WASM / WEBGL2</b><h1>${title}</h1>
<article><div>${rows.length} cases</div><div>${width} × ${height} of ${w} × ${h}</div>
<div>${rows.reduce((n,r)=>n+r.covered,0).toLocaleString('en-US')} covered samples</div>
<div>${summary[mode].affected} cases with changes for ${mode}</div></article>
<p>${material ? 'The first two rows compare complete and specialized contact shading. The next two use the same flooded ground pages. The last pair forces the specialization on planted terrain that failed its guard. A difference on that pair is expected.' : faces ? 'The first row draws the complete contact patch. Empty views are expected above the horizon. The height bound requires current tile heights. The X wedges use additional static index buffers.' : work ? 'Compare the current top row with reversed order below. Rows five and six show second-layer samples that pass the retained depth.' : 'Compare the warm reference with the specialized material below. The last two rows deliberately force the wrong material over flooded ground.'}
${prepass?'Row seven keeps the original order after a depth-only contact draw. Row eight uses a strict depth comparison on the tiles after contact.':''}
The reflection output stays black in primary views. Coloured normals show packed bytes. The previews omit alpha. The counts include all four channels of each target.</p>
<nav><button id="prev">←</button><select id="pick" aria-label="Pose"></select><button id="next">→</button></nav>
<p id="info"></p><aside><section id="panel"></section></aside>
<aside><table><thead><tr><th>Changed pixels</th><th>All</th>${labels.map(l=>'<th>'+l+'</th>').join('')}</tr></thead><tbody id="counts"></tbody></table></aside>
<p id="work"></p><div id="rings"></div><small>${faces ? 'The contact patch is isolated. Each probe eye uses a production cube matrix at a controlled position.' : work ? 'Each colour layer counts each depth-passing location once. Depth draw costs, overdraw within a layer and hardware scheduling are unmeasured.' : 'The comparison uses the survey, mineral skin and solar shadows with empty plant and stone maps.'}
These isolated material outputs precede final lighting and temporal reconstruction. No frame-time or perceptual conclusion follows from them.</small></main>
<script>
const {rows,names,labels,width,height,mode,rings}=${json}
const id=s=>document.getElementById(s),pick=id('pick')
rows.forEach(({shot:s},i)=>pick.add(new Option([String(i+1).padStart(2,'0'),s.index!=null?'Tile '+(s.index+1):'',s.label,['Day','Low sun','Overcast'][s.light]].filter(Boolean).join(' · '),i)))
const panel=id('panel')
panel.innerHTML='<b>Outputs</b>'+labels.map(l=>'<small>'+l+'</small>').join('')+
  names.map((n,i)=>'<small style="grid-row:'+(i+2)+';grid-column:1">'+n+'</small>').join('')+
  '<div id="grid" style="grid-row:2/span '+names.length+'"><img id="sheet" alt="Matched material buffer outputs"></div>'
function update(delta=0){
  const index=(pick.selectedIndex+delta+rows.length)%rows.length
  pick.selectedIndex=index
  const {image,shot:s,diff,work:w,covered,prior}=rows[index]
  id('sheet').src=image
  id('info').textContent=covered+' covered · '+Math.hypot(...s.cameraPosition).toFixed(2)+' m from origin · '+s.fov+' rad vertical lens · '+(s.contactShare!=null?'contact share '+s.contactShare:'parent weights '+s.eased.join(' / '))
  id('counts').innerHTML=Object.entries(diff).map(([k,v])=>'<tr><th>'+k+'</th><td>'+v.pixels+'</td>'+v.changed.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')
  id('work').textContent=w?w.tilesFirst+' layer samples with tiles first · '+w.contactFirst+' with contact first · '+w.ties+' equal depths'+(prior?' · Earlier solid test changed '+prior.strict.pixels+' samples under strict depth and '+prior.prepass.pixels+' with a prepass.':''):''
  if(mode==='rows')id('work').textContent=(s.active?'Active face':'Excluded by sphere')+' · triangles · '+Object.entries(w).map(([k,v])=>k+' '+v).join(' · ')
  if(rings.length){
    const trials=[...rings.map(r=>[r.innerRadius+' m',r.triangles,w['ring'+r.cells]]),['Full',2*rings[0].side**2,w.prepassColour]]
    id('rings').innerHTML='<table><tr><th>Depth draw inner radius</th><th>Extra triangles</th><th>Colour samples</th><th>Saved</th></tr>'+
      trials.map(([name,n,c])=>'<tr><td>'+name+'</td><td>'+n+'</td><td>'+c+'</td><td>'+(w.tilesFirst-c)+'</td></tr>').join('')+'</table>'
  }
}
pick.onchange=()=>update()
id('prev').onclick=()=>update(-1)
id('next').onclick=()=>update(1)
update()
</script></html>`
  writeFileSync(join(dir,'index.html'),output)
}
