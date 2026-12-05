'use client'
// src/app/dashboard/configuracoes/modo-dezembro/profissionais/page.tsx
// @eligi:pxh-fe-team — Modo Dezembro por profissional, visao da equipe (direcao C)
// + editor (direcao A). Dono e gerente ligam, desligam e editam; o back confere
// o cargo e devolve 403 para os outros (aqui so mostramos a mensagem).
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, AlertTriangle } from 'lucide-react'
import { FlameIcon, XH_CSS } from '@/features/extended-hours/ui'
import { PXH_CSS } from '@/features/extended-hours-pro/styles'
import { PxAvatar, PxDayBar } from '@/features/extended-hours-pro/parts'
import PxhEditor from '@/features/extended-hours-pro/PxhEditor'
import {
  fetchTeam, saveTeamMember, errorText, errorStatus, firstName, referenceWindow, datesSummary, noticeLong,
  type PxhTeamDto, type PxhInput,
} from '@/features/extended-hours-pro/api'

type Load = { dto: PxhTeamDto | null; failed: boolean; forbidden: boolean }

function shortRange(floor: string | null, ceil: string | null, ref: { start: string; end: string } | null): string {
  const a = (floor ?? ref?.start ?? '').slice(0, 2)
  const b = (ceil ?? ref?.end ?? '').slice(0, 2)
  return a && b ? `${a}–${b}h` : ''
}

function whenLabel(iso: string): string {
  const d = new Date(iso)
  const dd = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })
  const hh = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
  return `${dd} às ${hh}`
}

export default function PxhTeamPage() {
  const [load, setLoad] = useState<Load | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [startOn, setStartOn] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function carregar() {
    setLoad(null)
    fetchTeam()
      .then((dto) => setLoad({ dto, failed: false, forbidden: false }))
      .catch((e) => {
        const forbidden = errorStatus(e) === 403
        if (!forbidden) console.error('[modo-dezembro-pro] carregar', e)
        setLoad({ dto: null, failed: !forbidden, forbidden })
      })
  }

  useEffect(() => {
    let vivo = true
    fetchTeam()
      .then((dto) => { if (vivo) setLoad({ dto, failed: false, forbidden: false }) })
      .catch((e) => {
        const forbidden = errorStatus(e) === 403
        if (!forbidden) console.error('[modo-dezembro-pro] carregar', e)
        if (vivo) setLoad({ dto: null, failed: !forbidden, forbidden })
      })
    return () => { vivo = false }
  }, [])

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current) }, [])

  function avisar(t: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast(t)
    toastTimer.current = setTimeout(() => setToast(null), 2800)
  }

  function abrir(id: string, on = false) {
    setErr(null)
    setStartOn(on)
    setEditId(id)
    window.scrollTo({ top: 0 })
  }

  function salvar(id: string, input: PxhInput, active: boolean) {
    if (saving) return
    setSaving(true)
    setErr(null)
    saveTeamMember(id, { ...input, active })
      .then((dto) => {
        setLoad({ dto, failed: false, forbidden: false })
        const p = dto.professionals.find((x) => x.id === id)
        setEditId(null)
        avisar(p ? `Modo Dezembro de ${firstName(p.name)} ${p.config?.active ? 'salvo' : 'desligado'}` : 'Salvo')
      })
      .catch((e) => {
        console.error('[modo-dezembro-pro] salvar', e)
        setErr(errorText(e))
      })
      .finally(() => setSaving(false))
  }

  const dto = load?.dto ?? null
  const editing = dto && editId ? dto.professionals.find((p) => p.id === editId) ?? null : null
  const onCount = dto ? dto.professionals.filter((p) => p.config?.active && p.config.dates.length > 0).length : 0
  const selfPro = dto?.lastSelfChange ? dto.professionals.find((p) => p.id === dto.lastSelfChange!.professionalId) : null

  return (
    <>
      <style>{XH_CSS}</style>
      <style>{PXH_CSS}</style>
      <div className="px-root">
        {editing ? (
          <button type="button" className="px-back" onClick={() => { setEditId(null); setErr(null) }}>
            <ChevronLeft size={18} aria-hidden />Equipe
          </button>
        ) : (
          <Link href="/dashboard/configuracoes/modo-dezembro" className="px-back"><ChevronLeft size={18} aria-hidden />Modo Dezembro</Link>
        )}
        <span className="px-eyebrow px-m" style={{ display: 'block' }}>Configurações · agenda</span>
        <h1 className="px-h1 px-d">{editing ? `Modo Dezembro de ${firstName(editing.name)}` : 'Modo Dezembro por profissional'}</h1>
        {!editing && dto && (
          <p className="px-lead">
            {onCount} de {dto.professionals.length} {dto.professionals.length === 1 ? 'profissional' : 'profissionais'} com horário estendido.
            Cada um pode abrir horários mais cedo e mais tarde nos dias que escolher.
          </p>
        )}

        {load === null && <div className="px-stack"><div className="px-skel" aria-busy="true" aria-label="Carregando" /><div className="px-skel" /></div>}

        {load?.forbidden && (
          <div className="px-stack"><div className="px-msg" role="alert">Só o dono ou o gerente configuram o Modo Dezembro da equipe.</div></div>
        )}

        {load?.failed && (
          <div className="px-stack">
            <div className="px-msg" role="alert">
              Não deu para abrir agora.
              <div><button type="button" className="px-btn" style={{ marginTop: 12 }} onClick={carregar}>Tentar de novo</button></div>
            </div>
          </div>
        )}

        {dto && editing && (
          <div className="px-stack">
            <div className="px-pick" role="group" aria-label="Profissional">
              {dto.professionals.map((p) => (
                <button key={p.id} type="button" aria-pressed={p.id === editing.id} onClick={() => abrir(p.id)}>
                  {p.config?.active && <FlameIcon size={14} />}{firstName(p.name)}
                </button>
              ))}
            </div>
            <PxhEditor
              key={`${editing.id}-${startOn ? 'on' : 'k'}-${editing.config?.updatedAt ?? 'new'}`}
              pro={editing}
              year={dto.year}
              today={dto.today}
              limits={dto.limits}
              canToggle
              startOn={startOn}
              saving={saving}
              error={err}
              saveLabel={`Salvar o Modo Dezembro de ${firstName(editing.name)}`}
              onSave={(input, active) => salvar(editing.id, input, active)}
              onCancel={() => { setEditId(null); setErr(null) }}
            />
          </div>
        )}

        {dto && !editing && (
          <div className="px-stack">
            {selfPro && dto.lastSelfChange && (
              <button type="button" className="px-alert" onClick={() => abrir(selfPro.id)}>
                <AlertTriangle size={18} color="#b45309" aria-hidden style={{ flexShrink: 0 }} />
                <span style={{ flex: 1 }}><b>{firstName(selfPro.name)} mudou o próprio Modo Dezembro</b> em {whenLabel(dto.lastSelfChange.at)}.</span>
                <span className="go">Ver</span>
              </button>
            )}

            {dto.professionals.length === 0 && <div className="px-msg">Nenhum profissional ativo na equipe.</div>}

            {dto.professionals.map((p) => {
              const c = p.config
              const on = !!c?.active && c.dates.length > 0
              const ref = referenceWindow(p, c?.dates ?? [])
              const name = firstName(p.name)
              if (!on) {
                return (
                  <div key={p.id} className="px-card">
                    <div className="px-row">
                      <PxAvatar p={p} />
                      <span className="px-who">
                        <b>{p.name}</b>
                        <span className="st">{c?.active ? 'Ligado, sem dias' : 'Desligado'}{ref ? ` · ${ref.start} a ${ref.end}` : ''}</span>
                      </span>
                      <button type="button" className="px-btn sm" style={{ padding: '0 16px' }} onClick={() => abrir(p.id, true)}>Ligar</button>
                    </div>
                    {!p.availableOnline && <span className="px-hint">{name} não aparece no link online: o horário estendido só vale no painel.</span>}
                  </div>
                )
              }
              return (
                <div key={p.id} className="px-card on">
                  <div className="px-row">
                    <PxAvatar p={p} fire />
                    <span className="px-who">
                      <b>{p.name}</b>
                      <span className="st on">Ligado · {c!.dates.length} {c!.dates.length === 1 ? 'dia' : 'dias'}</span>
                    </span>
                    <span className="px-range px-num">{shortRange(c!.floorTime, c!.ceilTime, ref)}</span>
                  </div>
                  <PxDayBar window={ref} floor={c!.floorTime} ceil={c!.ceilTime} />
                  <div className="px-chips">
                    <span className="px-chip">{datesSummary(c!.dates)}</span>
                    <span className="px-chip">Marca até {noticeLong(c!.noticeMinutes)}</span>
                    {!p.availableOnline && <span className="px-chip">Fora do link online</span>}
                  </div>
                  <button type="button" className="px-btn ghost sm" onClick={() => abrir(p.id)}>Editar o de {name}</button>
                </div>
              )
            })}
          </div>
        )}
      </div>
      {toast && <div className="px-toast" role="status">{toast}</div>}
    </>
  )
}
