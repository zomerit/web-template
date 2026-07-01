import { createClient } from '@hey-api/openapi-ts'
import { parse } from 'yaml'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const API_ROOT = resolve(__dirname, '../../../../api')

function loadYaml(filePath: string): any {
  return parse(readFileSync(filePath, 'utf8'))
}

function deepMerge(target: any, source: any): any {
  const out = { ...target }
  for (const key of Object.keys(source)) {
    out[key] =
      typeof source[key] === 'object' &&
      source[key] !== null &&
      !Array.isArray(source[key]) &&
      typeof target[key] === 'object' &&
      target[key] !== null &&
      !Array.isArray(target[key])
        ? deepMerge(target[key], source[key])
        : source[key]
  }
  return out
}

// Load a spec and recursively merge any x-include files into it.
// The URL prefix is applied once at the call site, not during recursion.
function loadWithIncludes(yamlPath: string): any {
  const spec = loadYaml(yamlPath)
  const includes: string[] = spec['x-include'] ?? []
  const baseDir = dirname(yamlPath)

  const result = { ...spec }
  delete result['x-include']

  for (const inc of includes) {
    const absPath = isAbsolute(inc) ? inc : resolve(baseDir, inc)
    if (!existsSync(absPath)) {
      console.warn(`  ⚠  x-include not found: ${absPath}`)
      continue
    }
    const included = loadWithIncludes(absPath)
    if (included.paths) result.paths = { ...(result.paths ?? {}), ...included.paths }
    if (included.components) result.components = deepMerge(result.components ?? {}, included.components)
  }

  return result
}

function loadApiSpec(): any {
  return loadWithIncludes(resolve(API_ROOT, 'openapi.yaml'))
}

const WEB_ROOT = resolve(__dirname, '../../..')

createClient({
  input: {
    path: loadApiSpec(),
  },
  output: {
    path: resolve(WEB_ROOT, 'src/generated'),
    postProcess: ['prettier'],
  },
  plugins: [
    '@hey-api/typescript',
    {
      name: '@hey-api/sdk',
      operations: {
        nesting: (op: { operationId?: string; id: string }) => {
          const raw = op.operationId ?? op.id
          return [raw.split('/').pop()!]
        },
        methodName: { name: 'api{{name}}', casing: 'camelCase' },
      },
    },
    {
      name: '@hey-api/client-fetch',
      bundle: false,
    },
  ],
}).catch((err: unknown) => {
  console.error(err)
  process.exit(1)
})
