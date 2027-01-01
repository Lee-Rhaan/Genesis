import {
  Building2,
  Star,
  Search,
  Brain,
  Route,
  ArrowRight,
  Compass,
  GitBranch,
  BookOpen,
  FlaskConical,
  Flag,
  ChevronsRight,
  Truck,
  Anchor,
  Radio,
  Lightbulb,
  Hammer,
  ChartNoAxesCombined,
  Play,
  Pause,
  Globe2,
  FolderOpen,
  Plus,
  Settings,
  Gauge,
  ChevronRight,
  ChevronDown,
  ScanEye,
  Layers,
  History,
  Sparkles,
  Orbit,
  Mountain,
  Sun,
  Users,
  Video,
  Focus,
  Waypoints,
  Activity,
  Eye,
  EyeOff,
  Maximize,
  X,
  Save,
  Download,
  Upload,
  Trash2,
  RotateCcw,
  Shuffle,
  TreePine,
  Rabbit,
  PawPrint,
  Droplets,
  TriangleAlert,
  ArrowLeft,
  CloudRain,
  Wind,
  Dna,
  MapPin,
  Check,
  Clock3,
  Clipboard,
  Minus,
  type IconNode,
} from 'lucide'
const icons = {
  Building2,
  Star,
  Search,
  Brain,
  Route,
  ArrowRight,
  Compass,
  GitBranch,
  BookOpen,
  FlaskConical,
  Flag,
  ChevronsRight,
  Truck,
  Anchor,
  Radio,
  Lightbulb,
  Hammer,
  ChartNoAxesCombined,
  Play,
  Pause,
  Globe2,
  FolderOpen,
  Plus,
  Settings,
  Gauge,
  ChevronRight,
  ChevronDown,
  ScanEye,
  Layers,
  History,
  Sparkles,
  Orbit,
  Mountain,
  Sun,
  Users,
  Video,
  Focus,
  Waypoints,
  Activity,
  Eye,
  EyeOff,
  Maximize,
  X,
  Save,
  Download,
  Upload,
  Trash2,
  RotateCcw,
  Shuffle,
  TreePine,
  Rabbit,
  PawPrint,
  Droplets,
  TriangleAlert,
  ArrowLeft,
  CloudRain,
  Wind,
  Dna,
  MapPin,
  Check,
  Clock3,
  Clipboard,
  Minus,
} satisfies Record<string, IconNode>
export type Icon = keyof typeof icons
export const icon = (name: Icon) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24">${icons[name]
    .map(
      ([tag, attrs]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('')}</svg>`
export const escapeHTML = (text: unknown) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const btn = (action: string, title: string, symbol?: Icon, style = '', hide = false) =>
  `<button data-do="${action}" class="${style}" aria-label="${title}" title="${title}">${symbol ? icon(symbol) : ''}${hide ? '' : '<span>' + title + '</span>'}</button>`
export const tool = (action: string, title: string, symbol: Icon, style = '') =>
  btn(action, title, symbol, 'tool ' + style, true)
export const line = (name: string, value: string | number) =>
  '<div class="line"><span>' + name + '</span><b>' + value + '</b></div>'
export const bar = (name: string, n: number, reverse = false) =>
  line(name, Math.round(n * 100) + '%') +
  `<div class="bar"><i style="width:${n * 100}%;background:${(reverse ? 1 - n : n) < 0.25 ? 'var(--amber)' : 'var(--mint)'}"></i></div>`
export const speeds = [0, 1, 2, 5, 10, 20, 50, 80]
export const speedRow = (speed: number) =>
  '<div class="row rates">' +
  speeds.map((n) => btn('speed:' + n, n ? n + '×' : 'Ⅱ', undefined, n === speed ? 'on' : '')).join('') +
  '</div>'
export const brand = '<img src="./mark.svg" alt=""><strong>GENESIS</strong>'
export function home(
  seed: number,
  resume: boolean,
  name: string,
  groups: number,
  people: number,
  date: string,
) {
  return `<div class="shade"></div>
 <main class="launch">
 <div class="identity"><div class="tag"><img src="./mark.svg" alt=""> Ascension &nbsp;/&nbsp; V</div><h1>GENESIS</h1></div>
 <nav>
 <div class="worldline"><b>${name}</b><span>${resume ? date : groups ? 'Dawn of Intelligence' : 'Primordial ecosystem'}</span></div>
 <button class="primary" data-do="enter">${icon('Play')}<span>${resume ? 'Continue' : 'Enter world'}</span>${icon('ArrowRight')}</button>
 <div class="launchgrid">${btn('create','Create world','Plus')}${btn('load','Saved worlds','FolderOpen')}${btn('lab','Experiment Lab','FlaskConical','arcane')}${btn('journal','Discovery journal','BookOpen')}</div>
 <div class="row utility">${btn('settings', 'Settings', 'Settings')}${btn('benchmark', 'Benchmark', 'Gauge')}</div>
 </nav></main>
 <div class="signal"><span>${icon('Orbit')} ${name} &nbsp;/&nbsp; ${seed}</span><small>${groups ? people.toLocaleString('en') + ' people &nbsp; · &nbsp; ' + groups + ' societies' : 'Wild ecosystem'}</small></div>`
}
export function hud(
  speed: number,
  hidden: boolean,
  mode: string,
  director: boolean,
  unread: boolean,
  name: string,
) {
  if (hidden)
    return '<div class="corner right bottom">' + tool('hide', 'Show interface', 'Eye') + '</div>'
  return `<div class="corner top left group"><button data-do="world" aria-label="World menu" class="brand">${brand.replace('GENESIS', name)}${icon('ChevronDown')}</button></div>
 <div class="group clock top">${tool('pause', speed ? 'Pause' : 'Play', speed ? 'Pause' : 'Play')}<div class="calendar"><small id="period"></small><span id="time"></span></div>${btn('speed', speed + '×', 'ChevronDown', 'reverse')}${tool('leapMenu', 'Jump through time', 'Clock3')}</div>
 <div class="corner top right group">${tool('intelligence', 'World Intelligence', 'Activity', unread ? 'ping' : '')}${tool('live', 'Live world', 'Radio')}${tool('tracked','Favourites','Star')}${tool('find', 'Search world', 'Search')}${tool('settings', 'Settings', 'Settings')}</div>
 <div class="corner left bottom group dock">${(['Observe','life','civs','creator','Intervene','History'] as const).map((name, i) => btn(name, ['Explore','Life','Civilisations','Create','Powers','History'][i], (['ScanEye','Users','Building2','Plus','Sparkles','History'] as const)[i], mode === name ? 'on' : '')).join('')}</div>
 <div class="corner bottom right group controls"><span id="location"></span>${tool('Layers','Atlas','Layers')}${tool('director', 'Director Mode', 'Video', director ? 'on' : '')}${tool('overview', 'World overview', 'Globe2')}${tool('camera', 'Camera controls', 'Focus')}${document.fullscreenEnabled ? tool('full', 'Fullscreen', 'Maximize') : ''}</div>`
}
