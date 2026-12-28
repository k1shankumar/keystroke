// The module owns one reusable workspace, partitioned into Unicode scalar buffers.
// Blood computes the alignment. The browser only lays out the resulting marks.
type Module = {
  memory: WebAssembly.Memory
  __wasm_call_ctors: () => void
  blood_alloc: (size: number, alignment: number) => number
  measure: (
    target: number,
    n: number,
    input: number,
    m: number,
    output: number,
    capacity: number,
  ) => number
  erase: (input: number, m: number, word: number) => number
  speed: (chars: number, ms: number) => number
  accuracy: (correct: number, attempts: number) => number
}

export async function loadEngine() {
  const response = await fetch(import.meta.env.BASE_URL + 'engine.wasm')
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), {})
  const wasm = instance.exports as unknown as Module
  wasm.__wasm_call_ctors()
  return new Engine(wasm)
}

const capacity = 32768
export class Engine {
  private base: number
  private input: number
  private result: number
  private attempts = 0
  private hits = 0
  private length = 0
  private count = 0
  private size = 0
  private buffer: Uint32Array
  private prompt: Uint32Array
  private output: Uint32Array
  constructor(private wasm: Module) {
    this.base = wasm.blood_alloc((4 * capacity + 8) * 4, 16)
    if (!this.base) throw Error('Cannot allocate typing buffers')
    this.input = this.base + capacity * 4
    this.result = this.input + capacity * 4
    this.buffer = new Uint32Array(wasm.memory.buffer, this.input, capacity)
    this.prompt = new Uint32Array(wasm.memory.buffer, this.base, capacity)
    this.output = new Uint32Array(wasm.memory.buffer, this.result, capacity * 2 + 8)
  }
  set(text: string) {
    this.length = 0
    for (const letter of text) this.prompt[this.length++] = letter.codePointAt(0)!
    if (this.length > capacity) throw Error('Test text is too long')
    this.hits = this.attempts = this.count = 0
    this.measure()
  }
  private measure() {
    this.size = this.wasm.measure(
      this.base,
      this.length,
      this.input,
      this.count,
      this.result,
      this.output.length,
    )
  }
  get marks() {
    return this.output.subarray(8, 8 + this.size)
  }
  get position() {
    return this.output[0]
  }
  get words() {
    return this.output[5] + Number(this.finished)
  }
  get finished() {
    return this.position === this.length
  }
  get lastLetter() {
    return String.fromCodePoint(this.buffer[this.count - 1])
  }
  get text() {
    return String.fromCodePoint(...this.buffer.subarray(0, this.count))
  }
  key(key: string, word = false) {
    if (key === 'Backspace') {
      if (!this.count) return false
      this.count = this.wasm.erase(this.input, this.count, +word)
      this.measure()
      return true
    }
    if (this.finished || this.count === capacity || Array.from(key).length !== 1) return false
    const code = key.codePointAt(0)!
    if (code === 32 && (!this.count || this.buffer[this.count - 1] === 32)) return false
    if (code !== 32 && this.output[7] >= 12) return false
    // Count every newly graded slot, including omitted letters on an early space.
    // Backspacing changes the displayed score but keeps the original attempts.
    const before = this.size
    const correct = this.output[1]
    this.buffer[this.count++] = code
    this.measure()
    this.hits += this.output[1] - correct
    this.attempts += this.size - before
    return true
  }
  score(ms: number) {
    const duration = Math.max(1000, Math.round(ms))
    return {
      wpm: this.wasm.speed(this.output[6], duration),
      raw: this.wasm.speed(this.count, duration),
      accuracy: this.wasm.accuracy(this.hits, this.attempts),
      correct: this.output[1],
      wrong: this.output[2],
      missed: this.output[3],
      extra: this.output[4],
    }
  }
}
