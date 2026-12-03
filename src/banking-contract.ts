import { z } from 'zod'

export const bankMonth = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
export const bankReference = z.string().regex(/^santander:[a-f0-9]{64}$/)
export const bankAccount = z.object({ id: z.string().regex(/^[a-f0-9]{64}$/), label: z.string() })
export const bankStatus = z.object({
  status: z.enum(['setup', 'disconnected', 'connected', 'expired']),
  accounts: z.array(bankAccount).optional(),
  validUntil: z.string().optional(),
})
export const bankMovement = z.object({
  reference: bankReference,
  description: z.string().trim().min(1).max(120),
  date: z.iso.date(),
  amount: z.number().int().positive().max(10_000_000_000),
})
export const bankMovements = z.object({
  movements: z.array(bankMovement),
  skipped: z.number().int().min(0),
})
export type BankMovement = z.infer<typeof bankMovement>
