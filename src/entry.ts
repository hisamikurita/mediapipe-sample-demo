import './style.css'

const phone = /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent)
const touchOnly = matchMedia('(pointer: coarse) and (any-hover: none)').matches

if (phone || touchOnly) {
  document.body.classList.add('pc-required')
} else {
  void import('./main')
}
