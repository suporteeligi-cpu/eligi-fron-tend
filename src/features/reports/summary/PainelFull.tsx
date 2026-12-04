// src/features/reports/summary/PainelFull.tsx
// @eligi:rptf-full - relatorio completo do mes no "Detalhe" de cada pergunta.
// Reaproveita os paineis mensais (period = 'YYYY-MM'), com o CSS deles.
'use client'

import type { QuestionId } from './questions'
import ReceitaPanel from '../components/panels/ReceitaPanel'
import FluxoCaixaPanel from '../components/panels/FluxoCaixaPanel'
import EquipePanel from '../components/panels/EquipePanel'
import AgendamentosPanel from '../components/panels/AgendamentosPanel'
import ClientesPanel from '../components/panels/ClientesPanel'
import MarketingPanel from '../components/panels/MarketingPanel'
import ClubReportPanel from '../components/panels/ClubReportPanel'
import EstoquePanel from '../components/panels/EstoquePanel'
import { MOBILE_BP } from '../constants'

/** CSS dos paineis mensais (antes no ReportsModule). Media query nao cabe em style={}. */
export const RPT_CSS = `
.rpt-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
@media (max-width:${MOBILE_BP}px){
  .rpt-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .rpt-kpis>*{min-width:0}
}
.rpt-kpis-5{grid-template-columns:repeat(4,minmax(0,1fr)) minmax(0,1.2fr)}
.rpt-lanes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:stretch}
.rpt-total{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:12px;align-items:center}
@media (max-width:1100px){
  .rpt-kpis-5{grid-template-columns:repeat(3,minmax(0,1fr))}
  .rpt-kpis-5>.rpt-span-full{grid-column:span 2}
}
@media (max-width:${MOBILE_BP}px){
  .rpt-kpis-5{grid-template-columns:repeat(2,minmax(0,1fr))}
  .rpt-kpis-5>.rpt-span-full{grid-column:1/-1}
  .rpt-lanes{grid-template-columns:minmax(0,1fr)}
  .rpt-total{grid-template-columns:repeat(2,minmax(0,1fr))}
  .rpt-lanes>*,.rpt-total>*{min-width:0}
}
/* dentro da janela (no maximo 760px) a grade de 4 nao cabe */
.rqw-full .rpt-kpis,.rqw-full .rpt-kpis-5{grid-template-columns:repeat(2,minmax(0,1fr))}
.rqw-full .rpt-lanes{grid-template-columns:minmax(0,1fr)}
`

export default function PainelFull({ id, month }: { id: QuestionId; month: string }) {
  return (
    <>
      <style>{RPT_CSS}</style>
      {id === 'entrou' || id === 'vende' ? <ReceitaPanel period={month} />
        : id === 'sobrou' ? <FluxoCaixaPanel period={month} />
          : id === 'equipe' ? <EquipePanel period={month} />
            : id === 'faltas' ? <AgendamentosPanel period={month} />
              : id === 'sumidos' ? <ClientesPanel period={month} />
                : id === 'online' ? <MarketingPanel period={month} />
                  : id === 'clube' ? <ClubReportPanel period={month} />
                    : <EstoquePanel period={month} />}
    </>
  )
}
