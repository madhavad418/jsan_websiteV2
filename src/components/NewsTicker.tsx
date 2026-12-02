import { Linkedin } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { LinkedInPost } from '../data/newsUpdates'
import { fetchLinkedInPosts } from '../lib/api'
import { fetchLinkedInPostsFromWidget } from '../lib/linkedinFeed'

const LINKEDIN_URL = 'https://www.linkedin.com/company/jsan-consulting-group/posts/?feedView=all'
const MAX_ITEMS = 6

/** "15 Sep", or "15 Sep 2025" once the year is no longer the current one. */
function postDate(value: string) {
  const parsed = new Date(`${value}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return value
  const sameYear = parsed.getFullYear() === new Date().getFullYear()
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

/**
 * Header news ticker: the JSAN LinkedIn company page, newest month first.
 *
 * It carries the headlines from the most recent month that has posts - not strictly the
 * current calendar month, so a quiet few weeks does not empty the strip - and each one
 * opens that post on LinkedIn. Posts come from api/linkedin.php, which reads the feed
 * once every few hours and serves the same cached answer to everyone; only when that
 * endpoint cannot be reached at all (a host with no PHP) does the browser read the feed
 * itself. If no posts can be loaded, the strip offers the company page instead of filling
 * itself with older site content.
 */
export default function NewsTicker() {
  const [posts, setPosts] = useState<LinkedInPost[]>([])

  useEffect(() => {
    let active = true
    let pending = false
    const refresh = async () => {
      if (pending) return
      pending = true
      try {
        let loaded: LinkedInPost[]
        try {
          loaded = await fetchLinkedInPosts()
        } catch {
          // No PHP on this host: read the widget feed directly, cached per browser tab.
          loaded = await fetchLinkedInPostsFromWidget()
        }
        if (active) setPosts(loaded)
      } catch {
        // Leave whatever is already showing rather than clearing the strip.
      } finally {
        pending = false
      }
    }
    void refresh()
    const timer = window.setInterval(() => { if (!document.hidden) void refresh() }, 15 * 60 * 1000)
    const onFocus = () => { void refresh() }
    window.addEventListener('focus', onFocus)
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', onFocus) }
  }, [])

  const today = new Date().toISOString().slice(0, 10)
  const published = posts
    .filter((post) => /^\d{4}-\d{2}-\d{2}$/.test(post.date) && post.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))

  // Everything from the newest month that actually has posts.
  const latestMonth = published[0]?.date.slice(0, 7)
  const highlights = published.filter((post) => post.date.slice(0, 7) === latestMonth).slice(0, MAX_ITEMS)
  const loop = [...highlights, ...highlights]

  return (
    <div className="news-ticker news-ticker--header" role="region" aria-label="Latest JSAN posts on LinkedIn">
      <div className="news-ticker__label">
        <Linkedin className="w-4 h-4" />
        LinkedIn
      </div>
      <div className="news-ticker__viewport">
        <div className="news-ticker__track" style={!highlights.length ? { animation: 'none' } : undefined}>
          {!highlights.length && (
            <a className="news-ticker__item" href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer">
              Follow JSAN on LinkedIn for the latest updates
            </a>
          )}
          {loop.map((item, index) => {
            const duplicate = index >= highlights.length
            return (
              <a
                key={`${item.href}-${index}`}
                href={item.href}
                className="news-ticker__item"
                aria-hidden={duplicate}
                tabIndex={duplicate ? -1 : 0}
                target="_blank"
                rel="noopener noreferrer"
                title={item.title}
              >
                <time className="news-ticker__date" dateTime={item.date}>{postDate(item.date)}</time>
                {item.title}
              </a>
            )
          })}
        </div>
      </div>
      <a className="news-ticker__all" href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer">
        All posts
      </a>
    </div>
  )
}
