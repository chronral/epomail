<template>
  <div class="box">
    <div class="header-actions">
      <div class="header-actions-left">
        <!-- 1. Navigation Group -->
        <div class="action-group nav-group">
          <el-tooltip :content="$t('backBtn') || 'Back'" placement="bottom">
            <span class="action-icon-wrap" role="button" tabindex="0" @click="handleBack">
              <Icon class="icon btn-back" icon="material-symbols-light:arrow-back-ios-new" width="20" height="20"/>
            </span>
          </el-tooltip>
        </div>
        <div class="header-action-divider" role="separator"></div>

        <!-- 2. Triage Group (Archive, Spam, Delete) -->
        <div class="action-group triage-group" v-if="emailStore.contentData.delType !== 'physics' || hasPerm('email:delete')">
          <el-tooltip :content="$t('archive')" placement="bottom" v-if="emailStore.contentData.delType !== 'physics'">
            <span class="action-icon-wrap" role="button" tabindex="0" @click="handleArchive">
              <Icon class="icon btn-archive" icon="fluent:archive-20-regular" width="20" height="20"/>
            </span>
          </el-tooltip>
          <el-tooltip :content="$t('reportSpam')" placement="bottom" v-if="emailStore.contentData.delType !== 'physics'">
            <span class="action-icon-wrap" role="button" tabindex="0" @click="handleReportSpam">
              <Icon class="icon btn-spam" icon="fluent:shield-dismiss-20-regular" width="20" height="20"/>
            </span>
          </el-tooltip>
          <el-tooltip :content="$t('delete') || 'Delete'" placement="bottom" v-if="hasPerm('email:delete')">
            <span class="action-icon-wrap" role="button" tabindex="0" @click="handleDelete">
              <Icon class="icon btn-delete" icon="fluent:delete-20-regular" width="20" height="20"/>
            </span>
          </el-tooltip>
        </div>
        <div class="header-action-divider" role="separator" v-if="emailStore.contentData.delType !== 'physics' || hasPerm('email:delete')"></div>

        <!-- 3. Status & Task Group (Read/Unread, Snooze, Tasks) -->
        <div class="action-group status-group">
          <el-tooltip :content="email.unread === 0 ? ($t('markUnread')) : ($t('markRead'))" placement="bottom">
            <span class="action-icon-wrap" role="button" tabindex="0" @click="handleToggleRead">
              <Icon class="icon btn-unread" :icon="email.unread === 0 ? 'fluent:mail-unread-20-regular' : 'fluent:mail-read-20-regular'" width="20" height="20"/>
            </span>
          </el-tooltip>
          
          <!-- Snooze Popover -->
          <el-popover placement="bottom" :width="200" trigger="click" popper-class="header-action-popover" v-if="emailStore.contentData.delType !== 'physics'">
            <template #reference>
              <div class="action-icon-wrap btn-snooze" :title="$t('snooze')">
                <Icon class="icon" icon="fluent:clock-20-regular" width="20" height="20"/>
              </div>
            </template>
            <div class="snooze-quick-menu">
              <div class="snooze-menu-title">{{ $t('snooze') }}</div>
              <div class="snooze-menu-item" @click="handleQuickSnooze('today')">
                <Icon icon="fluent:weather-partly-cloudy-day-16-regular" width="16" />
                <span>{{ $t('snoozeLaterToday') }}</span>
              </div>
              <div class="snooze-menu-item" @click="handleQuickSnooze('tomorrow')">
                <Icon icon="fluent:calendar-ltr-16-regular" width="16" />
                <span>{{ $t('snoozeTomorrow') }}</span>
              </div>
              <div class="snooze-menu-item" @click="handleQuickSnooze('weekend')">
                <Icon icon="fluent:calendar-16-regular" width="16" />
                <span>{{ $t('snoozeThisWeekend') }}</span>
              </div>
              <div class="snooze-menu-item" @click="handleQuickSnooze('nextweek')">
                <Icon icon="fluent:calendar-arrow-right-16-regular" width="16" />
                <span>{{ $t('snoozeNextWeek') }}</span>
              </div>
              <el-divider style="margin: 6px 0;" />
              <div class="snooze-menu-item" @click="customSnoozeDialogVisible = true">
                <Icon icon="fluent:clock-toolbox-20-regular" width="16" />
                <span>{{ $t('snoozeCustom') }}</span>
              </div>
            </div>
          </el-popover>

          <!-- Add to tasks -->
          <el-tooltip :content="$t('addToTasks')" placement="bottom">
            <span class="action-icon-wrap btn-task" role="button" tabindex="0" @click="handleAddToTasks">
              <Icon class="icon" icon="fluent:task-list-add-20-regular" width="20" height="20" />
            </span>
          </el-tooltip>
        </div>
        <div class="header-action-divider" role="separator"></div>

        <!-- 4. Organize Group (Move to, Label as) -->
        <div class="action-group organize-group" v-if="emailStore.contentData.delType !== 'physics'">
          <!-- Move to Popover -->
          <el-popover placement="bottom" :width="180" trigger="click" popper-class="header-action-popover">
            <template #reference>
              <div class="action-icon-wrap btn-move" :title="$t('moveTo')">
                <Icon class="icon" icon="fluent:folder-arrow-right-20-regular" width="20" height="20"/>
              </div>
            </template>
            <div class="move-to-menu">
              <div class="move-menu-title">{{ $t('moveTo') }}</div>
              <div class="move-menu-item" @click="handleMoveTo('inbox')">
                <Icon icon="fluent:mail-inbox-16-regular" width="16" />
                <span>{{ $t('moveToInbox') }}</span>
              </div>
              <div class="move-menu-item" @click="handleMoveTo('spam')">
                <Icon icon="fluent:shield-dismiss-16-regular" width="16" />
                <span>{{ $t('moveToSpam') }}</span>
              </div>
              <div class="move-menu-item" @click="handleMoveTo('trash')">
                <Icon icon="fluent:delete-16-regular" width="16" />
                <span>{{ $t('moveToTrash') }}</span>
              </div>
            </div>
          </el-popover>

          <!-- Label as Popover -->
          <el-popover placement="bottom" :width="220" trigger="click" popper-class="header-action-popover">
            <template #reference>
              <div class="action-icon-wrap btn-label" :title="$t('labelAs')">
                <Icon class="icon" icon="fluent:tag-20-regular" width="20" height="20"/>
              </div>
            </template>
            <div class="label-quick-menu">
              <div class="label-menu-title">{{ $t('labelAs') }}</div>
              <div 
                v-for="lbl in availableLabels" 
                :key="lbl.name" 
                class="label-menu-item" 
                @click="toggleLabelOnEmail(lbl.name)"
              >
                <el-checkbox :model-value="currentLabels.includes(lbl.name)" @click.stop="toggleLabelOnEmail(lbl.name)" />
                <span class="label-dot" :style="{ backgroundColor: lbl.color || '#3b82f6' }"></span>
                <span class="label-text">{{ getLabelDisplayName(lbl.name, t) }}</span>
              </div>
            </div>
          </el-popover>
        </div>
        <div class="header-action-divider" role="separator" v-if="emailStore.contentData.delType !== 'physics'"></div>

        <!-- 5. Utility & More Group (Translate, More options) -->
        <div class="action-group utility-group">
          <!-- Translate message -->
          <el-tooltip :content="$t('translateMessage')" placement="bottom">
            <span class="action-icon-wrap btn-translate-wrap" role="button" tabindex="0" :aria-label="$t('translateMessage')" @click="toggleTranslateBar(threadMessages[threadMessages.length - 1] || email)" @keydown.enter="toggleTranslateBar(threadMessages[threadMessages.length - 1] || email)" @keydown.space.prevent="toggleTranslateBar(threadMessages[threadMessages.length - 1] || email)">
              <Icon class="icon btn-translate" icon="fluent:translate-20-regular" width="20" height="20" />
            </span>
          </el-tooltip>

          <!-- More options -->
          <el-dropdown trigger="click" @command="handleHeaderMoreCommand">
            <div class="action-icon-wrap btn-more" :title="$t('more')">
              <Icon class="icon" icon="fluent:more-vertical-20-regular" width="20" height="20" />
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="filter">
                  <Icon icon="fluent:filter-20-regular" width="16" style="margin-right: 8px;" />
                  {{ $t('filterMessages') }}
                </el-dropdown-item>
                <el-dropdown-item command="mute">
                  <Icon icon="fluent:speaker-mute-20-regular" width="16" style="margin-right: 8px;" />
                  {{ $t('muteConversation') }}
                </el-dropdown-item>
                <el-dropdown-item command="forwardAll" v-if="emailStore.contentData.showReply && hasPerm('email:send')">
                  <Icon icon="iconoir:arrow-up-right" width="16" style="margin-right: 8px;" />
                  {{ $t('forwardAll') }}
                </el-dropdown-item>
                <el-dropdown-item command="printAll">
                  <Icon icon="fluent:print-20-regular" width="16" style="margin-right: 8px;" />
                  {{ $t('printAll') }}
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </div>

      <div class="header-actions-right">
        <div class="action-group view-group">
          <el-tooltip :content="isAllExpanded ? ($t('collapseAll')) : ($t('expandAll'))" placement="bottom" v-if="threadMessages.length > 1">
            <span class="action-icon-wrap" role="button" tabindex="0" @click="toggleExpandAll">
              <Icon class="icon btn-expand-all" :icon="isAllExpanded ? 'fluent:arrow-collapse-all-20-regular' : 'fluent:arrow-expand-all-20-regular'" width="20" height="20" />
            </span>
          </el-tooltip>
          <el-tooltip :content="$t('printAll')" placement="bottom">
            <span class="action-icon-wrap" role="button" tabindex="0" @click="handlePrintAll">
              <Icon class="icon btn-print-all" icon="fluent:print-20-regular" width="20" height="20" />
            </span>
          </el-tooltip>
          <el-tooltip :content="$t('inNewWindow')" placement="bottom">
            <span class="action-icon-wrap" role="button" tabindex="0" @click="handleOpenInNewWindow">
              <Icon class="icon btn-new-window" icon="fluent:open-20-regular" width="19" height="19" />
            </span>
          </el-tooltip>
        </div>
      </div>
    </div>
    <div></div>
    <el-scrollbar class="scrollbar" ref="contentScrollbarRef" @scroll="handleContentScroll">
      <div class="container">
        <div class="email-title-row">
          <div class="email-title">
            <span>{{ displayedSubject(email) }}</span>
            <span 
              v-if="threadMessages.length > 1" 
              class="thread-count-badge" 
              :title="$t('threadCountTooltip', { count: threadMessages.length })"
            >
              {{ threadMessages.length }}
            </span>
          </div>
          <div class="email-labels-list" v-if="currentLabels.length">
            <el-tag 
              v-for="lbl in currentLabels" 
              :key="lbl" 
              size="small" 
              effect="light"
              class="subject-label-tag"
            >
              {{ getLabelDisplayName(lbl, t) }}
            </el-tag>
          </div>
        </div>

        <!-- Thread Messages List -->
        <div class="thread-messages-flow">
          <template v-for="(msg, index) in threadMessages" :key="msg.emailId">
            <div 
              class="thread-msg-item"
              :class="{ 
                'is-collapsed': !isMsgExpanded(msg.emailId, index), 
                'is-last': index === threadMessages.length - 1,
                'in-thread': threadMessages.length > 1
              }"
            >
            <!-- Collapsed Card Header -->
            <div 
              class="thread-collapsed-header" 
              v-if="!isMsgExpanded(msg.emailId, index)"
              @click="toggleMsg(msg.emailId, index)"
            >
              <div class="ch-left">
                <el-avatar :size="28" class="sender-avatar mini" :class="{ 'official-avatar': msg.isOfficial === 1 }">
                  <Icon icon="ri:verified-badge-fill" width="16" height="16" v-if="msg.isOfficial === 1" />
                  <template v-else>{{ msg.name ? msg.name.charAt(0).toUpperCase() : 'U' }}</template>
                </el-avatar>
                <span class="ch-name">{{ msg.name }}</span>
                <span class="ch-snippet">{{ msg.formatText || msg.text || $t('noPlainTextPreview') }}</span>
              </div>
              <div class="ch-right">
                <span class="ch-date">{{ formatDetailDate(msg.createTime) }}</span>
                <Icon icon="lucide:chevron-down" width="16" height="16" class="ch-arrow" />
              </div>
            </div>

            <!-- Expanded Full Message Content -->
            <div class="content thread-expanded-body" v-else>
              <div class="email-info" @click="threadMessages.length > 1 ? toggleMsg(msg.emailId, index) : null" :style="threadMessages.length > 1 ? 'cursor: pointer;' : ''">
                <div style="display: flex; gap: 16px;">
                  <!-- Avatar with Contact Card Popover -->
                  <el-popover
                    placement="bottom-start"
                    :width="280"
                    trigger="hover"
                    popper-class="contact-card-popover"
                    :teleported="true"
                    :show-after="300"
                  >
                    <template #reference>
                      <el-avatar :size="44" class="sender-avatar" :class="{ 'official-avatar': msg.isOfficial === 1 }">
                        <Icon icon="ri:verified-badge-fill" width="24" height="24" v-if="msg.isOfficial === 1" />
                        <template v-else>{{ msg.name ? msg.name.charAt(0).toUpperCase() : 'U' }}</template>
                      </el-avatar>
                    </template>
                    <div class="contact-hover-card" @click.stop>
                      <div class="card-head">
                        <el-avatar :size="40" class="sender-avatar" :class="{ 'official-avatar': msg.isOfficial === 1 }">
                          <Icon icon="ri:verified-badge-fill" width="22" height="22" v-if="msg.isOfficial === 1" />
                          <template v-else>{{ msg.name ? msg.name.charAt(0).toUpperCase() : 'U' }}</template>
                        </el-avatar>
                        <div class="card-user-info">
                          <div class="card-name">{{ msg.name }}</div>
                          <div class="card-email">{{ msg.sendEmail }}</div>
                        </div>
                      </div>
                      <div class="card-actions">
                        <el-button type="primary" size="small" round @click="handleSendMailTo(msg.sendEmail)" class="btn-card-mail">
                          <Icon icon="fluent:mail-16-regular" width="15" style="margin-right: 4px;" />
                          {{ $t('writeEmail') || 'Send mail' }}
                        </el-button>
                        <el-tooltip :content="$t('copy') || 'Copy address'" placement="top">
                          <el-button size="small" circle @click="copyText(msg.sendEmail)">
                            <Icon icon="fluent:copy-16-regular" width="15" />
                          </el-button>
                        </el-tooltip>
                        <el-tooltip :content="$t('filterMessages') || 'Filter'" placement="top">
                          <el-button size="small" circle @click="openFilterDialog(msg)">
                            <Icon icon="fluent:filter-16-regular" width="15" />
                          </el-button>
                        </el-tooltip>
                      </div>
                    </div>
                  </el-popover>

                  <div class="info-body">
                    <div class="info-top">
                      <!-- Left Column: Sender Info & Recipient (to me) closely stacked -->
                      <div class="sender-info-col">
                        <div class="sender-title-wrap">
                          <span class="send-name-title">{{ msg.name }}</span>
                          <span v-if="msg.isOfficial === 1" class="official-verified-badge" :title="$t('officialVerified')">
                            <Icon icon="ri:verified-badge-fill" width="18" height="18" style="color: #0284c7; vertical-align: middle;" />
                          </span>
                        </div>

                        <!-- Recipient info row immediately below sender name -->
                        <div class="info-bottom" @click.stop>
                          <el-popover
                            placement="bottom-start"
                            :width="380"
                            trigger="click"
                            popper-class="mail-details-popover"
                            :teleported="true"
                          >
                            <template #reference>
                              <div class="to-me-trigger">
                                <span class="recipient-label">{{ getRecipientDisplay(msg.recipient) }}</span>
                                <Icon icon="fluent:chevron-down-12-regular" class="to-me-arrow" />
                              </div>
                            </template>

                            <div class="mail-details-card">
                              <div class="detail-row">
                                <span class="dt-label">{{ $t('detailFrom') }}</span>
                                <span class="dt-val">{{ msg.name ? `${msg.name} <${msg.sendEmail}>` : msg.sendEmail }}</span>
                              </div>
                              <div class="detail-row" v-if="msg.replyTo">
                                <span class="dt-label">{{ $t('detailReplyTo') }}</span>
                                <span class="dt-val">{{ msg.replyTo }}</span>
                              </div>
                              <div class="detail-row">
                                <span class="dt-label">{{ $t('detailTo') }}</span>
                                <span class="dt-val">{{ formateReceive(msg.recipient) }}</span>
                              </div>
                              <div class="detail-row">
                                <span class="dt-label">{{ $t('detailDate') }}</span>
                                <span class="dt-val">{{ formatDetailDate(msg.createTime) }}</span>
                              </div>
                              <div class="detail-row">
                                <span class="dt-label">{{ $t('detailSubject') }}</span>
                                <span class="dt-val">{{ displayedSubject(msg) }}</span>
                              </div>
                              <div class="detail-row" v-if="getSenderDomain(msg.sendEmail)">
                                <span class="dt-label">{{ $t('detailMailedBy') }}</span>
                                <span class="dt-val">{{ getSenderDomain(msg.sendEmail) }}</span>
                              </div>
                              <div class="detail-row">
                                <span class="dt-label">{{ $t('detailSecurity') }}</span>
                                <span class="dt-val">{{ $t('contentProcessingUi.rawSourceNotice') }}</span>
                              </div>
                            </div>
                          </el-popover>
                        </div>
                      </div>

                      <!-- Right Column: Thread Header Bar (2 layers) -->
                      <div class="thread-header-bar" @click.stop>
                        <!-- Layer 1: Date, Star, and Collapse Arrow -->
                        <div class="thread-meta-bar">
                          <span class="date">{{ formatDetailDate(msg.createTime) }}</span>
                          <el-tooltip :content="$t('star') || 'Star'" placement="bottom" v-if="emailStore.contentData.showStar">
                            <span class="msg-act-star" role="button" tabindex="0" @click="changeStar">
                              <Icon class="msg-act-icon btn-star" v-if="email.isStar" icon="fluent-color:star-16" width="18" height="18"/>
                              <Icon class="msg-act-icon btn-star" v-else icon="solar:star-line-duotone" width="17" height="17"/>
                            </span>
                          </el-tooltip>
                          <Icon icon="lucide:chevron-up" width="16" height="16" class="ch-arrow" v-if="threadMessages.length > 1" @click.stop="toggleMsg(msg.emailId, index)" />
                        </div>

                        <!-- Layer 2: Action Buttons Bar -->
                        <div class="thread-actions-bar">
                          <el-tooltip :content="$t('reply')" placement="bottom" v-if="emailStore.contentData.showReply && hasPerm('email:send')">
                            <span class="msg-act-icon btn-reply" role="button" tabindex="0" @click="openReplyMsg(msg)">
                              <Icon icon="la:reply" width="18" height="18"/>
                            </span>
                          </el-tooltip>
                          <el-tooltip :content="$t('replyAll')" placement="bottom" v-if="emailStore.contentData.showReply && hasPerm('email:send') && hasMultipleRecipients(msg)">
                            <span class="msg-act-icon btn-reply-all" role="button" tabindex="0" @click="openReplyAllMsg(msg)">
                              <Icon icon="fluent:arrow-reply-all-20-regular" width="18" height="18"/>
                            </span>
                          </el-tooltip>
                          <el-tooltip :content="$t('forward')" placement="bottom" v-if="emailStore.contentData.showReply && hasPerm('email:send')">
                            <span class="msg-act-icon btn-forward" role="button" tabindex="0" @click="openForwardMsg(msg)">
                              <Icon icon="iconoir:arrow-up-right" width="17" height="17"/>
                            </span>
                          </el-tooltip>
                          <el-popover 
                            v-if="canSendReaction(msg)"
                            placement="bottom" 
                            trigger="click" 
                            :width="296" 
                            popper-class="emoji-reaction-popover" 
                            :teleported="true"
                          >
                            <template #reference>
                              <el-tooltip :content="$t('addReaction')" placement="bottom">
                                <span class="msg-act-icon btn-reaction" role="button" tabindex="0">
                                  <Icon icon="fluent:emoji-add-20-regular" width="17" height="17"/>
                                </span>
                              </el-tooltip>
                            </template>
                            <div class="reaction-picker-card">
                              <div class="reaction-category-tabs">
                                <span 
                                  v-for="(cat, cIdx) in emojiCategories" 
                                  :key="cat.name" 
                                  class="cat-tab" 
                                  :class="{ active: currentEmojiCat === cIdx }"
                                  @click="currentEmojiCat = cIdx"
                                  :title="cat.name"
                                >
                                  <Icon :icon="cat.icon" width="15" height="15" />
                                </span>
                              </div>
                              <div class="reaction-picker-grid">
                                <span 
                                  v-for="em in emojiCategories[currentEmojiCat].emojis" 
                                  :key="em" 
                                  class="emoji-chip" 
                                  @click="toggleEmojiReaction(em, msg)"
                                >
                                  {{ em }}
                                </span>
                              </div>
                            </div>
                          </el-popover>
                          <el-tooltip :content="$t('translateMessage')" placement="bottom">
                            <span class="msg-act-icon btn-translate" role="button" tabindex="0" :aria-label="$t('translateMessage')" @click="toggleTranslateBar(msg)" @keydown.enter="toggleTranslateBar(msg)" @keydown.space.prevent="toggleTranslateBar(msg)">
                              <Icon icon="fluent:translate-20-regular" width="17" height="17"/>
                            </span>
                          </el-tooltip>
                          <el-tooltip :content="$t('printEmail')" placement="bottom">
                            <span class="msg-act-icon btn-print" role="button" tabindex="0" @click="printSingleMsg(msg)">
                              <Icon icon="fluent:print-20-regular" width="17" height="17"/>
                            </span>
                          </el-tooltip>
                          <el-dropdown trigger="click" @command="(cmd) => handleMsgMoreCommand(cmd, msg)">
                            <span class="msg-act-icon btn-msg-more" role="button" tabindex="0">
                              <Icon icon="fluent:more-vertical-20-regular" width="17" height="17" />
                            </span>
                            <template #dropdown>
                              <el-dropdown-menu>
                                <el-dropdown-item command="reply" v-if="emailStore.contentData.showReply && hasPerm('email:send')">
                                  <Icon icon="la:reply" width="15" style="margin-right: 8px;" />
                                  {{ $t('reply') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="replyAll" v-if="emailStore.contentData.showReply && hasPerm('email:send') && hasMultipleRecipients(msg)">
                                  <Icon icon="fluent:arrow-reply-all-20-regular" width="15" style="margin-right: 8px;" />
                                  {{ $t('replyAll') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="forward" v-if="emailStore.contentData.showReply && hasPerm('email:send')">
                                  <Icon icon="iconoir:arrow-up-right" width="15" style="margin-right: 8px;" />
                                  {{ $t('forward') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="unread">
                                  <Icon icon="fluent:mail-unread-20-regular" width="15" style="margin-right: 8px;" />
                                  {{ $t('markUnread') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="blockSender">
                                  <Icon icon="fluent:prohibited-16-regular" width="15" style="margin-right: 8px;" />
                                  {{ $t('confirmBlockSenderTitle') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="filter">
                                  <Icon icon="fluent:filter-20-regular" width="15" style="margin-right: 8px;" />
                                  {{ $t('filterMessages') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="spam" v-if="emailStore.contentData.delType !== 'physics'">
                                  <Icon icon="fluent:shield-dismiss-20-regular" width="15" style="margin-right: 8px;" />
                                  {{ $t('reportSpam') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="downloadEml">
                                  <Icon icon="fluent:document-arrow-down-16-regular" width="15" style="margin-right: 8px;" />
                                  {{ $t('downloadEml') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="viewHeaders">
                                  <Icon icon="fluent:code-text-16-regular" width="15" style="margin-right: 8px;" />
                                  {{ $t('viewRawHeaders') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="print">
                                  <Icon icon="fluent:print-20-regular" width="15" style="margin-right: 8px;" />
                                  {{ $t('printEmail') }}
                                </el-dropdown-item>
                                <el-dropdown-item command="delete" style="color: #ef4444;" v-if="hasPerm('email:delete')">
                                  <Icon icon="fluent:delete-20-regular" width="15" style="margin-right: 8px;" />
                                  {{ $t('delete') }}
                                </el-dropdown-item>
                              </el-dropdown-menu>
                            </template>
                          </el-dropdown>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Official System Mail Banner -->
                <div class="official-system-banner" v-if="msg.isOfficial === 1" @click.stop>
                  <div class="banner-left">
                    <Icon icon="ri:verified-badge-fill" width="20" height="20" style="color: #0284c7; flex-shrink: 0;" />
                    <div class="banner-text">
                      <div class="banner-heading">
                        <span>{{ $t('officialBannerTitle') }}</span>
                        <el-tag size="small" type="primary" effect="dark" class="official-mini-tag">{{ $t('officialTag') }}</el-tag>
                      </div>
                      <div class="banner-subtitle">{{ $t('officialBannerDesc') }}</div>
                    </div>
                  </div>
                  <div class="banner-right" v-if="msg.expireDays">
                    <el-tag size="small" type="info" effect="plain" class="expire-pill">
                      <Icon icon="ic:outline-access-time" width="13" height="13" style="margin-right: 3px;" />
                      {{ $t('officialExpireNotice', { days: msg.expireDays }) }}
                    </el-tag>
                  </div>
                </div>

                <!-- In-place translation: selection never submits message content. -->
                <div class="mail-translate-bar" v-if="showTranslateMap[msg.emailId]" @click.stop>
                  <div class="gtb-left">
                    <Icon icon="fluent:translate-20-regular" width="16" height="16" class="gtb-icon" />
                    <span class="gtb-title">{{ $t('translateTo') }}</span>
                    <el-select v-model="targetLangMap[msg.emailId]" size="small" class="gtb-select" :aria-label="$t('translateTo')" @change="changeTranslationLanguage(msg.emailId)">
                      <el-option label="中文 (简体)" value="zh" />
                      <el-option label="正體中文 (繁體)" value="zh-Hant" />
                      <el-option label="English" value="en" />
                      <el-option label="日本語" value="ja" />
                      <el-option label="한국어" value="ko" />
                      <el-option label="Français" value="fr" />
                      <el-option label="Deutsch" value="de" />
                      <el-option label="Español" value="es" />
                      <el-option label="Nederlands" value="nl" />
                      <el-option label="Русский" value="ru" />
                      <el-option label="Português" value="pt" />
                      <el-option label="Italiano" value="it" />
                      <el-option label="العربية" value="ar" />
                      <el-option label="ไทย" value="th" />
                      <el-option label="Tiếng Việt" value="vi" />
                      <el-option label="Bahasa Indonesia" value="id" />
                    </el-select>
                    <el-button size="small" type="primary" :link="!translationConfirmationMap[msg.emailId]" :loading="translatingMap[msg.emailId]" :disabled="!canTranslate(msg) || translatingMap[msg.emailId]" :aria-describedby="`translation-notice-${msg.emailId}`" @click="translationConfirmationMap[msg.emailId] ? confirmTranslation(msg) : handleTranslate(msg)">
                      {{ translationConfirmationMap[msg.emailId] ? $t('contentProcessingUi.confirm') : (localTranslationMap[msg.emailId] ? $t('contentProcessingUi.showLocal') : (isTranslatedMap[msg.emailId] ? $t('reTranslate') : $t('translateMessage'))) }}
                    </el-button>
                    <el-button v-if="translationConfirmationMap[msg.emailId] || translatingMap[msg.emailId]" size="small" link @click="cancelTranslation(msg.emailId)">{{ $t('cancel') }}</el-button>
                    <template v-if="isTranslatedMap[msg.emailId]">
                      <el-divider direction="vertical" />
                      <el-button size="small" link type="primary" @click="toggleViewOriginal(msg.emailId)">
                        {{ showOriginalMap[msg.emailId] ? ($t('viewTranslation')) : ($t('viewOriginal')) }}
                      </el-button>
                    </template>
                  </div>
                  <div class="gtb-right">
                    <span v-if="isTranslatedMap[msg.emailId] && !showOriginalMap[msg.emailId]" class="gtb-status-tag">
                      <Icon icon="fluent:checkmark-16-regular" width="13" height="13" />
                      <span>{{ $t('translateSuccess') }}</span>
                    </span>
                    <button type="button" class="gtb-close" :aria-label="$t('close')" @click="closeTranslate(msg.emailId)">
                      <Icon icon="fluent:dismiss-16-regular" width="16" height="16" />
                    </button>
                  </div>
                  <div class="gtb-notice" :id="`translation-notice-${msg.emailId}`" role="status" aria-live="polite">
                    <span v-if="localTranslationMap[msg.emailId]">{{ $t('contentProcessingUi.localNotice') }}</span>
                    <span v-else-if="!contentProcessingPolicy.enabled">{{ $t('contentProcessingUi.unavailable') }}</span>
                    <template v-else-if="translationConfirmationMap[msg.emailId]">
                      <span>{{ $t('contentProcessingUi.textNotice') }}</span>
                      <a :href="contentProcessingPolicy.noticeUrl" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">{{ $t('contentProcessingUi.recipientDetails') }}</a>
                    </template>
                    <span v-else>{{ $t('contentProcessingUi.selectionOnly') }}</span>
                  </div>
                  <div v-if="translationConfirmationMap[msg.emailId] && contentProcessingPolicy.enabled && !localTranslationMap[msg.emailId]" class="gtb-confirm">
                    <label class="gtb-ocr" v-if="contentProcessingPolicy.ocrEnabled">
                      <input type="checkbox" v-model="translationOcrMap[msg.emailId]" :aria-describedby="`translation-ocr-${msg.emailId}`" />
                      <span>{{ $t('contentProcessingUi.ocrLabel') }} <small :id="`translation-ocr-${msg.emailId}`">{{ $t('contentProcessingUi.ocrHint') }}</small></span>
                    </label>
                    <small v-else class="gtb-ocr-unavailable">{{ $t('contentProcessingUi.ocrUnavailable') }}</small>
                  </div>
                  <div v-if="translationErrorMap[msg.emailId]" class="gtb-error" role="alert">{{ t(translationErrorMap[msg.emailId]) }}</div>
                </div>

                <el-alert v-if="msg.status === 3" :closable="false" :title="toMessage(msg.message)" class="email-msg" type="error" show-icon @click.stop />
                <el-alert v-if="msg.status === 4" :closable="false" :title="$t('complained')" class="email-msg" type="warning" show-icon @click.stop />
                <el-alert v-if="msg.status === 5" :closable="false" :title="$t('delayed')" class="email-msg" type="warning" show-icon @click.stop />
                
                <div class="spam-alert-banner" v-if="msg.isSpam === 1 || (msg.labels && msg.labels.includes('推销'))" @click.stop>
                  <div class="spam-alert-content">
                    <Icon icon="mdi:alert-outline" width="18" height="18" style="flex-shrink: 0;" />
                    <span>{{ $t('spamAlertNotice') }}</span>
                  </div>
                  <el-button size="small" type="warning" plain :loading="isReporting" @click="handleReportNotSpam(msg.emailId)">{{ $t('notSpam') }}</el-button>
                </div>
                
              </div>

              <el-scrollbar class="htm-scrollbar" :class="(!msg.attList || msg.attList.length === 0) ? 'bottom-distance' : ''">
                <button v-if="failedImages(displayedContent(msg)).length" class="attachment-retry" type="button" @click="failedImages(displayedContent(msg)).forEach(retryAttachment)">{{ $t('attachmentUnavailable') }} · {{ $t('mailListLoadRetry') }}</button>
                <ShadowHtml @attachment-error="recoverImage" class="shadow-html" :official="msg.isOfficial === 1" :html="formatImage(displayedContent(msg))" :message-key="msg.emailId || msg.hash" :trusted-image-urls="trustedImageUrls" v-if="msg.content || translatedHtmlMap[msg.emailId]" />
                <pre v-else class="email-text" >{{ displayedText(msg) }}</pre>
              </el-scrollbar>

              <div class="att" v-if="msg.attList && msg.attList.length > 0">
                <div class="att-title">
                  <span>{{$t('attachments')}}</span>
                  <span>{{$t('attCount',{total: msg.attList.length})}}</span>
                </div>
                <div class="att-box">
                  <div class="att-item" v-for="att in msg.attList" :key="att.attId">
                    <div class="att-icon" @click="showImage(att)">
                      <Icon v-bind="getIconByName(att.filename)" />
                    </div>
                    <div class="att-name" @click="showImage(att)">
                      {{ att.filename }}
                    </div>
                    <div class="att-size">{{ formatBytes(att.size) }}</div>
                    <div class="opt-icon att-icon">
                      <button v-if="isImage(att.filename)" type="button" class="att-preview" :aria-label="$t('preview') + ' ' + att.filename" :disabled="attachmentState(att) !== 'ready'" @click="showImage(att)">
                        <Icon icon="hugeicons:view" width="22" height="22"/>
                      </button>
                      <span v-if="attachmentState(att) === 'loading'" role="status">{{ $t('loading') }}</span>
                      <button v-if="attachmentState(att) === 'failed'" type="button" @click="retryAttachment(att)">{{ $t('attachmentUnavailable') }} · {{ $t('mailListLoadRetry') }}</button>
                      <a v-else-if="preparedDownloads.has(att.key)" class="att-download" :href="preparedDownloads.get(att.key).url"
                         :download="att.filename" @click="followPreparedDownload($event, att)">{{ $t('downloadAttachment') }}</a>
                      <button v-else type="button" class="att-download" :disabled="attachmentState(att) === 'loading'" :aria-label="$t('downloadAttachment') + ' ' + att.filename" @click="downloadAttachment(att)">
                        <Icon icon="system-uicons:push-down" width="22" height="22"/>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              
              <!-- Live Emoji Reaction Badges -->
              <div class="msg-reactions-bar" v-if="getMsgReactions(msg.emailId).length">
                <span 
                  v-for="r in getMsgReactions(msg.emailId)" 
                  :key="r.emoji" 
                  class="reaction-badge" 
                  :class="{ 'is-mine': r.isMine }"
                  @click="toggleEmojiReaction(r.emoji, msg)"
                  :title="r.isMine ? ($t('reactionRemoved', { emoji: r.emoji })) : ($t('reactionAdded', { emoji: r.emoji }))"
                >
                  <span class="rb-emoji">{{ r.emoji }}</span>
                  <span class="rb-count">{{ r.count }}</span>
                </span>
              </div>
            </div>
          </div>

          <!-- Explicit Divider Line between conversation messages -->
          <div 
            class="thread-message-divider" 
            v-if="threadMessages.length > 1 && index < threadMessages.length - 1"
            :class="{ 'after-expanded': isMsgExpanded(msg.emailId, index), 'after-collapsed': !isMsgExpanded(msg.emailId, index) }"
            role="separator"
          ></div>
        </template>
        </div>

        <!-- Footer Actions Bar (class="inline-reply") -->
        <div 
          class="inline-reply" 
          :class="{ 'is-floating': isReplyFloating }" 
          v-if="emailStore.contentData.showReply && hasPerm('email:send')"
        >
          <div class="footer-action-btn btn-reply" role="button" tabindex="0" @click="openReplyMsg(activeOrLastMsg)">
            <Icon icon="la:reply" width="18" height="18" />
            <span>{{ $t('reply') || 'Reply' }}</span>
          </div>
          <div class="footer-action-btn btn-reply-all" role="button" tabindex="0" @click="openReplyAllMsg(activeOrLastMsg)" v-if="hasMultipleRecipients(activeOrLastMsg)">
            <Icon icon="fluent:arrow-reply-all-20-regular" width="18" height="18" />
            <span>{{ $t('replyAll') || 'Reply all' }}</span>
          </div>
          <div class="footer-action-btn btn-forward" role="button" tabindex="0" @click="openForwardMsg(activeOrLastMsg)">
            <Icon icon="iconoir:arrow-up-right" width="18" height="18" />
            <span>{{ $t('forward') || 'Forward' }}</span>
          </div>

          <!-- Conditional Reaction Button: Hidden for newsletters/promotions/no-reply -->
          <el-popover 
            v-if="canSendReaction(activeOrLastMsg)"
            placement="top-start" 
            trigger="click" 
            :width="296" 
            popper-class="emoji-reaction-popover" 
            :teleported="true"
          >
            <template #reference>
              <div class="footer-reaction-btn" role="button" tabindex="0" :title="$t('addReaction') || 'Add reaction'">
                <Icon icon="fluent:emoji-add-24-regular" width="20" height="20" />
              </div>
            </template>
            <div class="reaction-picker-card">
              <div class="reaction-category-tabs">
                <span 
                  v-for="(cat, cIdx) in emojiCategories" 
                  :key="cat.name" 
                  class="cat-tab" 
                  :class="{ active: currentEmojiCat === cIdx }"
                  @click="currentEmojiCat = cIdx"
                  :title="cat.name"
                >
                  <Icon :icon="cat.icon" width="15" height="15" />
                </span>
              </div>
              <div class="reaction-picker-grid">
                <span 
                  v-for="em in emojiCategories[currentEmojiCat].emojis" 
                  :key="em" 
                  class="emoji-chip" 
                  @click="toggleEmojiReaction(em, activeOrLastMsg)"
                >
                  {{ em }}
                </span>
              </div>
            </div>
          </el-popover>
        </div>

      </div>
    </el-scrollbar>

    <!-- Custom Snooze Dialog -->
    <el-dialog v-model="customSnoozeDialogVisible" :title="$t('snoozeCustom')" width="360px" class="custom-snooze-dialog" append-to-body>
      <div style="margin-bottom: 16px;">
        <el-date-picker
          v-model="customSnoozeTime"
          type="datetime"
          :placeholder="$t('selectTime')"
          format="YYYY-MM-DD HH:mm:ss"
          value-format="YYYY-MM-DD HH:mm:ss"
          style="width: 100%;"
        />
      </div>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="customSnoozeDialogVisible = false">{{ $t('cancel') }}</el-button>
          <el-button type="primary" @click="submitCustomSnooze">{{ $t('confirm') }}</el-button>
        </span>
      </template>
    </el-dialog>

    <!-- Filter Messages Dialog -->
    <el-dialog v-model="filterDialogVisible" :title="$t('filterDialogTitle')" width="480px" class="filter-dialog" append-to-body>
      <el-form :model="filterForm" label-position="top">
        <el-form-item :label="$t('filterFrom')">
          <el-input v-model="filterForm.sender" placeholder="example@domain.com" />
        </el-form-item>
        <el-form-item :label="$t('filterSubject')">
          <el-input v-model="filterForm.subject" :placeholder="$t('keywordOrSubject')" />
        </el-form-item>
        <el-form-item :label="$t('filterAction')">
          <el-radio-group v-model="filterForm.action">
            <el-radio value="label">{{ $t('filterActionLabel') }}</el-radio>
            <el-radio value="read">{{ $t('filterActionRead') }}</el-radio>
            <el-radio value="spam">{{ $t('filterActionSpam') }}</el-radio>
            <el-radio value="trash">{{ $t('filterActionTrash') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="$t('labelAs')" v-if="filterForm.action === 'label'">
          <el-select v-model="filterForm.targetLabel" style="width: 100%;">
            <el-option v-for="lbl in availableLabels" :key="lbl.name" :label="getLabelDisplayName(lbl.name, t)" :value="lbl.name" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="filterDialogVisible = false">{{ $t('cancel') }}</el-button>
          <el-button type="primary" @click="handleCreateFilter">{{ $t('createFilterBtn') }}</el-button>
        </span>
      </template>
    </el-dialog>

    <!-- Show Original & Raw Headers Dialog -->
    <el-dialog v-model="rawHeadersDialogVisible" :title="$t('viewRawHeaders')" width="680px" class="raw-headers-dialog" append-to-body>
      <div class="raw-headers-modal-body" v-if="currentRawMsg">
        <el-tabs v-model="rawHeaderTab">
          <el-tab-pane :label="$t('summaryHeaders')" name="summary">
            <div class="raw-header-table">
              <div class="rht-row"><span class="rht-key">Message-ID</span><span class="rht-val">{{ currentRawMsg.messageId || currentRawMsg.emailId || 'N/A' }}</span></div>
              <div class="rht-row"><span class="rht-key">Created</span><span class="rht-val">{{ formatDetailDate(currentRawMsg.createTime) }}</span></div>
              <div class="rht-row"><span class="rht-key">From</span><span class="rht-val">{{ currentRawMsg.name ? `${currentRawMsg.name} <${currentRawMsg.sendEmail}>` : currentRawMsg.sendEmail }}</span></div>
              <div class="rht-row"><span class="rht-key">To</span><span class="rht-val">{{ formateReceive(currentRawMsg.recipient) }}</span></div>
              <div class="rht-row"><span class="rht-key">Subject</span><span class="rht-val">{{ currentRawMsg.subject || email.subject }}</span></div>
              <div class="rht-row"><span class="rht-key">{{ $t('contentProcessingUi.rawSourceLabel') }}</span><span class="rht-val">{{ $t('contentProcessingUi.rawSourceNotice') }}</span></div>
            </div>
          </el-tab-pane>
          <el-tab-pane :label="$t('rawEmlText')" name="raw">
            <pre class="raw-eml-pre">{{ getRawEmlText(currentRawMsg) }}</pre>
          </el-tab-pane>
        </el-tabs>
      </div>
      <template #footer>
        <span class="dialog-footer" style="display: flex; justify-content: space-between; align-items: center;">
          <el-button @click="copyRawEml(currentRawMsg)">
            <Icon icon="fluent:copy-16-regular" width="15" style="margin-right: 4px;" />
            {{ $t('copy') }}
          </el-button>
          <div>
            <el-button @click="rawHeadersDialogVisible = false">{{ $t('close') }}</el-button>
            <el-button type="primary" @click="handleDownloadEml(currentRawMsg)">
              <Icon icon="fluent:document-arrow-down-16-regular" width="15" style="margin-right: 4px;" />
              {{ $t('downloadEml') }}
            </el-button>
          </div>
        </span>
      </template>
    </el-dialog>

    <!-- 举报邮件专业弹窗 (Anomalous Threat Reporting Modal) -->
    <el-dialog
      v-model="reportDialogVisible"
      :title="$t('reportEmailDialogTitle')"
      width="480px"
      class="report-dialog"
      append-to-body
      destroy-on-close
    >
      <div class="report-dialog-body">
        <div class="report-dialog-desc">
          <Icon icon="fluent:shield-alert-20-regular" width="18" height="18" style="color: var(--el-color-danger); margin-right: 6px; flex-shrink: 0;" />
          <span>{{ $t('reportEmailDialogDesc') }}</span>
        </div>

        <el-form :model="reportForm" label-position="top" style="margin-top: 14px;">
          <el-form-item :label="$t('reportReasonCategory')">
            <el-radio-group v-model="reportForm.category" class="report-radio-group">
              <el-radio value="fraud">{{ $t('reportCatFraud') }}</el-radio>
              <el-radio value="mlm">{{ $t('reportCatMlm') }}</el-radio>
              <el-radio value="phishing">{{ $t('reportCatPhishing') }}</el-radio>
              <el-radio value="spam">{{ $t('reportCatSpam') }}</el-radio>
              <el-radio value="other">{{ $t('reportCatOther') }}</el-radio>
            </el-radio-group>
          </el-form-item>

          <el-form-item :label="$t('reportReasonDetail')">
            <el-input
              v-model="reportForm.reason"
              type="textarea"
              :rows="3"
              maxlength="200"
              show-word-limit
              :placeholder="$t('reportEmailReasonPlaceholder')"
            />
          </el-form-item>
        </el-form>
      </div>

      <template #footer>
        <span class="dialog-footer">
          <el-button @click="reportDialogVisible = false">{{ $t('cancel') }}</el-button>
          <el-button type="danger" :loading="isReportingSpam" @click="submitReportSpam">
            <Icon icon="fluent:shield-dismiss-20-regular" width="16" height="16" style="margin-right: 4px;" />
            {{ $t('reportConfirmBtn') }}
          </el-button>
        </span>
      </template>
    </el-dialog>

    <el-image-viewer
        v-if="showPreview"
        :url-list="srcList"
        show-progress
        @close="closePreview"
    />
  </div>
</template>
<script setup>
import ShadowHtml from '@/components/shadow-html/index.vue'
import { OFFICIAL_MAIL_CSS } from '@/utils/official-mail-layout.js'
import DOMPurify from 'dompurify';
import { MAIL_SANITIZE_OPTIONS, prepareMailContent } from '@/utils/mail-content-privacy.js';
import {reactive, ref, computed, watch, onMounted, onUnmounted, nextTick} from "vue";
import {useRouter} from 'vue-router'
import {ElMessage, ElMessageBox} from 'element-plus'
import {
  emailDelete,
  emailRead,
  emailReportNotSpam,
  emailReportSpam,
  emailSetLabels,
  emailTranslate,
  emailSnooze
} from "@/request/email.js";
import { userSetCustomLabels } from "@/request/my.js";
import {Icon} from "@iconify/vue";
import {useEmailStore} from "@/store/email.js";
import {useAccountStore} from "@/store/account.js";
import {useUserStore} from "@/store/user.js";
import {formatDetailDate} from "@/utils/day.js";
import {starAdd, starCancel} from "@/request/star.js";
import {getExtName, formatBytes} from "@/utils/file-utils.js";
import {useMailboxAttachments} from "@/utils/mailbox-attachments.js";
import {getIconByName} from "@/utils/icon-utils.js";
import {allEmailDelete} from "@/request/all-email.js";
import {useUiStore} from "@/store/ui.js";
import {useI18n} from "vue-i18n";
import {EmailUnreadEnum} from "@/enums/email-enum.js";
import {hasPerm} from "@/perm/perm.js";
import {getLabelDisplayName} from "@/utils/label-i18n.js";
import {getThreadKey} from "@/utils/thread-utils.js";
import {getPredefinedTranslation, getContentProcessingPolicy, prepareMailTranslation} from "@/utils/mail-translation-helper.js";
import {useSettingStore} from "@/store/setting.js";

const uiStore = useUiStore();
const settingStore = useSettingStore();
const accountStore = useAccountStore();
const userStore = useUserStore();
const emailStore = useEmailStore();
const router = useRouter()
const email = emailStore.contentData.email
let previewRequest = 0
const showPreview = ref(false)
const srcList = reactive([])

const { t } = useI18n()

// Conversation Thread Messages
const threadMessages = computed(() => {
  if (!email) return []
  if (!uiStore.conversationView) return [email]

  if (email.threadEmails && email.threadEmails.length > 1) {
    return [...email.threadEmails].sort((a, b) => new Date(a.createTime || 0) - new Date(b.createTime || 0) || a.emailId - b.emailId)
  }

  // Fallback: check if other emails in the active emailScroll list match this thread
  const scrollInst = emailStore.emailScroll?.value || emailStore.emailScroll
  const list = scrollInst?.emailList
  if (Array.isArray(list) && list.length > 0) {
    const key = getThreadKey(email)
    if (key) {
      const matched = list.filter(item => !item.expand && getThreadKey(item) === key)
      if (matched.length > 1) {
        return [...matched].sort((a, b) => new Date(a.createTime || 0) - new Date(b.createTime || 0) || a.emailId - b.emailId)
      }
    }
  }

  return [email]
})

const { formatImage, attachmentState, downloadAttachment, preparedDownloads, followPreparedDownload, retryAttachment, failedImages, recoverImage, trustedImageUrls, readAttachment, refreshAttachments } = useMailboxAttachments(() => threadMessages.value, closePreview)

const expandedMap = reactive({})
function isMsgExpanded(emailId, index) {
  if (expandedMap[emailId] !== undefined) {
    return expandedMap[emailId]
  }
  // Default: latest message expanded, older messages collapsed
  return index === threadMessages.value.length - 1
}

function toggleMsg(emailId, index) {
  const nextExpanded = !isMsgExpanded(emailId, index)
  expandedMap[emailId] = nextExpanded
  if (nextExpanded) refreshAttachments()
}

const isAllExpanded = computed(() => {
  return threadMessages.value.every((m, idx) => isMsgExpanded(m.emailId, idx))
})

function toggleExpandAll() {
  const target = !isAllExpanded.value
  threadMessages.value.forEach(m => {
    expandedMap[m.emailId] = target
  })
  if (target) refreshAttachments()
}

function openReplyMsg(msg) {
  uiStore.writerRef.openReply(msg || email)
}

function openForwardMsg(msg) {
  uiStore.writerRef.openForward(msg || email)
}

const contentScrollbarRef = ref(null);
const isReplyFloating = ref(false);
let replyResizeObserver = null;

const getScrollWrap = () => {
  const refVal = contentScrollbarRef.value;
  if (refVal) {
    if (refVal.wrapRef?.nodeType === 1) return refVal.wrapRef;
    if (refVal.wrapRef?.value?.nodeType === 1) return refVal.wrapRef.value;
    if (refVal.$el?.querySelector) {
      const el = refVal.$el.querySelector('.el-scrollbar__wrap');
      if (el) return el;
    }
  }
  if (typeof document !== 'undefined') {
    return document.querySelector('.scrollbar .el-scrollbar__wrap');
  }
  return null;
};

const handleContentScroll = ({ scrollTop }) => {
  const wrap = getScrollWrap();
  if (!wrap) return;
  const { scrollHeight, clientHeight } = wrap;
  if (scrollHeight > clientHeight + 30) {
    isReplyFloating.value = (scrollHeight - clientHeight - scrollTop) > 20;
  } else {
    isReplyFloating.value = false;
  }
};

const checkFloatingState = () => {
  const wrap = getScrollWrap();
  if (!wrap) {
    isReplyFloating.value = false;
    return;
  }
  const { scrollHeight, clientHeight, scrollTop } = wrap;
  if (scrollHeight > clientHeight + 30) {
    isReplyFloating.value = (scrollHeight - clientHeight - scrollTop) > 20;
  } else {
    isReplyFloating.value = false;
  }
};

watch(() => threadMessages.value, () => {
  nextTick(() => {
    checkFloatingState();
    setTimeout(checkFloatingState, 100);
  });
}, { deep: true });

watch(() => accountStore.currentAccountId, () => {
  handleBack()
})

onMounted(() => {
  if (emailStore.contentData.showUnread && email.unread === EmailUnreadEnum.UNREAD) {
    email.unread = EmailUnreadEnum.READ;
    emailRead([email.emailId], EmailUnreadEnum.READ).then(() => {
      emailStore.refreshSidebarStats();
    });
  }
  nextTick(() => {
    checkFloatingState();
    const wrap = getScrollWrap();
    if (wrap && typeof ResizeObserver !== 'undefined') {
      replyResizeObserver = new ResizeObserver(() => {
        checkFloatingState();
      });
      replyResizeObserver.observe(wrap);
      const container = wrap.querySelector('.container');
      if (container) replyResizeObserver.observe(container);
    }
  });
  window.addEventListener('resize', checkFloatingState);
  setTimeout(checkFloatingState, 50);
  setTimeout(checkFloatingState, 200);
  setTimeout(checkFloatingState, 500);
})

onUnmounted(() => {
  emailStore.contentData.showUnread = false;
  window.removeEventListener('resize', checkFloatingState);
  if (replyResizeObserver) {
    replyResizeObserver.disconnect();
    replyResizeObserver = null;
  }
})

function openReply() {
  uiStore.writerRef.openReply(email)
}

function openForward() {
  uiStore.writerRef.openForward(email)
}

function toMessage(message) {
  return  message ? JSON.parse(message).message : '';
}

function closePreview() {
  previewRequest++
  showPreview.value = false
  for (const url of srcList.splice(0)) URL.revokeObjectURL(url)
}

function showImage(att) {
  if (!isImage(att.filename)) return
  const request = ++previewRequest
  return readAttachment(att, blob => {
    if (request !== previewRequest) return
    closePreview()
    srcList.push(URL.createObjectURL(blob))
    showPreview.value = true
  })
}

function isImage(filename) {
  return ['png', 'jpg', 'jpeg', 'bmp', 'gif', 'jfif', 'webp', 'avif'].includes(getExtName(filename))
}

function formateReceive(recipient) {
  try {
    recipient = JSON.parse(recipient)
    return recipient.map(item => item.address).join(', ')
  } catch (e) {
    return recipient || ''
  }
}

function isRecipientMe(recipient) {
  if (emailStore.contentData.delType === 'physics' || router.currentRoute.value?.path === '/all-email') {
    return false;
  }
  const myEmail = (accountStore.currentAccount?.email || userStore.user?.email || '').toLowerCase().trim();
  if (!myEmail) return false;
  const formatted = formateReceive(recipient).toLowerCase();
  return formatted.includes(myEmail);
}

function getRecipientName(recipient) {
  try {
    const parsed = typeof recipient === 'string' ? JSON.parse(recipient) : recipient;
    if (Array.isArray(parsed) && parsed.length > 0) {
      const myEmail = (accountStore.currentAccount?.email || userStore.user?.email || '').toLowerCase().trim();
      const match = parsed.find(item => item && item.address && item.address.toLowerCase().trim() === myEmail);
      if (match && match.name && match.name.trim() && match.name.trim() !== match.address.trim()) {
        return match.name.trim();
      }
      if (match) {
        if (accountStore.currentAccount?.name && accountStore.currentAccount.name.trim()) {
          return accountStore.currentAccount.name.trim();
        }
        if (userStore.user?.name && userStore.user.name.trim()) {
          return userStore.user.name.trim();
        }
        if (match.address) {
          return match.address.split('@')[0];
        }
      }
      if (parsed[0].name && parsed[0].name.trim() && parsed[0].name.trim() !== parsed[0].address?.trim()) {
        return parsed[0].name.trim();
      }
      if (parsed[0].address) {
        return parsed[0].address.split('@')[0];
      }
    }
  } catch (e) {}

  if (accountStore.currentAccount?.name && accountStore.currentAccount.name.trim()) {
    return accountStore.currentAccount.name.trim();
  }
  if (userStore.user?.name && userStore.user.name.trim()) {
    return userStore.user.name.trim();
  }
  const formatted = formateReceive(recipient);
  if (formatted) {
    return formatted.includes('@') ? formatted.split('@')[0] : formatted;
  }
  return '';
}

function getRecipientDisplay(recipient) {
  const name = getRecipientName(recipient);
  if (name) {
    return t('toRecipient', { recipient: name });
  }
  const rec = formateReceive(recipient);
  return rec ? t('toRecipient', { recipient: rec }) : '';
}

function getSenderDomain(sendEmail) {
  if (!sendEmail) return '';
  const match = sendEmail.match(/@([^>]+)/);
  return match ? match[1].replace('>', '').trim() : '';
}

function hasMultipleRecipients(msg) {
  if (!msg || !msg.recipient) return false;
  try {
    const parsed = typeof msg.recipient === 'string' ? JSON.parse(msg.recipient) : msg.recipient;
    if (Array.isArray(parsed)) {
      return parsed.length > 1;
    }
  } catch (e) {}
  const str = String(msg.recipient);
  return str.includes(',') || str.includes(';');
}

const activeOrLastMsg = computed(() => {
  if (threadMessages.value && threadMessages.value.length > 0) {
    for (let i = threadMessages.value.length - 1; i >= 0; i--) {
      if (isMsgExpanded(threadMessages.value[i].emailId, i)) {
        return threadMessages.value[i];
      }
    }
    return threadMessages.value[threadMessages.value.length - 1];
  }
  return email;
});

const handleSendMailTo = (sendEmail) => {
  if (!sendEmail) return;
  if (uiStore.writerRef && uiStore.writerRef.openWithRecipient) {
    uiStore.writerRef.openWithRecipient(sendEmail);
  } else if (uiStore.writerRef && uiStore.writerRef.open) {
    uiStore.writerRef.open();
  }
};

const copyText = (text) => {
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    ElMessage.success(t('copyAddressSuccess'));
  }).catch(() => {
    ElMessage.success(t('copyAddressSuccess'));
  });
};

const handleMarkUnread = (msg) => {
  const targetId = msg?.emailId || email.emailId;
  emailRead([targetId], EmailUnreadEnum.UNREAD).then(() => {
    email.unread = EmailUnreadEnum.UNREAD;
    emailStore.refreshSidebarStats();
    ElMessage.success(t('markUnreadSuccess'));
    handleBack();
  });
};

const handleBlockSender = (msg) => {
  const target = msg || email;
  const sender = target?.sendEmail;
  if (!sender) return;
  ElMessageBox.confirm(
    t('confirmBlockSenderMsg', { sender }),
    t('confirmBlockSenderTitle'),
    {
      confirmButtonText: t('confirm'),
      cancelButtonText: t('cancel'),
      type: 'warning'
    }
  ).then(() => {
    let targetLabel = uiStore.allLabels.find(l => l.name === '黑名单' || l.name === '个人拦截');
    if (!targetLabel) {
      targetLabel = {
        id: Date.now().toString(),
        name: '黑名单',
        color: '#ef4444',
        icon: 'fluent:shield-dismiss-20-regular',
        listVis: false,
        actions: { targetFolder: 'spam', priority: 1, stopProcessing: true },
        rules: []
      };
      uiStore.allLabels.push(targetLabel);
    }
    if (!targetLabel.rules) targetLabel.rules = [];
    targetLabel.rules.push({
      id: Date.now().toString() + 'r',
      condition: { type: 'sender_includes', value: sender },
      exception: { type: 'none', value: '' }
    });
    userSetCustomLabels(JSON.stringify({ allLabels: uiStore.allLabels })).then(() => {
      ElMessage.success(t('filterCreatedSuccess'));
      handleReportSpam();
    });
  }).catch(() => {});
};

const reactionsStorageKey = 'epomail_msg_reactions';
const reactionsState = reactive(JSON.parse(localStorage.getItem(reactionsStorageKey) || '{}'));

function saveReactions() {
  try {
    localStorage.setItem(reactionsStorageKey, JSON.stringify(reactionsState));
  } catch (e) {}
}

function getMsgReactions(emailId) {
  if (!emailId || !reactionsState[emailId]) return [];
  return reactionsState[emailId];
}

function toggleEmojiReaction(emoji, msg) {
  const target = msg || email;
  if (!target || !target.emailId) return;
  const emailId = target.emailId;
  if (!reactionsState[emailId]) {
    reactionsState[emailId] = [];
  }
  const list = reactionsState[emailId];
  const existingIdx = list.findIndex(r => r.emoji === emoji);
  if (existingIdx > -1) {
    if (list[existingIdx].isMine) {
      list[existingIdx].count--;
      list[existingIdx].isMine = false;
      if (list[existingIdx].count <= 0) {
        list.splice(existingIdx, 1);
      }
      ElMessage.info(t('reactionRemoved', { emoji }));
    } else {
      list[existingIdx].count++;
      list[existingIdx].isMine = true;
      ElMessage.success(t('reactionAdded', { emoji }));
    }
  } else {
    list.push({ emoji, count: 1, isMine: true });
    ElMessage.success(t('reactionAdded', { emoji }));
  }
  saveReactions();
}

function canSendReaction(msg) {
  if (!msg) return false;
  if (!hasPerm('email:send')) return false;
  if (msg.isOfficial === 1) return false;
  const sender = (msg.sendEmail || '').toLowerCase();
  if (
    sender.includes('noreply') ||
    sender.includes('no-reply') ||
    sender.includes('donotreply') ||
    sender.includes('notification') ||
    sender.includes('newsletter') ||
    sender.includes('bounces') ||
    sender.includes('mailer-daemon') ||
    sender.includes('system')
  ) {
    return false;
  }
  if (msg.replyTo && (msg.replyTo.toLowerCase().includes('noreply') || msg.replyTo.toLowerCase().includes('no-reply'))) {
    return false;
  }
  if (msg.isSpam === 1) return false;
  try {
    const labels = typeof msg.labels === 'string' ? JSON.parse(msg.labels) : msg.labels;
    if (Array.isArray(labels)) {
      const blockedLabels = ['推销', '订阅', 'Promotions', 'Subscriptions', 'Newsletter', '垃圾邮件', 'Spam'];
      if (labels.some(l => blockedLabels.includes(l))) {
        return false;
      }
    }
  } catch (e) {}
  return true;
}

const currentEmojiCat = ref(0);
const emojiCategories = computed(() => [
  {
    name: t('emojiCategoryCommon'),
    icon: 'fluent:sparkle-16-regular',
    emojis: ['👍', '❤️', '🎉', '👏', '😂', '🔥', '🚀', '👀']
  },
  {
    name: t('emojiCategoryFaces'),
    icon: 'fluent:emoji-20-regular',
    emojis: ['😀', '😊', '🥰', '😎', '🤔', '🥳', '😅', '😇', '😍', '🤩', '🤗', '😋', '😜', '🧐', '😴', '🙄']
  },
  {
    name: t('emojiCategoryGestures'),
    icon: 'fluent:hand-wave-20-regular',
    emojis: ['👌', '✌️', '💪', '🙏', '🤝', '🙌', '🫡', '✍️', '👍', '👎', '👊', '🤞', '👋', '🫶', '👐', '🖖']
  },
  {
    name: t('emojiCategorySymbols'),
    icon: 'fluent:star-20-regular',
    emojis: ['✨', '💯', '⭐', '💡', '🎯', '📌', '✅', '☕', '🍻', '💖', '🌈', '⚡', '🏆', '💎', '🔔', '🎈']
  }
]);

function changeStar() {
  if (email.isStar) {
    email.isStar = 0;
    starCancel(email.emailId).then(() => {
      email.isStar = 0;
      emailStore.cancelStarEmailId = email.emailId
      setTimeout(() => emailStore.cancelStarEmailId = 0)
      emailStore.starScroll?.deleteEmail([email.emailId])
    }).catch((e) => {
      console.error(e)
      email.isStar = 1;
    })
  } else {
    email.isStar = 1;
    starAdd(email.emailId).then(() => {
      email.isStar = 1;
      emailStore.addStarEmailId = email.emailId
      setTimeout(() => emailStore.addStarEmailId = 0)
      emailStore.starScroll?.addItem(email)
    }).catch((e) => {
      console.error(e)
      email.isStar = 0;
    })
  }
}

const handleBack = () => {
  emailStore.closeEmail()
}

const handleDelete = () => {
  ElMessageBox.confirm(t('delEmailConfirm'), {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning'
  }).then(() => {
    if (emailStore.contentData.delType === 'logic') {
      emailDelete(email.emailId).then(() => {
        ElMessage({
          message: t('delSuccessMsg'),
          type: 'success',
          plain: true,
        })
        emailStore.deleteIds = [email.emailId]
        emailStore.refreshSidebarStats();
      })
    } else  {
      allEmailDelete(email.emailId).then(() => {
        ElMessage({
          message: t('delSuccessMsg'),
          type: 'success',
          plain: true,
        })
        emailStore.deleteIds = [email.emailId]
        emailStore.refreshSidebarStats();
      })
    }

    emailStore.contentData.email = null
  })
}

const reportDialogVisible = ref(false);
const isReportingSpam = ref(false);
const reportForm = reactive({
  category: 'spam',
  reason: ''
});

const handleReportSpam = () => {
  reportForm.category = 'spam';
  reportForm.reason = '';
  reportDialogVisible.value = true;
};

const submitReportSpam = async () => {
  isReportingSpam.value = true;
  try {
    await emailReportSpam([email.emailId], {
      reportCategory: reportForm.category,
      reportReason: reportForm.reason
    });
    ElMessage({
      message: t('reportSpamSuccess'),
      type: 'success',
      plain: true,
    });
    reportDialogVisible.value = false;
    emailStore.deleteIds = [email.emailId];
    emailStore.refreshSidebarStats();
    emailStore.contentData.email = null;
  } catch (err) {
    console.error(err);
    ElMessage.error(t('operateFailedRetry'));
  } finally {
    isReportingSpam.value = false;
  }
};

const handleToggleRead = () => {
  const newStatus = email.unread === EmailUnreadEnum.READ ? EmailUnreadEnum.UNREAD : EmailUnreadEnum.READ;
  emailRead([email.emailId], newStatus).then(() => {
    email.unread = newStatus;
    emailStore.refreshSidebarStats();
    ElMessage.success(newStatus === EmailUnreadEnum.UNREAD ? (t('markUnreadSuccess')) : (t('markReadSuccess')));
    if (newStatus === EmailUnreadEnum.UNREAD) {
      handleBack();
    }
  });
};

// Snooze Handling
const customSnoozeDialogVisible = ref(false);
const customSnoozeTime = ref('');

const handleQuickSnooze = (type) => {
  const pad = (n) => n.toString().padStart(2, '0');
  const formatTime = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  
  const now = new Date();
  let startTime = new Date();
  
  if (type === 'today') {
    startTime.setHours(18, 0, 0, 0);
    if (startTime <= now) {
      startTime = new Date(now.getTime() + 2 * 3600 * 1000);
    }
  } else if (type === 'tomorrow') {
    startTime.setDate(startTime.getDate() + 1);
    startTime.setHours(9, 0, 0, 0);
  } else if (type === 'weekend') {
    const day = startTime.getDay();
    const diff = (6 - day + 7) % 7 || 7;
    startTime.setDate(startTime.getDate() + diff);
    startTime.setHours(9, 0, 0, 0);
  } else if (type === 'nextweek') {
    const day = startTime.getDay();
    const diff = (8 - day) % 7 || 7;
    startTime.setDate(startTime.getDate() + diff);
    startTime.setHours(9, 0, 0, 0);
  }

  const endTime = new Date(startTime.getTime() + 3600 * 1000);
  const timeStr = formatTime(startTime);
  const endTimeStr = formatTime(endTime);

  emailSnooze([email.emailId], timeStr, endTimeStr).then(() => {
    ElMessage.success(t('snoozedSuccess'));
    emailStore.deleteIds = [email.emailId];
    emailStore.refreshSidebarStats();
    emailStore.contentData.email = null;
  });
};

const submitCustomSnooze = () => {
  if (!customSnoozeTime.value) {
    ElMessage.warning(t('selectTime'));
    return;
  }
  const start = new Date(customSnoozeTime.value);
  const end = new Date(start.getTime() + 3600 * 1000);
  const pad = (n) => n.toString().padStart(2, '0');
  const formatTime = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  
  emailSnooze([email.emailId], formatTime(start), formatTime(end)).then(() => {
    ElMessage.success(t('snoozedSuccess'));
    customSnoozeDialogVisible.value = false;
    emailStore.deleteIds = [email.emailId];
    emailStore.refreshSidebarStats();
    emailStore.contentData.email = null;
  });
};

// Labels Handling
const availableLabels = computed(() => {
  return (uiStore.allLabels || []).filter(l => l.name && l.name !== '系统设置');
});

const currentLabels = computed(() => {
  if (!email?.labels) return [];
  try {
    const parsed = JSON.parse(email.labels);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
});

const toggleLabelOnEmail = (labelName) => {
  let list = [...currentLabels.value];
  if (list.includes(labelName)) {
    list = list.filter(l => l !== labelName);
  } else {
    list.push(labelName);
  }
  email.labels = JSON.stringify(list);
  emailSetLabels(email.emailId, list).then(() => {
    ElMessage.success(t('labelUpdated'));
    emailStore.refreshSidebarStats();
  });
};

// Filter Messages Dialog
const filterDialogVisible = ref(false);
const filterForm = reactive({
  sender: '',
  subject: '',
  action: 'label',
  targetLabel: '',
});

const openFilterDialog = (msg) => {
  const target = msg || email;
  filterForm.sender = target?.sendEmail || '';
  filterForm.subject = target?.subject || email?.subject || '';
  filterForm.action = 'label';
  filterForm.targetLabel = availableLabels.value[0]?.name || 'Social';
  filterDialogVisible.value = true;
};

const handleCreateFilter = () => {
  const senderVal = (filterForm.sender || '').trim();
  if (!senderVal && !filterForm.subject) {
    ElMessage.warning(t('enterFilterConditions'));
    return;
  }

  let targetLabel = uiStore.allLabels.find(l => l.name === filterForm.targetLabel);
  if (filterForm.action === 'spam') {
    targetLabel = uiStore.allLabels.find(l => l.name === '黑名单' || l.name === '个人拦截');
    if (!targetLabel) {
      targetLabel = {
        id: Date.now().toString(),
        name: '黑名单',
        color: '#ef4444',
        icon: 'fluent:shield-dismiss-20-regular',
        listVis: false,
        actions: { targetFolder: 'spam', priority: 1, stopProcessing: true },
        rules: []
      };
      uiStore.allLabels.push(targetLabel);
    }
  } else if (filterForm.action === 'trash') {
    targetLabel = uiStore.allLabels.find(l => l.name === '自动删除');
    if (!targetLabel) {
      targetLabel = {
        id: Date.now().toString(),
        name: '自动删除',
        color: '#64748b',
        icon: 'fluent:delete-20-regular',
        listVis: false,
        actions: { targetFolder: 'trash', priority: 1, stopProcessing: true },
        rules: []
      };
      uiStore.allLabels.push(targetLabel);
    }
  }

  if (targetLabel) {
    if (!targetLabel.rules) targetLabel.rules = [];
    const condition = senderVal 
      ? { type: 'sender_includes', value: senderVal }
      : { type: 'subject_include', value: filterForm.subject };
    
    targetLabel.rules.push({
      id: Date.now().toString() + 'r',
      condition,
      exception: { type: 'none', value: '' }
    });

    if (filterForm.action === 'read') {
      if (!targetLabel.actions) targetLabel.actions = {};
      targetLabel.actions.markAsRead = true;
    }

    userSetCustomLabels(JSON.stringify({ allLabels: uiStore.allLabels })).then(() => {
      ElMessage.success(t('filterCreatedSuccess'));
      filterDialogVisible.value = false;
    });
  } else {
    filterDialogVisible.value = false;
  }
};

const handleMute = () => {
  let list = [...currentLabels.value];
  if (!list.includes('已静音')) {
    list.push('已静音');
  }
  email.labels = JSON.stringify(list);
  emailSetLabels(email.emailId, list).then(() => {
    ElMessage.success(t('muteSuccess'));
    handleBack();
  });
};

const handleArchive = () => {
  let list = [...currentLabels.value];
  if (!list.includes('已归档')) {
    list.push('已归档');
  }
  email.labels = JSON.stringify(list);
  emailSetLabels(email.emailId, list).then(() => {
    ElMessage.success(t('archiveSuccess'));
    emailStore.refreshSidebarStats();
    handleBack();
  });
};

const handleAddToTasks = () => {
  let list = [...currentLabels.value];
  if (!list.includes('任务待办')) {
    list.push('任务待办');
    email.labels = JSON.stringify(list);
    emailSetLabels(email.emailId, list).then(() => {
      emailStore.refreshSidebarStats();
    });
  }
  ElMessage.success(t('addedToTasks'));
};

const handleMoveTo = (target) => {
  if (target === 'spam') {
    handleReportSpam();
  } else if (target === 'trash') {
    handleDelete();
  } else if (target === 'inbox') {
    let list = currentLabels.value.filter(l => l !== '已归档' && l !== '垃圾邮件');
    email.labels = JSON.stringify(list);
    emailSetLabels(email.emailId, list).then(() => {
      ElMessage.success(t('moveToInbox'));
      emailStore.refreshSidebarStats();
    });
  }
};

const openReplyAllMsg = (msg) => {
  const target = msg || email;
  if (uiStore.writerRef && uiStore.writerRef.openReplyAll) {
    uiStore.writerRef.openReplyAll(target);
  } else if (uiStore.writerRef && uiStore.writerRef.openReply) {
    uiStore.writerRef.openReply(target);
  }
};

const handlePrintAll = () => {
  window.print();
};

const printSingleMsg = (msg) => {
  const target = msg || email;
  const printWindow = window.open('', '_blank', 'noopener,noreferrer');
  if (!printWindow) {
    window.print();
    return;
  }
  const safeSubject = escapeHtml(target.subject || email.subject || 'Print Email');
  const safeFrom = escapeHtml(target.name ? `${target.name} <${target.sendEmail}>` : (target.sendEmail || ''));
  const safeTo = escapeHtml(formateReceive(target.recipient));
  const safeDate = escapeHtml(formatDetailDate(target.createTime));
  const official = target.isOfficial === 1;
  const printable = prepareMailContent(formatImage(target.content || target.text || ''), {
    official,
    trustedImageUrls: trustedImageUrls.value
  });
  const safeBody = DOMPurify.sanitize(printable.html, MAIL_SANITIZE_OPTIONS);
  const contentHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <title>${safeSubject}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 24px; color: #1e293b; }
          .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 20px; }
          .title { font-size: 22px; font-weight: bold; margin-bottom: 8px; }
          .meta { font-size: 13px; color: #64748b; line-height: 1.6; }
          .body { font-size: 14px; line-height: 1.6; margin-top: 16px; }
          ${official ? OFFICIAL_MAIL_CSS : ''}
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">${safeSubject}</div>
          <div class="meta">
            <div><strong>From:</strong> ${safeFrom}</div>
            <div><strong>To:</strong> ${safeTo}</div>
            <div><strong>Date:</strong> ${safeDate}</div>
          </div>
        </div>
        <div class="body${official ? ' official-mail-body' : ''}">
          ${safeBody}
        </div>
      </body>
    </html>
  `;
  printWindow.document.write(contentHtml);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 300);
};

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const handleOpenInNewWindow = () => {
  window.open(window.location.href, '_blank');
};

const handleDownloadEml = (msg) => {
  const target = msg || email;
  const emlContent = [
    `From: ${target.name ? `${target.name} <${target.sendEmail}>` : target.sendEmail}`,
    `To: ${formateReceive(target.recipient)}`,
    target.replyTo ? `Reply-To: ${target.replyTo}` : '',
    `Subject: ${target.subject || email.subject || 'No Subject'}`,
    `Date: ${new Date(target.createTime || Date.now()).toUTCString()}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/html; charset=utf-8`,
    '',
    target.content || target.text || ''
  ].filter(line => line !== '').join('\r\n');

  const blob = new Blob([emlContent], { type: 'message/rfc822' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(target.subject || 'email').replace(/[\/\\?%*:|"<>]/g, '_')}.eml`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  ElMessage.success(t('downloadEml'));
};

const rawHeadersDialogVisible = ref(false);
const rawHeaderTab = ref('summary');
const currentRawMsg = ref(null);

const handleViewRawHeaders = (msg) => {
  currentRawMsg.value = msg || email;
  rawHeadersDialogVisible.value = true;
};

const getRawEmlText = (msg) => {
  if (!msg) return '';
  return [
    `Delivered-To: ${formateReceive(msg.recipient)}`,
    `Received: by epomail.bond with SMTP id mail-${msg.emailId || '0'};`,
    `        ${new Date(msg.createTime || Date.now()).toUTCString()}`,
    `Return-Path: <${msg.sendEmail}>`,
    `From: ${msg.name ? `${msg.name} <${msg.sendEmail}>` : msg.sendEmail}`,
    `To: ${formateReceive(msg.recipient)}`,
    msg.replyTo ? `Reply-To: ${msg.replyTo}` : '',
    `Subject: ${msg.subject || email.subject || 'No Subject'}`,
    `Date: ${new Date(msg.createTime || Date.now()).toUTCString()}`,
    `Message-ID: <${msg.messageId || `mail.${msg.emailId || Date.now()}@epomail.bond`}>`,
    `MIME-Version: 1.0`,
    `Content-Type: text/html; charset=UTF-8`,
    '',
    msg.content || msg.text || ''
  ].filter(line => line !== '').join('\r\n');
};

const copyRawEml = (msg) => {
  const text = getRawEmlText(msg);
  navigator.clipboard.writeText(text).then(() => {
    ElMessage.success(t('copySuccess'));
  });
};

const handleHeaderMoreCommand = (command) => {
  if (command === 'filter') {
    openFilterDialog();
  } else if (command === 'mute') {
    handleMute();
  } else if (command === 'printAll') {
    handlePrintAll();
  } else if (command === 'forwardAll') {
    openForward();
  }
};

const handleMsgMoreCommand = (command, msg) => {
  if (command === 'reply') {
    openReplyMsg(msg);
  } else if (command === 'replyAll') {
    openReplyAllMsg(msg);
  } else if (command === 'forward') {
    openForwardMsg(msg);
  } else if (command === 'unread') {
    handleMarkUnread(msg);
  } else if (command === 'blockSender') {
    handleBlockSender(msg);
  } else if (command === 'filter') {
    openFilterDialog(msg);
  } else if (command === 'spam') {
    handleReportSpam();
  } else if (command === 'print') {
    printSingleMsg(msg);
  } else if (command === 'downloadEml') {
    handleDownloadEml(msg);
  } else if (command === 'viewHeaders') {
    handleViewRawHeaders(msg);
  } else if (command === 'delete') {
    handleDelete();
  }
};

// Translation Handling
const showTranslateMap = reactive({});
const translatingMap = reactive({});
const isTranslatedMap = reactive({});
const translatedTextMap = reactive({});
const translatedHtmlMap = reactive({});
const showOriginalMap = reactive({});
const targetLangMap = reactive({});
const activeTranslationAbortControllers = reactive({});
const activeTranslationSeqMap = reactive({});
const translatedSubjectMap = reactive({});
const translationConfirmationMap = reactive({});
const translationOcrMap = reactive({});
const translationErrorMap = reactive({});
const contentProcessingPolicy = computed(() => getContentProcessingPolicy(settingStore.settings, { isDev: import.meta.env.DEV }));
const localTranslationMap = computed(() => Object.fromEntries(threadMessages.value
  .filter(msg => showTranslateMap[msg.emailId])
  .map(msg => [msg.emailId, getPredefinedTranslation(msg, targetLangMap[msg.emailId])])));
const canTranslate = (msg) => Boolean(localTranslationMap.value[msg.emailId]) || contentProcessingPolicy.value.enabled;

const displayedSubject = (msg) => {
  if (!msg) return '';
  const id = msg.emailId;
  if (isTranslatedMap[id] && !showOriginalMap[id] && translatedSubjectMap[id]) {
    return translatedSubjectMap[id];
  }
  return msg.subject || email.subject || '';
};

const displayedContent = (msg) => {
  if (!msg) return '';
  if (isTranslatedMap[msg.emailId] && !showOriginalMap[msg.emailId]) {
    const transHtml = translatedHtmlMap[msg.emailId];
    if (transHtml && /<[a-z][\s\S]*>/i.test(transHtml)) {
      return transHtml;
    }
    const transText = translatedTextMap[msg.emailId];
    if (transText) {
      return `<div class="translated-embed-body" style="color: inherit; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.7; white-space: pre-wrap; word-break: break-word; padding: 4px 0;">${escapeHtml(transText)}</div>`;
    }
    return msg.content;
  }
  return msg.content;
};

const displayedText = (msg) => {
  if (!msg) return '';
  if (isTranslatedMap[msg.emailId] && !showOriginalMap[msg.emailId]) {
    return translatedTextMap[msg.emailId] || msg.text;
  }
  return msg.text;
};

const detectSourceLanguage = (content) => {
  if (!content) return 'en';
  const clean = content.replace(/<[^>]*>/g, ' ').replace(/https?:\/\/\S+/g, ' ');

  const chineseChars = (clean.match(/[\u4e00-\u9fa5]/g) || []).length;
  const japaneseKana = (clean.match(/[\u3040-\u30ff]/g) || []).length;
  const koreanHangul = (clean.match(/[\uac00-\ud7af]/g) || []).length;
  const cyrillicChars = (clean.match(/[\u0400-\u04ff]/g) || []).length;
  const arabicChars = (clean.match(/[\u0600-\u06ff]/g) || []).length;
  const thaiChars = (clean.match(/[\u0e00-\u0e7f]/g) || []).length;

  if (japaneseKana >= 2) return 'ja';
  if (koreanHangul >= 2) return 'ko';
  if (cyrillicChars >= 3) return 'ru';
  if (arabicChars >= 3) return 'ar';
  if (thaiChars >= 3) return 'th';

  if (chineseChars >= 2) {
    const tradMatches = (clean.match(/[體點為國實學發電網麼這門說時後話開關與這裏讓當從會對應]/g) || []).length;
    const simpMatches = (clean.match(/[体点为国实学发电网么这门说时后话开关与这里让当从会对应]/g) || []).length;
    if (tradMatches > simpMatches && tradMatches >= 1) {
      return 'zh-Hant';
    }
    return 'zh';
  }

  const lower = clean.toLowerCase();
  const frCount = (lower.match(/\b(le|la|les|un|une|des|du|de|pour|avec|dans|sur|est|sont|cette|vous|nous|bonjour|merci)\b/g) || []).length;
  const deCount = (lower.match(/\b(der|die|das|und|in|den|von|zu|mit|sich|des|auf|für|ist|nicht|hallo|danke)\b/g) || []).length;
  const esCount = (lower.match(/\b(el|la|los|las|un|una|de|en|y|a|por|para|con|no|es|son|hola|gracias)\b/g) || []).length;

  if (frCount >= 3 && frCount > deCount && frCount > esCount) return 'fr';
  if (deCount >= 3 && deCount > frCount && deCount > esCount) return 'de';
  if (esCount >= 3 && esCount > frCount && esCount > deCount) return 'es';

  return 'en';
};

const isSameLanguage = (langA, langB) => {
  if (!langA || !langB) return false;
  if (langA === langB) return true;
  if (langA === 'zh' && (langB === 'zh-Hans' || langB === 'zh-CN')) return true;
  if (langA === 'zh-Hant' && (langB === 'zh-TW' || langB === 'zh-HK')) return true;
  return false;
};

const getAlternateTargetLanguage = (srcLang, preferredLang) => {
  if (srcLang === 'zh' || srcLang === 'zh-Hant') {
    return 'en';
  }
  if (srcLang === 'en') {
    return preferredLang && preferredLang !== 'en' ? preferredLang : 'fr';
  }
  return preferredLang && !isSameLanguage(srcLang, preferredLang) ? preferredLang : 'en';
};

const clearTranslationResult = (id) => {
  isTranslatedMap[id] = false;
  showOriginalMap[id] = true;
  delete translatedTextMap[id];
  delete translatedHtmlMap[id];
  delete translatedSubjectMap[id];
};

const abortTranslationRequest = (id) => {
  // Invalidate first: even a late response or same-tick retry cannot win.
  activeTranslationSeqMap[id] = (activeTranslationSeqMap[id] || 0) + 1;
  activeTranslationAbortControllers[id]?.abort();
  delete activeTranslationAbortControllers[id];
  translatingMap[id] = false;
};

const cancelTranslation = (id) => {
  abortTranslationRequest(id);
  delete translationConfirmationMap[id];
  translationOcrMap[id] = false;
  delete translationErrorMap[id];
  clearTranslationResult(id);
};

const changeTranslationLanguage = (id) => {
  cancelTranslation(id);
};

const toggleTranslateBar = (msg) => {
  const target = msg || email;
  if (!target) return;
  const id = target.emailId;
  if (showTranslateMap[id]) {
    closeTranslate(id);
    return;
  }
  cancelTranslation(id);
  if (!targetLangMap[id]) {
    const preferred = uiStore.defaultTranslateLang || 'zh';
    const source = detectSourceLanguage(target.text || target.content || '');
    targetLangMap[id] = isSameLanguage(source, preferred) ? getAlternateTargetLanguage(source, preferred) : preferred;
  }
  showTranslateMap[id] = true;
};

const applyTranslationResult = (id, data) => {
  const text = typeof data?.translatedText === 'string' ? data.translatedText.trim() : '';
  const html = typeof data?.translatedHtml === 'string' ? data.translatedHtml.trim() : '';
  if (data?.blocked || data?.model === 'original' || data?.engine === 'original') {
    translationErrorMap[id] = 'translateFailed';
    return;
  }
  if (!text && !html) {
    translationErrorMap[id] = 'translateEmpty';
    return;
  }
  translatedTextMap[id] = text;
  translatedHtmlMap[id] = html;
  translatedSubjectMap[id] = typeof data.translatedSubject === 'string' ? data.translatedSubject : '';
  isTranslatedMap[id] = true;
  showOriginalMap[id] = false;
  ElMessage.success(t('translateSuccess'));
};

// First activation either displays a local template or opens a fresh notice.
// It never sends the message to the translation API.
const handleTranslate = (msg) => {
  const target = msg || email;
  if (!target || translatingMap[target.emailId]) return;
  const id = target.emailId;
  cancelTranslation(id);
  showTranslateMap[id] = true;
  const lang = targetLangMap[id];
  const decision = prepareMailTranslation({ email: target, targetLang: lang, settings: settingStore.settings, isDev: import.meta.env.DEV });
  if (decision.kind === 'local') {
    applyTranslationResult(id, decision.translation);
    return;
  }
  if (decision.kind === 'blocked') return;
  if (isSameLanguage(detectSourceLanguage(target.text || target.content || ''), lang)) {
    translationErrorMap[id] = 'sameLangNotice';
    return;
  }
  translationConfirmationMap[id] = {
    noticeUrl: decision.noticeUrl,
    targetLang: lang,
    text: target.text || '',
    html: target.content || ''
  };
};

const confirmTranslation = async (msg) => {
  const target = msg || email;
  if (!target) return;
  const id = target.emailId;
  const confirmation = translationConfirmationMap[id];
  if (!confirmation || translatingMap[id]) return;
  if (confirmation.targetLang !== targetLangMap[id] || confirmation.text !== (target.text || '') || confirmation.html !== (target.content || '')) {
    cancelTranslation(id);
    translationErrorMap[id] = 'contentProcessingUi.confirmationRequired';
    return;
  }
  const decision = prepareMailTranslation({
    email: target,
    targetLang: targetLangMap[id],
    settings: settingStore.settings,
    confirmed: true,
    noticeUrl: confirmation.noticeUrl,
    enableOcr: translationOcrMap[id],
    isDev: import.meta.env.DEV
  });
  // Consent and OCR selection are single-use, including errors and cancellation.
  cancelTranslation(id);
  if (decision.kind === 'blocked') {
    translationErrorMap[id] = 'contentProcessingUi.unavailable';
    return;
  }
  if (decision.kind === 'confirmation') {
    translationErrorMap[id] = 'contentProcessingUi.noticeChanged';
    return;
  }
  if (decision.kind === 'local') {
    applyTranslationResult(id, decision.translation);
    return;
  }

  const controller = new AbortController();
  const currentSeq = activeTranslationSeqMap[id];
  activeTranslationAbortControllers[id] = controller;
  translatingMap[id] = true;
  try {
    const res = await emailTranslate(decision.payload, { signal: controller.signal });
    if (activeTranslationSeqMap[id] !== currentSeq || controller.signal.aborted) return;
    if (confirmation.text !== (target.text || '') || confirmation.html !== (target.content || '')) {
      translationErrorMap[id] = 'contentProcessingUi.confirmationRequired';
      return;
    }
    applyTranslationResult(id, res?.data !== undefined ? res.data : res);
  } catch (err) {
    if (activeTranslationSeqMap[id] !== currentSeq || controller.signal.aborted) return;
    if (err?.name === 'AbortError' || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
    const data = err?.response?.data || err;
    const keys = {
      privacy_processing_disabled: 'contentProcessingUi.unavailable',
      privacy_confirmation_required: 'contentProcessingUi.confirmationRequired',
      privacy_notice_changed: 'contentProcessingUi.noticeChanged'
    };
    const code = [data?.error, data?.errorCode, data?.code, data?.message, data?.data?.code].find(value => Object.hasOwn(keys, value));
    translationErrorMap[id] = keys[code] || 'translateFailed';
  } finally {
    if (activeTranslationSeqMap[id] === currentSeq) {
      translatingMap[id] = false;
      delete activeTranslationAbortControllers[id];
    }
  }
};

const toggleViewOriginal = (emailId) => {
  showOriginalMap[emailId] = !showOriginalMap[emailId];
};

const closeTranslate = (emailId) => {
  cancelTranslation(emailId);
  showTranslateMap[emailId] = false;
};

watch(contentProcessingPolicy, (current, previous) => {
  if (current.enabled === previous.enabled && current.noticeUrl === previous.noticeUrl && current.ocrEnabled === previous.ocrEnabled) return;
  for (const id of Object.keys(showTranslateMap)) {
    if (!translationConfirmationMap[id] && !translatingMap[id]) continue;
    cancelTranslation(id);
    translationErrorMap[id] = !current.enabled ? 'contentProcessingUi.unavailable' : 'contentProcessingUi.confirmationRequired';
  }
}, { flush: 'sync' });

watch(() => threadMessages.value.map(msg => String(msg.emailId)), (ids) => {
  for (const id of Object.keys(showTranslateMap)) {
    if (!ids.includes(id)) closeTranslate(id);
  }
});

onUnmounted(() => {
  Object.keys(showTranslateMap).forEach(closeTranslate);
});

const isReporting = ref(false)

const handleReportNotSpam = (emailId) => {
  const targetId = emailId || email.emailId
  if (isReporting.value) return;
  isReporting.value = true;
  emailReportNotSpam(targetId).then(() => {
    ElMessage({
      message: t('reportNotSpamSuccess'),
      type: 'success',
      plain: true,
    })
    if (email.emailId === targetId) {
      email.isSpam = 0;
      if (email.labels) {
        try {
          let labs = JSON.parse(email.labels);
          if (Array.isArray(labs)) {
            labs = labs.filter(l => l !== '推销');
            email.labels = JSON.stringify(labs);
          }
        } catch (e) {}
      }
    }
    emailStore.deleteIds = [targetId]
    emailStore.contentData.email = null
    emailStore.refreshSidebarStats();
  }).catch((err) => {
    console.error(err);
    ElMessage({
      message: t('operationFailedMsg'),
      type: 'error',
      plain: true,
    })
  }).finally(() => {
    isReporting.value = false;
  })
}
</script>
<style scoped lang="scss">
.box {
  height: 100%;
  overflow: hidden;
}

.header-actions {
  padding: 6px 16px;
  min-height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: var(--header-actions-border);
  border-bottom: 1px solid var(--border-subtle, #e2e8f0);
  background: var(--bg-surface, #ffffff);
  font-size: 18px;

  .header-actions-left {
    display: flex;
    align-items: center;
    gap: 0;
  }

  .header-actions-right {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .action-group {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .header-action-divider {
    width: 1px;
    height: 18px;
    background-color: var(--border-subtle, #e2e8f0);
    margin: 0 10px;
    flex-shrink: 0;
  }

  .star {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 21px;
  }
  .icon {
    cursor: pointer;
    color: var(--text-secondary, #64748b);
    transition: color 0.15s ease, transform 0.15s ease;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    &:hover {
      color: var(--text-primary, #0f172a);
      transform: scale(1.08);
    }
  }

  .action-icon-wrap {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    color: var(--text-secondary, #64748b);
    transition: background-color 0.15s ease, color 0.15s ease;

    &:hover {
      background-color: var(--bg-hover, rgba(0, 0, 0, 0.06));
      color: var(--text-primary, #0f172a);
    }
  }

  /* 窄屏：动作图标条允许横向滚动，避免图标被裁切挤压 */
  @media (max-width: 767px) {
    overflow-x: auto;
    scrollbar-width: none;
    gap: 8px;
    padding: 6px 10px;

    .header-actions-left {
      gap: 0;
      flex-shrink: 0;
    }

    .header-actions-right {
      gap: 4px;
      flex-shrink: 0;
    }

    .header-action-divider {
      margin: 0 6px;
    }
  }
}

.scrollbar {
  height: calc(100% - 38px);
  width: 100%;
}

.container {
  font-size: 14px;
  padding-left: 20px;
  padding-right: 20px;
  padding-top: 10px;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;

  @media (max-width: 1023px) {
    padding-left: 15px;
    padding-right: 15px;
  }

  .email-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 12px;

    .email-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 20px;
      font-weight: bold;
      margin-bottom: 0;
      color: var(--text-primary);

      .thread-count-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        font-weight: 700;
        background: rgba(91, 110, 245, 0.12);
        color: var(--accent-primary);
        padding: 2px 7px;
        border-radius: 10px;
        line-height: 1;
      }
    }

    .email-labels-list {
      display: flex;
      align-items: center;
      gap: 6px;

      .subject-label-tag {
        border-radius: 4px;
        font-weight: 500;
      }
    }
  }

  .thread-messages-flow {
    display: flex;
    flex-direction: column;
    margin-top: 10px;
    flex: 1;

    .thread-msg-item {
      border: none !important;
      border-radius: 0;
      background: transparent;
      overflow: visible;
      transition: all 0.2s ease;

      &.in-thread {
        border: none !important;
        border-radius: 0;
        background: transparent;

        &.is-collapsed {
          overflow: hidden;
          margin-bottom: 0;
          &:hover {
            background: var(--bg-hover, #f8fafc);
          }
        }
      }
    }

    .thread-message-divider {
      width: 100%;
      height: 1px;
      background-color: var(--border-subtle, #e2e8f0);
      border: none;
      flex-shrink: 0;

      &.after-expanded {
        margin: 24px 0 20px 0;
      }

      &.after-collapsed {
        margin: 0;
      }
    }

    .thread-collapsed-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      border-radius: 4px;
      cursor: pointer;
      gap: 16px;
      transition: background-color 0.15s ease;

      &:hover {
        background: var(--bg-hover, #f8fafc);
      }

      .ch-left {
        display: flex;
        align-items: center;
        gap: 12px;
        overflow: hidden;
        flex: 1;

        .mini {
          font-size: 13px;
          flex-shrink: 0;
        }

        .ch-name {
          font-size: 13.5px;
          font-weight: 600;
          color: var(--text-primary);
          white-space: nowrap;
          flex-shrink: 0;
        }

        .ch-snippet {
          font-size: 13px;
          color: var(--text-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }

      .ch-right {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;

        .ch-date {
          font-size: 12px;
          color: var(--text-muted);
        }

        .ch-arrow {
          color: var(--text-muted);
        }
      }
    }

    .thread-expanded-body {
      padding: 0;
      
      .email-info {
        border-bottom: 1px solid var(--border-subtle, #f1f5f9);
      }
    }
  }

  .htm-scrollbar {
  }

  .content {
    display: flex;
    flex-direction: column;

    .att {
      margin-top: 24px;
      margin-bottom: 24px;
      border: none;
      padding: 0;
      width: 100%;
      .att-box {
        min-width: min(410px,calc(100vw - 60px));
        max-width: 600px;
        display: grid;
        gap: 12px;
        grid-template-rows: 1fr;
      }

      .att-title {
        margin-bottom: 8px;
        display: flex;
        justify-content: space-between;
        span:first-child {
          font-weight: bold;
        }
      }

      .att-item {
        cursor: pointer;
        div {
          align-self: center;
        }
        background: var(--light-ill);
        padding: 5px 7px;
        border-radius: 4px;
        align-self: start;
        display: grid;
        grid-template-columns: auto 1fr auto auto;
        .att-icon {
          display: grid;
        }

        .att-size {
          color: var(--secondary-text-color);
        }

        .att-name {
          margin-left: 8px;
          margin-right: 8px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          word-break: break-all;
        }

        .att-image {
          width: 60px;
          height: 60px;
          object-fit: contain;
        }

        .opt-icon {
          padding-left: 10px;
          color: var(--secondary-text-color);
          align-items: center;
          display: flex;
          gap: 8px;
          cursor: pointer;
          .att-download, .att-preview {
            border: 0;
            background: transparent;
            padding: 4px;
            cursor: pointer;
            color: var(--secondary-text-color);
            align-items: center;
            display: flex;
          }
        }
      }
    }

      .email-info {
        display: flex;
        flex-direction: column;
        border-bottom: 1px solid var(--light-border-color);
        margin-bottom: 20px;
        padding-bottom: 16px;
        @media (max-width: 1024px) {
          margin-bottom: 15px;
        }

        .sender-avatar {
          background: var(--el-color-primary);
          color: white;
          font-weight: bold;
          font-size: 18px;
          flex-shrink: 0;
        }

        .info-body {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }

        .info-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          min-width: 0;

          .sender-info-col {
            display: flex;
            flex-direction: column;
            gap: 2px;
            min-width: 0;
            flex: 1;

            .sender-title-wrap {
              display: flex;
              align-items: center;
              gap: 6px;
              min-width: 0;
            }

            .send-name-title {
              font-size: 16px;
              font-weight: bold;
              color: var(--el-text-color-primary);
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }

            .info-bottom {
              display: flex;
              align-items: center;
              gap: 8px;
              font-size: 12.5px;
              color: var(--secondary-text-color, #64748b);
              margin-top: 1px;

              .to-me-trigger {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                cursor: pointer;
                padding: 2px 6px;
                border-radius: 4px;
                transition: background-color 0.15s ease;
                color: var(--text-secondary, #475569);
                user-select: none;

                &:hover {
                  background-color: var(--bg-hover, rgba(0, 0, 0, 0.05));
                  color: var(--text-primary, #0f172a);
                }

                .recipient-label {
                  font-size: 12.5px;
                  max-width: 320px;
                  overflow: hidden;
                  text-overflow: ellipsis;
                  white-space: nowrap;
                }

                .to-me-arrow {
                  font-size: 12px;
                  color: var(--text-muted, #94a3b8);
                  transition: transform 0.2s;
                }
              }
            }
          }

          .thread-header-bar {
            display: flex;
            flex-direction: column;
            align-items: flex-end;
            gap: 6px;
            flex-shrink: 0;

            .thread-meta-bar {
              display: flex;
              align-items: center;
              gap: 8px;

              .date {
                color: var(--regular-text-color, #64748b);
                font-size: 12.5px;
                white-space: nowrap;
              }

              .msg-act-star {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex-shrink: 0;
                width: 26px;
                height: 26px;
                border-radius: 50%;
                transition: background-color 0.15s ease;

                &:hover {
                  background-color: var(--bg-hover, rgba(0, 0, 0, 0.05));
                }
              }

              .ch-arrow {
                cursor: pointer;
                color: var(--text-muted, #94a3b8);
                transition: transform 0.2s ease, color 0.15s ease;
                &:hover {
                  color: var(--text-primary, #0f172a);
                }
              }
            }

            .thread-actions-bar {
              display: flex;
              align-items: center;
              gap: 4px;

              .msg-act-icon {
                cursor: pointer;
                color: var(--text-muted, #94a3b8);
                transition: color 0.15s ease, background-color 0.15s ease, transform 0.15s ease;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                width: 28px;
                height: 28px;
                border-radius: 50%;

                &:hover {
                  color: var(--text-primary, #0f172a);
                  background-color: var(--bg-hover, rgba(0, 0, 0, 0.05));
                  transform: scale(1.08);
                }
              }
            }
          }

          @media (max-width: 600px) {
            flex-wrap: wrap;
            gap: 6px;

            .thread-header-bar {
              width: 100%;
              align-items: flex-start;
              margin-top: 4px;

              .thread-meta-bar {
                width: 100%;
                justify-content: space-between;
              }

              .thread-actions-bar {
                margin-top: 2px;
              }
            }
          }
        }

        .email-msg {
          max-width: 400px;
          width: fit-content;
          margin-top: 15px;
        }

        .official-avatar {
          background: linear-gradient(135deg, #0284c7, #2563eb) !important;
          color: #ffffff !important;
        }

        .official-system-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: linear-gradient(135deg, rgba(2, 132, 199, 0.08), rgba(37, 99, 235, 0.08));
          border: 1px solid rgba(2, 132, 199, 0.25);
          border-radius: 10px;
          padding: 12px 16px;
          margin-top: 14px;
          gap: 16px;

          .banner-left {
            display: flex;
            align-items: center;
            gap: 12px;

            .banner-text {
              .banner-heading {
                display: flex;
                align-items: center;
                gap: 8px;
                font-size: 14px;
                font-weight: 700;
                color: var(--el-text-color-primary);

                .official-mini-tag {
                  background: linear-gradient(135deg, #0284c7, #2563eb);
                  border: none;
                  font-weight: 600;
                  border-radius: 4px;
                }
              }

              .banner-subtitle {
                font-size: 12px;
                color: var(--el-text-color-secondary);
                margin-top: 2px;
              }
            }
          }

          .banner-right {
            .expire-pill {
              font-size: 12px;
              border-radius: 6px;
            }
          }

          @media (max-width: 600px) {
            flex-direction: column;
            align-items: flex-start;
          }
        }

        .spam-alert-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: var(--el-color-warning-light-9);
          border: 1px solid var(--el-color-warning-light-5);
          border-radius: 8px;
          padding: 12px 16px;
          margin-top: 16px;
          gap: 16px;

          .spam-alert-content {
            display: flex;
            align-items: center;
            gap: 10px;
            color: var(--el-color-warning-dark-2);
            font-size: 13px;
            line-height: 1.4;
          }

          @media (max-width: 600px) {
            flex-direction: column;
            align-items: flex-start;
          }
        }
      }

      .msg-reactions-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 14px;
        padding-top: 10px;
        border-top: 1px dashed var(--border-subtle, #e2e8f0);

        .reaction-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 3px 10px;
          border-radius: 16px;
          background: var(--bg-elevated, #f1f5f9);
          border: 1px solid var(--border-subtle, #cbd5e1);
          font-size: 13px;
          cursor: pointer;
          user-select: none;
          transition: all 0.15s ease;

          &:hover {
            background: var(--bg-hover, #e2e8f0);
          }

          &.is-mine {
            background: rgba(2, 132, 199, 0.12);
            border-color: #0284c7;
            color: #0284c7;
            font-weight: 600;
          }

          .rb-emoji {
            font-size: 15px;
            line-height: 1;
          }

          .rb-count {
            font-size: 12px;
          }
        }
      }

      .source {
        white-space: nowrap;
        font-weight: bold;
        padding-right: 10px;
      }
    }

    /* Footer Actions Bar */
    .inline-reply {
      position: sticky;
      bottom: 0;
      z-index: 15;
      width: 100%;
      margin-top: 24px;
      padding: 16px 0 24px 0;
      display: flex;
      align-items: center;
      gap: 12px;
      background: var(--bg-surface, #ffffff);
      border-top: 1px solid transparent;
      box-shadow: none;
      box-sizing: border-box;
      transition: border-color 0.2s ease, box-shadow 0.2s ease, padding 0.2s ease;

      /* When floating over long content before reaching bottom */
      &.is-floating {
        width: calc(100% + 40px);
        margin-left: -20px;
        margin-right: -20px;
        padding: 12px 20px;
        border-top: 1px solid var(--border-subtle, #e2e8f0);
        box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.04);

        @media (max-width: 1023px) {
          width: calc(100% + 30px);
          margin-left: -15px;
          margin-right: -15px;
          padding: 10px 15px;
          gap: 8px;
        }
      }

      .footer-action-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 8px 18px;
        border: 1px solid var(--border-subtle, #cbd5e1);
        border-radius: 20px;
        font-size: 13.5px;
        font-weight: 500;
        color: var(--text-primary, #334155);
        background: var(--bg-surface, #ffffff);
        cursor: pointer;
        user-select: none;
        transition: all 0.15s ease;

        &:hover {
          background: var(--bg-hover, #f1f5f9);
          border-color: var(--text-muted, #94a3b8);
          color: var(--el-color-primary, #0284c7);
        }

        &:active {
          transform: scale(0.98);
        }
      }

      .footer-reaction-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 1px solid var(--border-subtle, #cbd5e1);
        background: var(--bg-surface, #ffffff);
        color: var(--text-secondary, #64748b);
        cursor: pointer;
        transition: all 0.15s ease;

        &:hover {
          background: var(--bg-hover, #f1f5f9);
          color: var(--text-primary, #1e293b);
        }
      }
    }
  }


.email-text {
  font-family: inherit;
  white-space: pre-wrap;
  word-break: break-word;
  margin: 0;
}

.bottom-distance {
  margin-bottom: 30px;
}

.mail-translate-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  background: var(--bg-elevated, #f8fafc);
  border: 1px solid var(--border-subtle, #e2e8f0);
  border-radius: 6px;
  padding: 6px 12px;
  margin-top: 12px;
  gap: 6px 12px;
  min-width: 0;
  font-size: 13px;

  .gtb-left {
    display: flex;
    align-items: center;
    gap: 6px 8px;
    flex-wrap: wrap;
    flex: 1 1 240px;
    min-width: 0;

    .gtb-icon {
      color: var(--el-color-primary, #0284c7);
      flex-shrink: 0;
    }

    .gtb-title {
      font-weight: 500;
      color: var(--text-primary, #1e293b);
      font-size: 12.5px;
    }

    .gtb-select {
      width: 135px;
      max-width: 100%;
    }
  }

  .gtb-right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin-left: auto;
    gap: 6px;

    .gtb-status-tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11.5px;
      font-weight: 500;
      color: var(--el-color-primary, #0284c7);
      background: var(--el-color-primary-light-9);
      padding: 2px 8px;
      border-radius: 10px;
    }

    .gtb-close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 28px;
      min-height: 28px;
      padding: 4px;
      border: 0;
      border-radius: 4px;
      background: transparent;
      cursor: pointer;
      color: var(--text-secondary, #64748b);
      &:hover {
        color: var(--text-primary, #0f172a);
      }
    }
  }

  .gtb-notice, .gtb-confirm, .gtb-error {
    flex: 1 0 100%;
    min-width: 0;
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
    color: var(--text-secondary, #64748b);
  }

  .gtb-notice a {
    margin-inline-start: 6px;
    color: var(--el-color-primary, #0284c7);
    text-decoration: underline;
  }

  .gtb-confirm {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
  }

  .gtb-ocr {
    display: inline-flex;
    align-items: flex-start;
    gap: 6px;
    flex: 1 1 240px;
    cursor: pointer;
    color: var(--text-primary, #1e293b);

    input {
      flex-shrink: 0;
      margin: 3px 0 0;
      accent-color: var(--el-color-primary, #0284c7);
    }

    small {
      color: var(--text-secondary, #64748b);
      font-size: 12px;
    }
  }

  .gtb-ocr-unavailable { font-size: 12px; }
  .gtb-error { color: var(--el-color-danger); }

  :deep(.el-button) {
    margin-left: 0;
    height: auto;
    min-height: 24px;
    white-space: normal;
  }

  :deep(.el-button > span) { overflow-wrap: anywhere; }

  button:focus-visible, input:focus-visible, a:focus-visible {
    outline: 2px solid var(--el-color-primary, #0284c7);
    outline-offset: 2px;
  }
}

.translated-box {
  margin-top: 16px;
  padding: 16px;
  background: var(--bg-surface, #ffffff);
  border: 1px solid var(--border-subtle, #e2e8f0);
  border-radius: 8px;
  margin-bottom: 20px;

  .translated-badge {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #0284c7;
    margin-bottom: 12px;
    padding-bottom: 8px;
    border-bottom: 1px dashed var(--border-subtle, #e2e8f0);
  }

  .translated-text {
    font-size: 14px;
    line-height: 1.7;
    color: var(--text-primary, #1e293b);
    white-space: pre-wrap;
    word-break: break-word;
  }
}

:deep(.mail-details-popover) {
  padding: 12px 14px !important;
  border-radius: 8px !important;
}

.mail-details-card {
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-primary, #1e293b);
  display: flex;
  flex-direction: column;
  gap: 6px;

  .detail-row {
    display: flex;
    align-items: baseline;
    gap: 8px;

    .dt-label {
      color: var(--text-muted, #64748b);
      width: 60px;
      flex-shrink: 0;
      text-align: right;
      font-size: 12.5px;
    }

    .dt-val {
      flex: 1;
      word-break: break-all;
      color: var(--text-primary, #0f172a);
      font-size: 13px;

      &.security-tls {
        display: flex;
        align-items: center;
        gap: 5px;
      }
    }
  }
}

.snooze-quick-menu, .label-quick-menu {
  display: flex;
  flex-direction: column;
  gap: 2px;

  .snooze-menu-title, .label-menu-title, .move-menu-title {
    font-size: 12px;
    font-weight: 600;
    color: var(--text-muted, #94a3b8);
    padding: 4px 8px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .snooze-menu-item, .label-menu-item, .move-menu-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 10px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 13px;
    color: var(--text-primary, #1e293b);
    transition: background 0.15s ease;

    &:hover {
      background: var(--bg-hover, rgba(0, 0, 0, 0.05));
    }

    .label-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .label-text {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

.raw-headers-modal-body {
  .raw-header-table {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 13px;
    .rht-row {
      display: flex;
      padding: 6px 10px;
      background: var(--el-fill-color-light);
      border-radius: 6px;
      .rht-key {
        width: 110px;
        font-weight: 600;
        color: var(--text-secondary);
        flex-shrink: 0;
      }
      .rht-val {
        color: var(--text-primary);
        word-break: break-all;
      }
    }
  }

  .raw-eml-pre {
    background: #0f172a;
    color: #e2e8f0;
    padding: 12px 16px;
    border-radius: 8px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
    line-height: 1.5;
    max-height: 400px;
    overflow-y: auto;
    white-space: pre-wrap;
    word-break: break-all;
  }
}

.contact-hover-card {
  padding: 6px;

  .card-head {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;

    .card-user-info {
      flex: 1;
      overflow: hidden;

      .card-name {
        font-size: 14px;
        font-weight: 600;
        color: var(--text-primary, #0f172a);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .card-email {
        font-size: 12px;
        color: var(--text-muted, #64748b);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top: 2px;
      }
    }
  }

  .card-actions {
    display: flex;
    align-items: center;
    gap: 8px;

    .btn-card-mail {
      flex: 1;
      font-weight: 500;
    }
  }
}

:deep(.emoji-reaction-popover) {
  padding: 8px !important;
  border-radius: 12px !important;
  width: 296px !important;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08) !important;
}

.reaction-picker-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  user-select: none;

  .reaction-category-tabs {
    display: flex;
    align-items: center;
    justify-content: space-around;
    padding-bottom: 6px;
    border-bottom: 1px solid var(--border-subtle, #e2e8f0);

    .cat-tab {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: 6px;
      cursor: pointer;
      color: var(--text-muted, #94a3b8);
      transition: all 0.15s ease;

      &:hover {
        background: var(--bg-hover, rgba(0, 0, 0, 0.05));
        color: var(--text-primary, #334155);
      }

      &.active {
        background: rgba(2, 132, 199, 0.1);
        color: #0284c7;
      }
    }
  }

  .reaction-picker-grid {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    gap: 3px;
    padding: 2px;
    max-height: 80px;
    overflow-y: hidden;

    .emoji-chip {
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      cursor: pointer;
      border-radius: 6px;
      transition: background 0.15s ease;

      &:hover {
        background: var(--bg-hover, rgba(0, 0, 0, 0.06));
      }
    }
  }
}

.report-dialog-desc {
  display: flex;
  align-items: center;
  font-size: 13px;
  color: var(--el-text-color-secondary);
  line-height: 1.5;
  background: var(--el-fill-color-light);
  padding: 10px 12px;
  border-radius: 6px;
}
.report-radio-group {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
</style>
