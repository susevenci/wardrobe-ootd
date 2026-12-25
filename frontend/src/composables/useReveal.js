/**
 * 滚动显现指令 `v-reveal`
 *
 * 元素进入视口约 15% 时添加 `.is-visible`；无 IntersectionObserver 或
 * prefers-reduced-motion 时立即显示，保证 jsdom 与无障碍环境安全。
 */
function isReduced() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

const vReveal = {
  mounted(el) {
    el.classList.add('reveal')
    if (typeof IntersectionObserver === 'undefined' || isReduced()) {
      el.classList.add('is-visible')
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.15 },
    )
    el.__revealObserver = observer
    observer.observe(el)
  },
  unmounted(el) {
    el.__revealObserver?.disconnect()
    delete el.__revealObserver
  },
}

export function useReveal() {
  return vReveal
}

export default vReveal