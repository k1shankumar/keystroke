// Damped mass on a spring. Bound the integration step so that a delayed
// animation frame can't send the carriage or a key through its end stop.
export class Spring {
  value = 0
  speed = 0

  jump(position: number) {
    this.value = position
    this.speed = 0
  }

  advance(dt: number, target: number, frequency: number, damping: number, stop = Infinity) {
    if (this.speed === 0 && this.value === target) return false
    const omega = 2 * Math.PI * frequency
    const steps = Math.max(1, Math.ceil(dt * 360))
    const h = dt / steps
    for (let i = 0; i < steps; i++) {
      const force = (target - this.value) * omega * omega - 2 * damping * omega * this.speed
      this.speed += force * h
      this.value += this.speed * h
      if (this.value > stop) {
        this.value = stop
        this.speed *= -0.14
      }
    }
    if (Math.abs(this.speed) < 0.006 && Math.abs(this.value - target) < 0.0005) {
      this.jump(target)
      return false
    }
    return true
  }
}
