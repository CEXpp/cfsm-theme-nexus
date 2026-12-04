export const ONLINE_THRESHOLD_MS = 5 * 60 * 1000

export function normalizeTimestamp(val) {
  const num = Number(val)
  if (Number.isFinite(num) && num > 0) {
    return num > 1_000_000_000_000 ? num : num * 1000
  }
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}

/**
 * Strict online check per rule: (Date.now() - last_updated) < 5 minutes
 */
export function isServerOnline(server, now = Date.now()) {
  if (!server) return false
  const lastUpdated = normalizeTimestamp(server.last_updated ?? server.timestamp)
  if (lastUpdated <= 0) return false
  return now - lastUpdated < ONLINE_THRESHOLD_MS
}

export function isFlagEnabled(val) {
  return val === '1' || val === 1 || val === true || val === 'true'
}

export function clampPercent(val) {
  const num = Number(val)
  if (!Number.isFinite(num)) return 0
  return Math.min(100, Math.max(0, num))
}

/**
 * Format bytes (B) for cumulative/monthly traffic
 */
export function formatBytes(bytes, decimals = 2) {
  const num = Number(bytes)
  if (!Number.isFinite(num) || num <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  const exp = Math.min(units.length - 1, Math.floor(Math.log(num) / Math.log(1024)))
  const value = num / 1024 ** exp
  return `${value.toFixed(exp === 0 ? 0 : decimals)} ${units[exp]}`
}

/**
 * Format speed (B/s) for network and disk IO throughput
 */
export function formatSpeed(bps) {
  const num = Number(bps)
  if (!Number.isFinite(num) || num <= 0) return '0 B/s'
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s', 'TB/s']
  const exp = Math.min(units.length - 1, Math.floor(Math.log(num) / Math.log(1024)))
  const value = num / 1024 ** exp
  return `${value.toFixed(exp === 0 ? 0 : value >= 100 ? 0 : 1)} ${units[exp]}`
}

/**
 * Format RAM / Swap / Disk capacity where backend unit is MB
 */
export function formatMegabytes(mb, decimals = 1) {
  const num = Number(mb)
  if (!Number.isFinite(num) || num <= 0) return '0 MB'
  if (num < 1024) return `${Math.round(num)} MB`
  const gb = num / 1024
  if (gb < 1024) return `${gb.toFixed(decimals)} GB`
  return `${(gb / 1024).toFixed(2)} TB`
}

export function formatUptime(bootTime, lang = 'zh', now = Date.now()) {
  const bootMs = normalizeTimestamp(bootTime)
  if (!bootMs || bootMs >= now) return lang === 'zh' ? '未知' : 'N/A'
  const diffSec = Math.floor((now - bootMs) / 1000)
  const days = Math.floor(diffSec / 86400)
  const hours = Math.floor((diffSec % 86400) / 3600)
  const mins = Math.floor((diffSec % 3600) / 60)
  if (days > 0) {
    return lang === 'zh' ? `${days}天 ${hours}时` : `${days}d ${hours}h`
  }
  if (hours > 0) {
    return lang === 'zh' ? `${hours}时 ${mins}分` : `${hours}h ${mins}m`
  }
  return lang === 'zh' ? `${mins}分钟` : `${mins}m`
}

/**
 * Three-state ping/loss semantics:
 * - false / undefined / 'false' -> { state: 'disabled', value: null } (do NOT display)
 * - null                        -> { state: 'timeout', value: null }  (show 'Timeout/超时', keep in legend)
 * - number (including 0!)       -> { state: 'ok', value: number }     (valid reading)
 */
export function parseProbeTriState(raw, hasProperty = true) {
  if (!hasProperty || raw === undefined || raw === false || raw === 'false') {
    return { state: 'disabled', value: null }
  }
  if (raw === null) {
    return { state: 'timeout', value: null }
  }
  const num = typeof raw === 'number' ? raw : Number(raw)
  if (Number.isFinite(num)) {
    return { state: 'ok', value: num }
  }
  return { state: 'disabled', value: null }
}

export function getProbeDefinitions(siteConfig = {}) {
  return [
    { key: 'ct', windowKey: 'ct', pingField: 'ping_ct', lossField: 'loss_ct', name: siteConfig.custom_ct_name || '电信', color: '#00f0ff' },
    { key: 'cu', windowKey: 'cu', pingField: 'ping_cu', lossField: 'loss_cu', name: siteConfig.custom_cu_name || '联通', color: '#a855f7' },
    { key: 'cm', windowKey: 'cm', pingField: 'ping_cm', lossField: 'loss_cm', name: siteConfig.custom_cm_name || '移动', color: '#10f5a0' },
    { key: 'bd', windowKey: 'bd', pingField: 'ping_bd', lossField: 'loss_bd', name: siteConfig.custom_bd_name || 'BGP', color: '#ffb020' },
    { key: 'node_1', windowKey: null, pingField: 'ping_node_1', lossField: 'loss_node_1', name: siteConfig.node_1_name || 'Node 1', color: '#38bdf8' },
    { key: 'node_2', windowKey: null, pingField: 'ping_node_2', lossField: 'loss_node_2', name: siteConfig.node_2_name || 'Node 2', color: '#f472b6' },
    { key: 'node_3', windowKey: null, pingField: 'ping_node_3', lossField: 'loss_node_3', name: siteConfig.node_3_name || 'Node 3', color: '#fb923c' },
    { key: 'node_4', windowKey: null, pingField: 'ping_node_4', lossField: 'loss_node_4', name: siteConfig.node_4_name || 'Node 4', color: '#4ade80' }
  ]
}

/**
 * Parse gpu_info (Array in WS/live or JSON string in REST/history)
 */
export function parseGpuList(gpuInfo) {
  if (!gpuInfo) return []
  let list = gpuInfo
  if (typeof gpuInfo === 'string') {
    const trimmed = gpuInfo.trim()
    if (!trimmed || trimmed === 'null' || trimmed === '[]') return []
    try {
      list = JSON.parse(trimmed)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  return list
    .filter((item) => item && (item.name || item.info !== undefined))
    .map((item, idx) => ({
      id: String(item.id ?? idx),
      name: String(item.name || `GPU ${idx}`),
      info: item.info !== null && item.info !== undefined && Number.isFinite(Number(item.info))
        ? Number(item.info)
        : null
    }))
}

/**
 * Validate Disk IO object: missing or all-zero means do NOT render Disk IO chart/panel
 */
export function hasValidDiskIo(disk) {
  if (!disk || typeof disk !== 'object' || Array.isArray(disk)) return false
  const fields = ['read_bps', 'write_bps', 'read_iops', 'write_iops', 'await_ms', 'util']
  return fields.some((f) => Number(disk[f]) > 0)
}

/**
 * Incremental sample merge per rule:
 * High-frequency samples only carry CPU/RAM/Swap/NetSpeed; final sample of a report carries disk/GPU/ping/loss/etc.
 * Only overwrite defined keys present in incoming sample; NEVER clear existing fields to undefined.
 */
export function extractSampleMetrics(sample) {
  if (!sample || typeof sample !== 'object') return null
  const payload = sample.data || sample.payload || sample.metrics
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
  return payload
}

export function mergeIncrementalSample(target, sample) {
  const metrics = extractSampleMetrics(sample)
  if (!metrics) return target
  const next = { ...target }
  for (const [key, value] of Object.entries(metrics)) {
    if (value !== undefined) {
      next[key] = value
    }
  }
  const sampleTs = normalizeTimestamp(sample.ts ?? metrics.timestamp ?? metrics.last_updated)
  if (sampleTs > 0) {
    next.last_updated = Math.max(normalizeTimestamp(next.last_updated), sampleTs)
    next.timestamp = sampleTs
  }
  return next
}

/**
 * Billing, price & auto-renewal helpers
 */
const CYCLE_MONTHS = {
  month: { months: 1, zh: '月', en: 'mo' },
  quarter: { months: 3, zh: '季', en: 'qtr' },
  half_year: { months: 6, zh: '半年', en: '6mo' },
  year: { months: 12, zh: '年', en: 'yr' },
  two_years: { months: 24, zh: '2年', en: '2yr' },
  three_years: { months: 36, zh: '3年', en: '3yr' },
  four_years: { months: 48, zh: '4年', en: '4yr' },
  five_years: { months: 60, zh: '5年', en: '5yr' }
}

export function formatServerPrice(server, lang = 'zh') {
  const raw = String(server?.price ?? '').trim()
  if (!raw) return ''
  const numMatch = raw.match(/-?[\d.,]+/)
  if (!numMatch) return ''
  const num = Number.parseFloat(numMatch[0].replace(/,/g, ''))
  if (!Number.isFinite(num)) return ''
  if (num === 0 || num === -1) {
    return lang === 'zh' ? '免费' : 'FREE'
  }
  if (num < 0) return ''
  const currency = String(server?.currency || '$').trim()
  const cycleKey = String(server?.billing_cycle || 'month').trim().toLowerCase()
  const cycleInfo = CYCLE_MONTHS[cycleKey] || CYCLE_MONTHS.month
  return `${currency}${num.toFixed(2)}/${lang === 'zh' ? cycleInfo.zh : cycleInfo.en}`
}

function addMonthsUtc(dateStr, months) {
  const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return dateStr
  const y0 = Number(m[1])
  const m0 = Number(m[2]) - 1 + months
  const d0 = Number(m[3])
  const y = y0 + Math.floor(m0 / 12)
  const mon = ((m0 % 12) + 12) % 12 + 1
  const maxDay = new Date(Date.UTC(y, mon, 0)).getUTCDate()
  const day = Math.min(d0, maxDay)
  return `${String(y).padStart(4, '0')}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function resolveExpireInfo(server, lang = 'zh', now = Date.now()) {
  const raw = String(server?.expire_date || '').trim()
  if (!raw) return null
  let effective = raw
  const cycleKey = String(server?.billing_cycle || 'month').trim().toLowerCase()
  const months = (CYCLE_MONTHS[cycleKey] || CYCLE_MONTHS.month).months
  const todayIso = new Date(now).toISOString().slice(0, 10)

  if (isFlagEnabled(server?.auto_renewal) && /^\d{4}-\d{2}-\d{2}$/.test(effective)) {
    let guard = 0
    while (effective < todayIso && guard < 240) {
      effective = addMonthsUtc(effective, months)
      guard++
    }
  }

  const targetMs = Date.parse(`${effective}T23:59:59Z`)
  if (!Number.isFinite(targetMs)) {
    return { date: effective, daysLeft: null, label: effective, tone: 'normal' }
  }
  const daysLeft = Math.ceil((targetMs - now) / 86400000)
  let tone = 'normal'
  if (daysLeft <= 3) tone = 'critical'
  else if (daysLeft <= 14) tone = 'warning'

  const label = daysLeft < 0
    ? (lang === 'zh' ? `已过期 ${Math.abs(daysLeft)}天` : `Expired ${Math.abs(daysLeft)}d`)
    : (lang === 'zh' ? `剩余 ${daysLeft}天` : `${daysLeft}d left`)

  return { date: effective, daysLeft, label, tone, autoRenew: isFlagEnabled(server?.auto_renewal) }
}

/**
 * Parse traffic_limit (e.g. "1TB", "500GB", or numeric GB) and compute quota usage
 */
export function resolveTrafficQuota(server) {
  const rawLimit = String(server?.traffic_limit ?? '').trim()
  if (!rawLimit || rawLimit === '0') return null
  const m = rawLimit.match(/^([\d.]+)\s*(b|kb|mb|gb|tb|pb)?$/i)
  if (!m) return null
  const val = Number.parseFloat(m[1])
  if (!Number.isFinite(val) || val <= 0) return null
  const unit = (m[2] || 'gb').toLowerCase()
  const exp = ['b', 'kb', 'mb', 'gb', 'tb', 'pb'].indexOf(unit)
  const limitBytes = val * 1024 ** (exp >= 0 ? exp : 3)

  const rx = Number(server?.net_rx_monthly ?? server?.net_rx) || 0
  const tx = Number(server?.net_tx_monthly ?? server?.net_tx) || 0
  const calcType = String(server?.traffic_calc_type || 'total').toLowerCase()

  let usedBytes = rx + tx
  if (calcType === 'max') usedBytes = Math.max(rx, tx)
  else if (calcType === 'in' || calcType === 'rx') usedBytes = rx
  else if (calcType === 'out' || calcType === 'tx') usedBytes = tx

  const percent = clampPercent((usedBytes / limitBytes) * 100)
  return {
    usedBytes,
    limitBytes,
    percent
  }
}

export function parseTags(tagsStr) {
  return String(tagsStr || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
}
