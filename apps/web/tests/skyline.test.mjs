// node --test apps/web/tests/skyline.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

test('a thread plans every port without loading the renderer', async () => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (name.startsWith('@babylonjs/'))
        throw new Error(context.parentURL + ' brings the renderer into the skyline worker')
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
      return next(name, context)
    },
    load: (url, context, next) =>
      next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context),
  })
  const { skyline } = await import('../src/sandbox/port/skyline.ts')
  hooks.deregister()
  for (const theme of ['alpine', 'ice', 'badlands']) assert.ok(skyline(theme).length > 50, theme)
})
