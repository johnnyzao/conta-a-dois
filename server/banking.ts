import { createPrivateKey, randomBytes } from 'node:crypto'
import { readFile, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createServer } from 'node:https'
import { join } from 'node:path'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { z } from 'zod'
import { bankAccount, bankMonth } from '../src/banking-contract.ts'
import { BankError, connectionSchema, createBankClient, hash } from './enable-banking.ts'
import type { Connection } from './enable-banking.ts'

const appOrigin = 'http://127.0.0.1:5178'
const callbackOrigin = 'https://localhost:5179'
const apiPath = '/api/banking'
const callbackPath = '/banking/callback'
const redirectUrl = callbackOrigin + callbackPath
const cookieName = 'conta-a-dois-bank'
const tokenPattern = /^[A-Za-z0-9_-]{43}$/
const newToken = () => randomBytes(32).toString('base64url')
const setupMessage = 'A integração local com o Santander ainda não está configurada.'
const notices = new Map([
  [
    '/banking/privacy',
    {
      title: 'Privacidade da ligação ao Santander',
      text: 'A Conta a Dois consulta os movimentos que autorizares através do Enable Banking. A chave e a sessão ficam guardadas no teu perfil do Windows. Os movimentos que confirmas ficam no navegador e são incluídos se exportares um backup. Podes desligar a ligação nas Definições e gerir o consentimento no NetBanco.',
    },
  ],
  [
    '/banking/terms',
    {
      title: 'Utilização da ligação ao Santander',
      text: 'A ligação destina-se à organização pessoal das contas da casa. O consentimento permite consultar movimentos. Confirma cada movimento antes de o guardares como despesa ou de o associares a um pagamento. Podes retirar a autorização no NetBanco.',
    },
  ],
])
const httpHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}
type HttpHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void>
type BankClient = ReturnType<typeof createBankClient>
type Pending = { browser: string; bankName: string; expires: number }

function json(res: ServerResponse, status: number, data: object) {
  res.writeHead(status, { ...httpHeaders, 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

function browserToken(req: IncomingMessage) {
  const cookie = req.headers.cookie
    ?.split(';')
    .find((part) => part.trim().startsWith(cookieName + '='))
  const token = cookie?.trim().slice(cookieName.length + 1) ?? ''
  return tokenPattern.test(token) ? token : undefined
}

async function readJson(file: string): Promise<unknown> {
  const contents = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined
    throw error
  })
  return contents === undefined ? undefined : JSON.parse(contents)
}

const localDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format()

export function bankingHandlers(directory: string, applicationId: string, bank: BankClient) {
  const pending = new Map<string, Pending>()
  const busy = new Set<string>()
  const sessionPath = (token: string) => join(directory, 'sessions', hash([token]) + '.json')

  async function readConnection(token: string) {
    const saved = await readJson(sessionPath(token))
    if (saved === undefined) return undefined
    const connection = connectionSchema.parse(saved)
    return connection.applicationId === applicationId ? connection : undefined
  }

  async function saveConnection(token: string, connection: Connection) {
    const final = sessionPath(token)
    const temporary = final + '.' + newToken() + '.tmp'
    await mkdir(join(directory, 'sessions'), { recursive: true, mode: 0o700 })
    try {
      await writeFile(temporary, JSON.stringify(connection), { flag: 'wx', mode: 0o600 })
      await rename(temporary, final)
    } finally {
      await rm(temporary, { force: true })
    }
  }

  function removePending(browser: string) {
    for (const [state, value] of pending) {
      if (value.browser === browser || value.expires <= Date.now()) pending.delete(state)
    }
  }

  const handle: HttpHandler = async (req, res) => {
    const url = new URL(req.url ?? '/', appOrigin)
    const route = url.pathname.slice(apiPath.length)
    const token = browserToken(req)
    if (route === '/status' && req.method === 'GET') {
      const connection = token ? await readConnection(token) : undefined
      const expired = !!connection && Date.parse(connection.validUntil) <= Date.now()
      if (!connection || expired) {
        json(res, 200, { status: expired ? 'expired' : 'disconnected' })
        return
      }
      json(res, 200, {
        status: 'connected',
        validUntil: connection.validUntil,
        accounts: connection.accounts.map(({ id, label }) => ({ id, label })),
      })
      return
    }

    if (req.method !== 'POST' || !['/start', '/disconnect', '/movements'].includes(route)) {
      json(res, 404, { message: 'Pedido bancário desconhecido.' })
      return
    }

    const browser = token ?? newToken()
    if (busy.has(browser)) throw new BankError('Já tens um pedido bancário em curso.', 409)
    busy.add(browser)
    try {
      const connection = token ? await readConnection(token) : undefined
      const expired = !!connection && Date.parse(connection.validUntil) <= Date.now()
      if (route === '/start') {
        if (connection && !expired)
          throw new BankError('Já existe uma conta ligada a este navegador.', 409)
        removePending(browser)
        if (pending.size >= 20) throw new BankError('Há demasiadas autorizações em curso.', 429)
        const state = newToken()
        const { url: authorization, bankName } = await bank.start(redirectUrl, state)
        pending.set(state, { browser, bankName, expires: Date.now() + 10 * 60 * 1000 })
        res.setHeader(
          'Set-Cookie',
          `${cookieName}=${browser}; Path=${apiPath}; Max-Age=15552000; HttpOnly; SameSite=Strict`,
        )
        json(res, 200, { authorization })
        return
      }

      if (route === '/disconnect') {
        removePending(browser)
        if (connection) await bank.disconnect(connection.sessionId)
        await rm(sessionPath(browser), { force: true })
        res.setHeader(
          'Set-Cookie',
          `${cookieName}=; Path=${apiPath}; Max-Age=0; HttpOnly; SameSite=Strict`,
        )
        json(res, 200, { status: 'disconnected' })
        return
      }

      if (!connection || expired)
        throw new BankError('Liga o Santander para consultar os movimentos.', 410)
      const accountId = bankAccount.shape.id.safeParse(url.searchParams.get('account'))
      const month = bankMonth.safeParse(url.searchParams.get('month'))
      if (!accountId.success || !month.success)
        throw new BankError('Escolhe uma conta e um mês válidos.', 400)
      const account = connection.accounts.find(({ id }) => id === accountId.data)
      if (!account) throw new BankError('A conta selecionada não faz parte desta ligação.', 403)
      const from = month.data + '-01'
      const today = localDate()
      if (from > today) throw new BankError('Escolhe o mês atual ou um mês anterior.', 400)
      const [year, number] = month.data.split('-').map(Number)
      const last = new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10)
      try {
        json(res, 200, await bank.movements(account, from, last < today ? last : today))
      } catch (error) {
        if (error instanceof BankError && error.status === 410) {
          await saveConnection(browser, { ...connection, validUntil: new Date().toISOString() })
        }
        throw error
      }
    } finally {
      busy.delete(browser)
    }
  }

  const callback: HttpHandler = async (req, res) => {
    const url = new URL(req.url ?? '/', callbackOrigin)
    if (
      req.method !== 'GET' ||
      req.headers.host !== new URL(callbackOrigin).host ||
      url.origin !== callbackOrigin
    ) {
      json(res, 404, { message: 'Página indisponível.' })
      return
    }
    const notice = notices.get(url.pathname)
    if (notice) {
      res.writeHead(200, {
        ...httpHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      })
      res.end(
        `<!doctype html><html lang="pt-PT"><meta charset="utf-8"><title>${notice.title}</title><h1>${notice.title}</h1><p>${notice.text}</p></html>`,
      )
      return
    }
    if (url.pathname !== callbackPath) {
      json(res, 404, { message: 'Página indisponível.' })
      return
    }

    const finish = (result: 'success' | 'expired' | 'cancelled' | 'failed') => {
      res.writeHead(303, { ...httpHeaders, Location: `${appOrigin}/?santander=${result}#app/real` })
      res.end()
    }
    const state = url.searchParams.get('state') ?? ''
    const attempt = pending.get(state)
    pending.delete(state)
    if (!attempt || attempt.expires <= Date.now()) return finish('expired')
    if (url.searchParams.has('error')) return finish('cancelled')
    const code = url.searchParams.get('code')
    if (!code || code.length > 4096 || busy.has(attempt.browser)) return finish('failed')
    busy.add(attempt.browser)
    try {
      const connection = await bank.connect(code, attempt.bankName)
      await saveConnection(attempt.browser, connection)
      finish('success')
    } catch {
      finish('failed')
    } finally {
      busy.delete(attempt.browser)
    }
  }

  return { handle, callback }
}

const localConfig = z.object({ applicationId: z.uuid(), tlsPassphrase: z.string().min(16) })

export function localBanking(): Plugin {
  async function configure(server: ViteDevServer | PreviewServer) {
    let handlers: ReturnType<typeof bankingHandlers> | undefined
    try {
      const directory =
        process.env.CONTA_A_DOIS_BANKING_DIR ||
        (process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'ContaADois', 'Banking'))
      const raw = directory ? await readJson(join(directory, 'config.json')) : undefined
      if (directory && raw !== undefined) {
        const config = localConfig.parse(raw)
        const privateKey = createPrivateKey(await readFile(join(directory, 'enable-banking.pem')))
        const pfx = await readFile(join(directory, 'localhost.pfx'))
        const enabled = bankingHandlers(
          directory,
          config.applicationId,
          createBankClient(config.applicationId, privateKey),
        )
        const callbackServer = createServer(
          { pfx, passphrase: config.tlsPassphrase, minVersion: 'TLSv1.2' },
          (req, res) => {
            void enabled
              .callback(req, res)
              .catch(() => json(res, 500, { message: 'Retorno bancário indisponível.' }))
          },
        )
        await new Promise<void>((resolve, reject) => {
          callbackServer.once('error', reject)
          callbackServer.listen(5179, 'localhost', resolve)
        })
        server.httpServer?.once('close', () => callbackServer.close())
        handlers = enabled
      }
    } catch {
      server.config.logger.warn(
        '[Santander] Configuração local indisponível. Verifica a instalação e a porta 5179.',
      )
    }

    server.middlewares.use((req, res, next) => {
      const url = new URL(req.url ?? '/', appOrigin)
      if (!url.pathname.startsWith(apiPath + '/')) return next()
      if (
        url.origin !== appOrigin ||
        req.headers.host !== new URL(appOrigin).host ||
        req.socket.localAddress !== '127.0.0.1' ||
        req.socket.remoteAddress !== '127.0.0.1' ||
        req.headers['sec-fetch-site'] !== 'same-origin' ||
        req.headers['x-conta-a-dois'] !== 'banking' ||
        (req.method === 'POST' && req.headers.origin !== appOrigin)
      ) {
        json(res, 403, { message: 'Este pedido só está disponível na Conta a Dois local.' })
        return
      }
      if (!handlers) {
        if (req.method === 'GET' && url.pathname === apiPath + '/status')
          json(res, 200, { status: 'setup' })
        else json(res, 503, { message: setupMessage })
        return
      }
      void handlers.handle(req, res).catch((error: unknown) => {
        if (error instanceof BankError) json(res, error.status, { message: error.message })
        else
          json(res, 500, {
            message: 'Não foi possível concluir o pedido bancário neste computador.',
          })
      })
    })
  }
  return {
    name: 'conta-a-dois-local-banking',
    configureServer: configure,
    configurePreviewServer: configure,
  }
}
