'use client'
// src/app/dashboard/agenda/modo-dezembro/page.tsx
// @eligi:pxh-fe-me — "Meu Modo Dezembro" do profissional (direcao C2).
// Fica sob /dashboard/agenda para todo cargo da equipe entrar (BASIC_STAFF so
// acessa agenda e comissoes). Quem liga e desliga e o dono ou o gerente; aqui o
// profissional so ajusta dias, horarios e antecedencia. O dono recebe aviso.
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { FlameIcon, XH_CSS } from '@/features/extended-hours/ui'
import { PXH_CSS } from '@/features/extended-hours-pro/styles'
import PxhEditor from '@/features/extended-hours-pro/PxhEditor'
import {
  fetchMe, saveMe, errorText, errorStatus, errorCode, dayWindow, weekdayOf, dayLabel, hhmmToMin,
  referenceWindow, noticeLong,
  type PxhMeDto, type PxhInput,
} from '@/features/extended-hours-pro/api'

type Load = { dto: PxhMeDto | null; failed: boolean; noPro: boolean }

function failLoad(e: unknown): Load {
  const noPro = errorStatus(e) === 404 && errorCode(e) === 'PROFESSIONAL_NOT_FOUND'
  if (!noPro) console.error('[meu-modo-dezembro] carregar', e)
  return { dto: null, failed: !noPro, noPro }
}

export default function MeuModoDezembroPage() {
  const [load, setLoad] = useState<Load | null>(null)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function carregar() {
    setLoad(null)
    fetchMe().then((dto) => setLoad({ dto, failed: false, noPro: false })).catch((e) => setLoad(failLoad(e)))
  }

  useEffect(() => {
    let vivo = true
    fetchMe()
      .then((dto) => { if (vivo) setLoad({ dto, failed: false, noPro: false }) })
      .catch((e) => { const l = failLoad(e); if (vivo) setLoad(l) })
    return () => { vivo = false }
  }, [])

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current) }, [])

  function salvar(input: PxhInput) {
    if (saving) return
    setSaving(true)
    setErr(null)
    saveMe(input)
      .then((dto) => {
        setLoad({ dto, failed: false, noPro: false })
        setEditing(false)
        if (toastTimer.current) clearTimeout(toastTimer.current)
        setToast('Salvo. O dono recebeu um aviso.')
        toastTimer.current = setTimeout(() => setToast(null), 2800)
      })
      .catch((e) => {
        console.error('[meu-modo-dezembro] salvar', e)
        setErr(errorText(e))
      })
      .finally(() => setSaving(false))
  }

  const dto = load?.dto ?? null
  const pro = dto?.professional ?? null
  const c = pro?.config ?? null
  const on = !!c?.active && c.dates.length > 0
  const ref = pro ? referenceWindow(pro, c?.dates ?? []) : null
  const from = c?.floorTime ?? ref?.start ?? null
  const until = c?.ceilTime ?? ref?.end ?? null
  const early = ref && c?.floorTime ? Math.max(0, hhmmToMin(ref.start) - hhmmToMin(c.floorTime)) : 0
  const late = ref && c?.ceilTime ? Math.max(0, hhmmToMin(c.ceilTime) - hhmmToMin(ref.end)) : 0
  const norm = ref ? Math.max(1, hhmmToMin(ref.end) - hhmmToMin(ref.start)) : 1

  return (
    <>
      <style>{XH_CSS}</style>
      <style>{PXH_CSS}</style>
      <div className="px-root">
        {editing ? (
          <button type="button" className="px-back" onClick={() => { setEditing(false); setErr(null) }}><ChevronLeft size={18} aria-hidden />Meu Modo Dezembro</button>
        ) : (
          <Link href="/dashboard/agenda" className="px-back"><ChevronLeft size={18} aria-hidden />Agenda</Link>
        )}
        <span className="px-eyebrow px-m" style={{ display: 'block' }}>Minha agenda</span>
        <h1 className="px-h1 px-d">{editing ? 'Mudar meus horários' : 'Meu Modo Dezembro'}</h1>

        {load === null && <div className="px-stack"><div className="px-skel" aria-busy="true" aria-label="Carregando" /><div className="px-skel" /></div>}

        {load?.noPro && (
          <div className="px-stack"><div className="px-msg" role="alert">Seu acesso não está ligado a um profissional da equipe, então não há Modo Dezembro para você.</div></div>
        )}

        {load?.failed && (
          <div className="px-stack">
            <div className="px-msg" role="alert">
              Não deu para abrir agora.
              <div><button type="button" className="px-btn" style={{ marginTop: 12 }} onClick={carregar}>Tentar de novo</button></div>
            </div>
          </div>
        )}

        {dto && pro && editing && (
          <div className="px-stack">
            <PxhEditor
              pro={pro}
              year={dto.year}
              today={dto.today}
              limits={dto.limits}
              canToggle={false}
              saving={saving}
              error={err}
              saveLabel="Salvar meus horários"
              note="O dono recebe um aviso quando você muda."
              onSave={(input) => salvar(input)}
              onCancel={() => { setEditing(false); setErr(null) }}
            />
          </div>
        )}

        {dto && pro && !editing && (
          <div className="px-stack">
            {on && c ? (
              <div className="px-hero">
                <div className="px-row">
                  <FlameIcon size={30} />
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <span className="s">Ligado em {c.dates.length} {c.dates.length === 1 ? 'dia' : 'dias'}</span>
                    <span className="big px-num">{from} às {until}</span>
                  </span>
                </div>
                {ref && (
                  <div className="track" aria-hidden>
                    {early > 0 && <span className="e" style={{ flex: early }} />}
                    <span className="n" style={{ flex: norm }} />
                    {late > 0 && <span className="l" style={{ flex: late }} />}
                  </div>
                )}
                <div className="legend px-num">
                  <span>{c.floorTime ? `Mais cedo ${c.floorTime}` : 'Sem horário mais cedo'}</span>
                  {ref && <span>Normal {ref.start}–{ref.end}</span>}
                  <span>{c.ceilTime ? `Mais tarde ${c.ceilTime}` : 'Sem horário mais tarde'}</span>
                </div>
              </div>
            ) : (
              <div className="px-msg">
                <b style={{ color: '#111114' }}>{c?.active ? 'Ligado, mas sem dias escolhidos.' : 'Desligado para você.'}</b>{' '}
                {c?.active
                  ? 'Escolha os dias de dezembro em "Mudar meus horários".'
                  : 'Quem liga é o dono ou o gerente. Você já pode deixar seus dias e horários prontos.'}
              </div>
            )}

            {c && c.dates.length > 0 && (
              <div className="px-list">
                <span className="px-cap px-m head">Próximos dias</span>
                {c.dates.slice(0, 12).map((d) => {
                  const w = dayWindow(pro.hours, weekdayOf(d))
                  const a = c.floorTime ?? w?.start
                  const b = c.ceilTime ?? w?.end
                  return (
                    <div key={d} className="px-day">
                      <span className="d px-num">{dayLabel(d)}</span>
                      <span className="t px-num">{w ? `${a} às ${b}` : 'Folga na Equipe: não abre'}</span>
                      {w && <FlameIcon size={16} />}
                    </div>
                  )
                })}
                {c.dates.length > 12 && <div className="px-day"><span className="t">e mais {c.dates.length - 12} {c.dates.length - 12 === 1 ? 'dia' : 'dias'}</span></div>}
              </div>
            )}

            {c && (
              <div className="px-card">
                <span className="px-hint">Cliente marca horário estendido até</span>
                <b style={{ fontSize: 16 }}>{noticeLong(c.noticeMinutes)}</b>
              </div>
            )}

            <div className="px-warn">Diminuir não cancela quem já marcou. Esses clientes continuam na sua agenda.</div>

            <div className="px-save">
              <button type="button" className="px-btn" onClick={() => { setErr(null); setEditing(true) }}>Mudar meus horários</button>
              <span className="note">O dono recebe um aviso quando você muda.</span>
            </div>
          </div>
        )}
      </div>
      {toast && <div className="px-toast" role="status">{toast}</div>}
    </>
  )
}
