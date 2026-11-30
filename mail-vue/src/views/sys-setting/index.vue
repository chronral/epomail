<template>
  <div class="settings-container">
    <div class="loading" :class="firstLoading ? 'loading-show' : 'loading-hide'">
      <loading/>
    </div>
    <el-scrollbar class="scroll" v-if="!firstLoading">
      <div class="scroll-body">
        <div class="card-grid">
          <!-- Website Settings Card -->
          <div class="settings-card website-card">
            <div class="card-title">{{ $t('websiteSetting') }}</div>
            <div class="card-content">
              <div class="setting-item">
                <div><span>{{ $t('websiteReg') }}</span></div>
                <div>
                  <el-switch @change="(val) => changeField('register', val)" :before-change="beforeRegisterChange" :active-value="0" :inactive-value="1"
                             :model-value="legalRegistrationReady ? setting.register : 1" :aria-label="$t('websiteReg')"/>
                </div>
              </div>
              <div class="setting-item">
                <div>
                  <span>{{ $t('publicProfile') }}</span>
                  <el-tooltip effect="dark" :content="$t('publicProfileDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch @change="(val) => changeField('publicProfile', val)" :before-change="beforeChange" :active-value="1" :inactive-value="0"
                             v-model="setting.publicProfile"/>
                </div>
              </div>
              <div class="setting-item">
                <div>
                  <span>{{ $t('mailMode') }}</span>
                  <el-tooltip effect="dark" :content="mailModeCurrentTooltip">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward storage-item-right" style="gap: 8px;">
                  <el-tooltip effect="dark" :content="currentMailModeSecurityBadge.tooltip">
                    <el-tag size="small" :type="currentMailModeSecurityBadge.tagType" effect="light" class="hub-tag current-mode-badge" style="cursor: pointer;">
                      <Icon :icon="currentMailModeSecurityBadge.icon" width="13" height="13" style="margin-right: 4px; vertical-align: -1px;" />
                      {{ currentMailModeSecurityBadge.levelText }}
                    </el-tag>
                  </el-tooltip>
                  <el-select
                      @change="(val) => changeMailMode(val)"
                      :style="{ width: mailModeFixedSelectWidth, '--mail-mode-fs': mailModeFontSize }"
                      v-model="setting.allMailMode"
                      :placeholder="$t('select')"
                      size="small"
                      class="mail-mode-select"
                      popper-class="mail-mode-popper"
                  >
                    <el-option
                        v-for="item in mailModeOptions"
                        :key="item.value"
                        :label="item.label"
                        :value="item.value"
                    />
                  </el-select>
                </div>
              </div>
              <div class="setting-item">
                <div>
                  <span>{{ $t('totpSetting') }}</span>
                  <el-tooltip effect="dark" :content="totpTooltip">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch
                      @change="(val) => changeTotpSwitch(val)"
                      :disabled="isTotpLocked"
                      :active-value="1"
                      :inactive-value="0"
                      v-model="setting.totp"
                  />
                </div>
              </div>
              <div class="setting-item">
                <div><span>{{ $t('loginDomain') }}</span></div>
                <div>
                  <el-switch @change="(val) => changeField('loginDomain', val)" :before-change="beforeChange" :active-value="1" :inactive-value="0"
                             v-model="setting.loginDomain"/>
                </div>
              </div>
              <div class="setting-item">
                <div><span>{{ $t('regKey') }}</span></div>
                <div>
                  <el-select
                      @change="(val) => changeField('regKey', val)"
                      :style="{ width: regKeySelectWidth }"
                      class="reg-key-select"
                      v-model="setting.regKey"
                      :placeholder="$t('select')"
                      size="small"
                  >
                    <el-option
                        v-for="item in regKeyOptions"
                        :key="item.value"
                        :label="item.label"
                        :value="item.value"
                    />
                  </el-select>
                </div>
              </div>
              <div class="setting-item">
                <div><span>{{ $t('addAccount') }}</span></div>
                <div>
                  <el-switch @change="(val) => changeField('addEmail', val)" :before-change="beforeChange" :active-value="0" :inactive-value="1"
                             v-model="setting.addEmail"/>
                </div>
              </div>

              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('multiAccountEnabledLabel') }}</span>
                  <el-tooltip effect="dark" :content="$t('multiAccountEnabledDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch @change="(val) => changeField('multiAccountEnabled', val)" :before-change="beforeChange" :active-value="1" :inactive-value="0"
                             v-model="setting.multiAccountEnabled"/>
                </div>
              </div>

              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('emailPrefix') }}</span>
                  <el-tooltip effect="dark" :content="$t('emailPrefixDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <el-button class="opt-button" size="small" type="primary" @click="openEmailPrefix">
                    <Icon icon="fluent:settings-48-regular" width="18" height="18"/>
                  </el-button>
                </div>
              </div>
            </div>
          </div>

          <details class="settings-card legal-notice-card" :open="legalSettingsExpanded" @toggle="legalSettingsExpanded = $event.target.open">
            <summary class="card-title">
              <span>{{ $t('legalNotice.adminTitle') }}</span>
              <el-tag size="small" :type="legalRegistrationReady ? 'info' : 'warning'">
                {{ $t(legalRegistrationReady ? 'legalNotice.adminReady' : 'legalNotice.adminIncomplete') }}
              </el-tag>
            </summary>
            <div class="card-content">
              <p class="legal-settings-hint">{{ $t('legalNotice.adminIntro') }}</p>
              <el-form :model="legalSettingsForm" label-position="top" :disabled="settingLoading || !settingReady" @submit.prevent="saveLegalSettings">
                <div class="legal-form-grid">
                  <el-form-item v-for="field in legalSettingsFields" :key="field.key" :label="$t(`legalNotice.${field.label}`)" :required="field.required" :prop="field.key" :class="{ 'legal-field-wide': field.key === 'contactAddress' }">
                    <el-input v-model="legalSettingsForm[field.key]" :type="field.key === 'contactAddress' ? 'textarea' : 'text'" :maxlength="field.max" :rows="2" />
                    <p v-if="field.key === 'contactAddress'" class="legal-settings-hint">{{ $t('legalNotice.adminAddressHint') }}</p>
                  </el-form-item>
                </div>
                <p class="legal-settings-hint">{{ $t('legalNotice.adminRequiredHint') }}</p>
                <h3 class="legal-processing-title">{{ $t('legalNotice.adminProcessingTitle') }}</h3>
                <el-form-item :label="$t('legalNotice.adminNoticeUrl')">
                  <el-input v-model="legalSettingsForm.contentProcessing.noticeUrl" maxlength="2048" />
                  <p class="legal-settings-hint">{{ $t('legalNotice.adminNoticeHint') }}</p>
                </el-form-item>
                <div v-for="field in contentProcessingFields" :key="field.key" class="legal-processing-row">
                  <label :for="`legal-${field.key}`">{{ $t(`legalNotice.${field.label}`) }}<span v-if="field.unavailable" id="legal-public-fallback-unavailable" class="legal-settings-hint"> · {{ $t('legalNotice.adminPublicFallbackUnavailable') }}</span></label>
                  <el-switch :id="`legal-${field.key}`" :model-value="field.unavailable ? false : legalSettingsForm.contentProcessing[field.key]" :aria-label="$t(`legalNotice.${field.label}`)" :aria-describedby="field.unavailable ? 'legal-public-fallback-unavailable' : undefined" :disabled="field.unavailable || (!legalSettingsForm.contentProcessing[field.key] && !canEnableContentProcessing(legalSettingsForm.contentProcessing, field.key))" @change="value => changeContentProcessing(field.key, value)" />
                </div>
                <p class="legal-settings-hint">{{ $t('legalNotice.adminProcessingHint') }}</p>
                <p class="legal-settings-hint">{{ $t('legalNotice.adminTranslationHint') }}</p>
                <div class="legal-settings-actions">
                  <el-button type="primary" :loading="settingLoading" @click="saveLegalSettings">{{ $t('save') }}</el-button>
                </div>
              </el-form>
            </div>
          </details>

          <!-- Personalization Settings Card -->
          <div class="settings-card customization-card">
            <div class="card-title">
              {{ $t('customization') }}
            </div>
            <div class="card-content">
              <!-- UI Type Switcher Tab -->
              <div class="custom-ui-tabs">
                <div 
                  class="ui-tab-item" 
                  :class="{ active: activeUiTab === 'dynamic' }"
                  @click="activeUiTab = 'dynamic'"
                >
                  <Icon icon="fluent:sparkle-20-filled" width="16" height="16" />
                  <span>{{ $t('dynamicUi') }}</span>
                </div>
                <div 
                  class="ui-tab-item" 
                  :class="{ active: activeUiTab === 'static' }"
                  @click="activeUiTab = 'static'"
                >
                  <Icon icon="fluent:image-20-filled" width="16" height="16" />
                  <span>{{ $t('staticUi') }}</span>
                  <el-tooltip effect="dark" :content="$t('staticUiTip')" placement="top">
                    <Icon icon="fluent:question-circle-16-regular" width="14" height="14" style="margin-left: 4px; vertical-align: -1px;" />
                  </el-tooltip>
                </div>
              </div>

              <!-- Website Title (Common to both) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('websiteTitle') }}</span>
                  <el-tooltip effect="dark" :content="$t('websiteTitleTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="email-title">
                  <span>{{ setting.title }}</span>
                  <el-button class="opt-button" size="small" type="primary" @click="editTitleShow = true">
                    <Icon icon="lsicon:edit-outline" width="16" height="16"/>
                  </el-button>
                </div>
              </div>

              <!-- Dynamic UI Section -->
              <template v-if="activeUiTab === 'dynamic'">
                <div class="setting-item">
                  <div>
                    <span>{{ $t('authCustomization') }}</span>
                    <el-tooltip effect="dark" :content="$t('authI18nNoticeAuto')">
                      <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                    </el-tooltip>
                  </div>
                  <div class="forward">
                    <el-button class="opt-button" size="small" type="primary" @click="editAuthI18nShow = true">
                      <Icon icon="fluent:text-grammar-settings-20-regular" width="16" height="16"/>
                    </el-button>
                  </div>
                </div>
              </template>

              <!-- Static UI Section -->
              <template v-else>
                <div class="setting-item">
                  <div class="title-item">
                    <span>{{ $t('loginBoxOpacity') }}</span>
                    <el-tooltip effect="dark" :content="$t('loginBoxOpacityTooltip')">
                      <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                    </el-tooltip>
                  </div>
                  <div>
                    <el-input-number size="small" v-model="loginOpacity" @change="opacityChange" :precision="2"
                                     :step="0.01" :max="1" :min="0"/>
                  </div>
                </div>
                <div class="setting-item personalized">
                  <div>
                    <span>{{ $t('loginBackground') }}</span>
                    <el-tooltip effect="dark" :content="$t('loginBackgroundTooltip')">
                      <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                    </el-tooltip>
                  </div>
                  <div>
                    <el-image
                        class="background"
                        :src="cvtR2Url(setting.background)"
                        :preview-src-list="[cvtR2Url(setting.background)]"
                        show-progress
                        fit="cover"
                    >
                      <template #error>
                        <div class="error-image">
                          <Icon icon="ph:image" width="24" height="24"/>
                        </div>
                      </template>
                    </el-image>
                    <div class="background-btn">
                      <el-button class="opt-button" size="small" type="primary" @click="openSetBackground">
                        <Icon icon="lsicon:edit-outline" width="16" height="16"/>
                      </el-button>
                      <el-button class="opt-button" size="small" type="primary" @click="delBackground">
                        <Icon icon="material-symbols:delete-outline-rounded" width="16" height="16"/>
                      </el-button>
                    </div>
                  </div>
                </div>
              </template>
            </div>
          </div>

          <!-- Third-Party Auth & SSO Settings Card (第三方认证与单点登录管理 - 底层特性开关控制) -->
          <div v-if="ENABLE_OAUTH_INTEGRATION" class="settings-card oauth-sso-card">
            <div class="card-title">
              {{ $t('oauthAuthTitle') }}
              <el-tooltip effect="dark" :content="$t('oauthAuthDesc')">
                <Icon class="warning" icon="fe:warning" width="18" height="18"/>
              </el-tooltip>
            </div>
            <div class="card-content">
              <!-- Switch: 启用第三方登录 -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('oauthLoginSwitch') }}</span>
                  <el-tooltip effect="dark" :content="$t('oauthLoginSwitchDesc')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch
                    @change="(val) => handleOauthMasterSwitchChange(val)"
                    :active-value="1"
                    :inactive-value="0"
                    v-model="setting.oauthLoginEnabled"
                  />
                </div>
              </div>

              <!-- Providers Integration Items: 纯净单行 (图标 + 提供商名称 + 右对齐纯图标配置按钮) -->
              <div 
                v-for="provider in OAUTH_PROVIDERS_LIST" 
                :key="provider.key" 
                class="setting-item oauth-provider-row"
              >
                <div class="title-item">
                  <Icon :icon="provider.icon" width="17" height="17" class="provider-icon" />
                  <span>{{ provider.key === 'custom' ? getCustomOauthTitle() : provider.label }}</span>
                </div>
                <div class="forward">
                  <el-tooltip effect="dark" :content="$t('oauthConfigure')">
                    <el-button 
                      class="opt-button" 
                      size="small" 
                      type="primary" 
                      @click="openOauthProviderModal(provider.key)"
                    >
                      <Icon icon="fluent:settings-48-regular" width="18" height="18" />
                    </el-button>
                  </el-tooltip>
                </div>
              </div>
            </div>
          </div>

          <!-- Storage & Core Database Hub Card (存储与核心数据库管理) -->
          <div class="settings-card storage-db-card">
            <div class="card-title">
              {{ $t('storageAndDb') }}
              <el-tooltip effect="dark" :content="$t('storageAndDbDesc')">
                <Icon class="warning" icon="fe:warning" width="18" height="18"/>
              </el-tooltip>
            </div>
            <div class="card-content">
              <!-- Item 1: 对象存储运行状态 (Object Storage Engine) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('objectStorageTitle') }}</span>
                  <el-tooltip effect="dark" :content="$t('ossDesc')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward storage-item-right">
                  <template v-if="setting.bucket">
                    <el-tag size="small" type="success" effect="light" class="hub-tag">
                      <Icon icon="fluent:database-checkmark-20-filled" width="13" height="13" style="margin-right: 4px; vertical-align: -1px;" />
                      Backblaze B2 / S3
                    </el-tag>
                    <el-tag v-if="setting.customDomain" size="small" type="primary" effect="plain" class="hub-sub-tag">{{ $t('freeOutboundSpeedup') }}</el-tag>
                  </template>
                  <template v-else>
                    <el-tag size="small" type="info" effect="plain" class="hub-tag">
                      <Icon icon="fluent:shield-task-20-regular" width="13" height="13" style="margin-right: 4px; vertical-align: -1px;" />
                      {{ setting.hasR2 ? $t('fallbackToNative') : $t('fallbackToKv') }}
                    </el-tag>
                  </template>
                  <el-tooltip effect="dark" :content="$t('s3Configuration')">
                    <el-button class="opt-btn-inline opt-btn-s3" size="small" type="primary" @click="openAddS3">
                      <Icon icon="fluent:server-multiple-20-regular" width="15" height="15" />
                    </el-button>
                  </el-tooltip>
                </div>
              </div>

              <!-- Item 2: 数据库架构与分流状态 (Database Architecture) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('databaseArchTitle') }}</span>
                  <el-tooltip effect="dark" :content="setting.externalDbEnabled === 1 ? $t('dbModeExternalDesc') : (isDualDb ? $t('dbModeDualDesc') : $t('dbSingleDescTooltip'))">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward storage-item-right">
                  <template v-if="setting.externalDbEnabled === 1">
                    <el-tag size="small" type="warning" effect="light" class="hub-tag">
                      <Icon icon="fluent:plug-connected-16-filled" width="13" height="13" style="margin-right: 4px; vertical-align: -1px;" />
                      {{ $t('dbModeExternal') }}
                    </el-tag>
                  </template>
                  <template v-else-if="isDualDb">
                    <el-tag size="small" type="success" effect="light" class="hub-tag">
                      <Icon icon="fluent:split-horizontal-16-filled" width="13" height="13" style="margin-right: 4px; vertical-align: -1px;" />
                      {{ $t('dbModeDual') }}
                    </el-tag>
                  </template>
                  <template v-else>
                    <el-tag size="small" type="primary" effect="plain" class="hub-tag">
                      <Icon icon="fluent:database-16-filled" width="13" height="13" style="margin-right: 4px; vertical-align: -1px;" />
                      {{ $t('dbModeSingle') }}
                    </el-tag>
                  </template>
                  <el-tooltip effect="dark" :content="$t('dbInspectBtn')">
                    <el-button class="opt-btn-inline opt-btn-secondary opt-btn-inspect" size="small" type="default" @click="openDbDomainsDetail">
                      <Icon icon="fluent:database-search-20-regular" width="15" height="15" />
                    </el-button>
                  </el-tooltip>
                  <el-tooltip effect="dark" :content="$t('dbConfiguration')">
                    <el-button class="opt-btn-inline opt-btn-db" size="small" type="primary" @click="openDbConfig">
                      <Icon icon="fluent:database-arrow-right-20-regular" width="15" height="15" />
                    </el-button>
                  </el-tooltip>
                </div>
              </div>

              <!-- Item 3: 单文件附件上限 (MB) (Max Single Attachment Size - 面板显式展示，完全右对齐) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('maxAttachmentSize') }}</span>
                  <el-tooltip effect="dark" :content="$t('maxAttachmentSizeHint')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward storage-item-right">
                  <el-input-number 
                    size="small" 
                    :min="1" 
                    :max="500" 
                    :step="5" 
                    v-model="setting.attachmentMaxSizeMb" 
                    @change="(val) => changeField('attachmentMaxSizeMb', val)"
                    style="width: 110px;"
                  />
                  <span class="hub-unit-text">MB</span>
                </div>
              </div>

              <!-- Item 4: 邮件删除同步清理附件 (Cascade Delete - 完全右对齐) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('cascadeDeleteLabel') }}</span>
                  <el-tooltip effect="dark" :content="$t('cascadeDeleteAttachmentHint')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward storage-item-right">
                  <el-switch 
                    :active-value="1" 
                    :inactive-value="0" 
                    v-model="setting.attachmentCascadeDelete" 
                    @change="(val) => changeField('attachmentCascadeDelete', val)"
                  />
                </div>
              </div>

              <!-- Item 5: KV 边缘缓存运行状态与体检诊断 (KV Storage Layer & Health - 完全右对齐) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('kvLayerActive') }}</span>
                  <el-tooltip effect="dark" :content="$t('storageScanDesc')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward storage-item-right">
                  <el-tag size="small" type="success" effect="plain" class="hub-tag kv-tag">
                    <Icon icon="fluent:flash-checkmark-20-filled" width="13" height="13" style="margin-right: 4px; vertical-align: -1px; color: #eab308;" />
                    {{ $t('kvLayerStatusActive') }}
                  </el-tag>
                  <el-tooltip effect="dark" :content="$t('storageScanBtn')">
                    <el-button class="opt-btn-inline opt-btn-secondary opt-btn-scan" size="small" type="default" @click="openStorageScanDialog">
                      <Icon icon="fluent:scan-camera-16-regular" width="15" height="15" />
                    </el-button>
                  </el-tooltip>
                  <el-tooltip effect="dark" :content="$t('storageAndDbQuickTest')">
                    <el-button class="opt-btn-inline opt-btn-secondary opt-btn-test" size="small" type="default" :loading="testingStorageQuick" @click="handleQuickTestStorageAndDb">
                      <Icon icon="fluent:play-circle-16-regular" width="15" height="15" />
                    </el-button>
                  </el-tooltip>
                </div>
              </div>
            </div>
          </div>

          <div class="settings-card">
            <div class="card-title">{{ $t('emailPush') }}</div>
            <div class="card-content">
              <div class="setting-item" :class="{ 'item-disabled': Number(setting.allMailMode) === 2 }">
                <div class="title-item">
                  <span>{{ $t('tgBot') }}</span>
                  <el-tooltip effect="dark" :content="tgBotCurrentTooltip">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <span>{{ Number(setting.allMailMode) === 2 ? $t('disabled') : (setting.tgBotStatus === 0 ? $t('enabled') : $t('disabled')) }}</span>
                  <el-button class="opt-button" size="small" type="primary" @click="openTgSetting">
                    <Icon icon="fluent:settings-48-regular" width="18" height="18"/>
                  </el-button>
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('otherEmail') }}</span>
                  <el-tooltip effect="dark" :content="thirdEmailTooltip">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <span>{{ setting.forwardStatus === 0 ? $t('enabled') : $t('disabled') }}</span>
                  <el-button class="opt-button" size="small" type="primary" @click="openThirdEmailSetting">
                    <Icon icon="fluent:settings-48-regular" width="18" height="18"/>
                  </el-button>
                </div>
              </div>
              <div class="setting-item" :class="{ 'item-disabled': Number(setting.allMailMode) === 2 }">
                <div class="title-item">
                  <span>{{ $t('forwardingRules') }}</span>
                  <el-tooltip effect="dark" :content="forwardRulesTooltip">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <span>{{ Number(setting.allMailMode) === 2 ? $t('disabled') : (setting.ruleType === 0 ? $t('forwardAll') : $t('rules')) }}</span>
                  <el-button class="opt-button" size="small" type="primary" :disabled="Number(setting.allMailMode) === 2" @click="openForwardRules">
                    <Icon icon="fluent:settings-48-regular" width="18" height="18"/>
                  </el-button>
                </div>
              </div>
            </div>
          </div>

          <!-- AI Engine & Large Language Model Hub Card (AI 智能引擎与大模型接入) -->
          <div class="settings-card ai-hub-card">
            <div class="card-title">
              {{ $t('aiHubTitle') }}
              <el-tooltip effect="dark" :content="$t('aiHubTooltip')">
                <Icon class="warning" icon="fe:warning" width="18" height="18"/>
              </el-tooltip>
            </div>
            <div class="card-content">
              <!-- Item 1: 大模型 API 接入与配置 (整合为 1 个专用操作选单，展示状态与配置按钮) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('aiProviderTitle') }}</span>
                  <el-tooltip effect="dark" :content="$t('aiProviderHint')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward storage-item-right ai-api-ctrl-right">
                  <template v-if="setting.aiApiKey">
                    <el-tag size="small" type="success" effect="light" class="hub-tag">
                      <Icon icon="fluent:plug-connected-16-filled" width="13" height="13" style="margin-right: 4px; vertical-align: -1px;" />
                      {{ $t('aiCustom') }}: {{ setting.aiModel || 'OpenAI' }}
                    </el-tag>
                  </template>
                  <template v-else>
                    <el-tag size="small" type="info" effect="plain" class="hub-tag">
                      <Icon icon="fluent:sparkle-16-filled" width="13" height="13" style="margin-right: 4px; vertical-align: -1px;" />
                      {{ $t('aiCfMode') }}
                    </el-tag>
                  </template>

                  <!-- 快捷连通性测试按钮兼容测试用例: .ai-hub-card .forward .el-button:not(.opt-button) -->
                  <el-tooltip effect="dark" :content="$t('aiConnectionTest')">
                    <el-button class="opt-btn-inline opt-btn-secondary opt-btn-test-ai" size="small" type="default" :loading="testingAiInHub" @click="testAiConnectionInHub">
                      <Icon icon="fluent:flash-checkmark-24-filled" width="14" height="14" style="color: var(--accent-primary);" />
                    </el-button>
                  </el-tooltip>

                  <!-- 整合的配置 API 选单按钮: .opt-button (28x28px 与相邻卡片完全一致) -->
                  <el-tooltip effect="dark" :content="$t('aiHubConfigTitle')">
                    <el-button class="opt-btn-inline opt-button" size="small" type="primary" @click="openAiHubDialog">
                      <Icon icon="fluent:settings-48-regular" width="15" height="15" />
                    </el-button>
                  </el-tooltip>
                </div>
              </div>

              <!-- Item 2: AI 智能增强与翻译功能总开关 (可以关闭) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('aiEnabledLabel') }}</span>
                  <el-tooltip effect="dark" :content="$t('aiEnabledHint')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <el-switch 
                    :active-value="1" 
                    :inactive-value="0" 
                    v-model="setting.aiEnabled" 
                    @change="(val) => changeField('aiEnabled', val)"
                  />
                </div>
              </div>

              <!-- Item 3: 单用户每日调用次数限制 (限制次数，0 表示不限) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('aiDailyQuotaLabel') }}</span>
                  <el-tooltip effect="dark" :content="$t('aiDailyQuotaHint')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward ai-input-ctrl">
                  <el-input-number 
                    size="small" 
                    :min="0" 
                    :max="5000" 
                    :step="10" 
                    :disabled="setting.aiEnabled === 0"
                    v-model="setting.aiDailyQuota" 
                    @change="(val) => changeField('aiDailyQuota', val)"
                    style="width: 110px;"
                  />
                  <span class="hub-unit-text">{{ $t('timesPerDay') }}</span>
                </div>
              </div>

              <!-- Item 4: 请求速率并发限制 (RPM / 次/分钟) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('aiRateLimitRpmLabel') }}</span>
                  <el-tooltip effect="dark" :content="$t('aiRateLimitRpmHint')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward ai-input-ctrl">
                  <el-input-number 
                    size="small" 
                    :min="1" 
                    :max="120" 
                    :step="5" 
                    :disabled="setting.aiEnabled === 0"
                    v-model="setting.aiRateLimitRpm" 
                    @change="(val) => changeField('aiRateLimitRpm', val)"
                    style="width: 110px;"
                  />
                  <span class="hub-unit-text">{{ $t('timesPerMinute') }}</span>
                </div>
              </div>

              <!-- Item 5: 单次最大生成 Token 上限 (Max Tokens) -->
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('aiMaxTokensLabel') }}</span>
                  <el-tooltip effect="dark" :content="$t('aiMaxTokensHint')">
                    <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                  </el-tooltip>
                </div>
                <div class="forward ai-input-ctrl">
                  <el-input-number 
                    size="small" 
                    :min="128" 
                    :max="8192" 
                    :step="256" 
                    :disabled="setting.aiEnabled === 0"
                    v-model="setting.aiMaxTokens" 
                    @change="(val) => changeField('aiMaxTokens', val)"
                    style="width: 110px;"
                  />
                  <span class="hub-unit-text">Tokens</span>
                </div>
              </div>
            </div>
          </div>

          <!-- User Data & Capabilities Control Card (用户资料控制) -->
          <div class="settings-card user-data-control-card">
            <div class="card-title">
              {{ $t('userDataControl') }}
              <el-tooltip effect="dark" :content="$t('userDataControlTooltip')">
                <Icon class="warning" icon="fe:warning" width="18" height="18"/>
              </el-tooltip>
            </div>
            <div class="card-content">
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('userTgPushSetting') }}</span>
                  <el-tooltip effect="dark" :content="$t('userTgPushSettingTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch 
                    @change="(val) => changeField('userTgForward', val)" 
                    :active-value="1" 
                    :inactive-value="0"
                    v-model="setting.userTgForward"
                  />
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('userEmailForwardSetting') }}</span>
                  <el-tooltip effect="dark" :content="$t('userEmailForwardSettingTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch 
                    @change="(val) => changeField('userEmailForward', val)" 
                    :active-value="1" 
                    :inactive-value="0"
                    v-model="setting.userEmailForward"
                  />
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('userApiSupportSetting') }}</span>
                  <el-tooltip effect="dark" :content="$t('userApiSupportSettingTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch 
                    @change="(val) => changeField('userApiSupport', val)" 
                    :active-value="1" 
                    :inactive-value="0"
                    v-model="setting.userApiSupport"
                    :disabled="setting.patIssuanceAvailable !== true"
                  />
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('userByoStorageSetting') }}</span>
                  <el-tooltip effect="dark" :content="$t('userByoStorageSettingTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch 
                    @change="(val) => changeField('userByoStorage', val)" 
                    :active-value="1" 
                    :inactive-value="0"
                    v-model="setting.userByoStorage"
                  />
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('defaultStorageQuotaSetting') }}</span>
                  <el-tooltip effect="dark" :content="$t('defaultStorageQuotaSettingTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <el-input-number 
                    size="small" 
                    :min="0" 
                    :max="102400" 
                    :step="100" 
                    v-model="setting.defaultStorageQuotaMb" 
                    @change="(val) => changeField('defaultStorageQuotaMb', val)"
                    style="width: 110px;"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Turnstile Verification Card -->
          <div class="settings-card">
            <div class="card-title">
              {{ $t('turnstileSetting') }}
              <el-tooltip effect="dark" :content="$t('turnstileCardTooltip')">
                <Icon class="warning" icon="fe:warning" width="18" height="18"/>
              </el-tooltip>
            </div>
            <div class="card-content">
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('signUpVerification') }}</span>
                  <el-tooltip effect="dark" :content="signUpVerificationCurrentTooltip">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <el-button class="opt-button" size="small" type="primary" @click="openRegVerifyCount">
                    <Icon icon="fluent:settings-48-regular" width="18" height="18"/>
                  </el-button>
                  <el-select
                      @change="change"
                      :style="{ width: verificationSelectWidth }"
                      v-model="setting.registerVerify"
                      :placeholder="$t('select')"
                      class="bot-verify-select"
                  >
                    <el-option key="1" :value="0" :label="$t('enable')"/>
                    <el-option key="1" :value="1" :label="$t('disable')"/>
                    <el-option key="1" :value="2" :label="$t('rulesVerify')"/>
                  </el-select>
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('addEmailVerification') }}</span>
                  <el-tooltip effect="dark" :content="addEmailVerificationCurrentTooltip">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <el-button class="opt-button" size="small" type="primary" @click="openAddVerifyCount">
                    <Icon icon="fluent:settings-48-regular" width="18" height="18"/>
                  </el-button>
                  <el-select
                      @change="change"
                      :style="{ width: verificationSelectWidth }"
                      v-model="setting.addEmailVerify"
                      :placeholder="$t('select')"
                      class="bot-verify-select"
                  >
                    <el-option key="1" :value="0" :label="$t('enable')"/>
                    <el-option key="1" :value="1" :label="$t('disable')"/>
                    <el-option key="1" :value="2" :label="$t('rulesVerify')"/>
                  </el-select>
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('turnstileSiteKey') }}</span>
                  <el-tooltip effect="dark" :content="$t('turnstileKeyTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="bot-verify">
                  <span>{{ setting.siteKey }}</span>
                  <el-button class="opt-button" size="small" type="primary" @click="turnstileShow = true">
                    <Icon icon="lsicon:edit-outline" width="16" height="16"/>
                  </el-button>
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('turnstileSecretKey') }}</span>
                  <el-tooltip effect="dark" :content="$t('turnstileKeyTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="bot-verify">
                  <span> {{ setting.secretKey }} </span>
                  <el-button class="opt-button" size="small" type="primary" @click="turnstileShow = true">
                    <Icon icon="lsicon:edit-outline" width="16" height="16"/>
                  </el-button>
                </div>
              </div>
            </div>
          </div>

          <div class="settings-card">
            <div class="card-title">{{ $t('noticeTitle') }}</div>
            <div class="card-content">
              <div class="setting-item">
                <div>
                  <span>{{ $t('noticePopup') }}</span>
                  <el-tooltip effect="dark" :content="$t('noticePopupDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <span>{{ setting.notice === 0 ? $t('enabled') : $t('disabled') }}</span>
                  <el-button class="opt-button" size="small" type="primary" @click="openNoticePopupSetting">
                    <Icon icon="fluent:settings-48-regular" width="18" height="18"/>
                  </el-button>
                </div>
              </div>
              <div class="setting-item">
                <div><span>{{ $t('popUp') }}</span></div>
                <div class="forward">
                  <el-button class="opt-button" size="small" type="primary" @click="openNoticePopup">
                    <Icon icon="mynaui:click-solid" width="18" height="18"/>
                  </el-button>
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('welcomeEmail') }}</span>
                  <el-tooltip effect="dark" :content="$t('welcomeEmailTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <span>{{ setting.welcomeAutoSend === 1 ? $t('enabled') : $t('disabled') }}</span>
                  <el-button class="opt-button" size="small" type="primary" :title="$t('welcomeEmailTitle')" @click="openWelcomeEmailSetting">
                    <Icon icon="hugeicons:quill-write-01" width="18" height="18"/>
                  </el-button>
                </div>
              </div>
              <div class="setting-item">
                <div class="title-item">
                  <span>{{ $t('globalEmailTitle') }}</span>
                  <el-tooltip effect="dark" :content="$t('globalEmailTooltip')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div class="forward">
                  <span>{{ $t('globalEmailAction') }}</span>
                  <el-button class="opt-button" size="small" type="primary" :title="$t('globalEmailSendTitle')" @click="openGlobalEmailDialog">
                    <Icon icon="fluent:megaphone-loud-24-regular" width="18" height="18"/>
                  </el-button>
                </div>
              </div>
            </div>
          </div>


          <!-- Audit & Risk Control Policy Card -->
          <div class="settings-card audit-policy-card">
            <div class="card-title">{{ $t('auditReport') }}</div>
            <div class="card-content">
              <div class="setting-item">
                <div>
                  <span>{{ $t('auditLogEnabled') }}</span>
                  <el-tooltip effect="dark" :content="$t('auditLogEnabledDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch
                    v-model="setting.auditLogEnabled"
                    :active-value="1"
                    :inactive-value="0"
                    @change="(val) => changeField('auditLogEnabled', val)"
                  />
                </div>
              </div>

              <div class="setting-item">
                <div>
                  <span>{{ $t('auditMaxIpLimit') }}</span>
                  <el-tooltip effect="dark" :content="$t('auditMaxIpLimitDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-input-number
                    v-model="setting.auditMaxIpPerAccount"
                    :min="1"
                    :max="20"
                    size="small"
                    @change="(val) => changeField('auditMaxIpPerAccount', val)"
                  />
                </div>
              </div>

              <div class="setting-item">
                <div>
                  <span>{{ $t('auditMaxDeviceLimit') }}</span>
                  <el-tooltip effect="dark" :content="$t('auditMaxDeviceLimitDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-input-number
                    v-model="setting.auditMaxDevicePerAccount"
                    :min="1"
                    :max="20"
                    size="small"
                    @change="(val) => changeField('auditMaxDevicePerAccount', val)"
                  />
                </div>
              </div>

              <div class="setting-item">
                <div>
                  <span>{{ $t('auditAutoCleanOldest') }}</span>
                  <el-tooltip effect="dark" :content="$t('auditAutoCleanOldestDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch
                    v-model="setting.auditAutoCleanOldest"
                    :active-value="1"
                    :inactive-value="0"
                    @change="(val) => changeField('auditAutoCleanOldest', val)"
                  />
                </div>
              </div>

              <div class="setting-item">
                <div>
                  <span>{{ $t('auditPrioritizeNonCriticalClean') }}</span>
                  <el-tooltip effect="dark" :content="$t('auditPrioritizeNonCriticalCleanDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-switch
                    v-model="setting.auditPrioritizeNonCriticalClean"
                    :active-value="1"
                    :inactive-value="0"
                    @change="(val) => changeField('auditPrioritizeNonCriticalClean', val)"
                  />
                </div>
              </div>

              <div class="setting-item">
                <div>
                  <span>{{ $t('auditCriticalQuota') }}</span>
                  <el-tooltip effect="dark" :content="$t('auditCriticalQuotaDesc')">
                    <Icon class="warning" icon="fe:warning" width="18" height="18"/>
                  </el-tooltip>
                </div>
                <div>
                  <el-input-number
                    v-model="setting.auditCriticalQuota"
                    :min="1"
                    :max="10"
                    size="small"
                    @change="(val) => changeField('auditCriticalQuota', val)"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="settings-card about">
            <div class="card-title">{{ $t('about') }}</div>
            <div class="card-content">
              <div class="concerning-item">
                <span>{{ $t('version') }} :</span>
                <el-badge is-dot :hidden="!hasUpdate">
                  <el-button @click="jump(getOfficialLink('releases', settingStore))">
                    {{ currentVersion }}
                    <template #icon>
                      <Icon icon="qlementine-icons:version-control-16" style="font-size: 20px" color="#1890FF"/>
                    </template>
                  </el-button>
                </el-badge>
              </div>
              <div class="concerning-item">
                <span>{{ $t('community') }} : </span>
                <div class="community">
                  <el-button @click="jump(getOfficialLink('github', settingStore))">
                    Github
                    <template #icon>
                      <Icon icon="codicon:github-inverted" width="22" height="22"/>
                    </template>
                  </el-button>
                  <el-button @click="jump(getOfficialLink('telegram', settingStore))">
                    Telegram
                    <template #icon>
                      <Icon icon="logos:telegram" width="30" height="30"/>
                    </template>
                  </el-button>
                </div>
              </div>
              <div class="concerning-item">
                <span>{{ $t('support') }} : </span>
                <el-button @click="jump(getOfficialLink('support', settingStore))">
                  {{ t('supportDesc') }}
                  <template #icon>
                    <Icon color="#79D6B5" icon="simple-icons:buymeacoffee" width="20" height="20"/>
                  </template>
                </el-button>
              </div>
              <div class="concerning-item">
                <span>{{ $t('help') }} : </span>
                <el-button @click="jump(getOfficialLink('docs', settingStore))">
                  {{ t('document') }}
                  <template #icon>
                    <Icon color="#79D6B5" icon="fluent-color:document-32" width="18" height="18"/>
                  </template>
                </el-button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Dialogs remain the same -->
      <el-dialog v-model="editTitleShow" :title="$t('changeTitle')" width="340" @closed="editTitle = setting.title">
        <form>
          <el-input type="text" :placeholder="$t('websiteTitle')" v-model="editTitle"/>
          <el-button type="primary" :loading="settingLoading" @click="saveTitle">{{ $t('save') }}</el-button>
        </form>
      </el-dialog>

      <el-dialog 
        v-model="editAuthI18nShow" 
        :title="$t('authCustomization')" 
        width="860px" 
        top="5vh"
        class="auth-prompt-dialog"
        @open="resetAuthI18nForm"
      >
        <div class="auth-prompt-container">
          <!-- Color Identifier & Scenario Object Step Hierarchy -->
          <div class="step-selection-section">
            <!-- Step 1: Color Identifier -->
            <div class="selection-row">
              <div class="selection-label">
                <span class="step-num">1</span>
                <span>{{ $t('colorCategory') }}</span>
              </div>
              <div class="color-badge-group">
                <div 
                  class="color-badge-item green" 
                  :class="{ active: alertColorTab === 'green' }"
                  @click="onSelectColor('green')"
                >
                  <span class="dot green"></span>
                  <span>{{ $t('greenColorName') }}</span>
                </div>
                <div 
                  class="color-badge-item yellow" 
                  :class="{ active: alertColorTab === 'yellow' }"
                  @click="onSelectColor('yellow')"
                >
                  <span class="dot yellow"></span>
                  <span>{{ $t('yellowColorName') }}</span>
                </div>
                <div 
                  class="color-badge-item red" 
                  :class="{ active: alertColorTab === 'red' }"
                  @click="onSelectColor('red')"
                >
                  <span class="dot red"></span>
                  <span>{{ $t('redColorName') }}</span>
                </div>
              </div>
            </div>

            <!-- Step 2: Target Scenario Object -->
            <div class="selection-row mt-2">
              <div class="selection-label">
                <span class="step-num">2</span>
                <span>{{ $t('targetScenario') }}</span>
              </div>
              <div class="scenario-pill-group">
                <template v-if="alertColorTab === 'green'">
                  <div 
                    class="scenario-pill" 
                    :class="{ active: selectedScenario === 'loginSuccess' }"
                    @click="selectedScenario = 'loginSuccess'"
                  >
                    {{ $t('loginSuccess') }}
                  </div>
                  <div 
                    class="scenario-pill" 
                    :class="{ active: selectedScenario === 'registerSuccess' }"
                    @click="selectedScenario = 'registerSuccess'"
                  >
                    {{ $t('registerSuccess') }}
                  </div>
                </template>

                <template v-if="alertColorTab === 'yellow'">
                  <div 
                    class="scenario-pill" 
                    :class="{ active: selectedScenario === 'invalidCredentials' }"
                    @click="selectedScenario = 'invalidCredentials'"
                  >
                    {{ $t('invalidCredentials') }}
                  </div>
                  <div 
                    class="scenario-pill" 
                    :class="{ active: selectedScenario === 'passwordMismatch' }"
                    @click="selectedScenario = 'passwordMismatch'"
                  >
                    {{ $t('passwordMismatch') }}
                  </div>
                  <div 
                    class="scenario-pill" 
                    :class="{ active: selectedScenario === 'noLandingNodes' }"
                    @click="selectedScenario = 'noLandingNodes'"
                  >
                    {{ $t('noLandingNodes') }}
                  </div>
                </template>

                <template v-if="alertColorTab === 'red'">
                  <div 
                    class="scenario-pill" 
                    :class="{ active: selectedScenario === 'noNewNodes' }"
                    @click="selectedScenario = 'noNewNodes'"
                  >
                    {{ $t('noNewNodes') }}
                  </div>
                </template>
              </div>
            </div>
          </div>

          <!-- Position & Duration Parameter Row -->
          <div class="prompt-param-row">
            <el-select v-model="authI18nForm[currentEditingLang].alertPosition">
              <template #prefix>
                <span style="margin-right: 8px">{{ $t('alertPosition') }}</span>
              </template>
              <el-option key="top-right" :label="t('topRight')" value="top-right"/>
              <el-option key="top-left" :label="t('topLeft')" value="top-left"/>
              <el-option key="bottom-right" :label="t('bottomRight')" value="bottom-right"/>
              <el-option key="bottom-left" :label="t('bottomLeft')" value="bottom-left"/>
            </el-select>

            <el-input-number v-model="authI18nForm[currentEditingLang].alertOffset" :min="10" :max="200">
              <template #prefix>
                {{ $t('alertOffset') }}
              </template>
              <template #suffix>
                px
              </template>
            </el-input-number>

            <el-input-number v-model="authI18nForm[currentEditingLang].alertDuration" :min="1000" :max="20000" :step="500">
              <template #prefix>
                {{ $t('alertDuration') }}
              </template>
              <template #suffix>
                ms
              </template>
            </el-input-number>
          </div>

          <!-- Prompt Text Input -->
          <div class="prompt-input-row">
            <div class="field-label-wrap">
              <span class="field-label-text">{{ $t('promptContent') }}</span>
            </div>
            <el-input 
              v-model="authI18nForm[currentEditingLang][selectedScenario]" 
              :placeholder="getScenarioPlaceholder()"
              clearable
            />
          </div>

          <!-- Large Atmosphere & Toast Preview Stage (Auto Dark/Light matching uiStore.dark) -->
          <div class="prompt-preview-container">
            <div class="preview-toolbar">
              <div class="preview-title">
                <Icon icon="solar:eye-bold-duotone" width="16" />
                <span>{{ $t('previewEffect') }}</span>
              </div>
            </div>

            <!-- Atmosphere Stage Box -->
            <div class="prompt-atmosphere-stage" :class="uiStore.dark ? 'dark' : 'light'">
              <!-- Green Mode Preview -->
              <div v-if="alertColorTab === 'green'" class="atmosphere-canvas green-mode">
                <div class="preview-toast-item toast-green" :style="getPreviewToastStyle()">
                  <Icon icon="lucide:check" width="18" />
                  <span>{{ getPreviewToastText() }}</span>
                </div>
              </div>

              <!-- Yellow Mode Preview -->
              <div v-if="alertColorTab === 'yellow'" class="atmosphere-canvas yellow-mode">
                <div class="hud-corner-bracket top-left"></div>
                <div class="hud-corner-bracket top-right"></div>
                <div class="hud-corner-bracket bottom-left"></div>
                <div class="hud-corner-bracket bottom-right"></div>
                <div class="preview-toast-item toast-yellow" :style="getPreviewToastStyle()">
                  <Icon icon="lucide:alert-circle" width="18" />
                  <span>{{ getPreviewToastText() }}</span>
                </div>
              </div>

              <!-- Red Mode Preview -->
              <div v-if="alertColorTab === 'red'" class="atmosphere-canvas red-mode">
                <div class="hazard-stripe-bar top"></div>
                <div class="hazard-stripe-bar bottom"></div>
                <div class="hud-corner-bracket red top-left"></div>
                <div class="hud-corner-bracket red top-right"></div>
                <div class="hud-corner-bracket red bottom-left"></div>
                <div class="hud-corner-bracket red bottom-right"></div>
                <div class="center-warning-banner">{{ $t('warning') }}</div>
                <div class="preview-toast-item toast-red" :style="getPreviewToastStyle()">
                  <Icon icon="lucide:alert-triangle" width="18" />
                  <span>{{ getPreviewToastText() }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <template #footer>
          <div class="dialog-footer-split">
            <div class="footer-left">
              <el-tooltip :content="$t('syncToOtherLangTooltip')" placement="top">
                <el-button size="small" type="primary" plain @click="syncCurrentLangToOther">
                  <Icon icon="fluent:arrow-sync-20-regular" width="14" class="mr-1" />
                  {{ $t('syncToOtherLang') }}
                </el-button>
              </el-tooltip>
            </div>
            <div class="footer-right">
              <el-button @click="editAuthI18nShow = false">{{ $t('cancel') }}</el-button>
              <el-button type="primary" :loading="settingLoading" @click="saveAuthI18n">{{ $t('save') }}</el-button>
            </div>
          </div>
        </template>
      </el-dialog>
      <el-dialog v-model="r2DomainShow" :title="$t('addOsDomain')" width="340"
                 @closed="r2DomainInput = setting.r2Domain">
        <form>
          <el-input type="text" :placeholder="$t('domainDesc')" v-model="r2DomainInput"/>
          <el-button type="primary" :loading="settingLoading" @click="saveR2domain">{{ $t('save') }}</el-button>
        </form>
      </el-dialog>
      <el-dialog v-model="turnstileShow" :title="$t('addTurnstileSecret')" width="340"
                 @closed="turnstileForm.secretKey = '';turnstileForm.siteKey = ''">
        <form>
          <el-input type="text" :placeholder="$t('turnstileSiteKey')" v-model="turnstileForm.siteKey"/>
          <el-input type="text" style="margin-top: 15px" :placeholder="$t('turnstileSecretKey')" v-model="turnstileForm.secretKey"/>
          <el-button type="primary" :loading="settingLoading" @click="saveTurnstileKey">{{ $t('save') }}</el-button>
        </form>
      </el-dialog>
      <el-dialog
          v-model="showSetBackground"
          class="cut-dialog"
          @closed="closedSetBackground"
      >
        <template #header>
          <span style="font-size: 18px">
            {{ $t('backgroundTitle') }}
            <el-tooltip>
              <template #content>
                <span>{{ $t('backgroundWarning') }}</span>
              </template>
              <Icon class="title-icon  warning" icon="fe:warning" width="18" height="18"/>
            </el-tooltip>
          </span>
        </template>
        <el-input :placeholder="$t('backgroundUrlDesc')" v-model="backgroundUrl" v-if="!localUpShow"
                  class="background-url"/>
        <el-image
            v-if="localUpShow"
            :preview-src-list="[backgroundImage]"
            show-progress
            class="cropper"
            fit="cover"
            :src="backgroundImage"
        ></el-image>
        <div class="cut-button">
          <el-button type="primary" link @click="openCut" v-if="!localUpShow">
            {{ $t('localUpload') }}
          </el-button>
          <el-button type="primary" link @click="localUpShow = false" v-if="localUpShow">
            {{ $t('imageLink') }}
          </el-button>
          <el-button type="primary" :loading="settingLoading" @click="saveBackground">{{ $t('save') }}</el-button>
        </div>
      </el-dialog>
      <el-dialog
          v-model="tgSettingShow"
          class="forward-dialog sys-tg-dialog"
          width="500px"
          destroy-on-close
      >
        <template #header>
          <div class="forward-head">
            <span class="forward-set-title">{{ $t('tgBot') }}</span>
            <el-tooltip effect="dark" :content="$t('tgBotDesc')">
              <Icon class="warning" icon="fe:warning" width="18" height="18"/>
            </el-tooltip>
          </div>
        </template>
        <div class="forward-set-body">
          <div class="admin-notice-callout">
            <Icon icon="fluent:bot-20-filled" width="20" height="20" class="notice-icon" />
            <div class="notice-body">
              <div class="notice-title">{{ $t('sysTgBotAdminOnly') }}</div>
              <div class="notice-text">
                {{ $t('sysTgBotRulesDesc') }}<br/>
                • <b>{{ $t('modeAllDescItem') }}</b>；<br/>
                • <b>{{ $t('modePrivacyDescItem') }}</b>；<br/>
                • <b>{{ $t('modeEncryptedDescItem') }}</b>。<br/>
                <i>{{ $t('sysTgBotUserTip') }}</i>
              </div>
            </div>
          </div>

          <div class="dialog-field">
            <div class="d-label-row">
              <span class="d-label">{{ $t('tgBotToken') || 'Bot Token' }} <span style="color: var(--el-color-danger)">*</span></span>
              <el-button 
                v-if="Number(setting.allMailMode) !== 2"
                size="small" 
                class="opt-button test-tg-btn" 
                type="default"
                :loading="testingTg" 
                :disabled="(!tgBotToken && !setting.tgBotToken) || !tgChatId?.length"
                @click="handleTestAdminTelegram"
                :title="$t('tgTestSend')"
              >
                <Icon icon="fluent:send-20-regular" width="14" height="14" style="margin-right: 3px;" />
                <span>{{ $t('tgTestSend') }}</span>
              </el-button>
            </div>
            <el-input 
              v-model="tgBotToken" 
              type="password" 
              show-password 
              :disabled="Number(setting.allMailMode) === 2" 
              :placeholder="setting.tgBotToken || $t('tgBotTokenPlaceholder')" 
              clearable 
            />
          </div>

          <div class="dialog-field">
            <div class="d-label-row">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span class="d-label">{{ $t('tgChatId') || 'Chat ID' }} <span style="color: var(--el-color-danger)">*</span></span>
                <el-tooltip effect="dark" :content="$t('supportMultipleChatIds')" placement="top">
                  <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                </el-tooltip>
              </div>
            </div>
            <el-input-tag 
              v-model="tgChatId" 
              :disabled="Number(setting.allMailMode) === 2" 
              tag-type="primary" 
              :placeholder="$t('toBotTokenDesc')" 
              @add-tag="addChatTag"
            />
          </div>

          <div class="dialog-field">
            <div class="d-label-row">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span class="d-label">{{ $t('customDomain') }}</span>
                <el-tooltip effect="dark" :content="$t('tgProxyEmptyHint')" placement="top">
                  <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                </el-tooltip>
              </div>
            </div>
            <el-input 
              v-model="customDomain" 
              :disabled="Number(setting.allMailMode) === 2" 
              :placeholder="$t('tgProxyPlaceholder')" 
              clearable 
            />
          </div>

          <div class="dialog-field" style="margin-top: 2px;">
            <span class="d-label">{{ $t('tgFieldPrefsLabel') }}</span>
            <div class="tg-options-grid">
              <div class="tg-opt-item">
                <span class="opt-label">{{ t('from') }} ({{ $t('tgFieldSender') }})</span>
                <el-select :disabled="Number(setting.allMailMode) === 2" v-model="tgMsgFrom" size="default">
                  <el-option
                    v-for="item in tgMsgFromOption"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </div>
              <div class="tg-opt-item">
                <span class="opt-label">{{ t('recipient') }} ({{ $t('tgFieldRecipient') }})</span>
                <el-select :disabled="Number(setting.allMailMode) === 2" v-model="tgMsgTo" size="default">
                  <el-option
                    v-for="item in tgMsgToOption"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </div>
              <div class="tg-opt-item">
                <span class="opt-label">{{ t('emailText') }} ({{ $t('tgFieldBody') }})</span>
                <el-select :disabled="Number(setting.allMailMode) === 2" v-model="tgMsgText" size="default">
                  <el-option
                    v-for="item in tgMsgTextOption"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </div>
            </div>
          </div>
        </div>
        <template #footer>
          <div class="dialog-footer">
            <el-switch :disabled="Number(setting.allMailMode) === 2" v-model="tgBotStatus" :active-value="0" :inactive-value="1" :active-text="$t('enable')"
                       :inactive-text="$t('disable')"/>
            <el-button :disabled="Number(setting.allMailMode) === 2" :loading="settingLoading" type="primary" @click="tgBotSave">
              {{ $t('save') }}
            </el-button>
          </div>
        </template>
      </el-dialog>
      <el-dialog
          v-model="thirdEmailShow"
          class="forward-dialog sys-third-email-dialog"
          width="500px"
          destroy-on-close
      >
        <template #header>
          <div class="forward-head">
            <span class="forward-set-title">{{ $t('otherEmail') }}</span>
            <el-tooltip effect="dark" :content="thirdEmailTooltip">
              <Icon class="warning" icon="fe:warning" width="18" height="18"/>
            </el-tooltip>
          </div>
        </template>
        <div class="forward-set-body">
          <div class="admin-notice-callout">
            <Icon icon="fluent:mail-forward-20-filled" width="20" height="20" class="notice-icon" />
            <div class="notice-body">
              <div class="notice-title">{{ $t('fwdPoolTitle') }}</div>
              <div class="notice-text">
                <template v-if="Number(setting.allMailMode) === 1">
                  • <b>{{ $t('fwdLosslessTitle') }}</b>{{ $t('fwdLosslessDesc') }}<br/>
                  • <b>{{ $t('fwdPoolSupportTitle') }}</b>{{ $t('fwdPoolSupportDesc') }}<br/>
                  • <b>{{ $t('fwdAllModeTitle') }}</b>{{ $t('fwdAllModeDesc') }}
                </template>
                <template v-else-if="Number(setting.allMailMode) === 0">
                  • <b>{{ $t('fwdLosslessTitle') }}</b>{{ $t('fwdLosslessDesc') }}<br/>
                  • <b>{{ $t('fwdPoolSupportTitle') }}</b>{{ $t('fwdPoolSupportDesc') }}<br/>
                  • <b>{{ $t('fwdPrivacyTitle') }}</b>{{ $t('fwdPrivacyDesc') }}
                </template>
                <template v-else-if="Number(setting.allMailMode) === 2">
                  • <b>{{ $t('fwdTrustedTitle') }}</b>{{ $t('fwdTrustedDesc') }}<br/>
                  • <b>{{ $t('fwdPersonalTitle') }}</b>{{ $t('fwdPersonalDesc') }}
                </template>
              </div>
            </div>
          </div>
          <div class="dialog-field">
            <div class="d-label-row">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span class="d-label">{{ $t('otherEmail') }}</span>
                <el-tooltip effect="dark" :content="$t('supportMultipleEmails')" placement="top">
                  <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                </el-tooltip>
              </div>
            </div>
            <el-input-tag tag-type="primary" :placeholder="$t('otherEmailInputDesc')" v-model="forwardEmail"
                          @add-tag="emailAddTag"></el-input-tag>
          </div>
        </div>
        <template #footer>
          <div class="dialog-footer">
            <el-switch v-model="forwardStatus" :active-value="0" :inactive-value="1" :active-text="$t('enable')"
                       :inactive-text="$t('disable')"/>
            <el-button :loading="settingLoading" type="primary" @click="forwardEmailSave">
              {{ $t('save') }}
            </el-button>
          </div>
        </template>
      </el-dialog>
      <el-dialog
          v-model="forwardRulesShow"
          class="forward-dialog"
          width="500px"
          destroy-on-close
      >
        <template #header>
          <div class="forward-head">
            <span class="forward-set-title">{{ $t('forwardingRules') }}</span>
            <el-tooltip effect="dark" :content="forwardRulesTooltip">
              <Icon class="warning" icon="fe:warning" width="18" height="18"/>
            </el-tooltip>
          </div>
        </template>
        <div class="forward-set-body">
          <div class="dialog-field">
            <div class="d-label-row">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span class="d-label">{{ $t('ruleEmails') }}</span>
                <el-tooltip effect="dark" :content="$t('emailEnterToAdd')" placement="top">
                  <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                </el-tooltip>
              </div>
            </div>
            <el-input-tag :disabled="Number(setting.allMailMode) === 2" :placeholder="$t('ruleEmailsInputDesc')" tag-type="primary" v-model="ruleEmail"
                          @add-tag="ruleEmailAddTag"/>
          </div>
        </div>
        <template #footer>
          <div class="dialog-footer">
            <el-radio-group v-model="ruleType" :disabled="Number(setting.allMailMode) === 2">
              <el-radio :value="0">{{ $t('forwardAll') }}</el-radio>
              <el-radio :value="1">{{ $t('rules') }}</el-radio>
            </el-radio-group>
            <el-button :disabled="Number(setting.allMailMode) === 2" :loading="settingLoading" type="primary" @click="ruleEmailSave">
              {{ $t('save') }}
            </el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 注册验证规则 Unified Drawer -->
      <el-drawer
          v-model="regVerifyCountShow"
          :title="`${$t('signUpVerification')} · ${$t('rulesVerify')}`"
          direction="rtl"
          size="450px"
          @closed="regVerifyCount = setting.regVerifyCount"
          class="unified-drawer"
      >
        <div class="drawer-content">
          <div style="margin-bottom: 16px;">
            <div style="font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--el-text-color-primary); display: flex; align-items: center; gap: 4px;">
              <span>{{ $t('signUpThresholdLabel') }}</span>
              <el-tooltip effect="dark" :content="$t('signUpThresholdDesc') + ' ' + $t('signUpThresholdNote')" placement="top">
                <Icon icon="fluent:question-circle-16-regular" width="16" height="16" style="cursor: pointer; color: var(--el-text-color-secondary);" />
              </el-tooltip>
            </div>
            <el-input-number v-model="regVerifyCount" :min="1" :max="9999" style="width: 100%;">
              <template #suffix>
                <span>{{ $t('timesPerDay') }}</span>
              </template>
            </el-input-number>
          </div>

          <div class="drawer-actions">
            <el-button @click="regVerifyCountShow = false" size="small">{{ $t('cancel') }}</el-button>
            <el-button type="primary" @click="saveRegVerifyCount" size="small" :loading="settingLoading">{{ $t('save') }}</el-button>
          </div>
        </div>
      </el-drawer>

      <!-- 添加验证规则 Unified Drawer -->
      <el-drawer
          v-model="addVerifyCountShow"
          :title="`${$t('addEmailVerification')} · ${$t('rulesVerify')}`"
          direction="rtl"
          size="450px"
          @closed="addVerifyCount = setting.addVerifyCount"
          class="unified-drawer"
      >
        <div class="drawer-content">
          <div style="margin-bottom: 16px;">
            <div style="font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--el-text-color-primary); display: flex; align-items: center; gap: 4px;">
              <span>{{ $t('addEmailThresholdLabel') }}</span>
              <el-tooltip effect="dark" :content="$t('addEmailThresholdDesc') + ' ' + $t('addEmailThresholdNote')" placement="top">
                <Icon icon="fluent:question-circle-16-regular" width="16" height="16" style="cursor: pointer; color: var(--el-text-color-secondary);" />
              </el-tooltip>
            </div>
            <el-input-number v-model="addVerifyCount" :min="1" :max="9999" style="width: 100%;">
              <template #suffix>
                <span>{{ $t('timesPerDay') }}</span>
              </template>
            </el-input-number>
          </div>

          <div class="drawer-actions">
            <el-button @click="addVerifyCountShow = false" size="small">{{ $t('cancel') }}</el-button>
            <el-button type="primary" @click="saveAddVerifyCount" size="small" :loading="settingLoading">{{ $t('save') }}</el-button>
          </div>
        </div>
      </el-drawer>
      <el-dialog top="5vh" v-model="noticePopupShow" :title="$t('noticePopup')" class="notice-popup"
                 @closed="resetNoticeForm">
        <form>
          <el-input v-model="noticeForm.noticeTitle" :placeholder="t('titleDesc')"/>
          <div class="notice-line-item">
            <el-select v-model="noticeForm.noticeType">
              <template #prefix>
                <span style="margin-right: 10px">{{ $t('icon') }}</span>
              </template>
              <el-option key="none" :label="$t('noticeTypeNone')" value="none"/>
              <el-option key="primary" :label="$t('noticeTypePrimary')" value="primary"/>
              <el-option key="success" :label="$t('successful')" value="success"/>
              <el-option key="warning" :label="$t('warning')" value="warning"/>
              <el-option key="info" :label="$t('noticeTypeInfo')" value="info"/>
            </el-select>
            <el-select v-model="noticeForm.noticePosition">
              <template #prefix>
                <span style="margin-right: 10px">{{ $t('position') }}</span>
              </template>
              <el-option key="top-left" :label="t('topLeft')" value="top-left"/>
              <el-option key="top-right" :label="t('topRight')" value="top-right"/>
              <el-option key="bottom-left" :label="t('bottomLeft')" value="bottom-left"/>
              <el-option key="bottom-right" :label="t('bottomRight')" value="bottom-right"/>
            </el-select>
            <el-input-number v-model="noticeForm.noticeWidth">
              <template #prefix>
                {{ $t('width') }}
              </template>
              <template #suffix>
                px
              </template>
            </el-input-number>
            <el-input-number v-model="noticeForm.noticeOffset">
              <template #prefix>
                {{ $t('offset') }}
              </template>
              <template #suffix>
                px
              </template>
            </el-input-number>
            <el-input-number v-model="noticeForm.noticeDuration">
              <template #prefix>
                {{ $t('duration') }}
              </template>
              <template #suffix>
                ms
              </template>
            </el-input-number>
          </div>
          <div class="notice-popup-item">
            <el-input
                v-model="noticeForm.noticeContent"
                :autosize="{ minRows: 15, maxRows: 25 }"
                type="textarea"
                :placeholder="t('noticeContentDesc')"
            />
          </div>
        </form>
        <template #footer>
          <div class="dialog-footer">
            <el-switch v-model="noticeForm.notice" :active-value="0" :inactive-value="1" :active-text="$t('enable')"
                       :inactive-text="$t('disable')"/>
            <div>
              <el-button @click="previewNoticePopup">
                {{ $t('preview') }}
              </el-button>
              <el-button :loading="settingLoading" type="primary" @click="saveNoticePopup">
                {{ $t('save') }}
              </el-button>
            </div>
          </div>
        </template>
      </el-dialog>

      <!-- Welcome Email Compose & Broadcast Fullscreen Dialog -->
      <el-dialog
        v-model="welcomeEmailShow"
        :class="['welcome-dialog-canvas', { 'is-fullscreen': isWelcomeFullscreen }]"
        :close-on-click-modal="false"
        :show-close="false"
        @closed="closeWelcomeDialog"
        width="1140px"
        top="4vh"
      >
        <template #header>
          <div class="write-dialog-top">
            <!-- Left Group: Title -->
            <div class="top-left">
              <div class="quill-badge">
                <Icon icon="hugeicons:quill-write-01" width="20" height="20" />
              </div>
              <span class="dialog-main-title">{{ $t('welcomeEmailTitle') }}</span>
            </div>

            <!-- Middle Elastic Spacer -->
            <div class="top-spacer"></div>

            <!-- Right Group: Fullscreen Toggle & Close -->
            <div class="top-right">
              <el-tooltip :content="isWelcomeFullscreen ? $t('exitFullscreen') : $t('toggleFullscreen')" effect="dark" placement="bottom">
                <div class="tool-icon-btn top-action-btn" @click="toggleFullscreen">
                  <Icon :icon="isWelcomeFullscreen ? 'fluent:full-screen-minimize-24-regular' : 'fluent:full-screen-maximize-24-regular'" width="20" height="20" />
                </div>
              </el-tooltip>
              <div class="tool-icon-btn close-icon-btn" :title="$t('close')" @click="welcomeEmailShow = false">
                <Icon icon="material-symbols-light:close-rounded" width="22" height="22" />
              </div>
            </div>
          </div>
        </template>

        <div class="welcome-dialog-body">
          <!-- 1. Single-Line Recipients Row -->
          <div class="welcome-recipients-row">
            <div class="recipients-label">
              <Icon icon="solar:users-group-rounded-bold" width="16" height="16" class="recipients-icon" />
              <span>{{ $t('welcomeRecipient') }}:</span>
            </div>
            <div class="recipients-content">
              <span class="audience-pill">{{ $t('welcomeAllUsers') }}</span>
              <span class="recipients-subtext">{{ $t('officialWelcomeChannel') }}</span>
            </div>
          </div>

          <!-- 2. Email Subject Bar -->
          <div class="welcome-subject-bar">
            <el-input
              v-model="welcomeEmailForm.welcomeSubject"
              size="large"
              :placeholder="$t('welcomeSubject')"
              class="write-subject-input"
            >
              <template #prefix>
                <Icon icon="fluent:text-bullet-list-square-sparkle-24-regular" width="18" height="18" class="subject-icon" />
              </template>
            </el-input>
          </div>

          <!-- 3. Workspace Editor Card -->
          <div class="welcome-editor-card">
            <!-- Editor Toolbar attached to top of editing area -->
            <div class="editor-toolbar-header">
              <!-- Left Group: Formatting / Helper Tools -->
              <div class="editor-left-tools">
                <template v-if="welcomeEditorFormat === 'source'">
                  <!-- Group 1: Headings -->
                  <div class="tool-subgroup">
                    <el-tooltip :content="$t('mdH1Tip')" effect="dark" placement="top">
                      <div class="tool-icon-btn text-icon-btn" @click="insertMarkdownSyntax('# ', '\n', t('mdSampleH1'))">
                        <span class="btn-text-badge">H1</span>
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdH2Tip')" effect="dark" placement="top">
                      <div class="tool-icon-btn text-icon-btn" @click="insertMarkdownSyntax('## ', '\n', t('mdSampleH2'))">
                        <span class="btn-text-badge">H2</span>
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdH3Tip')" effect="dark" placement="top">
                      <div class="tool-icon-btn text-icon-btn" @click="insertMarkdownSyntax('### ', '\n', t('mdSampleH3'))">
                        <span class="btn-text-badge">H3</span>
                      </div>
                    </el-tooltip>
                  </div>

                  <div class="tool-divider"></div>

                  <!-- Group 2: Inline Styles -->
                  <div class="tool-subgroup">
                    <el-tooltip :content="$t('mdBoldTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('**', '**', t('mdSampleBold'))">
                        <Icon icon="ri:bold" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdItalicTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('*', '*', t('mdSampleItalic'))">
                        <Icon icon="ri:italic" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdStrikeTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('~~', '~~', t('mdSampleStrike'))">
                        <Icon icon="ri:strikethrough" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdUnderlineTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('<u>', '</u>', t('mdSampleUnderline'))">
                        <Icon icon="ri:underline" width="15" height="15" />
                      </div>
                    </el-tooltip>
                  </div>

                  <div class="tool-divider"></div>

                  <!-- Group 3: Quotes & Code -->
                  <div class="tool-subgroup">
                    <el-tooltip :content="$t('mdQuoteTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('> ', '\n', t('mdSampleQuote'))">
                        <Icon icon="ri:double-quotes-l" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdInlineCodeTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('`', '`', 'code')">
                        <Icon icon="ri:code-line" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdCodeBlockTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('```html\n', '\n```\n', '<div>' + t('mdSampleCodeBlock') + '</div>')">
                        <Icon icon="ri:code-box-line" width="15" height="15" />
                      </div>
                    </el-tooltip>
                  </div>

                  <div class="tool-divider"></div>

                  <!-- Group 4: Lists -->
                  <div class="tool-subgroup">
                    <el-tooltip :content="$t('mdUlTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('- ', '\n', t('mdSampleListItem'))">
                        <Icon icon="ri:list-unordered" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdOlTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('1. ', '\n', t('mdSampleListItem'))">
                        <Icon icon="ri:list-ordered" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdTaskTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('- [ ] ', '\n', t('mdSampleTodo'))">
                        <Icon icon="ri:checkbox-line" width="15" height="15" />
                      </div>
                    </el-tooltip>
                  </div>

                  <div class="tool-divider"></div>

                  <!-- Group 5: Inserts (Link, Image, Table, Divider) -->
                  <div class="tool-subgroup">
                    <el-tooltip :content="$t('mdLinkTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('[' + t('mdSampleLinkText') + '(', ')', 'https://example.com')">
                        <Icon icon="ri:link" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdImageTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('![' + t('mdSampleImageText') + '(', ')', 'https://example.com/image.png')">
                        <Icon icon="ri:image-line" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdTableTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax(t('mdSampleTable'), '', '')">
                        <Icon icon="ri:table-line" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdDividerTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertMarkdownSyntax('\n---\n', '', '')">
                        <Icon icon="ri:separator" width="15" height="15" />
                      </div>
                    </el-tooltip>
                  </div>
                </template>

                <template v-else>
                  <div class="rich-mode-indicator">
                    <Icon icon="fluent:text-edit-style-20-regular" width="15" height="15" />
                    <span>{{ $t('richTextMode') }}</span>
                  </div>
                </template>
              </div>

              <!-- Middle Elastic Spacer -->
              <div class="toolbar-spacer"></div>

              <!-- Right Group: Mode Segmented Switch + Special Actions (Pure Icons with Tooltip) -->
              <div class="editor-right-tools">
                <!-- Unified Mode Toggle Switch (Segmented Control - Pure Icon with Tooltips) -->
                <div class="editor-mode-switch">
                  <el-tooltip :content="$t('richTextMode')" effect="dark" placement="top">
                    <button
                      type="button"
                      class="mode-switch-btn"
                      :class="{ 'is-active': welcomeEditorFormat === 'rich' }"
                      @click="setEditorFormat('rich')"
                      :aria-label="$t('richTextMode')"
                    >
                      <Icon icon="fluent:text-edit-style-20-regular" width="16" height="16" />
                    </button>
                  </el-tooltip>
                  <el-tooltip :content="$t('markdownSourceMode')" effect="dark" placement="top">
                    <button
                      type="button"
                      class="mode-switch-btn"
                      :class="{ 'is-active': welcomeEditorFormat === 'source' }"
                      @click="setEditorFormat('source')"
                      :aria-label="$t('markdownSourceMode')"
                    >
                      <Icon icon="fluent:code-20-regular" width="16" height="16" />
                    </button>
                  </el-tooltip>
                </div>

                <div class="tool-divider"></div>

                <!-- Clear content icon button -->
                <el-tooltip :content="$t('clearContent')" effect="dark" placement="top">
                  <div class="tool-icon-btn danger-hover" @click="clearWelcomeContent">
                    <Icon icon="solar:trash-bin-trash-bold" width="17" height="17" />
                  </div>
                </el-tooltip>

                <!-- Reset template icon button -->
                <el-tooltip :content="$t('welcomeResetTemplate')" effect="dark" placement="top">
                  <div class="tool-icon-btn" @click="resetToDefaultWelcomeTemplate">
                    <Icon icon="fluent:arrow-reset-24-regular" width="17" height="17" />
                  </div>
                </el-tooltip>

                <div class="tool-divider"></div>

                <!-- Fullscreen toggle icon button in editor toolbar -->
                <el-tooltip :content="isWelcomeFullscreen ? $t('exitFullscreen') : $t('toggleFullscreen')" effect="dark" placement="top">
                  <div class="tool-icon-btn" @click="toggleFullscreen">
                    <Icon :icon="isWelcomeFullscreen ? 'fluent:full-screen-minimize-24-regular' : 'fluent:full-screen-maximize-24-regular'" width="17" height="17" />
                  </div>
                </el-tooltip>
              </div>
            </div>

            <!-- Editor Mount Workspace -->
            <div class="editor-mount-area">
              <template v-if="welcomeEditorFormat === 'rich'">
                <tinyEditor
                  editor-id="welcome-sys-editor"
                  :def-value="welcomeEmailForm.welcomeContent"
                  ref="welcomeEditorRef"
                  @change="onWelcomeContentChange"
                  class="dialog-tiny-editor"
                />
              </template>
              <template v-else>
                <div class="source-editor-fullscreen">
                  <el-input
                    type="textarea"
                    v-model="welcomeEmailForm.welcomeContent"
                    :placeholder="$t('edtContentPlaceholder')"
                    class="source-textarea-fullscreen"
                  />
                </div>
              </template>
            </div>
          </div>
        </div>

        <template #footer>
          <!-- Bottom Pinned Action & Rules Bar -->
          <div class="welcome-fullscreen-footer">
            <div class="footer-left-rules">
              <!-- Retention TTL -->
              <div class="rule-item">
                <span class="rule-label">{{ $t('welcomeExpireDays') }}:</span>
                <el-select v-model="welcomeEmailForm.welcomeExpireDays" size="small" style="width: 180px;">
                  <el-option :value="7" :label="$t('welcomeExpire7Days')" />
                  <el-option :value="14" :label="$t('welcomeExpire14Days')" />
                  <el-option :value="30" :label="$t('welcomeExpire30Days')" />
                  <el-option :value="90" :label="$t('welcomeExpire90Days')" />
                  <el-option :value="0" :label="$t('welcomeExpireNever')" />
                </el-select>
              </div>

              <!-- Auto-Send Switch -->
              <div class="rule-item">
                <span class="rule-label">{{ $t('welcomeAutoSend') }}:</span>
                <el-switch v-model="welcomeEmailForm.welcomeAutoSend" :active-value="1" :inactive-value="0" size="small" />
                <el-tooltip effect="dark" :content="$t('welcomeAutoSendDesc')" placement="top">
                  <Icon class="warning" icon="fe:warning" width="16" height="16" style="margin-left: 4px; cursor: pointer;"/>
                </el-tooltip>
              </div>

              <!-- Last Broadcast Hint -->
              <div class="rule-item last-broadcast-item" v-if="setting.welcomeLastBroadcast">
                <div class="broadcast-hint-pill">
                  <Icon icon="fluent:history-24-regular" width="14" height="14" />
                  <span>{{ $t('welcomeRecentBroadcast') }}: {{ formatDetailDate(setting.welcomeLastBroadcast) }}</span>
                </div>
              </div>
            </div>

            <div class="footer-right-actions">
              <!-- Secondary Button: 保存模板配置 -->
              <el-tooltip :content="$t('welcomeSaveConfig')" effect="dark" placement="top">
                <el-button
                  :loading="savingWelcome"
                  @click="saveWelcomeTemplate"
                  class="btn-save-secondary"
                >
                  <Icon icon="fluent:save-24-regular" width="16" height="16" style="margin-right: 6px;" />
                  {{ $t('welcomeSaveConfig') }}
                </el-button>
              </el-tooltip>

              <!-- Primary Action Button: 发送全员欢迎邮件 -->
              <el-tooltip :content="$t('welcomeBroadcastBtn')" effect="dark" placement="top">
                <el-button
                  type="primary"
                  :loading="sendingWelcome"
                  @click="confirmBroadcastWelcome"
                  class="btn-broadcast-primary"
                >
                  <Icon icon="fluent:send-24-filled" width="17" height="17" style="margin-right: 6px;" />
                  {{ $t('welcomeBroadcastBtn') }}
                </el-button>
              </el-tooltip>
            </div>
          </div>
        </template>
      </el-dialog>

      <!-- Global Broadcast Email Fullscreen Dialog -->
      <el-dialog
        v-model="globalEmailDialogShow"
        :class="['welcome-dialog-canvas', 'global-email-dialog-canvas', { 'is-fullscreen': isGlobalEmailFullscreen }]"
        :close-on-click-modal="false"
        :show-close="false"
        @closed="closeGlobalEmailDialog"
        width="1140px"
        top="4vh"
      >
        <template #header>
          <div class="write-dialog-top">
            <!-- Left Group: Title -->
            <div class="top-left">
              <div class="quill-badge global-badge">
                <Icon icon="fluent:megaphone-loud-24-regular" width="20" height="20" />
              </div>
              <span class="dialog-main-title">{{ $t('globalEmailTitle') }}</span>
              <span class="official-channel-tag">{{ $t('globalEmailSenderOfficial') }}</span>
            </div>

            <!-- Middle Elastic Spacer -->
            <div class="top-spacer"></div>

            <!-- Right Group: Fullscreen Toggle & Close -->
            <div class="top-right">
              <el-tooltip :content="isGlobalEmailFullscreen ? $t('exitFullscreen') : $t('toggleFullscreen')" effect="dark" placement="bottom">
                <div class="tool-icon-btn top-action-btn" @click="toggleGlobalEmailFullscreen">
                  <Icon :icon="isGlobalEmailFullscreen ? 'fluent:full-screen-minimize-24-regular' : 'fluent:full-screen-maximize-24-regular'" width="20" height="20" />
                </div>
              </el-tooltip>
              <div class="tool-icon-btn close-icon-btn" :title="$t('close')" @click="globalEmailDialogShow = false">
                <Icon icon="material-symbols-light:close-rounded" width="22" height="22" />
              </div>
            </div>
          </div>
        </template>

        <div class="welcome-dialog-body">
          <!-- Target Audience Row -->
          <div class="welcome-recipients-row audience-selection-row">
            <div class="recipients-label">
              <Icon icon="solar:users-group-rounded-bold" width="16" height="16" class="recipients-icon" />
              <span>{{ $t('globalEmailAudience') }}:</span>
            </div>
            <div class="recipients-content audience-controls">
              <el-radio-group v-model="globalEmailForm.targetType" size="small">
                <el-radio-button value="all">{{ $t('globalEmailAudienceAll') }}</el-radio-button>
                <el-radio-button value="roles">{{ $t('globalEmailAudienceRoles') }}</el-radio-button>
              </el-radio-group>

              <div v-if="globalEmailForm.targetType === 'roles'" class="roles-selector-wrap">
                <el-select
                  v-model="globalEmailForm.targetRoleIds"
                  multiple
                  collapse-tags
                  collapse-tags-tooltip
                  :placeholder="$t('globalEmailSelectRoles')"
                  size="small"
                  style="width: 280px;"
                >
                  <el-option
                    v-for="role in availableRoles"
                    :key="role.roleId"
                    :label="role.roleName"
                    :value="role.roleId"
                  />
                </el-select>
              </div>
            </div>
          </div>

          <!-- 3. Email Subject Bar -->
          <div class="welcome-subject-bar">
            <el-input
              v-model="globalEmailForm.subject"
              size="large"
              :placeholder="$t('globalEmailSubjectPlaceholder')"
              class="write-subject-input"
            >
              <template #prefix>
                <Icon icon="fluent:text-bullet-list-square-sparkle-24-regular" width="18" height="18" class="subject-icon" />
              </template>
            </el-input>
          </div>

          <!-- 4. Workspace Editor Card -->
          <div class="welcome-editor-card">
            <!-- Toolbar attached to top of editing area -->
            <div class="editor-toolbar-header">
              <!-- Left Group: Formatting / Helper Tools -->
              <div class="editor-left-tools">
                <template v-if="globalEmailEditorFormat === 'source'">
                  <div class="tool-subgroup">
                    <el-tooltip :content="$t('mdH1Tip')" effect="dark" placement="top">
                      <div class="tool-icon-btn text-icon-btn" @click="insertGlobalSyntax('# ', '\n', t('mdSampleH1'))">
                        <span class="btn-text-badge">H1</span>
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdH2Tip')" effect="dark" placement="top">
                      <div class="tool-icon-btn text-icon-btn" @click="insertGlobalSyntax('## ', '\n', t('mdSampleH2'))">
                        <span class="btn-text-badge">H2</span>
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdH3Tip')" effect="dark" placement="top">
                      <div class="tool-icon-btn text-icon-btn" @click="insertGlobalSyntax('### ', '\n', t('mdSampleH3'))">
                        <span class="btn-text-badge">H3</span>
                      </div>
                    </el-tooltip>
                  </div>

                  <div class="tool-divider"></div>

                  <div class="tool-subgroup">
                    <el-tooltip :content="$t('mdBoldTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertGlobalSyntax('**', '**', t('mdSampleBold'))">
                        <Icon icon="ri:bold" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdItalicTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertGlobalSyntax('*', '*', t('mdSampleItalic'))">
                        <Icon icon="ri:italic" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdCodeBlockTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertGlobalSyntax('```html\n', '\n```\n', '<div>' + t('mdSampleNotice') + '</div>')">
                        <Icon icon="ri:code-box-line" width="15" height="15" />
                      </div>
                    </el-tooltip>
                  </div>

                  <div class="tool-divider"></div>

                  <div class="tool-subgroup">
                    <el-tooltip :content="$t('mdUlTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertGlobalSyntax('- ', '\n', t('mdSampleListItem'))">
                        <Icon icon="ri:list-unordered" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdLinkTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertGlobalSyntax('[' + t('mdSampleLinkText') + '(', ')', 'https://example.com')">
                        <Icon icon="ri:link" width="15" height="15" />
                      </div>
                    </el-tooltip>
                    <el-tooltip :content="$t('mdDividerTip')" effect="dark" placement="top">
                      <div class="tool-icon-btn" @click="insertGlobalSyntax('\n---\n', '', '')">
                        <Icon icon="ri:separator" width="15" height="15" />
                      </div>
                    </el-tooltip>
                  </div>
                </template>
                <template v-else>
                  <div class="rich-mode-indicator">
                    <Icon icon="fluent:text-edit-style-20-regular" width="15" height="15" />
                    <span>{{ $t('richTextMode') }}</span>
                  </div>
                </template>
              </div>

              <div class="toolbar-spacer"></div>

              <!-- Right Group: Mode Segmented Switch + Actions -->
              <div class="editor-right-tools">
                <div class="editor-mode-switch">
                  <el-tooltip :content="$t('richTextMode')" effect="dark" placement="top">
                    <button
                      type="button"
                      class="mode-switch-btn"
                      :class="{ 'is-active': globalEmailEditorFormat === 'rich' }"
                      @click="setGlobalEmailEditorFormat('rich')"
                      :aria-label="$t('richTextMode')"
                    >
                      <Icon icon="fluent:text-edit-style-20-regular" width="16" height="16" />
                    </button>
                  </el-tooltip>
                  <el-tooltip :content="$t('markdownSourceMode')" effect="dark" placement="top">
                    <button
                      type="button"
                      class="mode-switch-btn"
                      :class="{ 'is-active': globalEmailEditorFormat === 'source' }"
                      @click="setGlobalEmailEditorFormat('source')"
                      :aria-label="$t('markdownSourceMode')"
                    >
                      <Icon icon="fluent:code-20-regular" width="16" height="16" />
                    </button>
                  </el-tooltip>
                </div>

                <div class="tool-divider"></div>

                <el-tooltip :content="$t('clearContent')" effect="dark" placement="top">
                  <div class="tool-icon-btn danger-hover" @click="clearGlobalEmailContent">
                    <Icon icon="solar:trash-bin-trash-bold" width="17" height="17" />
                  </div>
                </el-tooltip>

                <div class="tool-divider"></div>

                <el-tooltip :content="isGlobalEmailFullscreen ? $t('exitFullscreen') : $t('toggleFullscreen')" effect="dark" placement="top">
                  <div class="tool-icon-btn" @click="toggleGlobalEmailFullscreen">
                    <Icon :icon="isGlobalEmailFullscreen ? 'fluent:full-screen-minimize-24-regular' : 'fluent:full-screen-maximize-24-regular'" width="17" height="17" />
                  </div>
                </el-tooltip>
              </div>
            </div>

            <!-- Editor Mount Workspace -->
            <div class="editor-mount-area">
              <template v-if="globalEmailEditorFormat === 'rich'">
                <tinyEditor
                  editor-id="global-email-sys-editor"
                  :def-value="globalEmailForm.content"
                  ref="globalEditorRef"
                  @change="onGlobalContentChange"
                  class="dialog-tiny-editor"
                />
              </template>
              <template v-else>
                <div class="source-editor-fullscreen">
                  <el-input
                    type="textarea"
                    v-model="globalEmailForm.content"
                    :placeholder="$t('edtGlobalPlaceholder')"
                    class="source-textarea-fullscreen"
                  />
                </div>
              </template>
            </div>
          </div>
        </div>

        <template #footer>
          <!-- Bottom Action & Rules Bar -->
          <div class="welcome-fullscreen-footer">
            <div class="footer-left-rules">
              <!-- Retention TTL -->
              <div class="rule-item">
                <span class="rule-label">{{ $t('globalEmailExpireDays') }}:</span>
                <el-select v-model="globalEmailForm.expireDays" size="small" style="width: 170px;">
                  <el-option :value="7" :label="$t('welcomeExpire7Days')" />
                  <el-option :value="14" :label="$t('welcomeExpire14Days')" />
                  <el-option :value="30" :label="$t('welcomeExpire30Days')" />
                  <el-option :value="90" :label="$t('welcomeExpire90Days')" />
                  <el-option :value="0" :label="$t('welcomeExpireNever')" />
                </el-select>
              </div>

              <!-- Deliver to Future New Users Switch -->
              <div class="rule-item">
                <span class="rule-label">{{ $t('globalEmailSendToNew') }}:</span>
                <el-switch v-model="globalEmailForm.sendToNewUsers" :active-value="1" :inactive-value="0" size="small" />
                <el-tooltip effect="dark" :content="$t('globalEmailSendToNewDesc')" placement="top">
                  <Icon class="warning" icon="fe:warning" width="16" height="16" style="margin-left: 4px; cursor: pointer;"/>
                </el-tooltip>
              </div>

              <!-- Starred in Inbox Switch -->
              <div class="rule-item">
                <span class="rule-label">{{ $t('globalEmailIsStarred') }}:</span>
                <el-switch v-model="globalEmailForm.isStarred" :active-value="1" :inactive-value="0" size="small" />
                <el-tooltip effect="dark" :content="$t('globalEmailIsStarredDesc')" placement="top">
                  <Icon class="warning" icon="fe:warning" width="16" height="16" style="margin-left: 4px; cursor: pointer;"/>
                </el-tooltip>
              </div>
            </div>

            <div class="footer-right-actions">
              <el-tooltip :content="$t('globalEmailSaveDraft')" effect="dark" placement="top">
                <el-button
                  :loading="savingGlobalEmail"
                  @click="saveGlobalEmailDraft"
                  class="btn-save-secondary"
                >
                  <Icon icon="fluent:save-24-regular" width="16" height="16" style="margin-right: 6px;" />
                  {{ $t('globalEmailSaveDraft') }}
                </el-button>
              </el-tooltip>

              <el-tooltip :content="$t('globalEmailBroadcastBtn')" effect="dark" placement="top">
                <el-button
                  type="primary"
                  :loading="sendingGlobalEmail"
                  @click="confirmBroadcastGlobalEmail"
                  class="btn-broadcast-primary"
                >
                  <Icon icon="fluent:send-24-filled" width="17" height="17" style="margin-right: 6px;" />
                  {{ $t('globalEmailBroadcastBtn') }}
                </el-button>
              </el-tooltip>
            </div>
          </div>
        </template>
      </el-dialog>

      <!-- S3 / Backblaze B2 Object Storage Modal (对象存储配置 - 宽屏无滑块布局) -->
      <el-dialog 
        v-model="addS3Show" 
        :title="$t('storageConfigTitle')" 
        width="880px" 
        align-center
        @closed="resetAddS3Form"
        class="storage-config-dialog s3-config-dialog"
      >
        <div class="s3-modal-body">
          <!-- Top Row: Provider Presets (4 Pills horizontally in 1 row) -->
          <div class="dialog-field preset-field">
            <div class="d-label-row">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span class="d-field-title">{{ $t('providerPreset') }}</span>
                <el-tooltip effect="dark" :content="$t('providerPresetHint')" placement="top">
                  <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                </el-tooltip>
              </div>
            </div>
            <div class="provider-preset-pills-row">
              <el-tooltip effect="dark" :content="$t('backblazeGuideDesc')" placement="top">
                <div 
                  class="provider-pill" 
                  :class="{ active: s3.provider === 'backblaze' }" 
                  @click="selectS3Provider('backblaze')"
                >
                  <Icon icon="simple-icons:backblaze" width="15" height="15" class="p-icon b2" />
                  <span>{{ $t('b2Preset') }}</span>
                </div>
              </el-tooltip>
              <div 
                class="provider-pill" 
                :class="{ active: s3.provider === 'aws' }" 
                @click="selectS3Provider('aws')"
              >
                <Icon icon="simple-icons:amazons3" width="15" height="15" class="p-icon aws" />
                <span>{{ $t('awsPreset') }}</span>
              </div>
              <div 
                class="provider-pill" 
                :class="{ active: s3.provider === 'r2' }" 
                @click="selectS3Provider('r2')"
              >
                <Icon icon="simple-icons:cloudflare" width="15" height="15" class="p-icon r2" />
                <span>{{ $t('r2Preset') }}</span>
              </div>
              <div 
                class="provider-pill" 
                :class="{ active: s3.provider === 'custom' }" 
                @click="selectS3Provider('custom')"
              >
                <Icon icon="fluent:server-multiple-20-filled" width="15" height="15" class="p-icon custom" />
                <span>{{ $t('customPreset') }}</span>
              </div>
            </div>
          </div>

          <!-- Main 2-Column Grid for Input Fields -->
          <div class="s3-form-2col">
            <!-- Left Column -->
            <div class="s3-col">
              <!-- Bucket Field -->
              <div class="dialog-field">
                <div class="d-label-row">
                  <div style="display: inline-flex; align-items: center; gap: 4px;">
                    <span class="d-field-title">{{ $t('bucketName') }} *</span>
                    <el-tooltip effect="dark" :content="$t('bucketNameHint')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                    </el-tooltip>
                  </div>
                </div>
                <el-input 
                  v-model="s3.bucket" 
                  :placeholder="$t('bucketPlaceholder')" 
                  clearable 
                />
              </div>

              <!-- Endpoint Field -->
              <div class="dialog-field">
                <div class="d-label-row">
                  <div style="display: inline-flex; align-items: center; gap: 4px;">
                    <span class="d-field-title">{{ $t('endpoint') }} *</span>
                    <el-tooltip effect="dark" :content="$t('endpointHint')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                    </el-tooltip>
                  </div>
                </div>
                <el-input 
                  v-model="s3.endpoint" 
                  :placeholder="s3.provider === 'backblaze' ? $t('endpointPlaceholderB2') : $t('endpointPlaceholderAws')" 
                  clearable 
                />
              </div>

              <!-- Custom CDN Domain (Bandwidth Alliance) -->
              <div class="dialog-field">
                <div class="d-label-row">
                  <div style="display: inline-flex; align-items: center; gap: 4px;">
                    <span class="d-field-title">{{ $t('customCdnDomain') }}</span>
                    <el-tooltip effect="dark" :content="$t('customCdnDomainHint')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                    </el-tooltip>
                  </div>
                </div>
                <el-input 
                  v-model="s3.customDomain" 
                  :placeholder="$t('customCdnPlaceholder')" 
                  clearable 
                />
              </div>
            </div>

            <!-- Right Column -->
            <div class="s3-col">
              <!-- Region & ForcePathStyle Row -->
              <div class="dialog-row-2col">
                <div class="dialog-field">
                  <div class="d-label-row">
                    <div style="display: inline-flex; align-items: center; gap: 4px;">
                      <span class="d-field-title">{{ $t('region') }}</span>
                      <el-tooltip effect="dark" :content="$t('regionHint')" placement="top">
                        <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                      </el-tooltip>
                    </div>
                  </div>
                  <el-input 
                    v-model="s3.region" 
                    placeholder="us-west-004 / auto" 
                    clearable 
                  />
                </div>

                <div class="dialog-field">
                  <div class="d-label-row">
                    <span class="d-field-title">{{ $t('forcePathStyle') }}</span>
                    <el-tooltip effect="dark" :content="$t('forcePathStyleDesc')">
                      <Icon class="warning" icon="fe:warning" width="16" height="16"/>
                    </el-tooltip>
                  </div>
                  <div class="fps-switch-wrapper">
                    <el-switch 
                      :active-value="1" 
                      :inactive-value="0" 
                      v-model="s3.forcePathStyle"
                    />
                    <span class="fps-label">{{ s3.forcePathStyle === 1 ? $t('fpsPathStyle') : $t('fpsVirtualHost') }}</span>
                  </div>
                </div>
              </div>

              <!-- Credentials Fields -->
              <div class="dialog-field">
                <div class="d-label-row">
                  <div style="display: inline-flex; align-items: center; gap: 4px;">
                    <span class="d-field-title">{{ s3.provider === 'backblaze' ? 'Key ID (Access Key) *' : $t('s3AccessKeyId') + ' *' }}</span>
                    <el-tooltip effect="dark" :content="setting.s3AccessKey ? $t('configured') + ': ' + setting.s3AccessKey : $t('s3AccessKeyHint')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                    </el-tooltip>
                  </div>
                </div>
                <el-input 
                  v-model="s3.s3AccessKey" 
                  type="text"
                  :placeholder="setting.s3AccessKey || $t('s3AccessKeyHint')" 
                  clearable 
                />
              </div>

              <div class="dialog-field">
                <div class="d-label-row">
                  <div style="display: inline-flex; align-items: center; gap: 4px;">
                    <span class="d-field-title">{{ s3.provider === 'backblaze' ? 'Application Key (Secret Key) *' : $t('s3SecretKey') + ' *' }}</span>
                    <el-tooltip effect="dark" :content="setting.s3SecretKey ? $t('encrypted') : $t('s3SecretKeyHint')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                    </el-tooltip>
                  </div>
                </div>
                <el-input 
                  v-model="s3.s3SecretKey" 
                  type="password" 
                  show-password
                  :placeholder="setting.s3SecretKey ? '••••••••••••••••' : $t('s3SecretKeyHint')" 
                  clearable 
                />
              </div>
            </div>
          </div>

          <!-- Bottom: Test Connection & Diagnostic Result (Single row flex) -->
          <div class="test-feedback-row">
            <el-button 
              type="default" 
              :loading="testingS3" 
              @click="handleTestS3Connection"
              class="test-conn-btn"
            >
              <Icon icon="fluent:play-circle-20-filled" width="16" height="16" />
              <span>{{ testingS3 ? $t('testingConnection') : $t('testConnectionBtn') }}</span>
            </el-button>

            <!-- Result Alert Box inline -->
            <div v-if="s3TestResult" class="test-feedback-box-inline" :class="{ success: s3TestResult.ok, error: !s3TestResult.ok }">
              <Icon :icon="s3TestResult.ok ? 'fluent:checkmark-circle-20-filled' : 'fluent:dismiss-circle-20-filled'" width="16" height="16" class="fb-icon" />
              <span class="fb-title">{{ s3TestResult.ok ? $t('storageTestSuccess') : $t('storageTestFail') }}</span>
              <el-tag v-if="s3TestResult.ok" size="small" type="success" effect="plain" class="latency-pill">
                ⚡ {{ s3TestResult.latencyMs }}ms
              </el-tag>
              <el-tag v-if="s3TestResult.provider" size="small" type="info" effect="plain" class="latency-pill">
                {{ s3TestResult.provider }}
              </el-tag>
              <StorageProbeSteps v-if="s3TestResult.steps" :steps="s3TestResult.steps" />
              <span v-if="!s3TestResult.steps || s3TestResult.configurationError" class="fb-msg">{{ s3TestResult.message || s3TestResult.error }}</span>
            </div>
          </div>
        </div>

        <template #footer>
          <div class="dialog-footer-actions">
            <el-button :loading="clearS3Loading" @click="clearS3">{{ $t('clearStorageConfig') }}</el-button>
            <el-button type="primary" :loading="settingLoading && !clearS3Loading" @click="saveS3">{{ $t('saveStorageConfig') }}</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- Core & Third-Party Database Management Modal (核心与第三方数据库管理 - 宽屏无滑块布局) -->
      <el-dialog 
        v-model="dbConfigShow" 
        :title="$t('dbConfigTitle')" 
        width="880px" 
        align-center
        @closed="resetDbConfigForm"
        class="storage-config-dialog db-config-dialog"
      >
        <div class="s3-modal-body">
          <!-- Database Provider Presets -->
          <div class="dialog-field preset-field">
            <div class="d-label-row">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span class="d-field-title">{{ $t('dbProviderPreset') }}</span>
                <el-tooltip effect="dark" :content="$t('dbProviderPresetHint')" placement="top">
                  <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                </el-tooltip>
              </div>
            </div>
            <div class="provider-preset-pills-row">
              <el-tooltip effect="dark" :content="$t('tursoGuideDesc')" placement="top">
                <div 
                  class="provider-pill" 
                  :class="{ active: dbForm.provider === 'turso' }" 
                  @click="selectDbProvider('turso')"
                >
                  <Icon icon="simple-icons:turso" width="15" height="15" class="p-icon b2" />
                  <span>{{ $t('tursoPreset') }}</span>
                </div>
              </el-tooltip>
              <el-tooltip effect="dark" :content="$t('d1GuideDesc')" placement="top">
                <div 
                  class="provider-pill" 
                  :class="{ active: dbForm.provider === 'd1' }" 
                  @click="selectDbProvider('d1')"
                >
                  <Icon icon="simple-icons:cloudflare" width="15" height="15" class="p-icon r2" />
                  <span>{{ $t('d1Preset') }}</span>
                </div>
              </el-tooltip>
              <div 
                class="provider-pill" 
                :class="{ active: dbForm.provider === 'd1_http' }" 
                @click="selectDbProvider('d1_http')"
              >
                <Icon icon="fluent:globe-arrow-forward-20-filled" width="15" height="15" class="p-icon aws" />
                <span>{{ $t('d1HttpPreset') }}</span>
              </div>
              <div 
                class="provider-pill" 
                :class="{ active: dbForm.provider === 'custom' }" 
                @click="selectDbProvider('custom')"
              >
                <Icon icon="fluent:server-multiple-20-filled" width="15" height="15" class="p-icon custom" />
                <span>{{ $t('customDbPreset') }}</span>
              </div>
            </div>
          </div>

          <!-- 2-Column Form for External DB -->
          <div class="s3-form-2col" v-if="dbForm.provider !== 'd1'">
            <!-- Left Column -->
            <div class="s3-col">
              <!-- Enable Switch -->
              <div class="dialog-field">
                <div class="d-label-row">
                  <div style="display: inline-flex; align-items: center; gap: 4px;">
                    <span class="d-field-title">{{ $t('enableExternalDb') }}</span>
                    <el-tooltip effect="dark" :content="$t('enableExternalDbHint')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                    </el-tooltip>
                  </div>
                </div>
                <div class="fps-switch-wrapper" style="margin-top: 4px;">
                  <el-switch 
                    :active-value="1" 
                    :inactive-value="0" 
                    v-model="dbForm.enabled"
                  />
                  <span class="fps-label" :class="{ active: dbForm.enabled === 1 }">
                    {{ dbForm.enabled === 1 ? $t('enabled') : $t('disabled') }}
                  </span>
                </div>
              </div>

              <!-- Endpoint Field -->
              <div class="dialog-field" v-if="dbForm.enabled === 1">
                <div class="d-label-row">
                  <div style="display: inline-flex; align-items: center; gap: 4px;">
                    <span class="d-field-title">{{ $t('dbEndpoint') }} *</span>
                    <el-tooltip effect="dark" :content="$t('dbEndpointHint')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                    </el-tooltip>
                  </div>
                </div>
                <el-input 
                  v-model="dbForm.endpoint" 
                  :placeholder="dbForm.provider === 'turso' ? $t('dbEndpointPlaceholderTurso') : $t('dbEndpointPlaceholderD1Http')" 
                  clearable 
                />
              </div>

              <!-- Target Routing Scope -->
              <div class="dialog-field" v-if="dbForm.enabled === 1">
                <div class="d-label-row">
                  <span class="d-field-title">{{ $t('dbTargetScope') }}</span>
                </div>
                <el-radio-group v-model="dbForm.target" class="db-target-group">
                  <el-radio-button value="attachment">{{ $t('dbTargetAttachment') }}</el-radio-button>
                  <el-radio-button value="mail">{{ $t('dbTargetMail') }}</el-radio-button>
                  <el-radio-button value="all">{{ $t('dbTargetAll') }}</el-radio-button>
                  <el-radio-button value="user">{{ $t('dbTargetUser') }}</el-radio-button>
                </el-radio-group>
              </div>
            </div>

            <!-- Right Column -->
            <div class="s3-col" v-if="dbForm.enabled === 1">
              <!-- Auth Token -->
              <div class="dialog-field">
                <div class="d-label-row">
                  <div style="display: inline-flex; align-items: center; gap: 4px;">
                    <span class="d-field-title">{{ $t('dbAuthToken') }} *</span>
                    <el-tooltip effect="dark" :content="setting.externalDbToken ? $t('configured') + ': ' + setting.externalDbToken : $t('dbAuthTokenHint')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                    </el-tooltip>
                  </div>
                </div>
                <el-input 
                  v-model="dbForm.token" 
                  type="password" 
                  show-password
                  :placeholder="setting.externalDbToken ? '••••••••••••••••' : $t('dbAuthTokenHint')" 
                  clearable 
                />
              </div>

              <!-- Database Name / Namespace -->
              <div class="dialog-field">
                <div class="d-label-row">
                  <div style="display: inline-flex; align-items: center; gap: 4px;">
                    <span class="d-field-title">{{ $t('dbName') }}</span>
                    <el-tooltip effect="dark" :content="$t('dbNameHint')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                    </el-tooltip>
                  </div>
                </div>
                <el-input 
                  v-model="dbForm.name" 
                  :placeholder="$t('dbNamePlaceholder')" 
                  clearable 
                />
              </div>
            </div>
          </div>

          <!-- Bottom: Test Connection & Diagnostic Action -->
          <div class="test-feedback-row">
            <el-button 
              type="default" 
              :loading="testingDb" 
              @click="handleTestDbConnection"
              class="test-conn-btn"
            >
              <Icon icon="fluent:play-circle-20-filled" width="16" height="16" />
              <span>{{ testingDb ? $t('testingDbConnection') : $t('testDbConnectionBtn') }}</span>
            </el-button>

            <!-- Result Alert Box inline -->
            <div v-if="dbTestResult" class="test-feedback-box-inline" :class="{ success: dbTestResult.ok, error: !dbTestResult.ok }">
              <Icon :icon="dbTestResult.ok ? 'fluent:checkmark-circle-20-filled' : 'fluent:dismiss-circle-20-filled'" width="16" height="16" class="fb-icon" />
              <span class="fb-title">{{ dbTestResult.ok ? $t('dbTestSuccess') : $t('dbTestFail') }}</span>
              <el-tag v-if="dbTestResult.ok" size="small" type="success" effect="plain" class="latency-pill">
                ⚡ {{ dbTestResult.latencyMs }}ms
              </el-tag>
              <el-tag size="small" type="info" effect="plain" class="latency-pill">
                {{ dbTestResult.mode === 'dual' ? $t('dbModeDual') : (dbTestResult.mode === 'external' ? $t('dbModeExternal') : $t('dbModeSingle')) }}
              </el-tag>
              <span class="fb-msg">{{ dbTestResult.message }}</span>
            </div>
          </div>
        </div>

        <template #footer>
          <div class="dialog-footer-actions">
            <el-button :loading="clearDbLoading" @click="clearDb">{{ $t('clearDbConfig') }}</el-button>
            <el-button type="primary" :loading="settingLoading && !clearDbLoading" @click="saveDb">{{ $t('saveDbConfig') }}</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- Attachment Storage Rule Modal (附件存储与流转规则配置) -->
      <el-dialog 
        v-model="attachmentRuleShow" 
        :title="$t('attachmentRuleTitle')" 
        width="580px" 
        align-center
        class="storage-config-dialog attachment-rule-dialog"
      >
        <div class="s3-modal-body">
          <div class="dialog-field">
            <div class="d-label-row">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span class="d-field-title">{{ $t('attachmentPolicyLabel') }}</span>
                <el-tooltip effect="dark" :content="$t('attachmentStorageRuleDesc')" placement="top">
                  <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                </el-tooltip>
              </div>
            </div>
            
            <div class="policy-card-group">
              <!-- Policy 0: B2 / S3 First -->
              <div 
                class="policy-card" 
                :class="{ active: attachmentRuleForm.policy === 0 }"
                @click="attachmentRuleForm.policy = 0"
              >
                <div class="p-radio-circle"></div>
                <div class="p-card-body">
                  <div class="p-title">
                    <Icon icon="simple-icons:backblaze" width="16" height="16" class="p-brand-icon b2" />
                    <span>{{ $t('policyB2First') }}</span>
                    <el-tooltip effect="dark" :content="$t('policyB2FirstDesc')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="14" height="14" style="cursor: pointer; color: var(--el-text-color-secondary); margin-left: 4px;" />
                    </el-tooltip>
                  </div>
                </div>
              </div>

              <!-- Policy 1: Smart Tiering -->
              <div 
                class="policy-card" 
                :class="{ active: attachmentRuleForm.policy === 1 }"
                @click="attachmentRuleForm.policy = 1"
              >
                <div class="p-radio-circle"></div>
                <div class="p-card-body">
                  <div class="p-title">
                    <Icon icon="fluent:split-horizontal-20-filled" width="16" height="16" class="p-brand-icon smart" />
                    <span>{{ $t('policySmartTier') }}</span>
                    <el-tooltip effect="dark" :content="$t('policySmartTierDesc')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="14" height="14" style="cursor: pointer; color: var(--el-text-color-secondary); margin-left: 4px;" />
                    </el-tooltip>
                  </div>
                </div>
              </div>

              <!-- Policy 2: Edge Native First -->
              <div 
                class="policy-card" 
                :class="{ active: attachmentRuleForm.policy === 2 }"
                @click="attachmentRuleForm.policy = 2"
              >
                <div class="p-radio-circle"></div>
                <div class="p-card-body">
                  <div class="p-title">
                    <Icon icon="simple-icons:cloudflare" width="16" height="16" class="p-brand-icon r2" />
                    <span>{{ $t('policyEdgeFirst') }}</span>
                    <el-tooltip effect="dark" :content="$t('policyEdgeFirstDesc')" placement="top">
                      <Icon icon="fluent:question-circle-16-regular" width="14" height="14" style="cursor: pointer; color: var(--el-text-color-secondary); margin-left: 4px;" />
                    </el-tooltip>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Max Attachment Size -->
          <div class="dialog-field">
            <div class="d-label-row">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span class="d-field-title">{{ $t('maxAttachmentSize') }}</span>
                <el-tooltip effect="dark" :content="$t('maxAttachmentSizeHint')" placement="top">
                  <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                </el-tooltip>
              </div>
            </div>
            <el-input-number 
              v-model="attachmentRuleForm.maxSizeMb" 
              :min="1" 
              :max="500" 
              :step="5" 
              style="width: 100%;"
            >
              <template #suffix>
                <span>MB</span>
              </template>
            </el-input-number>
          </div>

          <!-- Cascade Delete -->
          <div class="dialog-field">
            <div class="d-label-row">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <span class="d-field-title">{{ $t('cascadeDeleteAttachment') }}</span>
                <el-tooltip effect="dark" :content="$t('cascadeDeleteAttachmentHint')" placement="top">
                  <Icon icon="fluent:question-circle-16-regular" width="15" height="15" style="cursor: pointer; color: var(--el-text-color-secondary);" />
                </el-tooltip>
              </div>
            </div>
            <div class="fps-switch-wrapper" style="margin-top: 6px;">
              <el-switch 
                :active-value="1" 
                :inactive-value="0" 
                v-model="attachmentRuleForm.cascadeDelete"
              />
              <span class="fps-label" :class="{ active: attachmentRuleForm.cascadeDelete === 1 }">
                {{ attachmentRuleForm.cascadeDelete === 1 ? $t('enabled') : $t('disabled') }}
              </span>
            </div>
          </div>
        </div>

        <template #footer>
          <div class="dialog-footer-actions">
            <el-button @click="attachmentRuleShow = false">{{ $t('cancel') }}</el-button>
            <el-button type="primary" :loading="settingLoading" @click="saveAttachmentRule">{{ $t('saveAttachmentRule') }}</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- Storage & KV Deep Scan Modal (KV与存储深度扫描体检 - 宽屏无滚动设计) -->
      <el-dialog 
        v-model="storageScanShow" 
        :title="$t('storageScanTitle')" 
        width="880px" 
        align-center
        class="storage-config-dialog storage-scan-dialog"
      >
        <div class="s3-modal-body scan-body">
          <div v-if="scanningStorage" class="scan-loading-state">
            <el-icon class="is-loading" :size="32" style="color: var(--el-color-primary);"><Icon icon="fluent:spinner-ios-20-filled" /></el-icon>
            <div class="scan-loading-text">{{ $t('storageScanRunning') }}</div>
          </div>

          <template v-else-if="storageScanResult">
            <!-- Top Health Summary Banner (Compact Row) -->
            <div class="scan-summary-banner" :class="{ warn: storageScanResult.healthScore < 100 }">
              <div class="sum-left">
                <Icon :icon="storageScanResult.healthScore === 100 ? 'fluent:checkmark-circle-24-filled' : 'fluent:warning-24-filled'" width="26" height="26" class="sum-icon" />
                <div class="sum-title">
                  {{ $t('storageHealthScore') }}: <strong>{{ storageScanResult.healthScore == null ? $t('unknown') : storageScanResult.healthScore + '%' }}</strong>
                  <el-tag size="small" :type="storageScanResult.healthScore === 100 ? 'success' : 'warning'" effect="light" style="margin-left: 8px;">
                    {{ storageScanResult.healthScore === 100 ? $t('storageHealthHealthy') : $t('storageHealthWarn') }}
                  </el-tag>
                  <el-tooltip effect="dark" :content="storageScanResult.message">
                    <Icon class="warning" icon="fe:warning" width="16" height="16" style="margin-left: 6px; vertical-align: -2px; cursor: pointer; color: var(--el-text-color-secondary);"/>
                  </el-tooltip>
                </div>
              </div>
              <div class="sum-right">
                <span class="safe-tag-pill">
                  <Icon icon="fluent:shield-checkmark-20-filled" width="14" height="14" style="color: #10b981; margin-right: 4px;" />
                  {{ $t('losslessScanProtection') }}
                  <el-tooltip effect="dark" :content="$t('cleanupSafeTip')">
                    <Icon class="warning" icon="fe:warning" width="14" height="14" style="margin-left: 4px; vertical-align: -2px;"/>
                  </el-tooltip>
                </span>
                <el-tag size="small" type="info" effect="plain" style="margin-left: 8px;">⚡ {{ storageScanResult.scanDurationMs }}ms</el-tag>
              </div>
            </div>

            <details v-if="storageScanResult.probes" class="scan-probe-history" :open="storageScanResult.status !== 'ok'">
              <summary>{{ $t('storageProbeHistory.title') }}</summary>
              <p>{{ $t('storageProbeHistory.scanned') }} · <time :datetime="storageScanResult.scannedAt">{{ new Date(storageScanResult.scannedAt).toLocaleString(locale) }}</time></p>
              <p v-if="storageScanResult.historyAvailable === false">{{ $t('storageProbeHistory.unavailable') }}</p>
              <table>
                <thead><tr><th>{{ $t('storageProbeHistory.dependency') }}</th><th>{{ $t('storageProbeHistory.current') }}</th><th>{{ $t('storageProbeHistory.last') }}</th></tr></thead>
                <tbody>
                  <tr v-for="(probe, name) in storageScanResult.probes" :key="name">
                    <td>{{ probeLabels[name] ?? name }}</td>
                    <td>
                      {{ probeStatuses[probe.status] ?? probeStatuses.unknown }}
                      <small v-if="name === 'deletionQueue'">{{ $t('storageProbeHistory.queue', { pending: storageScanResult.deletionQueue?.pending ?? $t('unknown'), failed: storageScanResult.deletionQueue?.failed ?? $t('unknown') }) }}</small>
                      <small v-if="name === 'inboundRawCleanup'">{{ $t('storageProbeHistory.raw', { retrying: storageScanResult.inboundRawCleanup?.retrying ?? $t('unknown'), review: storageScanResult.inboundRawCleanup?.manualReview ?? $t('unknown') }) }}</small>
                    </td>
                    <td><time v-if="probe.lastSuccessAt" :datetime="probe.lastSuccessAt">{{ new Date(probe.lastSuccessAt).toLocaleString(locale) }}</time><span v-else>{{ $t('storageProbeHistory.none') }}</span></td>
                  </tr>
                </tbody>
              </table>
            </details>
            <!-- 2-Column Side-by-Side Metrics Grid -->
            <div class="scan-2col-grid">
              <!-- Left Column: KV 边缘高速缓存 -->
              <div class="scan-metric-card">
                <div class="card-head">
                  <div class="head-left">
                    <Icon icon="fluent:flash-checkmark-20-filled" width="16" height="16" class="head-icon kv" />
                    <span class="head-main-title">{{ $t('kvStorageStats') }}</span>
                    <el-tooltip effect="dark" :content="$t('kvStorageSimpleExplain')">
                      <Icon class="warning" icon="fe:warning" width="15" height="15" style="margin-left: 4px; vertical-align: -2px;"/>
                    </el-tooltip>
                  </div>
                  <el-tag size="small" type="warning" effect="plain" class="head-tag">Cloudflare KV</el-tag>
                </div>

                <div class="metrics-grid">
                  <div class="metric-item">
                    <span class="m-val">{{ storageScanResult.kv?.status === 'unknown' ? $t('unknown') : (storageScanResult.kv?.authKeys ?? 0) }}</span>
                    <span class="m-lbl">
                      {{ $t('kvAuthKeys') }}
                      <el-tooltip effect="dark" :content="$t('kvAuthKeysDesc')">
                        <Icon class="warning" icon="fe:warning" width="13" height="13" style="margin-left: 2px; vertical-align: -1px;"/>
                      </el-tooltip>
                    </span>
                  </div>
                  <div class="metric-item">
                    <span class="m-val">{{ storageScanResult.kv?.status === 'unknown' ? $t('unknown') : (storageScanResult.kv?.configKeys ?? 0) }}</span>
                    <span class="m-lbl">
                      {{ $t('kvConfigKeys') }}
                      <el-tooltip effect="dark" :content="$t('kvConfigKeysDesc')">
                        <Icon class="warning" icon="fe:warning" width="13" height="13" style="margin-left: 2px; vertical-align: -1px;"/>
                      </el-tooltip>
                    </span>
                  </div>
                  <div class="metric-item">
                    <span class="m-val">{{ storageScanResult.kv?.status === 'unknown' ? $t('unknown') : (storageScanResult.kv?.attachmentKeys ?? 0) }}</span>
                    <span class="m-lbl">
                      {{ $t('kvAttachmentKeys') }}
                      <el-tooltip effect="dark" :content="$t('kvAttachmentKeysDesc')">
                        <Icon class="warning" icon="fe:warning" width="13" height="13" style="margin-left: 2px; vertical-align: -1px;"/>
                      </el-tooltip>
                    </span>
                  </div>
                  <div class="metric-item">
                    <span class="m-val">{{ storageScanResult.kv?.status === 'unknown' ? $t('unknown') : (storageScanResult.kv?.totalKeys ?? 0) }}</span>
                    <span class="m-lbl">
                      {{ $t('kvTotalKeys') }}
                      <el-tooltip effect="dark" :content="$t('kvTotalKeysDesc')">
                        <Icon class="warning" icon="fe:warning" width="13" height="13" style="margin-left: 2px; vertical-align: -1px;"/>
                      </el-tooltip>
                    </span>
                  </div>
                </div>
              </div>

              <!-- Right Column: D1 关系型存储与附件 -->
              <div class="scan-metric-card">
                <div class="card-head">
                  <div class="head-left">
                    <Icon icon="fluent:database-20-filled" width="16" height="16" class="head-icon d1" />
                    <span class="head-main-title">{{ $t('d1AttachmentStats') }}</span>
                    <el-tooltip effect="dark" :content="$t('d1StorageSimpleExplain')">
                      <Icon class="warning" icon="fe:warning" width="15" height="15" style="margin-left: 4px; vertical-align: -2px;"/>
                    </el-tooltip>
                  </div>
                  <el-tag size="small" type="primary" effect="plain" class="head-tag">{{ storageScanResult.db?.mailDbName || 'D1' }}</el-tag>
                </div>

                <div class="metrics-grid">
                  <div class="metric-item">
                    <span class="m-val">{{ storageScanResult.d1?.status === 'unknown' ? $t('unknown') : (storageScanResult.d1?.totalAttachments ?? 0) }}</span>
                    <span class="m-lbl">{{ $t('d1TotalAttachments') }}</span>
                  </div>
                  <div class="metric-item">
                    <span class="m-val">{{ storageScanResult.d1?.status === 'unknown' ? $t('unknown') : (storageScanResult.d1?.totalMb ?? 0) }} MB</span>
                    <span class="m-lbl">{{ $t('d1TotalSize') }}</span>
                  </div>
                  <div class="metric-item">
                    <span class="m-val">{{ storageScanResult.d1?.status === 'unknown' ? $t('unknown') : (storageScanResult.d1?.distinctKeys ?? 0) }}</span>
                    <span class="m-lbl">{{ $t('d1DistinctKeys') }}</span>
                  </div>
                  <div class="metric-item">
                    <span class="m-val">{{ storageScanResult.storage?.activeEngine || $t('unknown') }}</span>
                    <span class="m-lbl">{{ $t('storageEngine') }}</span>
                  </div>
                </div>

                <!-- MIME Breakdown -->
                <div class="mime-breakdown-row">
                  <span class="mime-pill"><Icon icon="solar:gallery-wide-linear" width="12" height="12"/> {{ $t('d1Images') }}: {{ storageScanResult.d1?.status === 'unknown' ? $t('unknown') : (storageScanResult.d1?.imageCount ?? 0) }}</span>
                  <span class="mime-pill"><Icon icon="fluent:document-pdf-20-regular" width="12" height="12"/> {{ $t('d1Pdfs') }}: {{ storageScanResult.d1?.status === 'unknown' ? $t('unknown') : (storageScanResult.d1?.pdfCount ?? 0) }}</span>
                  <span class="mime-pill"><Icon icon="fluent:video-clip-20-regular" width="12" height="12"/> {{ $t('d1Media') }}: {{ storageScanResult.d1?.status === 'unknown' ? $t('unknown') : (storageScanResult.d1?.mediaCount ?? 0) }}</span>
                  <span class="mime-pill"><Icon icon="fluent:folder-zip-20-regular" width="12" height="12"/> {{ $t('d1Other') }}: {{ storageScanResult.d1?.status === 'unknown' ? $t('unknown') : (storageScanResult.d1?.otherCount ?? 0) }}</span>
                </div>
              </div>
            </div>
          </template>
        </div>

        <template #footer>
          <div class="dialog-footer-actions">
            <el-button :loading="cleaningStorage" @click="handleCleanupStorage">{{ $t('cleanupStorageBtn') }}</el-button>
            <el-button type="primary" :loading="scanningStorage" @click="handleRunStorageScan">{{ $t('rescanStorageBtn') }}</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- DB Domains 3-Domain Architecture Modal (3大核心域 DB 透视弹窗 - 宽屏3列无滚动) -->
      <el-dialog
        v-model="dbDomainsDetailShow"
        :title="$t('dbDomainsModalTitle')"
        width="920px"
        align-center
        class="storage-config-dialog db-domains-dialog"
      >
        <div class="s3-modal-body domains-modal-body">
          <!-- Architecture Summary Status Banner (Single Compact Row) -->
          <div class="domains-summary-banner">
            <div class="b-left">
              <Icon icon="fluent:database-link-20-filled" width="18" height="18" class="b-icon" />
              <span>
                {{ $t('currentArchitectureLabel') }} 
                <strong>
                  {{ setting.externalDbEnabled === 1 ? ($t('dbModeExternal') + ' (' + (setting.externalDbName || setting.externalDbProvider || 'Turso') + ')') : (isDualDb ? $t('dbModeDual') : $t('dbModeSingle')) }}
                </strong>
              </span>
              <el-tooltip effect="dark" :content="setting.externalDbEnabled === 1 ? $t('dbModeExternalDesc') : (isDualDb ? $t('dbModeDualDesc') : $t('dbSingleDescTooltip'))">
                <Icon class="warning" icon="fe:warning" width="16" height="16" style="margin-left: 4px; vertical-align: -2px; cursor: pointer; color: var(--el-text-color-secondary);"/>
              </el-tooltip>
            </div>
            <div class="b-right">
              <el-tag size="small" :type="setting.externalDbEnabled === 1 ? 'warning' : (isDualDb ? 'success' : 'primary')" effect="light">
                {{ setting.externalDbEnabled === 1 ? $t('archTagExternal') : (isDualDb ? $t('archTagDual') : $t('archTagSingle')) }}
              </el-tag>
            </div>
          </div>

          <!-- 3 Domain Horizontal Grid -->
          <div class="domains-3col-grid">
            <!-- 1. User DB Domain (用户域) -->
            <div class="domain-card domain-user-card">
              <div class="d-card-head">
                <div class="d-title-group">
                  <div class="d-head-icon-circle user">
                    <Icon icon="fluent:person-key-20-filled" width="16" height="16" />
                  </div>
                  <div class="d-title-texts">
                    <span class="d-main-title">
                      {{ $t('domainUserDbTitle') }}
                      <el-tooltip effect="dark" :content="$t('userDbSimpleExplain')">
                        <Icon class="warning" icon="fe:warning" width="14" height="14" style="margin-left: 3px; vertical-align: -2px;"/>
                      </el-tooltip>
                    </span>
                  </div>
                </div>
                <el-tag size="small" type="primary" effect="plain">
                  {{ dbStatusInfo?.domains?.user?.engine || 'D1 / KV' }}
                </el-tag>
              </div>
              <div class="d-card-grid">
                <span class="g-lbl">{{ $t('dbResourceLabel') }}:</span>
                <span class="g-val mono">{{ dbStatusInfo?.domains?.user?.resource || (isDualDb ? 'USER_DB' : 'env.db') }}</span>

                <span class="g-lbl">{{ $t('dbScopeLabel') }}:</span>
                <span class="g-val">
                  {{ $t('dataScopeAccounts') }}
                  <el-tooltip effect="dark" :content="$t('dbUserDomainDetail') || dbStatusInfo?.domains?.user?.scope">
                    <Icon class="warning" icon="fe:warning" width="13" height="13" style="margin-left: 2px; vertical-align: -1px;"/>
                  </el-tooltip>
                </span>

                <span class="g-lbl">{{ $t('currentStatsLabel') }}</span>
                <span class="g-val stats">{{ dbStatusInfo?.stats?.userCount ?? dbStatusInfo?.domains?.user?.count ?? 0 }} {{ $t('dbStatsUsers') }}</span>
              </div>
            </div>

            <!-- 2. Mail DB Domain (信件域) -->
            <div class="domain-card domain-mail-card">
              <div class="d-card-head">
                <div class="d-title-group">
                  <div class="d-head-icon-circle mail">
                    <Icon icon="fluent:mail-multiple-20-filled" width="16" height="16" />
                  </div>
                  <div class="d-title-texts">
                    <span class="d-main-title">
                      {{ $t('domainMailDbTitle') }}
                      <el-tooltip effect="dark" :content="$t('mailDbSimpleExplain')">
                        <Icon class="warning" icon="fe:warning" width="14" height="14" style="margin-left: 3px; vertical-align: -2px;"/>
                      </el-tooltip>
                    </span>
                  </div>
                </div>
                <el-tag size="small" :type="setting.externalDbEnabled === 1 ? 'warning' : 'primary'" effect="plain">
                  {{ dbStatusInfo?.domains?.mail?.engine || (setting.externalDbEnabled === 1 ? (setting.externalDbProvider || 'Turso') : 'Cloudflare D1') }}
                </el-tag>
              </div>
              <div class="d-card-grid">
                <span class="g-lbl">{{ $t('dbResourceLabel') }}:</span>
                <span class="g-val mono">{{ dbStatusInfo?.domains?.mail?.resource || (setting.externalDbEnabled === 1 ? setting.externalDbEndpoint : (isDualDb ? 'MAIL_DB' : 'env.db')) }}</span>

                <span class="g-lbl">{{ $t('dbScopeLabel') }}:</span>
                <span class="g-val">
                  {{ $t('dataScopeMails') }}
                  <el-tooltip effect="dark" :content="dbStatusInfo?.domains?.mail?.scope || $t('dbScopeMail')">
                    <Icon class="warning" icon="fe:warning" width="13" height="13" style="margin-left: 2px; vertical-align: -1px;"/>
                  </el-tooltip>
                </span>

                <span class="g-lbl">{{ $t('currentStatsLabel') }}</span>
                <span class="g-val stats">{{ dbStatusInfo?.stats?.emailCount ?? dbStatusInfo?.domains?.mail?.count ?? 0 }} {{ $t('dbStatsEmails') }} · {{ dbStatusInfo?.stats?.accountCount ?? dbStatusInfo?.domains?.mail?.accountCount ?? 0 }} {{ $t('dbStatsAccounts') }}</span>
              </div>
            </div>

            <!-- 3. Attachment DB Domain (附件域) -->
            <div class="domain-card domain-attachment-card">
              <div class="d-card-head">
                <div class="d-title-group">
                  <div class="d-head-icon-circle attachment">
                    <Icon icon="fluent:folder-arrow-up-20-filled" width="16" height="16" />
                  </div>
                  <div class="d-title-texts">
                    <span class="d-main-title">
                      {{ $t('domainAttachmentDbTitle') }}
                      <el-tooltip effect="dark" :content="$t('attachmentDbSimpleExplain')">
                        <Icon class="warning" icon="fe:warning" width="14" height="14" style="margin-left: 3px; vertical-align: -2px;"/>
                      </el-tooltip>
                    </span>
                  </div>
                </div>
                <el-tag size="small" :type="setting.bucket ? 'success' : (setting.hasR2 ? 'primary' : 'info')" effect="plain">
                  {{ dbStatusInfo?.domains?.attachment?.engine || (setting.bucket ? 'Backblaze B2' : (setting.hasR2 ? 'R2' : 'D1 + KV')) }}
                </el-tag>
              </div>
              <div class="d-card-grid">
                <span class="g-lbl">{{ $t('dbResourceLabel') }}:</span>
                <span class="g-val mono">{{ dbStatusInfo?.domains?.attachment?.resource || (setting.bucket ? (setting.endpoint || 'S3 Endpoint') : (setting.hasR2 ? 'env.r2' : 'attachments (D1) + KV')) }}</span>

                <span class="g-lbl">{{ $t('dbScopeLabel') }}:</span>
                <span class="g-val">
                  {{ $t('dataScopeMedia') }}
                  <el-tooltip effect="dark" :content="dbStatusInfo?.domains?.attachment?.scope || $t('dbScopeAttachment')">
                    <Icon class="warning" icon="fe:warning" width="13" height="13" style="margin-left: 2px; vertical-align: -1px;"/>
                  </el-tooltip>
                </span>

                <span class="g-lbl">{{ $t('currentStatsLabel') }}</span>
                <span class="g-val stats">
                  {{ dbStatusInfo?.stats?.attCount ?? dbStatusInfo?.domains?.attachment?.count ?? 0 }} {{ $t('dbStatsAtts') }}
                  <el-tag v-if="setting.customDomain" size="small" type="primary" effect="light" style="margin-left: 4px;">{{ $t('zeroCostCdnTag') }}</el-tag>
                </span>
              </div>
            </div>
          </div>
        </div>

        <template #footer>
          <div class="dialog-footer-actions">
            <el-button type="primary" :loading="scanningDbDomains" @click="handleRefreshDbDomains">
              <Icon icon="fluent:arrow-sync-20-regular" width="14" height="14" style="margin-right: 4px;" />
              {{ $t('dbRefreshDomains') }}
            </el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 邮箱前缀规则 Unified Drawer -->

      <!-- 邮箱前缀规则 Unified Drawer -->
      <el-drawer
          v-model="emailPrefixShow"
          :title="$t('emailPrefix')"
          direction="rtl"
          size="450px"
          @closed="resetEmailPrefix"
          class="unified-drawer"
      >
        <div class="drawer-content">
          <div style="margin-bottom: 16px;">
            <div style="font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--el-text-color-primary); display: flex; align-items: center; gap: 4px;">
              <span>{{ $t('emailPrefixMinLength') }}</span>
              <el-tooltip effect="dark" :content="$t('emailPrefixRuleDesc') + ' ' + $t('emailPrefixRuleNote')" placement="top">
                <Icon icon="fluent:question-circle-16-regular" width="16" height="16" style="cursor: pointer; color: var(--el-text-color-secondary);" />
              </el-tooltip>
            </div>
            <el-input-number v-model="minEmailPrefix" :min="1" :max="30" style="width: 100%;">
              <template #suffix>
                <span>{{ $t('character') }}</span>
              </template>
            </el-input-number>
          </div>

          <div style="font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--el-text-color-primary); display: flex; justify-content: space-between; align-items: center;">
            <span>{{ $t('emailPrefixProhibited') }} ({{ (emailPrefixFilter || []).length }})</span>
            <div class="drawer-actions" style="margin-bottom: 0;">
              <el-button @click="emailPrefixFilter = []" size="small">{{ $t('clear') }}</el-button>
              <el-button type="primary" @click="saveEmailPrefix" size="small" :loading="settingLoading">{{ $t('save') }}</el-button>
            </div>
          </div>

          <el-input-tag
              tag-type="danger"
              v-model="emailPrefixFilter"
              :placeholder="$t('mustNotContainDesc')"
              class="drawer-tag-input"
              @add-tag="emailPrefixAddTag"
          />
        </div>
      </el-drawer>
      <el-dialog v-model="blackFormShow" class="forward-dialog" @closed="resetBlackList">
        <template #header>
          <div class="forward-head">
            <span class="forward-set-title">{{ $t('blackList') }}</span>
            <el-tooltip effect="dark" :content="$t('blackListDesc')">
              <Icon class="warning" icon="fe:warning" width="18" height="18"/>
            </el-tooltip>
          </div>
        </template>
        <el-form>
          <el-form-item :label="t('blackFromDesc')" label-position="top">
            <el-input-tag v-model="blackListForm.blackFrom" @add-tag="banEmailAddTag"  />
          </el-form-item>
          <el-form-item :label="t('blackSubjectDesc')" label-position="top">
            <el-input-tag v-model="blackListForm.blackSubject"/>
          </el-form-item>
          <el-form-item :label="t('blackContentDesc')" label-position="top">
            <el-input-tag v-model="blackListForm.blackContent"/>
          </el-form-item>
        </el-form>
        <el-button type="primary" style="width: 100%;" :loading="settingLoading" @click="saveBlackList">{{ $t('save') }}</el-button>
      </el-dialog>

      <!-- AI Engine & Large Language Model Modal Dialog (Expanded 860px Canvas, Zero Scrollbars) -->
      <el-dialog 
        v-model="aiHubDialogShow" 
        width="860px"
        class="ai-hub-dialog"
        :close-on-click-modal="false"
        align-center
      >
        <template #header>
          <div class="ai-hub-dialog-header" style="display: flex; align-items: center; gap: 8px;">
            <span class="el-dialog__title" style="font-weight: 600;">{{ $t('aiHubConfigTitle') }}</span>
            <el-tooltip 
              effect="dark" 
              :content="$t('aiProviderHint')" 
              placement="top"
            >
              <span class="ai-help-icon-wrap" style="display: inline-flex; align-items: center; justify-content: center; cursor: pointer; color: var(--el-text-color-secondary);">
                <Icon icon="fluent:question-circle-16-regular" width="16" height="16" />
              </span>
            </el-tooltip>
          </div>
        </template>
        <el-form label-position="top" :model="aiHubForm" class="ai-hub-form">
          <div class="ai-dialog-grid">
            <!-- Left Column: Base URL & API Key -->
            <div class="ai-grid-col">
              <el-form-item>
                <template #label>
                  <div class="ai-form-item-label" style="display: flex; align-items: center; gap: 4px;">
                    <span>{{ $t('aiEndpoint') }}</span>
                    <el-tooltip 
                      effect="dark" 
                      :content="$t('aiEndpointTooltip')" 
                      placement="top"
                    >
                      <span class="ai-help-icon-wrap" style="display: inline-flex; align-items: center; justify-content: center; cursor: pointer; color: var(--el-text-color-secondary);">
                        <Icon icon="fluent:question-circle-16-regular" width="15" height="15" />
                      </span>
                    </el-tooltip>
                  </div>
                </template>
                <el-input 
                  v-model="aiHubForm.aiApiUrl" 
                  :placeholder="$t('aiEndpointPlaceholder')" 
                  clearable
                  @input="handleEndpointOrKeyChange"
                  @clear="handleEndpointOrKeyChange"
                />
              </el-form-item>
              <el-form-item :label="$t('aiApiKeyLabel')">
                <el-input 
                  v-model="aiHubForm.aiApiKey" 
                  type="password" 
                  show-password 
                  placeholder="sk-..." 
                  clearable
                  @input="handleEndpointOrKeyChange"
                  @clear="handleEndpointOrKeyChange"
                />
              </el-form-item>
            </div>

            <!-- Right Column: Primary Model & Multi-model Pool (Initial available models without auto-testing) -->
            <div class="ai-grid-col">
              <el-form-item :label="$t('aiModelsLabel')">
                <el-select 
                  v-model="aiHubForm.aiModel" 
                  filterable
                  allow-create
                  default-first-option
                  clearable
                  class="ai-model-select"
                  popper-class="ai-model-dropdown"
                  :placeholder="$t('aiModelPlaceholder')" 
                  style="width: 100%;"
                >
                  <template #prefix>
                    <Icon icon="fluent:sparkle-16-filled" width="15" height="15" style="color: var(--accent-primary);" />
                  </template>
                  <el-option 
                    v-for="modelName in allAvailableModelOptions" 
                    :key="modelName" 
                    :label="modelName" 
                    :value="modelName" 
                  >
                    <div class="ai-model-opt-wrapper">
                      <span class="ai-model-opt-name">{{ modelName }}</span>
                      <span v-if="getModelLatency(modelName)" class="ai-model-opt-latency">{{ getModelLatency(modelName) }}ms</span>
                    </div>
                  </el-option>
                </el-select>
              </el-form-item>

              <el-form-item>
                <template #label>
                  <div class="ai-form-item-label" style="display: flex; align-items: center; gap: 4px;">
                    <span>{{ $t('aiModelsPoolLabel') }}</span>
                    <el-tooltip 
                      effect="dark" 
                      :content="$t('aiModelsPoolTooltip')" 
                      placement="top"
                    >
                      <span class="ai-help-icon-wrap" style="display: inline-flex; align-items: center; justify-content: center; cursor: pointer; color: var(--el-text-color-secondary);">
                        <Icon icon="fluent:question-circle-16-regular" width="15" height="15" />
                      </span>
                    </el-tooltip>
                  </div>
                </template>
                <el-select 
                  ref="aiModelsPoolSelectRef"
                  v-model="aiHubForm.aiModelsList" 
                  multiple
                  collapse-tags
                  collapse-tags-tooltip
                  :max-collapse-tags="poolMaxCollapseTags"
                  filterable
                  allow-create
                  default-first-option
                  clearable
                  class="ai-models-pool-select"
                  popper-class="ai-models-pool-dropdown"
                  :placeholder="$t('aiModelsPoolPlaceholder')" 
                  style="width: 100%;"
                >
                  <template #prefix>
                    <Icon icon="fluent:server-multiple-20-filled" width="15" height="15" style="color: var(--accent-primary);" />
                  </template>
                  <el-option 
                    v-for="modelName in allAvailableModelOptions" 
                    :key="modelName" 
                    :label="modelName" 
                    :value="modelName" 
                  >
                    <div class="ai-model-opt-wrapper">
                      <span class="ai-model-opt-name">{{ modelName }}</span>
                      <span v-if="getModelLatency(modelName)" class="ai-model-opt-latency">{{ getModelLatency(modelName) }}ms</span>
                    </div>
                  </el-option>
                </el-select>
              </el-form-item>
            </div>
          </div>
        </el-form>
        <template #footer>
          <div class="dialog-footer" style="display: flex; justify-content: space-between; align-items: center;">
            <div class="footer-left" style="display: flex; align-items: center; gap: 8px;">
              <div style="display: inline-flex; align-items: center; gap: 4px;">
                <el-button class="opt-btn-test-ai-dialog" :loading="testingAiInHub" @click="testAiConnectionInHub">
                  <Icon icon="fluent:flash-checkmark-24-filled" width="14" height="14" style="margin-right: 4px;" />
                  {{ $t('aiTestBtn') }}
                </el-button>
                <el-tooltip 
                  effect="dark" 
                  :content="$t('aiTestUsageHint')" 
                  placement="top"
                >
                  <span class="ai-help-icon-wrap" style="display: inline-flex; align-items: center; justify-content: center; cursor: pointer; color: var(--el-text-color-secondary);">
                    <Icon icon="fluent:question-circle-16-regular" width="15" height="15" />
                  </span>
                </el-tooltip>
              </div>
              <el-button link type="danger" size="small" @click="clearFormInDialog">
                <Icon icon="fluent:delete-20-regular" width="14" height="14" style="margin-right: 2px;" />
                {{ $t('aiDeleteBtn') }}
              </el-button>
            </div>
            <div>
              <el-button @click="aiHubDialogShow = false">{{ $t('cancel') }}</el-button>
              <el-button type="primary" :loading="settingLoading || testingAiInHub" @click="saveAiHubConfig">
                {{ $t('save') }}
              </el-button>
            </div>
          </div>
        </template>
      </el-dialog>

      <!-- Third-Party OAuth Provider Configuration Modal -->
      <el-dialog
        v-model="oauthConfigDialogShow"
        class="oauth-config-dialog"
        width="680px"
        align-center
        destroy-on-close
      >
        <template #header>
          <div class="oauth-dialog-header">
            <div class="oauth-dialog-header-left">
              <Icon :icon="activeOauthProviderMeta.icon" width="22" height="22" class="oauth-header-icon" />
              <span class="oauth-dialog-title">
                {{ activeOauthProviderMeta.name }} {{ $t('oauthModalTitle') }}
              </span>
            </div>
          </div>
        </template>
        <div class="oauth-dialog-body">
          <!-- 启用开关行 (纯净无灰底方框) -->
          <div class="oauth-enable-row">
            <div class="enable-label-wrap">
              <span class="enable-title">{{ $t('oauthEnableProvider') }}</span>
              <span class="enable-subtitle">({{ activeOauthProviderMeta.name }} SSO)</span>
            </div>
            <el-switch v-model="oauthForm.enabled" />
          </div>

          <!-- 双列响应式网格表单 (2-Column Grid Form) -->
          <div class="oauth-grid-form">
            <!-- Custom: Provider Name & Scope -->
            <template v-if="activeOauthProviderKey === 'custom'">
              <div class="grid-field">
                <div class="field-label">{{ $t('oauthCustomName') }} <span class="required-star">*</span></div>
                <el-input v-model="oauthForm.name" :placeholder="$t('oauthCustomName')" clearable />
              </div>
              <div class="grid-field">
                <div class="field-label">{{ $t('oauthScope') }}</div>
                <el-input v-model="oauthForm.scope" placeholder="openid email profile" clearable />
              </div>
            </template>

            <!-- Client ID (All Providers) -->
            <div class="grid-field">
              <div class="field-label">
                {{ $t('oauthClientId') }} <span class="required-star">*</span>
              </div>
              <el-input v-model="oauthForm.clientId" :placeholder="$t('oauthClientId')" clearable />
            </div>

            <!-- Client Secret (All Providers) -->
            <div class="grid-field">
              <div class="field-label">
                {{ $t('oauthClientSecret') }} <span v-if="activeOauthProviderKey !== 'apple'" class="required-star">*</span>
              </div>
              <el-input v-model="oauthForm.clientSecret" type="password" show-password :placeholder="$t('oauthClientSecret')" clearable />
            </div>

            <!-- Microsoft: Tenant & Scope -->
            <template v-if="activeOauthProviderKey === 'microsoft'">
              <div class="grid-field">
                <div class="field-label">{{ $t('oauthTenant') }}</div>
                <el-input v-model="oauthForm.tenant" placeholder="common / organizations / consumers" clearable />
              </div>
              <div class="grid-field">
                <div class="field-label">{{ $t('oauthScope') }}</div>
                <el-input v-model="oauthForm.scope" placeholder="openid email profile" clearable />
              </div>
            </template>

            <!-- Apple: Team ID & Key ID -->
            <template v-if="activeOauthProviderKey === 'apple'">
              <div class="grid-field">
                <div class="field-label">{{ $t('oauthTeamId') }} <span class="required-star">*</span></div>
                <el-input v-model="oauthForm.teamId" :placeholder="$t('oauthTeamId')" clearable />
              </div>
              <div class="grid-field">
                <div class="field-label">{{ $t('oauthKeyId') }} <span class="required-star">*</span></div>
                <el-input v-model="oauthForm.keyId" :placeholder="$t('oauthKeyId')" clearable />
              </div>
            </template>

            <!-- Custom: Auth URL & Token URL -->
            <template v-if="activeOauthProviderKey === 'custom'">
              <div class="grid-field">
                <div class="field-label">
                  {{ $t('oauthAuthUrl') }} <span class="required-star">*</span>
                </div>
                <el-input v-model="oauthForm.authUrl" placeholder="https://sso.example.com/oauth/authorize" clearable />
              </div>
              <div class="grid-field">
                <div class="field-label">
                  {{ $t('oauthTokenUrl') }} <span class="required-star">*</span>
                </div>
                <el-input v-model="oauthForm.tokenUrl" placeholder="https://sso.example.com/oauth/token" clearable />
              </div>
              <div class="grid-field col-span-2">
                <div class="field-label">
                  {{ $t('oauthUserInfoUrl') }} <span class="required-star">*</span>
                </div>
                <el-input v-model="oauthForm.userInfoUrl" placeholder="https://sso.example.com/oauth/userinfo" clearable />
              </div>
            </template>
          </div>

          <!-- 回调地址单行 (纯净无灰底方框) -->
          <div class="oauth-callback-row">
            <div class="callback-label-group">
              <span class="callback-label">{{ $t('oauthCallbackUrl') }}:</span>
              <code class="callback-code" :title="currentProviderCallbackUrl">{{ currentProviderCallbackUrl }}</code>
            </div>
            <el-tooltip :content="$t('oauthCallbackTip')" placement="top">
              <el-button size="small" text type="primary" class="copy-callback-btn" @click="copyOauthRedirectUri">
                <Icon icon="fluent:copy-20-regular" width="14" height="14" style="margin-right: 4px;" />
                <span>{{ $t('copy') }}</span>
              </el-button>
            </el-tooltip>
          </div>
        </div>
        <template #footer>
          <div class="dialog-footer" style="display: flex; justify-content: space-between; align-items: center;">
            <div>
              <el-button
                class="opt-btn-inline"
                size="default"
                :loading="testingOauth"
                :disabled="!oauthForm.clientId"
                @click="handleTestOauthProvider"
              >
                <Icon icon="fluent:flash-checkmark-24-filled" width="14" height="14" style="margin-right: 4px;" />
                {{ $t('oauthTestConnectivity') }}
              </el-button>
            </div>
            <div style="display: flex; gap: 10px;">
              <el-button @click="oauthConfigDialogShow = false">{{ $t('cancel') }}</el-button>
              <el-button type="primary" :loading="settingLoading" @click="saveOauthProviderConfig">
                {{ $t('save') }}
              </el-button>
            </div>
          </div>
        </template>
      </el-dialog>

    </el-scrollbar>
  </div>
</template>

<script setup>
import StorageProbeSteps from "@/components/StorageProbeSteps.vue";
import {computed, defineOptions, nextTick, onMounted, onUnmounted, reactive, ref, watch} from "vue";
import {deleteBackground, setBackground, setBlackList, settingQuery, settingSet, sendWelcomeEmail, sendGlobalEmail, getGlobalEmailConfig, testS3Setting, getDbStatus, testDbSetting, scanStorage, cleanupStorage, testAiSetting, fetchAiModels, verifyOauthProvider} from "@/request/setting.js";
import { roleRoleList } from "@/request/role.js";
import { WELCOME_TEMPLATES, getWelcomeTemplate, DEFAULT_WELCOME_SUBJECT, DEFAULT_WELCOME_CONTENT } from "@/const/welcome-templates.js";
import { getAnnouncementTemplate } from "@/const/announcement-templates.js";
import { testTelegramBot } from "@/request/my.js";
import {useSettingStore} from "@/store/setting.js";
import {useUiStore} from "@/store/ui.js";
import {useUserStore} from "@/store/user.js";
import {useAccountStore} from "@/store/account.js";
import {Icon} from "@iconify/vue";
import {cvtR2Url} from "@/utils/convert.js";
import {storeToRefs} from "pinia";
import {debounce} from 'lodash-es'
import {isDomain, isEmail} from "@/utils/verify-utils.js";
import loading from "@/components/loading/index.vue";
import tinyEditor from "@/components/tiny-editor/index.vue";
import ShadowHtml from "@/components/shadow-html/index.vue";
import {getTextWidth} from "@/utils/text.js";
import {fileToBase64} from "@/utils/file-utils.js";
import {formatDetailDate} from "@/utils/day.js";
import {isSameTabIdentity, resolveTabSession} from '@/utils/tab-session.js'
import {retainStorageProbeTimes} from '@/utils/storage-probe-history.js'
import {useI18n} from 'vue-i18n';
import {useRouter} from 'vue-router';
import {getRoleGroupSlug} from '@/utils/role-utils.js';
import {ElMessageBox, ElMessage} from "element-plus";
import { APP_VERSION } from "@/const/version.js";
import { getOfficialLink } from "@/const/links-const.js";
import { ENABLE_OAUTH_INTEGRATION } from "@/const/feature-flags.js";

defineOptions({
  name: 'sys-setting'
})

const currentVersion = APP_VERSION;
const hasUpdate = ref(false)
let getUpdateErrorCount = 1;
const {t, locale} = useI18n();
const firstLoading = ref(true)
const settingReady = ref(false)
const dbStatusInfo = ref(null)
const isDualDb = computed(() => {
  if (dbStatusInfo.value && typeof dbStatusInfo.value.isDual === 'boolean') {
    return dbStatusInfo.value.isDual
  }
  return Boolean(setting.value?.isDual)
})
const dbConfigShow = ref(false)
const dbForm = reactive({
  provider: 'turso',
  enabled: 0,
  endpoint: '',
  token: '',
  name: '',
  target: 'mail'
})
const testingDb = ref(false)
const dbTestResult = ref(null)
const clearDbLoading = ref(false)
const testingStorageQuick = ref(false)
const dbDomainsDetailShow = ref(false)
const scanningDbDomains = ref(false)
const dbTutorialShow = ref(false)
const tutorialActiveTab = ref('turso')

const attachmentRuleShow = ref(false)
const attachmentRuleForm = reactive({
  policy: 0,
  maxSizeMb: 25,
  cascadeDelete: 1
})

const storageScanShow = ref(false)
const scanningStorage = ref(false)
const storageScanResult = ref(null)
const probeLabels = computed(() => ({
  kv: t('storageProbeHistory.names.kv'),
  d1: t('storageProbeHistory.names.d1'),
  byo: t('storageProbeHistory.names.byo'),
  orphans: t('storageProbeHistory.names.orphans'),
  deletionQueue: t('storageProbeHistory.names.deletionQueue'),
  inboundRawCleanup: t('storageProbeHistory.names.inboundRawCleanup'),
  s3: t('storageProbeHistory.names.s3'),
  engine: t('storageProbeHistory.names.engine'),
  settings: t('storageProbeHistory.names.settings')
}))
const probeStatuses = computed(() => ({
  ok: t('storageProbeHistory.status.ok'),
  unknown: t('storageProbeHistory.status.unknown'),
  partial: t('storageProbeHistory.status.partial'),
  error: t('storageProbeHistory.status.error'),
  not_configured: t('storageProbeHistory.status.not_configured')
}))
const cleaningStorage = ref(false)

const backgroundImage = ref('')
const localUpShow = ref(false)

const accountStore = useAccountStore();
const userStore = useUserStore();
const editTitleShow = ref(false)
const editAuthI18nShow = ref(false)
const alertColorTab = ref('green')
const selectedScenario = ref('loginSuccess')
const currentEditingLang = ref('zh')

const createDefaultAuthLangObj = () => ({
  loginSuccess: '',
  registerSuccess: '',
  invalidCredentials: '',
  passwordMismatch: '',
  noLandingNodes: '',
  noNewNodes: '',
  alertPosition: 'top-right',
  alertOffset: 40,
  alertDuration: 4000
})

const authI18nForm = reactive({
  zh: createDefaultAuthLangObj(),
  en: createDefaultAuthLangObj()
})
const resendTokenFormShow = ref(false)
const blackFormShow = ref(false)
const aiCodeFilterShow = ref(false)
const r2DomainShow = ref(false)
const turnstileShow = ref(false)
const tgSettingShow = ref(false)
const noticePopupShow = ref(false)
const thirdEmailShow = ref(false)
const forwardRulesShow = ref(false)
const emailPrefixShow = ref(false)
const showResendList = ref(false)
const settingStore = useSettingStore();
const uiStore = useUiStore();
const {settings: setting} = storeToRefs(settingStore);
const legalSettingsExpanded = ref(false)
const legalSettingsFields = [
  { key: 'operatorName', label: 'adminOperatorName', required: true, max: 200 },
  { key: 'operatorCountry', label: 'adminOperatorCountry', required: true, max: 120 },
  { key: 'contactEmail', label: 'adminContactEmail', required: true, max: 320 },
  { key: 'policyVersion', label: 'adminPolicyVersion', required: true, max: 120 },
  { key: 'contactAddress', label: 'adminContactAddress', required: false, max: 500 },
  { key: 'termsUrl', label: 'adminTermsUrl', required: true, max: 2048 },
  { key: 'privacyUrl', label: 'adminPrivacyUrl', required: true, max: 2048 },
  { key: 'recipientsUrl', label: 'adminRecipientsUrl', required: false, max: 2048 },
  { key: 'retentionUrl', label: 'adminRetentionUrl', required: false, max: 2048 }
]
const contentProcessingFields = [
  { key: 'verificationCodeEnabled', label: 'adminVerificationCode' },
  { key: 'translationEnabled', label: 'adminTranslation' },
  { key: 'ocrEnabled', label: 'adminOcr' },
  { key: 'publicTranslationFallbackEnabled', label: 'adminPublicFallback', unavailable: true }
]
const legalSettingsForm = reactive({
  ...Object.fromEntries(legalSettingsFields.map(field => [field.key, ''])),
  contentProcessing: readContentProcessing({})
})
const legalRegistrationReady = computed(() => isLegalRegistrationReady(setting.value))

function isLegalHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch (_) {
    return false;
  }
}

function isLegalRegistrationReady(source = {}) {
  const value = key => typeof source?.[key] === 'string' ? source[key].trim() : '';
  return ['operatorName', 'operatorCountry', 'policyVersion'].every(key => Boolean(value(key)))
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value('contactEmail'))
    && isLegalHttpsUrl(value('termsUrl')) && isLegalHttpsUrl(value('privacyUrl'));
}

function readContentProcessing(value) {
  let source = value;
  if (typeof source === 'string') {
    try { source = JSON.parse(source); } catch (_) { source = {}; }
  }
  if (!source || typeof source !== 'object' || Array.isArray(source)) source = {};
  return {
    verificationCodeEnabled: source.verificationCodeEnabled === true,
    translationEnabled: source.translationEnabled === true,
    ocrEnabled: source.ocrEnabled === true,
    publicTranslationFallbackEnabled: false,
    noticeUrl: typeof source.noticeUrl === 'string' ? source.noticeUrl : ''
  };
}

function canEnableContentProcessing(source, key) {
  if (key === 'publicTranslationFallbackEnabled') return false;
  if (!isLegalHttpsUrl(source?.noticeUrl)) return false;
  return key !== 'ocrEnabled' || source.translationEnabled === true;
}

function changeContentProcessing(key, enabled) {
  const processing = legalSettingsForm.contentProcessing;
  if (key === 'publicTranslationFallbackEnabled') {
    processing.publicTranslationFallbackEnabled = false;
    return;
  }
  if (enabled && !canEnableContentProcessing(processing, key)) return;
  processing[key] = enabled === true;
  if (key === 'translationEnabled' && !enabled) {
    processing.ocrEnabled = false;
    processing.publicTranslationFallbackEnabled = false;
  }
}

function resetLegalSettingsForm(source = {}) {
  for (const field of legalSettingsFields) {
    legalSettingsForm[field.key] = typeof source[field.key] === 'string' ? source[field.key] : '';
  }
  legalSettingsForm.contentProcessing = readContentProcessing(source.contentProcessing);
}

function createLegalSettingsPayload(source) {
  const payload = Object.fromEntries(legalSettingsFields.map(field => [field.key,
    typeof source?.[field.key] === 'string' ? source[field.key].trim().slice(0, field.max) : ''
  ]));
  const content = readContentProcessing(source?.contentProcessing);
  content.noticeUrl = content.noticeUrl.trim();
  if (!content.translationEnabled) {
    content.ocrEnabled = false;
    content.publicTranslationFallbackEnabled = false;
  }
  return { ...payload, contentProcessing: content };
}

function legalSettingsError(payload) {
  if (payload.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.contactEmail)) return 'adminInvalidEmail';
  if (['termsUrl', 'privacyUrl', 'recipientsUrl', 'retentionUrl'].some(key => payload[key] && !isLegalHttpsUrl(payload[key]))) return 'adminInvalidUrl';
  const content = payload.contentProcessing;
  if (content.noticeUrl && !isLegalHttpsUrl(content.noticeUrl)) return 'adminInvalidUrl';
  if (contentProcessingFields.some(field => content[field.key]) && !isLegalHttpsUrl(content.noticeUrl)) return 'adminNoticeRequired';
  return '';
}

function saveLegalSettings() {
  if (settingLoading.value || !settingReady.value) return;
  const payload = createLegalSettingsPayload(legalSettingsForm);
  const error = legalSettingsError(payload);
  if (error) {
    ElMessage.warning(t(`legalNotice.${error}`));
    return;
  }
  if (!isLegalRegistrationReady(payload)) payload.register = 1;
  editSetting(payload);
}

function beforeRegisterChange() {
  if (!legalRegistrationReady.value) {
    legalSettingsExpanded.value = true;
    ElMessage.info(t('legalNotice.adminRequiredHint'));
    return false;
  }
  return beforeChange();
}

const activeUiTab = ref('dynamic')
const OAUTH_PROVIDERS_LIST = [
  { key: 'github', label: 'GitHub', icon: 'mdi:github' },
  { key: 'google', label: 'Google', icon: 'logos:google-icon' },
  { key: 'microsoft', label: 'Microsoft', icon: 'logos:microsoft-icon' },
  { key: 'apple', label: 'Apple', icon: 'ic:baseline-apple' },
  { key: 'custom', label: 'Custom', icon: 'fluent:shield-keyhole-20-filled' }
];

const oauthConfigDialogShow = ref(false);
const activeOauthProviderKey = ref('github');
const testingOauth = ref(false);

const oauthForm = reactive({
  enabled: true,
  clientId: '',
  clientSecret: '',
  tenant: 'common',
  teamId: '',
  keyId: '',
  name: '',
  authUrl: '',
  tokenUrl: '',
  userInfoUrl: '',
  scope: 'openid email profile'
});

function getParsedOauthProviders() {
  let providers = setting.value?.oauthProviders;
  if (typeof providers === 'string') {
    try { providers = JSON.parse(providers); } catch (_) { providers = {}; }
  } else if (!providers || typeof providers !== 'object') {
    providers = {};
  }
  return providers;
}

function isOauthProviderConfigured(key) {
  const providers = getParsedOauthProviders();
  const cfg = providers[key];
  if (!cfg) return false;
  return Boolean(cfg.clientId && typeof cfg.clientId === 'string' && cfg.clientId.trim() !== '');
}

function isOauthProviderEnabled(key) {
  const providers = getParsedOauthProviders();
  const cfg = providers[key];
  if (!cfg) return false;
  return cfg.enabled === true || cfg.enabled === 1;
}

async function handleOauthMasterSwitchChange(val) {
  await changeField('oauthLoginEnabled', val);
  if (val === 1) {
    const configuredCount = OAUTH_PROVIDERS_LIST.filter(p => isOauthProviderConfigured(p.key)).length;
    const enabledCount = OAUTH_PROVIDERS_LIST.filter(p => isOauthProviderEnabled(p.key)).length;
    if (configuredCount === 0) {
      ElMessage.warning(t('oauthNoProviderConfiguredWarning'));
    } else if (enabledCount === 0) {
      ElMessage.warning(t('oauthNoProviderEnabledWarning'));
    } else {
      ElMessage.success(t('saveSuccessMsg'));
    }
  } else {
    ElMessage.success(t('saveSuccessMsg'));
  }
}

async function toggleOauthProviderQuick(providerKey, val) {
  const providers = { ...getParsedOauthProviders() };
  if (!providers[providerKey]) {
    providers[providerKey] = { enabled: val, clientId: '' };
  } else {
    providers[providerKey] = { ...providers[providerKey], enabled: val };
  }
  setting.value.oauthProviders = providers;
  await changeField('oauthProviders', providers);

  // 开启单个已配置 Provider 时，如果主开关未开，自动同步开启主开关并提示
  if (val && !setting.value.oauthLoginEnabled) {
    setting.value.oauthLoginEnabled = 1;
    await changeField('oauthLoginEnabled', 1);
    ElMessage.info(t('oauthMasterSwitchAutoEnabled'));
  } else {
    ElMessage.success(t('saveSuccessMsg'));
  }
}

function getCustomOauthTitle() {
  const providers = getParsedOauthProviders();
  if (providers.custom?.name) {
    return providers.custom.name;
  }
  return t('oauthCustomTitle') || 'Custom SSO';
}

const activeOauthProviderMeta = computed(() => {
  const item = OAUTH_PROVIDERS_LIST.find(p => p.key === activeOauthProviderKey.value);
  if (!item) return { key: 'github', name: 'GitHub', icon: 'mdi:github' };
  if (item.key === 'custom') {
    return { key: 'custom', name: getCustomOauthTitle(), icon: item.icon };
  }
  return { key: item.key, name: item.label, icon: item.icon };
});

const currentProviderCallbackUrl = computed(() => {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mail.epocanvas.com';
  return `${origin}/api/oauth/callback/${activeOauthProviderKey.value}`;
});

function openOauthProviderModal(providerKey) {
  activeOauthProviderKey.value = providerKey;
  const providers = getParsedOauthProviders();
  const cfg = providers[providerKey] || {};

  oauthForm.enabled = cfg.enabled !== false && cfg.enabled !== 0;
  oauthForm.clientId = cfg.clientId || '';
  oauthForm.clientSecret = cfg.clientSecret || '';
  oauthForm.tenant = cfg.tenant || 'common';
  oauthForm.teamId = cfg.teamId || '';
  oauthForm.keyId = cfg.keyId || '';
  oauthForm.name = cfg.name || '';
  oauthForm.authUrl = cfg.authUrl || '';
  oauthForm.tokenUrl = cfg.tokenUrl || '';
  oauthForm.userInfoUrl = cfg.userInfoUrl || '';
  oauthForm.scope = cfg.scope || (providerKey === 'github' ? 'read:user user:email' : (providerKey === 'apple' ? 'name email' : 'openid email profile'));

  oauthConfigDialogShow.value = true;
}

function copyOauthRedirectUri() {
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    navigator.clipboard.writeText(currentProviderCallbackUrl.value).then(() => {
      ElMessage.success(t('copySuccess') || 'Copied');
    }).catch(() => {
      ElMessage.info(currentProviderCallbackUrl.value);
    });
  }
}

function isValidHttpUrl(str) {
  if (!str || typeof str !== 'string') return false;
  try {
    const url = new URL(str);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function validateOauthForm(providerKey, form) {
  const isEnabled = form.enabled === true || form.enabled === 1;

  if (isEnabled) {
    const clientId = form.clientId?.trim() || '';
    if (!clientId || clientId.length < 3) {
      ElMessage.warning(t('oauthClientIdRequired'));
      return false;
    }
    if (clientId.length > 256 || /\s/.test(clientId)) {
      ElMessage.warning(t('oauthClientIdInvalid'));
      return false;
    }

    if (providerKey !== 'apple') {
      const clientSecret = form.clientSecret?.trim() || '';
      if (!clientSecret || clientSecret.length < 6) {
        ElMessage.warning(t('oauthClientSecretRequired'));
        return false;
      }
      if (clientSecret.length > 512 || /^\s+$/.test(clientSecret)) {
        ElMessage.warning(t('oauthClientSecretInvalid'));
        return false;
      }
    }

    if (providerKey === 'microsoft') {
      const tenant = form.tenant?.trim() || 'common';
      if (!/^[a-zA-Z0-9.\-_]{1,128}$/.test(tenant)) {
        ElMessage.warning(t('oauthTenantFormatError'));
        return false;
      }
    }

    if (providerKey === 'apple') {
      const teamId = form.teamId?.trim() || '';
      const keyId = form.keyId?.trim() || '';
      if (!teamId || !/^[A-Za-z0-9]{10}$/.test(teamId)) {
        ElMessage.warning(t('oauthAppleTeamIdInvalid'));
        return false;
      }
      if (!keyId || !/^[A-Za-z0-9]{10}$/.test(keyId)) {
        ElMessage.warning(t('oauthAppleKeyIdInvalid'));
        return false;
      }
    }

    if (providerKey === 'custom') {
      const name = form.name?.trim() || '';
      if (!name || name.length < 2 || name.length > 40) {
        ElMessage.warning(t('oauthCustomNameRequired'));
        return false;
      }
      if (!isValidHttpUrl(form.authUrl?.trim())) {
        ElMessage.warning(t('oauthAuthUrlInvalid'));
        return false;
      }
      if (!isValidHttpUrl(form.tokenUrl?.trim())) {
        ElMessage.warning(t('oauthTokenUrlInvalid'));
        return false;
      }
      if (!isValidHttpUrl(form.userInfoUrl?.trim())) {
        ElMessage.warning(t('oauthUserInfoUrlInvalid'));
        return false;
      }
    }
  } else {
    // 禁用模式下，如果填写了自定义端点但格式明显错误，予以拦截提示以防乱填
    if (providerKey === 'custom') {
      if (form.authUrl?.trim() && !isValidHttpUrl(form.authUrl.trim())) {
        ElMessage.warning(t('oauthAuthUrlInvalid'));
        return false;
      }
      if (form.tokenUrl?.trim() && !isValidHttpUrl(form.tokenUrl.trim())) {
        ElMessage.warning(t('oauthTokenUrlInvalid'));
        return false;
      }
      if (form.userInfoUrl?.trim() && !isValidHttpUrl(form.userInfoUrl.trim())) {
        ElMessage.warning(t('oauthUserInfoUrlInvalid'));
        return false;
      }
    }
    if (providerKey === 'apple') {
      if (form.teamId?.trim() && !/^[A-Za-z0-9]{10}$/.test(form.teamId.trim())) {
        ElMessage.warning(t('oauthAppleTeamIdInvalid'));
        return false;
      }
      if (form.keyId?.trim() && !/^[A-Za-z0-9]{10}$/.test(form.keyId.trim())) {
        ElMessage.warning(t('oauthAppleKeyIdInvalid'));
        return false;
      }
    }
  }

  return true;
}

async function handleTestOauthProvider() {
  if (!oauthForm.clientId) {
    ElMessage.warning(t('oauthClientIdRequired'));
    return;
  }
  if (!validateOauthForm(activeOauthProviderKey.value, oauthForm)) {
    return;
  }
  testingOauth.value = true;
  try {
    const res = await verifyOauthProvider(activeOauthProviderKey.value, {
      ...oauthForm
    });
    if (res?.data?.success) {
      ElMessage.success(t('oauthTestSuccess') || 'Connection verified');
    } else {
      ElMessage.warning(res?.data?.message || t('oauthTestFailed') || 'Verification failed');
    }
  } catch (err) {
    ElMessage.error(err.message || t('oauthTestFailed') || 'Test failed');
  } finally {
    testingOauth.value = false;
  }
}

async function saveOauthProviderConfig() {
  if (!validateOauthForm(activeOauthProviderKey.value, oauthForm)) {
    return;
  }

  const providers = { ...getParsedOauthProviders() };
  providers[activeOauthProviderKey.value] = {
    enabled: oauthForm.enabled,
    clientId: oauthForm.clientId?.trim() || '',
    clientSecret: oauthForm.clientSecret?.trim() || '',
    tenant: oauthForm.tenant?.trim() || 'common',
    teamId: oauthForm.teamId?.trim() || '',
    keyId: oauthForm.keyId?.trim() || '',
    name: oauthForm.name?.trim() || '',
    authUrl: oauthForm.authUrl?.trim() || '',
    tokenUrl: oauthForm.tokenUrl?.trim() || '',
    userInfoUrl: oauthForm.userInfoUrl?.trim() || '',
    scope: oauthForm.scope?.trim() || ''
  };

  setting.value.oauthProviders = providers;
  await changeField('oauthProviders', providers);

  // 保存开启状态时，若总开关关闭，自动同步开启总开关并告知
  if (oauthForm.enabled && !setting.value.oauthLoginEnabled) {
    setting.value.oauthLoginEnabled = 1;
    await changeField('oauthLoginEnabled', 1);
    ElMessage.info(t('oauthMasterSwitchAutoEnabled'));
  } else {
    ElMessage.success(t('saveSuccessMsg'));
  }

  oauthConfigDialogShow.value = false;
}

const router = useRouter();
const currentRoleSlug = computed(() => getRoleGroupSlug(userStore.user || userStore.userInfo) || 'admin');

const editTitle = ref('')
const settingLoading = ref(false)
const clearS3Loading = ref(false)
const r2DomainInput = ref('')
const loginOpacity = ref(0)
const minEmailPrefix = ref(0)
const emailPrefixFilter = ref([])
const backgroundUrl = ref('')
let backgroundFile = {}
const showSetBackground = ref(false)
let regVerifyCount = ref(1)
let addVerifyCount = ref(1)
let backup = '{}'
const addS3Show = ref(false)
const addVerifyCountShow = ref(false)
const regVerifyCountShow = ref(false)
const resendTokenForm = reactive({
  domain: '',
  token: '',
})
const turnstileForm = reactive({
  siteKey: '',
  secretKey: ''
})

const s3 = reactive({
  bucket: '',
  endpoint: '',
  region: '',
  s3AccessKey: '',
  s3SecretKey: '',
  forcePathStyle: 1,
  customDomain: '',
  provider: 'backblaze'
})
const testingS3 = ref(false)
const s3TestResult = ref(null)

const aiHubDialogShow = ref(false)
const testingAiInHub = ref(false)
const fetchingModels = ref(false)
const detectedModelsList = ref([])
const dialogDetectedModels = ref([])
const modelLatencyMap = ref({})

const setModelLatency = (model, ms) => {
  if (!model || ms === undefined || ms === null) return
  modelLatencyMap.value = {
    ...modelLatencyMap.value,
    [model]: Math.round(ms)
  }
}

const getModelLatency = (model) => {
  return modelLatencyMap.value[model] || null
}

const aiHubForm = reactive({
  aiApiKey: '',
  aiApiUrl: '',
  aiModel: '',
  aiModelsList: []
})

const poolMaxCollapseTags = ref(1)
const aiModelsPoolSelectRef = ref(null)

const poolTagFont = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

const updatePoolMaxCollapseTags = () => {
  const list = aiHubForm.aiModelsList
  if (!Array.isArray(list) || list.length <= 1) {
    poolMaxCollapseTags.value = 1
    return
  }

  // Available width inside select wrapper
  let availableWidth = 310
  if (aiModelsPoolSelectRef.value?.$el) {
    const wrapper = aiModelsPoolSelectRef.value.$el.querySelector('.el-select__wrapper')
    if (wrapper && wrapper.clientWidth > 0) {
      // clientWidth minus horizontal padding (22px) + prefix (~24px) + suffix clear/arrow (~28px) + gap safety (6px)
      availableWidth = Math.max(100, wrapper.clientWidth - 80)
    }
  }

  const total = list.length
  // Each tag width: textWidth + tag padding (12px) + border (2px) + close icon (~16px) = textWidth + 30px
  const tagWidths = list.map(m => Math.ceil(getTextWidth(String(m || ''), poolTagFont) + 30))

  // Can all tags fit without any collapse tag?
  const allTagsTotalWidth = tagWidths.reduce((a, b) => a + b, 0) + (total - 1) * 5
  if (allTagsTotalWidth <= availableWidth) {
    poolMaxCollapseTags.value = total
    return
  }

  // Find max K (from total - 1 down to 1) that fits together with '+ (total - K)'
  let bestK = 1
  for (let k = total - 1; k >= 1; k--) {
    const omittedCount = total - k
    const collapseText = `+ ${omittedCount}`
    const collapseTagWidth = Math.ceil(getTextWidth(collapseText, poolTagFont) + 14) // 12px padding + 2px border, no close icon
    const tagsWidth = tagWidths.slice(0, k).reduce((a, b) => a + b, 0)
    const gaps = k * 5
    const totalRequired = tagsWidth + collapseTagWidth + gaps
    if (totalRequired <= availableWidth) {
      bestK = k
      break
    }
  }

  poolMaxCollapseTags.value = Math.max(1, bestK)
}

watch(
  () => aiHubForm.aiModelsList,
  () => {
    nextTick(updatePoolMaxCollapseTags)
  },
  { deep: true }
)

onMounted(() => {
  window.addEventListener('resize', updatePoolMaxCollapseTags)
})

onUnmounted(() => {
  window.removeEventListener('resize', updatePoolMaxCollapseTags)
})

const allAvailableModelOptions = computed(() => {
  const isCustom = !!((aiHubForm.aiApiKey && aiHubForm.aiApiKey.trim()) || (aiHubForm.aiApiUrl && aiHubForm.aiApiUrl.trim()))
  const set = new Set()
  if (aiHubForm.aiModel) {
    if (!isCustom || !aiHubForm.aiModel.startsWith('@cf/')) {
      set.add(aiHubForm.aiModel)
    }
  }
  if (Array.isArray(aiHubForm.aiModelsList)) {
    aiHubForm.aiModelsList.forEach(m => {
      if (m && (!isCustom || !m.startsWith('@cf/'))) {
        set.add(m)
      }
    })
  }
  if (Array.isArray(dialogDetectedModels.value)) {
    dialogDetectedModels.value.forEach(m => {
      if (m && (!isCustom || !m.startsWith('@cf/'))) {
        set.add(m)
      }
    })
  }
  if (Array.isArray(detectedModelsList.value)) {
    detectedModelsList.value.forEach(m => {
      if (m && (!isCustom || !m.startsWith('@cf/'))) {
        set.add(m)
      }
    })
  }
  if (isCustom) {
    const fallback = ['deepseek-chat', 'deepseek-reasoner', 'gpt-4o-mini', 'gpt-4o', 'claude-3-5-haiku-20241022', 'gemini-1.5-flash']
    fallback.forEach(m => set.add(m))
  } else {
    const fallback = [
      '@cf/meta/llama-3.3-70b-instruct',
      '@cf/meta/llama-3.1-8b-instruct',
      '@cf/meta/llama-3-8b-instruct',
      '@cf/qwen/qwen1.5-7b-chat',
      '@cf/mistral/mistral-7b-instruct-v0.1'
    ]
    fallback.forEach(m => set.add(m))
  }
  const result = Array.from(set)
  return isCustom ? result.filter(m => !m.startsWith('@cf/')) : result.filter(m => m.startsWith('@cf/'))
})

const maskApiKey = (key) => {
  if (!key) return ''
  const trimmed = key.trim()
  if (trimmed.length <= 8) return '••••••••'
  return `${trimmed.slice(0, 3)}••••••••${trimmed.slice(-4)}`
}

const openAiHubDialog = () => {
  aiHubForm.aiApiKey = setting.value?.aiApiKey || ''
  aiHubForm.aiApiUrl = setting.value?.aiApiUrl || ''
  const isCustom = !!((aiHubForm.aiApiKey && aiHubForm.aiApiKey.trim()) || (aiHubForm.aiApiUrl && aiHubForm.aiApiUrl.trim()))

  let currentModel = setting.value?.aiModel || ''
  if (isCustom && currentModel.startsWith('@cf/')) {
    currentModel = ''
  } else if (!isCustom && (!currentModel || !currentModel.startsWith('@cf/'))) {
    currentModel = '@cf/meta/llama-3.1-8b-instruct'
  }
  aiHubForm.aiModel = currentModel

  const poolStr = setting.value?.aiModels || ''
  if (poolStr) {
    let pool = poolStr.split(',').map(s => s.trim()).filter(Boolean)
    if (isCustom) {
      pool = pool.filter(m => !m.startsWith('@cf/'))
    } else {
      pool = pool.filter(m => m.startsWith('@cf/'))
    }
    aiHubForm.aiModelsList = pool.length > 0 ? pool : (currentModel ? [currentModel] : [])
  } else if (currentModel) {
    aiHubForm.aiModelsList = [currentModel]
  } else {
    aiHubForm.aiModelsList = []
  }

  aiHubDialogShow.value = true
  nextTick(() => {
    updatePoolMaxCollapseTags()
    setTimeout(updatePoolMaxCollapseTags, 100)
    setTimeout(updatePoolMaxCollapseTags, 300)
  })
  // 遵循规范：默认不进行连通性测试，一开始直接展示可用模型，杜绝自动触发网络请求与 API 消耗
}

let endpointDebounceTimer = null
const handleEndpointOrKeyChange = () => {
  if (endpointDebounceTimer) clearTimeout(endpointDebounceTimer)
  endpointDebounceTimer = setTimeout(() => {
    onEndpointOrKeyUpdated()
  }, 300)
}

const onEndpointOrKeyUpdated = () => {
  const isCustom = !!((aiHubForm.aiApiKey && aiHubForm.aiApiKey.trim()) || (aiHubForm.aiApiUrl && aiHubForm.aiApiUrl.trim()))
  if (isCustom) {
    if (aiHubForm.aiModel && aiHubForm.aiModel.startsWith('@cf/')) {
      aiHubForm.aiModel = 'deepseek-chat'
    }
    aiHubForm.aiModelsList = aiHubForm.aiModelsList.filter(m => !m.startsWith('@cf/'))
    dialogDetectedModels.value = dialogDetectedModels.value.filter(m => !m.startsWith('@cf/'))
    if (!aiHubForm.aiModel) {
      aiHubForm.aiModel = 'deepseek-chat'
    }
    if (aiHubForm.aiModelsList.length === 0) {
      aiHubForm.aiModelsList = ['deepseek-chat', 'deepseek-reasoner']
    }
  } else {
    if (aiHubForm.aiModel && !aiHubForm.aiModel.startsWith('@cf/')) {
      aiHubForm.aiModel = '@cf/meta/llama-3.1-8b-instruct'
    }
    aiHubForm.aiModelsList = aiHubForm.aiModelsList.filter(m => m.startsWith('@cf/'))
    dialogDetectedModels.value = dialogDetectedModels.value.filter(m => m.startsWith('@cf/'))
    if (aiHubForm.aiModelsList.length === 0) {
      aiHubForm.aiModelsList = ['@cf/meta/llama-3.1-8b-instruct']
    }
  }
}

watch(
  () => [aiHubForm.aiApiUrl, aiHubForm.aiApiKey],
  ([newUrl, newKey], [oldUrl, oldKey]) => {
    if (!aiHubDialogShow.value) return
    if (newUrl === oldUrl && newKey === oldKey) return
    handleEndpointOrKeyChange()
  }
)

const clearFormInDialog = () => {
  aiHubForm.aiApiKey = ''
  aiHubForm.aiApiUrl = ''
  aiHubForm.aiModel = '@cf/meta/llama-3.1-8b-instruct'
  aiHubForm.aiModelsList = ['@cf/meta/llama-3.1-8b-instruct']
  dialogDetectedModels.value = []
}

const deleteAiConfig = () => {
  ElMessageBox.confirm(
    t('aiResetConfirm'),
    t('delete'),
    {
      confirmButtonText: t('confirm'),
      cancelButtonText: t('cancel'),
      type: 'warning'
    }
  ).then(() => {
    editSetting({
      aiApiKey: '',
      aiApiUrl: '',
      aiModel: '@cf/meta/llama-3.1-8b-instruct',
      aiModels: '@cf/meta/llama-3.1-8b-instruct'
    })
    aiHubForm.aiApiKey = ''
    aiHubForm.aiApiUrl = ''
    aiHubForm.aiModel = '@cf/meta/llama-3.1-8b-instruct'
    aiHubForm.aiModelsList = ['@cf/meta/llama-3.1-8b-instruct']
    detectedModelsList.value = []
    dialogDetectedModels.value = []
    ElMessage({
      type: 'success',
      message: t('aiResetSuccess'),
      plain: true
    })
  }).catch(() => {})
}

// 仅在用户主动点击「测试连通性」或保存时，对选中的主模型和模型池模型发起真实连通与测速
const testAiConnectionInHub = () => {
  testingAiInHub.value = true
  const isDialog = aiHubDialogShow.value
  const apiKey = isDialog ? (aiHubForm.aiApiKey || '') : (setting.value?.aiApiKey || '')
  const apiUrl = isDialog ? (aiHubForm.aiApiUrl || '') : (setting.value?.aiApiUrl || '')

  const selectedModel = isDialog ? (aiHubForm.aiModel || '') : (setting.value?.aiModel || '')
  const poolList = isDialog
    ? (Array.isArray(aiHubForm.aiModelsList) ? aiHubForm.aiModelsList : [])
    : (setting.value?.aiModels ? setting.value.aiModels.split(',').map(s => s.trim()) : [])

  const modelsToTest = Array.from(new Set([selectedModel, ...poolList].filter(Boolean)))

  const testPayload = {
    aiApiKey: apiKey,
    aiApiUrl: apiUrl,
    aiModel: selectedModel,
    aiModels: poolList.join(','),
    models: modelsToTest
  }

  testAiSetting(testPayload).then(res => {
    testingAiInHub.value = false
    const resData = res.data || res
    const msg = resData?.message || t('aiTestSuccess')

    if (resData?.modelLatencyMap && typeof resData.modelLatencyMap === 'object') {
      Object.entries(resData.modelLatencyMap).forEach(([m, lat]) => {
        if (lat) setModelLatency(m, lat)
      })
    } else if (resData?.latencyMs) {
      modelsToTest.forEach(m => setModelLatency(m, resData.latencyMs))
    }

    const models = Array.isArray(resData?.models) ? resData.models : []
    const isCustom = !!((apiKey && apiKey.trim()) || (apiUrl && apiUrl.trim()))
    const filteredModels = isCustom ? models.filter(m => !m.startsWith('@cf/')) : models.filter(m => m.startsWith('@cf/'))
    if (filteredModels.length > 0) {
      dialogDetectedModels.value = Array.from(new Set([...dialogDetectedModels.value, ...filteredModels]))
      detectedModelsList.value = Array.from(new Set([...detectedModelsList.value, ...filteredModels]))
    }

    ElMessage({
      type: 'success',
      message: msg,
      plain: true
    })
    // 明确规范：点击测试仅测试并提示，严禁自动保存触发副作用循环
  }).catch(err => {
    testingAiInHub.value = false
    const errMsg = err.response?.data?.message || err.message || t('aiTestFail')
    ElMessage({
      type: 'error',
      message: `${errMsg} ${t('aiTestNeedsConnection')}`,
      plain: true
    })
  })
}

const saveAiHubConfig = (closeDialog = true) => {
  const isCustom = !!((aiHubForm.aiApiKey && aiHubForm.aiApiKey.trim()) || (aiHubForm.aiApiUrl && aiHubForm.aiApiUrl.trim()))
  const modelsPool = Array.isArray(aiHubForm.aiModelsList) ? aiHubForm.aiModelsList.join(',') : (aiHubForm.aiModelsList || '')

  const selectedModel = (aiHubForm.aiModel || '').trim()
  const poolList = Array.isArray(aiHubForm.aiModelsList)
    ? aiHubForm.aiModelsList.filter(Boolean)
    : (modelsPool ? modelsPool.split(',').map(s => s.trim()).filter(Boolean) : [])
  const modelsToTest = Array.from(new Set([selectedModel, ...poolList].filter(Boolean)))

  if (isCustom && modelsToTest.length === 0) {
    ElMessage({
      type: 'warning',
      message: t('aiModelSelectionRequired'),
      plain: true
    })
    return
  }

  // 保存时才对选择的那些模型(被选模型和被圈入池的模型)进行测试并提示
  testingAiInHub.value = true
  const testPayload = {
    aiApiKey: (aiHubForm.aiApiKey || '').trim(),
    aiApiUrl: (aiHubForm.aiApiUrl || '').trim(),
    aiModel: selectedModel,
    aiModels: poolList.join(','),
    models: modelsToTest
  }

  testAiSetting(testPayload).then(res => {
    testingAiInHub.value = false
    const resData = res.data || res

    if (resData?.modelLatencyMap && typeof resData.modelLatencyMap === 'object') {
      Object.entries(resData.modelLatencyMap).forEach(([m, lat]) => {
        if (lat) setModelLatency(m, lat)
      })
    } else if (resData?.latencyMs) {
      modelsToTest.forEach(m => setModelLatency(m, resData.latencyMs))
    }

    editSetting({
      aiApiKey: (aiHubForm.aiApiKey || '').trim(),
      aiApiUrl: (aiHubForm.aiApiUrl || '').trim(),
      aiModel: selectedModel,
      aiModels: poolList.join(',')
    }, true, closeDialog)

    if (closeDialog) {
      aiHubDialogShow.value = false
    }

    ElMessage({
      type: 'success',
      message: t('aiTestSaveSuccess', { msg: resData?.message || '200 OK' }),
      plain: true
    })
  }).catch(err => {
    testingAiInHub.value = false
    const errMsg = err.response?.data?.message || err.message || t('aiTestFail')
    ElMessage({
      type: 'error',
      message: t('aiTestFailedNoSave', { msg: errMsg }),
      plain: true
    })
  })
}


const noticeForm = reactive({
  noticeTitle: '',
  noticeContent: '',
  noticeType: '',
  noticeDuration: '',
  noticePosition: '',
  noticeOffset: 0,
  notice: 0,
  noticeWidth: 0
})
const supportedWelcomeLangs = [
  { key: 'zh', label: '简体中文' },
  { key: 'zh-Hant', label: '正體中文' },
  { key: 'en', label: 'English' },
  { key: 'fr', label: 'Français' },
  { key: 'es', label: 'Español' },
  { key: 'nl', label: 'Nederlands' }
]

const adminDefaultLangKey = computed(() => {
  const l = (settingStore.lang || 'zh').toLowerCase()
  if (l.startsWith('zh-hant') || l.startsWith('zh-tw') || l.startsWith('zh-hk')) return 'zh-Hant'
  if (l.startsWith('zh')) return 'zh'
  if (l.startsWith('fr')) return 'fr'
  if (l.startsWith('es')) return 'es'
  if (l.startsWith('nl')) return 'nl'
  if (l.startsWith('en')) return 'en'
  return 'zh'
})

function getWelcomeLangName(key) {
  const target = supportedWelcomeLangs.find(item => item.key === key)
  return target ? target.label : key
}

const activeWelcomeLang = ref('zh')
const welcomeTemplatesMap = reactive({
  zh: { subject: '', content: '' },
  'zh-Hant': { subject: '', content: '' },
  en: { subject: '', content: '' },
  fr: { subject: '', content: '' },
  es: { subject: '', content: '' },
  nl: { subject: '', content: '' }
})

const welcomeEmailShow = ref(false)
const isWelcomeFullscreen = ref(false)
const welcomeEditorRef = ref(null)
const welcomeEditorFormat = ref('rich') // 'rich' | 'source'
const sendingWelcome = ref(false)
const savingWelcome = ref(false)
const welcomeEmailForm = reactive({
  welcomeSubject: '',
  welcomeContent: '',
  welcomeText: '',
  welcomeExpireDays: 7,
  welcomeAutoSend: 1
})

// Global Announcement Email State
const globalEmailDialogShow = ref(false)
const isGlobalEmailFullscreen = ref(false)
const globalEmailEditorFormat = ref('rich')
const globalEditorRef = ref(null)
const sendingGlobalEmail = ref(false)
const savingGlobalEmail = ref(false)
const availableRoles = ref([])

const globalEmailForm = reactive({
  subject: '',
  content: '',
  text: '',
  targetType: 'all', // 'all' | 'roles'
  targetRoleIds: [],
  expireDays: 30,
  sendToNewUsers: 1,
  isStarred: 1
})

const globalActiveLang = ref('zh')
const globalTemplatesMap = reactive({
  zh: { subject: '', content: '' },
  'zh-Hant': { subject: '', content: '' },
  en: { subject: '', content: '' },
  fr: { subject: '', content: '' },
  es: { subject: '', content: '' },
  nl: { subject: '', content: '' }
})


function collectGlobalTemplates() {
  // Sync current editor content into the active lang slot, then return only fully filled templates
  let currentContent = globalEmailForm.content || ''
  if (globalEmailEditorFormat.value === 'rich' && globalEditorRef.value && globalEditorRef.value.getContent) {
    try {
      const richText = globalEditorRef.value.getContent()
      if (richText !== undefined) currentContent = richText
    } catch (e) {}
  }
  globalTemplatesMap[globalActiveLang.value] = {
    subject: globalEmailForm.subject || '',
    content: currentContent
  }
  const out = {}
  supportedWelcomeLangs.forEach(item => {
    const tpl = globalTemplatesMap[item.key]
    if (tpl && tpl.subject && String(tpl.subject).trim() && tpl.content && String(tpl.content).trim()) {
      out[item.key] = { subject: tpl.subject, content: tpl.content, text: '' }
    }
  })
  return Object.keys(out).length > 0 ? out : null
}

function compileMarkdownToHtml(src) {
  if (!src) return ''
  let text = src.trim()

  // If already HTML container or document, retain as-is
  if (text.startsWith('<div') || text.startsWith('<html') || text.startsWith('<!DOCTYPE') || text.startsWith('<table') || text.startsWith('<section')) {
    return text
  }

  // Extract and preserve code blocks
  const codeBlocks = []
  text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (match, lang, code) => {
    const placeholder = `%%CODE_BLOCK_${codeBlocks.length}%%`
    const escapedCode = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    codeBlocks.push(`<pre style="background: #0f172a; color: #f8fafc; padding: 14px 18px; border-radius: 8px; font-family: 'JetBrains Mono', Consolas, Monaco, monospace; font-size: 13px; overflow-x: auto; margin: 14px 0; line-height: 1.5;"><code>${escapedCode}</code></pre>`)
    return placeholder
  })

  // Headers
  text = text.replace(/^######\s+(.*)$/gm, '<h6 style="font-size: 13px; font-weight: 700; color: #334155; margin: 12px 0 6px;">$1</h6>')
  text = text.replace(/^#####\s+(.*)$/gm, '<h5 style="font-size: 14px; font-weight: 700; color: #334155; margin: 14px 0 6px;">$1</h5>')
  text = text.replace(/^####\s+(.*)$/gm, '<h4 style="font-size: 15px; font-weight: 700; color: #1e293b; margin: 16px 0 8px;">$1</h4>')
  text = text.replace(/^###\s+(.*)$/gm, '<h3 style="font-size: 17px; font-weight: 700; color: #1e293b; margin: 18px 0 8px;">$1</h3>')
  text = text.replace(/^##\s+(.*)$/gm, '<h2 style="font-size: 20px; font-weight: 700; color: #0f172a; margin: 22px 0 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">$1</h2>')
  text = text.replace(/^#\s+(.*)$/gm, '<h1 style="font-size: 24px; font-weight: 800; color: #0f172a; margin: 24px 0 12px; letter-spacing: -0.02em;">$1</h1>')

  // Blockquotes
  text = text.replace(/^>\s+(.*)$/gm, '<blockquote style="border-left: 4px solid #0078D4; background: #f0f9ff; margin: 12px 0; padding: 10px 16px; color: #0369a1; border-radius: 0 8px 8px 0; font-size: 13.5px; line-height: 1.6;">$1</blockquote>')

  // Horizontal rules
  text = text.replace(/^---$/gm, '<hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />')
  text = text.replace(/^\*\*\*$/gm, '<hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />')

  // Bold and Italic
  text = text.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong style="font-weight: 700; color: #0f172a;">$1</strong>')
  text = text.replace(/__(.*?)__/g, '<strong style="font-weight: 700; color: #0f172a;">$1</strong>')
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>')
  text = text.replace(/_(.*?)_/g, '<em>$1</em>')

  // Inline code
  text = text.replace(/`([^`]+)`/g, '<code style="background: #f1f5f9; color: #0284c7; padding: 2px 6px; border-radius: 4px; font-size: 12.5px; font-family: monospace;">$1</code>')

  // Links
  text = text.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" style="color: #0078D4; text-decoration: underline; font-weight: 500;">$1</a>')

  // Unordered list items
  text = text.replace(/^[\t ]*[-*+][\t ]+(.*)$/gm, '<li>$1</li>')
  text = text.replace(/(<li>[\s\S]*?<\/li>[\n\r]*)+/g, (match) => `<ul style="margin: 12px 0 12px 24px; padding: 0; color: #334155; font-size: 14px; line-height: 1.65;">\n${match.trim()}\n</ul>\n`)

  // Paragraphs
  const paragraphs = text.split(/\n{2,}/).map(p => {
    p = p.trim()
    if (!p) return ''
    if (p.startsWith('<h') || p.startsWith('<blockquote') || p.startsWith('<pre') || p.startsWith('<ul') || p.startsWith('<ol') || p.startsWith('<hr') || p.startsWith('<div') || p.startsWith('%%CODE_BLOCK_')) {
      return p
    }
    return `<p style="margin: 10px 0; font-size: 14px; line-height: 1.7; color: #334155;">${p.replace(/\n/g, '<br/>')}</p>`
  }).filter(Boolean).join('\n')

  let result = paragraphs
  codeBlocks.forEach((block, idx) => {
    result = result.replace(`%%CODE_BLOCK_${idx}%%`, block)
  })

  // Wrap in a Microsoft Fluent styled card container if not already wrapped
  if (!result.includes('max-width:')) {
    result = `<div style="max-width: 680px; margin: 0 auto; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.6; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; padding: 28px 32px; box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.05);">\n${result}\n</div>`
  }

  return result
}

const regKeyOptions = computed(() => [
  {label: t('enable'), value: 0},
  {label: t('disable'), value: 1},
  {label: t('optional'), value: 2},
])

const blackListForm = ref({
  blackSubject: [],
  blackContent: [],
  blackFrom: []
})
const aiCodeFilter = ref([])

const authRefreshOptions = computed(() => [
  {label: t('disable'), value: 0},
  {label: '3s', value: 3},
  {label: '5s', value: 5},
  {label: '10s', value: 10},
  {label: '15s', value: 15},
  {label: '20s', value: 20},
])

const tgChatId = ref([])
const customDomain = ref('')
const tgBotStatus = ref(0)
const tgBotToken = ref('')
const forwardEmail = ref([])
const forwardStatus = ref(0)
const emailColumnWidth = ref(0)
const tokenColumnWidth = ref(0)
const ruleType = ref(0)
const ruleEmail = ref([])
const tgMsgFrom = ref('')
const tgMsgTo = ref('')
const tgMsgText = ref('')

const tgMsgFromOption = computed(() => [{label: t('show'), value: 'show'}, {label: t('hide'), value: 'hide'}, {label: t('onlyName'), value:'only-name'}])
const tgMsgToOption = computed(() => [{label: t('show'), value: 'show'}, {label: t('hide'), value: 'hide'}])
const tgMsgTextOption = computed(() => [{label: t('show'), value: 'show'}, {label: t('hide'), value: 'hide'}])

// Measure all options, so changing the selection never changes the control width.
const regKeySelectWidth = computed(() => `${Math.ceil(Math.max(96, ...regKeyOptions.value.map(item => getTextWidth(item.label, '13px sans-serif') + 40)))}px`);
const verificationSelectWidth = computed(() => `${Math.ceil(Math.max(96, ...['enable', 'disable', 'rulesVerify'].map(key => getTextWidth(t(key), '14px sans-serif') + 40)))}px`);

const mailModeOptions = computed(() => [
  { value: 1, label: `${t('allMailMode')} (Level 1)` },
  { value: 0, label: `${t('privacyMailMode')} (Level 2 [${t('recommendedTag')}])` },
  { value: 2, label: `${t('encryptedMailMode')} (Level 3)` }
]);

// Use the longest translated option, with a narrow-screen CSS cap.
const mailModeFixedSelectWidth = computed(() => `${Math.ceil(Math.max(210, ...mailModeOptions.value.map(item => getTextWidth(item.label, '12px sans-serif') + 40)))}px`);
const mailModeFontSize = '12px';

const currentMailModeSecurityBadge = computed(() => {
  const m = Number(setting.value?.allMailMode);
  if (m === 2) {
    return {
      levelText: t('privacyLevel3Text'),
      tagType: 'success',
      icon: 'fluent:shield-lock-16-filled',
      tooltip: t('privacyLevel3Tooltip')
    };
  }
  if (m === 1) {
    return {
      levelText: t('privacyLevel1Text'),
      tagType: 'info',
      icon: 'fluent:lock-open-16-regular',
      tooltip: t('privacyLevel1Tooltip')
    };
  }
  return {
    levelText: t('privacyLevel2Text'),
    tagType: 'primary',
    icon: 'fluent:shield-checkmark-16-filled',
    tooltip: t('privacyLevel2Tooltip')
  };
});

const forwardRulesTooltip = computed(() => {
  const mode = Number(setting.value?.allMailMode);
  if (mode === 0) {
    return t('forwardRulesPrivacyTooltip');
  }
  if (mode === 2) {
    return t('forwardRulesEncryptedTooltip');
  }
  return t('forwardingRulesDesc');
});

const thirdEmailTooltip = computed(() => {
  const mode = Number(setting.value?.allMailMode);
  if (mode === 2) {
    return t('thirdEmailEncryptedTooltip');
  }
  return t('otherEmailDesc');
});

const previousMailMode = ref(0);

const totpTooltip = computed(() => {
  const mode = Number(setting.value?.allMailMode);
  if (mode === 0) {
    return t('totpModePrivacyDesc');
  }
  if (mode === 2) {
    return t('totpModeEncryptedDesc');
  }
  return t('totpModeAllDesc');
});

const mailModeCurrentTooltip = computed(() => {
  const mode = Number(setting.value?.allMailMode);
  if (mode === 0) {
    return t('mailModePrivacyDesc');
  }
  if (mode === 2) {
    return t('mailModeEncryptedDesc');
  }
  return t('mailModeAllDesc');
});

const tgBotCurrentTooltip = computed(() => {
  const mode = Number(setting.value?.allMailMode);
  if (mode === 0) {
    return t('tgBotModePrivacyDesc');
  }
  if (mode === 2) {
    return t('tgBotModeEncryptedDesc');
  }
  return t('tgBotModeAllDesc');
});

const signUpVerificationCurrentTooltip = computed(() => {
  const v = Number(setting.value?.registerVerify);
  if (v === 0) return t('signUpVerifyModeEnable');
  if (v === 1) return t('signUpVerifyModeDisable');
  return t('signUpVerifyModeRules');
});

const addEmailVerificationCurrentTooltip = computed(() => {
  const v = Number(setting.value?.addEmailVerify);
  if (v === 0) return t('addEmailVerifyModeEnable');
  if (v === 1) return t('addEmailVerifyModeDisable');
  return t('addEmailVerifyModeRules');
});

const isTotpLocked = computed(() => {
  const mode = Number(setting.value?.allMailMode);
  return mode === 0 || mode === 2;
});

function changeMailMode(val) {
  const m = Number(val);
  if (m === 2) {
    ElMessageBox.confirm(
      t('encryptedMailModeWarningMsg'),
      t('encryptedMailModeWarningTitle'),
      {
        confirmButtonText: t('confirm'),
        cancelButtonText: t('cancel'),
        type: 'warning',
        dangerouslyUseHTMLString: true,
        customClass: 'encrypted-mode-confirm-dialog'
      }
    ).then(() => {
      previousMailMode.value = 2;
      setting.value.allMailMode = 2;
      setting.value.totp = 1;
      setting.value.tgBotStatus = 1;
      setting.value.ruleType = 0;
      setting.value.ruleEmail = '';
      settingStore.settings = { ...settingStore.settings, allMailMode: 2, totp: 1, tgBotStatus: 1, ruleType: 0, ruleEmail: '' };
      editSetting({ allMailMode: 2, totp: 1, tgBotStatus: 1, ruleType: 0, ruleEmail: '' }, false);
    }).catch(() => {
      setting.value.allMailMode = previousMailMode.value;
    });
  } else {
    previousMailMode.value = m;
    if (m === 0) {
      setting.value.totp = 1;
    }
    changeField('allMailMode', m);
  }
}

function changeTotpSwitch(val) {
  const v = Number(val);
  if (v === 0) {
    ElMessageBox.confirm(
      t('disableTotpConfirmMsg'),
      t('disableTotpConfirmTitle'),
      {
        confirmButtonText: t('confirm'),
        cancelButtonText: t('cancel'),
        type: 'warning',
        dangerouslyUseHTMLString: true,
        customClass: 'disable-totp-confirm-dialog'
      }
    ).then(() => {
      setting.value.totp = 0;
      changeField('totp', 0);
    }).catch(() => {
      setting.value.totp = 1;
    });
  } else {
    setting.value.totp = 1;
    changeField('totp', 1);
  }
}

getSettings()
getUpdate()
loadDbStatus()

function getSettings() {
  settingReady.value = false
  settingQuery().then(settingData => {
    settingData.allMailMode = [0, 1, 2].includes(Number(settingData.allMailMode)) ? Number(settingData.allMailMode) : 0
    previousMailMode.value = settingData.allMailMode;
    if (settingData.allMailMode === 0 || settingData.allMailMode === 2) {
      settingData.totp = 1;
    } else {
      settingData.totp = Number(settingData.totp) === 1 ? 1 : 0;
    }
    if (settingData.allMailMode === 2) {
      settingData.tgBotStatus = 1;
    }
    settingData.publicProfile = Number(settingData.publicProfile) === 1 ? 1 : 0
    settingData.register = Number(settingData.register) === 0 ? 0 : 1
    settingData.loginDomain = Number(settingData.loginDomain) === 1 ? 1 : 0
    settingData.addEmail = Number(settingData.addEmail) === 0 ? 0 : 1
    settingData.userTgForward = settingData.userTgForward !== undefined ? Number(settingData.userTgForward) : 1
    settingData.userEmailForward = settingData.userEmailForward !== undefined ? Number(settingData.userEmailForward) : 1
    settingData.userApiSupport = Number(settingData.userApiSupport ?? 0)
    settingData.aiEnabled = settingData.aiEnabled !== undefined && settingData.aiEnabled !== null ? Number(settingData.aiEnabled) : 1
    settingData.aiDailyQuota = settingData.aiDailyQuota !== undefined && settingData.aiDailyQuota !== null ? Number(settingData.aiDailyQuota) : 0
    settingData.aiRateLimitRpm = settingData.aiRateLimitRpm !== undefined && settingData.aiRateLimitRpm !== null ? Number(settingData.aiRateLimitRpm) : 60
    settingData.aiMaxTokens = settingData.aiMaxTokens !== undefined && settingData.aiMaxTokens !== null ? Number(settingData.aiMaxTokens) : 2048
    settingData.aiAdminOnly = settingData.aiAdminOnly !== undefined && settingData.aiAdminOnly !== null ? Number(settingData.aiAdminOnly) : 0
    setting.value = settingData
    resetLegalSettingsForm(settingData)
    settingStore.domainList = settingData.domainList || []
    settingStore.settings = { ...settingStore.settings, ...settingData }
    resendTokenForm.domain = setting.value.domainList?.[0] || ''
    loginOpacity.value = setting.value.loginOpacity || 0.88
    minEmailPrefix.value = setting.value.minEmailPrefix || 0
    firstLoading.value = false
    backgroundUrl.value = setting.value.background?.startsWith('http') ? setting.value.background : ''
    editTitle.value = setting.value.title || ''
    resetAuthI18nForm()
    r2DomainInput.value = setting.value.r2Domain || ''
    addVerifyCount.value = setting.value.addVerifyCount || 1
    regVerifyCount.value = setting.value.regVerifyCount || 1
    resetNoticeForm()
    resetAddS3Form()
    resetDbConfigForm()
    resetEmailPrefix()
    resetBlackList()
    resetAiCodeFilter()
    loadDbStatus()
    nextTick(() => {
      settingReady.value = true
    })
  }).catch(e => {
    console.error('getSettings error:', e)
    firstLoading.value = false
    settingReady.value = true
  })
}


function openNoticePopup() {
  uiStore.showNotice()
}

function openAddVerifyCount() {
  if (settingLoading.value) return
  addVerifyCountShow.value = true
}

function openRegVerifyCount() {
  if (settingLoading.value) return
  regVerifyCountShow.value = true
}

function openAddS3() {
  if (settingLoading.value) return
  resetAddS3Form()
  addS3Show.value = true
}

function resetAddS3Form() {
  s3.bucket = setting.value.bucket || ''
  s3.endpoint = setting.value.endpoint || ''
  s3.region = setting.value.region || ''
  s3.s3AccessKey = ''
  s3.s3SecretKey = ''
  s3.forcePathStyle = setting.value.forcePathStyle ?? 1
  s3.customDomain = setting.value.customDomain || ''
  s3TestResult.value = null
  testingS3.value = false

  const ep = (s3.endpoint || '').toLowerCase()
  if (ep.includes('backblazeb2') || ep.includes('backblaze')) {
    s3.provider = 'backblaze'
  } else if (ep.includes('amazonaws.com')) {
    s3.provider = 'aws'
  } else if (ep.includes('r2.cloudflarestorage.com')) {
    s3.provider = 'r2'
  } else {
    s3.provider = 'backblaze'
  }
}

function selectS3Provider(type) {
  s3.provider = type
  if (type === 'backblaze') {
    if (!s3.endpoint || s3.endpoint.includes('amazonaws') || s3.endpoint.includes('r2')) {
      s3.endpoint = 's3.us-west-004.backblazeb2.com'
    }
    if (!s3.region || s3.region === 'us-east-1') s3.region = 'us-west-004'
    s3.forcePathStyle = 1
  } else if (type === 'aws') {
    if (!s3.endpoint || s3.endpoint.includes('backblaze') || s3.endpoint.includes('r2')) {
      s3.endpoint = 's3.amazonaws.com'
    }
    if (!s3.region || s3.region === 'us-west-004') s3.region = 'us-east-1'
    s3.forcePathStyle = 0
  } else if (type === 'r2') {
    if (!s3.region) s3.region = 'auto'
    s3.forcePathStyle = 1
  } else if (type === 'custom') {
    s3.forcePathStyle = 1
  }
}

const resendList = computed(() => {

  let list = Object.keys(setting.value.resendTokens).map(key => {
    return {
      key: key,
      value: setting.value.resendTokens[key]
    };
  })

  if (list.length > 0) {

    const key = list.reduce((a, b) => compareByLengthAndUpperCase(a, b, 'key')).key;
    emailColumnWidth.value = getTextWidth(key) + 30;

    const value = list.reduce((a, b) => compareByLengthAndUpperCase(a, b, 'value')).value;
    tokenColumnWidth.value = getTextWidth(value) + 30;

  }

  return list;
});

function getUpdate() {
  if (getUpdateErrorCount > 5) return
  fetch('https://api.github.com/repos/shijianus/epomail/releases/latest')
    .then(res => res.json())
    .then(data => {
      if (data && data.name) {
        hasUpdate.value = data.name !== currentVersion
      }
      getUpdateErrorCount = 0
    })
    .catch(e => {
      getUpdateErrorCount++
      console.warn('检查更新失败：', e)
    })
}

function saveAddVerifyCount() {
  if (!addVerifyCount.value) {
    addVerifyCount.value = 1
  }
  editSetting({addVerifyCount: addVerifyCount.value})
}

function saveRegVerifyCount() {
  if (!regVerifyCount.value) {
    regVerifyCount.value = 1
  }
  editSetting({regVerifyCount: regVerifyCount.value})
}

const compareByLengthAndUpperCase = (a, b, key) => {
  const getUpperCaseCount = (str) => (str.match(/[A-Z]/g) || []).length;
  if (a[key].length === b[key].length) {
    return getUpperCaseCount(a[key]) > getUpperCaseCount(b[key]) ? a : b;
  }
  return a[key].length > b[key].length ? a : b;
};


function closedSetBackground() {
  backgroundImage.value = ''
  localUpShow.value = false
  backgroundUrl.value = setting.value.background?.startsWith('http') ? setting.value.background : ''
}

function openTgSetting() {
  if (Number(setting.value?.allMailMode) === 2) {
    tgBotStatus.value = 1
  } else {
    tgBotStatus.value = setting.value.tgBotStatus
  }
  tgBotToken.value = setting.value.tgBotToken || ''
  customDomain.value = setting.value.customDomain
  tgMsgFrom.value = setting.value.tgMsgFrom || 'show'
  tgMsgText.value = setting.value.tgMsgText || 'show'
  tgMsgTo.value = setting.value.tgMsgTo || 'show'
  tgChatId.value = []
  if (setting.value.tgChatId) {
    const list = setting.value.tgChatId.split(',')
    tgChatId.value.push(...list)
  }
  tgSettingShow.value = true
}

function openNoticePopupSetting() {
  noticePopupShow.value = true
}

function openResendList() {
  showResendList.value = true
}

function resetNoticeForm() {
  noticeForm.notice = setting.value.notice
  noticeForm.noticeContent = setting.value.noticeContent
  noticeForm.noticeDuration = setting.value.noticeDuration
  noticeForm.noticeTitle = setting.value.noticeTitle
  noticeForm.noticePosition = setting.value.noticePosition
  noticeForm.noticeType = setting.value.noticeType
  noticeForm.noticeOffset = setting.value.noticeOffset
  noticeForm.noticeWidth = setting.value.noticeWidth
}

function saveNoticePopup() {
  noticeForm.noticeOffset = noticeForm.noticeOffset || 0
  noticeForm.noticeWidth = noticeForm.noticeWidth || 0
  noticeForm.noticeDuration = noticeForm.noticeDuration || 0
  editSetting({...noticeForm})
}

function previewNoticePopup() {
  uiStore.previewNotice({...noticeForm})
}

function openWelcomeEmailSetting() {
  // 1. Determine active language: directly use current administrator's interface language
  activeWelcomeLang.value = adminDefaultLangKey.value || 'zh'

  // 2. Parse saved welcomeTemplates map if available
  let savedTemplates = {}
  try {
    if (typeof setting.value.welcomeTemplates === 'string') {
      savedTemplates = JSON.parse(setting.value.welcomeTemplates)
    } else if (typeof setting.value.welcomeTemplates === 'object' && setting.value.welcomeTemplates) {
      savedTemplates = setting.value.welcomeTemplates
    }
  } catch (e) {}

  // 3. Populate welcomeTemplatesMap for all supported languages
  supportedWelcomeLangs.forEach(item => {
    const key = item.key
    const defTpl = getWelcomeTemplate(key)
    const saved = savedTemplates[key] || {}
    let subj = saved.subject
    let cnt = saved.content
    if (key === 'zh' && !subj && setting.value.welcomeSubject) {
      subj = setting.value.welcomeSubject
    }
    if (key === 'zh' && !cnt && setting.value.welcomeContent) {
      cnt = setting.value.welcomeContent
    }
    welcomeTemplatesMap[key] = {
      subject: subj || defTpl.subject,
      content: cnt || defTpl.content
    }
  })

  // 4. Load active template into form
  const currentTpl = welcomeTemplatesMap[activeWelcomeLang.value] || getWelcomeTemplate(activeWelcomeLang.value)
  welcomeEmailForm.welcomeSubject = currentTpl.subject
  welcomeEmailForm.welcomeContent = currentTpl.content
  welcomeEmailForm.welcomeText = setting.value.welcomeText || ''
  welcomeEmailForm.welcomeExpireDays = setting.value.welcomeExpireDays !== undefined ? Number(setting.value.welcomeExpireDays) : 7
  welcomeEmailForm.welcomeAutoSend = setting.value.welcomeAutoSend !== undefined ? Number(setting.value.welcomeAutoSend) : 1
  welcomeEditorFormat.value = 'rich'
  isWelcomeFullscreen.value = false
  welcomeEmailShow.value = true

  nextTick(() => {
    if (welcomeEditorRef.value && welcomeEditorRef.value.setContent) {
      welcomeEditorRef.value.setContent(welcomeEmailForm.welcomeContent)
    }
  })
}


function toggleFullscreen() {
  isWelcomeFullscreen.value = !isWelcomeFullscreen.value
}

function insertMarkdownSyntax(prefix, suffix = '', defaultText = '') {
  const textarea = document.querySelector('.source-textarea-fullscreen textarea')
  if (!textarea) return
  const start = textarea.selectionStart || 0
  const end = textarea.selectionEnd || 0
  const text = welcomeEmailForm.welcomeContent || ''
  const selected = text.substring(start, end)
  const innerText = selected || defaultText
  const replacement = `${prefix}${innerText}${suffix}`
  welcomeEmailForm.welcomeContent = text.substring(0, start) + replacement + text.substring(end)
  nextTick(() => {
    textarea.focus()
    const selectStart = start + prefix.length
    const selectEnd = selectStart + innerText.length
    textarea.setSelectionRange(selectStart, selectEnd)
  })
}

function resetToDefaultWelcomeTemplate() {
  const defTpl = getWelcomeTemplate(activeWelcomeLang.value)
  welcomeTemplatesMap[activeWelcomeLang.value] = {
    subject: defTpl.subject,
    content: defTpl.content
  }
  welcomeEmailForm.welcomeSubject = defTpl.subject
  welcomeEmailForm.welcomeContent = defTpl.content
  if (welcomeEditorFormat.value === 'rich' && welcomeEditorRef.value) {
    welcomeEditorRef.value.clearEditor()
    nextTick(() => {
      if (welcomeEditorRef.value) {
        welcomeEditorRef.value.setContent(defTpl.content)
      }
    })
  }
  ElMessage.success(t('welcomeResetTemplate'))
}

function setEditorFormat(format) {
  if (welcomeEditorFormat.value === format) return
  if (format === 'rich') {
    let content = welcomeEmailForm.welcomeContent || ''
    content = compileMarkdownToHtml(content)
    welcomeEmailForm.welcomeContent = content
    welcomeEditorFormat.value = 'rich'
    nextTick(() => {
      if (welcomeEditorRef.value && welcomeEditorRef.value.setContent) {
        welcomeEditorRef.value.setContent(content)
      }
    })
  } else {
    if (welcomeEditorRef.value && welcomeEditorRef.value.getContent) {
      try {
        const current = welcomeEditorRef.value.getContent()
        if (current && current.trim()) {
          welcomeEmailForm.welcomeContent = current
        }
      } catch (e) {}
    }
    if (!welcomeEmailForm.welcomeContent || !welcomeEmailForm.welcomeContent.trim()) {
      welcomeEmailForm.welcomeContent = (welcomeTemplatesMap[activeWelcomeLang.value] || getWelcomeTemplate(activeWelcomeLang.value)).content
    }
    welcomeEditorFormat.value = 'source'
  }
}

function clearWelcomeContent() {
  welcomeEmailForm.welcomeContent = ''
  if (welcomeEditorFormat.value === 'rich' && welcomeEditorRef.value) {
    welcomeEditorRef.value.clearEditor()
  }
}

function onWelcomeContentChange(content) {
  welcomeEmailForm.welcomeContent = content
}

function closeWelcomeDialog() {
  welcomeEditorFormat.value = 'rich'
  isWelcomeFullscreen.value = false
}

function saveWelcomeTemplate() {
  if (savingWelcome.value) return
  let finalContent = welcomeEmailForm.welcomeContent || ''
  if (welcomeEditorFormat.value === 'rich' && welcomeEditorRef.value) {
    const current = welcomeEditorRef.value.getContent()
    if (current !== undefined) {
      finalContent = current
    }
  }
  finalContent = compileMarkdownToHtml(finalContent)
  welcomeEmailForm.welcomeContent = finalContent

  welcomeTemplatesMap[activeWelcomeLang.value] = {
    subject: welcomeEmailForm.welcomeSubject,
    content: finalContent
  }

  savingWelcome.value = true
  const payload = {
    welcomeSubject: welcomeEmailForm.welcomeSubject || DEFAULT_WELCOME_SUBJECT,
    welcomeContent: finalContent,
    welcomeTemplates: JSON.stringify(welcomeTemplatesMap),
    welcomeLang: activeWelcomeLang.value,
    welcomeExpireDays: Number(welcomeEmailForm.welcomeExpireDays),
    welcomeAutoSend: Number(welcomeEmailForm.welcomeAutoSend)
  }

  settingSet(payload).then(() => {
    setting.value = { ...setting.value, ...payload }
    settingStore.settings = { ...settingStore.settings, ...payload }
    ElMessage.success(t('welcomeSaveSuccess'))
    welcomeEmailShow.value = false
  }).catch(e => {
    console.error('saveWelcomeTemplate error:', e)
  }).finally(() => {
    savingWelcome.value = false
  })
}

function confirmBroadcastWelcome() {
  if (sendingWelcome.value) return
  let finalContent = welcomeEmailForm.welcomeContent || ''
  if (welcomeEditorFormat.value === 'rich' && welcomeEditorRef.value) {
    const current = welcomeEditorRef.value.getContent()
    if (current !== undefined) {
      finalContent = current
    }
  }
  finalContent = compileMarkdownToHtml(finalContent)
  welcomeEmailForm.welcomeContent = finalContent

  welcomeTemplatesMap[activeWelcomeLang.value] = {
    subject: welcomeEmailForm.welcomeSubject,
    content: finalContent
  }

  const langLabel = getWelcomeLangName(activeWelcomeLang.value)
  const langNotice = t('welcomeEmailBroadcastLangNotice', { lang: langLabel }) || `当前将以【${langLabel}】版本向全员发送欢迎邮件`
  const baseConfirm = t('broadcastConfirmHighRiskMsg') || t('welcomeBroadcastConfirmMsg')

  ElMessageBox.confirm(
    `${langNotice}\n\n${baseConfirm}`,
    t('broadcastConfirmHighRiskTitle') || t('welcomeBroadcastConfirmTitle'),
    {
      confirmButtonText: t('broadcastConfirmBtnText') || t('welcomeBroadcastBtn'),
      cancelButtonText: t('cancel'),
      type: 'warning',
      customClass: 'welcome-confirm-box high-risk-modal',
      confirmButtonClass: 'el-button--primary btn-danger-confirm'
    }
  ).then(() => {
    sendingWelcome.value = true
    const payload = {
      welcomeSubject: welcomeEmailForm.welcomeSubject || DEFAULT_WELCOME_SUBJECT,
      welcomeContent: finalContent,
      welcomeTemplates: JSON.stringify(welcomeTemplatesMap),
      welcomeLang: activeWelcomeLang.value,
      lang: activeWelcomeLang.value,
      welcomeExpireDays: Number(welcomeEmailForm.welcomeExpireDays),
      welcomeAutoSend: Number(welcomeEmailForm.welcomeAutoSend)
    }

    sendWelcomeEmail(payload).then(res => {
      const count = res.deliverCount ?? res.totalUsers ?? 0
      ElMessage.success(t('welcomeBroadcastSuccess', { count }))
      getSettings()
      welcomeEmailShow.value = false
    }).catch(e => {
      console.error('sendWelcomeEmail error:', e)
      ElMessage.error(t('operationFailed'))
    }).finally(() => {
      sendingWelcome.value = false
    })
  }).catch(() => {})
}

// Global Announcement Email Handlers
function openGlobalEmailDialog() {
  // 1. Immediately initialize with active admin language & default template for zero-lag instant UI response
  globalActiveLang.value = adminDefaultLangKey.value || 'zh'
  const defaultAnnTpl = getAnnouncementTemplate(globalActiveLang.value)
  if (!globalEmailForm.subject) {
    globalEmailForm.subject = defaultAnnTpl.subject
  }
  if (!globalEmailForm.content) {
    globalEmailForm.content = defaultAnnTpl.content
  }
  globalEmailEditorFormat.value = 'rich'
  isGlobalEmailFullscreen.value = false
  globalEmailDialogShow.value = true

  nextTick(() => {
    if (globalEditorRef.value && globalEditorRef.value.setContent) {
      globalEditorRef.value.setContent(globalEmailForm.content)
    }
  })

  // 2. Fetch available roles in background
  roleRoleList().then(res => {
    availableRoles.value = Array.isArray(res) ? res : []
  }).catch(() => {})

  // 3. Fetch or load cached global email config in background and sync
  getGlobalEmailConfig().then(cfg => {
    const savedLangTpl = (cfg && cfg.templates && typeof cfg.templates === 'object') ? cfg.templates : {}
    supportedWelcomeLangs.forEach(item => {
      const saved = savedLangTpl[item.key] || {}
      globalTemplatesMap[item.key] = {
        subject: saved.subject || '',
        content: saved.content || ''
      }
    })
    const activeTpl = globalTemplatesMap[globalActiveLang.value]
    if (activeTpl && activeTpl.subject && activeTpl.content) {
      globalEmailForm.subject = activeTpl.subject
      globalEmailForm.content = activeTpl.content
    } else if (cfg && cfg.subject && cfg.content) {
      globalEmailForm.subject = cfg.subject
      globalEmailForm.content = cfg.content
    } else {
      globalEmailForm.subject = defaultAnnTpl.subject
      globalEmailForm.content = defaultAnnTpl.content
    }
    globalEmailForm.targetType = cfg?.targetType || 'all'
    globalEmailForm.targetRoleIds = Array.isArray(cfg?.targetRoleIds) ? cfg.targetRoleIds : []
    globalEmailForm.expireDays = cfg?.expireDays !== undefined ? Number(cfg.expireDays) : 30
    globalEmailForm.sendToNewUsers = cfg?.sendToNewUsers !== undefined ? Number(cfg.sendToNewUsers) : 1
    globalEmailForm.isStarred = cfg?.isStarred !== undefined ? Number(cfg.isStarred) : 1

    nextTick(() => {
      if (globalEditorRef.value && globalEditorRef.value.setContent) {
        globalEditorRef.value.setContent(globalEmailForm.content)
      }
    })
  }).catch(() => {})
}

function closeGlobalEmailDialog() {
  globalEmailEditorFormat.value = 'rich'
  isGlobalEmailFullscreen.value = false
}

function toggleGlobalEmailFullscreen() {
  isGlobalEmailFullscreen.value = !isGlobalEmailFullscreen.value
}

function setGlobalEmailEditorFormat(format) {
  if (globalEmailEditorFormat.value === format) return
  if (format === 'rich') {
    let content = globalEmailForm.content || ''
    content = compileMarkdownToHtml(content)
    globalEmailForm.content = content
    globalEmailEditorFormat.value = 'rich'
    nextTick(() => {
      if (globalEditorRef.value && globalEditorRef.value.setContent) {
        globalEditorRef.value.setContent(content)
      }
    })
  } else {
    if (globalEditorRef.value && globalEditorRef.value.getContent) {
      try {
        const current = globalEditorRef.value.getContent()
        if (current && current.trim()) {
          globalEmailForm.content = current
        }
      } catch (e) {}
    }
    globalEmailEditorFormat.value = 'source'
  }
}

function clearGlobalEmailContent() {
  globalEmailForm.content = ''
  if (globalEmailEditorFormat.value === 'rich' && globalEditorRef.value) {
    globalEditorRef.value.clearEditor()
  }
}

function onGlobalContentChange(content) {
  globalEmailForm.content = content
}

function insertGlobalSyntax(prefix, suffix = '', defaultText = '') {
  const textarea = document.querySelector('.global-email-dialog-canvas .source-textarea-fullscreen textarea')
  if (!textarea) return
  const start = textarea.selectionStart || 0
  const end = textarea.selectionEnd || 0
  const text = globalEmailForm.content || ''
  const selected = text.substring(start, end)
  const innerText = selected || defaultText
  const replacement = `${prefix}${innerText}${suffix}`
  globalEmailForm.content = text.substring(0, start) + replacement + text.substring(end)
  nextTick(() => {
    textarea.focus()
    const selectStart = start + prefix.length
    const selectEnd = selectStart + innerText.length
    textarea.setSelectionRange(selectStart, selectEnd)
  })
}

function saveGlobalEmailDraft() {
  if (savingGlobalEmail.value) return
  let finalContent = globalEmailForm.content || ''
  if (globalEmailEditorFormat.value === 'rich' && globalEditorRef.value) {
    const current = globalEditorRef.value.getContent()
    if (current !== undefined) finalContent = current
  }
  finalContent = compileMarkdownToHtml(finalContent)
  globalEmailForm.content = finalContent

  savingGlobalEmail.value = true
  const payload = {
    subject: globalEmailForm.subject,
    content: finalContent,
    lang: globalActiveLang.value,
    templates: collectGlobalTemplates(),
    targetType: globalEmailForm.targetType,
    targetRoleIds: globalEmailForm.targetRoleIds,
    expireDays: Number(globalEmailForm.expireDays),
    sendToNewUsers: Number(globalEmailForm.sendToNewUsers),
    isStarred: Number(globalEmailForm.isStarred)
  }

  settingSet({ globalEmailConfig: JSON.stringify(payload) }).then(() => {
    ElMessage.success(t('globalEmailSaveSuccess'))
  }).catch(e => {
    console.error('saveGlobalEmailDraft error:', e)
    ElMessage.error(t('operationFailed'))
  }).finally(() => {
    savingGlobalEmail.value = false
  })
}

function confirmBroadcastGlobalEmail() {
  if (sendingGlobalEmail.value) return
  let finalContent = globalEmailForm.content || ''
  if (globalEmailEditorFormat.value === 'rich' && globalEditorRef.value) {
    const current = globalEditorRef.value.getContent()
    if (current !== undefined) finalContent = current
  }
  finalContent = compileMarkdownToHtml(finalContent)
  globalEmailForm.content = finalContent

  if (!globalEmailForm.subject || !globalEmailForm.subject.trim()) {
    ElMessage.warning(t('subjectRequired'))
    return
  }
  if (!finalContent || !finalContent.trim()) {
    ElMessage.warning(t('contentRequired'))
    return
  }

  let targetDesc = t('globalEmailAudienceAll')
  if (globalEmailForm.targetType === 'roles') {
    const roleNames = availableRoles.value
      .filter(r => globalEmailForm.targetRoleIds.includes(r.roleId))
      .map(r => r.roleName)
    targetDesc = roleNames.length > 0 ? roleNames.join(', ') : t('globalEmailNoRoleSelected')
  }

  const confirmMsg = t('globalEmailConfirmMsg', { target: targetDesc })

  ElMessageBox.confirm(
    confirmMsg,
    t('globalEmailConfirmTitle'),
    {
      confirmButtonText: t('globalEmailBroadcastBtn'),
      cancelButtonText: t('cancel'),
      type: 'warning',
      customClass: 'welcome-confirm-box high-risk-modal',
      confirmButtonClass: 'el-button--primary btn-danger-confirm'
    }
  ).then(() => {
    sendingGlobalEmail.value = true
    const payload = {
      subject: globalEmailForm.subject,
      content: finalContent,
      lang: globalActiveLang.value,
      templates: collectGlobalTemplates(),
      targetType: globalEmailForm.targetType,
      targetRoleIds: globalEmailForm.targetRoleIds,
      expireDays: Number(globalEmailForm.expireDays),
      sendToNewUsers: Number(globalEmailForm.sendToNewUsers),
      isStarred: Number(globalEmailForm.isStarred)
    }

    sendGlobalEmail(payload).then(res => {
      const count = res.deliverCount ?? res.totalUsers ?? 0
      ElMessage.success(t('globalEmailBroadcastSuccess', { count }))
      globalEmailDialogShow.value = false
    }).catch(e => {
      console.error('sendGlobalEmail error:', e)
      ElMessage.error(t('operationFailed'))
    }).finally(() => {
      sendingGlobalEmail.value = false
    })
  }).catch(() => {})
}

function openThirdEmailSetting() {
  forwardEmail.value = []
  forwardStatus.value = setting.value.forwardStatus
  if (setting.value.forwardEmail) {
    const list = setting.value.forwardEmail.split(',')
    forwardEmail.value.push(...list)
  }
  thirdEmailShow.value = true
}

function openEmailPrefix() {
  emailPrefixShow.value = true
}

function openForwardRules() {
  if (Number(setting.value?.allMailMode) === 2) {
    ElMessage.warning(t('forwardRulesEncryptedTooltip'))
    return
  }
  ruleType.value = setting.value.ruleType
  ruleEmail.value = []
  if (setting.value.ruleEmail) {
    const list = setting.value.ruleEmail.split(',')
    ruleEmail.value.push(...list)
  }
  forwardRulesShow.value = true
}

function emailAddTag(val) {
  const emails = Array.from(new Set(
      val.split(/[,，]/).map(item => item.trim()).filter(item => item)
  ));

  forwardEmail.value.splice(forwardEmail.value.length - 1, 1)

  emails.forEach(email => {
    if (isEmail(email) && !forwardEmail.value.includes(email)) {
      forwardEmail.value.push(email)
    }
  })
}

function ruleEmailAddTag(val) {
  const emails = Array.from(new Set(
      val.split(/[,，]/).map(item => item.trim()).filter(item => item)
  ));

  ruleEmail.value.splice(ruleEmail.value.length - 1, 1)

  emails.forEach(email => {
    if (isEmail(email) && !ruleEmail.value.includes(email)) {
      ruleEmail.value.push(email)
    }
  })
}

function addChatTag(val) {

  const chatIds = Array.from(new Set(
      val.split(/[,，]/).map(item => item.trim()).filter(item => item)
  ));

  tgChatId.value.splice(tgChatId.value.length - 1, 1)

  chatIds.forEach(id => {
    if (!isNaN(Number(id))) {
      tgChatId.value.push(id)
    }
  })
}

function clearS3() {
  const form = {
    bucket: '',
    endpoint: '',
    region: '',
    s3AccessKey: '',
    s3SecretKey: '',
    forcePathStyle: 1,
    customDomain: ''
  }
  clearS3Loading.value = true
  s3TestResult.value = null
  editSetting(form)
}

function saveS3() {
  const form = {
    bucket: s3.bucket,
    endpoint: s3.endpoint,
    region: s3.region,
    forcePathStyle: s3.forcePathStyle,
    customDomain: s3.customDomain
  }

  if (s3.s3AccessKey) form.s3AccessKey = s3.s3AccessKey
  if (s3.s3SecretKey) form.s3SecretKey = s3.s3SecretKey

  editSetting(form)
}

async function handleTestS3Connection() {
  const form = {
    bucket: s3.bucket,
    endpoint: s3.endpoint,
    region: s3.region || 'auto',
    s3AccessKey: s3.s3AccessKey || setting.value.s3AccessKey,
    s3SecretKey: s3.s3SecretKey || setting.value.s3SecretKey,
    forcePathStyle: s3.forcePathStyle,
    customDomain: s3.customDomain
  }

  if (!form.bucket || !form.endpoint || !form.s3AccessKey || !form.s3SecretKey) {
    ElMessage.warning(t('s3FillRequiredFields'))
    return
  }

  testingS3.value = true
  s3TestResult.value = null
  try {
    const res = await testS3Setting(form)
    const data = res?.data !== undefined ? res.data : res
    if (data) {
      s3TestResult.value = data
      if (data.ok) {
        ElMessage.success(data.message || t('connectionTestSuccess'))
      } else {
        ElMessage.error(data.message || t('connectionTestFailed'))
      }
    }
  } catch (err) {
    ElMessage.error(err.message || t('connectionTestAbnormal'))
  } finally {
    testingS3.value = false
  }
}

const testingS3Quick = ref(false)

function loadDbStatus() {
  getDbStatus().then(res => {
    const data = res?.data !== undefined ? res.data : res
    if (data) {
      dbStatusInfo.value = data
    }
  }).catch(e => {
    console.warn('loadDbStatus error:', e)
  })
}

function openDbConfig() {
  if (settingLoading.value) return
  resetDbConfigForm()
  dbConfigShow.value = true
}

function resetDbConfigForm() {
  dbForm.enabled = Number(setting.value.externalDbEnabled) === 1 ? 1 : 0
  dbForm.provider = setting.value.externalDbProvider || 'turso'
  dbForm.endpoint = setting.value.externalDbEndpoint || ''
  dbForm.token = ''
  dbForm.name = setting.value.externalDbName || ''
  dbForm.target = setting.value.externalDbTarget || 'mail'
  dbTestResult.value = null
  testingDb.value = false
}

function selectDbProvider(provider) {
  dbForm.provider = provider
  if (provider === 'turso') {
    if (!dbForm.endpoint || dbForm.endpoint.includes('cloudflare.com')) {
      dbForm.endpoint = ''
    }
    dbForm.enabled = 1
  } else if (provider === 'd1') {
    dbForm.enabled = 0
  } else if (provider === 'd1_http') {
    dbForm.enabled = 1
  } else if (provider === 'custom') {
    dbForm.enabled = 1
  }
}

async function handleTestDbConnection() {
  const form = {
    externalDbEnabled: dbForm.enabled,
    externalDbProvider: dbForm.provider,
    externalDbEndpoint: dbForm.endpoint,
    externalDbToken: dbForm.token || setting.value.externalDbToken,
    externalDbName: dbForm.name,
    externalDbTarget: dbForm.target
  }

  if (dbForm.provider !== 'd1' && dbForm.enabled === 1) {
    if (!form.externalDbEndpoint || (!form.externalDbToken && !setting.value.externalDbToken)) {
      ElMessage.warning(t('dbFillRequiredFields'))
      return
    }
  }

  testingDb.value = true
  dbTestResult.value = null
  try {
    const res = await testDbSetting(form)
    const data = res?.data !== undefined ? res.data : res
    if (data) {
      dbTestResult.value = data
      if (data.ok) {
        ElMessage.success(data.message || t('dbTestSuccess'))
      } else {
        ElMessage.error(data.message || t('dbTestFail'))
      }
    }
  } catch (err) {
    ElMessage.error(err.message || t('dbTestFail'))
  } finally {
    testingDb.value = false
  }
}

function saveDb() {
  const form = {
    externalDbEnabled: dbForm.enabled,
    externalDbProvider: dbForm.provider,
    externalDbEndpoint: dbForm.endpoint,
    externalDbName: dbForm.name,
    externalDbTarget: dbForm.target
  }

  if (dbForm.token) form.externalDbToken = dbForm.token

  editSetting(form)
  loadDbStatus()
}

function clearDb() {
  const form = {
    externalDbEnabled: 0,
    externalDbProvider: 'turso',
    externalDbEndpoint: '',
    externalDbToken: '',
    externalDbName: '',
    externalDbTarget: 'mail'
  }
  clearDbLoading.value = true
  dbTestResult.value = null
  editSetting(form)
  setTimeout(() => {
    loadDbStatus()
    clearDbLoading.value = false
  }, 600)
}

async function handleQuickTestS3() {
  if (!setting.value.bucket || !setting.value.endpoint) {
    ElMessage.info(t('storageNotConfigured'))
    openAddS3()
    return
  }
  testingS3Quick.value = true
  try {
    const res = await testS3Setting({
      bucket: setting.value.bucket,
      endpoint: setting.value.endpoint,
      region: setting.value.region || 'auto',
      s3AccessKey: setting.value.s3AccessKey,
      s3SecretKey: setting.value.s3SecretKey,
      forcePathStyle: setting.value.forcePathStyle,
      customDomain: setting.value.customDomain
    })
    const data = res?.data !== undefined ? res.data : res
    if (data?.ok) {
      ElMessage.success(`${t('storageTestSuccess')} (${data.latencyMs}ms - ${data.provider || 'S3'})`)
    } else {
      ElMessage.error(data?.message || t('storageTestFail'))
    }
  } catch (err) {
    ElMessage.error(err.message || t('storageTestFail'))
  } finally {
    testingS3Quick.value = false
  }
}

async function handleQuickTestStorageAndDb() {
  testingStorageQuick.value = true
  try {
    const [s3Res, dbRes] = await Promise.allSettled([
      setting.value.bucket && setting.value.endpoint ? testS3Setting({
        bucket: setting.value.bucket,
        endpoint: setting.value.endpoint,
        region: setting.value.region || 'auto',
        s3AccessKey: setting.value.s3AccessKey,
        s3SecretKey: setting.value.s3SecretKey,
        forcePathStyle: setting.value.forcePathStyle,
        customDomain: setting.value.customDomain
      }) : Promise.resolve({ ok: true, message: t('cfNativeStorage'), latencyMs: 2 }),
      testDbSetting({
        externalDbEnabled: setting.value.externalDbEnabled,
        externalDbProvider: setting.value.externalDbProvider,
        externalDbEndpoint: setting.value.externalDbEndpoint,
        externalDbToken: setting.value.externalDbToken,
        externalDbName: setting.value.externalDbName,
        externalDbTarget: setting.value.externalDbTarget
      })
    ])

    const dbData = dbRes.status === 'fulfilled' ? (dbRes.value?.data !== undefined ? dbRes.value.data : dbRes.value) : null
    const s3Data = s3Res.status === 'fulfilled' ? (s3Res.value?.data !== undefined ? s3Res.value.data : s3Res.value) : null

    if (dbData?.ok && s3Data?.ok) {
      ElMessage.success(t('systemDiagnosticSuccess', { dbMs: dbData.latencyMs, s3Ms: s3Data?.latencyMs || 2 }))
    } else {
      const errs = []
      if (!dbData?.ok) errs.push(`${t('diagDbLabel')}: ${dbData?.message || t('connectivityDiagnoseAbnormal')}`)
      if (!s3Data?.ok) errs.push(`${t('diagStorageLabel')}: ${s3Data?.message || t('connectivityDiagnoseAbnormal')}`)
      ElMessage.error(t('systemDiagnosticFailed', { errors: errs.join(' | ') }))
    }
    loadDbStatus()
  } catch (err) {
    ElMessage.error(err.message || t('connectivityDiagnoseAbnormal'))
  } finally {
    testingStorageQuick.value = false
  }
}

function getStorageProviderName(endpoint) {
  if (!endpoint) return 'Backblaze B2'
  const ep = endpoint.toLowerCase()
  if (ep.includes('backblazeb2.com') || ep.includes('b2')) return 'Backblaze B2'
  if (ep.includes('amazonaws.com') || ep.includes('aws')) return 'AWS S3'
  if (ep.includes('r2.cloudflarestorage.com') || ep.includes('r2')) return 'Cloudflare R2'
  if (ep.includes('minio') || ep.includes('9000')) return 'MinIO'
  return 'S3 Compatible'
}

function openAttachmentRuleDialog() {
  attachmentRuleForm.policy = setting.value.attachmentPolicy !== undefined ? Number(setting.value.attachmentPolicy) : 0
  attachmentRuleForm.maxSizeMb = setting.value.attachmentMaxSizeMb !== undefined ? Number(setting.value.attachmentMaxSizeMb) : 25
  attachmentRuleForm.cascadeDelete = setting.value.attachmentCascadeDelete !== undefined ? Number(setting.value.attachmentCascadeDelete) : 1
  attachmentRuleShow.value = true
}

async function saveAttachmentRule() {
  await editSetting({
    attachmentPolicy: attachmentRuleForm.policy,
    attachmentMaxSizeMb: attachmentRuleForm.maxSizeMb,
    attachmentCascadeDelete: attachmentRuleForm.cascadeDelete
  })
  attachmentRuleShow.value = false
  ElMessage.success(t('saveAttachmentRule') + ' ' + (t('successful')))
}

async function openDbDomainsDetail() {
  dbDomainsDetailShow.value = true
  await handleRefreshDbDomains()
}

async function handleRefreshDbDomains() {
  scanningDbDomains.value = true
  try {
    const res = await getDbStatus()
    const data = res?.data !== undefined ? res.data : res
    if (data) {
      dbStatusInfo.value = data
      ElMessage.success(t('dbRefreshSuccess'))
    }
  } catch (e) {
    ElMessage.error(e.message || t('refreshDbStatusFailed'))
  } finally {
    scanningDbDomains.value = false
  }
}

async function openStorageScanDialog() {
  storageScanShow.value = true
  await handleRunStorageScan()
}

async function handleRunStorageScan() {
  if (scanningStorage.value) return
  scanningStorage.value = true
  storageScanResult.value = null
  const identity = resolveTabSession()
  try {
    const res = await scanStorage()
    const data = res?.data !== undefined ? res.data : res
    if (!data) throw new Error(t('scanFailed'))
    if (identity && !isSameTabIdentity(identity, resolveTabSession())) return
    storageScanResult.value = retainStorageProbeTimes(data, identity)
    if (data.healthScore === 100) ElMessage.success(t('storageScanSuccess'))
    else ElMessage.warning(t('storageHealthWarn'))
  } catch (e) {
    ElMessage.error(e.message || t('scanFailed'))
  } finally {
    scanningStorage.value = false
  }
}

async function handleCleanupStorage() {
  try {
    await ElMessageBox.confirm(t('cleanupStorageConfirm'), t('confirm'), {
      confirmButtonText: t('confirm'),
      cancelButtonText: t('cancel'),
      type: 'warning'
    })
    cleaningStorage.value = true
    let page = {}
    const visited = new Set()
    while (page) {
      const key = JSON.stringify(page)
      if (visited.has(key)) throw new Error(t('cleanFailed'))
      visited.add(key)
      const res = await cleanupStorage(page)
      const data = res?.data !== undefined ? res.data : res
      if (data?.ok !== true) throw new Error(t('cleanFailed'))
      page = data.next
    }
    ElMessage.success(t('cleanupStorageDone'))
    await handleRunStorageScan()
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || t('cleanFailed'))
    }
  } finally {
    cleaningStorage.value = false
  }
}

const testingTg = ref(false);


async function handleTestAdminTelegram() {
  if (Number(setting.value?.allMailMode) === 2) {
    ElMessage.warning(t('encryptedModeTgDisabledTip'));
    return;
  }
  const token = tgBotToken.value || setting.value.tgBotToken;
  const chatId = tgChatId.value?.[0];
  if (!token || !chatId) {
    ElMessage.warning(t('fillTgBotTokenChatId'));
    return;
  }
  testingTg.value = true;
  try {
    await testTelegramBot({
      scope: 'system',
      botToken: token,
      chatId: String(chatId).trim(),
    });
    ElMessage.success(t('tgTestSuccess'));
  } catch (err) {
    console.error('Test telegram failed:', err);
    ElMessage.error(err.message || t('sendTgTestMsgFailed'));
  } finally {
    testingTg.value = false;
  }
}

function tgBotSave() {
  if (Number(setting.value?.allMailMode) === 2) {
    ElMessage.warning(t('encryptedModeTgDisabledTip'))
    return
  }
  const form = {
    customDomain: customDomain.value,
    tgBotStatus: tgBotStatus.value,
    tgChatId: tgChatId.value + '',
    tgMsgFrom: tgMsgFrom.value,
    tgMsgText: tgMsgText.value,
    tgMsgTo: tgMsgTo.value
  }
  if (tgBotToken.value) form.tgBotToken = tgBotToken.value
  editSetting(form)
}

function forwardEmailSave() {
  const form = {
    forwardStatus: forwardStatus.value,
    forwardEmail: forwardEmail.value + ''
  }
  editSetting(form)
}


function ruleEmailSave() {
  if (Number(setting.value?.allMailMode) === 2) {
    ElMessage.warning(t('forwardRulesEncryptedTooltip'))
    return
  }
  const form = {
    ruleEmail: ruleEmail.value + '',
    ruleType: ruleType.value
  }
  editSetting(form)
}

function doOpacityChange() {
  if (!settingReady.value) return
  const form = {}
  form.loginOpacity = loginOpacity.value
  editSetting(form, true)
}

function resetEmailPrefix() {
  minEmailPrefix.value = setting.value.minEmailPrefix || 1
  if (Array.isArray(setting.value.emailPrefixFilter)) {
    emailPrefixFilter.value = Array.from(new Set(setting.value.emailPrefixFilter.map(s => (typeof s === 'string' ? s.trim() : s)))).filter(Boolean)
  } else if (typeof setting.value.emailPrefixFilter === 'string' && setting.value.emailPrefixFilter.trim()) {
    emailPrefixFilter.value = Array.from(new Set(setting.value.emailPrefixFilter.split(/[,，]/).map(s => s.trim()))).filter(Boolean)
  } else {
    emailPrefixFilter.value = []
  }
}

function emailPrefixAddTag(val) {
  if (!val) return
  const rawList = Array.isArray(val) ? val : [val]
  const newItems = []
  rawList.forEach(item => {
    if (typeof item === 'string') {
      item.split(/[,，\s]/).map(s => s.trim()).filter(Boolean).forEach(s => newItems.push(s))
    }
  })

  // Remove the duplicate tag pushed at the end by el-input-tag
  emailPrefixFilter.value.splice(emailPrefixFilter.value.length - 1, 1)

  newItems.forEach(tag => {
    const exists = emailPrefixFilter.value.some(p => p.toLowerCase() === tag.toLowerCase())
    if (!exists) {
      emailPrefixFilter.value.push(tag)
    }
  })
}

function resetBlackList() {
  blackListForm.value.blackFrom = setting.value.blackFrom ? setting.value.blackFrom.split(',') : []
  blackListForm.value.blackContent = setting.value.blackContent ? setting.value.blackContent.split(',') : []
  blackListForm.value.blackSubject = setting.value.blackSubject ? setting.value.blackSubject.split(',') : []
}

function resetAiCodeFilter() {
  aiCodeFilter.value = setting.value.aiCodeFilter ? setting.value.aiCodeFilter.split(',') : []
}

function saveEmailPrefix() {
  const cleanList = Array.from(new Set(
    (emailPrefixFilter.value || []).map(p => (typeof p === 'string' ? p.trim() : '')).filter(Boolean)
  ))
  emailPrefixFilter.value = cleanList
  const form = {}
  form.minEmailPrefix = minEmailPrefix.value
  form.emailPrefixFilter = cleanList
  editSetting(form, true)
}

function saveAiCodeFilter() {
  editSetting({aiCodeFilter: aiCodeFilter.value + ''})
}

const opacityChange = debounce(doOpacityChange, 1000, {
  leading: false,
  trailing: true
})

function saveBlackList() {

  let form = {
    blackContent: blackListForm.value.blackContent + '',
    blackSubject: blackListForm.value.blackSubject + '',
    blackFrom: blackListForm.value.blackFrom + ''
  }

  settingLoading.value = true

  setBlackList(form).then(() => {
    getSettings()
    ElMessage({
      message: t('setSuccess'),
      type: "success",
      plain: true
    })
    blackFormShow.value = false;
  }).finally(() => {
    settingLoading.value = false;
  })
}

function banEmailAddTag(val) {
  const emails = Array.from(new Set(
      val.split(/[,，]/).map(item => item.trim()).filter(item => item)
  ));

  blackListForm.value.blackFrom.splice(blackListForm.value.blackFrom.length - 1, 1)

  emails.forEach(email => {
    if ((isEmail(email) || isDomain(email)) && !blackListForm.value.blackFrom.includes(email)) {
      blackListForm.value.blackFrom.push(email)
    }
  })
}

function aiCodeFilterAddTag(val) {
  const emails = Array.from(new Set(
      val.split(/[,，]/).map(item => item.trim()).filter(item => item)
  ));

  aiCodeFilter.value.splice(aiCodeFilter.value.length - 1, 1)

  emails.forEach(email => {
    if ((isEmail(email) || isDomain(email)) && !aiCodeFilter.value.includes(email)) {
      aiCodeFilter.value.push(email)
    }
  })
}


function delBackground() {
  ElMessageBox.confirm(t('delBackgroundConfirm'), {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning'
  }).then(() => {
    deleteBackground().then(() => {
      backgroundUrl.value = ''
      setting.value.background = null
      ElMessage({
        message: t('delSuccessMsg'),
        type: "success",
        plain: true
      })
    })
  })
}

function saveTurnstileKey() {
  const settingForm = {}
  settingForm.siteKey = turnstileForm.siteKey
  settingForm.secretKey = turnstileForm.secretKey
  editSetting(settingForm)
}

async function saveBackground() {

  let image = ''

  if (localUpShow.value) {
    image = await fileToBase64(backgroundFile, true);
  } else {
    if (backgroundUrl.value && !backgroundUrl.value.startsWith('http')) {
      ElMessage({
        message: t('imageLinkErrorMsg'),
        type: "error",
        plain: true
      })
      return
    }
    image = backgroundUrl.value
  }
  settingLoading.value = true

  setBackground(image).then(key => {
    setting.value.background = key
    showSetBackground.value = false
    ElMessage({
      message: t('saveSuccessMsg'),
      type: "success",
      plain: true
    })
    localUpShow.value = false
    backgroundImage.value = ''
  }).finally(() => {
    settingLoading.value = false
  })

}

function openSetBackground() {
  showSetBackground.value = true
}

function openCut() {
  const doc = document.createElement('input')
  doc.setAttribute('type', 'file')
  doc.setAttribute('accept', 'image/*')
  doc.click()
  doc.onchange = async (e) => {
    backgroundFile = e.target.files[0]
    backgroundImage.value = URL.createObjectURL(e.target.files[0])
    localUpShow.value = true
  }
}

function saveR2domain() {
  const settingForm = {r2Domain: r2DomainInput.value}
  editSetting(settingForm)
}

function openResendForm() {
  resendTokenFormShow.value = true
}

function openBlackListForm() {
  blackFormShow.value = true
}

function openAiCodeFilter() {
  aiCodeFilterShow.value = true
}

function saveResendToken() {
  const settingForm = {
    resendTokens: {}
  }
  const domain = resendTokenForm.domain.slice(1)
  settingForm.resendTokens[domain] = resendTokenForm.token
  editSetting(settingForm)
}

function backupSetting() {
  const settingForm = {...setting.value}
  delete settingForm.resendTokens
  delete settingForm.siteKey
  delete settingForm.secretKey
  backup = JSON.stringify(setting.value)
}

function cleanResendTokenForm() {
  resendTokenForm.token = ''
}

function beforeChange() {
  if (!settingReady.value) return false
  backupSetting()
  return true
}

function change(e) {
  if (!settingReady.value) return
  settingStore.settings = { ...settingStore.settings, ...setting.value }
  const settingForm = {...setting.value}
  delete settingForm.siteKey
  delete settingForm.secretKey
  delete settingForm.s3AccessKey
  delete settingForm.s3SecretKey
  delete settingForm.tgBotToken
  delete settingForm.resendTokens
  editSetting(settingForm, false)
}

function changeField(key, value) {
  if (!settingReady.value) return
  setting.value[key] = value
  settingStore.settings = { ...settingStore.settings, [key]: value }
  if (key === 'multiAccountEnabled') {
    localStorage.setItem('multiAccountEnabled', String(value));
  }
  editSetting({[key]: value}, false)
}

function saveTitle() {
  editSetting({title: editTitle.value})
}

function onSelectColor(color) {
  alertColorTab.value = color
  if (color === 'green') {
    selectedScenario.value = 'loginSuccess'
  } else if (color === 'yellow') {
    selectedScenario.value = 'invalidCredentials'
  } else if (color === 'red') {
    selectedScenario.value = 'noNewNodes'
  }
}

function getScenarioLabel() {
  const map = {
    loginSuccess: t('loginSuccessText'),
    registerSuccess: t('registerSuccessText'),
    invalidCredentials: t('invalidCredText'),
    passwordMismatch: t('passwordMismatchText'),
    noLandingNodes: t('noLandingNodesText'),
    noNewNodes: t('noNewNodesText')
  }
  return map[selectedScenario.value] || ''
}

function getScenarioPlaceholder() {
  const lang = currentEditingLang.value || 'zh'
  const keys = {
    loginSuccess: 'authPlaceholderLoginSuccess',
    registerSuccess: 'authPlaceholderRegisterSuccess',
    invalidCredentials: 'authPlaceholderInvalidCredentials',
    passwordMismatch: 'authPlaceholderPasswordMismatch',
    noLandingNodes: 'authPlaceholderNoLandingNodes',
    noNewNodes: 'noNewNodesPlaceholder'
  }
  const key = keys[selectedScenario.value]
  return key && ['zh', 'en'].includes(lang) ? t(key, {}, { locale: lang }) : ''
}

function getPreviewToastText() {
  const lang = currentEditingLang.value || 'zh'
  const val = authI18nForm[lang]?.[selectedScenario.value]
  if (val && val.trim()) return val
  return getScenarioPlaceholder()
}

function syncCurrentLangToOther() {
  const fromLang = currentEditingLang.value || 'zh'
  const toLang = fromLang === 'zh' ? 'en' : 'zh'

  ElMessageBox.confirm(
    t('syncToOtherLangConfirm'),
    t('warning'),
    {
      confirmButtonText: t('confirm'),
      cancelButtonText: t('cancel'),
      type: 'warning'
    }
  ).then(() => {
    Object.keys(authI18nForm[fromLang]).forEach(key => {
      authI18nForm[toLang][key] = authI18nForm[fromLang][key]
    })
    ElMessage.success(t('syncSuccess'))
  }).catch(() => {})
}

function getPreviewToastStyle() {
  const current = authI18nForm[currentEditingLang.value] || {}
  const pos = current.alertPosition || 'top-right'
  const offset = Number(current.alertOffset) || 40
  const style = {}
  if (pos === 'top-left') {
    style.top = `${offset}px`
    style.left = `${offset}px`
  } else if (pos === 'bottom-left') {
    style.bottom = `${offset}px`
    style.left = `${offset}px`
  } else if (pos === 'bottom-right') {
    style.bottom = `${offset}px`
    style.right = `${offset}px`
  } else {
    style.top = `${offset}px`
    style.right = `${offset}px`
  }
  return style
}

function resetAuthI18nForm() {
  currentEditingLang.value = (settingStore.lang || locale.value || 'zh').startsWith('en') ? 'en' : 'zh'
  alertColorTab.value = 'green'
  selectedScenario.value = 'loginSuccess'
  const rawI18n = (setting.value && setting.value.authI18n) || {}
  
  // Support both legacy flat format and new { zh: {}, en: {} } format
  const isLanguagePartitioned = Boolean(rawI18n && (rawI18n.zh || rawI18n.en));
  
  const targetLangs = ['zh', 'en'];
  targetLangs.forEach(lang => {
    if (!authI18nForm[lang]) {
      authI18nForm[lang] = createDefaultAuthLangObj()
    }
    const langSource = isLanguagePartitioned ? (rawI18n[lang] || {}) : (lang === 'zh' ? rawI18n : {})
    Object.keys(authI18nForm[lang]).forEach(key => {
      if (langSource && langSource[key] !== undefined && langSource[key] !== null) {
        authI18nForm[lang][key] = langSource[key]
      }
    })
  })

  // Backward compatibility with legacy noLandingNodes / noNewNodes
  if (setting.value && !authI18nForm.zh.noLandingNodes && setting.value.noLandingNodes) {
    authI18nForm.zh.noLandingNodes = setting.value.noLandingNodes
  }
  if (setting.value && !authI18nForm.zh.noNewNodes && setting.value.noNewNodes) {
    authI18nForm.zh.noNewNodes = setting.value.noNewNodes
  }
}

function saveAuthI18n() {
  editSetting({
    authI18n: {
      zh: { ...authI18nForm.zh },
      en: { ...authI18nForm.en }
    },
    noLandingNodes: authI18nForm.zh.noLandingNodes || '',
    noNewNodes: authI18nForm.zh.noNewNodes || ''
  })
}

function syncToOtherLang() {
  const fromLang = currentEditingLang.value
  const toLang = fromLang === 'zh' ? 'en' : 'zh'
  if (authI18nForm[fromLang] && authI18nForm[toLang]) {
    Object.keys(authI18nForm[fromLang]).forEach(key => {
      authI18nForm[toLang][key] = authI18nForm[fromLang][key]
    })
  }
  saveAuthI18n()
  ElMessage.success(t('syncSuccess'))
}

function jump(href) {
  const doc = document.createElement('a')
  doc.href = href
  doc.target = '_blank'
  doc.click()
}

function editSetting(settingForm, refreshStatus = true, closeAiDialog = false) {
  if (settingLoading.value) return
  settingLoading.value = true

  settingSet(settingForm).then(() => {
    settingLoading.value = false
    settingStore.settings = { ...settingStore.settings, ...setting.value, ...settingForm }
    if (settingForm.multiAccountEnabled !== undefined) {
      localStorage.setItem('multiAccountEnabled', String(settingForm.multiAccountEnabled));
    }
    ElMessage({
      message: t('saveSuccessMsg'),
      type: "success",
      plain: true
    })
    if (setting.value.manyEmail === 1) {
      accountStore.currentAccountId = userStore.user.account.accountId;
    }
    if (refreshStatus) {
      getSettings()
    }
    editTitleShow.value = false
    editAuthI18nShow.value = false
    r2DomainShow.value = false
    resendTokenFormShow.value = false
    turnstileShow.value = false
    tgSettingShow.value = false
    thirdEmailShow.value = false
    forwardRulesShow.value = false
    addVerifyCountShow.value = false
    regVerifyCountShow.value = false
    noticePopupShow.value = false
    addS3Show.value = false
    emailPrefixShow.value = false
    aiCodeFilterShow.value = false
    if (closeAiDialog) {
      aiHubDialogShow.value = false
    }
  }).catch((e) => {
    console.error('editSetting error:', e)
    loginOpacity.value = setting.value.loginOpacity
    setting.value = {...setting.value, ...JSON.parse(backup || '{}')}
    settingStore.settings = { ...settingStore.settings, ...setting.value }
  }).finally(() => {
    settingLoading.value = false
    clearS3Loading.value = false
  })
}
</script>

<style scoped lang="scss">
.legal-notice-card {
  align-self: start;

  summary {
    cursor: pointer;
    flex-wrap: wrap;
    list-style: none;

    &::-webkit-details-marker { display: none; }
    &::before { content: '+'; font-weight: normal; }
  }
  &[open] summary::before { content: '−'; }
  .legal-settings-hint {
    margin: 4px 0 8px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }
  .legal-form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 12px;

    @media (max-width: 600px) { grid-template-columns: 1fr; }
  }
  .legal-field-wide { grid-column: 1 / -1; }
  .legal-processing-title { margin: 10px 0 12px; font-size: 14px; }
  .legal-processing-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 6px 0;

    label { line-height: 1.5; }
  }
  .legal-settings-actions { display: flex; justify-content: end; margin-top: 12px; }
}

.settings-container {
  height: 100%;
  overflow: hidden;
  background: var(--extra-light-fill) !important;
  position: relative;

  .loading {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    z-index: 2;
    width: 100%;
    position: absolute;
    top: 0;
    left: 0;
  }

  .loading-show {
    transition: all 200ms ease 200ms;
    opacity: 1;
  }

  .loading-hide {
    transition: var(--loading-hide-transition);
    pointer-events: none;
    opacity: 0;
  }
}

.scroll {
  width: 100%;
  min-height: 100%;

  :deep(.el-scrollbar__view) {
    height: 100%;
  }

  .scroll-body {
    min-height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
}

.card-grid {

  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr));
  padding: 20px;
  gap: 20px;
  @media (max-width: 500px) {
    grid-template-columns: minmax(0, 1fr);
  }
  @media (max-width: 1023px) {
    gap: 15px;
    padding: 15px;
  }
}

.background {
  width: 249px;
  height: 140px;
  border-radius: 4px;
  border: 1px solid var(--light-border);
  @media (max-width: 500px) {
    width: 160px;
    height: 90px;
  }
}

.background-btn {
  display: flex;
  gap: 10px;
  flex-direction: column;
}

.bot-verify-select,
.reg-key-select {
  max-width: 100%;
}

.bot-verify-select {
  margin-left: 10px;
}

.settings-card {
  background-color: var(--el-bg-color);
  border-radius: 8px;
  border: 1px solid var(--el-border-color);
  transition: all 300ms;
  overflow: hidden;
}


.card-title {
  font-size: 15px;
  font-weight: bold;
  padding: 10px 20px;
  border-bottom: 1px solid var(--el-border-color);
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-wrap: anywhere;

  > .iconify {
    flex-shrink: 0;
  }
}

.oauth-sso-card {
  .oauth-provider-row {
    .title-item {
      display: flex;
      align-items: center;
      gap: 8px;

      .provider-icon {
        flex-shrink: 0;
      }
    }
  }
}

.oauth-config-dialog {
  .oauth-dialog-header {
    display: flex;
    align-items: center;
    width: 100%;

    .oauth-dialog-header-left {
      display: flex;
      align-items: center;
      gap: 10px;

      .oauth-header-icon {
        flex-shrink: 0;
      }

      .oauth-dialog-title {
        font-size: 16px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }
  }

  .oauth-dialog-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 4px 0 0 0;

    .oauth-enable-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--el-border-color-lighter);

      .enable-label-wrap {
        display: flex;
        align-items: center;
        gap: 8px;

        .enable-title {
          font-size: 14px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

        .enable-subtitle {
          font-size: 12px;
          color: var(--el-text-color-secondary);
        }
      }
    }

    .oauth-grid-form {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px 16px;

      .grid-field {
        display: flex;
        flex-direction: column;

        &.col-span-2 {
          grid-column: span 2;
        }

        .field-label {
          font-size: 13px;
          font-weight: 500;
          margin-bottom: 6px;
          color: var(--el-text-color-regular);
          display: flex;
          align-items: center;
          gap: 4px;

          .required-star {
            color: var(--el-color-danger);
            font-weight: bold;
          }
        }
      }
    }

    .oauth-callback-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 4px;
      gap: 12px;

      .callback-label-group {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        overflow: hidden;

        .callback-label {
          font-size: 12px;
          font-weight: 500;
          color: var(--el-text-color-regular);
          white-space: nowrap;
          flex-shrink: 0;
        }

        .callback-code {
          font-size: 12px;
          color: var(--el-color-primary);
          font-family: var(--font-mono, monospace);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }

      .copy-callback-btn {
        flex-shrink: 0;
        padding: 4px 8px;
      }
    }
  }
}

@media (max-width: 580px) {
  .oauth-config-dialog .oauth-dialog-body .oauth-grid-form {
    grid-template-columns: 1fr !important;
    .grid-field.col-span-2 {
      grid-column: span 1 !important;
    }
  }
  .oauth-config-dialog .oauth-dialog-body .oauth-callback-row {
    flex-direction: column;
    align-items: flex-start !important;
    gap: 6px !important;
    .copy-callback-btn {
      align-self: flex-end;
    }
  }
}

.help-icon {
  color: var(--text-muted);
  cursor: help;
}

/* Wrap translated labels while keeping configuration controls at stable widths. */
.website-card {
  .setting-item {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 6px 8px;

    > div:first-child {
      flex-shrink: 0;
    }

    > div:last-child {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 6px;
      flex-wrap: nowrap;
      margin-left: auto;
    }

    .hub-tag {
      font-size: 11px;
      padding: 0 5px;
    }
  }
}

/* The card used to carry min-height: 386px to stop the taller Static UI tab jumping; the grid
   already equalises it with its row partner, so that floor only added dead space. The tab bar's
   own 6px margin is dropped too so its gap to the first row matches the 10px page-wide rhythm. */
.customization-card {
  .custom-ui-tabs {
    margin-bottom: 0;
  }
}

.static-ui-tip {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.4;
  margin-top: 4px;

  .iconify {
    color: #e6a23c;
    flex-shrink: 0;
  }
}

.card-content {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;

  & > * {
    border-bottom: none !important;
  }
}

.custom-ui-tabs {
  display: flex;
  background: var(--el-fill-color-darker, rgba(0, 0, 0, 0.2));
  padding: 4px;
  border-radius: 8px;
  gap: 4px;
  margin-bottom: 6px;
  border: 1px solid var(--el-border-color-lighter);

  .ui-tab-item {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    color: var(--el-text-color-secondary);
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    user-select: none;

    &:hover {
      color: var(--el-text-color-primary);
    }

    &.active {
      background: var(--el-color-primary);
      color: #ffffff;
      font-weight: 600;
      box-shadow: 0 2px 8px rgba(var(--el-color-primary-rgb), 0.35);
    }
  }
}

.setting-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  font-weight: normal;

  > div:first-child {
    display: flex;
    align-items: center;
    gap: 5px;
    white-space: normal;
    overflow-wrap: anywhere;
    min-width: 0;
    max-width: 100%;

    > .iconify {
      flex-shrink: 0;
    }
  }

  > div:last-child {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    justify-items: flex-end;
    min-width: 0;
    max-width: 100%;
    font-weight: normal;

    > .el-button,
    > .el-switch,
    > .el-input-number {
      flex-shrink: 0;
    }
  }
}

.mail-mode-select,
.reg-key-select,
.bot-verify-select {
  max-width: 100%;

  :deep(.el-select__selected-item),
  :deep(.el-select__placeholder) {
    white-space: normal;
    overflow-wrap: anywhere;
    line-height: 1.4;
  }
}

.mail-mode-select :deep(.el-select__selected-item),
.mail-mode-select :deep(.el-select__placeholder) {
  font-size: var(--mail-mode-fs, 12px) !important;
  transition: font-size 0.15s ease;
}

.mail-mode-select :deep(.el-select__selected-item span),
.mail-mode-select :deep(.el-select__placeholder span) {
  font-size: var(--mail-mode-fs, 12px) !important;
}

:deep(.mail-mode-popper),
.mail-mode-popper {
  min-width: 0 !important;
  max-width: calc(100vw - 24px) !important;
}

:deep(.mail-mode-popper) .el-select-dropdown__item,
.mail-mode-popper .el-select-dropdown__item {
  font-size: 13px !important;
  height: auto;
  min-height: 34px;
  max-width: calc(100vw - 24px);
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.5;
  padding-top: 6px;
  padding-bottom: 6px;
}

.r2domain-item {
  display: flex;
  gap: 10px;
  > div:first-child {
    display: flex;
    align-items: center;
    gap: 5px;
  }

  > div:last-child {
    flex: 1;
    text-align: right;
  }
}

.title-icon.warning {
  position: relative;
  top: 2px;
  cursor: pointer;
  margin-left: 2px;
}

.warning {
  margin-left: 2px;
  color: grey;
  cursor: pointer;
}

.cropper {
  border-radius: 4px;
  border: 1px solid #D4D7DE;
  height: 397px;
  width: 705px;
  @media (max-width: 767px) {
    width: calc(100vw - 60px);
    height: calc((100vw - 60px) * 9 / 16);
  }
}

.dialog-footer {
  display: flex;
  justify-content: space-between;
}

.notice-popup-item {
  margin-top: 15px;
}

.notice-line-item {
  margin-top: 15px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 15px;

  > * {
    width: 100%;
    min-width: 0;
    max-width: 100%;
  }

  @media (max-width: 840px) {
    grid-template-columns: 1fr 1fr;
  }
  @media (max-width: 580px) {
    grid-template-columns: 1fr;
  }
}

.background-url {
  width: min(calc(100vw - 70px), 500px);
}


:deep(.el-dialog:not(.storage-config-dialog):not(.db-domains-dialog):not(.storage-scan-dialog):not(.s3-config-dialog):not(.db-config-dialog):not(.attachment-rule-dialog):not(.welcome-dialog-canvas):not(.notice-popup):not(.auth-prompt-dialog):not(.resend-table):not(.ai-hub-dialog):not(.oauth-config-dialog)) {
  width: 400px !important;
  @media (max-width: 440px) {
    width: calc(100% - 40px) !important;
    margin-right: 20px !important;
    margin-left: 20px !important;
  }
}

:deep(.storage-config-dialog.el-dialog),
:deep(.s3-config-dialog.el-dialog),
:deep(.db-config-dialog.el-dialog),
:deep(.attachment-rule-dialog.el-dialog),
:deep(.storage-config-dialog.storage-scan-dialog.el-dialog),
:deep(.storage-scan-dialog.el-dialog),
:deep(.ai-hub-dialog.el-dialog) {
  width: min(860px, calc(100vw - 32px)) !important;
  max-width: min(860px, calc(100vw - 32px)) !important;
  background: var(--el-bg-color, #ffffff) !important;
  background-color: var(--el-bg-color, #ffffff) !important;
  border: 1px solid var(--el-border-color-lighter, #e2e8f0) !important;
  border-radius: 14px !important;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.35) !important;
}

:deep(.storage-config-dialog.db-domains-dialog.el-dialog),
:deep(.db-domains-dialog.el-dialog) {
  width: min(920px, calc(100vw - 32px)) !important;
  max-width: min(920px, calc(100vw - 32px)) !important;
  background: var(--el-bg-color, #ffffff) !important;
  background-color: var(--el-bg-color, #ffffff) !important;
  border: 1px solid var(--el-border-color-lighter, #e2e8f0) !important;
  border-radius: 14px !important;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.35) !important;
}

:deep(.storage-config-dialog .el-dialog__header),
:deep(.s3-config-dialog .el-dialog__header),
:deep(.db-config-dialog .el-dialog__header),
:deep(.db-domains-dialog .el-dialog__header),
:deep(.storage-scan-dialog .el-dialog__header),
:deep(.ai-hub-dialog .el-dialog__header) {
  background: var(--el-bg-color, #ffffff) !important;
  border-bottom: 1px solid var(--el-border-color-lighter, #e2e8f0) !important;
  padding: 14px 20px !important;
  margin-right: 0 !important;
}

:deep(.storage-config-dialog .el-dialog__body),
:deep(.s3-config-dialog .el-dialog__body),
:deep(.db-config-dialog .el-dialog__body),
:deep(.db-domains-dialog .el-dialog__body),
:deep(.storage-scan-dialog .el-dialog__body),
:deep(.attachment-rule-dialog .el-dialog__body),
:deep(.ai-hub-dialog .el-dialog__body) {
  background: var(--el-bg-color, #ffffff) !important;
  padding: 16px 20px !important;
  overflow-y: visible !important;
  max-height: none !important;
  height: auto !important;
}

:deep(.storage-config-dialog .el-dialog__footer),
:deep(.s3-config-dialog .el-dialog__footer),
:deep(.db-config-dialog .el-dialog__footer),
:deep(.db-domains-dialog .el-dialog__footer),
:deep(.storage-scan-dialog .el-dialog__footer),
:deep(.ai-hub-dialog .el-dialog__footer) {
  background: var(--el-bg-color, #ffffff) !important;
  border-top: 1px solid var(--el-border-color-lighter, #e2e8f0) !important;
  padding: 12px 20px !important;
}

:deep(.resend-table.el-dialog) {
  min-height: 300px;
  width: 500px !important;
  @media (max-width: 540px) {
    width: calc(100% - 40px) !important;
    margin-right: 20px !important;
    margin-left: 20px !important;
  }
}

:deep(.notice-popup.el-dialog), :deep(.auth-prompt-dialog.el-dialog) {
  min-height: 300px;
  width: 1160px !important;
  max-width: min(1160px, calc(100vw - 32px)) !important;
  @media (max-width: 1200px) {
    width: calc(100% - 32px) !important;
    margin-right: 16px !important;
    margin-left: 16px !important;
  }
}

:deep(.resend-table .el-dialog__header) {
  padding-bottom: 5px;
}

:deep(.el-table__inner-wrapper:before) {
  background: var(--el-bg-color);
}

:deep(.cut-dialog.el-dialog) {
  width: fit-content !important;
  height: fit-content !important;
}


:deep(.forward-dialog.el-dialog) {
  width: 500px !important;
  @media (max-width: 540px) {
    width: calc(100% - 40px) !important;
    margin-right: 20px !important;
    margin-left: 20px !important;
  }
}

.forward-dialog {
  .forward-head {
    display: flex;
    align-items: center;
    gap: 8px;

    .forward-set-title {
      font-size: 16px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .warning {
      color: var(--el-color-warning);
      cursor: help;
      display: inline-flex;
      align-items: center;
    }
  }

  .rule-threshold-tip {
    font-size: 13px;
    color: var(--el-text-color-secondary);
    line-height: 1.5;
    margin-bottom: 12px;
  }

  .rule-field-label {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-primary);
    margin-bottom: 6px;
  }

  .admin-notice-callout {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    border-radius: 10px;
    background: color-mix(in srgb, var(--accent-primary) 8%, var(--bg-surface));
    border: 1px solid color-mix(in srgb, var(--accent-primary) 22%, transparent);
    margin-bottom: 4px;

    .notice-icon {
      color: var(--accent-primary);
      flex-shrink: 0;
      margin-top: 2px;
    }

    .notice-body {
      display: flex;
      flex-direction: column;
      gap: 4px;

      .notice-title {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--text-primary);
      }

      .notice-text {
        font-size: 12px;
        color: var(--text-secondary);
        line-height: 1.55;
        b {
          color: var(--text-primary);
        }
      }
    }
  }
}

/* Unified Drawer styles */
:deep(.unified-drawer.el-drawer) {
  .el-drawer__header {
    margin-bottom: 0;
    padding: 16px 20px;
    font-weight: 600;
    font-size: 16px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }
  .el-drawer__body {
    padding: 0;
  }
}

.drawer-content {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 20px;
}

.drawer-desc {
  margin-bottom: 16px;
  background: var(--bg-surface, rgba(255, 255, 255, 0.03));
  padding: 14px;
  border-radius: 6px;
  border: 1px solid var(--border-subtle, var(--el-border-color-lighter));

  .desc-title {
    font-weight: bold;
    color: var(--text-primary, var(--el-text-color-primary));
    margin-bottom: 6px;
    font-size: 14px;
  }
  .desc-body {
    color: var(--text-regular, var(--el-text-color-regular));
    font-size: 13px;
    line-height: 1.5;
    margin-bottom: 8px;
  }
  .desc-rule {
    color: var(--text-muted, var(--el-text-color-secondary));
    font-size: 12px;
    padding-top: 8px;
    border-top: 1px dashed var(--border-subtle, var(--el-border-color-lighter));
    code {
      background: var(--bg-elevated, rgba(255, 255, 255, 0.06));
      padding: 2px 4px;
      border-radius: 4px;
      font-family: monospace;
    }
  }
}

.drawer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 12px;
}

.drawer-tag-input {
  flex: 1;
  background: var(--bg-elevated, rgba(255, 255, 255, 0.02));
  border: 1px solid var(--border-subtle, var(--el-border-color-lighter));
  border-radius: 4px;
  padding: 8px;
  align-items: flex-start;
  :deep(.el-input-tag__inner) {
    min-height: 180px;
    align-items: flex-start;
    align-content: flex-start;
  }
}

.error-image {
  background: var(--light-ill);
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.cut-button {
  padding-top: 15px;
  width: 100%;
  display: flex;
  justify-content: space-between;

  .el-button {
    width: fit-content;
  }
}

.bot-verify {
  display: grid;
  grid-template-columns: 1fr auto;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;

  span {
    display: flex;
    align-items: center;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .el-button {
    width: 48px;
    margin: 0 0 0 10px;
  }
}

.forward-set-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 6px 0;

  .dialog-field {
    display: flex;
    flex-direction: column;
    gap: 6px;

    .d-label-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .d-label {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .d-sub-hint {
      font-size: 11.5px;
      color: var(--text-secondary);
    }

    .test-tg-btn {
      padding: 4px 10px !important;
      font-size: 12px !important;
      height: 26px !important;
      border-radius: 6px !important;
      border: 1px solid var(--border-subtle) !important;
      background: var(--bg-surface) !important;
      color: var(--text-primary) !important;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      transition: all 0.2s ease;

      &:hover:not(:disabled) {
        border-color: var(--accent-primary) !important;
        color: var(--accent-primary) !important;
        background: color-mix(in srgb, var(--accent-primary) 8%, var(--bg-surface)) !important;
      }
    }
  }

  .tg-options-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    padding: 12px;
    background: color-mix(in srgb, var(--accent-primary) 3%, var(--bg-surface));
    border: 1px solid var(--border-subtle);
    border-radius: 8px;

    @media (max-width: 500px) {
      grid-template-columns: 1fr;
      gap: 8px;
    }

    .tg-opt-item {
      display: flex;
      flex-direction: column;
      gap: 4px;

      .opt-label {
        font-size: 12px;
        font-weight: 500;
        color: var(--text-secondary);
      }

      .el-select {
        width: 100%;
      }
    }
  }
}

.forward {
  display: flex;
  justify-content: flex-end;
  align-items: center;

  span {
    display: flex;
    align-items: center;
  }

  .el-button {
    width: 48px;
    margin: 0 0 0 10px;
  }
}

.opt-button {
  width: fit-content !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  padding: 5px 12px !important;
  line-height: 1 !important;
  box-sizing: border-box !important;

  :deep(span) {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    line-height: 1 !important;
    gap: 4px !important;
  }

  :deep(svg), svg {
    display: block !important;
    margin: 0 auto !important;
    flex-shrink: 0 !important;
    vertical-align: middle !important;
  }
}

.email-prefix {
  display: flex;
  justify-content: space-between;
}

.prefix-filter {
  display: flex;
  flex-direction: column;
}

.s3-button {
  display: grid;
  grid-template-columns: 80px 1fr;
  gap: 15px;

  .el-button {
    margin-left: 0;
  }
}

.r2domain {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;

  .storage-type {
    margin-right: 3px;
  }

  span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .el-button {
    width: 48px;
    margin: 0 0 0 10px;
  }
}

.personalized {
  align-items: start;

  > div:last-child {
    display: flex;
    justify-content: end;

    .el-button {
      margin-left: 10px;
      margin-top: 0;
    }
  }
}

.dialog-input {
  margin-bottom: 15px;
}

.force-path-style {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  .force-path-style-left {
    padding-left: 2px;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 5px;
  }
}

.concerning-item {
  display: flex;
  align-items: center;

  .community {
    display: flex;
    row-gap: 10px;
    flex-wrap: wrap;
  }

  :deep(.el-button) {
    padding: 0 10px;
    font-weight: normal;

    i {
      font-size: 22px;
    }
  }

  > span:first-child {
    font-weight: normal;
    padding-right: 20px;
    white-space: nowrap;
  }
}

.email-title {
  font-weight: normal !important;
  display: grid;
  gap: 10px;
  grid-template-columns: 1fr auto;
  align-items: center;

  span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .el-button {
    margin-top: 0;
  }
}

.token-item {
  padding-top: 0;

  div:last-child {
    font-weight: normal;
  }
}

form .el-button {
  margin-top: 10px;
  width: 100%;
}

.el-switch {
  height: 28px;
}


:deep(.el-button--small) {
  margin-top: 2px !important;
  margin-bottom: 2px !important;
  height: 24px;
}

:deep(.el-select__wrapper) {
  min-height: 28px;
}

/* Prompt Popup Messages Dialog Styling & Large Atmosphere Preview Stage */
.auth-prompt-dialog {
  :deep(.el-dialog__body) {
    padding: 16px 20px;
    max-height: 80vh;
    overflow-y: auto;
  }
}

.auth-prompt-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.prompt-notice-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(var(--el-color-primary-rgb), 0.08);
  border-left: 3px solid var(--el-color-primary);
  border-radius: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);

  .notice-icon {
    color: var(--el-color-primary);
    flex-shrink: 0;
  }
}

.step-selection-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 14px;
  background: var(--el-fill-color-light);
  border-radius: 8px;
  border: 1px solid var(--el-border-color-lighter);

  .selection-row {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;

    .selection-label {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      min-width: 100px;

      .step-num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: var(--el-color-primary);
        color: #fff;
        font-size: 11px;
        font-weight: 700;
      }
    }
  }

  .color-badge-group {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;

    .color-badge-item {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      border: 1px solid var(--el-border-color);
      background: var(--el-bg-color);
      transition: all 0.2s ease;

      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;

        &.green {
          background: #22c55e;
          box-shadow: 0 0 6px rgba(34, 197, 94, 0.6);
        }

        &.yellow {
          background: #eab308;
          box-shadow: 0 0 6px rgba(234, 179, 8, 0.6);
        }

        &.red {
          background: #ef4444;
          box-shadow: 0 0 6px rgba(239, 68, 68, 0.6);
        }
      }

      &:hover {
        border-color: var(--el-color-primary);
      }

      &.active {
        &.green {
          border-color: #22c55e;
          background: rgba(34, 197, 94, 0.1);
          color: #22c55e;
        }

        &.yellow {
          border-color: #eab308;
          background: rgba(234, 179, 8, 0.1);
          color: #eab308;
        }

        &.red {
          border-color: #ef4444;
          background: rgba(239, 68, 68, 0.1);
          color: #ef4444;
        }
      }
    }
  }

  .scenario-pill-group {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;

    .scenario-pill {
      display: inline-flex;
      align-items: center;
      padding: 5px 12px;
      border-radius: 16px;
      font-size: 12px;
      cursor: pointer;
      border: 1px solid var(--el-border-color);
      background: var(--el-bg-color);
      color: var(--el-text-color-regular);
      transition: all 0.2s ease;

      &:hover {
        color: var(--el-color-primary);
        border-color: var(--el-color-primary);
      }

      &.active {
        background: var(--el-color-primary);
        border-color: var(--el-color-primary);
        color: #ffffff;
        font-weight: 500;
      }
    }
  }
}

.dialog-header-with-tip {
  display: inline-flex;
  align-items: center;
  gap: 8px;

  .dialog-header-info-icon {
    color: var(--el-text-color-secondary);
    cursor: pointer;
    transition: color 0.2s ease;

    &:hover {
      color: var(--el-color-primary);
    }
  }
}

.prompt-param-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  padding: 10px 14px;
  background: var(--el-fill-color-lighter);
  border-radius: 8px;
  border: 1px solid var(--el-border-color-extra-light);

  > * {
    width: 100% !important;
  }

  @media (max-width: 680px) {
    grid-template-columns: 1fr;
  }
}

.prompt-input-row {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label-wrap {
    display: flex;
    align-items: center;

    .field-label-text {
      font-size: 13px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }
}

.dialog-footer-split {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

/* Large Atmosphere & Toast Preview Stage */
.prompt-preview-container {
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  padding: 12px 16px 16px;

  .preview-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;

    .preview-title {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }

  .prompt-atmosphere-stage {
    min-height: 240px;
    height: 240px;
    border-radius: 8px;
    position: relative;
    overflow: hidden;
    transition: background 0.3s ease;

    &.dark {
      background: #050713;
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    &.light {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
    }
  }

  .atmosphere-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;

    &.green-mode {
      background: radial-gradient(circle at 80% 20%, rgba(34, 197, 94, 0.12), transparent 60%);
    }

    &.yellow-mode {
      background: radial-gradient(circle at 80% 20%, rgba(234, 179, 8, 0.12), transparent 60%);
    }

    &.red-mode {
      background: radial-gradient(circle at 80% 20%, rgba(239, 68, 68, 0.15), transparent 60%);
    }
  }

  /* Toast Box */
  .preview-toast-item {
    position: absolute;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 18px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    backdrop-filter: blur(8px);
    z-index: 10;
    max-width: 80%;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);

    &.toast-green {
      background: rgba(6, 78, 59, 0.7);
      border: 1px solid rgba(34, 197, 94, 0.6);
      color: #86efac;
      box-shadow: 0 0 20px rgba(34, 197, 94, 0.25);
    }

    &.toast-yellow {
      background: rgba(113, 63, 18, 0.7);
      border: 1px solid rgba(234, 179, 8, 0.6);
      color: #fef08a;
      box-shadow: 0 0 20px rgba(234, 179, 8, 0.25);
    }

    &.toast-red {
      background: rgba(127, 29, 29, 0.8);
      border: 1px solid rgba(239, 68, 68, 0.7);
      color: #fecaca;
      box-shadow: 0 0 20px rgba(239, 68, 68, 0.3);
    }
  }

  /* HUD Atmosphere Elements */
  .hud-corner-bracket {
    position: absolute;
    width: 28px;
    height: 28px;
    border-color: #eab308;
    border-style: solid;
    opacity: 0.85;

    &.red {
      border-color: #ef4444;
    }

    &.top-left {
      top: 10px;
      left: 10px;
      border-width: 2px 0 0 2px;
    }

    &.top-right {
      top: 10px;
      right: 10px;
      border-width: 2px 2px 0 0;
    }

    &.bottom-left {
      bottom: 10px;
      left: 10px;
      border-width: 0 0 2px 2px;
    }

    &.bottom-right {
      bottom: 10px;
      right: 10px;
      border-width: 0 2px 2px 0;
    }
  }

  .hazard-stripe-bar {
    position: absolute;
    left: 0;
    right: 0;
    height: 8px;
    background: repeating-linear-gradient(-45deg, #ef4444, #ef4444 8px, #7f1d1d 8px, #7f1d1d 16px);
    opacity: 0.9;

    &.top {
      top: 0;
    }

    &.bottom {
      bottom: 0;
    }
  }

  .center-warning-banner {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    font-size: 20px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #ef4444;
    background: rgba(127, 29, 29, 0.4);
    padding: 6px 16px;
    border-top: 1px solid #ef4444;
    border-bottom: 1px solid #ef4444;
    opacity: 0.85;
    pointer-events: none;
    max-width: calc(100% - 24px);
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: center;
  }
}

/* Welcome Email Dialog Architecture (Spacious Modal Canvas + Fullscreen Mode - Standalone Class) */
:deep(.el-dialog.welcome-dialog-canvas),
:deep(.welcome-dialog-canvas.el-dialog),
:deep(.welcome-dialog-canvas) {
  width: min(1140px, calc(100vw - 48px)) !important;
  max-width: min(1140px, calc(100vw - 48px)) !important;
  margin: 3.5vh auto !important;
  max-height: calc(100vh - 7vh) !important;
  border-radius: 16px !important;
  background: var(--el-bg-color) !important;
  background-color: var(--el-bg-color) !important;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.4), 0 0 0 1px var(--el-border-color-lighter) !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  z-index: 2000;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);

  &.is-fullscreen {
    position: fixed !important;
    top: 50px !important; /* Retain global top header */
    bottom: 22px !important; /* Retain global bottom statusbar */
    left: 12px !important;
    right: 12px !important;
    width: calc(100vw - 24px) !important;
    max-width: calc(100vw - 24px) !important;
    height: calc(100vh - 72px) !important;
    max-height: calc(100vh - 72px) !important;
    margin: 0 !important;
    border-radius: 12px !important;

    .el-dialog__body {
      height: calc(100vh - 190px) !important;
      max-height: calc(100vh - 190px) !important;
    }
  }

  .el-dialog__header {
    margin-right: 0 !important;
    padding: 14px 24px !important;
    border-bottom: 1px solid var(--el-border-color-lighter) !important;
    background: var(--el-bg-color) !important;
    background-color: var(--el-bg-color) !important;
    flex-shrink: 0 !important;
  }

  .el-dialog__body {
    padding: 16px 24px !important;
    background: var(--el-bg-color) !important;
    background-color: var(--el-bg-color) !important;
    overflow-y: auto !important;
    flex: 1 1 auto !important;
    display: flex !important;
    flex-direction: column !important;
    gap: 12px !important;
    height: calc(100vh - 200px) !important;
    max-height: calc(100vh - 200px) !important;
  }

  .el-dialog__footer {
    padding: 12px 24px !important;
    border-top: 1px solid var(--el-border-color-lighter) !important;
    background: var(--el-bg-color) !important;
    background-color: var(--el-bg-color) !important;
    flex-shrink: 0 !important;
  }
}

:deep(.el-overlay:has(.welcome-dialog-canvas.is-fullscreen)) {
  top: 50px !important;
  bottom: 22px !important;
  height: calc(100vh - 72px) !important;
}

.write-dialog-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 38px;

  .top-left {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    flex-shrink: 0;

    .quill-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: var(--el-color-primary-light-9);
      color: var(--el-color-primary);
      flex-shrink: 0;
      line-height: 1;

      :deep(svg), svg {
        display: block;
        margin: 0 auto;
        flex-shrink: 0;
      }
    }

    .dialog-main-title {
      font-size: 16.5px;
      font-weight: 700;
      color: var(--el-text-color-primary);
      white-space: nowrap;
      flex-shrink: 0;
    }

    .official-channel-tag {
      font-size: 11.5px;
      background: rgba(37, 99, 235, 0.1);
      color: #2563eb;
      border: 1px solid rgba(37, 99, 235, 0.25);
      padding: 2px 8px;
      border-radius: 9999px;
      font-weight: 600;
      white-space: nowrap;
    }

    .global-badge {
      background: linear-gradient(135deg, #7c3aed 0%, #2563eb 100%) !important;
      color: #ffffff !important;
    }
  }

  .top-spacer {
    flex: 1 1 auto;
    min-width: 12px;
  }

  .top-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
}

/* Strictly centered Tool Icon Buttons */
.tool-icon-btn {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: 32px !important;
  height: 32px !important;
  border-radius: 8px !important;
  border: 1px solid transparent !important;
  background: transparent !important;
  color: var(--el-text-color-regular) !important;
  cursor: pointer !important;
  padding: 0 !important;
  margin: 0 !important;
  line-height: 1 !important;
  box-sizing: border-box !important;
  overflow: hidden !important;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;

  .btn-text-badge {
    font-size: 13px !important;
    font-weight: 800 !important;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
    line-height: 1 !important;
    letter-spacing: -0.5px !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    margin: 0 auto !important;
  }

  :deep(svg), :deep(.iconify), svg {
    display: block !important;
    margin: 0 auto !important;
    flex-shrink: 0 !important;
    vertical-align: middle !important;
    width: 17px !important;
    height: 17px !important;
  }

  &:hover {
    background: var(--el-fill-color) !important;
    color: var(--el-color-primary) !important;
  }

  &.active {
    background: rgba(0, 120, 212, 0.12) !important;
    color: #0078D4 !important;
    border-color: rgba(0, 120, 212, 0.3) !important;
    font-weight: 600 !important;
  }

  &.danger-hover:hover {
    background: rgba(239, 68, 68, 0.1) !important;
    color: #ef4444 !important;
  }
}

/* Unified Editor Mode Switch (Segmented Toggle Control) */
.editor-mode-switch {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  background: var(--el-fill-color-darker, #e2e8f0);
  border: 1px solid var(--el-border-color-lighter, #cbd5e1);
  border-radius: 8px;
  gap: 2px;

  .mode-switch-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 26px;
    padding: 0;
    margin: 0;
    border: none;
    background: transparent;
    border-radius: 6px;
    color: var(--el-text-color-secondary, #64748b);
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);

    .iconify, svg {
      display: block;
      width: 16px;
      height: 16px;
      margin: 0 auto;
    }

    &:hover {
      color: var(--el-text-color-primary, #0f172a);
    }

    &.is-active {
      background: var(--el-bg-color, #ffffff);
      color: #0078D4;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
    }
  }
}

.tool-divider {
  width: 1px;
  height: 18px;
  background: var(--el-border-color-lighter);
  margin: 0 4px;
  flex-shrink: 0;
}

.welcome-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1 1 auto;
  min-height: 0;

  .welcome-recipients-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px;
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
    flex-shrink: 0;

    .recipients-label {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 700;
      font-size: 13.5px;
      color: var(--el-text-color-regular);

      .recipients-icon {
        color: var(--el-color-primary);
        display: block;
      }
    }

    .recipients-content {
      display: flex;
      align-items: center;
      gap: 8px;

      .audience-pill {
        display: inline-flex;
        align-items: center;
        background: var(--el-bg-color);
        padding: 4px 14px;
        border-radius: 9999px;
        border: 1px solid var(--el-border-color-lighter);
        font-size: 13px;
        font-weight: 600;
        color: var(--el-text-color-primary);
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);

        &.official-pill {
          background: rgba(37, 99, 235, 0.08) !important;
          color: #2563eb !important;
          border-color: rgba(37, 99, 235, 0.25) !important;
        }
      }

      .recipients-subtext {
        font-size: 12.5px;
        color: var(--el-text-color-secondary);
      }
    }

    &.audience-selection-row {
      .audience-controls {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .roles-selector-wrap {
        display: inline-flex;
        align-items: center;
      }
    }
  }


  .welcome-subject-bar {
    flex-shrink: 0;

    .write-subject-input :deep(.el-input__wrapper) {
      border-radius: 10px;
      font-weight: 600;
      padding: 8px 16px;
      font-size: 15px;
      height: 44px;
    }
  }

  .welcome-editor-card {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 12px;
    overflow: hidden;
    min-height: 380px;
    background: var(--el-bg-color);

    .editor-toolbar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 12px;
      background: var(--el-fill-color-light);
      border-bottom: 1px solid var(--el-border-color-lighter);
      flex-shrink: 0;

      .editor-left-tools {
        display: flex;
        align-items: center;
        gap: 3px;
        flex-wrap: wrap;

        .tool-subgroup {
          display: inline-flex;
          align-items: center;
          gap: 2px;
        }

        .rich-mode-indicator {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: 6px;
          background: var(--el-color-primary-light-9, rgba(0, 120, 212, 0.12));
          color: var(--el-color-primary, #0078D4);
          font-size: 12.5px;
          font-weight: 600;

          svg {
            display: block;
            width: 15px;
            height: 15px;
            margin: 0 auto;
          }
        }
      }

      .toolbar-spacer {
        flex: 1 1 auto;
        min-width: 12px;
      }

      .editor-right-tools {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
    }

    .editor-mount-area {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-height: 340px;
      height: 100%;

      .dialog-tiny-editor {
        flex: 1 1 auto;
        height: 100% !important;
        min-height: 340px;
      }

      .source-editor-fullscreen {
        flex: 1 1 auto;
        height: 100%;
        display: flex;
        flex-direction: column;

        .source-textarea-fullscreen {
          flex: 1 1 auto;
          height: 100%;
          display: flex;

          :deep(.el-textarea__inner) {
            height: 100% !important;
            min-height: 340px;
            font-family: 'JetBrains Mono', Consolas, Monaco, monospace;
            font-size: 13.5px;
            line-height: 1.65;
            border: none;
            border-radius: 0;
            padding: 16px 20px;
            background: var(--el-bg-color);
            color: var(--el-text-color-primary);
          }
        }
      }
    }
  }
}

.welcome-fullscreen-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 16px;

  .footer-left-rules {
    display: flex;
    align-items: center;
    gap: 24px;
    flex-wrap: wrap;

    .rule-item {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13.5px;
      color: var(--el-text-color-regular);

      .rule-label {
        font-weight: 600;
        white-space: nowrap;
      }
    }

    .broadcast-hint-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 14px;
      border-radius: 9999px;
      background: var(--el-fill-color-light);
      border: 1px solid var(--el-border-color-lighter);
      font-size: 12.5px;
      color: var(--el-text-color-secondary);
    }
  }

  .footer-right-actions {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-shrink: 0;

    .btn-save-secondary {
      height: 40px;
      padding: 0 20px;
      border-radius: 9999px;
      font-weight: 600;
      font-size: 13.5px;
      background: transparent;
      border: 1.5px solid var(--el-border-color);
      color: var(--el-text-color-regular);
      transition: all 0.2s ease;

      &:hover {
        border-color: var(--el-color-primary);
        color: var(--el-color-primary);
        background: var(--el-fill-color-light);
        transform: translateY(-1px);
      }
    }

    .btn-broadcast-primary {
      height: 40px;
      padding: 0 26px;
      border-radius: 9999px;
      font-weight: 700;
      font-size: 14px;
      background: linear-gradient(135deg, #0284c7 0%, #2563eb 100%) !important;
      border: none !important;
      color: #ffffff !important;
      box-shadow: 0 4px 16px rgba(37, 99, 235, 0.4);
      transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);

      &:hover {
        box-shadow: 0 6px 22px rgba(37, 99, 235, 0.55);
        transform: translateY(-1.5px);
        opacity: 0.95;
      }

      &:active {
        transform: translateY(0);
      }
    }
  }
}

/* TinyMCE Dark & Light Theme Harmonization Tokens */
:deep(.tox.tox-tinymce) {
  border: none !important;
  border-radius: 0 !important;
  overflow: hidden;
  background: var(--el-bg-color) !important;

  .tox-editor-container {
    background: var(--el-bg-color) !important;
  }

  .tox-editor-header,
  [data-alloy-vertical-dir="toptobottom"] {
    background: var(--el-bg-color-overlay) !important;
    border-bottom: 1px solid var(--el-border-color-lighter) !important;
    padding: 4px 6px !important;
    margin: 0 !important;
    box-shadow: none !important;
  }

  .tox-toolbar-overlord {
    background: transparent !important;
  }

  .tox-toolbar, .tox-toolbar__primary {
    background: transparent !important;
    border-bottom: none !important;
    padding: 0 !important;
    gap: 2px !important;
    display: flex !important;
    align-items: center !important;
  }

  .tox-toolbar__group {
    display: inline-flex !important;
    align-items: center !important;
    gap: 2px !important;
    padding: 0 2px !important;
    margin: 0 !important;
    border: none !important;
  }

  /* Regular Icon Buttons */
  .tox-tbtn:not(.tox-tbtn--select) {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 28px !important;
    height: 28px !important;
    min-width: 28px !important;
    max-width: 28px !important;
    margin: 0 1px !important;
    padding: 0 !important;
    border: 1px solid transparent !important;
    border-radius: 6px !important;
    background: transparent !important;
    color: var(--el-text-color-regular) !important;
    box-sizing: border-box !important;
    line-height: 1 !important;
    cursor: pointer !important;
    overflow: hidden !important;
    transition: all 0.15s ease !important;

    .tox-icon,
    .tox-tbtn__icon-wrap,
    .tox-tbtn__icon-custom {
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 28px !important;
      height: 28px !important;
      margin: 0 auto !important;
      padding: 0 !important;
      line-height: 1 !important;
    }

    svg {
      display: block !important;
      width: 24px !important;
      height: 24px !important;
      min-width: 24px !important;
      min-height: 24px !important;
      max-width: 24px !important;
      max-height: 24px !important;
      margin: 0 auto !important;
      padding: 0 !important;
      flex-shrink: 0 !important;
      transform: scale(0.625) !important;
      transform-origin: 12px 12px !important;
      vertical-align: middle !important;
      fill: currentColor !important;
    }

    &:hover {
      background: var(--el-fill-color) !important;
      color: var(--el-color-primary) !important;
    }

    &.tox-tbtn--enabled, &[aria-pressed="true"] {
      background: var(--el-color-primary-light-9, rgba(91, 110, 245, 0.12)) !important;
      color: var(--el-color-primary) !important;
      font-weight: 600 !important;
    }

    &.tox-tbtn--disabled, &[aria-disabled="true"] {
      opacity: 0.35 !important;
      cursor: not-allowed !important;
      background: transparent !important;
    }
  }

  /* Select Dropdowns (Blocks, Font Size, Tables) */
  .tox-tbtn.tox-tbtn--select {
    height: 28px !important;
    padding: 0 6px !important;
    margin: 0 1px !important;
    border: 1px solid transparent !important;
    border-radius: 6px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: space-between !important;
    gap: 2px !important;
    color: var(--el-text-color-regular) !important;
    background: transparent !important;
    cursor: pointer !important;
    transition: all 0.15s ease !important;

    &:hover {
      background: var(--el-fill-color) !important;
      color: var(--el-color-primary) !important;
    }

    &.tox-tbtn--bespoke {
      width: 80px !important;
      min-width: 80px !important;
      max-width: 100px !important;
    }

    &[data-mce-name="table"] {
      width: 28px !important;
      min-width: 28px !important;
      max-width: 28px !important;
      padding: 0 !important;
      margin: 0 1px !important;
      justify-content: center !important;

      .tox-tbtn__select-chevron {
        display: none !important;
        width: 0 !important;
        height: 0 !important;
        visibility: hidden !important;
      }

      .tox-icon,
      .tox-tbtn__icon-wrap {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 28px !important;
        height: 28px !important;
        margin: 0 auto !important;
        padding: 0 !important;

        svg {
          display: block !important;
          width: 24px !important;
          height: 24px !important;
          transform: scale(0.625) !important;
          transform-origin: 12px 12px !important;
          fill: currentColor !important;
        }
      }
    }

    .tox-tbtn__select-label {
      display: inline-block !important;
      font-size: 12px !important;
      font-weight: 500 !important;
      color: inherit !important;
      margin: 0 !important;
      padding: 0 !important;
      white-space: nowrap !important;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
      line-height: 28px !important;
      text-align: left !important;
    }

    .tox-tbtn__select-chevron {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      margin: 0 0 0 auto !important;
      padding: 0 !important;
      width: 10px !important;
      height: 10px !important;
      flex-shrink: 0 !important;

      svg {
        display: block !important;
        width: 10px !important;
        height: 10px !important;
        min-width: 10px !important;
        min-height: 10px !important;
        max-width: 10px !important;
        max-height: 10px !important;
        transform: none !important;
        margin: 0 auto !important;
        fill: currentColor !important;
      }
    }
  }

  /* Split Buttons */
  .tox-split-button {
    height: 28px !important;
    margin: 0 1px !important;
    padding: 0 !important;
    border-radius: 6px !important;
    display: inline-flex !important;
    align-items: center !important;
    overflow: hidden !important;
    border: 1px solid transparent !important;
    transition: all 0.15s ease !important;
    box-sizing: border-box !important;

    &:hover {
      background: var(--el-fill-color) !important;
    }

    & > .tox-tbtn,
    & > [role="presentation"]:not(.tox-split-button__chevron) {
      width: 22px !important;
      min-width: 22px !important;
      max-width: 22px !important;
      height: 28px !important;
      border-radius: 6px 0 0 6px !important;
      padding: 0 !important;
      margin: 0 !important;
      border: none !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      overflow: hidden !important;

      .tox-icon,
      .tox-tbtn__icon-wrap {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 22px !important;
        height: 28px !important;
        margin: 0 auto !important;
        padding: 0 !important;
      }

      svg {
        display: block !important;
        width: 24px !important;
        height: 24px !important;
        min-width: 24px !important;
        min-height: 24px !important;
        max-width: 24px !important;
        max-height: 24px !important;
        transform: scale(0.5833) !important;
        transform-origin: 12px 12px !important;
        margin: 0 auto !important;
        fill: currentColor !important;
      }
    }

    & > .tox-split-button__chevron,
    & > [role="presentation"].tox-split-button__chevron {
      width: 14px !important;
      min-width: 14px !important;
      max-width: 14px !important;
      height: 28px !important;
      border-radius: 0 6px 6px 0 !important;
      padding: 0 !important;
      margin: 0 !important;
      border: none !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;

      &:hover {
        background: var(--el-fill-color-darker) !important;
      }

      svg {
        display: block !important;
        width: 10px !important;
        height: 10px !important;
        min-width: 10px !important;
        min-height: 10px !important;
        max-width: 10px !important;
        max-height: 10px !important;
        transform: none !important;
        margin: 0 auto !important;
        fill: currentColor !important;
      }
    }
  }

  .tox-separator {
    height: 16px !important;
    width: 1px !important;
    margin: 0 4px !important;
    background: var(--el-border-color-lighter) !important;
    border: none !important;
    flex-shrink: 0 !important;
  }

  .tox-edit-area {
    border-top: 1px solid var(--el-border-color-lighter) !important;
  }

  .tox-edit-area__iframe {
    background: var(--el-bg-color) !important;
  }
}

/* High-risk confirmation dialog */
:deep(.high-risk-modal) {
  .btn-danger-confirm {
    background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%) !important;
    border: none !important;
    color: #ffffff !important;
    font-weight: 700 !important;
    box-shadow: 0 4px 14px rgba(239, 68, 68, 0.4) !important;
  }
}

/* Storage Configuration Dialog (Wide 880px 2-Column Responsive Layout) */
.storage-config-dialog {
  .s3-modal-body {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .provider-preset-pills-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-top: 4px;

    .provider-pill {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 10px;
      border-radius: 8px;
      border: 1px solid var(--border-subtle, #e2e8f0);
      background: var(--bg-surface, #ffffff);
      cursor: pointer;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--text-primary, #1e293b);
      transition: all 0.2s ease;

      &:hover {
        border-color: var(--accent-primary, #3b82f6);
        background: var(--bg-hover, #f8fafc);
      }

      &.active {
        border-color: var(--accent-primary, #3b82f6);
        background: color-mix(in srgb, var(--accent-primary, #3b82f6) 8%, var(--bg-surface, #ffffff));
        color: var(--accent-primary, #3b82f6);
        font-weight: 600;
      }

      .p-icon {
        flex-shrink: 0;
        &.b2 { color: #e11d48; }
        &.aws { color: #f59e0b; }
        &.r2 { color: #f97316; }
        &.custom { color: #8b5cf6; }
      }
    }
  }

  .b2-guidance-box {
    padding: 8px 12px;
    border-radius: 8px;
    background: color-mix(in srgb, #e11d48 7%, var(--bg-surface, #ffffff));
    border: 1px solid color-mix(in srgb, #e11d48 20%, transparent);
    font-size: 12px;
    line-height: 1.5;
    color: var(--text-primary, #334155);

    &.compact {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .g-icon {
      color: #e11d48;
      flex-shrink: 0;
    }

    code {
      background: rgba(0, 0, 0, 0.06);
      padding: 1px 4px;
      border-radius: 4px;
      font-size: 11.5px;
      font-family: monospace;
    }
  }

  .s3-form-2col {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-top: 2px;

    .s3-col {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
  }

  .dialog-row-2col {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .fps-switch-wrapper {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 32px;

    .fps-label {
      font-size: 12px;
      color: var(--text-secondary, #64748b);
    }
  }

  .test-feedback-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 4px;
    padding-top: 8px;
    border-top: 1px dashed var(--el-border-color-lighter);

    .test-conn-btn {
      flex-shrink: 0;
      height: 32px;
      border-radius: 6px;
      padding: 0 12px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
    }

    .test-feedback-box-inline {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 12px;
      min-height: 32px;

      &.success {
        background: color-mix(in srgb, #10b981 10%, var(--bg-surface, #ffffff));
        border: 1px solid color-mix(in srgb, #10b981 25%, transparent);
        color: #065f46;
        .fb-icon { color: #10b981; flex-shrink: 0; }
      }

      &.error {
        background: color-mix(in srgb, #ef4444 10%, var(--bg-surface, #ffffff));
        border: 1px solid color-mix(in srgb, #ef4444 25%, transparent);
        color: #991b1b;
        .fb-icon { color: #ef4444; flex-shrink: 0; }
      }

      .fb-title {
        font-weight: 600;
        white-space: nowrap;
      }

      .latency-pill {
        flex-shrink: 0;
        height: 20px;
        padding: 0 4px;
        font-size: 11px;
      }

      .fb-msg {
        font-size: 11.5px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }

  .dialog-footer-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }
}

.storage-db-card {
  .setting-item {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 6px 10px;
    border-bottom: none !important;

    &:last-child {
      border-bottom: none !important;
    }

    > .title-item {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 5px;
    }
  }

  .storage-item-right {
    display: flex !important;
    justify-content: flex-end !important;
    align-items: center !important;
    gap: 8px !important;
    flex-wrap: nowrap !important;
    margin-left: auto !important;

    > .el-button,
    > .el-input-number,
    > .el-switch,
    > .hub-unit-text {
      flex-shrink: 0;
    }

    .hub-unit-text {
      font-size: 12px;
      color: var(--el-text-color-secondary);
      font-weight: 500;
      user-select: none;
    }

    .el-button.opt-btn-inline {
      width: 28px !important;
      min-width: 28px !important;
      height: 28px !important;
      padding: 0 !important;
      margin: 0 !important;
      font-size: 14px !important;
      border-radius: 6px !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      box-shadow: none !important;
    }

    .el-button.opt-btn-secondary {
      background: var(--el-fill-color-light) !important;
      border-color: var(--el-border-color) !important;
      color: var(--el-text-color-primary) !important;

      &:hover {
        background: var(--el-fill-color) !important;
        border-color: var(--el-color-primary) !important;
        color: var(--el-color-primary) !important;
      }
    }

    .hub-tag {
      display: inline-flex;
      align-items: center;
      font-size: 11.5px;
      font-weight: 500;
      border-radius: 6px;
      max-width: 100% !important;
      white-space: nowrap !important;
    }

    .hub-sub-tag {
      font-size: 10.5px;
      padding: 0 4px;
      height: 20px;
      line-height: 18px;
    }
  }

  .val-text {
    font-size: 13px;
    color: var(--el-text-color-primary);
    max-width: 170px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: right;

    &.code-text {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
    }

    &.empty-text {
      color: var(--el-text-color-placeholder);
      font-style: italic;
    }
  }

  .fallback-text {
    color: var(--el-text-color-secondary);
    font-size: 12px;
    display: inline-flex;
    align-items: center;
  }
}

.db-domains-dialog {
  .domains-modal-body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 2px 0;
  }

  .domains-summary-banner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 14px;
    background: var(--el-fill-color-light, #f8fafc);
    border: 1px solid var(--el-border-color-lighter, #e2e8f0);
    border-radius: 8px;

    .b-left {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
      color: var(--el-text-color-primary);

      .b-icon {
        color: var(--el-color-primary);
      }
    }
  }

  .domains-3col-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
  }

  .domain-card {
    border: 1px solid var(--el-border-color-light, #e2e8f0);
    border-radius: 10px;
    padding: 12px 14px;
    background: var(--el-bg-color, #ffffff);
    transition: all 0.2s ease;
    display: flex;
    flex-direction: column;

    &:hover {
      border-color: var(--el-color-primary-light-5, #93c5fd);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
    }

    &.domain-user-card {
      border-top: 3px solid #8b5cf6;
    }
    &.domain-mail-card {
      border-top: 3px solid #3b82f6;
    }
    &.domain-attachment-card {
      border-top: 3px solid #10b981;
    }

    .d-card-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      padding-bottom: 6px;
      border-bottom: 1px dashed var(--el-border-color-lighter, #f1f5f9);

      .d-title-group {
        display: flex;
        align-items: center;
        gap: 6px;

        .d-head-icon-circle {
          width: 26px;
          height: 26px;
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;

          &.user {
            background: rgba(139, 92, 246, 0.12);
            color: #8b5cf6;
          }
          &.mail {
            background: rgba(59, 130, 246, 0.12);
            color: #3b82f6;
          }
          &.attachment {
            background: rgba(16, 185, 129, 0.12);
            color: #10b981;
          }
        }

        .d-title-texts {
          .d-main-title {
            font-size: 13px;
            font-weight: 600;
            color: var(--el-text-color-primary);
            display: inline-flex;
            align-items: center;
          }
        }
      }
    }

    .d-card-grid {
      display: grid;
      grid-template-columns: 70px 1fr;
      gap: 6px 8px;
      font-size: 12px;
      flex: 1;

      .g-lbl {
        color: var(--el-text-color-secondary, #64748b);
      }

      .g-val {
        color: var(--el-text-color-primary, #1e293b);
        font-weight: 500;
        word-break: break-all;
        display: inline-flex;
        align-items: center;

        &.mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 11.5px;
        }

        &.stats {
          color: var(--el-color-primary, #3b82f6);
          font-weight: 600;
        }
      }
    }
  }
}

.storage-scan-dialog {
  .scan-body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 2px 0;
  }

  .scan-loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 36px 0;
    gap: 12px;

    .scan-loading-text {
      font-size: 13.5px;
      color: var(--el-text-color-secondary);
      font-weight: 500;
    }
  }

  .scan-summary-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: color-mix(in srgb, var(--el-color-success) 10%, var(--bg-surface));
    border: 1px solid color-mix(in srgb, var(--el-color-success) 30%, transparent);
    padding: 8px 14px;
    border-radius: 8px;

    &.warn {
      background: color-mix(in srgb, var(--el-color-warning) 10%, var(--bg-surface));
      border-color: color-mix(in srgb, var(--el-color-warning) 30%, transparent);
    }

    .sum-left {
      display: flex;
      align-items: center;
      gap: 10px;

      .sum-icon {
        color: var(--el-color-success);
      }
      &.warn .sum-icon {
        color: var(--el-color-warning);
      }

      .sum-title {
        font-size: 13.5px;
        font-weight: 600;
        color: var(--el-text-color-primary);
        display: inline-flex;
        align-items: center;
      }
    }

    .sum-right {
      display: flex;
      align-items: center;

      .safe-tag-pill {
        display: inline-flex;
        align-items: center;
        font-size: 11.5px;
        font-weight: 500;
        color: var(--el-color-success-dark-2, #15803d);
        background: rgba(16, 185, 129, 0.1);
        padding: 2px 8px;
        border-radius: 6px;
      }
    }
  }

  .scan-probe-history {
    margin-block: 12px;
    overflow-x: auto;
    summary { cursor: pointer; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 4px 6px; text-align: start; border-bottom: 1px solid var(--el-border-color-light); }
    small { display: block; }
  }

  .scan-2col-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .scan-metric-card {
    border: 1px solid var(--el-border-color, #e2e8f0);
    border-radius: 10px;
    padding: 12px 14px;
    background: var(--bg-surface, #ffffff);

    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 8px;

      .head-left {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 13px;
        font-weight: 600;
        color: var(--el-text-color-primary);

        .head-icon {
          &.kv { color: #f59e0b; }
          &.d1 { color: #3b82f6; }
        }
      }

      .head-tag {
        font-size: 11px;
      }
    }

    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;

      .metric-item {
        background: color-mix(in srgb, var(--el-fill-color-light) 60%, transparent);
        padding: 8px 10px;
        border-radius: 8px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;

        .m-val {
          font-size: 15px;
          font-weight: 700;
          color: var(--el-text-color-primary);
          font-family: ui-monospace, SFMono-Regular, monospace;
        }

        .m-lbl {
          font-size: 11.5px;
          font-weight: 600;
          color: var(--el-text-color-primary);
          margin-top: 2px;
          display: inline-flex;
          align-items: center;
        }
      }
    }

    .mime-breakdown-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
      padding-top: 6px;
      border-top: 1px dashed var(--el-border-color-lighter);

      .mime-pill {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        font-size: 11px;
        color: var(--el-text-color-secondary);
        background: rgba(0, 0, 0, 0.03);
        padding: 2px 6px;
        border-radius: 4px;
      }
    }
  }
}

/* AI Hub Card & Dialog Scoped Styles */
.ai-hub-card {
  .card-title {
    display: flex;
    align-items: center;
  }

  .setting-item {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 6px 10px;

    > div:first-child {
      flex-shrink: 0;
    }
  }

  .ai-api-ctrl-right,
  .ai-input-ctrl {
    display: flex !important;
    justify-content: flex-end !important;
    align-items: center !important;
    gap: 8px !important;
    flex-wrap: nowrap !important;
    margin-left: auto !important;

    > .el-button,
    > .el-input-number,
    > .el-switch,
    > .hub-unit-text {
      flex-shrink: 0;
    }

    .hub-tag {
      font-size: 12px;
      padding: 0 8px;
      height: 26px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      max-width: 100% !important;
    }

    .hub-sub-tag {
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 11px;
      padding: 0 6px;
      height: 22px;
      border-radius: 4px;
    }

    .hub-unit-text {
      font-size: 12px;
      color: var(--el-text-color-secondary);
      font-weight: 500;
      user-select: none;
    }

    .el-button.opt-btn-inline {
      width: 28px !important;
      min-width: 28px !important;
      height: 28px !important;
      padding: 0 !important;
      margin: 0 !important;
      font-size: 14px !important;
      border-radius: 6px !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      box-shadow: none !important;
    }

    .el-button.opt-btn-secondary {
      background: var(--el-fill-color-light) !important;
      border-color: var(--el-border-color) !important;
      color: var(--el-text-color-primary) !important;

      &:hover {
        background: var(--el-fill-color) !important;
        border-color: var(--el-color-primary) !important;
        color: var(--el-color-primary) !important;
      }
    }
  }

  .ai-info-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12.5px;
    color: var(--el-text-color-regular);
    background: var(--el-fill-color-light);
    padding: 3px 10px;
    border-radius: 6px;
    border: 1px solid var(--el-border-color-lighter);
    max-width: 380px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    gap: 6px;

    .key-indicator {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--el-color-info-light-3, #9ca3af);
      display: inline-block;

      &.active {
        background: var(--el-color-success, #10b981);
        box-shadow: 0 0 6px rgba(16, 185, 129, 0.4);
      }
    }

    &.ai-key-masked {
      color: var(--el-color-success-dark-2, #059669);
      font-weight: 600;
      letter-spacing: 0.5px;
    }
  }

  .ai-model-badge {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent-primary, #6366f1);
    background: var(--el-fill-color-light);
    padding: 3px 8px;
    border-radius: 6px;
    border: 1px solid var(--el-border-color-lighter);
  }
}

/* Below 500px the card offers ~207px of content width, so a long status pill overflows the
   card even after the whole group wraps, and overflow:hidden makes the config buttons unclickable. */
@media (max-width: 500px) {
  .website-card,
  .storage-db-card,
  .ai-hub-card {
    .storage-item-right,
    .ai-api-ctrl-right,
    .ai-input-ctrl {
      flex-wrap: wrap !important;
      row-gap: 6px !important;
      max-width: 100% !important;
    }

    .hub-tag {
      height: auto;
      min-height: 20px;
      padding-top: 3px;
      padding-bottom: 3px;
      max-width: 100% !important;
      white-space: normal !important;
      line-height: 1.35;
      justify-content: flex-start;
      text-align: left;
    }
  }

  /* The mail-mode select width is pinned per locale by JS to prevent jitter, but a narrow
     row is only ~207px, so the pinned width must yield here or it overflows the card. */
  .website-card {
    .setting-item > div:last-child {
      flex-wrap: wrap;
      row-gap: 6px;
    }

    .mail-mode-select {
      width: 100% !important;
    }
  }
}

/* Dialog Scoped Details (Zero Scrollbars, Expanded 860px Canvas) */
.ai-hub-form {
  .el-button {
    width: auto !important;
    margin-top: 0 !important;
  }

  .ai-dialog-alert {
    margin-bottom: 18px;
  }

  .ai-dialog-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    align-items: start;

    @media (max-width: 680px) {
      grid-template-columns: 1fr;
      gap: 12px;
    }
  }

  /* Synchronize right column selects to be equal in size, height and padding to left inputs */
  .ai-model-select,
  .ai-models-pool-select {
    width: 100% !important;

    :deep(.el-select__wrapper) {
      height: 32px !important;
      min-height: 32px !important;
      max-height: 32px !important;
      line-height: 30px !important;
      padding: 1px 11px !important;
      border-radius: 8px !important;
      box-sizing: border-box !important;
      font-size: 14px !important;
      display: flex !important;
      align-items: center !important;
    }

    :deep(.el-select__prefix) {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      height: 100% !important;
      margin-right: 6px !important;
      flex-shrink: 0 !important;
    }

    :deep(.el-select__placeholder) {
      line-height: 30px !important;
      font-size: 13.5px !important;
    }

    :deep(.el-select__selected-item) {
      line-height: 30px !important;
      font-size: 13.5px !important;
    }

    .is-loading {
      animation: rotating 2s linear infinite;
    }
  }

  .ai-models-pool-select {
    :deep(.el-select__wrapper) {
      flex-wrap: nowrap !important;
      overflow: hidden !important;
    }

    :deep(.el-select__selection) {
      flex-wrap: nowrap !important;
      overflow: hidden !important;
      max-width: 100% !important;
      min-width: 0 !important;
      height: 100% !important;
      align-items: center !important;
      gap: 5px !important;
      padding: 0 !important;
    }

    :deep(.el-select__selected-item) {
      line-height: normal !important;
      font-size: 12px !important;
      display: inline-flex !important;
      align-items: center !important;
    }

    :deep(.el-tag) {
      height: 22px !important;
      line-height: 20px !important;
      padding: 0 6px !important;
      border-radius: 6px !important;
      font-size: 12px !important;
      font-weight: 500 !important;
      margin: 0 !important;
      flex-shrink: 0 !important;
      background-color: var(--el-fill-color-light, #f1f5f9) !important;
      border: 1px solid var(--el-border-color-lighter, #e2e8f0) !important;
      color: var(--el-text-color-regular, #475569) !important;
      box-sizing: border-box !important;
      overflow: visible !important;
      white-space: nowrap !important;
      text-overflow: clip !important;

      .el-tag__content {
        overflow: visible !important;
        text-overflow: clip !important;
        white-space: nowrap !important;
      }

      .el-select__tags-text {
        overflow: visible !important;
        text-overflow: clip !important;
        white-space: nowrap !important;
      }
    }

    :deep(.el-tag.is-closable) {
      max-width: none !important;
    }

    /* +N collapse tag: Uniform gray background, identical to regular tags (no special purple pill badge) */
    :deep(.el-tag:not(.is-closable)) {
      cursor: pointer !important;
      transition: all 0.2s ease !important;

      &:hover {
        background-color: #e2e8f0 !important;
        border-color: #cbd5e1 !important;
        color: #1e293b !important;
      }
    }
  }

  .ai-field-hint {
    font-size: 11.5px;
    color: var(--el-text-color-secondary);
    margin-top: 4px;
    line-height: 1.4;
  }

  .ai-model-opt-wrapper {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    gap: 10px;
  }

  .ai-model-opt-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ai-model-opt-latency {
    flex-shrink: 0;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 4px;
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
    font-weight: 600;
    line-height: 1.4;
  }
}

</style>

<style>
.el-popper.is-dark {
}

/* Epomail Storage & Database Hub Dialogs Unscoped Overrides */
.el-dialog.storage-config-dialog,
.el-dialog.s3-config-dialog,
.el-dialog.db-config-dialog,
.el-dialog.attachment-rule-dialog,
.el-dialog.storage-scan-dialog {
  width: min(880px, calc(100vw - 32px)) !important;
  max-width: min(880px, calc(100vw - 32px)) !important;
  background-color: #ffffff !important;
  background: #ffffff !important;
  border-radius: 14px !important;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.35) !important;
  opacity: 1 !important;
  overflow: visible !important;
  margin: auto !important;
}

html.dark .el-dialog.storage-config-dialog,
html.dark .el-dialog.s3-config-dialog,
html.dark .el-dialog.db-config-dialog,
html.dark .el-dialog.attachment-rule-dialog,
html.dark .el-dialog.storage-scan-dialog {
  background-color: #111827 !important;
  background: #111827 !important;
}

/* Epomail AI Hub Dialog Dedicated Responsive Styling (Expanded 860px Canvas, Zero Scrollbars & Zero White Bleeding) */
.el-dialog.ai-hub-dialog {
  width: min(860px, calc(100vw - 32px)) !important;
  max-width: min(860px, calc(100vw - 32px)) !important;
  background-color: #ffffff !important;
  background: #ffffff !important;
  border: 1px solid #e2e8f0 !important;
  border-radius: 14px !important;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.35) !important;
  opacity: 1 !important;
  overflow: visible !important;
  margin: auto !important;
}

.ai-hub-dialog .el-dialog__header {
  background-color: #ffffff !important;
  background: #ffffff !important;
  border-bottom: 1px solid #e2e8f0 !important;
  padding: 16px 24px !important;
  margin-right: 0 !important;
  border-top-left-radius: 14px !important;
  border-top-right-radius: 14px !important;
}

.ai-hub-dialog .el-dialog__title {
  color: var(--el-text-color-primary, #0f172a) !important;
  font-weight: 700 !important;
  font-size: 16px !important;
}

.ai-hub-dialog .el-dialog__body {
  background-color: #ffffff !important;
  background: #ffffff !important;
  padding: 20px 24px !important;
  overflow-y: visible !important;
  overflow: visible !important;
  max-height: none !important;
  height: auto !important;
}

.ai-hub-dialog .el-dialog__footer {
  background-color: #ffffff !important;
  background: #ffffff !important;
  border-top: 1px solid #e2e8f0 !important;
  padding: 14px 24px !important;
  border-bottom-left-radius: 14px !important;
  border-bottom-right-radius: 14px !important;
}

.ai-hub-dialog form .el-button {
  width: auto !important;
  margin-top: 0 !important;
}

/* ZERO-SCROLLBAR ENFORCEMENT FOR AI HUB DIALOG */
.ai-hub-dialog ::-webkit-scrollbar,
.ai-hub-dialog .el-dialog__body::-webkit-scrollbar,
.ai-hub-dialog .detected-chips-container::-webkit-scrollbar {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
}
.ai-hub-dialog,
.ai-hub-dialog .el-dialog__body,
.ai-hub-dialog .detected-chips-container {
  scrollbar-width: none !important;
  -ms-overflow-style: none !important;
}

/* HTML.DARK STRICT OVERRIDES FOR AI HUB DIALOG - 100% ELIMINATE WHITE BACKGROUND */
html.dark .el-dialog.ai-hub-dialog {
  background-color: #111827 !important;
  background: #111827 !important;
  border-color: #374151 !important;
  color: #f3f4f6 !important;
}

html.dark .ai-hub-dialog .el-dialog__header {
  background-color: #111827 !important;
  background: #111827 !important;
  border-bottom-color: #374151 !important;
}

html.dark .ai-hub-dialog .el-dialog__title {
  color: #f3f4f6 !important;
}

html.dark .ai-hub-dialog .el-dialog__body {
  background-color: #111827 !important;
  background: #111827 !important;
  color: #e5e7eb !important;
  overflow-y: visible !important;
  overflow: visible !important;
  max-height: none !important;
  height: auto !important;
}

html.dark .ai-hub-dialog .el-dialog__footer {
  background-color: #111827 !important;
  background: #111827 !important;
  border-top-color: #374151 !important;
}

html.dark .ai-hub-dialog .el-form-item__label {
  color: #d1d5db !important;
}

html.dark .ai-hub-dialog .el-input__wrapper {
  background-color: #1f2937 !important;
  box-shadow: 0 0 0 1px #374151 inset !important;
}

html.dark .ai-hub-dialog .el-input__inner {
  color: #f3f4f6 !important;
}

html.dark .ai-hub-dialog .el-select__wrapper {
  background-color: #1f2937 !important;
  box-shadow: 0 0 0 1px #374151 inset !important;
  color: #f3f4f6 !important;
}

html.dark .ai-hub-dialog .el-select__selected-item {
  color: #f3f4f6 !important;
}

html.dark .ai-hub-dialog .ai-field-hint {
  color: #9ca3af !important;
}

html.dark .ai-model-opt-latency {
  background: rgba(16, 185, 129, 0.22) !important;
  color: #34d399 !important;
}

html.dark .ai-model-dropdown,
html.dark .ai-models-pool-dropdown {
  background: #1f2937 !important;
  border-color: #374151 !important;
}

html.dark .ai-model-dropdown .el-select-dropdown__item,
html.dark .ai-models-pool-dropdown .el-select-dropdown__item {
  color: #f3f4f6 !important;
}

html.dark .ai-model-dropdown .el-select-dropdown__item.hover,
html.dark .ai-model-dropdown .el-select-dropdown__item:hover,
html.dark .ai-models-pool-dropdown .el-select-dropdown__item.hover,
html.dark .ai-models-pool-dropdown .el-select-dropdown__item:hover {
  background-color: #374151 !important;
}

/* Synchronize right column selects to be equal in size, height and padding to left inputs */
.ai-hub-dialog .ai-model-select .el-select__wrapper,
.ai-hub-dialog .ai-models-pool-select .el-select__wrapper {
  height: 32px !important;
  min-height: 32px !important;
  max-height: 32px !important;
  line-height: 30px !important;
  padding: 1px 11px !important;
  border-radius: 8px !important;
  box-sizing: border-box !important;
  font-size: 14px !important;
  display: flex !important;
  align-items: center !important;
}

.ai-hub-dialog .ai-model-select .el-select__prefix,
.ai-hub-dialog .ai-models-pool-select .el-select__prefix {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  height: 100% !important;
  margin-right: 6px !important;
  flex-shrink: 0 !important;
}

.ai-hub-dialog .ai-model-select .el-select__placeholder,
.ai-hub-dialog .ai-models-pool-select .el-select__placeholder {
  line-height: 30px !important;
  font-size: 13.5px !important;
}

.ai-hub-dialog .ai-model-select .el-select__selected-item {
  line-height: 30px !important;
  font-size: 13.5px !important;
}

/* AI Models Pool Select: Single-row +N directional collapse display */
.ai-hub-dialog .ai-models-pool-select .el-select__wrapper {
  flex-wrap: nowrap !important;
  overflow: hidden !important;
}

.ai-hub-dialog .ai-models-pool-select .el-select__selection {
  flex-wrap: nowrap !important;
  overflow: hidden !important;
  max-width: 100% !important;
  min-width: 0 !important;
  height: 100% !important;
  align-items: center !important;
  gap: 5px !important;
  padding: 0 !important;
}

.ai-hub-dialog .ai-models-pool-select .el-select__selected-item {
  line-height: normal !important;
  font-size: 12px !important;
  display: inline-flex !important;
  align-items: center !important;
}

/* Selected model tags inside pool select: Display model name completely with zero truncation ellipsis */
.ai-hub-dialog .ai-models-pool-select .el-tag {
  height: 22px !important;
  line-height: 20px !important;
  padding: 0 6px !important;
  border-radius: 6px !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  margin: 0 !important;
  flex-shrink: 0 !important;
  background-color: var(--el-fill-color-light, #f1f5f9) !important;
  border: 1px solid var(--el-border-color-lighter, #e2e8f0) !important;
  color: var(--el-text-color-regular, #475569) !important;
  box-sizing: border-box !important;
  overflow: visible !important;
  white-space: nowrap !important;
  text-overflow: clip !important;
}

.ai-hub-dialog .ai-models-pool-select .el-tag .el-tag__content {
  overflow: visible !important;
  text-overflow: clip !important;
  white-space: nowrap !important;
}

.ai-hub-dialog .ai-models-pool-select .el-tag .el-select__tags-text {
  overflow: visible !important;
  text-overflow: clip !important;
  white-space: nowrap !important;
}

.ai-hub-dialog .ai-models-pool-select .el-tag.is-closable {
  max-width: none !important;
}

/* +N collapse tag: Uniform gray background, identical to regular tags (no special purple pill badge) */
.ai-hub-dialog .ai-models-pool-select .el-tag:not(.is-closable) {
  cursor: pointer !important;
  transition: all 0.2s ease !important;
}

.ai-hub-dialog .ai-models-pool-select .el-tag:not(.is-closable):hover {
  background-color: #e2e8f0 !important;
  border-color: #cbd5e1 !important;
  color: #1e293b !important;
}

/* Dark mode theme support for pool select tags */
html.dark .ai-hub-dialog .ai-models-pool-select .el-tag {
  background-color: #1f2937 !important;
  border-color: #374151 !important;
  color: #d1d5db !important;
}

html.dark .ai-hub-dialog .ai-models-pool-select .el-tag:not(.is-closable):hover {
  background-color: #374151 !important;
  border-color: #4b5563 !important;
  color: #f3f4f6 !important;
}

.el-dialog.storage-config-dialog.db-domains-dialog,
.el-dialog.db-domains-dialog {
  width: min(920px, calc(100vw - 32px)) !important;
  max-width: min(920px, calc(100vw - 32px)) !important;
  background-color: #ffffff !important;
  background: #ffffff !important;
  opacity: 1 !important;
  overflow: visible !important;
  margin: auto !important;
}

html.dark .el-dialog.storage-config-dialog.db-domains-dialog,
html.dark .el-dialog.db-domains-dialog {
  background-color: #111827 !important;
  background: #111827 !important;
}

.storage-config-dialog .el-dialog__body,
.s3-config-dialog .el-dialog__body,
.db-config-dialog .el-dialog__body,
.db-domains-dialog .el-dialog__body,
.storage-scan-dialog .el-dialog__body,
.attachment-rule-dialog .el-dialog__body {
  background-color: #ffffff !important;
  background: #ffffff !important;
  overflow-y: visible !important;
  overflow-x: hidden !important;
  max-height: none !important;
  height: auto !important;
}

html.dark .storage-config-dialog .el-dialog__body,
html.dark .s3-config-dialog .el-dialog__body,
html.dark .db-config-dialog .el-dialog__body,
html.dark .db-domains-dialog .el-dialog__body,
html.dark .storage-scan-dialog .el-dialog__body,
html.dark .attachment-rule-dialog .el-dialog__body {
  background-color: #111827 !important;
  background: #111827 !important;
}

/* Epomail Welcome Email Modal Canvas Standalone Class Overrides */
.el-dialog.welcome-dialog-canvas,
.welcome-dialog-canvas.el-dialog {
  width: min(1140px, calc(100vw - 48px)) !important;
  max-width: min(1140px, calc(100vw - 48px)) !important;
  margin: 3.5vh auto !important;
  max-height: calc(100vh - 7vh) !important;
  border-radius: 16px !important;
  background-color: #ffffff !important;
  background: #ffffff !important;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.4), 0 0 0 1px #e2e8f0 !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  opacity: 1 !important;
}

html.dark .el-dialog.welcome-dialog-canvas,
html.dark .welcome-dialog-canvas.el-dialog {
  background-color: #111827 !important;
  background: #111827 !important;
  border-color: #374151 !important;
}

.el-dialog.welcome-dialog-canvas.is-fullscreen,
.welcome-dialog-canvas.el-dialog.is-fullscreen {
  position: fixed !important;
  top: 50px !important;
  bottom: 22px !important;
  left: 12px !important;
  right: 12px !important;
  width: calc(100vw - 24px) !important;
  max-width: calc(100vw - 24px) !important;
  height: calc(100vh - 72px) !important;
  max-height: calc(100vh - 72px) !important;
  margin: 0 !important;
  border-radius: 12px !important;
}

.welcome-dialog-canvas .el-dialog__header {
  margin-right: 0 !important;
  padding: 14px 24px !important;
  border-bottom: 1px solid #e2e8f0 !important;
  background: #ffffff !important;
  flex-shrink: 0 !important;
}

html.dark .welcome-dialog-canvas .el-dialog__header {
  background: #111827 !important;
  border-bottom-color: #374151 !important;
}

.welcome-dialog-canvas .el-dialog__body {
  padding: 16px 24px !important;
  background: #ffffff !important;
  overflow-y: auto !important;
  flex: 1 1 auto !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 12px !important;
  height: calc(100vh - 200px) !important;
  max-height: calc(100vh - 200px) !important;
}

html.dark .welcome-dialog-canvas .el-dialog__body {
  background: #111827 !important;
}

.welcome-dialog-canvas.is-fullscreen .el-dialog__body {
  height: calc(100vh - 190px) !important;
  max-height: calc(100vh - 190px) !important;
}

.welcome-dialog-canvas .el-dialog__footer {
  padding: 12px 24px !important;
  border-top: 1px solid #e2e8f0 !important;
  background: #ffffff !important;
  flex-shrink: 0 !important;
}

html.dark .welcome-dialog-canvas .el-dialog__footer {
  background: #111827 !important;
  border-top-color: #374151 !important;
}

/* ==========================================================================
   Epomail OAuth & SSO Config Modal Dedicated Responsive Styling
   - Prohibits scrollbars/sliders (zero-scrollbar enforcement)
   - Expanded 680px canvas allows 2-column grid layout, preventing vertical overflow
   - Strictly centered in viewport
   - Full dark-mode parity
   ========================================================================== */
.el-dialog.oauth-config-dialog,
:deep(.el-dialog.oauth-config-dialog),
.oauth-config-dialog.el-dialog {
  width: min(680px, calc(100vw - 32px)) !important;
  max-width: min(680px, calc(100vw - 32px)) !important;
  background-color: #ffffff !important;
  background: #ffffff !important;
  border: 1px solid #e2e8f0 !important;
  border-radius: 14px !important;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.35) !important;
  opacity: 1 !important;
  overflow: hidden !important;
  margin: auto !important;
}

.oauth-config-dialog .el-dialog__header,
:deep(.oauth-config-dialog .el-dialog__header) {
  background-color: #ffffff !important;
  background: #ffffff !important;
  border-bottom: 1px solid #e2e8f0 !important;
  padding: 16px 22px !important;
  margin-right: 0 !important;
  border-top-left-radius: 14px !important;
  border-top-right-radius: 14px !important;
}

.oauth-config-dialog .el-dialog__title,
:deep(.oauth-config-dialog .el-dialog__title) {
  color: var(--el-text-color-primary, #0f172a) !important;
  font-weight: 700 !important;
  font-size: 16px !important;
}

.oauth-config-dialog .el-dialog__body,
:deep(.oauth-config-dialog .el-dialog__body) {
  background-color: #ffffff !important;
  background: #ffffff !important;
  padding: 18px 22px !important;
  overflow: hidden !important;
  overflow-y: visible !important;
  max-height: none !important;
  height: auto !important;
}

.oauth-config-dialog .el-dialog__footer,
:deep(.oauth-config-dialog .el-dialog__footer) {
  background-color: #ffffff !important;
  background: #ffffff !important;
  border-top: 1px solid #e2e8f0 !important;
  padding: 14px 22px !important;
  border-bottom-left-radius: 14px !important;
  border-bottom-right-radius: 14px !important;
}

/* ZERO-SCROLLBAR ENFORCEMENT FOR OAUTH CONFIG DIALOG */
.oauth-config-dialog ::-webkit-scrollbar,
.oauth-config-dialog .el-dialog__body::-webkit-scrollbar,
:deep(.oauth-config-dialog ::-webkit-scrollbar),
:deep(.oauth-config-dialog .el-dialog__body::-webkit-scrollbar) {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
}
.oauth-config-dialog,
.oauth-config-dialog .el-dialog__body,
:deep(.oauth-config-dialog),
:deep(.oauth-config-dialog .el-dialog__body) {
  scrollbar-width: none !important;
  -ms-overflow-style: none !important;
}

/* HTML.DARK STRICT OVERRIDES FOR OAUTH CONFIG DIALOG */
html.dark .el-dialog.oauth-config-dialog,
html.dark :deep(.el-dialog.oauth-config-dialog),
html.dark .oauth-config-dialog.el-dialog {
  background-color: #111827 !important;
  background: #111827 !important;
  border-color: #374151 !important;
  color: #f3f4f6 !important;
}

html.dark .oauth-config-dialog .el-dialog__header,
html.dark :deep(.oauth-config-dialog .el-dialog__header) {
  background-color: #111827 !important;
  background: #111827 !important;
  border-bottom-color: #374151 !important;
}

html.dark .oauth-config-dialog .el-dialog__title,
html.dark :deep(.oauth-config-dialog .el-dialog__title) {
  color: #f3f4f6 !important;
}

html.dark .oauth-config-dialog .el-dialog__body,
html.dark :deep(.oauth-config-dialog .el-dialog__body) {
  background-color: #111827 !important;
  background: #111827 !important;
  color: #e5e7eb !important;
}

html.dark .oauth-config-dialog .el-dialog__footer,
html.dark :deep(.oauth-config-dialog .el-dialog__footer) {
  background-color: #111827 !important;
  background: #111827 !important;
  border-top-color: #374151 !important;
}

html.dark .oauth-config-dialog .el-input__wrapper,
html.dark :deep(.oauth-config-dialog .el-input__wrapper) {
  background-color: #1f2937 !important;
  box-shadow: 0 0 0 1px #374151 inset !important;
}

html.dark .oauth-config-dialog .el-input__inner,
html.dark :deep(.oauth-config-dialog .el-input__inner) {
  color: #f3f4f6 !important;
}

html.dark .oauth-config-dialog .callback-code,
html.dark :deep(.oauth-config-dialog .callback-code) {
  color: #67e8f9 !important;
}
</style>
