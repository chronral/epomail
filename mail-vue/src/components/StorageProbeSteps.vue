<template>
  <ul v-if="steps" class="storage-probe-steps">
    <li v-for="[name, label] in labels" :key="name">
      {{ label }} · {{ states[steps[name]] }}
    </li>
  </ul>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

defineProps({ steps: Object });
const { t } = useI18n();
const labels = computed(() => [
  ['write', t('probeWrite')], ['read', t('probeRead')], ['delete', t('probeDelete')],
  ['sign', t('probeSign')], ['cleanup', t('probeCleanup')]
]);
const states = computed(() => ({
  passed: t('probePassed'), failed: t('probeFailed'), skipped: t('probeSkipped')
}));
</script>
