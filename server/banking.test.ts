import assert from 'node:assert/strict'
import { generateKeyPairSync, verify } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { bankingHandlers } from './banking.ts'
import { BankError, createBankClient } from './enable-banking.ts'

test('consentimento de leitura, isolamento, paginação e desligar com Enable Banking simulado', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'conta-a-dois-bank-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const applicationId = '09eda284-5b0b-4b6d-ac24-bedf44d3c320'
  const sessionId = '16317fba-25a4-4b4b-b36f-07993046b0ad'
  const uid = '9c38152b-14ce-4840-a741-74d5397105a1'
  const bankName = 'Banco Santander Totta'
  const date = '2025-10-07'
  const debit = {
    status: 'BOOK',
    credit_debit_indicator: 'DBIT',
    booking_date: date,
    transaction_amount: { amount: '-23.5600', currency: 'EUR' },
    remittance_information: ['Mercearia'],
  }
  const calls: string[] = []
  let state: string | undefined
  const provider: typeof fetch = async (input, init) => {
    const url = new URL(input.toString())
    calls.push(`${init?.method} ${url.pathname}`)
    assert.equal(url.origin, 'https://api.enablebanking.com')
    assert.equal(init?.redirect, 'error')
    const [header, payload, signature] = new Headers(init?.headers)
      .get('authorization')!
      .replace('Bearer ', '')
      .split('.')
    assert.ok(
      verify(
        'RSA-SHA256',
        Buffer.from(header + '.' + payload),
        publicKey,
        Buffer.from(signature, 'base64url'),
      ),
    )
    assert.equal(JSON.parse(Buffer.from(header, 'base64url').toString()).kid, applicationId)
    if (url.pathname === '/aspsps') {
      assert.equal(url.searchParams.get('service'), 'AIS')
      return Response.json({
        aspsps: [
          {
            name: bankName,
            country: 'PT',
            bic: 'TOTAPTPL',
            psu_types: ['personal'],
            maximum_consent_validity: 7776000,
          },
        ],
      })
    }
    if (url.pathname === '/auth') {
      const body = JSON.parse(init?.body as string)
      state = body.state
      assert.equal(body.redirect_url, 'https://localhost:5179/banking/callback')
      assert.equal(body.psu_type, 'personal')
      return Response.json({ url: 'https://auth.enablebanking.com/ais/start?sessionid=mock' })
    }
    if (url.pathname === '/sessions') {
      assert.deepEqual(JSON.parse(init?.body as string), { code: 'fake-approved' })
      return Response.json({
        session_id: sessionId,
        aspsp: { country: 'PT', name: bankName },
        access: { valid_until: new Date(Date.now() + 86_400_000).toISOString() },
        accounts: [
          { uid, identification_hash: 'fake-account-hash', account_id: { iban: 'PT123456789' } },
        ],
      })
    }
    if (url.pathname === `/accounts/${uid}/transactions`) {
      assert.equal(url.searchParams.get('date_from'), '2025-10-01')
      assert.equal(url.searchParams.get('date_to'), '2025-10-31')
      assert.equal(url.searchParams.get('transaction_status'), 'BOOK')
      const stable = { ...debit, entry_reference: 'one-stable-reference' }
      if (url.searchParams.has('continuation_key')) {
        assert.equal(url.searchParams.get('continuation_key'), 'page-2')
        return Response.json({ transactions: [stable, debit] })
      }
      return Response.json({
        transactions: [
          stable,
          debit,
          { ...debit, status: 'PDNG' },
          { ...debit, credit_debit_indicator: 'CRDT' },
          {},
        ],
        continuation_key: 'page-2',
      })
    }
    assert.equal(url.pathname, `/sessions/${sessionId}`)
    assert.equal(init?.method, 'DELETE')
    return Response.json({ message: 'OK' })
  }

  const client = createBankClient(applicationId, privateKey, provider)
  let handlers = bankingHandlers(dir, applicationId, client)
  const httpServer = createServer((req, res) => {
    void (req.url?.startsWith('/banking/') ? handlers.callback : handlers.handle)(
      req,
      res,
    ).catch((error: unknown) => {
      res.writeHead(error instanceof BankError ? error.status : 500)
      res.end()
    })
  })
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve))
  const address = httpServer.address()
  assert.ok(address && typeof address !== 'string')
  t.after(() => new Promise<void>((resolve) => httpServer.close(() => resolve())))

  function call(path: string, method = 'GET', cookie?: string) {
    return new Promise<{
      status: number
      headers: import('node:http').IncomingHttpHeaders
      body: string
    }>((resolve, reject) => {
      const req = request(
        {
          hostname: '127.0.0.1',
          port: address.port,
          path,
          method,
          headers: { host: 'localhost:5179', ...(cookie ? { cookie } : {}) },
        },
        (response) => {
          let body = ''
          response.setEncoding('utf8').on('data', (part: string) => {
            body += part
          })
          response.on('end', () =>
            resolve({ status: response.statusCode!, headers: response.headers, body }),
          )
        },
      )
      req.on('error', reject)
      req.end()
    })
  }

  assert.match((await call('/banking/privacy')).body, /Privacidade da ligação ao Santander/)
  assert.match((await call('/banking/terms')).body, /Utilização da ligação ao Santander/)
  const started = await call('/api/banking/start', 'POST')
  assert.equal(started.status, 200)
  const issued = started.headers['set-cookie']![0]
  assert.match(issued, /HttpOnly; SameSite=Strict/)
  const cookie = issued.split(';')[0]
  assert.ok(state)

  const callback = '/banking/callback?code=fake-approved&state='
  assert.match((await call(callback + 'wrong-state')).headers.location!, /santander=expired/)
  assert.match((await call(callback + state)).headers.location!, /santander=success#app\/real$/)
  assert.match((await call(callback + state)).headers.location!, /santander=expired/)
  assert.equal(calls.filter((item) => item === 'POST /sessions').length, 1)
  handlers = bankingHandlers(dir, applicationId, client)

  const status = await call('/api/banking/status', 'GET', cookie)
  assert.equal(JSON.parse(status.body).status, 'connected')
  assert.doesNotMatch(status.body, /PT123456789|fake-account-hash/)
  assert.ok(!status.body.includes(sessionId) && !status.body.includes(uid))
  assert.equal(JSON.parse((await call('/api/banking/status')).body).status, 'disconnected')
  const account = JSON.parse(status.body).accounts[0].id
  const movements = `/api/banking/movements?account=${account}&month=2025-10`
  assert.equal((await call(movements, 'POST')).status, 410)
  assert.equal((await call(movements.replace(account, 'e'.repeat(64)), 'POST', cookie)).status, 403)
  const result = JSON.parse((await call(movements, 'POST', cookie)).body)
  assert.equal(result.skipped, 1)
  assert.deepEqual(
    result.movements.map(({ amount }: { amount: number }) => amount),
    [2356, 2356, 2356],
  )
  assert.equal(
    new Set(result.movements.map(({ reference }: { reference: string }) => reference)).size,
    3,
  )
  assert.deepEqual(JSON.parse((await call(movements, 'POST', cookie)).body), result)
  assert.equal((await call('/api/banking/disconnect', 'POST', cookie)).status, 200)
  assert.equal((await call(movements, 'POST', cookie)).status, 410)
  assert.equal(calls.at(-1), `DELETE /sessions/${sessionId}`)
})
