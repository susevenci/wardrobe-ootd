import { ref } from 'vue'

/** 全局 Toast 队列；最多同时 3 条，2.4s 自动消失 */
export const toastItems = ref([])

let seed = 0

export function useToast() {
  function push({ type = 'info', message = '', lottie = '' }) {
    const id = ++seed
    toastItems.value = [...toastItems.value, { id, type, message, lottie }].slice(-3)
    setTimeout(() => {
      toastItems.value = toastItems.value.filter((item) => item.id !== id)
    }, 2400)
    return id
  }

  return {
    success: (message, options = {}) =>
      push({ type: 'success', message, lottie: options.lottie || '' }),
    error: (message, options = {}) => push({ type: 'error', message, ...options }),
    info: (message, options = {}) => push({ type: 'info', message, ...options }),
    push,
    dismiss: (id) => {
      toastItems.value = toastItems.value.filter((item) => item.id !== id)
    },
  }
}

export default useToast