<template>
  <el-container class="layout" direction="vertical">
    <el-header class="custom-header">
      <Header />
    </el-header>
    <el-container class="body-container">
      <el-aside
          v-show="!isSettingsMode"
          id="mail-sidebar"
          @keydown.esc="closeMobileSidebar"
          :inert="isMobile && !uiStore.asideShow"
          class="aside"
          :class="uiStore.asideShow ? 'aside-show' : 'el-aside-hide'">
        <Aside />
      </el-aside>
      <div
          :class="(uiStore.asideShow && isMobile)? 'overlay-show':'overlay-hide'"
          @click="closeMobileSidebar"
      ></div>
      <el-container class="main-container" :inert="mailDrawerOpen">
        <el-main>
          <Main />
        </el-main>
      </el-container>
      <button
          v-if="!isSettingsMode && isMobile && hasPerm('email:send')"
          class="compose-fab"
          :inert="mailDrawerOpen"
          :aria-label="$t('writeEmail')"
          @click="uiStore.writerRef?.open?.()"
      >
        <Icon icon="material-symbols:edit-outline-sharp" width="26" height="26"/>
      </button>
    </el-container>
    <el-footer :inert="mailDrawerOpen" class="custom-footer" height="22px">
      <StatusBar />
    </el-footer>
  </el-container>
  <writer ref="writerRef" />
</template>

<script setup>
import Aside from '@/layout/aside/index.vue'
import Header from '@/layout/header/index.vue'
import Main from '@/layout/main/index.vue'
import StatusBar from '@/layout/status-bar/index.vue'
import { ref, onMounted, onBeforeUnmount, computed, watch, nextTick } from 'vue'
import { Icon } from '@iconify/vue'
import { hasPerm } from '@/perm/perm.js'
import {useUiStore} from "@/store/ui.js";
import {useRoute, useRouter} from "vue-router";
import writer from '@/layout/write/index.vue'

const uiStore = useUiStore();
const route = useRoute();
const router = useRouter();
const writerRef = ref({})
const isMobile = ref(window.innerWidth < 1025)

const isSettingsMode = computed(() => {
  const name = route.name;
  const path = route.path || '';
  if (path.startsWith('/manage') || path.startsWith('/admin') || path.startsWith('/settings') || path.startsWith('/audit')) return true;
  return [
    'user-profile', 'profile', 'general-setting', 'profile-setting', 'setting', 'data-setting', 'label-setting',
    'manage-root', 'manage-role-root', 'admin-root',
    'manage-analysis', 'manage-users', 'manage-mail', 'manage-roles', 'manage-reg-keys', 'manage-system', 'manage-apps', 'manage-rules', 'manage-audit',
    'category-setting', 'analysis', 'user', 'all-email', 'role', 'reg-key', 'sys-setting', 'oauth-app', 'audit-report'
  ].includes(name);
})

const mailDrawerOpen = computed(() => isMobile.value && uiStore.asideShow && !isSettingsMode.value)

function closeMobileSidebar(event) {
  if (event.type === 'keydown' && !mailDrawerOpen.value) return
  const restoreFocus = mailDrawerOpen.value
  uiStore.asideShow = false
  if (restoreFocus) {
    event.preventDefault()
    nextTick(() => document.querySelector('.mobile-menu-btn[aria-controls="mail-sidebar"]')?.focus())
  }
}

const handleResize = () => {
  const mobile = window.innerWidth < 1025
  // 仅在跨断点时同步抽屉开合：移动端软键盘/地址栏收展等 resize 不应把抽屉砸关
  if (mobile !== isMobile.value) {
    uiStore.asideShow = !mobile
  }
  isMobile.value = mobile
}

const checkComposeQuery = () => {
  if (route.query.composeTo) {
    const targetEmail = route.query.composeTo;
    // Delay slightly to ensure layout is fully rendered and avoid animation stutter
    setTimeout(() => {
      if (writerRef.value && writerRef.value.openWithRecipient) {
        writerRef.value.openWithRecipient(targetEmail);
        
        // Remove query param without triggering reload
        const newQuery = { ...route.query };
        delete newQuery.composeTo;
        router.replace({ query: newQuery });
      }
    }, 400);
  }
}

onMounted(() => {
  uiStore.writerRef = writerRef

  window.addEventListener('resize', handleResize)
  handleResize()
  
  checkComposeQuery()

  // Ensure loading overlay is immediately dismissed as soon as layout mounts
  const doc = document.getElementById('loading-first');
  if (doc) {
    doc.classList.add('loading-hide');
    setTimeout(() => {
      if (doc && doc.parentNode) doc.parentNode.removeChild(doc);
    }, 400);
  }
})

watch(() => route.query.composeTo, (newVal) => {
  if (newVal) {
    checkComposeQuery();
  }
});

// 移动端：任何路由跳转后自动收起抽屉侧栏
watch(() => route.name, () => {
  if (isMobile.value) {
    uiStore.asideShow = false
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
})
</script>

<style lang="scss" scoped>
.custom-header {
  height: 64px;
  padding: 0;
  border-bottom: 1px solid var(--border-subtle, var(--el-border-color));
  background: var(--bg-surface, var(--el-bg-color));
}

.custom-footer {
  padding: 0;
  height: 22px;
  background: var(--bg-surface, var(--el-bg-color));
  border-top: 1px solid var(--border-subtle, var(--el-border-color));
  display: flex;
  align-items: center;
}

@media (max-width: 767px) {
  .custom-footer {
    height: auto;
    min-height: 22px;
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
}

.el-aside-hide {
  transition: all 0.2s ease;
  z-index: 100;
  @media (max-width: 1025px) {
    position: fixed;
    left: 0;
    height: 100%;
    transform: translateX(-100%);
  }
}

.aside-show {
  transition: all 0.2s ease;
  z-index: 101;
  @media (max-width: 1025px) {
    position: fixed;
    top: 0;
    left: 0;
    height: calc(100% - 64px - 22px);
    background: var(--bg-surface, var(--el-bg-color));
    transform: translateX(0);
    box-shadow: 2px 0 8px rgba(0,0,0,0.1);
  }
}

.aside {
  overscroll-behavior-y: contain;
  width: auto;
  transition: width 0.2s ease;
  background: var(--bg-surface, var(--el-bg-color));
  border-right: 1px solid var(--border-subtle, var(--el-border-color));
}

.layout {
  height: 100%;
  position: fixed;
  width: 100%;
  top: 0;
  left: 0;
  overflow: hidden;
  background: var(--bg-base, #f4f7fc);
}

.body-container {
  flex: 1;
  overflow: hidden;
  position: relative;
}

.main-container {
  height: 100%;
  background: var(--bg-base, #f4f7fc);
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.el-main {
  padding: 0;
  background: transparent;
}

.overlay-show {
  touch-action: none;
  position: fixed;
  top: 64px;
  left: 0;
  width: 100vw;
  height: calc(100vh - 64px);
  background: rgba(0, 0, 0, 0.4);
  z-index: 99;
  transition: all 0.3s;
}

.overlay-hide {
  display: flex;
  pointer-events: none;
  opacity: 0;
}

/* 移动端写信 FAB */
.compose-fab {
  position: absolute;
  right: 18px;
  bottom: 14px;
  z-index: 90;
  width: 54px;
  height: 54px;
  border-radius: 50%;
  border: none;
  background: linear-gradient(135deg, var(--el-color-primary), var(--el-color-primary-light-3, #8b5cf6));
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.45);
  cursor: pointer;
  transition: transform 0.15s ease;
}

.compose-fab:active {
  transform: scale(0.94);
}
</style>
