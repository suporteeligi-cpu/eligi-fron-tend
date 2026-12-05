'use client'
// src/features/extended-hours-pro/PxhEditor.tsx
// @eligi:pxh-fe-editor — editor do Modo Dezembro de UM profissional (direcao A).
// Dono/gerente: com interruptor (liga e desliga). Profissional: sem interruptor
// (o back nao aceita "active" no /me). O back confere tudo de novo; aqui so
// avisamos antes do envio.
import { useState } from 'react'
import { FlameIcon } from '@/features/extended-hours/ui'
import {
  dayWindow, decemberWeeks, firstName, hhmmToMin, localError, minToHhmm, noticeLabel, spanLabel,
  referenceWindow, weekdayOf, datesSummary,
  type PxhInput, type PxhLimits, type PxhProfessional,
} from './api'

const WD_HEAD = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
const STEP = 30
const DEFAULT_CEIL = '22:00'

type Props = {
  pro: PxhProfessional
  year: number
  today: string
  limits: PxhLimits
  canToggle: boolean
  saving: boolean
  error: string | null
  saveLabel: string
  note?: string
  onSave: (input: PxhInput, active: boolean) => void
  onCancel?: () => void
  /** Liga ao abrir (botao "Ligar" da lista da equipe). */
  startOn?: boolean
}

function TimeRow({
  label, value, min, max, onChange, onClear, aria,
}: {
  label: string
  value: string
  min: string
  max: string
  onChange: (v: string) => void
  onClear: () => void
  aria: string
}) {
  const v = hhmmToMin(value)
  const lo = hhmmToMin(min)
  const hi = hhmmToMin(max)
  const down = () => onChange(minToHhmm(Math.max(lo, v % STEP === 0 ? v - STEP : v - (v % STEP))))
  const up = () => {
    const next = v % STEP === 0 ? v + STEP : v + (STEP - (v % STEP))
    onChange(minToHhmm(Math.min(hi, next)))
  }
  return (
    <div className="px-time">
      <div className="lbl">
        <span className="k">
          {label}
          <button type="button" className="px-link" onClick={onClear} aria-label={`Tirar ${label.toLowerCase()}`}>Tirar</button>
        </span>
        <input
          type="time"
          step={300}
          min={min}
          max={max}
          value={value}
          aria-label={aria}
          onChange={(e) => { if (/^\d{2}:\d{2}$/.test(e.target.value)) onChange(e.target.value) }}
        />
      </div>
      <button type="button" className="px-step" aria-label={`${aria}: 30 minutos antes`} disabled={v <= lo} onClick={down}>−</button>
      <button type="button" className="px-step" aria-label={`${aria}: 30 minutos depois`} disabled={v >= hi} onClick={up}>+</button>
    </div>
  )
}

export default function PxhEditor({
  pro, year, today, limits, canToggle, saving, error, saveLabel, note, onSave, onCancel, startOn,
}: Props) {
  const cfg = pro.config
  const [active, setActive] = useState<boolean>(() => (startOn ? true : !!cfg?.active))
  const [dates, setDates] = useState<string[]>(() => cfg?.dates ?? [])
  const [floor, setFloor] = useState<string | null>(() => cfg?.floorTime ?? null)
  const [ceil, setCeil] = useState<string | null>(() => (cfg ? cfg.ceilTime : DEFAULT_CEIL))
  const [notice, setNotice] = useState<number>(() => cfg?.noticeMinutes ?? limits.noticeDefault)
  const [touched, setTouched] = useState(false)

  const name = firstName(pro.name)
  const ref = referenceWindow(pro, dates)
  const isWorkDay = (d: string) => dayWindow(pro.hours, weekdayOf(d)) !== null
  const usable = (d: string) => d >= today && isWorkDay(d)

  const input: PxhInput = { dates: [...dates].sort(), floorTime: floor, ceilTime: ceil, noticeMinutes: notice }
  const local = localError(input, canToggle ? active : false, limits)

  const early = floor && ref ? hhmmToMin(ref.start) - hhmmToMin(floor) : 0
  const late = ceil && ref ? hhmmToMin(ceil) - hhmmToMin(ref.end) : 0

  function toggleDay(d: string) {
    setTouched(true)
    setDates((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))
  }

  function quick(from: number, to: number) {
    setTouched(true)
    const out: string[] = []
    for (let i = from; i <= to; i++) {
      const d = `${year}-12-${String(i).padStart(2, '0')}`
      if (usable(d)) out.push(d)
    }
    setDates(out)
  }

  const floorMax = ceil ? minToHhmm(hhmmToMin(ceil) - STEP) : '23:00'
  const ceilMin = floor ? minToHhmm(hhmmToMin(floor) + STEP) : '06:00'
  const startFloor = () => {
    setTouched(true)
    const base = ref ? hhmmToMin(ref.start) - 60 : 8 * 60
    setFloor(minToHhmm(Math.max(hhmmToMin(limits.floorMin), base - (base % STEP))))
  }
  const startCeil = () => {
    setTouched(true)
    const base = ref ? hhmmToMin(ref.end) + 120 : 22 * 60
    setCeil(minToHhmm(Math.min(hhmmToMin(limits.ceilMax), base)))
  }

  const weeks = decemberWeeks(year)
  const showWarn = canToggle ? active : !!cfg?.active

  return (
    <div className="px-stack" style={{ marginTop: 0 }}>
      {canToggle && (
        <div className={`px-onoff${active ? '' : ' off'}`}>
          <FlameIcon size={26} color={active ? undefined : '#b4b4bc'} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>{active ? `Ligado para ${name}` : `Desligado para ${name}`}</b>
            <span className="s">{active ? `${dates.length} ${dates.length === 1 ? 'dia' : 'dias'} em dezembro` : 'Ligue para abrir horários fora do normal'}</span>
          </span>
          <button
            type="button"
            role="switch"
            className="px-sw"
            aria-checked={active}
            aria-label={`Modo Dezembro de ${name}`}
            onClick={() => { setTouched(true); setActive((a) => !a) }}
          >
            <i aria-hidden />
          </button>
        </div>
      )}

      <section className="px-card" aria-label={`O dia de ${name}`}>
        <span className="px-cap px-m">O dia de {name}</span>
        {floor !== null ? (
          <TimeRow
            label="Mais cedo"
            aria="Horário mais cedo"
            value={floor}
            min={limits.floorMin}
            max={floorMax < limits.floorMin ? limits.floorMin : floorMax}
            onChange={(v) => { setTouched(true); setFloor(v) }}
            onClear={() => { setTouched(true); setFloor(null) }}
          />
        ) : (
          <div className="px-none">
            <span className="t">Não abre mais cedo</span>
            <button type="button" className="px-btn ghost sm" onClick={startFloor}>Abrir mais cedo</button>
          </div>
        )}
        {floor !== null && ref && (
          <div className={`px-extra${early > 0 ? '' : ' mute'}`}>
            {early > 0 ? `${spanLabel(early)} a mais de manhã` : `Igual ou depois das ${ref.start}: não abre fila de manhã`}
          </div>
        )}
        <div className="px-norm">
          <b className="px-num">{ref ? `Horário de ${name} · ${ref.start} às ${ref.end}` : `${name} não tem horário na Equipe`}</b>
          <span>vem da Equipe, não muda aqui</span>
        </div>
        {ceil !== null && ref && (
          <div className={`px-extra${late > 0 ? '' : ' mute'}`}>
            {late > 0 ? `${spanLabel(late)} a mais à noite` : `Igual ou antes das ${ref.end}: não abre fila à noite`}
          </div>
        )}
        {ceil !== null ? (
          <TimeRow
            label="Mais tarde"
            aria="Horário mais tarde"
            value={ceil}
            min={ceilMin}
            max={limits.ceilMax}
            onChange={(v) => { setTouched(true); setCeil(v) }}
            onClear={() => { setTouched(true); setCeil(null) }}
          />
        ) : (
          <div className="px-none">
            <span className="t">Não abre mais tarde</span>
            <button type="button" className="px-btn ghost sm" onClick={startCeil}>Abrir mais tarde</button>
          </div>
        )}
        <span className="px-hint">Toque no horário para digitar qualquer um, como 05:45. Vai de {limits.floorMin} a {limits.ceilMax}.</span>
      </section>

      <section className="px-card" aria-label="Dias de dezembro">
        <span className="px-cap px-m">Dias · dezembro</span>
        <div className="px-quick">
          <button type="button" onClick={() => quick(18, 24)}>Semana do Natal</button>
          <button type="button" onClick={() => quick(26, 31)}>Fim de ano</button>
          <button type="button" onClick={() => quick(1, 31)}>Dezembro todo</button>
          {dates.length > 0 && <button type="button" onClick={() => { setTouched(true); setDates([]) }}>Limpar</button>}
        </div>
        <div className="px-cal" role="group" aria-label="Escolha os dias">
          {WD_HEAD.map((w, i) => <span key={`h${i}`} className="wd px-m" aria-hidden>{w}</span>)}
          {weeks.flat().map((d, i) => {
            if (!d) return <span key={`e${i}`} aria-hidden />
            const on = dates.includes(d)
            const past = d < today
            const work = isWorkDay(d)
            const disabled = !on && (past || !work)
            const cls = past ? 'past' : !work ? 'off' : undefined
            const n = Number(d.slice(8, 10))
            return (
              <button
                key={d}
                type="button"
                className={cls}
                aria-pressed={on}
                disabled={disabled}
                aria-label={`${n} de dezembro${!work ? ', folga' : ''}${past ? ', já passou' : ''}`}
                onClick={() => toggleDay(d)}
              >
                {n}
              </button>
            )
          })}
        </div>
        <span className="px-hint">
          {dates.length > 0 ? `Escolhidos: ${datesSummary(dates)}. ` : ''}
          Listrado: folga de {name} (o Modo Dezembro não abre dia de folga).
        </span>
      </section>

      <section className="px-card" aria-label="Antecedência">
        <span className="px-cap px-m">O cliente marca até</span>
        <div className="px-notice" role="group" aria-label="Antecedência">
          {limits.noticeOptions.map((m) => (
            <button key={m} type="button" aria-pressed={notice === m} onClick={() => { setTouched(true); setNotice(m) }}>
              {noticeLabel(m)}{m === limits.noticeOptions[0] ? ' antes' : ''}
            </button>
          ))}
        </div>
        <span className="px-hint">Só nos horários estendidos. No resto do dia vale a regra de agendamento da loja. Mais cedo que o horário normal só dá para marcar até o dia anterior.</span>
      </section>

      {showWarn && (floor || ceil) && (
        <div className="px-warn">
          {floor && early > 0 ? `A loja precisa estar aberta às ${floor} nesses dias. ` : ''}
          Diminuir ou desligar não cancela quem já marcou: esses clientes continuam na agenda.
        </div>
      )}

      {(local && (touched || active)) && <div className="px-err" role="alert">{local}</div>}
      {error && <div className="px-err" role="alert">{error}</div>}

      <div className="px-save">
        <button type="button" className="px-btn" disabled={saving || !!local} onClick={() => onSave(input, active)}>
          {saving ? 'Salvando…' : saveLabel}
        </button>
        {onCancel && <button type="button" className="px-btn ghost" disabled={saving} onClick={onCancel}>Cancelar</button>}
        {note && <span className="note">{note}</span>}
      </div>
    </div>
  )
}
