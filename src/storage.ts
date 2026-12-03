import { validateState } from './domain'
import type { State } from './domain'
export type Space = 'real' | 'demo'
export const storageKey = (space: Space) => `conta-a-dois:v1:${space}`

type NativeReply = { value: string | null; error?: string }
export type ExportResult = 'requested' | 'saved' | 'canceled'
type NativeExport = {
  id: string
  resolve: (result: ExportResult) => void
  reject: (error: Error) => void
}
type NativeWindow = Window & {
  ContaADoisNative?: { postMessage(message: string): void }
  ContaADoisStorage?: { postMessage(message: string): void }
  contaADoisStorageReply?: (id: string, reply: NativeReply) => void
  contaADoisExportReply?: (id: string, reply: NativeReply) => void
}
const host = typeof window === 'undefined' ? undefined : (window as NativeWindow)
export const nativeStorage = !!(host?.ContaADoisStorage || host?.ContaADoisNative)
const pending = new Map<string, (reply: NativeReply) => void>()
let pendingExport: NativeExport | undefined
if (host?.ContaADoisStorage) {
  host.contaADoisStorageReply = (id, reply) => pending.get(id)?.(reply)
}
if (host?.ContaADoisNative) {
  host.contaADoisExportReply = (id, reply) => {
    const active = pendingExport
    if (active?.id !== id) return
    pendingExport = undefined
    if (reply.error) active.reject(new Error(reply.error))
    else active.resolve(reply.value === 'saved' ? 'saved' : 'canceled')
  }
}

function requestStorage(operation: string, fields = {}): Promise<string | null> {
  const bridge = host?.ContaADoisStorage
  if (!bridge) return Promise.reject(new Error('A base de dados local não está disponível.'))
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID()
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error('A base de dados local não respondeu.'))
    }, 20000)
    pending.set(id, (reply) => {
      clearTimeout(timer)
      pending.delete(id)
      if (reply.error) reject(new Error(reply.error))
      else resolve(reply.value)
    })
    try {
      bridge.postMessage(JSON.stringify({ id, operation, ...fields }))
    } catch (error) {
      clearTimeout(timer)
      pending.delete(id)
      reject(error)
    }
  })
}

export async function openStorage(): Promise<boolean> {
  if (!nativeStorage) return !!localStorage.getItem(storageKey('real'))
  const legacyKey = storageKey('real')
  const value = await requestStorage('open', { legacy: localStorage.getItem(legacyKey) })
  localStorage.removeItem(legacyKey)
  return value !== null
}

export async function readSnapshot(space: Space): Promise<string | null> {
  if (nativeStorage) {
    if (space !== 'real') throw new Error('Abre a vossa casa para continuar.')
    return requestStorage('read')
  }
  return localStorage.getItem(storageKey(space))
}

export async function readState(space: Space): Promise<State | null> {
  const data = await readSnapshot(space)
  return data ? validateState(JSON.parse(data)) : null
}
export async function saveState(space: Space, state: State, expectedRevision: number | null) {
  const next = validateState({ ...state, revision: (expectedRevision ?? -1) + 1 })
  const snapshot = JSON.stringify(next)
  if (nativeStorage) {
    if (space !== 'real') throw new Error('Abre a vossa casa para continuar.')
    await requestStorage('write', { snapshot, expectedRevision })
    return next
  }
  const data = localStorage.getItem(storageKey(space))
  if ((data ? validateState(JSON.parse(data)).revision : null) !== expectedRevision)
    throw new Error(
      'Os dados mudaram noutra janela. Recarrega esta página antes de continuar para preservar as alterações.',
    )
  try {
    localStorage.setItem(storageKey(space), snapshot)
  } catch {
    throw new Error(
      'Não foi possível guardar neste navegador. Verifica o espaço de armazenamento e exporta uma cópia dos dados atuais.',
    )
  }
  return next
}
export async function downloadFile(
  name: string,
  contents: string,
  type: string,
): Promise<ExportResult> {
  const native = host?.ContaADoisNative
  if (native) {
    if (pendingExport) throw new Error('Já está uma exportação em curso.')
    return new Promise((resolve, reject) => {
      const id = crypto.randomUUID()
      pendingExport = { id, resolve, reject }
      try {
        native.postMessage(JSON.stringify({ id, name, contents, type }))
      } catch (error) {
        pendingExport = undefined
        reject(error)
      }
    })
  }
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  try {
    a.click()
    return 'requested'
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
