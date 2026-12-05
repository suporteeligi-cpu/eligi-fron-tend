// src/features/extended-hours-pro/styles.ts
// @eligi:pxh-fe-css — Modo Dezembro por profissional (direcao A editor + C equipe).
// Laranja so na funcao "horario estendido" (brand.extendedHours). Selecionado
// em grafite; vermelho so no foco. Todo texto herda cor: o globals.css pinta
// `main span` de cinza (ver @eligi:doc-main-span).
import { typography } from '@/shared/theme'
import { XH, INK, INK_2, INK_3, RED } from '@/features/extended-hours/ui'

export const PXH_CSS = `
.px-root{ max-width:760px; font-family:${typography.fontFamily}; color:${INK}; animation:px-in .22s ease; }
@media (max-width:599px){ .px-root{ margin:0 -16px; } }
@keyframes px-in{ from{opacity:0; transform:translateY(6px)} to{opacity:1; transform:none} }
@keyframes px-pulse{ 0%,100%{opacity:.5} 50%{opacity:1} }
.px-root *, .px-sheet *{ box-sizing:border-box; }
.px-root :where(span, div, b, i, p, h1, h2, h3, strong, label, li){ color:inherit; }
.px-root button{ font-family:inherit; cursor:pointer; -webkit-tap-highlight-color:transparent; }
.px-root a{ color:inherit; text-decoration:none; }
.px-root a:focus-visible, .px-root button:focus-visible, .px-root input:focus-visible{ outline:2px solid ${RED}; outline-offset:2px; }
.px-d{ font-family:${typography.fontFamilyDisplay}; letter-spacing:-.03em; }
.px-m{ font-family:${typography.fontFamilyMono}; }
.px-num{ font-variant-numeric:tabular-nums; }

.px-back{ display:inline-flex; align-items:center; gap:4px; min-height:44px; padding:0 10px 0 4px; margin-left:-4px; border-radius:12px; font-size:14px; font-weight:500; color:${INK_2}; border:0; background:transparent; }
.px-eyebrow{ font-size:11px; letter-spacing:.08em; text-transform:uppercase; color:${XH.ink}; }
.px-h1{ margin:2px 0 0; font-size:28px; font-weight:700; line-height:1.1; }
.px-lead{ margin:6px 0 0; font-size:14px; line-height:1.45; color:${INK_2}; }
.px-stack{ display:flex; flex-direction:column; gap:14px; margin-top:16px; }

.px-card{ background:#fff; border:1px solid rgba(17,17,20,.07); border-radius:20px; padding:16px; display:flex; flex-direction:column; gap:12px; }
.px-card.on{ border-color:${XH.border}; }
.px-cap{ font-size:11px; letter-spacing:.08em; text-transform:uppercase; color:${INK_3}; }
.px-hint{ font-size:12.5px; line-height:1.45; color:${INK_3}; }
.px-alert{ display:flex; gap:10px; align-items:center; background:#fffbeb; border:1px solid #fde68a; border-radius:16px; padding:12px 14px; font-size:13.5px; line-height:1.4; color:#78350f; text-align:left; width:100%; min-height:44px; }
.px-alert .go{ font-weight:600; text-decoration:underline; text-underline-offset:3px; flex-shrink:0; }
.px-warn{ background:#fffbeb; border:1px solid #fde68a; border-radius:16px; padding:12px 14px; font-size:13.5px; line-height:1.45; color:#78350f; }
.px-err{ padding:12px 14px; border-radius:12px; background:#fff; border:1px solid #f1d0d0; color:#a32d2d; font-size:13.5px; line-height:1.45; }
.px-msg{ padding:16px; border-radius:16px; background:#fff; border:1px solid #ececf0; font-size:14px; line-height:1.5; color:${INK_2}; }
.px-skel{ height:110px; border-radius:20px; background:#ececf0; animation:px-pulse 1.2s ease-in-out infinite; }

.px-btn{ min-height:52px; border-radius:16px; border:0; background:${INK}; color:#fff; font-size:15px; font-weight:600; padding:0 18px; }
.px-btn.ghost{ background:#fff; color:${INK}; border:1px solid #d6d6dc; }
.px-btn.sm{ min-height:48px; border-radius:14px; }
.px-btn:disabled{ background:#ececf0; color:#8e8e96; cursor:default; border-color:transparent; }

/* pessoa */
.px-av{ width:44px; height:44px; border-radius:50%; background:#e8e8ed; color:${INK_2}; font-weight:700; font-size:14px; display:flex; align-items:center; justify-content:center; flex-shrink:0; overflow:hidden; }
.px-av.fire{ box-shadow:0 0 0 2px #fff, 0 0 0 4px ${XH.flame}; }
.px-av img{ width:100%; height:100%; object-fit:cover; }
.px-row{ display:flex; align-items:center; gap:12px; }
.px-who{ flex:1; min-width:0; display:flex; flex-direction:column; }
.px-who b{ font-size:16px; font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.px-who .st{ font-size:13px; color:${INK_3}; }
.px-who .st.on{ color:${XH.ink}; font-weight:600; }
.px-range{ font-family:${typography.fontFamilyDisplay}; font-size:18px; font-weight:700; letter-spacing:-.02em; flex-shrink:0; }
.px-bar{ display:flex; height:26px; border-radius:8px; overflow:hidden; font-size:11px; font-weight:600; }
.px-bar > span{ display:flex; align-items:center; justify-content:center; min-width:0; overflow:hidden; white-space:nowrap; padding:0 4px; }
.px-bar .early{ background:#fed7aa; color:${XH.ink}; }
.px-bar .norm{ background:${INK}; color:#fff; }
.px-bar .late{ background:${XH.flame}; color:#fff; }
.px-chips{ display:flex; flex-wrap:wrap; gap:6px; }
.px-chip{ background:#f5f5f7; border-radius:99px; padding:4px 10px; font-size:12.5px; color:${INK_2}; }

/* editor */
.px-pick{ display:flex; gap:8px; overflow-x:auto; padding:2px 2px 4px; scrollbar-width:none; }
.px-pick::-webkit-scrollbar{ display:none; }
.px-pick button{ min-height:44px; padding:0 14px; border-radius:99px; border:1px solid #e3e3e8; background:#fff; font-size:14px; font-weight:500; color:${INK}; display:flex; align-items:center; gap:6px; white-space:nowrap; flex-shrink:0; }
.px-pick button[aria-pressed="true"]{ background:${INK}; color:#fff; border-color:${INK}; font-weight:600; }
.px-onoff{ background:${XH.bg}; border:1px solid ${XH.border}; border-radius:18px; padding:12px 14px; display:flex; align-items:center; gap:12px; }
.px-onoff.off{ background:#fff; border-color:#e3e3e8; }
.px-onoff b{ display:block; font-size:16px; color:${XH.ink}; }
.px-onoff.off b{ color:${INK}; }
.px-onoff .s{ display:block; font-size:13px; color:${XH.ink}; }
.px-onoff.off .s{ color:${INK_3}; }
.px-sw{ position:relative; flex-shrink:0; width:56px; height:44px; border:0; background:transparent; padding:0; }
.px-sw i{ position:absolute; left:2px; top:6px; width:52px; height:32px; border-radius:99px; background:#d6d6dc; transition:background .18s ease; }
.px-sw i::after{ content:''; position:absolute; top:3px; left:3px; width:26px; height:26px; border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(17,17,20,.25); transition:transform .18s cubic-bezier(.34,1.56,.64,1); }
.px-sw[aria-checked="true"] i{ background:${XH.flame}; }
.px-sw[aria-checked="true"] i::after{ transform:translateX(20px); }

.px-time{ display:flex; align-items:center; gap:8px; }
.px-time .lbl{ flex:1; min-width:0; display:flex; flex-direction:column; }
.px-time .k{ display:flex; align-items:center; gap:2px; font-size:13px; font-weight:600; color:${XH.ink}; }
.px-time .k .px-link{ font-size:12px; font-weight:500; color:${INK_3}; }
.px-time input{ border:0; background:transparent; padding:0; margin:0; width:100%; max-width:150px; min-width:0; font-family:${typography.fontFamilyDisplay}; font-size:34px; font-weight:700; letter-spacing:-.02em; color:${INK}; font-variant-numeric:tabular-nums; min-height:44px; }
.px-time input::-webkit-calendar-picker-indicator{ display:none; }
.px-step{ width:50px; height:50px; border-radius:14px; border:1px solid #e3e3e8; background:#fff; font-size:22px; font-weight:600; color:${INK}; flex-shrink:0; }
.px-step:disabled{ color:#c9c9d0; cursor:default; }
.px-none{ display:flex; align-items:center; gap:10px; min-height:52px; }
.px-none .t{ flex:1; font-size:14px; color:${INK_3}; }
.px-link{ border:0; background:transparent; padding:0 4px; min-height:44px; font-size:13px; font-weight:600; color:${INK_2}; text-decoration:underline; text-underline-offset:3px; }
.px-extra{ min-height:40px; border-radius:10px; background:${XH.bg}; border:1.5px dashed ${XH.flame}; display:flex; align-items:center; justify-content:center; text-align:center; padding:6px 10px; font-size:13.5px; font-weight:600; color:${XH.ink}; }
.px-extra.mute{ background:#fff; border-color:#d6d6dc; color:${INK_3}; font-weight:500; }
.px-norm{ min-height:62px; border-radius:10px; background:${INK}; color:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:8px 10px; }
.px-norm b{ font-size:15px; }
.px-norm span{ font-size:12px; color:#d6d6dc; }

.px-cal{ display:grid; grid-template-columns:repeat(7, minmax(0,1fr)); gap:6px; text-align:center; }
.px-cal .wd{ font-size:11px; color:${INK_3}; padding-bottom:2px; }
.px-cal button{ height:44px; border-radius:10px; border:0; background:#fff; font-size:14px; color:${INK}; font-variant-numeric:tabular-nums; padding:0; }
.px-cal button[aria-pressed="true"]{ background:${XH.flame}; color:#fff; font-weight:600; }
.px-cal button.off{ color:#b4b4bc; background:repeating-linear-gradient(135deg, #f5f5f7 0 5px, #fff 5px 10px); }
.px-cal button:disabled{ cursor:default; }
.px-cal button.past{ color:#c9c9d0; }
.px-quick{ display:flex; flex-wrap:wrap; gap:8px; }
.px-quick button{ min-height:44px; padding:0 14px; border-radius:12px; border:1px solid #e3e3e8; background:#fff; font-size:13.5px; font-weight:500; color:${INK}; }
.px-notice{ display:flex; flex-wrap:wrap; gap:8px; }
.px-notice button{ min-height:44px; padding:0 14px; border-radius:12px; border:1px solid #e3e3e8; background:#fff; font-size:14px; font-weight:500; color:${INK}; }
.px-notice button[aria-pressed="true"]{ background:${INK}; color:#fff; border-color:${INK}; font-weight:600; }
.px-save{ display:flex; flex-direction:column; gap:8px; }
.px-save .px-btn{ min-height:56px; font-size:16px; }
.px-save .note{ text-align:center; font-size:12.5px; color:${INK_3}; }

/* meu */
.px-hero{ background:${INK}; color:#fff; border-radius:22px; padding:18px; display:flex; flex-direction:column; gap:14px; }
.px-hero .s{ font-size:13px; color:#d6d6dc; }
.px-hero .big{ font-family:${typography.fontFamilyDisplay}; font-size:30px; font-weight:700; letter-spacing:-.02em; line-height:1.1; }
.px-hero .track{ display:flex; height:10px; border-radius:99px; overflow:hidden; }
.px-hero .track .e{ background:#fdba74; }
.px-hero .track .n{ background:#4b4b52; }
.px-hero .track .l{ background:${XH.flame}; }
.px-hero .legend{ display:flex; justify-content:space-between; gap:8px; font-size:12px; color:#d6d6dc; flex-wrap:wrap; }
.px-list{ background:#fff; border-radius:20px; border:1px solid rgba(17,17,20,.07); padding:6px 16px; display:flex; flex-direction:column; }
.px-list .head{ padding:10px 0 4px; }
.px-day{ display:flex; align-items:center; min-height:56px; gap:10px; border-bottom:1px solid #f0f0f3; }
.px-day:last-child{ border-bottom:0; }
.px-day .d{ width:62px; flex-shrink:0; font-family:${typography.fontFamilyDisplay}; font-weight:700; }
.px-day .t{ flex:1; font-size:13.5px; color:${INK_2}; }

.px-toast{ position:fixed; left:50%; transform:translateX(-50%); bottom:calc(64px + env(safe-area-inset-bottom) + 14px); z-index:10000; padding:11px 16px; border-radius:12px; font-size:14px; font-weight:500; font-family:${typography.fontFamily}; box-shadow:0 8px 24px rgba(17,17,20,.18); background:${INK}; color:#fff; max-width:calc(100vw - 32px); }
@media (min-width:1024px){ .px-toast{ bottom:24px; left:calc(50% + var(--sidebar-width, 0px) / 2); } }
@media (prefers-reduced-motion:reduce){ .px-root, .px-skel{ animation:none; } .px-sw i, .px-sw i::after{ transition:none; } }
`
