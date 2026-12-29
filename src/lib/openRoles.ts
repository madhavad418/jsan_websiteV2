// Open positions for the careers pages. They are managed in RecruitFlow and read through
// our own api/website-jobs.php, which holds the RecruitFlow token on the server.
import { useCallback, useEffect, useState } from 'react'
import { API_BASE } from './api'

export type OpenRole = {
  id: string
  title: string
  location: string
  openings: number
  /** Ready to display, e.g. "Min 6 Years" or "8 years"; empty when not given. */
  experience: string
  skills: string[]
  /** One paragraph for the listing card. */
  summary: string
  description: string
  /** Relative label such as "3 days ago"; empty when unknown. */
  posted: string
  /** Any status other than Open: still shown, but not accepting applications. */
  filled: boolean
}

export type DescriptionBlock =
  | { kind: 'heading' | 'subheading' | 'paragraph'; text: string }
  | { kind: 'list'; items: string[] }

const BULLET = /^[•▪●◦*·–-]\s+/

/**
 * Descriptions arrive as plain text pasted from a document: "What you will do" on a line of
 * its own, "Solution Design:" above a group, and "•<tab>" bullets. Recover that structure.
 */
export function parseDescription(description: string, title = ''): DescriptionBlock[] {
  const lines = description.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  // The text often opens by repeating the job title, which the page already shows.
  if (lines.length > 1 && lines[0].toLowerCase() === title.trim().toLowerCase()) lines.shift()

  const blocks: DescriptionBlock[] = []
  lines.forEach((line, i) => {
    if (BULLET.test(line)) {
      const text = line.replace(BULLET, '')
      const last = blocks[blocks.length - 1]
      if (last?.kind === 'list') last.items.push(text)
      else blocks.push({ kind: 'list', items: [text] })
      return
    }
    const introducesMore = i < lines.length - 1 && line.length <= 60
    if (introducesMore && line.endsWith(':')) blocks.push({ kind: 'subheading', text: line.slice(0, -1) })
    else if (introducesMore && !/[.!?,;]$/.test(line)) blocks.push({ kind: 'heading', text: line })
    else blocks.push({ kind: 'paragraph', text: line })
  })
  return blocks
}

function relativeDate(iso: string): string {
  const time = Date.parse(iso)
  if (Number.isNaN(time)) return ''
  const days = Math.max(0, Math.floor((Date.now() - time) / 86_400_000))
  if (days === 0) return 'today'
  const [n, unit] =
    days < 7 ? [days, 'day']
    : days < 30 ? [Math.floor(days / 7), 'week']
    : days < 365 ? [Math.floor(days / 30), 'month']
    : [Math.floor(days / 365), 'year']
  return `${n} ${unit}${n === 1 ? '' : 's'} ago`
}

/**
 * RecruitFlow splits the skills field on commas, so a pasted requirements paragraph turns
 * into sentence fragments. Those requirements are in the description anyway: show the list
 * only when every entry looks like a skill.
 */
function cleanSkills(skills: string[]): string[] {
  const list = skills.map((s) => s.trim()).filter(Boolean)
  return list.some((s) => s.length > 40 || s.includes('•')) ? [] : [...new Set(list)]
}

type ApiJob = Partial<Record<'id' | 'title' | 'location' | 'experience' | 'summary' | 'description' | 'status' | 'postedAt', string>> & {
  openings?: number
  skills?: string[]
}

function toRole(job: ApiJob): OpenRole {
  const title = job.title ?? ''
  const description = job.description || job.summary || ''
  const experience = (job.experience ?? '').trim()
  // The API summary is the description cut off mid-sentence, headings included.
  const intro = parseDescription(description, title).find((b) => b.kind === 'paragraph')
  return {
    id: job.id ?? '',
    title,
    location: job.location ?? '',
    openings: job.openings ?? 0,
    experience: /^\d+$/.test(experience) ? `${experience} year${experience === '1' ? '' : 's'}` : experience,
    skills: cleanSkills(job.skills ?? []),
    summary: intro?.kind === 'paragraph' ? intro.text : job.summary ?? '',
    description,
    posted: relativeDate(job.postedAt ?? ''),
    filled: !!job.status && job.status.toLowerCase() !== 'open',
  }
}

async function fetchOpenRoles(): Promise<OpenRole[]> {
  const res = await fetch(`${API_BASE}/website-jobs.php`)
  if (!res.ok) throw new Error('Failed to load open roles')
  const data = await res.json()
  if (!Array.isArray(data?.jobs)) throw new Error('Invalid open roles response')
  return (data.jobs as ApiJob[]).map(toRole).filter((r) => r.id && r.title)
}

/** Last result, so moving between the listing and a role does not flash a loading state. */
let lastRoles: OpenRole[] | null = null

export function useOpenRoles() {
  const [roles, setRoles] = useState<OpenRole[]>(lastRoles ?? [])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(lastRoles ? 'ready' : 'loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    fetchOpenRoles()
      .then((next) => {
        lastRoles = next
        if (alive) { setRoles(next); setStatus('ready') }
      })
      .catch(() => { if (alive && !lastRoles) setStatus('error') })
    return () => { alive = false }
  }, [attempt])

  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }, [])

  return { roles, status, retry }
}
