/** The releaseRoads plugin replaces this module only in packaged builds. */
type Asset = { url: string; digest: string }
const plans: Record<string, Asset & { city?: Asset }> | undefined = undefined
export default plans
