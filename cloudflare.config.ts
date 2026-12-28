import { defineConfig } from 'cf/config'

export default defineConfig({
  accountId: 'd3e0b5cdfcd6fbf387cc52c3d7691eec',
  worker: {
    name: 'kumo-no-machi',
    compatibilityDate: '2026-11-20',
    workersDev: true,
    previewUrls: false,
    assets: { notFoundHandling: 'none' },
  },
})
