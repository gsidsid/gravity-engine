declare module 'virtual:raysynapse-depth' {
  export const first: string
  export const reduce: string
}
declare module 'raysynapse/dist/shaders.js' {
  export function unpack(group: unknown, base: unknown): [string, string][]
}
