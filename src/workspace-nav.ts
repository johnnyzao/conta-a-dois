import {
  ArrowLeftRight,
  CreditCard,
  Hammer,
  House,
  Landmark,
  LayoutDashboard,
  Target,
} from 'lucide-react'

export const navItems = [
  { id: 'overview', label: 'Visão geral', icon: LayoutDashboard, group: 'Finanças' },
  { id: 'history', label: 'Fluxo de caixa', icon: ArrowLeftRight, group: 'Finanças' },
  { id: 'incomes', label: 'Rendimentos', icon: Landmark, group: 'Finanças' },
  { id: 'cards', label: 'Cartões', icon: CreditCard, group: 'Finanças' },
  { id: 'home', label: 'A nossa casa', icon: House, group: 'Casa e objetivos' },
  { id: 'savings', label: 'Poupança', icon: Target, group: 'Casa e objetivos' },
  { id: 'projects', label: 'Obras e projetos', icon: Hammer, group: 'Casa e objetivos' },
] as const
