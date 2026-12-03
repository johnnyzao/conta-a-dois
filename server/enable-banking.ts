import { createHash, sign } from 'node:crypto'
import type { KeyObject } from 'node:crypto'
import { z } from 'zod'
import { bankMovement } from '../src/banking-contract.ts'
import type { BankMovement } from '../src/banking-contract.ts'

const apiOrigin = 'https://api.enablebanking.com'
const authOrigin = 'https://auth.enablebanking.com'
const days = (value: number) => value * 86400
export const hash = (parts: string[]) =>
  createHash('sha256').update(JSON.stringify(parts)).digest('hex')

const bank = z.object({
  name: z.string(),
  country: z.string(),
  bic: z.string().nullish(),
  psu_types: z.array(z.string()),
  maximum_consent_validity: z.number().positive(),
})
const account = z.object({
  uid: z.uuid(),
  identification_hash: z.string().min(1),
  account_id: z.object({ iban: z.string().nullish() }).nullish(),
})
const providerSession = z.object({
  session_id: z.uuid(),
  accounts: z.array(account),
  aspsp: z.object({ country: z.string(), name: z.string() }),
  access: z.object({ valid_until: z.iso.datetime({ offset: true }) }),
})
const transaction = z.object({
  entry_reference: z.string().nullish(),
  status: z.string(),
  credit_debit_indicator: z.string(),
  transaction_amount: z.object({ amount: z.string().max(24), currency: z.string() }),
  booking_date: z.iso.date().nullish(),
  transaction_date: z.iso.date().nullish(),
  value_date: z.iso.date().nullish(),
  creditor: z.object({ name: z.string().nullish() }).nullish(),
  remittance_information: z.array(z.string()).nullish(),
  bank_transaction_code: z.object({ description: z.string().nullish() }).nullish(),
})
const transactionPage = z.object({
  transactions: z.array(z.unknown()).max(5000),
  continuation_key: z.string().max(4096).nullish(),
})
const authorization = z.object({ url: z.url() })
const errorBody = z.object({ error: z.string().optional() })

export const connectionSchema = z.object({
  applicationId: z.uuid(),
  sessionId: z.uuid(),
  validUntil: z.iso.datetime({ offset: true }),
  accounts: z.array(
    z.object({ uid: z.uuid(), id: z.string().regex(/^[a-f0-9]{64}$/), label: z.string().max(32) }),
  ),
})
export type Connection = z.infer<typeof connectionSchema>

const disconnectedCodes = new Set([
  'EXPIRED_SESSION',
  'REVOKED_SESSION',
  'CLOSED_SESSION',
  'SESSION_DOES_NOT_EXIST',
])
export class BankError extends Error {
  readonly status: number

  constructor(message: string, status = 502) {
    super(message)
    this.status = status
  }
}

export function createBankClient(
  applicationId: string,
  privateKey: KeyObject,
  request: typeof fetch = fetch,
) {
  async function api<T>(
    path: string,
    schema: z.ZodType<T>,
    method: 'GET' | 'POST' | 'DELETE' = 'GET',
    body?: object,
  ): Promise<T> {
    const iat = Math.floor(Date.now() / 1000)
    const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const unsigned = [
      b64({ alg: 'RS256', typ: 'JWT', kid: applicationId }),
      b64({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat, exp: iat + 300 }),
    ].join('.')
    const jwt = `${unsigned}.${sign('RSA-SHA256', Buffer.from(unsigned), privateKey).toString('base64url')}`
    let response: Response
    try {
      response = await request(new URL(path, apiOrigin), {
        method,
        headers: {
          authorization: `Bearer ${jwt}`,
          accept: 'application/json',
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
      })
    } catch {
      throw new BankError('Não foi possível contactar o Enable Banking. Tenta novamente.')
    }
    const data: unknown = await response.json().catch(() => undefined)
    if (!response.ok) {
      const error = errorBody.safeParse(data).data?.error
      if (error && disconnectedCodes.has(error))
        throw new BankError('A autorização terminou. Liga novamente o Santander.', 410)
      if (error === 'REDIRECT_URI_NOT_ALLOWED')
        throw new BankError('Confirma o endereço de retorno no painel do Enable Banking.')
      if (error === 'NO_ACCOUNTS_ADDED')
        throw new BankError('Associa a tua conta no painel do Enable Banking primeiro.')
      if (response.status === 429 || error === 'ASPSP_RATE_LIMIT_EXCEEDED')
        throw new BankError('Foi atingido o limite de consultas ao banco. Tenta mais tarde.', 429)
      throw new BankError('O Santander ou o Enable Banking não concluiu o pedido. Tenta novamente.')
    }
    const parsed = schema.safeParse(data)
    if (!parsed.success) throw new BankError('A resposta do Enable Banking não pôde ser lida.')
    return parsed.data
  }

  return {
    async start(redirectUrl: string, state: string) {
      const { aspsps } = await api(
        '/aspsps?country=PT&service=AIS',
        z.object({ aspsps: z.array(bank) }),
      )
      const candidates = aspsps.filter(
        (item) => item.country === 'PT' && item.psu_types.includes('personal'),
      )
      const santander =
        candidates.find(
          (item) => /^TOTAPTPL/i.test(item.bic ?? '') || /santander.*totta/i.test(item.name),
        ) ?? candidates.find((item) => /^(banco )?santander( portugal)?$/i.test(item.name))
      if (!santander)
        throw new BankError('O Santander Portugal não está disponível nesta aplicação.')

      const seconds = Math.min(days(90), santander.maximum_consent_validity)
      const { url } = await api('/auth', authorization, 'POST', {
        aspsp: { name: santander.name, country: santander.country },
        psu_type: 'personal',
        language: 'pt',
        access: { valid_until: new Date(Date.now() + seconds * 1000).toISOString() },
        redirect_url: redirectUrl,
        state,
      })
      const target = new URL(url)
      if (
        target.origin !== authOrigin ||
        !target.pathname.startsWith('/ais/') ||
        target.username ||
        target.password
      )
        throw new BankError('O endereço de autorização recebido não é válido.')
      return { url, bankName: santander.name }
    },

    async connect(code: string, bankName: string): Promise<Connection> {
      const session = await api('/sessions', providerSession, 'POST', { code })
      if (
        session.aspsp.country !== 'PT' ||
        session.aspsp.name !== bankName ||
        !session.accounts.length
      )
        throw new BankError('A autorização não devolveu uma conta Santander associada.')
      return {
        applicationId,
        sessionId: session.session_id,
        validUntil: session.access.valid_until,
        accounts: session.accounts.map((item, index) => ({
          uid: item.uid,
          id: hash(['enable-banking', 'PT', item.identification_hash]),
          label: item.account_id?.iban
            ? `Conta •••• ${item.account_id.iban.slice(-4)}`
            : `Conta Santander ${index + 1}`,
        })),
      }
    },

    async disconnect(sessionId: string) {
      try {
        await api(`/sessions/${sessionId}`, z.unknown(), 'DELETE')
      } catch (error) {
        if (!(error instanceof BankError && error.status === 410)) throw error
      }
    },

    async movements(account: Connection['accounts'][number], dateFrom: string, dateTo: string) {
      const results = new Map<string, BankMovement>()
      const occurrences = new Map<string, number>()
      const visited = new Set<string>()
      const query = new URLSearchParams({
        date_from: dateFrom,
        date_to: dateTo,
        transaction_status: 'BOOK',
      })
      let skipped = 0
      for (let page = 0; page < 20; page++) {
        const response = await api(
          `/accounts/${account.uid}/transactions?${query}`,
          transactionPage,
        )
        for (const raw of response.transactions) {
          const item = transaction.safeParse(raw).data
          if (!item) {
            skipped++
            continue
          }
          if (item.status !== 'BOOK' || item.credit_debit_indicator !== 'DBIT') continue
          const date = item.booking_date ?? item.transaction_date ?? item.value_date
          if (date && (date < dateFrom || date > dateTo)) continue
          const amount = item.transaction_amount
          const parts = /^-?(\d+)(?:\.(\d{1,2})0*)?$/.exec(amount.amount)
          if (!date || amount.currency !== 'EUR' || !parts) {
            skipped++
            continue
          }
          const cents = Number(parts[1]) * 100 + Number((parts[2] ?? '').padEnd(2, '0'))
          if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 10_000_000_000) {
            skipped++
            continue
          }
          const description =
            item.remittance_information
              ?.filter((line) => line.trim())
              .join(' · ')
              .trim() ||
            item.creditor?.name?.trim() ||
            item.bank_transaction_code?.description?.trim() ||
            'Movimento Santander'
          const reference = item.entry_reference?.trim()
          const fingerprint = hash([account.id, date, String(cents), description])
          const occurrence = (occurrences.get(fingerprint) ?? 0) + 1
          if (!reference) occurrences.set(fingerprint, occurrence)
          const identifier = reference
            ? hash([account.id, 'entry', reference])
            : hash([fingerprint, String(occurrence)])
          const movement = bankMovement.parse({
            reference: `santander:${identifier}`,
            date,
            amount: cents,
            description: description.replace(/\s+/gu, ' ').slice(0, 120),
          })
          results.set(movement.reference, movement)
        }
        const next = response.continuation_key
        if (!next)
          return {
            movements: [...results.values()].sort((a, b) => b.date.localeCompare(a.date)),
            skipped,
          }
        if (visited.has(next)) break
        visited.add(next)
        query.set('continuation_key', next)
      }
      throw new BankError('O banco não devolveu todos os movimentos deste período.')
    },
  }
}
