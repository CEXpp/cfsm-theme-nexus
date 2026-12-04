import { getStaticAssetUrl } from './config.js'

const OS_DEFINITIONS = [
  { name: 'AlmaLinux', image: 'os-alma.svg', keywords: ['alma', 'almalinux'] },
  { name: 'Alpine Linux', image: 'os-alpine.webp', keywords: ['alpine', 'alpine linux'] },
  { name: 'CentOS', image: 'os-centos.svg', keywords: ['centos', 'cent os'] },
  { name: 'Debian', image: 'os-debian.svg', keywords: ['debian', 'debian gnu/linux', 'deb'] },
  { name: 'Ubuntu', image: 'os-ubuntu.svg', keywords: ['ubuntu', 'elementary'] },
  { name: 'macOS', image: 'os-macos.svg', keywords: ['macos', 'mac os', 'darwin', 'os x'] },
  { name: 'Windows', image: 'os-windows.svg', keywords: ['windows', 'win32', 'win64', 'win10', 'win11', 'win server', 'microsoft'] },
  { name: 'Arch Linux', image: 'os-arch.svg', keywords: ['arch', 'archlinux', 'arch linux'] },
  { name: 'Kali Linux', image: 'os-kail.svg', keywords: ['kail', 'kali', 'kali linux'] },
  { name: 'iStoreOS', image: 'os-istore.png', keywords: ['istore', 'istoreos', 'istore os'] },
  { name: 'OpenWrt', image: 'os-openwrt.svg', keywords: ['openwrt', 'open wrt', 'open-wrt', 'qwrt', 'kwrt'] },
  { name: 'ImmortalWrt', image: 'os-openwrt.svg', keywords: ['immortalwrt', 'immortal', 'emmortal'] },
  { name: 'NixOS', image: 'os-nix.svg', keywords: ['nixos', 'nix os', 'nix'] },
  { name: 'Rocky Linux', image: 'os-rocky.svg', keywords: ['rocky', 'rocky linux'] },
  { name: 'Fedora', image: 'os-fedora.svg', keywords: ['fedora'] },
  { name: 'openSUSE', image: 'os-openSUSE.svg', keywords: ['opensuse', 'open suse', 'suse'] },
  { name: 'Gentoo', image: 'os-gentoo.svg', keywords: ['gentoo'] },
  { name: 'Red Hat', image: 'os-redhat.svg', keywords: ['redhat', 'rhel', 'red hat'] },
  { name: 'Linux Mint', image: 'os-mint.svg', keywords: ['mint', 'linux mint'] },
  { name: 'Manjaro', image: 'os-manjaro-.svg', keywords: ['manjaro'] },
  { name: 'Armbian', image: 'os-armbian.png', keywords: ['armbox', 'armbian'] },
  { name: 'Synology DSM', image: 'os-synology.ico', keywords: ['synology', 'dsm', 'synology dsm'] },
  { name: 'Proxmox VE', image: 'os-proxmox.ico', keywords: ['proxmox', 'proxmox ve', 'pve'] },
  { name: 'Alibaba Cloud Linux', image: 'os-alibaba.svg', keywords: ['alibaba', 'aliyun', 'alinux', 'anolis', 'openanolis', '阿里', '龙蜥'] },
  { name: 'OpenCloudOS', image: 'os-opencloud.svg', keywords: ['opencloud', 'opencloudos', 'opencloud os'] },
  { name: 'Oracle Linux', image: 'os-oracle.svg', keywords: ['oracle', 'oracle linux'] }
]

const DEFAULT_OS = { name: 'Linux', image: 'os-unknown.svg' }

export function resolveOsMeta(osString) {
  const lower = String(osString || '').toLowerCase().trim()
  if (!lower) return DEFAULT_OS
  for (const item of OS_DEFINITIONS) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item
    }
  }
  return {
    name: String(osString).trim().split(/[\s/]/)[0] || DEFAULT_OS.name,
    image: DEFAULT_OS.image
  }
}

export function getOsIconUrl(osString, serverBaseUrl = '') {
  const { image } = resolveOsMeta(osString)
  return getStaticAssetUrl(`/os-icons/${image}`, serverBaseUrl)
}

export function normalizeRegionCode(region) {
  const raw = String(region || '').trim().toLowerCase()
  if (!raw) return 'xx'
  if (raw === 'uk') return 'gb'
  if (/^[a-z]{2}(?:-[a-z]{2,4})?$/.test(raw)) return raw
  return 'xx'
}

export function getFlagIconUrl(region, serverBaseUrl = '') {
  const code = normalizeRegionCode(region)
  return getStaticAssetUrl(`/flags/${code}.svg`, serverBaseUrl)
}
