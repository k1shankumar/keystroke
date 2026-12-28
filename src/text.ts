import type { Engine } from './engine'

const node = (cls: string, content = '') => {
  const span = document.createElement('span')
  span.className = cls
  span.textContent = content
  return span
}

export class Prompt {
  private layer = node('lines')
  private caret = node('caret')
  private words: string[] = []
  private cells: HTMLElement[] = []
  private extras: HTMLElement[] = []
  private wordIndex = 0
  private last = -1
  private cursor = 0
  private written = 0
  private motion = 0
  constructor(private host: HTMLElement) {
    host.append(this.layer)
    this.layer.append(this.caret)
    new ResizeObserver(() => this.position()).observe(host)
    document.fonts.ready.then(() => this.position())
  }
  set(value: string) {
    this.words = value.split(' ')
    this.cells = []
    this.extras = []
    this.wordIndex = this.cursor = this.written = 0
    clearTimeout(this.last)
    this.caret.classList.remove('blink')
    this.layer.replaceChildren(this.caret)
    this.layer.classList.add('instantly')
    this.include(0)
    this.position()
    cancelAnimationFrame(this.motion)
    this.motion = requestAnimationFrame(() => this.layer.classList.remove('instantly'))
  }
  private include(position: number) {
    const frag = document.createDocumentFragment()
    while (this.cells.length < position + 440 && this.wordIndex < this.words.length) {
      const word = node('word')
      for (const letter of this.words[this.wordIndex++]) {
        const c = node('', letter)
        word.append(c)
        this.cells.push(c)
      }
      frag.append(word)
      if (this.wordIndex !== this.words.length) {
        const gap = node('space', ' ')
        this.cells.push(gap)
        frag.append(gap)
      }
    }
    this.layer.append(frag)
  }
  sync(engine: Engine) {
    this.include(engine.position)
    // The editor only appends or removes a suffix. Touch only the changed cells,
    // even when a single space skips a whole section of a word.
    const marks = engine.marks
    if (marks.length < this.written) {
      while (this.extras.length > marks.length - engine.position) this.extras.pop()!.remove()
      for (let i = engine.position; i < this.cursor; i++) {
        if (this.cells[i].className !== 'space') this.cells[i].className = ''
      }
    } else {
      for (const mark of marks.subarray(this.written)) {
        if (mark === 4) {
          const glyph = node('extra', engine.lastLetter)
          this.cells[this.cursor - 1].parentElement!.append(glyph)
          this.extras.push(glyph)
        } else {
          const cell = this.cells[this.cursor++]
          if (cell.className !== 'space')
            cell.className = mark === 1 ? 'right' : mark === 2 ? 'wrong' : 'missed'
        }
      }
    }
    this.written = marks.length
    this.cursor = engine.position
    this.position()
    this.caret.classList.remove('blink')
    clearTimeout(this.last)
    this.last = window.setTimeout(() => this.caret.classList.add('blink'), 440)
  }
  position() {
    if (!this.cells.length || !this.host.clientWidth) return
    const line = this.host.clientHeight / 3
    const cell = this.cells[this.cursor]
    const prev = this.cells[this.cursor - 1]
    let x = 0,
      y = 0
    if (!cell || cell.className === 'space') {
      if (prev) {
        const last = prev.parentElement!.lastElementChild as HTMLElement
        x = last.offsetLeft + last.offsetWidth
        y = last.offsetTop
      }
    } else {
      x = cell.offsetLeft
      y = cell.offsetTop
    }
    const row = Math.round(y / line)
    const total = Math.round(this.layer.offsetHeight / line)
    const shift = Math.min(Math.max(0, row - 1), Math.max(0, total - 3))
    this.layer.style.transform = 'translate3d(0,' + -shift * line + 'px,0)'
    this.caret.style.transform = 'translate3d(' + x + 'px,' + row * line + 'px,0)'
    this.host.classList.toggle('fade', shift + 3 < total)
  }
}
