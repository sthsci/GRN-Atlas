import { config } from '../../src/io'
import { initialStates, preset } from '../../src/presets'
import { pythonScript } from '../../src/python'
export const exports = Array.from({ length: 11 }, (_, i) => {
  const e = preset(i)
  return { experiment: { ...config(e), starts: initialStates(e, 3) }, code: pythonScript(e, 3) }
})
