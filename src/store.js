// Room for long rows of numbers, written over again and again. An iPhone's browser lets thrown-away lists lie by the gigabyte before it collects them.
export class Store {
  constructor(Kind = Float32Array, room = 4096) { this.held = new Kind(room); this.length = 0; }
  // Room for so many more.
  need(n) { if (this.length + n <= this.held.length) return; const more = new this.held.constructor(Math.max(2 * this.held.length, this.length + n)); more.set(this.held.subarray(0, this.length)); this.held = more; }
  push(a) { this.need(1); this.held[this.length++] = a; }
  push3(a, b, c) { this.need(3); const h = this.held, at = this.length; h[at] = a; h[at + 1] = b; h[at + 2] = c; this.length = at + 3; }
  // The numbers in an array of their own, of another kind if told; the room is free after that.
  take(Kind = this.held.constructor) { const out = Kind === this.held.constructor ? this.held.slice(0, this.length) : Kind.from(this.held.subarray(0, this.length)); this.length = 0; return out; }
}
