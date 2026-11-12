<template>
  <section class="pipeline-hero" :class="{ arriving }" aria-labelledby="pipeline-title">
    <div class="hero-copy">
      <h1 id="pipeline-title">{{ hero.name }}</h1>
      <p>{{ hero.tagline }}</p>
      <div class="hero-actions">
        <a
          v-for="(action, index) in hero.actions"
          :key="action.link"
          :ref="index === 0 ? setPrimaryLink : null"
          :href="withBase(action.link)"
          :class="{ primary: index === 0 }"
        >{{ action.text }}<span v-if="index === 0" aria-hidden="true">↗</span></a>
      </div>
    </div>

    <section class="pipeline" aria-labelledby="pipeline-flow-title">
      <div class="pipeline-header">
        <div>
          <h2 id="pipeline-flow-title"><code>eng_aud</code> 审计探针</h2>
          <p>上游流量事件 · 模拟 HTTP 请求</p>
        </div>
        <button v-if="!reducedMotion" class="replay" type="button" @click="play()">
          <span aria-hidden="true">↻</span> 播放流程
        </button>
      </div>

      <div ref="viewport" class="scene" @pointermove="tiltScene" @pointerleave="resetTilt">
        <canvas ref="canvas" aria-hidden="true"></canvas>
        <span
          v-for="(module, index) in stages"
          v-show="anchors.modules[index]"
          :key="module.name"
          class="module-marker"
          :class="{ active: activeModule === index }"
          :style="anchorStyle(anchors.modules[index])"
          aria-hidden="true"
        >{{ index + 1 }}</span>
        <span
          v-for="(branch, index) in branches"
          v-show="anchors.branches[index]"
          :key="branch"
          class="branch-label"
          :class="{ 'http-lane': index === 0, 'alt-lane': index === 1 || index === 2, 'async-lane': index === 3, 'alarm-lane': index === 4, 'alarm-active': index === 4 && alarmLit }"
          :style="anchorStyle(anchors.branches[index])"
          aria-hidden="true"
        >{{ branch }}</span>
      </div>

      <ol class="pipeline-steps" aria-label="审计流程步骤">
        <li v-for="(stage, index) in stages" :key="stage.name">
          <button
            type="button"
            :class="{ active: activeModule === index }"
            :aria-pressed="activeModule === index"
            @click="selectStage(index)"
          >
            <span aria-hidden="true">{{ index + 1 }}</span>{{ stage.name }}
          </button>
        </li>
      </ol>

      <div class="stage-detail">
        <p>{{ currentStage.detail }}</p>
        <a :href="withBase(currentStage.link)">{{ currentStage.article }} <span aria-hidden="true">↗</span></a>
      </div>

      <fieldset class="scenario">
        <legend class="sr-only">模拟请求类型</legend>
        <label><input v-model="hitRule" type="radio" name="aud-scenario" :value="false" />普通请求</label>
        <label><input v-model="hitRule" type="radio" name="aud-scenario" :value="true" />命中规则</label>
        <span class="scenario-result" :class="{ 'alarm-active': alarmLit }">{{ hitRule ? '审计日志 + 告警' : '仅审计日志' }}</span>
      </fieldset>
    </section>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import { alarmStart, auditStageAt, drawPacketScene } from './packetScene.mjs'

defineProps({ hero: { type: Object, required: true } })

const stages = [
  { name: '共享内存', detail: '工作线程从共享内存队列批量读取结构化事件，逐条交给 FrameWork。', article: '共享内存读取', link: '/posts/aas-1.html#_4-2-共享内存零拷贝' },
  { name: '解析分流', detail: '展开 GET /api/orders 和 200 OK，再按事件类型路由到 HTTP、HTTP/2 或 WebSocket。', article: '流程调度', link: '/posts/aas-1.html#_4-3-framework-节点流水线' },
  { name: '审计节点', detail: '按配置运行 Node / Action，识别应用与 API、打敏感标签、检测风险。部分风险任务送入异步支路。', article: 'Node / Action 实现', link: '/posts/crtp-pluggable-framework.html' },
  { name: 'Kafka 输出', detail: '用 yyjson 序列化审计日志，再发送到 Kafka。规则命中时还会输出告警日志。', article: '日志输出', link: '/posts/aas-1.html#_4-5-kafka-出口' }
]
const branches = ['HTTP', 'HTTP/2', 'WebSocket', '异步检测', '告警']

const { isDark } = useData()
const primaryLink = ref(null)
const viewport = ref(null)
const canvas = ref(null)
const anchors = shallowRef({ modules: [], branches: [] })
const selected = ref(0)
const passing = ref(null)
const arriving = ref(false)
const reducedMotion = ref(false)
const hitRule = ref(false)
const alarmLit = ref(false)
const activeModule = computed(() => passing.value ?? selected.value)
const currentStage = computed(() => stages[activeModule.value])

let context
let observer
let motionPreference
let frame = 0
let playback = null
let completed = false
let entryPoint
let width = 0
let height = 0
let tilt = { x: 0, y: 0 }
let geometryDirty = true

function render(time) {
  frame = 0
  if (!context || !width || !height) return

  let progress = completed ? 1 : null
  if (playback && time >= playback.start) {
    progress = Math.min(1, (time - playback.start) / playback.duration)
    passing.value = auditStageAt(progress)
    if (progress === 1) {
      playback = null
      completed = true
      selected.value = stages.length - 1
      passing.value = null
    }
  }
  alarmLit.value = hitRule.value && progress !== null && progress >= alarmStart

  const projection = drawPacketScene(context, {
    width, height, dark: isDark.value, tilt, active: activeModule.value, progress,
    waiting: playback && time < playback.start, hitRule: hitRule.value
  })
  if (geometryDirty) {
    entryPoint = projection.entry
    anchors.value = projection
    geometryDirty = false
  }
  if (playback) requestDraw()
}

function requestDraw() {
  if (context && !frame) frame = requestAnimationFrame(render)
}

function resize() {
  if (!context) return
  width = viewport.value.clientWidth
  height = viewport.value.clientHeight
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.value.width = Math.round(width * pixelRatio)
  canvas.value.height = Math.round(height * pixelRatio)
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  geometryDirty = true
  requestDraw()
}

function tiltScene(event) {
  if (event.pointerType !== 'mouse' || reducedMotion.value || playback) return
  const bounds = viewport.value.getBoundingClientRect()
  tilt = {
    x: (event.clientX - bounds.left) / bounds.width * 2 - 1,
    y: (event.clientY - bounds.top) / bounds.height * 2 - 1
  }
  geometryDirty = true
  requestDraw()
}

function resetTilt() {
  tilt = { x: 0, y: 0 }
  geometryDirty = true
  requestDraw()
}

function play({ delay = 0 } = {}) {
  if (reducedMotion.value || !context) return
  completed = false
  selected.value = 0
  playback = { start: performance.now() + delay, duration: 5250 }
  passing.value = null
  requestDraw()
}

function selectStage(index) {
  playback = null
  completed = false
  passing.value = null
  selected.value = index
  requestDraw()
}

function anchorStyle(point) {
  return point && { left: `${point[0]}px`, top: `${point[1]}px` }
}

function setPrimaryLink(element) {
  primaryLink.value = element
}

function playIntro(delay) {
  arriving.value = true
  play({ delay })
}

function getEntryPoint() {
  if (!entryPoint || !viewport.value) return null
  const bounds = viewport.value.getBoundingClientRect()
  const x = bounds.left + entryPoint[0]
  const y = bounds.top + entryPoint[1]
  return y < window.innerHeight ? { x, y } : null
}

function syncMotionPreference() {
  reducedMotion.value = motionPreference.matches
  if (reducedMotion.value) {
    playback = null
    completed = false
    passing.value = null
    arriving.value = false
    resetTilt()
  }
}

onMounted(() => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncMotionPreference()
  motionPreference.addEventListener('change', syncMotionPreference)
  context = canvas.value.getContext('2d')
  observer = new ResizeObserver(resize)
  observer.observe(viewport.value)
  resize()
})

onUnmounted(() => {
  observer?.disconnect()
  motionPreference?.removeEventListener('change', syncMotionPreference)
  cancelAnimationFrame(frame)
})

watch([isDark, activeModule], requestDraw)
watch(hitRule, () => {
  if (playback || completed) play()
  else requestDraw()
})

defineExpose({
  getEntryPoint,
  playIntro,
  focusPrimary: () => primaryLink.value?.focus({ preventScroll: true })
})
</script>

<style scoped>
.pipeline-hero {
  display: grid;
  grid-template-columns: minmax(0, 0.78fr) minmax(0, 1.22fr);
  align-items: center;
  gap: clamp(24px, 4vw, 64px);
  max-width: 1264px;
  margin-inline: auto;
  padding: clamp(48px, 8vw, 110px) 32px clamp(44px, 6vw, 80px);
}

.hero-copy h1 {
  margin: 0;
  color: var(--vp-c-text-1);
  font-size: clamp(3rem, 6.8vw, 6rem);
  font-weight: 800;
  line-height: 1.06;
  letter-spacing: -0.055em;
}

.hero-copy p {
  margin: 24px 0 0;
  color: var(--vp-c-text-2);
  font-size: clamp(1rem, 1.65vw, 1.375rem);
  font-weight: 500;
  line-height: 1.6;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
}

.hero-actions a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  min-height: 46px;
  padding: 0 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  color: var(--vp-c-text-1);
  font-size: 14px;
  font-weight: 650;
  transition: background 160ms ease, border-color 160ms ease;
}

.hero-actions a:hover { background: var(--surface-secondary); }
.hero-actions a.primary { background: #086c82; border-color: #086c82; color: #fff; }
.hero-actions a.primary:hover { background: #07576a; border-color: #07576a; }
.dark .hero-actions a.primary { background: #77deed; border-color: #77deed; color: #092432; }
.dark .hero-actions a.primary:hover { background: #9aebf6; border-color: #9aebf6; }

.pipeline {
  --stage-background: #e8f3f7;
  --stage-wash: #fcfeff;
  --stage-highlight: #d7eaf1;
  --stage-border: #b8d4df;
  --stage-marker: #fbfeff;
  min-width: 0;
  border: 1px solid var(--stage-border);
  border-radius: 18px;
  background: radial-gradient(ellipse at 54% 32%, var(--stage-wash), var(--stage-background) 76%);
  box-shadow: 0 20px 40px -28px #29516870;
  overflow: hidden;
}

.dark .pipeline {
  --stage-background: #0d2030;
  --stage-wash: #17374a;
  --stage-highlight: #19364a;
  --stage-border: #2c4e63;
  --stage-marker: #163448;
  box-shadow: 0 20px 48px -28px #01060b;
}

.pipeline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px 0;
}

.pipeline-header h2 {
  margin: 0;
  color: var(--vp-c-text-1);
  font-size: 15px;
  font-weight: 680;
}

.pipeline-header h2 code { color: var(--accent-primary); font-family: var(--vp-font-family-mono); }
.pipeline-header p { margin: 4px 0 0; color: var(--vp-c-text-2); font-size: 12px; line-height: 1.4; }

.replay {
  min-height: 36px;
  padding-inline: 9px;
  border: 1px solid var(--stage-border);
  border-radius: 6px;
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 560;
  white-space: nowrap;
}

.replay span { margin-right: 3px; color: var(--accent-primary); font-size: 16px; }
.replay:hover { background: var(--stage-highlight); }

.scene {
  position: relative;
  height: clamp(215px, 24vw, 328px);
  isolation: isolate;
}

.scene canvas { display: block; width: 100%; height: 100%; }

.module-marker,
.branch-label {
  position: absolute;
  transform: translate(-50%, -50%);
  color: var(--vp-c-text-1);
  pointer-events: none;
}

.module-marker {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1px solid var(--stage-border);
  border-radius: 6px;
  background: var(--stage-marker);
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  font-weight: 650;
}

.module-marker.active { border-color: var(--accent-primary); color: var(--accent-primary); }

.branch-label {
  padding: 2px 5px;
  border: 1px solid var(--stage-border);
  border-radius: 4px;
  background: var(--stage-marker);
  color: var(--vp-c-text-2);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
}

.http-lane { color: var(--accent-primary); }
.alt-lane { color: #425a88; }
.dark .alt-lane { color: #c2cefc; }
.alarm-active { color: #a8482c; }
.dark .alarm-active { color: #ffb683; }

.pipeline-steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--stage-border);
}

.pipeline-steps li + li { border-left: 1px solid var(--stage-border); }

.pipeline-steps button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  width: 100%;
  min-height: 45px;
  padding: 6px 4px;
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 650;
  transition: background 160ms ease;
}

.pipeline-steps button > span { color: var(--accent-primary); font: 600 11px var(--vp-font-family-mono); }
.pipeline-steps button:hover,
.pipeline-steps button.active { background: var(--stage-highlight); }
.pipeline-steps button.active { box-shadow: inset 0 -2px var(--accent-primary); }

.stage-detail {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px 16px;
  min-height: 70px;
  padding: 10px 16px;
  border-block: 1px solid var(--stage-border);
  font-size: 13px;
  line-height: 1.55;
}

.stage-detail p { margin: 0; color: var(--vp-c-text-2); }
.stage-detail a { color: var(--accent-primary); font-weight: 650; }
.stage-detail a:hover { text-decoration: underline; }

.scenario {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  min-width: 0;
  margin: 0;
  padding: 5px 16px;
  border: 0;
  color: var(--vp-c-text-2);
  font-size: 12px;
}

.scenario label { display: inline-flex; align-items: center; gap: 5px; min-height: 36px; cursor: pointer; }
.scenario input { accent-color: var(--accent-primary); }
.scenario-result { margin-inline-start: auto; font-weight: 650; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.pipeline-hero :is(a, button):focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 3px; }
.pipeline-steps button:focus-visible { outline-offset: -3px; }

.arriving .hero-copy { animation: copy-arrive 850ms cubic-bezier(0.2, 0.75, 0.3, 1) both; }

@keyframes copy-arrive {
  0%, 38% { opacity: 0; transform: translateY(12px); }
  100% { opacity: 1; transform: translateY(0); }
}

@media (max-width: 960px) {
  .pipeline-hero { grid-template-columns: 1fr; gap: 32px; padding-top: 50px; }
  .scene { height: clamp(230px, 45vw, 365px); }
}

@media (max-width: 520px) {
  .pipeline-hero { padding: 37px 20px 36px; gap: 27px; }
  .hero-copy p { margin-top: 14px; }
  .hero-actions { margin-top: 20px; }
  .pipeline { border-radius: 13px; }
  .pipeline-header { padding: 11px 11px 0; }
  .scene { height: clamp(155px, 47vw, 220px); }
  .module-marker { width: 19px; height: 19px; font-size: 10px; }
  .branch-label { padding: 1px 3px; font-size: 9px; }
  .pipeline-steps button { gap: 3px; font-size: 11px; }
  .pipeline-steps button > span { font-size: 10px; }
  .stage-detail { grid-template-columns: 1fr; min-height: 96px; padding: 9px 11px; font-size: 12px; }
  .scenario { gap: 3px 8px; padding-inline: 11px; font-size: 11px; }
}

@media (prefers-reduced-motion: reduce) {
  .arriving .hero-copy { animation: none; }
  .pipeline-hero :is(a, button) { transition: none; }
}
</style>
