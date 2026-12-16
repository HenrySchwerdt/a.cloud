import createCache from '@emotion/cache'
import { cspNonce } from '../hooks/csp'

const LAYERED = /^@layer\s+[^{]*$/
const ORDER = '@layer theme, base, mui, components, utilities;'

export const emotionCache = createCache({ key: 'mui', nonce: cspNonce, prepend: true })

const insert = emotionCache.insert.bind(emotionCache)
let ordered = false

emotionCache.insert = (selector, serialized, sheet, shouldCache) => {
  const styles = LAYERED.test(serialized.styles) ? serialized.styles : `@layer mui {${serialized.styles}}`
  const first = ordered ? '' : ORDER
  ordered = true
  return insert(selector, { ...serialized, styles: first + styles }, sheet, shouldCache)
}
