import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import {
  BrainCircuit,
  Check,
  ChevronDown,
  ChevronLeft,
  Code2,
  Handshake,
  Loader2,
  Map as MapIcon,
  MessageCircle,
  MessageSquare,
  RadioTower,
  Truck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { SHOW_VTS } from '../config/features'

/** Persona shown in the panel. Drop a portrait at public/chatbot/assistant.webp to replace the robot fallback. */
const ASSISTANT = {
  name: 'Atlas',
  role: 'JSAN Assistant · Location Intelligence',
  image: '/chatbot/assistant.webp',
  fallback: '/jsan-chatbot-icon-128.webp',
}

const FORM_ENDPOINT = 'https://formsubmit.co/ajax/info@jsanconsulting.com'

type ChatItem = { question: string; answer: string }

const chatItems: ChatItem[] = [
  {
    question: 'What services does JSAN provide?',
    answer: 'Geospatial and location intelligence, telecom and utility network intelligence, GeoAI, global field-data collection, program management, technology consultancy, ERP and staffing.',
  },
  {
    question: 'Which industries do you serve?',
    answer: 'Transport and mobility, energy and utilities, telecom, smart cities, government, retail, real estate, manufacturing and financial services.',
  },
  {
    question: 'What is Location Intelligence?',
    answer: 'Location Intelligence turns geographic data (maps, addresses, sensors and imagery) into insight, so teams can decide where to build, serve, invest or respond.',
  },
  {
    question: 'How can JSAN support my project?',
    answer: 'Tell us what you are trying to achieve and we will shape the right mix of data, technology and people, from a one-off survey to a long-term managed program. Tap “Talk with us” below to start.',
  },
  {
    question: 'Where does JSAN operate?',
    answer: 'We work with clients and delivery teams across multiple global markets. Share your project location and we will confirm the right regional support.',
  },
  {
    question: 'Do you offer GIS solutions?',
    answer: 'Yes: mapping, spatial analytics, data capture, asset management, digital twins, drone and LiDAR workflows, and custom geospatial platforms.',
  },
  {
    question: 'Can JSAN support telecom projects?',
    answer: 'Yes: fiber and 5G planning, network inventory, design, field surveys, deployment intelligence, quality assurance and ongoing network operations.',
  },
  {
    question: 'What products does JSAN offer?',
    answer: SHOW_VTS
      ? 'JSAN VTS for vehicle tracking, POI Express for point-of-interest data, and JSAN Travel Desk for business travel operations.'
      : 'POI Express for point-of-interest data, JSAN Travel Desk for business travel operations, and JSAN ATLAS Ops for field-operations tracking.',
  },
  {
    question: 'Do you provide staffing solutions?',
    answer: 'Yes: contract staffing, permanent placement, executive search and team augmentation for technical and business roles.',
  },
  {
    question: 'How can I apply for a job?',
    answer: 'Visit the Careers page, pick a role that fits, and follow the application steps on the job details page.',
  },
]

const topics: { label: string; icon: LucideIcon }[] = [
  { label: 'Geospatial & Mapping', icon: MapIcon },
  { label: 'Fleet / Field Operations', icon: Truck },
  { label: 'GeoAI & Data', icon: BrainCircuit },
  { label: 'Telecom & Infrastructure', icon: RadioTower },
  { label: 'Digital Engineering', icon: Code2 },
  { label: 'Partnership', icon: Handshake },
  { label: 'Staffing / Workforce', icon: Users },
  { label: 'Other', icon: MessageSquare },
]

// The global, unlayered h2/h3/label rules in index.css beat Tailwind utilities, so headings set size/colour inline.
const headingStyle = (fontSize: string, color = '#0f172a'): CSSProperties => ({ fontSize, color, lineHeight: 1.3, fontWeight: 700 })

/** Crop for round avatars: the source is a head-and-shoulders render, so show the whole head with a hint of shoulders. */
const AVATAR_CROP = 'h-full w-full object-cover origin-[50%_0%] scale-[1.12] translate-y-[6%]'

/** Portrait that falls back to the robot mark until a persona image exists. */
function Persona({ className, imgClassName }: { className?: string; imgClassName?: string }) {
  const [src, setSrc] = useState(ASSISTANT.image)
  const isFallback = src === ASSISTANT.fallback
  return (
    <span className={className}>
      <img
        src={src}
        alt=""
        aria-hidden="true"
        onError={() => setSrc(ASSISTANT.fallback)}
        className={isFallback ? 'h-[70%] w-[70%] object-contain' : imgClassName ?? AVATAR_CROP}
      />
    </span>
  )
}

function Header({ children, onBack, onClose, closeRef }: { children: ReactNode; onBack?: () => void; onClose: () => void; closeRef: RefObject<HTMLButtonElement> }) {
  return (
    <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to questions"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0050a9]/40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label="Close chat"
        className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0050a9]/40"
      >
        <X className="h-5 w-5" />
      </button>
    </header>
  )
}

function AnswersView({ onTalk }: { onTalk: () => void }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-4 [contain:content] [-webkit-overflow-scrolling:touch]">
        <Persona
          className="flex h-44 w-full items-end justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#38bdf8] via-[#7dd3fc] to-[#e0f2fe]"
          imgClassName="h-full w-auto max-w-full object-contain object-bottom pt-3 [mask-image:linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent)]"
        />
        <p className="mt-4 text-sm leading-relaxed text-slate-700">
          Hi, I’m {ASSISTANT.name}. Pick a question below and I’ll show you the answer.
        </p>

        <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
          {chatItems.map((item, index) => {
            const isOpen = openIndex === index
            const panelId = `chat-answer-${index}`
            return (
              <li key={item.question}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left text-[13px] font-semibold text-slate-800 transition hover:text-[#0050a9] focus:outline-none focus-visible:text-[#0050a9]"
                >
                  {item.question}
                  <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${isOpen ? 'rotate-180 text-[#0050a9]' : ''}`} />
                </button>
                <div
                  id={panelId}
                  className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                >
                  <div className="overflow-hidden">
                    <p className="pb-3 pr-6 text-[13px] leading-relaxed text-slate-600">{item.answer}</p>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      <footer className="border-t border-slate-200 bg-white px-4 pb-3 pt-3">
        <button
          type="button"
          onClick={onTalk}
          className="inline-flex items-center gap-2 rounded-full bg-[#0050a9] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(0,80,169,0.8)] transition hover:bg-[#003f87] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#0050a9]/30"
        >
          <MessageCircle className="h-4 w-4" /> Talk with us
        </button>
        <p className="mt-2.5 text-[11px] leading-snug text-slate-400">
          Answers provided by JSAN. Can’t find what you need? Our team is happy to help. See our{' '}
          <Link to="/privacy-policy" className="text-[#0050a9] underline hover:text-[#012f62]">privacy policy</Link>.
        </p>
      </footer>
    </>
  )
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-[#0050a9] focus:outline-none focus:ring-2 focus:ring-[#0050a9]/20'

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-slate-700">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </span>
      {children}
    </label>
  )
}

function TalkView({ onDone }: { onDone: () => void }) {
  const [selected, setSelected] = useState<string[]>([])
  const [form, setForm] = useState({ name: '', email: '', company: '', phone: '', message: '' })
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')

  const toggle = (label: string) =>
    setSelected((s) => (s.includes(label) ? s.filter((x) => x !== label) : [...s, label]))
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (status === 'sending') return
    setStatus('sending')
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          _subject: `Website chat enquiry from ${form.name}`,
          _replyto: form.email,
          _template: 'table',
          name: form.name,
          email: form.email,
          company: form.company,
          phone: form.phone,
          topics: selected.join(', ') || 'Not specified',
          message: form.message,
          source: 'Website chatbot',
        }),
      })
      setStatus(res.ok ? 'done' : 'error')
    } catch {
      setStatus('error')
    }
  }

  if (status === 'done') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <Check className="h-7 w-7" strokeWidth={2.5} />
        </span>
        <h3 className="mt-4" style={headingStyle('1rem')}>Thanks, {form.name.split(' ')[0]}!</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
          Your message is with our team. We’ll reply to {form.email} shortly.
        </p>
        <button type="button" onClick={onDone} className="mt-5 rounded-full border border-slate-300 px-5 py-2 text-sm font-semibold text-slate-700 transition hover:border-[#0050a9] hover:text-[#0050a9]">
          Back to questions
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-4 [contain:content] [-webkit-overflow-scrolling:touch]">
        <h3 style={headingStyle('0.95rem')}>What would you like to discuss?</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Select all that apply · {selected.length ? `${selected.length} selected` : 'none selected yet'}
        </p>

        <div className="mt-3 space-y-2" role="group" aria-label="Topics">
          {topics.map(({ label, icon: Icon }) => {
            const checked = selected.includes(label)
            return (
              <button
                key={label}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggle(label)}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-[13px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0050a9]/40 ${
                  checked ? 'border-[#0050a9] bg-blue-50/70 text-[#0050a9]' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${checked ? 'text-[#0050a9]' : 'text-slate-500'}`} />
                <span className="flex-1">{label}</span>
                <span
                  className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition ${
                    checked ? 'border-[#0050a9] bg-[#0050a9] text-white' : 'border-slate-300 bg-white'
                  }`}
                >
                  {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
              </button>
            )
          })}
        </div>

        <h3 className="mt-6" style={headingStyle('0.95rem')}>Your details</h3>
        <div className="mt-3 space-y-3">
          <Field label="Full name" required>
            <input required autoComplete="name" value={form.name} onChange={set('name')} placeholder="John Doe" className={inputClass} />
          </Field>
          <Field label="Email address" required>
            <input required type="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="john@company.com" className={inputClass} />
          </Field>
          <Field label="Company">
            <input autoComplete="organization" value={form.company} onChange={set('company')} placeholder="Company name" className={inputClass} />
          </Field>
          <Field label="Phone">
            <input type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+1 555 000 0000" className={inputClass} />
          </Field>
          <Field label="How can we help?">
            <textarea rows={3} value={form.message} onChange={set('message')} placeholder="A few lines about your project" className={`${inputClass} resize-none`} />
          </Field>
        </div>
      </div>

      <footer className="border-t border-slate-200 bg-white px-4 py-3">
        {status === 'error' && (
          <p className="mb-2 text-xs text-red-600">Something went wrong. Please try again, or email info@jsanconsulting.com.</p>
        )}
        <button
          type="submit"
          disabled={status === 'sending'}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0050a9] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(0,80,169,0.8)] transition hover:bg-[#003f87] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#0050a9]/30 disabled:opacity-70"
        >
          {status === 'sending' ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : 'Send message'}
        </button>
        <p className="mt-2 text-center text-[11px] text-slate-400">
          We use your details only to reply. See our{' '}
          <Link to="/privacy-policy" className="text-[#0050a9] underline">privacy policy</Link>.
        </p>
      </footer>
    </form>
  )
}

export default function Chatbot() {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'answers' | 'talk'>('answers')
  const [showGreeting, setShowGreeting] = useState(false)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeButtonRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  useEffect(() => {
    if (open) {
      setShowGreeting(false)
      return
    }

    let hideTimer: ReturnType<typeof setTimeout> | undefined
    const showPrompt = () => {
      setShowGreeting(true)
      if (hideTimer) clearTimeout(hideTimer)
      hideTimer = setTimeout(() => setShowGreeting(false), 3000)
    }
    const promptInterval = setInterval(showPrompt, 5000)

    return () => {
      clearInterval(promptInterval)
      if (hideTimer) clearTimeout(hideTimer)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div className="fixed bottom-36 right-4 z-[120] sm:right-6 lg:bottom-24">
      {open && (
        <section
          role="dialog"
          aria-label={view === 'talk' ? 'Talk with us' : `${ASSISTANT.name}, JSAN virtual assistant`}
          className="mb-3 flex h-[min(600px,calc(100vh-11rem))] w-[calc(100vw-2rem)] max-w-[370px] animate-[popIn_0.25s_ease-out] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_70px_-20px_rgba(1,47,98,0.55)]"
        >
          {view === 'answers' ? (
            <>
              <Header onClose={close} closeRef={closeButtonRef}>
                <span className="relative shrink-0">
                  <Persona className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#7dd3fc] to-[#e0f2fe] ring-1 ring-slate-200" />
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400" />
                </span>
                <div className="min-w-0">
                  <h2 style={headingStyle('0.95rem')}>{ASSISTANT.name}</h2>
                  <p className="truncate text-[11px] text-slate-500">{ASSISTANT.role}</p>
                </div>
              </Header>
              <AnswersView onTalk={() => setView('talk')} />
            </>
          ) : (
            <>
              <Header onBack={() => setView('answers')} onClose={close} closeRef={closeButtonRef}>
                <div className="min-w-0">
                  <h2 style={headingStyle('0.95rem')}>Talk with us</h2>
                  <p className="truncate text-[11px] text-slate-500">Tell us a little about what you need</p>
                </div>
              </Header>
              <TalkView onDone={() => setView('answers')} />
            </>
          )}
        </section>
      )}

      {!open && showGreeting && (
        <button
          type="button"
          onClick={() => {
            setShowGreeting(false)
            setOpen(true)
          }}
          className="absolute bottom-1 right-20 flex min-w-max animate-[popIn_0.35s_ease-out] items-center gap-2.5 rounded-2xl rounded-br-sm border border-[#0050a9]/15 bg-white py-2 pl-2 pr-4 text-left shadow-[0_12px_35px_-12px_rgba(1,47,98,0.65)] transition hover:-translate-y-0.5 hover:border-[#0050a9]/35 focus:outline-none focus:ring-4 focus:ring-[#00d4ff]/25"
          aria-label={`Open chat with ${ASSISTANT.name}`}
        >
          <Persona className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#7dd3fc] to-[#e0f2fe]" />
          <span>
            <strong className="block text-sm leading-tight text-[#012f62]">Hi, I’m {ASSISTANT.name}!</strong>
            <span className="text-xs text-slate-500">How can I help?</span>
          </span>
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          setShowGreeting(false)
          setOpen((value) => !value)
        }}
        aria-label={open ? 'Close JSAN chat' : 'Open JSAN chat'}
        aria-expanded={open}
        className="group relative ml-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#00b4e6] via-[#0050a9] to-[#012f62] p-[3px] shadow-[0_14px_32px_-10px_rgba(0,80,169,0.85)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_20px_40px_-10px_rgba(0,80,169,0.95)] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#00d4ff]/40 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        {!open && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full bg-[#0050a9]/35 animate-[chatHalo_2.6s_ease-out_infinite] motion-reduce:hidden"
          />
        )}
        <span
          className={`relative flex h-full w-full items-center justify-center rounded-full transition-colors duration-300 ${
            open ? 'bg-transparent text-white' : 'bg-white'
          }`}
        >
          {open ? (
            <X className="h-7 w-7 animate-[chatSpinIn_0.3s_ease-out]" strokeWidth={2.5} />
          ) : (
            <Persona className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#7dd3fc] to-[#e0f2fe] transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
          )}
        </span>
        {!open && (
          <span aria-hidden="true" className="absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-[3px] border-white bg-emerald-400" />
        )}
      </button>
    </div>
  )
}
