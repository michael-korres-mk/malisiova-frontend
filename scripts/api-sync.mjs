// Copies the API contract from the backend (spec-first, ADR-0007) and regenerates src/api/v1.d.ts from it.
// Usage: npm run api:sync -- <path to malisiova-backend>   (or set MALISIOVA_BACKEND; default: ../malisiova-backend)
import { copyFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execSync } from 'node:child_process'

const backend = resolve(process.argv[2] ?? process.env.MALISIOVA_BACKEND ?? '../malisiova-backend')
const source = join(backend, 'src', 'main', 'resources', 'openapi', 'v1.yaml')
if (!existsSync(source)) {
  console.error(`No spec at ${source}. Pass the backend folder: npm run api:sync -- <path to malisiova-backend>`)
  process.exit(1)
}
copyFileSync(source, 'openapi/v1.yaml')
console.log(`Copied ${source} → openapi/v1.yaml`)
execSync('npm run -s api:types', { stdio: 'inherit' })
