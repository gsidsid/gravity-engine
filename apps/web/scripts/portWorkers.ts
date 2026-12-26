import { Visitor, type Plugin } from 'vite'

/** The page and both module workers build the same terminals and interiors.
 * Emit the workers as entries in the same graph so they can reuse the page's
 * cached modules. A changed dependency also changes the entry URL, which
 * versions the skyline's IndexedDB cache. Keep Vite's normal path in dev. */
export function portWorkers(): Plugin {
  const entry = /^\.\/(skyline|workshop)\.worker\.ts$/
  return {
    name: 'flight:port-workers',
    apply: 'build',
    transform: {
      filter: { id: /\/sandbox\/(port\/distant|streetscape\/promenade\/rooms)\.ts$/ },
      handler(_, id, { ast, magicString }) {
        if (!ast || !magicString) return
        new Visitor({
          NewExpression: ({ callee, arguments: [url, options] }) => {
            if (callee.type !== 'Identifier' || callee.name !== 'Worker') return
            if (
              url?.type !== 'NewExpression' ||
              url.callee.type !== 'Identifier' ||
              url.callee.name !== 'URL'
            )
              return
            const [file, base] = url.arguments
            if (file?.type !== 'Literal' || typeof file.value !== 'string' || !entry.test(file.value))
              return
            if (
              base?.type !== 'MemberExpression' ||
              base.object.type !== 'MetaProperty' ||
              base.object.meta.name !== 'import' ||
              base.property.type !== 'Identifier' ||
              base.property.name !== 'url'
            )
              return
            if (
              options?.type !== 'ObjectExpression' ||
              !options.properties.some(
                (p) =>
                  p.type === 'Property' &&
                  p.key.type === 'Identifier' &&
                  p.key.name === 'type' &&
                  p.value.type === 'Literal' &&
                  p.value.value === 'module',
              )
            )
              return
            const ref = this.emitFile({ type: 'chunk', id: file.value, importer: id })
            magicString.update(url.start, url.end, `import.meta.ROLLUP_FILE_URL_${ref}`)
          },
        }).visit(ast)
        if (magicString.hasChanged()) return { code: magicString }
      },
    },
  }
}
