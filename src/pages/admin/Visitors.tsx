import { useEffect, useState } from 'react'
import { fetchVisitStats, type VisitStats } from '../../lib/api'

const number = (n: number) => n.toLocaleString('en-GB')
const formatDate = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options })

export default function Visitors() {
  const [year, setYear] = useState<number | undefined>(undefined)
  const [stats, setStats] = useState<VisitStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setError('')
    fetchVisitStats(year)
      .then((s) => { if (alive) setStats(s) })
      .catch((e: Error) => { if (alive) setError(e.message) })
    return () => { alive = false }
  }, [year])

  if (error) return <p role="alert" className="rounded-2xl bg-white p-6 text-red-600 shadow">{error}</p>
  if (!stats) return <p className="text-gray-500">Loading…</p>

  const thisMonth = new Date().toISOString().slice(0, 7)
  const isCurrentYear = thisMonth.startsWith(String(stats.year))
  const month = stats.months.find((m) => m.month === thisMonth)
  const years = [...new Set([stats.year, ...stats.years])].sort((a, b) => b - a)
  const tiles = [
    { label: `Visitors in ${stats.year}`, value: stats.total.visitors },
    ...(isCurrentYear ? [
      { label: 'Visitors this month', value: month?.visitors ?? 0 },
      { label: 'Visitors today', value: stats.today.visitors },
    ] : []),
    { label: `Page views in ${stats.year}`, value: stats.total.views },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          {stats.since
            ? `Counting since ${formatDate(stats.since, { day: 'numeric', month: 'long', year: 'numeric' })}. Earlier visits were not recorded.`
            : 'No visits recorded yet. Counting starts with the next visitor.'}
        </p>
        {years.length > 1 && (
          <label className="text-sm text-gray-700">
            Year{' '}
            <select value={stats.year} onChange={(e) => setYear(Number(e.target.value))} className="ml-1 rounded border border-gray-300 bg-white px-3 py-1.5">
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="flex flex-col-reverse justify-end rounded-2xl bg-white p-5 shadow">
            <dt className="mt-1 text-sm text-gray-500">{t.label}</dt>
            <dd className="text-3xl font-bold text-[#0050a9]">{number(t.value)}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="rounded-2xl bg-white p-5 shadow">
          <h2 className="mb-3 text-lg font-bold leading-snug tracking-normal text-gray-900">By month</h2>
          {stats.months.length ? (
            <table className="w-full text-sm">
              <thead className="text-gray-500">
                <tr>
                  <th className="py-2 text-left font-medium">Month</th>
                  <th className="py-2 text-right font-medium">Visitors</th>
                  <th className="py-2 text-right font-medium">Page views</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 tabular-nums text-gray-900">
                {stats.months.map((m) => (
                  <tr key={m.month}>
                    <td className="py-2">{formatDate(`${m.month}-01`, { month: 'long' })}</td>
                    <td className="py-2 text-right">{number(m.visitors)}</td>
                    <td className="py-2 text-right">{number(m.views)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="text-sm text-gray-500">Nothing recorded in {stats.year}.</p>}
        </section>

        <section className="rounded-2xl bg-white p-5 shadow">
          <h2 className="mb-3 text-lg font-bold leading-snug tracking-normal text-gray-900">Most viewed pages in {stats.year}</h2>
          {stats.pages.length ? (
            <ol className="divide-y divide-gray-100 text-sm">
              {stats.pages.map((p) => (
                <li key={p.path} className="flex justify-between gap-4 py-2">
                  <span className="min-w-0 break-words text-gray-900">{p.path === '/' ? 'Home' : p.path}</span>
                  <span className="shrink-0 tabular-nums text-gray-600">{number(p.views)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-gray-500">Nothing recorded in {stats.year}.</p>}
        </section>
      </div>

      <p className="text-xs text-gray-500">
        A visitor is one browser, counted once per period, so someone using a phone and a laptop counts as two.
        Known bots and anyone signed in to this portal are left out. Days run on UTC.
      </p>
    </div>
  )
}
