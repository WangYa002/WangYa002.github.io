<template>
  <dialog
    ref="dialog"
    class="intro-wrapper"
    :class="{ opening }"
    :aria-label="hero.name"
    aria-hidden="true"
    @cancel.prevent="dismiss"
  >
    <div class="curtains" aria-hidden="true">
      <div class="curtain curtain-left"></div>
      <div class="curtain curtain-right"></div>
    </div>
    <div class="curtain-seam" aria-hidden="true"></div>
    <div class="launch-packet" :style="launchStyle" aria-hidden="true"><i></i></div>

    <div class="intro-sky" :style="{ '--star-duration': `${starDuration}ms` }" aria-hidden="true">
      <span
        v-for="(keyword, index) in keywords"
        :key="keyword"
        class="intro-star"
        :style="{ '--star-delay': `${index * starStagger}ms` }"
        @animationend="finishStars($event, index)"
      >{{ keyword }}</span>
    </div>

    <div v-show="phase !== 'keywords'" class="intro-center">
      <div class="intro-brand">
        <img class="intro-logo" :src="withBase('/logo.svg')" alt="" width="82" height="82" />
        <p class="intro-title">{{ hero.name }}</p>
        <p class="intro-sub">{{ hero.tagline }}</p>
      </div>
      <button ref="enterButton" class="enter-btn" :class="{ ready: phase === 'ready' }" type="button" :disabled="phase !== 'ready' || opening" @click="enter">
        进入博客 <span aria-hidden="true">→</span>
      </button>
    </div>
  </dialog>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { withBase } from 'vitepress'

const props = defineProps({
  hero: { type: Object, required: true },
  getEntryPoint: { type: Function, required: true }
})
const emit = defineEmits(['launch', 'entered'])

const sessionKey = 'blog-constellation-intro'
const starDuration = 640
const starStagger = 240
const handoffTime = 390
const openTime = 900
const dialog = ref(null)
const enterButton = ref(null)
const keywords = props.hero.keywords ?? []
const phase = ref(keywords.length ? 'keywords' : 'brand')
const opening = ref(false)
const launchStyle = ref({})
let revealTimer
let closeTimer
let motionPreference

function rememberEntry() {
  try { sessionStorage.setItem(sessionKey, '1') } catch { /* The page still opens with storage disabled. */ }
}

function dismiss() {
  if (!dialog.value?.open) return
  rememberEntry()
  window.clearTimeout(revealTimer)
  window.clearTimeout(closeTimer)
  dialog.value.close()
  document.documentElement.classList.remove('blog-intro-pending')
  emit('entered')
}

function enter() {
  if (phase.value !== 'ready' || opening.value) return
  if (motionPreference.matches) {
    dismiss()
    return
  }

  const bounds = dialog.value.getBoundingClientRect()
  const start = { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 }
  const target = props.getEntryPoint() ?? { x: start.x + bounds.width * 0.14, y: start.y + bounds.height * 0.34 }
  const dx = target.x - start.x
  const dy = target.y - start.y
  launchStyle.value = {
    '--launch-x': `${dx}px`,
    '--launch-y': `${dy}px`,
    '--launch-angle': `${Math.atan2(dy, dx) * 180 / Math.PI}deg`,
    '--handoff-time': `${handoffTime}ms`
  }
  rememberEntry()
  opening.value = true
  emit('launch', handoffTime)
  closeTimer = window.setTimeout(dismiss, openTime)
}

function revealBrand() {
  phase.value = 'brand'
  revealTimer = window.setTimeout(async () => {
    phase.value = 'ready'
    await nextTick()
    enterButton.value?.focus({ preventScroll: true })
  }, 280)
}

function finishStars(event, index) {
  if (event.pseudoElement || index !== keywords.length - 1 || phase.value !== 'keywords') return
  window.clearTimeout(revealTimer)
  revealBrand()
}

function skipMotion() {
  if (motionPreference.matches) dismiss()
}

onMounted(() => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  motionPreference.addEventListener('change', skipMotion)
  let shown = false
  try { shown = sessionStorage.getItem(sessionKey) === '1' } catch { /* Storage is optional. */ }
  if (!shown && !motionPreference.matches) {
    dialog.value.removeAttribute('aria-hidden')
    dialog.value.showModal()
    if (keywords.length) revealTimer = window.setTimeout(revealBrand, starDuration + (keywords.length - 1) * starStagger + 100)
    else revealBrand()
  }
  document.documentElement.classList.remove('blog-intro-pending')
})

onUnmounted(() => {
  window.clearTimeout(revealTimer)
  window.clearTimeout(closeTimer)
  motionPreference?.removeEventListener('change', skipMotion)
})
</script>

<style scoped>
.intro-wrapper {
  --door-outer: #c0dae5;
  --door-inner: #e3f1f7;
  --door-shine: #f8fdff;
  --door-line: #39788d22;
  --seam: #1499b4;
  --seam-glow: #52b5d0;
  --star-ice: #195f79;
  --star-moon: #614f3b;
  --star-violet: #445985;
  --star-outline: #e8f4f8;
  --star-dust: #326d8f72;
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--vp-c-text-1);
  overflow: hidden;
}

.dark .intro-wrapper {
  --door-outer: #071521;
  --door-inner: #0e283b;
  --door-shine: #1b4054;
  --door-line: #88d5f421;
  --seam: #80e7f5;
  --seam-glow: #31bfdc;
  --star-ice: #b0eef5;
  --star-moon: #f5ecd8;
  --star-violet: #c6d4ff;
  --star-outline: #132c3e;
  --star-dust: #a9e8ff90;
}

.intro-wrapper::backdrop { background: transparent; }
:global(html:has(.intro-wrapper[open])) { overflow: hidden; scrollbar-gutter: stable; }

.blog-intro-pending .intro-wrapper:not([open]) {
  display: block;
  z-index: 9999;
  pointer-events: none;
  animation: hide-pending-curtain 0s 2500ms forwards;
}

.blog-intro-pending .intro-wrapper:not([open]) .enter-btn { visibility: hidden; }

@keyframes hide-pending-curtain {
  to { visibility: hidden; }
}

.curtains { position: absolute; inset: 0; perspective: 950px; }

.curtain {
  --door-direction: to right;
  position: absolute;
  inset-block: 0;
  width: calc(50% + 1px);
  background:
    repeating-linear-gradient(0deg, transparent 0 57px, var(--door-line) 58px, transparent 59px),
    radial-gradient(ellipse at 50% 43%, var(--door-shine), transparent 73%),
    linear-gradient(var(--door-direction), var(--door-outer), var(--door-inner));
  transition: transform 690ms cubic-bezier(0.73, 0.03, 0.22, 1) 90ms;
}

.curtain-left { left: 0; transform-origin: left center; }
.curtain-right { right: 0; transform-origin: right center; --door-direction: to left; }

.curtain::before {
  content: '';
  position: absolute;
  inset: 7% 8%;
  border: 1px solid var(--door-line);
  background:
    linear-gradient(var(--door-direction), transparent 6%, var(--door-line) 6% 6.2%, transparent 6.2% 16%, var(--door-line) 16% 16.2%, transparent 16.2%),
    repeating-linear-gradient(0deg, transparent 0 10px, var(--door-line) 10px 11px) 5% 80% / 15px 81px no-repeat;
}

.curtain::after {
  content: '';
  position: absolute;
  inset-block: 0;
  width: 2px;
  background: linear-gradient(transparent, var(--seam) 40% 60%, transparent);
  box-shadow: 0 0 23px var(--seam-glow);
  opacity: 0.56;
}

.curtain-left::after { right: 0; }
.curtain-right::after { left: 0; }

.curtain-seam {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 1px;
  height: 90%;
  background: linear-gradient(transparent, var(--seam) 39% 61%, transparent);
  box-shadow: 0 0 22px var(--seam-glow);
  transform: translate(-50%, -50%);
  opacity: 0.35;
}

.intro-sky {
  position: absolute;
  inset: 0;
  width: min(100%, 1280px);
  height: min(100%, 800px);
  margin: auto;
  pointer-events: none;
  background:
    radial-gradient(circle at 12% 17%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 34% 9%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 58% 12%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 87% 11%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 8% 38%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 41% 32%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 92% 34%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 9% 72%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 32% 68%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 61% 75%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 89% 84%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 27% 93%, var(--star-dust) 1px, transparent 2px),
    radial-gradient(circle at 67% 95%, var(--star-dust) 1px, transparent 2px);
  transition: opacity 340ms ease;
}

.intro-star {
  --drift: max(-13vw, -180px);
  --drop: min(24vh, 220px);
  --trail-angle: 46deg;
  --tilt: 0deg;
  position: absolute;
  left: var(--x);
  top: var(--y);
  transform: translate(-50%, -50%) rotate(var(--tilt));
  color: var(--ink, var(--star-ice));
  font-family: var(--word-font, var(--vp-font-family-base));
  font-size: var(--word-size);
  font-style: var(--word-style, normal);
  font-weight: var(--word-weight, 780);
  line-height: 1;
  letter-spacing: var(--word-spacing, -0.06em);
  white-space: nowrap;
  opacity: 0;
}

.intro-star:nth-child(even) { --drift: min(13vw, 180px); --trail-angle: 137deg; }

.intro-star:nth-child(1) { --x: 24%; --y: 22%; --tilt: -10deg; --word-size: clamp(36px, 7.8vw, 100px); --word-weight: 870; }
.intro-star:nth-child(2) { --x: 73%; --y: 18%; --tilt: 8deg; --word-size: clamp(34px, 6.4vw, 83px); --word-font: Georgia, serif; --word-style: italic; --word-weight: 700; --ink: var(--star-moon); }
.intro-star:nth-child(3) { --x: 17%; --y: 50%; --tilt: -7deg; --word-size: clamp(27px, 5.05vw, 68px); --word-weight: 800; --ink: var(--star-violet); }
.intro-star:nth-child(4) { --x: 83%; --y: 47%; --tilt: 10deg; --word-size: clamp(30px, 5.8vw, 76px); --word-font: Georgia, serif; --word-weight: 700; }
.intro-star:nth-child(5) { --x: 25%; --y: 79%; --tilt: 6deg; --word-size: clamp(31px, 5.5vw, 72px); --word-weight: 850; --ink: var(--star-violet); }
.intro-star:nth-child(6) { --x: 76%; --y: 77%; --tilt: -8deg; --word-size: clamp(27px, 4.8vw, 65px); --word-font: var(--vp-font-family-mono); --word-style: italic; --word-weight: 650; }
.intro-star:nth-child(7) { --x: 54%; --y: 88%; --tilt: 7deg; --word-size: clamp(24px, 3.3vw, 43px); --word-font: var(--vp-font-family-mono); --word-spacing: 0.08em; --ink: var(--star-moon); }

.intro-star:nth-child(3) { -webkit-text-fill-color: var(--star-outline); -webkit-text-stroke: 1px currentColor; }

.intro-star::before {
  content: '';
  position: absolute;
  top: 0.04em;
  left: -0.21em;
  width: clamp(4px, 0.55vw, 7px);
  aspect-ratio: 1;
  background: currentColor;
  transform: rotate(45deg);
}

.intro-star::after {
  content: '';
  position: absolute;
  top: 0.07em;
  right: calc(100% + 0.17em);
  width: clamp(25px, 7vw, 104px);
  height: 1px;
  transform: rotate(var(--trail-angle));
  transform-origin: right;
  background: linear-gradient(90deg, transparent, currentColor);
  opacity: 0;
}

.intro-wrapper[open] .intro-star {
  animation: star-landing var(--star-duration) cubic-bezier(0.2, 0.72, 0.32, 1) var(--star-delay) both;
}

.intro-wrapper[open] .intro-star::after {
  animation: star-trail var(--star-duration) ease-out var(--star-delay) both;
}

@keyframes star-landing {
  0% { opacity: 0; transform: translate(calc(-50% + var(--drift)), calc(-50% - var(--drop))) rotate(calc(var(--tilt) - 12deg)) scale(0.42); }
  34% { opacity: 1; }
  100% { opacity: 1; transform: translate(-50%, -50%) rotate(var(--tilt)); }
}

@keyframes star-trail {
  0%, 100% { opacity: 0; }
  28% { opacity: 0.78; }
  68% { opacity: 0.32; }
}

.intro-center {
  position: absolute;
  inset: 0;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 14px;
  padding: 24px;
  text-align: center;
  transition: opacity 145ms ease, transform 180ms ease;
}

.intro-brand { display: grid; justify-items: center; gap: 12px; }
.intro-wrapper[open] .intro-brand { animation: brand-reveal 280ms cubic-bezier(0.2, 0.7, 0.3, 1) both; }

@keyframes brand-reveal {
  from { opacity: 0; transform: translateY(9px); }
  to { opacity: 1; transform: translateY(0); }
}

.intro-logo { border-radius: 22%; box-shadow: 0 12px 32px -12px var(--seam-glow); }
.intro-title { margin: 5px 0 0; font-size: clamp(3rem, 7vw, 5.5rem); font-weight: 800; line-height: 1.04; letter-spacing: -0.04em; }
.intro-sub { margin: 0; color: var(--vp-c-text-2); font-size: clamp(1rem, 2vw, 1.2rem); }

.enter-btn {
  display: inline-flex;
  align-items: center;
  gap: 18px;
  min-height: 48px;
  margin-top: 13px;
  padding: 0 20px;
  border: 1px solid #086c82;
  border-radius: 8px;
  background: #086c82;
  color: #fff;
  font-weight: 650;
  transition: background 150ms ease;
}

.enter-btn:hover { background: #07576a; }
.enter-btn:not(.ready) { visibility: hidden; }
.enter-btn.ready { animation: brand-reveal 210ms cubic-bezier(0.2, 0.7, 0.3, 1) both; }
.dark .enter-btn { background: #77deed; border-color: #77deed; color: #092432; }
.dark .enter-btn:hover { background: #a2eef7; }
.enter-btn:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 4px; }

.launch-packet {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 20px;
  height: 20px;
  opacity: 0;
  pointer-events: none;
}

.launch-packet i {
  position: absolute;
  inset: 0;
  transform: rotate(30deg) skew(-10deg, -10deg);
  border: 1px solid #c9fbff;
  border-radius: 2px;
  background: linear-gradient(145deg, #f1fdff 9%, #84e7f7 34%, #1186a3 90%);
  box-shadow: 0 0 24px var(--seam-glow), 3px 4px 0 #2589a7;
}

.launch-packet::before {
  content: '';
  position: absolute;
  right: 50%;
  top: 48%;
  width: clamp(25px, 10vw, 120px);
  height: 2px;
  transform: rotate(var(--launch-angle));
  transform-origin: right center;
  background: linear-gradient(to right, transparent, var(--seam));
}

.opening .intro-center { opacity: 0; transform: scale(1.025); pointer-events: none; }
.opening .intro-sky { opacity: 0; }
.opening .curtain-left { transform: translateX(-108%) rotateY(25deg) scale(0.96); }
.opening .curtain-right { transform: translateX(108%) rotateY(-25deg) scale(0.96); }
.opening .curtain-seam { animation: seam-ignition 320ms ease both; }
.opening .launch-packet { animation: packet-launch var(--handoff-time) cubic-bezier(0.45, 0.08, 0.27, 1) both; }

@keyframes seam-ignition {
  0% { opacity: 0.35; transform: translate(-50%, -50%) scaleX(1); }
  28% { opacity: 1; transform: translate(-50%, -50%) scaleX(4); }
  100% { opacity: 0; transform: translate(-50%, -50%) scaleX(1); }
}

@keyframes packet-launch {
  0%, 14% { opacity: 0; transform: translate(-50%, -50%) scale(0.3); }
  42% {
    opacity: 1;
    transform: translate(
      calc(var(--launch-x) * 0.18 + clamp(34px, 6vw, 86px) - 50%),
      calc(var(--launch-y) * 0.18 - clamp(22px, 5vh, 50px) - 50%)
    ) scale(2.05);
  }
  93% { opacity: 1; }
  100% { opacity: 0; transform: translate(calc(var(--launch-x) - 50%), calc(var(--launch-y) - 50%)) scale(0.92); }
}

@media (max-width: 520px) {
  .intro-logo { width: 68px; height: 68px; }
  .curtain::before { inset-inline: 10%; }
  .intro-center { gap: 12px; }
  .intro-star { --drop: min(17vh, 122px); }
  .intro-star:nth-child(1) { --x: 24%; --y: 15%; }
  .intro-star:nth-child(2) { --x: 73%; --y: 20%; }
  .intro-star:nth-child(3) { --x: 22%; --y: 29%; }
  .intro-star:nth-child(4) { --x: 76%; --y: 30%; }
  .intro-star:nth-child(5) { --x: 24%; --y: 76%; }
  .intro-star:nth-child(6) { --x: 76%; --y: 79%; }
  .intro-star:nth-child(7) { --x: 52%; --y: 89%; }
}

@media (max-height: 550px) {
  .intro-center { gap: 8px; padding: 10px; }
  .intro-brand { gap: 6px; }
  .intro-logo { width: 49px; height: 49px; }
  .intro-title { font-size: clamp(2.1rem, 6vw, 3.5rem); }
  .enter-btn { min-height: 42px; margin-top: 6px; }
}

@media (max-height: 550px) and (min-width: 521px) {
  .intro-star { font-size: min(var(--word-size), 9vh); }
}

@media (prefers-reduced-motion: reduce) {
  .intro-wrapper { display: none; }
}
</style>
