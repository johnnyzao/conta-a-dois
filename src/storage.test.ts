import { beforeEach, it, expect } from 'vitest'
import { emptyState } from './domain'
import { readState, saveState, storageKey } from './storage'
beforeEach(() => {
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => values.get(k) ?? null,
      setItem: (k: string, v: string) => values.set(k, v),
      removeItem: (k: string) => values.delete(k),
    },
  })
})
it('persiste um agregado validado e mantém demonstração e dados reais separados', async () => {
  const real = emptyState(['A', 'B'], '2026-01')
  const saved = await saveState('real', real, null)
  expect(await readState('real')).toEqual(saved)
  expect(await readState('demo')).toBeNull()
  await saveState('demo', emptyState(['C', 'D'], '2026-01'), null)
  expect((await readState('real'))?.household.members).toEqual(['A', 'B'])
  expect((await readState('demo'))?.household.members).toEqual(['C', 'D'])
})
it('rejeita alterações a partir de uma revisão antiga e preserva a mais recente', async () => {
  const saved = await saveState('real', emptyState(), null)
  await saveState(
    'real',
    { ...saved, household: { ...saved.household, name: 'Atual' } },
    saved.revision,
  )
  await expect(saveState('real', saved, saved.revision)).rejects.toThrow('noutra janela')
  expect((await readState('real'))?.household.name).toBe('Atual')
})
it('não substitui dados corrompidos automaticamente', async () => {
  localStorage.setItem(storageKey('real'), '{corrompido')
  await expect(readState('real')).rejects.toThrow()
  await expect(saveState('real', emptyState(), null)).rejects.toThrow()
  expect(localStorage.getItem(storageKey('real'))).toBe('{corrompido')
})
