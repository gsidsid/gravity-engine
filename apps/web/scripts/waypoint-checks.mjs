import assert from 'node:assert/strict'

// Exercise the rendered planet and actual camera. The test never calls
// navigation internals or gives the flight computer a synthetic mark.
export async function checkWaypoints(page,url,shot) {
  const original=page.viewportSize()
  const button=name=>page.getByRole('button',{name,exact:true})
  const state=()=>page.locator('main').evaluate(el=>{
    const {clock,fuel,dv,program}=el.dataset
    return {clock,fuel,dv,program}
  })
  const frames=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
  const read=part=>page.locator('.waypoint-'+part).textContent()
  const open=async (view,level)=>{
    await page.locator('main[data-band="'+view+'"][data-navigation="'+level+'.0000"]').waitFor()
    await frames()
  }
  try {
    await page.setViewportSize({width:1320,height:810})
    await page.goto(new URL('sandbox.html?flight=landing&camera=orbit',url).href,{waitUntil:'domcontentloaded'})
    await page.locator('#space[data-state=ready]').waitFor()
    await open('orbit',4)
    await page.locator('.waypoint-invite').waitFor()
    assert.equal(await page.locator('#node button,.orbital-editor').count(),0)
    const before=await state()
    await page.locator('.coast-guide').waitFor()
    // The map now opens over the vessel. A global overview must be
    // deliberately selected before measuring a different direction.
    await button('Orbital overview').click()
    await frames()
    await page.mouse.click(1260,425)
    await frames()
    assert.equal(await page.locator('.waypoint-bearing').count(),0,'sky click')
    await page.mouse.click(660,405)
    await page.locator('.waypoint-location').waitFor()
    const first=await read('location')
    assert.match(first,/°N .*°E/)
    await shot?.('waypoint')
    // A rotation returning to the press coordinates is still a drag.
    await page.mouse.move(720,410)
    await page.mouse.down()
    await page.mouse.move(750,458,{steps:4})
    await page.mouse.move(720,410,{steps:4})
    await page.mouse.up()
    await frames()
    assert.equal(await read('location'),first)
    await button('Center on Kestrel').click()
    await frames()
    await page.mouse.click(660,405)
    await frames()
    assert.equal(await read('name'),'Range 04')
    await page.mouse.click(725,472)
    await frames()
    const heading=await read('bearing'),distance=await read('range'),second=await read('location')
    assert.notEqual(first,second)
    assert.match(heading,/^\d{3}°T$/)
    assert.match(distance,/ km$/)
    await button('Center on waypoint').click()
    await frames()
    await page.keyboard.press('m')
    await open('ship',2)
    assert.equal(await read('bearing'),heading)
    assert.equal(await read('range'),distance)
    await button('Cockpit').click()
    await open('cockpit',1)
    await page.locator('.waypoint-turn').waitFor()
    assert.equal(await read('bearing'),heading)
    await shot?.('waypoint-cockpit')
    await page.setViewportSize({width:390,height:844})
    await frames()
    assert.equal(await read('bearing'),heading)
    await page.keyboard.press('m')
    await open('orbit',4)
    assert.equal(await read('location'),second)
    await button('Clear waypoint').click()
    await page.locator('.waypoint-invite').waitFor()
    await page.mouse.click(188,400)
    await page.locator('.waypoint-bearing').waitFor()
    await page.keyboard.press('Delete')
    await page.locator('.waypoint-invite').waitFor()
    assert.deepEqual(await state(),before)
    console.log('Surface waypoint picking, steering cue, mobile round trip and clearing passed')
  } finally {
    if(original)await page.setViewportSize(original)
  }
}
