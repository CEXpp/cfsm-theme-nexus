import { computed, ref } from 'vue'

const MESSAGES = {
  zh: {
    hudSubtitle: 'ORBITAL TELEMETRY COMMAND',
    liveStream: '实时遥测流',
    reconnecting: '重连中',
    streamPaused: '静态快照',
    connecting: '建连中',
    disconnected: '连接中断',
    reconnectBtn: '恢复实时流',
    totalNodes: '节点总数',
    onlineNodes: '在线矩阵',
    offlineNodes: '离线告警',
    downlinkRate: '全域下行速率',
    uplinkRate: '全域上行速率',
    totalTraffic: '累计吞吐流量',
    allGroups: '全部星区',
    allRegions: '全部区域',
    statusAll: '全部状态',
    statusOnline: '仅在线',
    statusOffline: '仅离线',
    searchPlaceholder: '检索主机名 / 标签 / 系统 / 架构...',
    sortDefault: '默认排序',
    sortCpu: 'CPU 负载',
    sortRam: '内存占用',
    sortDown: '下行网速',
    sortUp: '上行网速',
    viewHolo: '全息装甲',
    viewRing: '星环核心',
    viewMatrix: '战术矩阵',
    online: '在线',
    offline: '离线',
    cpu: '处理器',
    ram: '内存',
    swap: '交换分区',
    disk: '存储阵列',
    gpu: '算力核心',
    downlink: '下行',
    uplink: '上行',
    monthlyTraffic: '月度流量配额',
    totalRxTx: '累计收发',
    carrierLatency: '链路延时 / 丢包',
    latencyWave: '延时窗口波形',
    lossWave: '丢包窗口波形',
    timeout: '超时',
    quickInspect: '全息快览',
    deepTelemetry: '深度遥测',
    backToFleet: '返回星舰总览',
    adminConsole: '管理终端',
    themeHudConfig: 'HUD 定制',
    emptyFleet: '未匹配到符合筛选条件的监控节点',
    loadingConfig: '正在同步星舰核心配置...',
    loadingFleet: '正在校准节点遥测矩阵...',
    loadingDetail: '正在接入单节点高精遥测通道...',
    retryLoad: '重试连接',
    turnstileTitle: 'NEXUS 生物/量子人机校验门',
    turnstileDesc: '当前站点已启用全局 Turnstile 防护，请完成下方安全校验以解锁遥测流。',
    turnstileFailed: '人机验证未通过或已过期，请点击下方按钮重新校准。',
    turnstileRetry: '重新校验',
    wsTimeoutTitle: '实时遥测连接已达预设时长',
    wsTimeoutDesc: '为保护 Cloudflare Workers / Durable Objects 额度，实时流已按站点策略运行满 {min} 分钟并暂停。是否继续保持实时连接？',
    wsContinue: '继续实时订阅',
    wsStayStatic: '保持静态快照',
    specsTitle: '硬件与系统遥测规格',
    osKernel: '操作系统 / 内核',
    cpuArch: '处理器 / 架构',
    uptimeBoot: '持续运行时间',
    connProc: '进程 / 连接句柄',
    ipStack: '协议栈可达性',
    billingCycle: '计费与续期状态',
    autoRenew: '自动续费',
    probeMatrixTitle: '全域探测节点实时状态（三态语义）',
    diskIoTitle: '存储阵列实时 I/O 遥测',
    readSpeed: '读取速率',
    writeSpeed: '写入速率',
    readIops: '读 IOPS',
    writeIops: '写 IOPS',
    awaitTime: '响应延迟',
    ioUtil: 'I/O 繁忙度',
    gpuArrayTitle: 'GPU 异构算力阵列',
    historySectionTitle: '多维历史遥测曲线（同源单次查询）',
    loginRequiredRange: '查看超过 24 小时历史曲线需要管理员登录，是否前往管理后台登录？',
    goLogin: '前往登录',
    chartCpuLoad: 'CPU 负载趋势 (%)',
    chartMemory: '内存与 Swap 占用 (%)',
    chartNetwork: '实时网络吞吐速率 (B/s)',
    chartDiskIo: '磁盘读写速率与繁忙度',
    chartGpu: 'GPU 核心负载 (%)',
    chartPing: '多路探测延迟曲线 (ms)',
    chartLoss: '多路探测丢包率 (%)',
    noHistoryData: '所选时间窗口暂无采样记录',
    dbUpgradeHint: '后端提示数据库结构需升级（409），请前往管理后台执行数据库升级。',
    customizerTitle: 'NEXUS 全息主题运行时配置',
    customizerSubtitle: '选项存储于服务端 theme_options，不会改动站点标题或外观设置',
    accentLabel: '主能量光谱',
    viewModeLabel: '默认舰队视图',
    densityLabel: '卡片信息密度',
    densityStandard: '标准装甲',
    densityCompact: '紧凑战术',
    glassAlphaLabel: '面板玻璃不透明度（透出后台背景图）',
    hudGridLabel: '全息坐标网格与扫描光效',
    sparklineLabel: '首页三网微波形图（需后台开启三网详情）',
    quickDrawerLabel: '启用首页同连接全息快览抽屉',
    saveCloudBtn: '保存至云端 (POST /api/theme_options)',
    savingCloud: '正在写入云端...',
    savedSuccess: '已同步至服务端 theme_options',
    loginToPersist: '当前未登录：预览即时生效；登录后台后可将配置永久保存至服务端。',
    workerUpdateAvail: 'Workers 可升级',
    themeLight: '星舰浅色',
    themeDark: '深空暗色',
    themeAuto: '跟随系统'
  },
  en: {
    hudSubtitle: 'ORBITAL TELEMETRY COMMAND',
    liveStream: 'LIVE TELEMETRY',
    reconnecting: 'RECONNECTING',
    streamPaused: 'STATIC SNAPSHOT',
    connecting: 'LINKING',
    disconnected: 'OFFLINE LINK',
    reconnectBtn: 'RESUME STREAM',
    totalNodes: 'TOTAL NODES',
    onlineNodes: 'ONLINE MATRIX',
    offlineNodes: 'OFFLINE ALERT',
    downlinkRate: 'FLEET DOWNLINK',
    uplinkRate: 'FLEET UPLINK',
    totalTraffic: 'CUMULATIVE I/O',
    allGroups: 'ALL SECTORS',
    allRegions: 'ALL REGIONS',
    statusAll: 'ALL STATUS',
    statusOnline: 'ONLINE ONLY',
    statusOffline: 'OFFLINE ONLY',
    searchPlaceholder: 'Filter hostname / tag / OS / arch...',
    sortDefault: 'DEFAULT ORDER',
    sortCpu: 'CPU LOAD',
    sortRam: 'MEMORY USAGE',
    sortDown: 'DOWNLINK SPEED',
    sortUp: 'UPLINK SPEED',
    viewHolo: 'HOLO ARMOR',
    viewRing: 'ORBITAL RING',
    viewMatrix: 'TACTICAL MATRIX',
    online: 'ONLINE',
    offline: 'OFFLINE',
    cpu: 'CPU',
    ram: 'MEMORY',
    swap: 'SWAP',
    disk: 'STORAGE',
    gpu: 'GPU CORE',
    downlink: 'RX RATE',
    uplink: 'TX RATE',
    monthlyTraffic: 'MONTHLY QUOTA',
    totalRxTx: 'TOTAL RX/TX',
    carrierLatency: 'CARRIER RTT / LOSS',
    latencyWave: 'RTT WINDOW',
    lossWave: 'LOSS WINDOW',
    timeout: 'Timeout',
    quickInspect: 'QUICK HOLO',
    deepTelemetry: 'DEEP TELEMETRY',
    backToFleet: 'FLEET COMMAND',
    adminConsole: 'ADMIN CONSOLE',
    themeHudConfig: 'HUD CONFIG',
    emptyFleet: 'No telemetry nodes match active filters',
    loadingConfig: 'Synchronizing orbital core configuration...',
    loadingFleet: 'Calibrating fleet telemetry matrix...',
    loadingDetail: 'Establishing dedicated node telemetry channel...',
    retryLoad: 'RETRY LINK',
    turnstileTitle: 'NEXUS QUANTUM VERIFICATION GATE',
    turnstileDesc: 'Global Turnstile protection is active. Complete verification below to unlock live telemetry.',
    turnstileFailed: 'Verification failed or expired. Click retry to recalibrate.',
    turnstileRetry: 'RETRY VERIFICATION',
    wsTimeoutTitle: 'REAL-TIME LINK DURATION LIMIT REACHED',
    wsTimeoutDesc: 'To conserve Cloudflare Workers / DO quota, the live stream paused after {min} minutes. Continue streaming?',
    wsContinue: 'CONTINUE STREAM',
    wsStayStatic: 'KEEP STATIC SNAPSHOT',
    specsTitle: 'HARDWARE & SYSTEM SPECIFICATIONS',
    osKernel: 'OS / KERNEL',
    cpuArch: 'PROCESSOR / ARCH',
    uptimeBoot: 'SYSTEM UPTIME',
    connProc: 'PROC / SOCKETS',
    ipStack: 'IP REACHABILITY',
    billingCycle: 'BILLING & EXPIRY',
    autoRenew: 'AUTO-RENEW',
    probeMatrixTitle: 'PROBE NODES LIVE MATRIX (TRI-STATE)',
    diskIoTitle: 'STORAGE REAL-TIME DISK I/O',
    readSpeed: 'READ THROUGHPUT',
    writeSpeed: 'WRITE THROUGHPUT',
    readIops: 'READ IOPS',
    writeIops: 'WRITE IOPS',
    awaitTime: 'AWAIT LATENCY',
    ioUtil: 'DEVICE UTIL',
    gpuArrayTitle: 'GPU COMPUTE REACTOR ARRAY',
    historySectionTitle: 'MULTI-DIMENSIONAL TELEMETRY HISTORY',
    loginRequiredRange: 'Viewing >24h history requires administrator login. Proceed to /admin#/admin?',
    goLogin: 'ADMIN LOGIN',
    chartCpuLoad: 'CPU UTILIZATION (%)',
    chartMemory: 'RAM & SWAP USAGE (%)',
    chartNetwork: 'NETWORK THROUGHPUT (B/s)',
    chartDiskIo: 'DISK I/O THROUGHPUT & UTIL',
    chartGpu: 'GPU CORE LOAD (%)',
    chartPing: 'MULTI-CARRIER LATENCY (ms)',
    chartLoss: 'PACKET LOSS RATIO (%)',
    noHistoryData: 'No telemetry samples recorded in selected window',
    dbUpgradeHint: 'Database schema upgrade required (409). Please run database upgrade in Admin Console.',
    customizerTitle: 'NEXUS RUNTIME THEME OPTIONS',
    customizerSubtitle: 'Persisted safely via POST /api/theme_options without altering site settings',
    accentLabel: 'PRIMARY ENERGY SPECTRUM',
    viewModeLabel: 'DEFAULT FLEET LAYOUT',
    densityLabel: 'CARD DENSITY',
    densityStandard: 'STANDARD ARMOR',
    densityCompact: 'COMPACT TACTICAL',
    glassAlphaLabel: 'PANEL GLASS OPACITY (REVEALS SITE WALLPAPER)',
    hudGridLabel: 'HOLOGRAPHIC GRID & SCANLINE FX',
    sparklineLabel: 'CARD CARRIER SPARKLINE (WHEN ENABLED ON SERVER)',
    quickDrawerLabel: 'ENABLE ZERO-QUERY QUICK HOLO DRAWER',
    saveCloudBtn: 'SAVE TO CLOUD (POST /api/theme_options)',
    savingCloud: 'SYNCING TO CLOUD...',
    savedSuccess: 'Saved to server theme_options',
    loginToPersist: 'Previewing locally in memory. Sign in at Admin Console to persist to server.',
    workerUpdateAvail: 'Update Available',
    themeLight: 'STARLAB LIGHT',
    themeDark: 'DEEP ORBIT DARK',
    themeAuto: 'SYSTEM AUTO'
  }
}

const currentLang = ref('zh')
let initializedFromConfig = false

function detectBrowserLang() {
  if (typeof navigator === 'undefined') return 'zh'
  const nav = String(navigator.language || '').toLowerCase()
  return nav.startsWith('zh') ? 'zh' : 'en'
}

export function applyConfigLanguage(defaultLanguage = 'auto') {
  if (initializedFromConfig) return
  initializedFromConfig = true
  const raw = String(defaultLanguage || 'auto').trim().toLowerCase()
  if (raw === 'zh' || raw.startsWith('zh-')) {
    currentLang.value = 'zh'
  } else if (raw === 'en' || raw.startsWith('en-')) {
    currentLang.value = 'en'
  } else {
    currentLang.value = detectBrowserLang()
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLang.value === 'zh' ? 'zh-CN' : 'en'
  }
}

export function useI18n() {
  const setLang = (lang) => {
    currentLang.value = lang === 'en' ? 'en' : 'zh'
    if (typeof document !== 'undefined') {
      document.documentElement.lang = currentLang.value === 'zh' ? 'zh-CN' : 'en'
    }
  }

  const toggleLang = () => {
    setLang(currentLang.value === 'zh' ? 'en' : 'zh')
  }

  const t = (key, vars = null) => {
    const dict = MESSAGES[currentLang.value] || MESSAGES.zh
    let str = dict[key] ?? MESSAGES.zh[key] ?? key
    if (vars && typeof vars === 'object') {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replace(`{${k}}`, String(v))
      }
    }
    return str
  }

  return {
    lang: computed(() => currentLang.value),
    setLang,
    toggleLang,
    t
  }
}
