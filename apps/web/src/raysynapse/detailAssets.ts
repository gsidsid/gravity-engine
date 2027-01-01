import type { DetailAsset } from './detailStock.ts'

// Release builds emit content-addressed stock levels. Development and
// custom hulls use the same compiler asynchronously in the detail worker.
export const detailAssets: Record<string, DetailAsset | undefined> = {}
