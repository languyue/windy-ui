import Vue from 'vue'

Vue.directive('clickOnce', {
  inserted(el, binding) {
    el.addEventListener('click', () => {
      if (!el.disabled) {
        el.classList.add('is-disabled')
        el.disabled = true
        let clearStatus = function () {
          el.disabled = false
          el.classList.remove('is-disabled')
        }

        if (
          binding.value &&
          binding.value === 'function' &&
          binding.value() &&
          typeof binding.value().then === 'function'
        ) {
          const result = binding.value()
          result
            .then(() => {
              clearStatus()
            })
            .finally(() => {
              clearStatus()
            })
        } else {
          setTimeout(() => {
            clearStatus()
          }, 1000)
        }
      }
    })
  },
})
