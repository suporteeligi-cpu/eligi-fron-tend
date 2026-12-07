// src/app/dashboard/vgStyles.ts
// @eligi:vg-a-css - CSS da Visao geral, direcao A "Hoje primeiro" (dez/2026).
// Mesma linguagem dos Relatorios (rqStyles): fundo claro, numero em Space Grotesk,
// rotulo em mono, verde da escala de sucesso so no grafico e no que esta bem.
// Layout por @media, nunca isMobile. Vermelho so no foco de teclado; o botao
// principal (Novo agendamento) e grafite, como na direcao C.
import { typography } from '@/shared/theme'
import { brand } from '@/shared/brand.generated'

const INK = '#111114'
const MUTED = '#4b4b52'
const FAINT = '#6b6b73'
const LINE = 'rgba(17,17,20,.07)'
const TRACK = '#f0f0f3'

export const VG = {
  INK, MUTED, FAINT, LINE, TRACK,
  GREEN: brand.successScale.base,
  GREEN_INK: brand.successScale.ink,
  GREEN_BG: brand.successScale.bg,
  GREEN_SOFT: '#86c79c',
  CMP: '#b9b9c2',
  AMBER: '#b45309',
  AMBER_BG: '#fffbeb',
  BAD: '#991b1b',
  BAD_BG: '#fef2f2',
}

export const VG_CSS = `
.vg *{box-sizing:border-box}
.vg :where(span,div,b,i,small,p,li,h1,h2,h3,strong){color:inherit}
.vg button{font-family:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.vg :is(button,a,[role=button]):focus-visible{outline:2px solid #dc2626;outline-offset:2px}
.vg{font-family:${typography.fontFamily};color:${INK};max-width:1180px;margin:0 auto;padding:0 0 24px}
.vg-num{font-family:${typography.fontFamilyDisplay};font-variant-numeric:tabular-nums;letter-spacing:-.03em}
.vg-cents{font-size:.5em;color:${FAINT};letter-spacing:-.01em}
.vg-eye{font-family:${typography.fontFamilyMono};font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${FAINT}}
.vg-card{background:#fff;border:.5px solid ${LINE};border-radius:18px;box-shadow:0 4px 20px rgba(17,17,20,.05)}
.vg-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;line-height:1.3;white-space:nowrap}
.vg-link{display:inline-flex;align-items:center;gap:2px;white-space:nowrap;flex-shrink:0;min-height:44px;padding:0 2px;border:0;background:none;font-size:14px;font-weight:600;color:${INK}}

.vg-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.vg-h1{font-family:${typography.fontFamilyDisplay};font-size:30px;font-weight:600;letter-spacing:-.03em;margin:0;line-height:1.1}
.vg-sub{margin:6px 0 0;font-size:14px;color:${MUTED};line-height:1.45}
.vg-actions{display:flex;gap:8px;align-items:center}
.vg-new{min-height:44px;display:inline-flex;align-items:center;gap:6px;padding:0 18px;border:0;border-radius:12px;background:${INK};color:#fff !important;font-size:14px;font-weight:600;white-space:nowrap}
.vg-new:hover{background:#26262b}
@media (max-width:560px){
  .vg-h1{font-size:25px}
  .vg-actions{width:100%}
  .vg-new{flex:1;justify-content:center}
}

.vg-cols{display:flex;flex-direction:column;gap:14px}
.vg-col{display:contents}
@media (min-width:1024px){
  .vg-cols{flex-direction:row;align-items:flex-start;gap:16px}
  .vg-col{display:flex;flex-direction:column;gap:16px;min-width:0}
  .vg-left{flex:1.65 1 0}
  .vg-right{flex:1 1 0;min-width:300px}
}
.vg-o1{order:1}.vg-o2{order:2}.vg-o3{order:3}.vg-o4{order:4}.vg-o5{order:5}

.vg-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.vg-tile{padding:14px 16px;display:flex;flex-direction:column;gap:4px;min-width:0;text-decoration:none;color:${INK}}
a.vg-tile:hover{box-shadow:0 6px 22px rgba(17,17,20,.09)}
.vg-tile .vg-num{font-size:26px;font-weight:600;line-height:1.1}
.vg-tile small{font-size:12px;color:${FAINT};line-height:1.35}
.vg-wide{grid-column:1/-1}

.vg-row{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid ${TRACK}}
.vg-row:last-child{border-bottom:0}
.vg-time{width:48px;flex-shrink:0;font-size:15px;font-weight:600}
.vg-bar{width:4px;align-self:stretch;min-height:32px;border-radius:2px;flex-shrink:0}
.vg-who{flex:1;min-width:0}
.vg-who b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vg-who span{display:block;font-size:13px;color:${FAINT};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vg-past{opacity:.5}

@media (prefers-reduced-motion:no-preference){.vg-in{animation:vgUp .3s ease}}
@keyframes vgUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes vgSpin{to{transform:rotate(360deg)}}
.vg-skel{background:linear-gradient(90deg,#efeff2 25%,#f6f6f8 50%,#efeff2 75%);background-size:200% 100%;border-radius:18px}
@media (prefers-reduced-motion:no-preference){.vg-skel{animation:vgSk 1.2s linear infinite}}
@keyframes vgSk{to{background-position:-200% 0}}
`
