/** Production packages have fixed checksums. A local development server
 * may need to prepare a missing port before it knows those checksums. */
type Asset = { url: string; digest: string }
export type Release = Asset & { city?: Asset }
export type Preparation = { prepare: string; revision: string; url: string; city: { url: string } }
const plans: Record<string, Release | Preparation> | undefined = undefined
export default plans
