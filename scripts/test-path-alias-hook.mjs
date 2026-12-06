import { existsSync } from 'node:fs'
import { resolve as pathResolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = pathResolve(dirname(fileURLToPath(import.meta.url)), '..')

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const rel = specifier.slice(2)
    const candidates = [
      pathResolve(root, rel),
      pathResolve(root, `${rel}.ts`),
      pathResolve(root, `${rel}.tsx`),
      pathResolve(root, rel, 'index.ts'),
    ]
    for (const abs of candidates) {
      if (existsSync(abs)) {
        return nextResolve(pathToFileURL(abs).href, context)
      }
    }
  }
  return nextResolve(specifier, context)
}