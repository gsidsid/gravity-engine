import { nativeOrigin } from './origin.ts'
Object.assign(window, { gravityOrigin: await nativeOrigin() })
