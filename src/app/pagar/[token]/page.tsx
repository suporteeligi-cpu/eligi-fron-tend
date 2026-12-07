// src/app/pagar/[token]/page.tsx
// @eligi:pagar-page — pagina curta de assinatura que o EligiBrain manda ao dono.
import type { Metadata } from 'next'
import PagarView from './PagarView'

export const metadata: Metadata = {
  title: 'Ativar assinatura | Eligi',
  // O token na URL e' credencial: nao vaza como Referer para o Asaas nem entra em busca.
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <PagarView />
}
