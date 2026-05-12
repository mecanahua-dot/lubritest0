'use client'

import { useState, useRef, useEffect } from 'react'

const WA = 'https://wa.me/51999999999?text=Hola%2C%20quiero%20probar%20lubriTest'
const SIM_KEY = 'lbt_sim_v1'

// ─── TYPES ──────────────────────────────────────────────────
type SimState = 'idle' | 'capturando' | 'confirmando' | 'exito'

interface SimProduct { id: string; name: string; variant: string; price: number }
interface SimItem extends SimProduct { qty: number; shaking: boolean }
interface SimSession {
  sessionId: string
  startedAt: number
  firstInteractionAt: number | null
  confirmedAt: number | null
  completedAt: number | null
  abandonedAt: number | null
  correctionCount: number
  errorRecoveryCount: number
  searchCount: number
  addedProducts: number
  reachedConfirm: boolean
  completedFlow: boolean
  timeToConfirmMs: number | null
  feedback: 'easy' | 'missing' | 'slow' | null
}

// ─── CATALOG & INITIAL ORDER ────────────────────────────────
const CATALOG: SimProduct[] = [
  { id: 'p1', name: 'Ursa Super 25W-50',      variant: 'Balde 5L',    price: 40 },
  { id: 'p2', name: 'Ursa Super 20W-50',      variant: 'Balde 5L',    price: 38 },
  { id: 'p3', name: 'Delo 400 SDE 15W-40',    variant: 'Caja 12×1L', price: 52 },
  { id: 'p4', name: 'Delo 400 XLE 10W-30',    variant: 'Caja 12×1L', price: 55 },
  { id: 'p5', name: 'Texamatic 9005',          variant: 'Bidón 5L',   price: 53.75 },
  { id: 'p6', name: 'Meropa 220',              variant: 'Balde 18L',  price: 185 },
  { id: 'p7', name: 'Rando HDZ 46',           variant: 'Balde 5L',   price: 62 },
  { id: 'p8', name: 'Caltex Havoline 20W-50', variant: 'Caja 24×1L', price: 48 },
]

const INITIAL_ITEMS: SimItem[] = [
  { id: 'p1', name: 'Ursa Super 25W-50',   variant: 'Balde 5L',    price: 40,    qty: 8, shaking: false },
  { id: 'p3', name: 'Delo 400 SDE 15W-40', variant: 'Caja 12×1L', price: 52,    qty: 6, shaking: false },
  { id: 'p5', name: 'Texamatic 9005',       variant: 'Bidón 5L',   price: 53.75, qty: 4, shaking: false },
]

// ─── HELPERS ────────────────────────────────────────────────
const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function fmtMs(ms: number): string {
  const s = Math.floor(ms / 1000)
  const m = Math.floor(s / 60)
  return m > 0 ? `${m} min ${s % 60} seg` : `${s} seg`
}

function genId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

function saveSession(s: SimSession) {
  try {
    const prev: SimSession[] = JSON.parse(localStorage.getItem(SIM_KEY) ?? '[]')
    const idx = prev.findIndex(e => e.sessionId === s.sessionId)
    if (idx >= 0) prev[idx] = s; else prev.push(s)
    localStorage.setItem(SIM_KEY, JSON.stringify(prev))
  } catch {}
}

function makeSession(): SimSession {
  return {
    sessionId: genId(),
    startedAt: Date.now(),
    firstInteractionAt: null,
    confirmedAt: null,
    completedAt: null,
    abandonedAt: null,
    correctionCount: 0,
    errorRecoveryCount: 0,
    searchCount: 0,
    addedProducts: 0,
    reachedConfirm: false,
    completedFlow: false,
    timeToConfirmMs: null,
    feedback: null,
  }
}

// ─── ICONS ──────────────────────────────────────────────────
function IconWA({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`fill-current ${className}`}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  )
}

function IconCheck() {
  return (
    <svg viewBox="0 0 20 20" className="w-4 h-4 fill-current">
      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
    </svg>
  )
}

function IconChevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className={`w-5 h-5 fill-current transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>
      <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
    </svg>
  )
}

// ─── NAVBAR ─────────────────────────────────────────────────
function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 32)
    window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [])
  return (
    <nav className={`fixed inset-x-0 top-0 z-50 transition-all duration-200 ${scrolled ? 'bg-white/96 shadow-sm backdrop-blur-sm' : ''}`}>
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-5">
        <span className={`text-xl font-black tracking-tight ${scrolled ? 'text-[#0F2044]' : 'text-white'}`}>
          lubri<span className="text-[#FF8F00]">Test</span>
        </span>
        <a href={WA} target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-xl bg-[#FF8F00] px-4 py-2 text-sm font-bold text-white active:scale-95 transition-transform">
          <IconWA className="w-4 h-4" />
          Quiero probarlo
        </a>
      </div>
    </nav>
  )
}

// ─── L1 HERO ────────────────────────────────────────────────
function Hero() {
  return (
    <section className="bg-[#0F2044] px-5 pb-20 pt-28 text-center">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/70">
          <span className="pulse-dot size-2 rounded-full bg-[#FF8F00]" />
          Piloto abierto · Lima Sur · Distribuidoras de lubricantes
        </div>

        <h1 className="mb-5 text-[38px] font-black leading-[1.1] tracking-tight text-white">
          ¿Seguís re-digitando<br />pedidos a medianoche?
        </h1>

        <p className="mb-9 text-[18px] leading-relaxed text-white/70">
          Probalo acá como si estuvieras en campo.<br />
          <strong className="text-white">Sin registro. Sin descarga.</strong>
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <a href="#simulador"
            className="inline-flex items-center gap-2 rounded-2xl bg-[#FF8F00] px-8 py-4 text-[17px] font-black text-white shadow-xl active:scale-95 transition-transform">
            Probar el simulador →
          </a>
          <a href={WA} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl border border-white/20 px-6 py-4 text-[15px] font-bold text-white/80 active:scale-95 transition-transform">
            <IconWA className="w-4 h-4" />
            Quiero el piloto
          </a>
        </div>

        <div className="mt-8 flex justify-center gap-6 text-[12px] text-white/40">
          <span>📵 Sin señal</span>
          <span>🤖 Android</span>
          <span>⚡ ~3 min por pedido</span>
        </div>
      </div>
    </section>
  )
}

// ─── L2 SPEED CLAIM ─────────────────────────────────────────
function SpeedClaim() {
  return (
    <section className="bg-white px-5 py-14 border-b border-gray-100">
      <div className="mx-auto max-w-lg">
        <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-[#1565C0]">
          Datos del piloto Feb–Abr 2026 · Lima Sur
        </p>
        <h2 className="mb-10 text-[26px] font-black leading-tight text-[#0F2044]">
          Mismo tiempo en campo.<br />Cero tiempo de noche.
        </h2>

        <div className="space-y-5">
          {/* Con lubriTest */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[13px] font-bold text-gray-700">Con lubriTest</span>
              <span className="text-[13px] font-black text-green-600">3 min 18 seg</span>
            </div>
            <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 rounded-full" style={{ width: '18%' }} />
            </div>
            <p className="mt-1 text-[11px] text-gray-400">Solo la captura en campo. Después: 0 minutos.</p>
          </div>

          {/* Con el cuaderno */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[13px] font-bold text-gray-700">Con el cuaderno</span>
              <span className="text-[13px] font-black text-red-500">~3 min + 2 hs de noche</span>
            </div>
            <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-red-400 rounded-full" style={{ width: '100%' }} />
            </div>
            <p className="mt-1 text-[11px] text-gray-400">Captura en campo + re-digitación nocturna + errores de tipeo.</p>
          </div>
        </div>

        <div className="mt-8 rounded-2xl bg-[#0F2044]/5 border border-[#0F2044]/10 p-5">
          <p className="text-[13.5px] text-[#0F2044] leading-relaxed">
            <strong>Si en el simulador tardás más que con tu cuaderno, no seguimos.</strong><br />
            <span className="text-gray-500 text-[12px]">Medimos en el piloto. Vos decidís.</span>
          </p>
        </div>
      </div>
    </section>
  )
}

// ─── L3 + L4 SIMULADOR DE CAPTURA ───────────────────────────
function SimuladorCaptura() {
  const [simState, setSimState] = useState<SimState>('idle')
  const [items, setItems]       = useState<SimItem[]>(INITIAL_ITEMS.map(i => ({ ...i })))
  const [search, setSearch]     = useState('')
  const [minToast, setMinToast] = useState(false)
  const [session, setSession]   = useState<SimSession | null>(null)
  const sessionRef   = useRef<SimSession | null>(null)
  const searchRef    = useRef<HTMLInputElement>(null)
  const minToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [clockStr, setClockStr] = useState(() => {
    const d = new Date()
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
  })

  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date()
      setClockStr(`${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`)
    }, 10_000)
    return () => clearInterval(id)
  }, [])

  // Track abandonment
  useEffect(() => {
    const onUnload = () => {
      const s = sessionRef.current
      if (s && !s.completedFlow) {
        s.abandonedAt = Date.now()
        saveSession(s)
      }
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [])

  const total = items.reduce((s, i) => s + i.price * i.qty, 0)

  function upd(patch: Partial<SimSession>) {
    if (!sessionRef.current) return
    sessionRef.current = { ...sessionRef.current, ...patch }
    setSession({ ...sessionRef.current })
    saveSession(sessionRef.current)
  }

  function firstTouch() {
    if (!sessionRef.current?.firstInteractionAt) upd({ firstInteractionAt: Date.now() })
  }

  function showMinToast() {
    setMinToast(true)
    if (minToastTimer.current) clearTimeout(minToastTimer.current)
    minToastTimer.current = setTimeout(() => setMinToast(false), 1500)
  }

  function handleStart() {
    const s = makeSession()
    sessionRef.current = s
    setSession(s)
    setItems(INITIAL_ITEMS.map(i => ({ ...i })))
    setSearch('')
    setSimState('capturando')
  }

  function increment(idx: number) {
    firstTouch()
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, qty: Math.min(it.qty + 1, 99) } : it))
  }

  function decrement(idx: number) {
    firstTouch()
    if (items[idx].qty <= 1) {
      upd({ errorRecoveryCount: (sessionRef.current?.errorRecoveryCount ?? 0) + 1 })
      setItems(prev => prev.map((it, i) => i === idx ? { ...it, shaking: true } : it))
      showMinToast()
      setTimeout(() => {
        setItems(prev => prev.map((it, i) => i === idx ? { ...it, shaking: false } : it))
      }, 450)
      return
    }
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, qty: it.qty - 1 } : it))
  }

  function removeItem(idx: number) {
    firstTouch()
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  function handleSearch(val: string) {
    firstTouch()
    if (val.length > 0 && search.length === 0) {
      upd({ searchCount: (sessionRef.current?.searchCount ?? 0) + 1 })
    }
    setSearch(val)
  }

  function addProduct(p: SimProduct) {
    setItems(prev => [...prev, { ...p, qty: 1, shaking: false }])
    upd({ addedProducts: (sessionRef.current?.addedProducts ?? 0) + 1 })
    setSearch('')
  }

  function addFree(name: string) {
    if (!name.trim()) return
    addProduct({ id: `free-${Date.now()}`, name: name.trim(), variant: '', price: 0 })
  }

  function goConfirm() {
    upd({ reachedConfirm: true })
    setSimState('confirmando')
  }

  function goBack() {
    upd({ correctionCount: (sessionRef.current?.correctionCount ?? 0) + 1 })
    setSimState('capturando')
  }

  function confirm() {
    const now = Date.now()
    upd({
      confirmedAt: now,
      completedAt: now,
      completedFlow: true,
      timeToConfirmMs: sessionRef.current ? now - sessionRef.current.startedAt : null,
    })
    setSimState('exito')
  }

  function giveFeedback(f: 'easy' | 'missing' | 'slow') {
    upd({ feedback: f })
  }

  function restart() {
    setSimState('idle')
    setSession(null)
    sessionRef.current = null
    setSearch('')
    setMinToast(false)
  }

  const filtered = search
    ? CATALOG.filter(p =>
        norm(p.name).includes(norm(search)) ||
        norm(p.variant).includes(norm(search))
      ).slice(0, 5)
    : []

  // ── Phone content per state ──────────────────────────────
  function phoneContent() {
    if (simState === 'idle') return (
      <div className="flex flex-col h-full items-center justify-center px-5 gap-4 text-center">
        <div className="text-4xl">📦</div>
        <div>
          <div className="text-[13px] font-black text-gray-900">Ferretería Castro</div>
          <div className="text-[11px] text-gray-400 mt-0.5">Villa El Salvador · 3 productos pre-cargados</div>
        </div>
        <p className="text-[11.5px] text-gray-500 leading-relaxed">
          Tomá el pedido como si estuvieras<br />con el cliente. Sin instrucciones.
        </p>
        <button onClick={handleStart}
          className="w-full bg-[#1565C0] text-white text-[12px] font-black py-3 rounded-xl active:bg-blue-800 transition-colors">
          Empezar pedido →
        </button>
        <p className="text-[9px] text-gray-400">~3 min · sin señal · sin login</p>
      </div>
    )

    if (simState === 'capturando') return (
      <div className="flex flex-col h-full relative">
        {/* "Mínimo 1" toast */}
        {minToast && (
          <div className="absolute inset-x-0 top-10 flex justify-center z-30 pointer-events-none">
            <span className="bg-gray-900 text-white text-[9px] font-bold px-3 py-1.5 rounded-full shadow-lg">
              Mínimo 1
            </span>
          </div>
        )}

        {/* Store header */}
        <div className="bg-[#1565C0] text-white px-3 py-2 flex-shrink-0">
          <div className="text-[10px] font-black">Ferretería Castro · VES</div>
          <div className="text-[8px] opacity-70">Último pedido: hace 7 días</div>
        </div>

        {/* Search */}
        <div className="px-2.5 pt-2 flex-shrink-0">
          <div className="bg-gray-100 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
            <span className="text-gray-400 text-[9px]">🔍</span>
            <input
              ref={searchRef}
              value={search}
              onChange={e => handleSearch(e.target.value)}
              className="flex-1 bg-transparent text-[9px] outline-none text-gray-700 placeholder-gray-400 min-w-0"
              placeholder="Buscar y agregar producto..."
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-gray-400 text-[10px] px-0.5 flex-shrink-0">✕</button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {search ? (
            <>
              {filtered.length > 0
                ? filtered.map(p => (
                    <button key={p.id} onClick={() => addProduct(p)}
                      className="w-full px-2.5 py-2 text-left border-b border-gray-100 active:bg-blue-50">
                      <div className="text-[9px] font-semibold text-gray-800">{p.name}</div>
                      <div className="text-[7.5px] text-gray-400">{p.variant} · S/. {p.price.toFixed(2)}</div>
                    </button>
                  ))
                : (
                  <div className="px-2.5 py-3 text-[9px] text-gray-400">
                    No encontrado —{' '}
                    <button onClick={() => addFree(search)} className="text-[#1565C0] font-bold underline">
                      Agregar igual
                    </button>
                  </div>
                )
              }
            </>
          ) : (
            <>
              <div className="text-[7.5px] font-bold uppercase tracking-wider text-gray-400 px-2.5 pt-2 pb-1">
                Pre-cargado del último pedido
              </div>
              {items.map((item, i) => (
                <div key={`${item.id}-${i}`}
                  className={`flex items-center gap-1 px-2 py-1.5 border-b border-gray-100 ${item.shaking ? 'animate-shake' : ''}`}>
                  <div className="flex-1 min-w-0">
                    <div className="text-[8.5px] font-semibold text-gray-800 leading-tight truncate">{item.name}</div>
                    {item.variant && <div className="text-[7.5px] text-gray-400">{item.variant}</div>}
                  </div>
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    <button onClick={() => decrement(i)}
                      className="size-[18px] rounded bg-[#1565C0] text-white text-[11px] font-bold flex items-center justify-center active:bg-blue-800">−</button>
                    <span className="text-[11px] font-black w-5 text-center tabular-nums">{item.qty}</span>
                    <button onClick={() => increment(i)}
                      className="size-[18px] rounded bg-[#1565C0] text-white text-[11px] font-bold flex items-center justify-center active:bg-blue-800">+</button>
                  </div>
                  <div className="text-[8px] font-bold text-gray-600 w-8 text-right flex-shrink-0 tabular-nums">
                    S/.{(item.price * item.qty).toFixed(0)}
                  </div>
                  <button onClick={() => removeItem(i)}
                    className="text-gray-300 text-[11px] pl-1 active:text-red-400 flex-shrink-0 leading-none">✕</button>
                </div>
              ))}
              <button
                onClick={() => { firstTouch(); setTimeout(() => searchRef.current?.focus(), 50) }}
                className="w-full flex items-center gap-1.5 px-2.5 py-2 text-[#1565C0] text-[9px] font-bold active:bg-blue-50">
                <span className="size-4 rounded-full bg-[#1565C0] text-white flex items-center justify-center text-[11px] leading-none flex-shrink-0">+</span>
                Agregar producto
              </button>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#0F2044] px-3 py-2 flex items-center justify-between flex-shrink-0">
          <div>
            <div className="text-[7px] text-white/60">Total</div>
            <div className="text-[13px] font-black text-white tabular-nums">S/. {total.toFixed(0)}</div>
          </div>
          <button onClick={goConfirm}
            className="bg-[#FF8F00] text-white text-[8.5px] font-black px-2.5 py-1.5 rounded-lg active:bg-amber-600 transition-colors">
            Confirmar con cliente →
          </button>
        </div>
      </div>
    )

    if (simState === 'confirmando') return (
      <div className="flex flex-col h-full">
        <div className="bg-[#1B5E20] text-white px-3 py-1.5 text-[9px] font-bold text-center flex-shrink-0">
          ↩ Mostrá esta pantalla al cliente
        </div>
        <div className="flex-1 overflow-y-auto min-h-0 px-3 pt-2.5">
          <div className="border-2 border-[#1565C0] rounded-xl p-3">
            <div className="text-[10px] font-black text-[#1565C0] uppercase mb-0.5">Ferretería Castro</div>
            <div className="text-[8px] text-gray-400 mb-2">{clockStr}</div>
            <div className="border-t border-gray-200 pt-2 space-y-1.5">
              {items.map((item, i) => (
                <div key={i} className="flex justify-between text-[9px]">
                  <span className="text-gray-700 flex-1 min-w-0 truncate pr-1">{item.name}</span>
                  <span className="font-bold flex-shrink-0 tabular-nums">×{item.qty}</span>
                  <span className="text-gray-500 ml-2 flex-shrink-0 tabular-nums">
                    S/.{(item.price * item.qty).toFixed(0)}
                  </span>
                </div>
              ))}
              <div className="border-t border-gray-800 pt-1.5 flex justify-between">
                <span className="text-[10px] font-black">TOTAL</span>
                <span className="text-[11px] font-black text-[#1565C0] tabular-nums">S/. {total.toFixed(0)}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="px-3 pb-3 pt-2 flex-shrink-0">
          <button onClick={confirm}
            className="w-full bg-[#16A34A] rounded-xl py-3 text-white text-[11px] font-black text-center active:bg-green-800 transition-colors">
            ✓ &nbsp;CONFIRMAR PEDIDO
          </button>
          <button onClick={goBack}
            className="w-full text-center text-[8.5px] text-gray-400 mt-2 py-1 active:text-gray-600">
            ← Necesito cambiar algo
          </button>
        </div>
      </div>
    )

    // éxito
    return (
      <div className="flex flex-col h-full items-center justify-center px-3 gap-2.5 text-center">
        <div className="size-14 rounded-full bg-[#16A34A] flex items-center justify-center text-white text-2xl font-black">✓</div>
        <div>
          <div className="text-[14px] font-black text-gray-900">Pedido guardado</div>
          <div className="text-[10px] text-gray-500">Ferretería Castro · {clockStr}</div>
        </div>
        <div className="text-[16px] font-black text-[#1565C0] tabular-nums">S/. {total.toFixed(0)}</div>
        <div className="w-full rounded-xl bg-amber-50 border border-amber-200 p-2.5">
          <div className="text-[9.5px] font-bold text-amber-700 mb-0.5">📵 Sin señal — guardado localmente</div>
          <div className="text-[8.5px] text-amber-600">
            Se envía al back-office cuando recuperás conexión
          </div>
        </div>
        {session?.timeToConfirmMs && (
          <div className="text-[9px] text-gray-400">⏱ {fmtMs(session.timeToConfirmMs)}</div>
        )}
      </div>
    )
  }

  const feedbackOpts: Array<['easy' | 'missing' | 'slow', string]> = [
    ['easy',    'Fácil ✓'],
    ['missing', 'Le faltó algo'],
    ['slow',    'Muy lento'],
  ]

  return (
    <section id="simulador" className="bg-gray-50 px-5 py-16">
      <div className="mx-auto max-w-lg">
        {/* L3 header */}
        <p className="mb-3 text-[12px] font-black uppercase tracking-widest text-[#1565C0]">Simulador interactivo</p>
        <h2 className="mb-2 text-[28px] font-black leading-tight text-[#0F2044]">
          Hacelo vos.<br />Sin instrucciones.
        </h2>
        <p className="mb-10 text-[14px] text-gray-500">
          Un pedido real de Ferretería Castro. Igual que en campo.
        </p>

        {/* Phone mockup */}
        <div className="flex justify-center">
          <div className="relative w-[220px] h-[440px] bg-[#111827] rounded-[40px] p-[9px] shadow-2xl shadow-black/30">
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-16 h-2.5 bg-[#111827] rounded-full z-10" />
            <div className="absolute top-[10px] left-[10px] right-[10px] h-5 z-20 flex items-center justify-between px-4 pointer-events-none">
              <span className="text-white text-[8px] font-bold tabular-nums">{clockStr}</span>
              <div className="flex items-center gap-1">
                <span className="text-[#FF8F00] text-[7px] font-bold">SIN SEÑAL</span>
                <span className="text-white/50 text-[7px]">74%</span>
              </div>
            </div>
            <div className="w-full h-full bg-white rounded-[32px] overflow-hidden pt-5">
              <div className="h-full animate-fade-up" key={simState}>
                {phoneContent()}
              </div>
            </div>
          </div>
        </div>

        {/* L4 — Lectura de señales (post-éxito) */}
        {simState === 'exito' && session?.completedFlow && (
          <div className="mt-8 animate-fade-up">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
              <h3 className="text-[15px] font-black text-gray-900 mb-1">Tu pedido en números</h3>
              <p className="text-[12px] text-gray-400 mb-5">
                vs. ~6 min promedio de re-digitación nocturna
              </p>

              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="bg-gray-50 rounded-xl border border-gray-200 p-3 text-center">
                  <div className="text-[18px] font-black text-[#1565C0] leading-tight">
                    {session.timeToConfirmMs ? fmtMs(session.timeToConfirmMs) : '—'}
                  </div>
                  <div className="text-[10px] text-gray-400 mt-1">tiempo total</div>
                </div>
                <div className="bg-gray-50 rounded-xl border border-gray-200 p-3 text-center">
                  <div className="text-[28px] font-black text-[#1565C0] leading-tight tabular-nums">
                    {session.correctionCount}
                  </div>
                  <div className="text-[10px] text-gray-400 mt-1">correcciones</div>
                </div>
              </div>

              <p className="text-[12px] text-gray-500 mb-3 text-center">¿Qué te pareció?</p>
              <div className="flex gap-2 mb-6">
                {feedbackOpts.map(([val, label]) => (
                  <button key={val} onClick={() => giveFeedback(val)}
                    className={`flex-1 text-[11px] font-bold py-2.5 rounded-xl border transition-all ${
                      session.feedback === val
                        ? 'bg-[#1565C0] text-white border-[#1565C0]'
                        : 'bg-white text-gray-600 border-gray-200 active:bg-gray-50'
                    }`}>
                    {label}
                  </button>
                ))}
              </div>

              <a href={WA} target="_blank" rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full bg-[#FF8F00] text-white font-black text-[15px] py-4 rounded-2xl shadow-md active:scale-95 transition-transform">
                <IconWA className="w-5 h-5" />
                Quiero estar en el piloto real
              </a>
              <p className="text-center text-[11px] text-gray-400 mt-3">
                Solo necesitás un Android y visitas en Lima Sur.
              </p>
            </div>
          </div>
        )}

        {simState === 'exito' && (
          <div className="mt-4 text-center">
            <button onClick={restart} className="text-[12px] text-gray-400 underline">
              Reiniciar simulador
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

// ─── L5 PRUEBA SOCIAL ────────────────────────────────────────
function SocialProof() {
  return (
    <section className="bg-white px-5 py-16">
      <div className="mx-auto max-w-lg">
        <p className="mb-6 text-[12px] font-black uppercase tracking-widest text-[#1565C0]">
          Lo dice otro asesor, no el proveedor
        </p>
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-[#1565C0] text-sm font-black text-white">J</div>
            <div>
              <div className="text-[14px] font-black text-[#0F2044]">Jorge M.</div>
              <div className="text-[12px] text-gray-400">Asesor comercial · 52 años · 18 años en la empresa</div>
            </div>
          </div>
          <p className="text-[15px] italic leading-relaxed text-gray-700">
            &ldquo;Yo era el más escéptico del equipo. Llevaba 18 años con el cuaderno y no pensaba cambiar. La primera semana lo usé en todas mis visitas — no porque me lo pidieran, sino porque era más rápido encontrar el último pedido. Y a las 8pm ya podía cerrar la computadora.&rdquo;
          </p>
          <div className="mt-4 flex items-center gap-3 border-t border-gray-100 pt-4">
            <span className="text-[12px] text-gray-400">Piloto Feb–Abr 2026</span>
            <span className="text-gray-200">·</span>
            <span className="text-[12px] font-bold text-green-600">94% de adopción en 30 días</span>
          </div>
        </div>
        <p className="mt-4 text-center text-[12px] text-gray-400">
          Si Jorge lo usa, cualquier asesor lo usa.
        </p>
      </div>
    </section>
  )
}

// ─── L6 FAQ ──────────────────────────────────────────────────
function FAQ() {
  const [open, setOpen] = useState<number | null>(null)
  const faqs = [
    {
      q: '¿Y si no tengo señal en el punto de venta?',
      a: 'lubriTest funciona offline primero — la señal es un bonus, no un requisito. El pedido se guarda en tu celular al instante. Cuando recuperás conexión (en ruta, al llegar a casa, donde sea), sincroniza solo. No hacés nada.',
    },
    {
      q: '¿Cuánto tarda aprender a usarla?',
      a: 'Tu primer pedido real tarda lo mismo que leer esta respuesta. Si ya usás WhatsApp, ya sabés usarla. No hay contraseñas entre visitas, no hay menús complicados. Solo el pedido del cliente.',
    },
    {
      q: '¿Qué pasa si el cliente cambia el pedido a mitad?',
      a: 'Modificás la cantidad con un toque — los botones + y − son grandes para no equivocarte. El cliente ve el nuevo total en tiempo real y confirma cuando esté de acuerdo.',
    },
  ]
  return (
    <section className="bg-gray-50 px-5 py-16">
      <div className="mx-auto max-w-lg">
        <p className="mb-3 text-[12px] font-black uppercase tracking-widest text-[#1565C0]">Preguntas frecuentes</p>
        <h2 className="mb-10 text-[28px] font-black leading-tight text-[#0F2044]">
          Las preguntas que todos hacen.
        </h2>
        <div className="space-y-3">
          {faqs.map((f, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
              <button onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left">
                <span className="text-[14.5px] font-bold leading-snug text-[#0F2044]">{f.q}</span>
                <span className="flex-shrink-0 text-gray-400"><IconChevron open={open === i} /></span>
              </button>
              {open === i && (
                <div className="px-5 pb-5 pt-0 animate-fade-up">
                  <p className="text-[13.5px] leading-relaxed text-gray-600">{f.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── L7 CTA FINAL ────────────────────────────────────────────
function PilotCTA() {
  const includes = [
    '60 días de prueba real',
    'Medimos velocidad vs. cuaderno',
    'Comparamos errores antes y después',
    'Vos elegís si seguir o no',
  ]
  return (
    <section className="bg-[#FF8F00] px-5 py-16 text-center">
      <div className="mx-auto max-w-lg">
        <h2 className="mb-4 text-[32px] font-black leading-tight text-white">
          Piloto de 60 días.<br />Datos reales.
        </h2>
        <p className="mb-8 text-[16px] leading-relaxed text-white/80">
          Estamos buscando <strong className="text-white">4 asesores</strong> para el grupo piloto en Lima Sur.<br />
          Sin costos. Sin compromisos. Con tus visitas reales.
        </p>
        <div className="mb-8 grid grid-cols-2 gap-3 text-left">
          {includes.map(item => (
            <div key={item} className="flex items-start gap-2">
              <span className="mt-0.5 flex size-5 flex-shrink-0 items-center justify-center rounded-full bg-white text-[#FF8F00]">
                <IconCheck />
              </span>
              <span className="text-[13px] font-semibold text-white">{item}</span>
            </div>
          ))}
        </div>
        <a href={WA} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-3 rounded-2xl bg-white px-8 py-4 text-[18px] font-black text-[#FF8F00] shadow-xl active:scale-95 transition-transform">
          <span className="text-[#25D366]"><IconWA className="w-6 h-6" /></span>
          Quiero estar en el piloto
        </a>
        <p className="mt-5 text-[12px] text-white/60">
          Solo necesitás un Android y tener visitas en Lima Sur.
        </p>
      </div>
    </section>
  )
}

// ─── FOOTER ──────────────────────────────────────────────────
function Footer() {
  return (
    <footer className="bg-[#0F2044] px-5 py-8 text-center">
      <span className="text-xl font-black tracking-tight text-white">
        lubri<span className="text-[#FF8F00]">Test</span>
      </span>
      <p className="mt-2 text-[12px] text-white/30">Distribución de lubricantes · Lima, Perú · 2026</p>
    </footer>
  )
}

// ─── PAGE ────────────────────────────────────────────────────
export default function Home() {
  return (
    <main>
      <Navbar />
      <Hero />
      <SpeedClaim />
      <SimuladorCaptura />
      <SocialProof />
      <FAQ />
      <PilotCTA />
      <Footer />
    </main>
  )
}
