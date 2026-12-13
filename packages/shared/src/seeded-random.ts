// Port of Dart SDK math_patch.dart's seeded Random (BSD-3-Clause).
// See THIRD_PARTY_NOTICES.md. Integer operations retain Dart VM's 64-bit wrapping.
export class SeededRandom {
  private state: bigint;
  constructor(seed: number) {
    const u = (n: bigint) => BigInt.asUintN(64, n);
    let n = BigInt(seed);
    n = u(~n + (n << 21n));
    n = u(n ^ (n >> 24n));
    n = u(n * 265n);
    n = u(n ^ (n >> 14n));
    n = u(n * 21n);
    n = u(n ^ (n >> 28n));
    n = u(n + (n << 31n));
    this.state = n || 0x5a17n;
    for (let i = 0; i < 4; i++) this.nextState();
  }
  private nextState() {
    this.state = 0xffffda61n * (this.state & 0xffffffffn) + (this.state >> 32n);
  }
  nextInt(max: number) {
    if (!Number.isInteger(max) || max < 1 || max > 4294967296)
      throw RangeError('max must be between 1 and 2^32');
    if ((BigInt(max) & -BigInt(max)) === BigInt(max)) {
      this.nextState();
      return Number(this.state & 0xffffffffn & BigInt(max - 1));
    }
    let rnd: number, result: number;
    do {
      this.nextState();
      rnd = Number(this.state & 0xffffffffn);
      result = rnd % max;
    } while (rnd - result + max > 4294967296);
    return result;
  }
  nextDouble() {
    return (this.nextInt(1 << 26) * 134217728 + this.nextInt(1 << 27)) / 9007199254740992;
  }
}
