
import Projectile from "../entities/Projectile.js";
import { getWeaponConfig } from "./configs/weaponConfig.js";

export default class WeaponManager {
  constructor() {
    this.weapons = {};
    this.projectiles = [];

    this.addWeapon("laser");
  }

  addWeapon(id) {
    const config = getWeaponConfig(id);

    if (!config) return false;

    if (this.weapons[id]) return true;

    this.weapons[id] = {
      ...config,
      id,
      range: config.attackRange,
      projectileRadius: config.radius,
      piercing: config.piercing || 0,
      cooldownRemaining: 0,
      level: 1,
    };

    return true;
  }

  update(deltaTime, context = {}) {
    this.updateWeapons(deltaTime);

    this.projectiles.forEach((projectile) => {
      projectile.update(deltaTime, context.enemies ?? []);
    });

    this.projectiles = this.projectiles.filter(
      (projectile) =>
        !projectile.destroyed &&
        !projectile.isOutside(context.width, context.height)
    );
  }

  updateWeapons(deltaTime) {
    Object.values(this.weapons).forEach((weapon) => {
      weapon.cooldownRemaining = Math.max(
        0,
        weapon.cooldownRemaining - deltaTime
      );
    });
  }

  fireWeapon(id, owner, target, shotDamage) {
    const weapon = this.weapons[id];

    if (!weapon || weapon.cooldownRemaining > 0) {
      return false;
    }

    const dx = target.x - owner.x;
    const dy = target.y - owner.y;
    const distance = Math.hypot(dx, dy);

    if (distance === 0) return false;

    const count = weapon.projectileCount ?? 1;
    const baseAngle = Math.atan2(dy, dx);

    for (let i = 0; i < count; i++) {
      // Spread into a fan only after the homing upgrade is acquired.
      // Without homing, every projectile travels along the same straight line.
      const spread = weapon.homing && count > 1
        ? ((i / (count - 1)) - 0.5) * 0.24
        : 0;
      const angle = baseAngle + spread;

      // Without homing, keep every shot aimed straight at the target,
      // but offset its origin sideways so additional shots remain visible.
      const sideOffset = !weapon.homing && count > 1
        ? (i - (count - 1) / 2) * 8
        : 0;
      const startX = owner.x - Math.sin(baseAngle) * sideOffset;
      const startY = owner.y + Math.cos(baseAngle) * sideOffset;

      const projectileTarget = {
        x: startX + Math.cos(angle) * weapon.range,
        y: startY + Math.sin(angle) * weapon.range,
      };

      this.projectiles.push(
        new Projectile({
          x: startX,
          y: startY,
          target: projectileTarget,
          damage: shotDamage ?? weapon.damage,
          speed: weapon.projectileSpeed,
          radius: weapon.radius,
          color: weapon.homing ? "#ffd84d" : weapon.color,
          lifetime: Math.max(2, weapon.range / weapon.projectileSpeed + 0.5),
          piercing: weapon.piercing,
          homing: weapon.homing,
          homingTurnRate: weapon.homingTurnRate || 0,
        })
      );
    }

    weapon.cooldownRemaining = weapon.cooldown;

    return true;
  }

  getProjectiles() {
    return this.projectiles;
  }

  upgradeWeapon(id, changes = {}) {
    const weapon = this.weapons[id];

    if (!weapon) return false;

    Object.assign(weapon, changes);
    weapon.level += 1;

    return true;
  }

  reset() {
    this.projectiles = [];

    Object.values(this.weapons).forEach((weapon) => {
      weapon.cooldownRemaining = 0;
    });
  }
}
