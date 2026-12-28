import {
  createIcons,
  Clock3,
  CaseLower,
  Quote,
  PencilLine,
  ChartNoAxesColumn,
  Volume2,
  VolumeX,
  Moon,
  Sun,
  Settings,
  AtSign,
  Hash,
  Timer,
  Globe,
  ChevronDown,
  RotateCcw,
  X,
  Check,
  ArrowRight,
  Play,
  Repeat2,
  Trophy,
  BookOpen,
  Pause,
} from 'lucide'
import { loadEngine, type Engine } from './engine'
import { Prompt } from './text'
import { defaults, languages, passage, sets, type Mode, type Options } from './passages'
import type { Finish, createMachine } from './machine'
import { strike } from './sound'

const icons = {
  Clock3,
  CaseLower,
  Quote,
  PencilLine,
  ChartNoAxesColumn,
  Volume2,
  VolumeX,
  Moon,
  Sun,
  Settings,
  AtSign,
  Hash,
  Timer,
  Globe,
  ChevronDown,
  RotateCcw,
  X,
  Check,
  ArrowRight,
  Play,
  Repeat2,
  Trophy,
  BookOpen,
  Pause,
}
const paintIcons = () => createIcons({ icons, nameAttr: 'data-icon' })
const icon = (name: keyof typeof icons) => '<i data-icon="' + name + '"></i>'
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const all = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector))
function get<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('ks-' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem('ks-' + key, JSON.stringify(value))
  } catch {
    /* Private browsing */
  }
}

type Result = ReturnType<Engine['score']> & { ms: number; mode: Mode; label: string; date: number }
const settings = {
  sound: true,
  color: 'Vermilion' as Finish,
  nightColor: 'Onyx' as Finish,
  show: true,
  ...get('preferences', {}),
}
const isDark = () => document.documentElement.dataset.theme === 'dark'
const currentFinish = () => (isDark() ? settings.nightColor : settings.color)
const lighting = { enabled: true, intensity: 72, spread: 116, warmth: 48, ...get('lighting', {}) }
const options: Options = { ...defaults, ...get('options', {}) }
if (options.mode === 'custom') options.mode = 'time'
const history = get<Result[]>('history', [])
const engine = await loadEngine().catch((error) => {
  $('#notice').textContent = 'The typing engine could not load. Refresh the page to try again.'
  throw error
})
const prompt = new Prompt($('#prompt'))
const entry = $<HTMLInputElement>('#entry')
const dialog = $<HTMLDialogElement>('dialog')
const langMenu = $('#languages')
let machine: ReturnType<typeof createMachine> | undefined
let value = '',
  total = 0,
  start = 0,
  spent = 0,
  ticker = 0
let state: 'ready' | 'running' | 'paused' | 'finished' = 'ready'
let samples: number[] = []
let caps = false
let tabPressed = false
let composing = false
const hasKeyboard = () => window.matchMedia('(pointer:fine)').matches
const randomMode = () => options.mode === 'time' || options.mode === 'words'
const currentValue = () => (options.mode === 'custom' ? '' : String(options[options.mode]))
const elapsed = () => spent + (state === 'running' ? performance.now() - start : 0)
function focusInput() {
  if (!dialog.open && langMenu.hidden && state !== 'finished' && hasKeyboard())
    entry.focus({ preventScroll: true })
}

function lightDesk() {
  const intensity = lighting.enabled ? lighting.intensity / 100 : 0
  const root = document.documentElement
  root.style.setProperty('--intensity', String(intensity))
  root.style.setProperty('--spread', lighting.spread / 2 + 'deg')
  root.style.setProperty('--warmth', lighting.warmth + '%')
  $('#lamp-toggle').setAttribute('aria-pressed', String(lighting.enabled))
  $('#lamp-toggle').dataset.tip = lighting.enabled ? 'Turn light off' : 'Turn light on'
  machine?.lighting(isDark(), intensity, lighting.warmth / 100)
}
for (const id of ['intensity', 'spread', 'warmth'] as const) {
  const control = $<HTMLInputElement>('#' + id)
  control.value = String(lighting[id])
  const display = () => {
    const label = control.value + (id === 'spread' ? '°' : '%')
    $('output[for="' + id + '"]').textContent = label
    control.setAttribute('aria-valuetext', label)
    control.style.setProperty(
      '--fill',
      ((control.valueAsNumber - Number(control.min)) / (Number(control.max) - Number(control.min))) *
        100 +
        '%',
    )
  }
  display()
  control.oninput = () => {
    lighting[id] = control.valueAsNumber
    lighting.enabled = lighting.intensity > 0
    display()
    lightDesk()
  }
  control.onchange = () => save('lighting', lighting)
}
$('#lamp-toggle').onclick = () => {
  lighting.enabled = !lighting.enabled
  if (lighting.enabled && lighting.intensity === 0) {
    const input = $<HTMLInputElement>('#intensity')
    input.value = input.defaultValue
    input.dispatchEvent(new Event('input'))
  }
  lightDesk()
  save('lighting', lighting)
  focusInput()
}

function toolbar() {
  const sound = $('#sound'),
    theme = $('#theme')
  sound.innerHTML = icon(settings.sound ? 'Volume2' : 'VolumeX')
  sound.dataset.tip = settings.sound ? 'Mute sounds' : 'Enable sounds'
  sound.setAttribute('aria-pressed', String(settings.sound))
  const dark = isDark()
  theme.innerHTML = icon(dark ? 'Sun' : 'Moon')
  theme.dataset.tip = dark ? 'Light theme' : 'Dark theme'
  theme.setAttribute('aria-pressed', String(dark))
  $('#machine').dataset.finish = currentFinish()
  machine?.paint(currentFinish())
  lightDesk()
  $('meta[name="theme-color"]').setAttribute('content', dark ? '#17110e' : '#f8f6f1')
  $('#machine').hidden = !settings.show
  document.body.classList.toggle('focus-mode', !settings.show)
  save('preferences', settings)
  paintIcons()
}

function configure() {
  for (const b of all('[data-mode]'))
    b.setAttribute('aria-pressed', String(b.dataset.mode === options.mode))
  $('#modifiers').hidden = !randomMode()
  for (const key of ['punctuation', 'numbers'] as const) {
    $('#' + key).setAttribute('aria-pressed', String(options[key]))
  }
  const lang = $('#language')
  lang.hidden = !randomMode()
  $('#language span').textContent = options.language
  $('.actions .divider').hidden = lang.hidden
  const lengths = $('#lengths')
  lengths.replaceChildren()
  if (options.mode === 'custom') {
    lengths.innerHTML = '<button id="edit">Edit text</button>'
    $('#edit').onclick = custom
  } else {
    for (const option of sets[options.mode]) {
      const button = document.createElement('button')
      button.textContent = String(option)
      button.setAttribute('aria-pressed', String(currentValue() === String(option)))
      button.onclick = () => {
        if (options.mode === 'quote') options.quote = String(option)
        else if (options.mode === 'time' || options.mode === 'words')
          options[options.mode] = Number(option)
        reset()
      }
      lengths.append(button)
    }
  }
  // A custom passage stays in memory only.
  save('options', { ...options, custom: '' })
}
function update(ms = elapsed()) {
  const stats = engine.score(ms)
  $('#progress').textContent =
    options.mode === 'time'
      ? Math.max(0, options.time - Math.floor(ms / 1000)) + 's'
      : engine.words + '/' + total
  $('#wpm').textContent = String(stats.wpm)
  $('#accuracy').textContent = stats.accuracy + '%'
  return stats
}
function tick() {
  const ms = elapsed()
  if (options.mode === 'time' && ms >= options.time * 1000) {
    finish()
    return
  }
  const stats = update(ms)
  while (samples.length <= Math.floor(ms / 1000)) samples.push(stats.wpm)
}
function begin() {
  state = 'running'
  $<HTMLButtonElement>('.remaining').disabled = false
  start = performance.now()
  ticker = window.setInterval(tick, 100)
}
function pause() {
  if (state !== 'running') return
  clearInterval(ticker)
  spent = elapsed()
  state = 'paused'
}
function closeMenu() {
  langMenu.hidden = true
  $('#language').setAttribute('aria-expanded', 'false')
}
function reset(repeat = false) {
  clearInterval(ticker)
  state = 'ready'
  $<HTMLButtonElement>('.remaining').disabled = true
  caps = false
  tabPressed = false
  spent = 0
  samples = [0]
  closeMenu()
  if (dialog.open) dialog.close()
  $('#results').hidden = true
  $('.practice').hidden = false
  $('#notice').textContent = ''
  configure()
  if (!repeat) value = passage(options, value)
  total = value.split(' ').length
  engine.set(value)
  prompt.set(value)
  $('#accessible').textContent = options.mode === 'time' ? value.slice(0, 440) : value
  update()
  entry.value = ' '
  machine?.write('')
  focusInput()
}
function keypress(key: string, word = false) {
  if (dialog.open || state === 'finished' || state === 'paused' || !langMenu.hidden) return
  if (state === 'running' && options.mode === 'time' && elapsed() >= options.time * 1000) {
    finish()
    return
  }
  if (!engine.key(key, word)) return
  if (state === 'ready') begin()
  prompt.sync(engine)
  update()
  machine?.write(engine.text, key)
  if (engine.finished) finish()
  if (settings.sound) strike(key)
}

function chart() {
  const peak = Math.max(...samples)
  const points = samples
    .map((w, i) => (i / (samples.length - 1)) * 600 + ',' + (76 - (69 * w) / Math.max(1, peak)))
    .join(' ')
  return (
    '<div class="chart-head"><span>Speed over time</span><span>Peak &nbsp;' +
    peak +
    ' wpm</span></div><svg class="chart" viewBox="0 0 600 88" preserveAspectRatio="none" role="img" aria-label="Typing speed over time, peak ' +
    peak +
    ' wpm"><path d="M0 76H600M0 42H600M0 8H600" stroke="var(--faint)" stroke-dasharray="3 6"/><polygon points="0,76 ' +
    points +
    ' 600,76" fill="currentColor" opacity=".09"/><polyline points="' +
    points +
    '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>'
  )
}

function finish() {
  clearInterval(ticker)
  const ms = options.mode === 'time' ? Math.min(elapsed(), options.time * 1000) : elapsed()
  state = 'finished'
  const score = update(ms)
  samples.push(score.wpm)
  const label =
    options.mode === 'time'
      ? options.time + 's'
      : options.mode === 'words'
        ? options.words + ' words'
        : options.mode === 'quote'
          ? options.quote + ' quote'
          : 'Custom'
  const result: Result = { ...score, ms, label, date: Date.now(), mode: options.mode }
  const isBest = score.wpm > 0 && history.every((r) => r.label !== label || r.wpm < score.wpm)
  history.unshift(result)
  history.splice(100)
  save('history', history)
  $('.practice').hidden = true
  $('#notice').textContent = ''
  const results = $('#results')
  results.hidden = false
  results.innerHTML =
    '<div class="result-info"><div class="result-top"><h2>Test complete</h2>' +
    (isBest ? '<span class="best">' + icon('Trophy') + ' Personal best</span>' : '') +
    '</div><div class="results-grid">' +
    [
      ['wpm', score.wpm],
      ['accuracy', score.accuracy + '%'],
      ['raw wpm', score.raw],
      ['time', Number((ms / 1000).toFixed(1)) + 's'],
    ]
      .map(([label, n]) => '<div>' + label + '<strong>' + n + '</strong></div>')
      .join('') +
    '</div><p>' +
    score.correct +
    ' correct &nbsp; · &nbsp; ' +
    score.wrong +
    ' incorrect &nbsp; · &nbsp; ' +
    score.extra +
    ' extra &nbsp; · &nbsp; ' +
    score.missed +
    ' missed</p></div><div class="result-actions">' +
    chart() +
    '<div><button id="repeat">' +
    icon('Repeat2') +
    ' Repeat</button><button class="primary" id="next">Next test ' +
    icon('ArrowRight') +
    '</button></div></div>'
  $('#repeat').onclick = () => reset(true)
  $('#next').onclick = () => reset()
  paintIcons()
  if (hasKeyboard()) $('#next').focus({ preventScroll: true })
  else entry.blur()
}

function show(title: string, html: string) {
  closeMenu()
  pause()
  $('#panel').innerHTML =
    '<div class="panel-head"><h2 id="dialog-title">' +
    title +
    '</h2><button aria-label="Close" id="close">' +
    icon('X') +
    '</button></div>' +
    html
  $('#close').onclick = () => dialog.close()
  paintIcons()
  if (!dialog.open) dialog.showModal()
}
dialog.onclose = () => {
  if (state === 'paused') begin()
  focusInput()
}
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
function custom() {
  show(
    'Custom text',
    '<form id="own"><textarea maxlength="4000" placeholder="Paste or write a passage…" required aria-label="Custom passage"></textarea><div class="panel-foot"><span id="count"></span><button class="primary" type="submit">Start test ' +
      icon('ArrowRight') +
      '</button></div></form>',
  )
  const input = $<HTMLTextAreaElement>('#own textarea')
  input.value = options.custom
  const clean = () => input.value.normalize().trim().replace(/\s+/gu, ' ')
  function count() {
    $('#count').textContent = input.value.length + ' / 4000'
    $<HTMLButtonElement>('#own button').disabled = !clean()
  }
  count()
  input.oninput = count
  input.focus()
  $('#own').onsubmit = (e) => {
    e.preventDefault()
    if (!clean()) return
    options.custom = clean()
    options.mode = 'custom'
    reset()
  }
}
function preferences() {
  const colors = ['Vermilion', 'Sage', 'Midnight', 'Onyx'] as Finish[]
  show(
    'Settings',
    '<div class="setting">Typewriter color<div class="swatches">' +
      colors
        .map(
          (color) =>
            '<button class="swatch" data-color="' +
            color +
            '" aria-label="' +
            color +
            '" aria-pressed="' +
            (currentFinish() === color) +
            '">' +
            icon('Check') +
            '</button>',
        )
        .join('') +
      '</div></div>' +
      '<div class="setting">Show typewriter<button id="showSwitch" role="switch" aria-label="Show typewriter" aria-checked="' +
      settings.show +
      '"></button></div>' +
      '<div class="setting">Typing sounds<button id="soundSwitch" role="switch" aria-label="Typing sounds" aria-checked="' +
      settings.sound +
      '"></button></div>' +
      '<div class="setting">Dark theme<button id="darkSwitch" role="switch" aria-label="Dark theme" aria-checked="' +
      (document.documentElement.dataset.theme === 'dark') +
      '"></button></div>' +
      '<div class="help"><p>Type to start. Use Backspace to fix a mistake.</p><p>Use Ctrl or Option + Backspace to erase a word.</p><p>Press <kbd>Esc</kbd> to pause or <kbd>Tab</kbd> then <kbd>Enter</kbd> to restart.</p></div>',
  )
  for (const b of all('[data-color]'))
    b.onclick = () => {
      settings[isDark() ? 'nightColor' : 'color'] = b.dataset.color as Finish
      $('#machine').dataset.finish = currentFinish()
      machine?.paint(currentFinish())
      save('preferences', settings)
      for (const btn of all('[data-color]')) btn.setAttribute('aria-pressed', String(btn === b))
    }
  $('#showSwitch').onclick = (e) => {
    settings.show = !settings.show
    ;(e.currentTarget as HTMLElement).setAttribute('aria-checked', String(settings.show))
    toolbar()
    prompt.position()
  }
  $('#soundSwitch').onclick = () => {
    $('#sound').click()
    $('#soundSwitch').setAttribute('aria-checked', String(settings.sound))
  }
  $('#darkSwitch').onclick = () => {
    $('#theme').click()
    for (const btn of all('[data-color]'))
      btn.setAttribute('aria-pressed', String(btn.dataset.color === currentFinish()))
    $('#darkSwitch').setAttribute(
      'aria-checked',
      String(document.documentElement.dataset.theme === 'dark'),
    )
  }
}

$('#history').onclick = () => {
  const rows = history
    .map((r) => {
      const row = document.createElement('tr')
      for (const cell of [
        new Date(r.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        r.label,
        String(r.wpm),
        r.accuracy + '%',
      ]) {
        row.insertCell().textContent = cell
      }
      return row.outerHTML
    })
    .join('')
  show(
    'Test history',
    !rows
      ? '<div class="empty">' +
          icon('BookOpen') +
          '<h3>No tests yet</h3><p>Your completed tests will appear here.</p></div>'
      : '<div class="history"><table><thead><tr><th>Date</th><th>Test</th><th>WPM</th><th>Accuracy</th></tr></thead><tbody>' +
          rows +
          '</tbody></table></div><div class="panel-foot"><span>Saved on this device</span><button id="clear">Clear history</button></div>',
  )
  if (rows)
    $('#clear').onclick = () => {
      $('#clear').textContent = 'Confirm clear'
      $('#clear').onclick = () => {
        history.length = 0
        save('history', history)
        $('#history').click()
      }
    }
}
$('#sound').onclick = () => {
  settings.sound = !settings.sound
  if (settings.sound) strike('k')
  toolbar()
  focusInput()
}
$('#theme').onclick = () => {
  const el = document.documentElement
  el.dataset.theme = el.dataset.theme === 'dark' ? 'light' : 'dark'
  try {
    localStorage.setItem('ks-theme', el.dataset.theme)
  } catch {}
  toolbar()
  prompt.position()
  focusInput()
}
$('#settings').onclick = preferences
for (const b of all('[data-mode]'))
  b.onclick = () => {
    if (b.dataset.mode === 'custom') {
      custom()
      return
    }
    options.mode = b.dataset.mode as Mode
    reset()
  }
for (const key of ['numbers', 'punctuation'] as const)
  $('#' + key).onclick = () => {
    options[key] = !options[key]
    reset()
  }
$('#restart').onclick = () => reset()
$('#language').onclick = () => {
  if (!langMenu.hidden) {
    closeMenu()
    focusInput()
    return
  }
  langMenu.hidden = false
  $('#language').setAttribute('aria-expanded', 'true')
  langMenu.replaceChildren()
  for (const language of languages) {
    const b = document.createElement('button')
    const selected = options.language === language
    b.setAttribute('role', 'menuitemradio')
    b.setAttribute('aria-checked', String(selected))
    b.innerHTML = language + (selected ? icon('Check') : '')
    b.onclick = () => {
      options.language = language
      reset()
    }
    langMenu.append(b)
  }
  paintIcons()
  $('#languages [aria-checked=true]').focus()
}
document.addEventListener('pointerdown', (e) => {
  tabPressed = false
  if (!langMenu.hidden && !(e.target as Element).closest('.actions')) closeMenu()
})
$('#typing').onclick = () => entry.focus({ preventScroll: true })
$('.remaining').onclick = pauseDialog
function pauseDialog() {
  if (state !== 'running') return
  show(
    'Test paused',
    '<div class="pause-buttons"><button id="fresh">' +
      icon('RotateCcw') +
      ' Restart test</button><button id="resume" class="primary">' +
      icon('Play') +
      ' Resume</button></div>',
  )
  $('#fresh').onclick = () => reset()
  $('#resume').onclick = () => dialog.close()
  $('#resume').focus()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseDialog()
})
document.addEventListener('keydown', (e) => {
  if (dialog.open || e.isComposing || composing) return
  if (e.key === 'Tab') {
    if (!langMenu.hidden) closeMenu()
    tabPressed = true
    return
  }
  const restart = tabPressed && e.key === 'Enter'
  tabPressed = false
  if (restart) {
    e.preventDefault()
    reset()
    return
  }
  if (!langMenu.hidden) {
    if (e.key === 'Escape') {
      closeMenu()
      focusInput()
    }
    if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault()
      const list = all('#languages button')
      list[
        (list.indexOf(document.activeElement as HTMLElement) +
          (e.key === 'ArrowUp' ? -1 : 1) +
          list.length) %
          list.length
      ].focus()
    }
    return
  }
  if (e.key === 'Escape') {
    e.preventDefault()
    if (state === 'running') pauseDialog()
    else preferences()
    return
  }
  if (state === 'finished') return
  if (
    (e.target as HTMLElement).matches('input[type=range]') &&
    ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(
      e.key,
    )
  )
    return
  if ((e.key === ' ' || e.key === 'Enter') && (e.target as HTMLElement).closest('button,a')) return
  if (e.getModifierState('CapsLock') !== caps) {
    caps = !caps
    $('#notice').textContent = caps ? 'Caps Lock is on' : ''
  }
  if (e.key === 'Backspace') {
    e.preventDefault()
    keypress(e.key, e.ctrlKey || e.altKey || e.metaKey)
    return
  }
  if (e.ctrlKey || e.metaKey || e.key === 'Dead') return
  if (Array.from(e.key).length === 1) {
    e.preventDefault()
    if (document.activeElement !== entry) focusInput()
    keypress(e.key)
  }
})
entry.addEventListener('focus', () => entry.setSelectionRange(entry.value.length, entry.value.length))
entry.onpaste = (e) => e.preventDefault()
entry.addEventListener('compositionstart', () => {
  composing = true
})
entry.addEventListener('compositionend', (e) => {
  composing = false
  entry.value = ' '
  for (const ch of e.data) keypress(ch)
})
entry.addEventListener('beforeinput', (e) => {
  if (e.isComposing || composing) return
  e.preventDefault()
  if (e.inputType === 'deleteContentBackward') keypress('Backspace')
  if ((e.inputType === 'insertText' || e.inputType === 'insertReplacementText') && e.data)
    for (const ch of e.data) keypress(ch)
})
entry.oninput = () => {
  if (!composing) entry.value = ' '
}
toolbar()
reset()
import('./machine')
  .then(({ createMachine }) => {
    machine = createMachine($('#machine'), currentFinish(), (key) => {
      focusInput()
      keypress(key)
    })
    lightDesk()
    machine.write(engine.text)
  })
  .catch(() => $('#machine').classList.add('fallback'))
