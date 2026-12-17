import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const binary = process.env.ACLOUD_BIN ?? resolve(root, '../target/debug/acloud')
const port = process.env.E2E_PORT ?? '4020'
const host = process.env.E2E_HOST ?? 'localhost'
const database = process.env.E2E_DB ?? 'acloud_e2e'
const admin = process.env.E2E_DB_ADMIN ?? 'postgres://acloud@127.0.0.1:5499/postgres'

function psql(sql: string): void {
  const result = spawnSync('psql', [admin, '-v', 'ON_ERROR_STOP=1', '-c', sql], { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(result.stderr)
}

export function prepareDirectory(): string {
  const work = mkdtempSync(join(tmpdir(), 'acloud-e2e-'))
  mkdirSync(join(work, 'data'))
  cpSync(join(root, 'public'), join(work, 'public'), { recursive: true })
  cpSync(join(root, 'resources', 'views'), join(work, 'resources', 'views'), { recursive: true })
  return work
}

export function startServer(): { child: ChildProcess; work: string } {
  if (!existsSync(binary)) throw new Error(`binary not found: ${binary}`)
  psql(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`)
  psql(`CREATE DATABASE ${database}`)
  const work = prepareDirectory()
  const env = {
    ...process.env,
    DATABASE_URL: process.env.E2E_DATABASE_URL?.replace('{db}', database) ?? `postgres://acloud@127.0.0.1:5499/${database}`,
    DATA_DIR: join(work, 'data'),
    APP_URL: `http://${host}:${port}`,
    SERVER_HOST: '127.0.0.1',
    SERVER_PORT: port,
  }
  const migrated = spawnSync(binary, ['migrate', '--force'], { cwd: work, env, encoding: 'utf8' })
  if (migrated.status !== 0) throw new Error(`migrate failed: ${migrated.stdout}${migrated.stderr}`)
  const child = spawn(binary, ['serve'], { cwd: work, env, stdio: 'inherit' })
  return { child, work }
}

export function stopServer(server: { child: ChildProcess; work: string }): void {
  server.child.kill('SIGTERM')
  rmSync(server.work, { recursive: true, force: true })
}

if (import.meta.main) {
  const server = startServer()
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
      stopServer(server)
      process.exit(0)
    })
  }
}
