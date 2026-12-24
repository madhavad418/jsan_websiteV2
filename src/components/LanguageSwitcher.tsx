import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Globe, Search } from 'lucide-react'

/**
 * Header language switcher.
 *
 * Translation is still done by GTranslate (index.html loads its widget script and the
 * `.gtranslate_wrapper` it mounts into). Its floating flag widget is hidden in index.css;
 * this control drives it through the global `doGTranslate('en|<code>')` the script exposes.
 * The active language is read back from <html lang>, which Google's translator sets (and
 * restores on reload), so the button always matches what the page is actually showing.
 *
 * Keep LANGUAGES in step with `gtranslateSettings.languages` in index.html.
 */
const LANGUAGES: { code: string; native: string; english: string }[] = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'fr', native: 'Français', english: 'French' },
  { code: 'de', native: 'Deutsch', english: 'German' },
  { code: 'es', native: 'Español', english: 'Spanish' },
  { code: 'it', native: 'Italiano', english: 'Italian' },
  { code: 'pt', native: 'Português', english: 'Portuguese' },
  { code: 'nl', native: 'Nederlands', english: 'Dutch' },
  { code: 'pl', native: 'Polski', english: 'Polish' },
  { code: 'sv', native: 'Svenska', english: 'Swedish' },
  { code: 'da', native: 'Dansk', english: 'Danish' },
  { code: 'no', native: 'Norsk', english: 'Norwegian' },
  { code: 'fi', native: 'Suomi', english: 'Finnish' },
  { code: 'el', native: 'Ελληνικά', english: 'Greek' },
  { code: 'cs', native: 'Čeština', english: 'Czech' },
  { code: 'ro', native: 'Română', english: 'Romanian' },
  { code: 'hu', native: 'Magyar', english: 'Hungarian' },
  { code: 'bg', native: 'Български', english: 'Bulgarian' },
  { code: 'hr', native: 'Hrvatski', english: 'Croatian' },
  { code: 'sk', native: 'Slovenčina', english: 'Slovak' },
  { code: 'sl', native: 'Slovenščina', english: 'Slovenian' },
  { code: 'et', native: 'Eesti', english: 'Estonian' },
  { code: 'lv', native: 'Latviešu', english: 'Latvian' },
  { code: 'lt', native: 'Lietuvių', english: 'Lithuanian' },
  { code: 'ga', native: 'Gaeilge', english: 'Irish' },
  { code: 'mt', native: 'Malti', english: 'Maltese' },
]

declare global {
  interface Window {
    doGTranslate?: (pair: string) => void
  }
}

function readCurrentLanguage(): string {
  const code = (document.documentElement.lang || 'en').toLowerCase().split('-')[0]
  return LANGUAGES.some((l) => l.code === code) ? code : 'en'
}

type Props = {
  /** True when the header has its white background (dark text); false over the hero. */
  light: boolean
  /** Compact trigger for the mobile bar. */
  compact?: boolean
}

export default function LanguageSwitcher({ light, compact = false }: Props) {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('en')
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  useEffect(() => {
    setCurrent(readCurrentLanguage())
    const observer = new MutationObserver(() => setCurrent(readCurrentLanguage()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    searchRef.current?.focus()
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return LANGUAGES
    return LANGUAGES.filter((l) => `${l.native} ${l.english} ${l.code}`.toLowerCase().includes(q))
  }, [query])

  const choose = (code: string) => {
    setOpen(false)
    if (code === current) return
    setCurrent(code)
    window.doGTranslate?.(`en|${code}`)
  }

  const active = LANGUAGES.find((l) => l.code === current) ?? LANGUAGES[0]

  return (
    // notranslate: Google must not translate the language names themselves.
    <div ref={rootRef} className="notranslate relative" translate="no">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Language: ${active.english}. Change language`}
        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold uppercase tracking-wide transition-colors duration-300 focus:outline-none focus-visible:ring-2 ${
          light
            ? 'text-[#0a1a3a] hover:bg-[#0050a9]/5 hover:text-[#0050a9] focus-visible:ring-[#0050a9]/40'
            : 'text-white hover:bg-white/10 focus-visible:ring-white/60'
        } ${open ? (light ? 'bg-[#0050a9]/5 text-[#0050a9]' : 'bg-white/10') : ''}`}
      >
        <Globe className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
        <span>{active.code}</span>
        {!compact && (
          <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          className={`absolute ${compact ? '-right-12' : 'right-0'} top-[calc(100%+10px)] z-[60] w-[min(320px,calc(100vw-2rem))] origin-top-right animate-[popIn_0.18s_ease-out] overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-[0_24px_60px_-18px_rgba(1,47,98,0.45)]`}
        >
          <div className="border-b border-slate-100 px-4 pb-3 pt-3.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Select language</p>
            <label className="relative mt-2 block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filtered[0]) choose(filtered[0].code)
                }}
                placeholder="Search languages"
                aria-label="Search languages"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#0050a9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0050a9]/15"
              />
            </label>
          </div>

          <ul id={listId} role="listbox" aria-label="Languages" className="max-h-[320px] overflow-y-auto overscroll-contain p-1.5">
            {filtered.map((lang) => {
              const selected = lang.code === current
              return (
                <li key={lang.code} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => choose(lang.code)}
                    className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors focus:outline-none focus-visible:bg-slate-100 ${
                      selected ? 'bg-[#0050a9]/[0.07]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-[11px] font-bold uppercase tracking-wide ${
                        selected ? 'bg-[#0050a9] text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {lang.code}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-sm font-semibold ${selected ? 'text-[#0050a9]' : 'text-slate-800'}`}>{lang.native}</span>
                      {lang.native !== lang.english && <span className="block truncate text-xs text-slate-400">{lang.english}</span>}
                    </span>
                    {selected && <Check className="h-4 w-4 shrink-0 text-[#0050a9]" strokeWidth={2.5} aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
            {filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-400">No language matches “{query}”</li>}
          </ul>

          <p className="border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-400">Automatic translation by Google</p>
        </div>
      )}
    </div>
  )
}
