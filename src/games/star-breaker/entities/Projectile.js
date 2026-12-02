
export default class Projectile {
  constructor({
    x,
    y,
    target,
    damage = 10,
    speed = 500,
    radius = 5,
    color = "#67e8ff",
    lifetime = 2,
    piercing = false,
    homing = false,
    homingTurnRate = 0,
  }) {
    this.x = x;
    this.y = y;

    this.target = target;
    this.damage = damage;
    this.speed = speed;
    this.radius = radius;
    this.color = color;

    this.lifetime = lifetime;
    this.piercing = piercing;
    this.homing = homing;
    this.homingTurnRate = homingTurnRate;

    this.destroyed = false;
    this.hitTargets = new Set();

    const dx = target.x - x;
    const dy = target.y - y;
    const distance = Math.hypot(dx, dy) || 1;

    this.dx = dx / distance;
    this.dy = dy / distance;
  }

  get isAlive() {
    return !this.destroyed;
  }

  update(deltaTime, targets = []) {
    if (this.destroyed) return;

    this.lifetime -= deltaTime;

    if (this.lifetime <= 0) {
      this.destroyed = true;
      return;
    }

    if (this.homing) {
      const target = this.findNearestTarget(targets);
      if (target) {
        const desiredAngle = Math.atan2(target.y - this.y, target.x - this.x);
        const currentAngle = Math.atan2(this.dy, this.dx);
        let angleDelta = desiredAngle - currentAngle;
        while (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
        while (angleDelta < -Math.PI) angleDelta += Math.PI * 2;

        // Rotate gradually so the laser visibly follows a curved path instead of snapping.
        const maxTurn = this.homingTurnRate * deltaTime;
        const turn = Math.max(-maxTurn, Math.min(maxTurn, angleDelta));
        const newAngle = currentAngle + turn;
        this.dx = Math.cos(newAngle);
        this.dy = Math.sin(newAngle);
      }
    }

    this.x += this.dx * this.speed * deltaTime;
    this.y += this.dy * this.speed * deltaTime;
  }

  findNearestTarget(targets) {
    let nearest = null;
    let nearestDistance = Infinity;

    for (const target of targets) {
      if (!target.alive || this.hitTargets.has(target)) continue;

      const distance = Math.hypot(
        target.x - this.x,
        target.y - this.y
      );

      if (distance < nearestDistance) {
        nearest = target;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  canHit(target) {
    if (this.destroyed || this.hitTargets.has(target)) {
      return false;
    }

    const distance = Math.hypot(
      target.x - this.x,
      target.y - this.y
    );

    return distance <= this.radius + target.radius;
  }

  hit(target) {
    if (!this.canHit(target)) return false;

    target.takeDamage(this.damage);
    this.hitTargets.add(target);

    if (this.hitTargets.size > this.piercing) {
      this.destroyed = true;
    }

    return true;
  }

  isOutside(width, height) {
    return (
      this.x < -50 ||
      this.x > width + 50 ||
      this.y < -50 ||
      this.y > height + 50
    );
  }

  destroy() {
    this.destroyed = true;
  }
}
