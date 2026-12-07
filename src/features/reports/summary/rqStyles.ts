// src/features/reports/summary/rqStyles.ts
// @eligi:rptf-css - CSS da tela de Relatorios (direcao "Perguntas + Instrumento").
// .rq = pagina (dentro do <main>), .rqw = janelas por portal no <body>.
// Layout por @media, nunca isMobile. Vermelho so no foco de teclado.
import { typography } from '@/shared/theme'
import { brand } from '@/shared/brand.generated'

const INK = '#111114'
const MUTED = '#4b4b52'
const FAINT = '#8a8a93'
const LINE = 'rgba(17,17,20,.07)'
const TRACK = '#f0f0f3'

// @eligi:rptf-verde - verde da escala de sucesso: so na linha do periodo atual (o "agora")
const GREEN = brand.successScale.base
const GREEN_INK = brand.successScale.ink
const GREEN_BG = brand.successScale.bg

export const RQ = { INK, MUTED, FAINT, LINE, TRACK, GREEN, GREEN_INK, GREEN_BG, OK: GREEN_INK, BAD: '#a32d2d', WARN: '#b45309', CMP: '#9a9aa3', CMP2: '#c9c9d0' }

export const RQ_CSS = `
:where(.rq,.rqw) *{box-sizing:border-box}
.rq :where(span,div,b,i,small,p,li,h1,h2,h3),.rqw :where(span,div,b,i,small,p,li,h1,h2,h3){color:inherit}
:where(.rq,.rqw) button{font-family:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
:where(.rq,.rqw) button:disabled{cursor:not-allowed;opacity:.35}
:where(.rq,.rqw) :is(button,a,input,[role=button]):focus-visible{outline:2px solid #dc2626;outline-offset:2px}
.rq{font-family:${typography.fontFamily};color:${INK};max-width:1180px;margin:0 auto;padding:0 0 24px} /* @eligi:rq-sem-topo-duplo: o <main> ja desconta a navbar e a barra de baixo */
.rq-num{font-family:${typography.fontFamilyDisplay};font-variant-numeric:tabular-nums;letter-spacing:-.035em}
.rq-mono{font-family:${typography.fontFamilyMono};font-variant-numeric:tabular-nums}
.rq-cents{font-size:.55em;color:${FAINT};letter-spacing:-.01em}
.rq-eye{font-family:${typography.fontFamilyMono};font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${FAINT}}
.rq-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:16px;flex-wrap:wrap}
.rq-h1{font-family:${typography.fontFamilyDisplay};font-size:28px;font-weight:600;letter-spacing:-.04em;margin:2px 0 0;line-height:1.1}
@media (max-width:640px){.rq-h1{font-size:24px}}
.rq-per{display:flex;align-items:center;gap:6px;max-width:100%}
.rq-pbtn{min-height:44px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;padding:6px 14px;border-radius:12px;border:.5px solid rgba(17,17,20,.12);background:#fff;text-align:left;min-width:0;max-width:100%}
.rq-pbtn b{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.rq-pbtn small{font-size:12px;color:${MUTED};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.rq-ib{width:44px;height:44px;flex-shrink:0;border-radius:12px;border:.5px solid rgba(17,17,20,.12);background:#fff;display:grid;place-items:center}
@media (max-width:640px){.rq-per{width:100%}.rq-pbtn{flex:1}.rq-pbtn b,.rq-pbtn small{white-space:normal}}
.rq-card{background:#fff;border:.5px solid ${LINE};border-radius:16px;box-shadow:0 1px 2px rgba(17,17,20,.04)}
.rq-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:20px;padding:20px 22px;width:100%;text-align:left;border:.5px solid ${LINE};background:#fff;border-radius:16px;box-shadow:0 1px 2px rgba(17,17,20,.04)}
@media (max-width:760px){.rq-hero{grid-template-columns:minmax(0,1fr);gap:12px;padding:16px}}
.rq-hero .big{font-size:44px;font-weight:600;line-height:1;margin-top:8px}
@media (max-width:640px){.rq-hero .big{font-size:36px}}
.rq-hero .line{font-size:13px;color:${MUTED};margin-top:10px;line-height:1.4}
.rq-chart{height:172px;min-width:0}
@media (max-width:760px){.rq-chart{height:150px}}
.rq-hc{display:flex;flex-direction:column;height:100%;min-width:0}
.rq-hc-legend{display:flex;flex-wrap:wrap;gap:6px;font-size:12px;color:${MUTED};margin-bottom:4px}
.rq-hc-legend span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;padding:3px 9px;border-radius:999px;background:${TRACK}}
.rq-hc-legend span.cur{background:${GREEN_BG};color:${GREEN_INK};font-weight:600}
.rq-hc-legend i{display:inline-block;width:14px;height:0;border-top:2.5px solid ${GREEN}}
.rq-hc-legend i.dash{border-top:1.5px dashed #9a9aa3}
.rq-hc-plot{flex:1;min-height:0;display:block}
.rq-hc-axis{display:flex;justify-content:space-between;font-size:11px;color:${FAINT};margin-top:2px}
.rq-hc-axis b{color:${GREEN_INK};font-weight:600}
.rq-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:12px}
@media (max-width:1100px){.rq-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:760px){.rq-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}}
.rq-q{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:14px 16px 12px;min-height:168px;text-align:left;border:.5px solid ${LINE};background:#fff;border-radius:16px;box-shadow:0 1px 2px rgba(17,17,20,.04);min-width:0;transition:box-shadow .15s,transform .15s}
.rq-q:hover,.rq-hero:hover{box-shadow:0 6px 20px rgba(17,17,20,.08)}
@media (prefers-reduced-motion:no-preference){.rq-q:active,.rq-hero:active{transform:scale(.99)}}
.rq-q .qh{display:flex;align-items:center;gap:8px;width:100%;min-width:0}
.rq-q .qi{width:30px;height:30px;border-radius:9px;background:${TRACK};display:grid;place-items:center;flex-shrink:0;color:${MUTED}}
.rq-q .qq{font-size:14px;font-weight:600;color:${INK};line-height:1.25;min-width:0}
.rq-q .foot{display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;margin-top:auto;padding-top:8px;border-top:.5px solid ${LINE};font-size:12px;color:${FAINT}}
.rq-q .foot b{font-weight:500;color:${MUTED};display:inline-flex;align-items:center;gap:2px;white-space:nowrap}
.rq-q:hover .foot b{color:${INK}}
.rq-q .big.bad{color:#a32d2d}
.rq-q .big{font-size:24px;font-weight:600;line-height:1.1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rq-q .qchev{display:none;margin-left:auto;color:${FAINT};flex-shrink:0}
@media (max-width:560px){ /* @eligi:rptf-mob - uma coluna, card compacto, seta no canto */
.rq-grid{grid-template-columns:minmax(0,1fr);gap:10px}
.rq-q{min-height:0;padding:14px 14px 13px;gap:6px}
.rq-q .foot{display:none}
.rq-q .qchev{display:block}
.rq-q .big{font-size:22px}
.rq-q .sub{-webkit-line-clamp:3}}
.rq-q .sub{font-size:12px;color:${MUTED};line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rq-open{font-size:12px;color:${FAINT};display:inline-flex;align-items:center;gap:2px}
.rq-delta{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;white-space:nowrap}
.rq-delta.ok{color:${GREEN_INK}}
.rq-delta.bad{color:#a32d2d}
.rq-delta.neutral{color:${FAINT}}
.rq-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.rq-pill.ok{background:${GREEN_BG};color:${GREEN_INK}}
.rq-pill.bad{background:#fef2f2;color:#a32d2d}
.rq-pill.neutral{background:${TRACK};color:${MUTED}}
.rq-pill small{font-weight:500;opacity:.8;font-size:11px}
.rq-hint{font-size:13px;color:${MUTED};margin:4px 0 0}
.rq-hero .qq{font-size:15px;font-weight:600;color:${INK}}
.rq-hero .rq-open{font-size:13px;font-weight:500;color:${MUTED}}
.rq-note{font-size:12px;color:${FAINT};margin-top:14px;line-height:1.5}
.rq-sk{background:linear-gradient(90deg,${TRACK} 0%,#f7f7f9 50%,${TRACK} 100%);background-size:200% 100%;border-radius:10px;animation:rq-sh 1.2s linear infinite}
@keyframes rq-sh{from{background-position:200% 0}to{background-position:-200% 0}}
.rq-state{padding:40px 22px;text-align:center}
.rq-state h3{font-family:${typography.fontFamilyDisplay};font-size:18px;font-weight:600;letter-spacing:-.025em;margin:0 0 6px}
.rq-state p{font-size:14px;color:${MUTED};margin:0 0 16px}
.rq-btn{min-height:44px;padding:0 18px;border-radius:12px;border:0;background:${INK};color:#fff!important;font-size:14px;font-weight:600}
.rq-btn2{min-height:44px;padding:0 16px;border-radius:12px;border:.5px solid rgba(17,17,20,.14);background:#fff;font-size:14px;font-weight:500}
.rq-loading{opacity:.55;transition:opacity .2s}
@media (prefers-reduced-motion:reduce){.rq-sk{animation:none}.rqw-sheet,.rqw-scrim{animation:none!important}}

.rqw{font-family:${typography.fontFamily};color:${INK}}
.rqw-scrim{position:fixed;inset:0;background:rgba(0,0,0,.18);z-index:900;animation:rq-in .18s ease}
.rqw-sheet{position:fixed;z-index:901;left:0;right:0;top:var(--navbar-offset,104px);bottom:calc(var(--bottom-nav-h,0px) + env(safe-area-inset-bottom,0px));background:#f5f5f7;border-radius:20px 20px 0 0;display:flex;flex-direction:column;box-shadow:0 -8px 30px rgba(0,0,0,.12);overflow:hidden;animation:rq-up .26s cubic-bezier(.22,1,.36,1)}
@media (min-width:768px){.rqw-sheet{left:calc(var(--sidebar-width,0px) + (100% - var(--sidebar-width,0px)) / 2);right:auto;width:min(var(--rqw-w,760px),calc(100% - var(--sidebar-width,0px) - 48px));transform:translateX(-50%);top:120px;bottom:calc(var(--bottom-nav-h,0px) + env(safe-area-inset-bottom,0px) + 16px);border-radius:20px;animation:rq-in .2s ease}}
@media (min-width:1024px){.rqw-sheet{bottom:40px}}
@keyframes rq-in{from{opacity:0}to{opacity:1}}
@keyframes rq-up{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}
.rqw-h{display:flex;align-items:center;gap:12px;padding:12px 12px 10px 18px;background:#fff;border-bottom:.5px solid ${LINE}}
.rqw-t{font-family:${typography.fontFamilyDisplay};font-size:19px;font-weight:600;letter-spacing:-.025em;margin:0}
.rqw-s{font-size:12px;color:${MUTED};margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rqw-ib{width:44px;height:44px;border-radius:12px;border:0;background:${TRACK};display:grid;place-items:center;flex-shrink:0}
.rqw-tabs{display:flex;background:#fff;border-bottom:.5px solid rgba(17,17,20,.11);padding:0 8px;overflow-x:auto;scrollbar-width:none}
.rqw-tabs::-webkit-scrollbar{display:none}
.rqw-tabs button{min-height:48px;flex:1;min-width:84px;border:0;background:none;font-size:13px;font-weight:500;color:${MUTED};border-bottom:2px solid transparent;margin-bottom:-.5px;padding:0 8px;white-space:nowrap}
.rqw-tabs button[aria-selected=true]{color:${INK};font-weight:600;border-bottom-color:${INK}}
.rqw-body{flex:1;overflow:auto;padding:14px 16px 20px;overscroll-behavior:contain}
.rqw-foot{display:flex;gap:8px;justify-content:flex-end;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));background:#fff;border-top:.5px solid ${LINE}}
@media (max-width:640px){.rqw-foot>*{flex:1}}
.rqw-big{font-size:38px;font-weight:600;line-height:1}
.rqw-say{font-size:14px;color:${MUTED};line-height:1.5;margin:10px 0 14px}
.rqw-rows{background:#fff;border:.5px solid rgba(17,17,20,.1);border-radius:14px;overflow:hidden}
.rqw-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:center;padding:11px 14px;border-top:.5px solid ${LINE};min-height:48px}
.rqw-row:first-child{border-top:0}
.rqw-row .l{font-size:14px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rqw-row .n{grid-column:1;font-size:12px;color:${FAINT}}
.rqw-row .v{grid-row:1;grid-column:2;font-size:15px;font-weight:600;text-align:right;white-space:nowrap}
.rqw-tbl{width:100%;border-collapse:collapse;background:#fff;border:.5px solid rgba(17,17,20,.1);border-radius:14px;overflow:hidden;font-size:14px}
.rqw-tbl th{font-family:${typography.fontFamilyMono};font-size:11px;font-weight:500;letter-spacing:.05em;text-transform:uppercase;color:${FAINT};text-align:right;padding:10px 12px;border-bottom:.5px solid ${LINE};white-space:nowrap}
.rqw-tbl th:first-child,.rqw-tbl td:first-child{text-align:left}
.rqw-tbl td{padding:11px 12px;border-top:.5px solid ${LINE};text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.rqw-tbl td:first-child{max-width:160px;overflow:hidden;text-overflow:ellipsis}
.rqw-scroll{overflow-x:auto;border-radius:14px}
.rqw-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.rqw-chip{min-height:40px;padding:0 14px;border-radius:999px;border:.5px solid rgba(17,17,20,.12);background:#fff;font-size:13px;font-weight:500}
.rqw-chip[aria-pressed=true]{background:${INK};border-color:${INK};color:#fff!important}
.rqw-chart{height:240px;background:#fff;border:.5px solid rgba(17,17,20,.1);border-radius:14px;padding:12px 8px 4px 0}
.rqw-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:${MUTED};margin-top:10px}
.rqw-legend i{display:inline-block;width:14px;height:0;border-top:2.5px solid ${GREEN};vertical-align:middle;margin-right:6px}
.rqw-sec{font-family:${typography.fontFamilyMono};font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${FAINT};margin:18px 0 8px}
.rqw-optw{display:flex;align-items:center;gap:8px;padding-right:12px;border-top:.5px solid ${LINE};background:#fff}
.rqw-optw:first-child{border-top:0}
.rqw-opt{display:flex;align-items:center;gap:12px;flex:1;min-width:0;min-height:56px;padding:10px 14px;border:0;background:none;text-align:left}
.rqw-opt .rd{width:20px;height:20px;border-radius:50%;border:1.5px solid rgba(17,17,20,.25);flex-shrink:0;display:grid;place-items:center}
.rqw-opt[aria-checked=true] .rd{border-color:${INK}}
.rqw-opt[aria-checked=true] .rd::after{content:'';width:10px;height:10px;border-radius:50%;background:${INK}}
.rqw-opt b{display:block;font-size:14px;font-weight:600}
.rqw-opt small{display:block;font-size:12px;color:${MUTED};margin-top:1px}
.rqw-nav{display:flex;align-items:center;gap:8px;background:#fff;border:.5px solid rgba(17,17,20,.1);border-radius:14px;padding:6px}
.rqw-nav .mid{flex:1;text-align:center;min-width:0}
.rqw-nav .mid b{display:block;font-family:${typography.fontFamilyDisplay};font-size:17px;font-weight:600;letter-spacing:-.02em}
.rqw-nav .mid small{font-size:12px;color:${MUTED}}
.rqw-sw{display:flex;align-items:center;gap:12px;background:#fff;border:.5px solid rgba(17,17,20,.1);border-radius:14px;padding:12px 14px;margin-top:12px;width:100%;text-align:left}
.rqw-sw b{display:block;font-size:14px;font-weight:600}
.rqw-sw small{display:block;font-size:12px;color:${MUTED};margin-top:2px}
.rqw-tg{width:44px;height:26px;border-radius:999px;background:rgba(17,17,20,.18);position:relative;flex-shrink:0;transition:background .15s}
.rqw-tg::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.2);transition:transform .15s}
.rqw-tg[data-on=true]{background:${INK}}
.rqw-tg[data-on=true]::after{transform:translateX(18px)}
.rqw-stp{display:inline-flex;align-items:center;gap:6px;margin-left:auto}
.rqw-stp button{width:40px;height:40px;display:grid;place-items:center;border-radius:10px;border:.5px solid rgba(17,17,20,.14);background:#fff;font-size:18px;line-height:1}
.rqw-err{font-size:13px;color:#a32d2d;margin-top:8px}
.rqw-full{margin-top:18px;border-top:.5px solid ${LINE};padding-top:4px}
`
