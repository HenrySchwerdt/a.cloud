import { buildMenu, shortcutIndex, type MenuTab } from './commands'
import { discardModule, openBackend } from './loader'
import type { CommandDescriptor, CommittedOp, EngineBackend, EngineKind, EngineState, HistoryMode, Outcome, Raster, TileQuery, ViewInfo } from './types'

type Listener = () => void

function parse<T>(text: string): T {
  const value: T = JSON.parse(text)
  return value
}

export type Origin = 'local' | 'remote'

export type RunHook = (command: string, params: unknown, outcome: Outcome) => void

export class EngineSession {
  private listeners = new Set<Listener>()
  private commandList: CommandDescriptor[] = []
  private shortcuts = new Map<string, string>()
  private viewCache: ViewInfo | null = null
  private stateCache: EngineState
  private tiles = new Map<string, Raster>()
  private commandsAt = -1
  private lastOutcome: Outcome | null = null
  private dirty: number | null = null
  onRun: RunHook | null = null
  prepare: ((command: string, params: unknown) => unknown) | null = null
  version = 0

  private log: { command: string; params: unknown }[] = []
  crashed = false
  private source: { name: string; bytes: Uint8Array; fonts: readonly Uint8Array[] } | null = null

  private constructor(private backend: EngineBackend, readonly kind: EngineKind) {
    this.stateCache = parse<EngineState>(backend.state())
  }

  static async open(kind: EngineKind, name: string, bytes: Uint8Array, fonts: readonly Uint8Array[] = []): Promise<EngineSession> {
    const session = new EngineSession(await openBackend(kind, name, bytes, fonts), kind)
    session.source = { name, bytes, fonts }
    return session
  }

  static fromBackend(backend: EngineBackend, kind: EngineKind): EngineSession {
    return new EngineSession(backend, kind)
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getVersion = (): number => this.version

  commands = (): readonly CommandDescriptor[] => {
    if (this.commandsAt !== this.version) this.refreshCommands()
    return this.commandList
  }

  menu(tabs: readonly string[]): MenuTab[] {
    return buildMenu(this.commandList, tabs)
  }

  commandForShortcut(shortcut: string): string | undefined {
    this.commands()
    return this.shortcuts.get(shortcut)
  }

  state = (): EngineState => {
    return this.stateCache
  }

  outcome(): Outcome | null {
    return this.lastOutcome
  }

  view = (): ViewInfo => {
    this.viewCache ??= parse<ViewInfo>(this.backend.view('{}'))
    return this.viewCache
  }

  window = <T,>(query: unknown): T => parse<T>(this.backend.view(JSON.stringify(query)))

  tile(query: TileQuery): Raster {
    const key = `${this.stateCache.revision}:${query.page}:${query.x}:${query.y}:${query.w}:${query.h}:${query.scale}`
    const known = this.tiles.get(key)
    if (known) return known
    const raw = this.backend.tile(JSON.stringify(query))
    const rgba = new Uint8ClampedArray(raw.rgba)
    const raster = { width: raw.width, height: raw.height, rgba }
    const oldest = this.tiles.keys().next()
    if (this.tiles.size > 64 && !oldest.done) this.tiles.delete(oldest.value)
    this.tiles.set(key, raster)
    return raster
  }

  run = (command: string, wanted: unknown = {}, origin: Origin = 'local'): boolean => {
    const params = origin === 'local' && this.prepare ? this.prepare(command, wanted) : wanted
    try {
      this.apply(parse<Outcome>(this.backend.run(command, JSON.stringify(params))))
      if (this.lastOutcome?.changed) this.log.push({ command, params })
      if (origin === 'local' && this.lastOutcome) this.onRun?.(command, params, this.lastOutcome)
      return true
    } catch (cause) {
      this.crashed ||= cause instanceof WebAssembly.RuntimeError
      return false
    }
  }

  query(id: string, params: unknown = {}): unknown {
    try {
      return parse<Outcome>(this.backend.run(id, JSON.stringify(params))).result
    } catch {
      return null
    }
  }

  takeDirty(): number | null {
    const taken = this.dirty
    this.dirty = null
    return taken
  }

  runRemote = (command: string, params: unknown = {}): boolean => {
    try {
      this.apply(parse<Outcome>(this.backend.runRemote(command, JSON.stringify(params))))
      return true
    } catch (cause) {
      this.crashed ||= cause instanceof WebAssembly.RuntimeError
      return false
    }
  }

  applyCommitted(op: CommittedOp): boolean {
    try {
      this.apply(parse<Outcome>(this.backend.applyCommitted(JSON.stringify(op))))
      return true
    } catch (cause) {
      this.crashed ||= cause instanceof WebAssembly.RuntimeError
      return false
    }
  }

  anchoredParams(params: unknown): unknown {
    return JSON.parse(this.backend.anchoredParams(JSON.stringify(params)))
  }

  setHistoryMode(mode: HistoryMode): void {
    this.backend.setHistoryMode(mode)
  }

  setAuthor(author: string): void {
    this.backend.setAuthor(author)
  }

  setAutocorrect(on: boolean): void {
    this.backend.setAutocorrect(on)
  }

  undo = (): void => {
    this.apply(parse<Outcome>(this.backend.undo()))
  }

  redo = (): void => {
    this.apply(parse<Outcome>(this.backend.redo()))
  }

  historyDepth = (): number => this.stateCache.undoDepth

  async recover(): Promise<void> {
    if (!this.source) throw new Error('This session cannot be reopened')
    const replay = this.log
    discardModule()
    this.backend = await openBackend(this.kind, this.source.name, this.source.bytes, this.source.fonts)
    this.log = []
    this.crashed = false
    for (const step of replay) this.run(step.command, step.params, 'remote')
    this.tiles.clear()
    this.viewCache = null
    this.refreshState()
    this.version += 1
    for (const listener of this.listeners) listener()
  }

  save(format: string): Uint8Array<ArrayBuffer> {
    const bytes = Uint8Array.from(this.backend.save(format))
    this.refreshState()
    return bytes
  }

  private apply(outcome: Outcome): void {
    this.lastOutcome = outcome
    this.viewCache = null
    if (outcome.changed) {
      this.tiles.clear()
      this.dirty = Math.min(this.dirty ?? Number.MAX_SAFE_INTEGER, outcome.dirtyFromPage ?? 0)
    }
    this.refreshState()
    this.version += 1
    for (const listener of this.listeners) listener()
  }

  private refreshState(): void {
    this.stateCache = parse<EngineState>(this.backend.state())
  }

  private refreshCommands(): void {
    this.commandsAt = this.version
    this.commandList = parse<CommandDescriptor[]>(this.backend.commands())
    this.shortcuts = shortcutIndex(this.commandList)
  }
}
