/**
 * The sim's 3-vector: positions, headings and aim points, with no Three.js behind them. The methods do the
 * same float operations in the same order as THREE.Vector3's (normalize multiplies by 1/length), so a
 * swap between the two changes no state hash. Three's own APIs take any `{x, y, z}`, so the view copies
 * from one of these directly.
 */
export interface XYZ {
  x: number;
  y: number;
  z: number;
}

export class Vec3 implements XYZ {
  constructor(
    public x = 0,
    public y = 0,
    public z = 0,
  ) {}
  set(x: number, y: number, z: number) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  setX(x: number) {
    this.x = x;
    return this;
  }
  setY(y: number) {
    this.y = y;
    return this;
  }
  setZ(z: number) {
    this.z = z;
    return this;
  }
  clone() {
    return new Vec3(this.x, this.y, this.z);
  }
  copy(v: XYZ) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }
  add(v: XYZ) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }
  addScaledVector(v: XYZ, s: number) {
    this.x += v.x * s;
    this.y += v.y * s;
    this.z += v.z * s;
    return this;
  }
  sub(v: XYZ) {
    this.x -= v.x;
    this.y -= v.y;
    this.z -= v.z;
    return this;
  }
  subVectors(a: XYZ, b: XYZ) {
    this.x = a.x - b.x;
    this.y = a.y - b.y;
    this.z = a.z - b.z;
    return this;
  }
  multiplyScalar(s: number) {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    return this;
  }
  divideScalar(s: number) {
    return this.multiplyScalar(1 / s);
  }
  lengthSq() {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }
  length() {
    return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
  }
  normalize() {
    return this.divideScalar(this.length() || 1);
  }
  setLength(l: number) {
    return this.normalize().multiplyScalar(l);
  }
  lerpVectors(a: XYZ, b: XYZ, t: number) {
    this.x = a.x + (b.x - a.x) * t;
    this.y = a.y + (b.y - a.y) * t;
    this.z = a.z + (b.z - a.z) * t;
    return this;
  }
  lerp(v: XYZ, a: number) {
    this.x += (v.x - this.x) * a;
    this.y += (v.y - this.y) * a;
    this.z += (v.z - this.z) * a;
    return this;
  }
  distanceTo(v: XYZ) {
    return Math.sqrt(this.distanceToSquared(v));
  }
  distanceToSquared(v: XYZ) {
    const dx = this.x - v.x,
      dy = this.y - v.y,
      dz = this.z - v.z;
    return dx * dx + dy * dy + dz * dz;
  }
  equals(v: XYZ) {
    return v.x === this.x && v.y === this.y && v.z === this.z;
  }
}
