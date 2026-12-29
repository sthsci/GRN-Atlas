import { build } from 'vite'

const bundle = await build({
  configFile: false,
  logLevel: 'silent',
  build: {
    ssr: 'research/validation/cases.ts',
    write: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const source = bundle.output.find(chunk => chunk.isEntry).code
const { samples } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
process.stdout.write(JSON.stringify(samples))
