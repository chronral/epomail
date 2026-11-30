<template>
  <emailScroll ref="scroll"
               :cancel-success="cancelStar"
               :star-success="addStar"
               :getEmailList="getEmailList"
               :emailDelete="emailDelete"
               :star-add="starAdd"
               :star-cancel="starCancel"
               :time-sort="params.timeSort"
               :email-read="emailRead"
               :show-unread="true"
               actionLeft="4px"
               @jump="jumpContent"
  >
    <template #first>
      <Icon class="icon" @click="changeTimeSort" icon="material-symbols-light:timer-arrow-down-outline"
            v-if="params.timeSort === 0" width="28" height="28"/>
      <Icon class="icon" @click="changeTimeSort" icon="material-symbols-light:timer-arrow-up-outline" v-else
            width="28" height="28"/>
    </template>

  </emailScroll>
</template>

<script setup>
import {useAccountStore} from "@/store/account.js";
import {useEmailStore} from "@/store/email.js";
import {useSettingStore} from "@/store/setting.js";
import emailScroll from "@/components/email-scroll/index.vue"
import {emailList, emailDelete, emailLatest, emailRead} from "@/request/email.js";
import {starAdd, starCancel} from "@/request/star.js";
import {computed, defineOptions, h, onMounted, onActivated, onDeactivated, reactive, ref, watch} from "vue";
import router from "@/router/index.js";
import {Icon} from "@iconify/vue";
import { isSameTabIdentity, resolveTabSession } from '@/utils/tab-session.js';
import { useTabSessionId } from '@/utils/use-tab-session-id.js';
import { useRoute } from 'vue-router'

import { useEmailPolling } from '@/utils/use-email-polling.js';

defineOptions({
  name: 'email'
})

const route = useRoute();
const emailStore = useEmailStore();
const accountStore = useAccountStore();
const settingStore = useSettingStore();
const scroll = ref({})
const params = reactive({
  timeSort: 0,
})

onMounted(() => {
  emailStore.emailScroll = scroll;
})


const sessionId = useTabSessionId();
watch([() => accountStore.currentAccountId, sessionId], () => {
  if (sessionId.value) scroll.value?.refreshList?.();
})

// Keep-alive keeps the inbox mounted while Sent or a draft is displayed.
const active = ref(false);
const observed = new Map();
const deliveryKey = computed(() => (sessionId.value || '') + '/' +
  (Number(accountStore.currentAccount.allReceive) ? '*' : accountStore.currentAccountId));
watch(() => [active.value, deliveryKey.value, emailStore.inboxChanges[deliveryKey.value]], ([visible, key, revision]) => {
  if (visible && revision && observed.get(key) !== revision) {
    observed.set(key, revision);
    scroll.value.refreshDelivery();
  }
}, { flush: 'post' });
onActivated(() => { active.value = true; });
onDeactivated(() => { active.value = false; });

function changeTimeSort() {
  params.timeSort = params.timeSort ? 0 : 1
  scroll.value.refreshList();
}

function jumpContent(email) {
  emailStore.openEmail(email, {
    delType: 'logic',
    showUnread: true,
    showStar: true,
    showReply: true,
    routeName: 'email'
  });
}

const existIds = new Set();
watch([deliveryKey, () => emailStore.searchParsed.keyword, () => params.timeSort], () => existIds.clear());

useEmailPolling({
  routeName: 'email',
  tick: async () => {
    if (!scroll.value || scroll.value.firstLoad) return
    const latestId = scroll.value.latestEmail?.emailId

    const owner = resolveTabSession()
    const keyword = emailStore.searchParsed.keyword
    const accountId = accountStore.currentAccountId
    const allReceive = scroll.value.latestEmail?.allReceive
    const curTimeSort = params.timeSort
    let list = []

    //确保发起请求时最后一个邮件是当前账号的,或者
    if (accountId === scroll.value.latestEmail?.reqAccountId) {
      list = await emailLatest(latestId, accountId, allReceive);
    }

    if (!active.value || !isSameTabIdentity(owner, resolveTabSession()) ||
        accountId !== accountStore.currentAccountId || params.timeSort !== curTimeSort ||
        allReceive !== accountStore.currentAccount.allReceive || keyword !== emailStore.searchParsed.keyword) return;
    if (keyword && list.length) {
      scroll.value.refreshDelivery();
      return;
    }
    // Apply this response synchronously. Changing folders or identities cannot
    // interleave with individual rows from the preceding session.
    for (const email of list) {
      email.reqAccountId = accountId;
      email.allReceive = allReceive;
      if (!existIds.has(email.emailId)) {
        existIds.add(email.emailId);
        scroll.value.addItem(email);
      }
    }
  }
})

function addStar(email) {
  emailStore.starScroll?.addItem(email)
}

function cancelStar(email) {
  emailStore.starScroll?.deleteEmail([email.emailId])
}

function getEmailList(emailId, size) {
  const owner = resolveTabSession();
  const accountId =  accountStore.currentAccountId;
  const allReceive = accountStore.currentAccount.allReceive;
  return emailList(accountId, allReceive, emailId, params.timeSort, size, 0, undefined, emailStore.searchParsed.keyword).then(data => {
    if (!isSameTabIdentity(owner, resolveTabSession())) throw new Error('Mailbox session changed');
    if (data.latestEmail) {
      data.latestEmail.reqAccountId = accountId;
      data.latestEmail.allReceive = allReceive;
    }
    return data;
  })
}

</script>
<style>
.icon {
  cursor: pointer;
}
</style>
