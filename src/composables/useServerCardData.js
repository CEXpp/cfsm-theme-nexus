import { computed } from 'vue'
import {
  clampPercent,
  formatBytes,
  formatMegabytes,
  formatServerPrice,
  formatSpeed,
  formatUptime,
  getProbeDefinitions,
  hasValidDiskIo,
  isFlagEnabled,
  isServerOnline,
  parseGpuList,
  parseProbeTriState,
  parseTags,
  resolveExpireInfo,
  resolveTrafficQuota
} from '../utils/format.js'
import { getFlagIconUrl, getOsIconUrl, resolveOsMeta } from '../utils/osIcon.js'

export function useServerCardData(serverRef, siteConfig, sysConfig, langRef) {
  return computed(() => {
    const s = serverRef.value || {}
    const lang = langRef.value || 'zh'
    const online = isServerOnline(s)

    const cpuPct = clampPercent(s.cpu)
    const ramTotal = Number(s.ram_total) || 0
    const ramUsed = Number(s.ram_used) || 0
    const ramPct = ramTotal > 0 ? clampPercent((ramUsed / ramTotal) * 100) : 0

    const swapTotal = Number(s.swap_total) || 0
    const swapUsed = Number(s.swap_used) || 0
    const swapPct = swapTotal > 0 ? clampPercent((swapUsed / swapTotal) * 100) : 0

    const diskTotal = Number(s.disk_total) || 0
    const diskUsed = Number(s.disk_used) || 0
    const diskPct = diskTotal > 0 ? clampPercent((diskUsed / diskTotal) * 100) : 0

    const probeDefs = getProbeDefinitions(siteConfig)
    const carrierProbes = probeDefs.slice(0, 4).map((def) => {
      const hasPing = Object.prototype.hasOwnProperty.call(s, def.pingField)
      const hasLoss = Object.prototype.hasOwnProperty.call(s, def.lossField)
      const ping = parseProbeTriState(s[def.pingField], hasPing)
      const loss = parseProbeTriState(s[def.lossField], hasLoss)
      return {
        ...def,
        ping,
        loss,
        visible: ping.state !== 'disabled' || loss.state !== 'disabled'
      }
    }).filter((p) => p.visible)

    // Strictly use servers[].ping and servers[].loss window arrays from /api/servers ONLY
    const rawPingWin = Array.isArray(s.ping) ? s.ping : []
    const rawLossWin = Array.isArray(s.loss) ? s.loss : []
    const canShowThreeNet =
      sysConfig.show_three_net_details === true && (rawPingWin.length > 0 || rawLossWin.length > 0)

    const gpus = parseGpuList(s.gpu_info)
    const osMeta = resolveOsMeta(s.os)
    const baseUrl = s.__baseUrl || ''

    return {
      id: s.id,
      name: s.name || s.id,
      group: s.server_group || '',
      region: String(s.region || '').toUpperCase(),
      flagUrl: getFlagIconUrl(s.region, baseUrl),
      osName: osMeta.name,
      osFull: s.os || osMeta.name,
      osIconUrl: getOsIconUrl(s.os, baseUrl),
      arch: s.arch || '',
      cpuCores: Number(s.cpu_cores) || 0,
      cpuInfo: s.cpu_info || '',
      online,
      cpuPct,
      ramPct,
      ramText: `${formatMegabytes(ramUsed)} / ${formatMegabytes(ramTotal)}`,
      swapTotal,
      swapPct,
      swapText: swapTotal > 0 ? `${formatMegabytes(swapUsed)} / ${formatMegabytes(swapTotal)}` : '',
      diskPct,
      diskText: `${formatMegabytes(diskUsed)} / ${formatMegabytes(diskTotal)}`,
      hasDiskIo: hasValidDiskIo(s.disk),
      diskIo: s.disk || null,
      speedIn: formatSpeed(s.net_in_speed),
      speedOut: formatSpeed(s.net_out_speed),
      speedInRaw: Number(s.net_in_speed) || 0,
      speedOutRaw: Number(s.net_out_speed) || 0,
      totalRx: formatBytes(s.net_rx),
      totalTx: formatBytes(s.net_tx),
      uptime: formatUptime(s.boot_time, lang),
      loadAvg: s.load_avg || '0.00 0.00 0.00',
      ipv4: isFlagEnabled(s.ip_v4),
      ipv6: isFlagEnabled(s.ip_v6),
      isHidden: isFlagEnabled(s.is_hidden),
      tags: parseTags(s.tags),
      gpus,
      avgGpuPct: gpus.length > 0
        ? clampPercent(gpus.reduce((acc, g) => acc + (g.info || 0), 0) / gpus.length)
        : null,
      carrierProbes,
      canShowThreeNet,
      pingWindow: rawPingWin,
      lossWindow: rawLossWin,
      priceText: sysConfig.show_price !== false ? formatServerPrice(s, lang) : '',
      expireInfo: sysConfig.show_expire !== false ? resolveExpireInfo(s, lang) : null,
      trafficQuota: sysConfig.show_tf !== false ? resolveTrafficQuota(s) : null
    }
  })
}
