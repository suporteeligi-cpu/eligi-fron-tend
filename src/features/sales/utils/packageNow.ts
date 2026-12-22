// src/features/sales/utils/packageNow.ts
// @eligi:pkgnow-front-rules
//
// "Vender o pacote e ja usar nesta venda" (puro, sem React).
// O cartao do pacote so nasce quando a venda fecha; aqui a tela calcula quais
// servicos da comanda ele ja paga e mostra o total certo. Quem grava e o back
// (sale-package-now.rules.ts), que confere esta mesma lista no confirmar. Mudou
// a regra num lado, muda no outro: se divergirem, o back recusa a venda.

import type { Sale, SaleItem } from '../types'
import { round2 } from './discount'

export interface PackageCoverEntry {
  itemId:        string
  packageItemId: string
}

export interface PackageNowPlan {
  cover:       PackageCoverEntry[]
  usedQty:     number   // servicos que o pacote paga nesta venda
  totalQty:    number   // servicos que os pacotes usados dao direito
  packageName: string
}

function isOpenService(it: SaleItem): boolean {
  return it.type === 'SERVICE' && !!it.serviceId && it.total > 0
    && it.appliedPackageCardId == null && it.appliedMembershipCardId == null
    && it.appliedClubSubscriptionId == null
}

/** Quais servicos da comanda os pacotes desta venda pagam. null = nenhum. */
export function planPackageNow(items: readonly SaleItem[]): PackageNowPlan | null {
  const services = items.filter(isOpenService)
  const taken = new Set<string>()
  const cover: PackageCoverEntry[] = []
  const names: string[] = []
  let usedQty = 0
  let totalQty = 0

  for (const pkg of items) {
    if (pkg.type !== 'PACKAGE' || !pkg.package?.items?.length) continue
    // Um cartao por item: na venda de 2 pacotes, so o primeiro e usado hoje.
    const left = new Map<string, number>()
    for (const s of pkg.package.items) left.set(s.serviceId, (left.get(s.serviceId) ?? 0) + s.quantity)
    const size = [...left.values()].reduce((a, b) => a + b, 0)
    let usedHere = 0
    for (const it of services) {
      if (taken.has(it.id)) continue
      const have = left.get(it.serviceId as string) ?? 0
      if (have < it.quantity) continue
      left.set(it.serviceId as string, have - it.quantity)
      taken.add(it.id)
      cover.push({ itemId: it.id, packageItemId: pkg.id })
      usedHere += it.quantity
    }
    if (usedHere > 0) {
      usedQty += usedHere
      totalQty += size
      names.push(pkg.name)
    }
  }
  return cover.length === 0 ? null : { cover, usedQty, totalQty, packageName: names.join(' e ') }
}

/** A venda como vai ser cobrada: servicos cobertos a R$ 0 e totais refeitos. */
export function applyPackagePlan(sale: Sale, plan: PackageNowPlan | null): Sale {
  if (!plan) return sale
  const covered = new Set(plan.cover.map(c => c.itemId))
  const items = sale.items.map(it => covered.has(it.id)
    ? { ...it, total: 0, coveredBySalePackage: true } // unitPrice fica: a tela mostra riscado
    : it)
  const subtotal = round2(items.reduce((s, it) => s + it.total, 0))
  return { ...sale, items, subtotal, total: round2(Math.max(0, subtotal - sale.discount)) }
}
