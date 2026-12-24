import type { ImgHTMLAttributes } from 'react'
import { useEffect, useRef, useState } from 'react'
import manifest from '../data/responsive-images.json'

type Entry = { width: number; height: number; src: string; srcSet: string }
const images: Record<string, Entry> = manifest

/**
 * Watches images that are still far down the page.
 *
 * The shimmer placeholder is only worth running for an image the reader can nearly see:
 * a long page holds dozens of lazy images that have not started downloading, and marking
 * them all as loading leaves that many animations ticking for something nobody can see.
 * One shared observer, rather than one per image.
 */
const watchers = new WeakMap<Element, () => void>()
const nearViewport =
  typeof IntersectionObserver === 'undefined'
    ? null
    : new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue
            nearViewport?.unobserve(entry.target)
            watchers.get(entry.target)?.()
            watchers.delete(entry.target)
          }
        },
        { rootMargin: '300px' }
      )

/** Native img semantics and layout, with build-generated responsive sources. */
export default function OptimizedImage({ src, srcSet, sizes, loading = 'lazy', decoding = 'async', width, height, fetchPriority, active = true, onLoad, onError, ...props }: ImgHTMLAttributes<HTMLImageElement> & { active?: boolean }) {
  const [hasBeenActive, setHasBeenActive] = useState(active)
  const imageRef = useRef<HTMLImageElement>(null)
  const [settledSource, setSettledSource] = useState<string | null>(null)
  // Images the reader is about to reach get the placeholder; ones far below do not.
  const [inRange, setInRange] = useState(loading === 'eager' || !nearViewport)
  const sourceKey = `${src ?? ''}|${srcSet ?? ''}`
  // Lazy images that finish while the reader is near them fade in rather than pop.
  // Eager (hero) images paint straight away so the first screen is never held back.
  const [fadeIn, setFadeIn] = useState(false)
  const isLoading = inRange && settledSource !== sourceKey
  const settle = () => {
    if (isLoading && loading !== 'eager') setFadeIn(true)
    setSettledSource(sourceKey)
  }
  useEffect(() => {
    // Cached images may finish before React attaches their load handler.
    if (imageRef.current?.complete) setSettledSource(sourceKey)
  }, [sourceKey, active])
  useEffect(() => {
    const element = imageRef.current
    if (inRange || !element || !nearViewport) return
    watchers.set(element, () => setInRange(true))
    nearViewport.observe(element)
    return () => {
      nearViewport.unobserve(element)
      watchers.delete(element)
    }
  }, [inRange])
  if (active && !hasBeenActive) setHasBeenActive(true)
  const entry = src ? images[src] : undefined
  if (!active && !hasBeenActive) return null
  return <img {...props} ref={imageRef} data-image-loading={isLoading ? 'true' : undefined}
    data-image-fade={fadeIn ? 'true' : undefined}
    onLoad={(event) => { settle(); onLoad?.(event) }}
    onError={(event) => { setSettledSource(sourceKey); onError?.(event) }}
    {...(fetchPriority ? { fetchpriority: fetchPriority } : {})} src={entry?.src ?? src} srcSet={srcSet ?? entry?.srcSet}
    sizes={sizes ?? (loading === 'eager' ? '100vw' : '(min-width: 1280px) 640px, (min-width: 768px) 50vw, 100vw')}
    loading={loading} decoding={decoding} width={width ?? entry?.width} height={height ?? entry?.height} />
}
