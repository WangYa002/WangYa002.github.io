<template>
  <DefaultTheme.Layout>
    <template #nav-bar-title-before>
      <Logo class="nav-logo" />
    </template>
    <template #doc-footer-before>
      <Busuanzi class="page-views" />
    </template>
    <template #layout-top>
      <IntroAnimation
        v-if="frontmatter.pipelineHero"
        :hero="frontmatter.pipelineHero"
        :get-entry-point="getPacketEntry"
        @launch="playEntrance"
        @entered="focusHome"
      />
    </template>
    <template #home-hero-before>
      <PipelineHero v-if="frontmatter.pipelineHero" ref="pipelineHero" :hero="frontmatter.pipelineHero" />
    </template>
  </DefaultTheme.Layout>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, useRoute } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Busuanzi from './Busuanzi.vue'
import Logo from './Logo.vue'
import IntroAnimation from './IntroAnimation.vue'
import PipelineHero from './PipelineHero.vue'
import { getChinaTimeTheme } from '../chinaTimeTheme.mjs'

const route = useRoute()
const { frontmatter, isDark } = useData()
const pipelineHero = ref(null)
let lastScheduledTheme
let themeCheckInterval

function getPacketEntry() {
  return pipelineHero.value?.getEntryPoint()
}

function playEntrance(delay) {
  pipelineHero.value?.playIntro(delay)
}

function focusHome() {
  pipelineHero.value?.focusPrimary()
}

function updateBrowserThemeColor() {
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content', isDark.value ? '#0B1824' : '#F3F8FA'
  )
}

function syncThemeAtBoundary() {
  const scheduledTheme = getChinaTimeTheme()
  if (scheduledTheme !== lastScheduledTheme) {
    lastScheduledTheme = scheduledTheme
    isDark.value = scheduledTheme === 'dark'
  }
}

function collapseActiveSidebarGroup() {
  // VitePress automatically opens the group containing the current article.
  nextTick(() => {
    requestAnimationFrame(() => {
      document
        .querySelectorAll('.VPSidebarItem.level-0.has-active:not(.collapsed) > .item')
        .forEach(item => item.click())
    })
  })
}

onMounted(() => {
  collapseActiveSidebarGroup()
  lastScheduledTheme = getChinaTimeTheme()
  isDark.value = lastScheduledTheme === 'dark'
  updateBrowserThemeColor()
  themeCheckInterval = window.setInterval(syncThemeAtBoundary, 30_000)
  document.addEventListener('visibilitychange', syncThemeAtBoundary)
})
onUnmounted(() => {
  window.clearInterval(themeCheckInterval)
  document.removeEventListener('visibilitychange', syncThemeAtBoundary)
})
watch(() => route.path, collapseActiveSidebarGroup)
watch(isDark, updateBrowserThemeColor)
</script>

<style scoped>
.page-views {
  margin-bottom: 1rem;
}

:deep(.nav-logo) {
  width: 36px;
  height: 36px;
  margin-right: 10px;
}

:deep(.VPNavBar) {
  z-index: 100;
  position: relative;
}

</style>
