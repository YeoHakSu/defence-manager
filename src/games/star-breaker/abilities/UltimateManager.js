
export default class UltimateManager {
  constructor(config = {}) {
    this.maxEnergy = config.maxEnergy ?? 100;
    this.energy = 0;

    this.cooldown = config.cooldown ?? 20;
    this.cooldownRemaining = 0;

    this.isActive = false;
    this.activeDuration = 0;
    this.activeRemaining = 0;

    this.currentSkill = null;
  }

  update(deltaTime) {
    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining = Math.max(
        0,
        this.cooldownRemaining - deltaTime
      );
    }

    if (this.isActive) {
      this.activeRemaining -= deltaTime;

      if (this.activeRemaining <= 0) {
        this.end();
      }
    }
  }

  addEnergy(amount) {
    if (amount <= 0) return;

    this.energy = Math.min(
      this.maxEnergy,
      this.energy + amount
    );
  }

  isReady() {
    return (
      this.energy >= this.maxEnergy &&
      this.cooldownRemaining <= 0 &&
      !this.isActive
    );
  }

  activate(skill) {
    if (!this.isReady() || !skill) return false;

    this.energy = 0;
    this.isActive = true;

    this.currentSkill = skill;
    this.activeDuration = skill.duration ?? 3;
    this.activeRemaining = this.activeDuration;

    return true;
  }

  end() {
    this.isActive = false;
    this.activeRemaining = 0;
    this.cooldownRemaining = this.cooldown;
    this.currentSkill = null;
  }

  getProgress() {
    return this.energy / this.maxEnergy;
  }

  getCooldownProgress() {
    if (this.cooldown <= 0) return 1;

    return 1 - this.cooldownRemaining / this.cooldown;
  }

  reset() {
    this.energy = 0;
    this.cooldownRemaining = 0;
    this.isActive = false;
    this.activeRemaining = 0;
    this.currentSkill = null;
  }
}
