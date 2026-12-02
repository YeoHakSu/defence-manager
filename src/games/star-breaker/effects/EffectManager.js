
export default class EffectManager {
  constructor() {
    this.effects = new Map();

    this.defaultRules = {
      maxStacks: 5,
      refreshDuration: true,
    };
  }

  apply(target, effect) {
    if (!target || !effect?.id) return false;

    const key = `${effect.id}`;

    const existing = target.statusEffects.find(
      (item) => item.id === key
    );

    const maxStacks = effect.maxStacks ?? this.defaultRules.maxStacks;

    if (existing) {
      if (existing.stacks < maxStacks) {
        existing.stacks += 1;
      }

      if (effect.refreshDuration !== false) {
        existing.remainingTime = effect.duration;
      }

      return true;
    }

    target.statusEffects.push({
      id: key,
      type: effect.type ?? "debuff",
      duration: effect.duration ?? 3,
      remainingTime: effect.duration ?? 3,
      stacks: 1,
      maxStacks,
      value: effect.value ?? 0,
      tickInterval: effect.tickInterval ?? 1,
      tickTimer: effect.tickInterval ?? 1,
    });

    return true;
  }

  update(target, deltaTime) {
    if (!target?.statusEffects) return;

    const activeEffects = [];

    for (const effect of target.statusEffects) {
      effect.remainingTime -= deltaTime;
      effect.tickTimer -= deltaTime;

      if (effect.remainingTime <= 0) continue;

      if (effect.tickTimer <= 0) {
        this.applyPeriodicEffect(target, effect);

        effect.tickTimer = effect.tickInterval;
      }

      activeEffects.push(effect);
    }

    target.statusEffects = activeEffects;
  }

  applyPeriodicEffect(target, effect) {
    const value = effect.value * effect.stacks;

    if (effect.id === "poison") {
      target.takeDamage?.(value);
    }

    if (effect.id === "regeneration") {
      target.heal?.(value);
    }
  }

  remove(target, effectId) {
    if (!target?.statusEffects) return;

    target.statusEffects = target.statusEffects.filter(
      (effect) => effect.id !== effectId
    );
  }

  clear(target) {
    if (!target?.statusEffects) return;

    target.statusEffects = [];
  }

  has(target, effectId) {
    return Boolean(
      target?.statusEffects?.some(
        (effect) => effect.id === effectId
      )
    );
  }

  get(target, effectId) {
    return (
      target?.statusEffects?.find(
        (effect) => effect.id === effectId
      ) ?? null
    );
  }
}
