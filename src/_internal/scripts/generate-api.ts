import { createClient } from '@hey-api/openapi-ts'
import { parse } from 'yaml'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const API_ROOT = resolve(__dirname, '../../../../api')

type JsonObject = Record<string, unknown>

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function loadYaml(filePath: string): JsonObject {
  return parse(readFileSync(filePath, 'utf8')) as JsonObject
}

function deepMerge(target: JsonObject, source: JsonObject): JsonObject {
  const out: JsonObject = { ...target }
  for (const key of Object.keys(source)) {
    const sourceVal = source[key]
    const targetVal = target[key]
    out[key] = isJsonObject(sourceVal) && isJsonObject(targetVal) ? deepMerge(targetVal, sourceVal) : sourceVal
  }
  return out
}

// Load a spec and recursively merge any x-include files into it.
// The URL prefix is applied once at the call site, not during recursion.
function loadWithIncludes(yamlPath: string): JsonObject {
  const spec = loadYaml(yamlPath)
  const includes = (spec['x-include'] as string[] | undefined) ?? []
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
    if (included.paths)
      result.paths = { ...((result.paths as JsonObject | undefined) ?? {}), ...(included.paths as JsonObject) }
    if (included.components)
      result.components = deepMerge(
        (result.components as JsonObject | undefined) ?? {},
        included.components as JsonObject
      )
  }

  return result
}

function loadApiSpec(): JsonObject {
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
