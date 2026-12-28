import { woodlandSoil } from '../land/duff.ts'
import { commonPaint, wooded } from '../land/groundwork.ts'
import type { SurveyRequest, SurveyResult } from '../simulation/survey.ts'

/** The shelf version already identifies the generator. These two sets of
 * textures vary by seed alone. Keep them separately so a missing woodland
 * floor or a partial eviction never calls for another nine MiB of common maps.
 * The shelf copies a new entry before we transfer the original to the scene. */
export async function paintFor(
  { world, soilOnly }: Extract<SurveyRequest, { kind: 'paint' }>,
  take: <T>(name: string) => Promise<T | undefined>,
  keep: (name: string, value: unknown) => Promise<void> | void,
): Promise<Extract<SurveyResult, { kind: 'paint' }>> {
  async function layer<T>(name: string, draw: (seed: number) => T) {
    const key = `paint/${world.seed}/${name}`
    const saved = await take<T>(key)
    if (saved) return saved
    const pixels = draw(world.seed)
    await keep(key, pixels)
    return pixels
  }
  if (soilOnly && wooded(world.theme)) return { kind: 'paint', soil: await layer('soil', woodlandSoil) }
  const [base, soil] = await Promise.all([
    layer('common', commonPaint),
    wooded(world.theme) ? layer('soil', woodlandSoil) : undefined,
  ])
  return { kind: 'paint', paint: { ...base, soil } }
}
