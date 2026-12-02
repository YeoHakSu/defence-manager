
export default class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;

    this.radius = 17;

    this.baseSpeed = 240;
    this.speed = this.baseSpeed;

    this.maxHp = 100;
    this.hp = this.maxHp;

    this.alive = true;

    this.statusEffects = [];
    this.buffs = [];
    this.debuffs = [];

    this.invulnerableTime = 0;
  }

  move(dx, dy, deltaTime, bounds) {
    if (!this.alive) return;

    let speedMultiplier = 1;

    for (const effect of this.statusEffects) {
      if (effect.id === "slow") {
        speedMultiplier *= 1 - (effect.value ?? 0);
      }

      if (effect.id === "root") {
        speedMultiplier = 0;
      }
    }

    const currentSpeed = this.speed * speedMultiplier;

    this.x += dx * currentSpeed * deltaTime;
    this.y += dy * currentSpeed * deltaTime;

    this.x = Math.max(
      this.radius,
      Math.min(bounds.width - this.radius, this.x)
    );

    this.y = Math.max(
      this.radius,
      Math.min(bounds.height - this.radius, this.y)
    );
  }

  takeDamage(amount) {
    if (!this.alive || this.invulnerableTime > 0) return;

    let damage = amount;

    for (const effect of this.statusEffects) {
      if (effect.id === "damageReduction") {
        damage *= 1 - (effect.value ?? 0);
      }

      if (effect.id === "curse") {
        damage *= 1 + (effect.value ?? 0);
      }
    }

    this.hp = Math.max(0, this.hp - damage);
    this.invulnerableTime = 0.625;

    if (this.hp <= 0) {
      this.alive = false;
    }
  }

  heal(amount) {
    if (!this.alive || amount <= 0) return;

    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  setSpeedMultiplier(multiplier) {
    this.speed = this.baseSpeed * multiplier;
  }

  resetSpeed() {
    this.speed = this.baseSpeed;
  }

  addStatusEffect(effect) {
    const existing = this.statusEffects.find(
      (item) => item.id === effect.id
    );

    if (existing) {
      existing.duration = effect.duration;
      existing.value = effect.value;
      existing.stacks = Math.min(
        (existing.stacks ?? 1) + 1,
        effect.maxStacks ?? 1
      );
    } else {
      this.statusEffects.push({
        ...effect,
        stacks: 1,
      });
    }
  }

  updateStatusEffects(deltaTime) {
    if (this.invulnerableTime > 0) {
      this.invulnerableTime = Math.max(
        0,
        this.invulnerableTime - deltaTime
      );
    }

    this.statusEffects = this.statusEffects.filter((effect) => {
      effect.duration -= deltaTime;
      return effect.duration > 0;
    });
  }

  reset() {
    this.x = 480;
    this.y = 300;
    this.hp = this.maxHp;
    this.speed = this.baseSpeed;
    this.alive = true;
    this.statusEffects = [];
    this.buffs = [];
    this.debuffs = [];
    this.invulnerableTime = 0;
  }
}
