
export default class GameState {
  constructor(duration = 120) {
    this.duration = duration;
    this.elapsedTime = 0;
    this.remainingTime = duration;

    this.score = 0;
    this.kills = 0;

    this.level = 1;
    this.xp = 0;
    this.xpToNextLevel = 30;

    this.status = "READY";
    this.paused = false;
    this.gameOver = false;
  }

  start() {
    this.status = "PLAYING";
    this.paused = false;
    this.gameOver = false;
  }

  update(deltaTime) {
    if (
      this.status !== "PLAYING" ||
      this.paused ||
      this.gameOver
    ) {
      return;
    }

    this.elapsedTime += deltaTime;
    this.remainingTime = Number.isFinite(this.duration) ? Math.max(0, this.duration - this.elapsedTime) : Infinity;

    if (this.remainingTime <= 0) {
      this.end();
    }
  }

  addKill(score = 100) {
    if (this.gameOver) return false;

    this.kills += 1;
    this.score += score;

    return false;
  }

  addExperience(amount) {
    this.xp += amount;

    let changed=false;
    while(this.xp>=this.xpToNextLevel){this.xp-=this.xpToNextLevel;this.level++;this.xpToNextLevel=Math.ceil(30+this.level*10);changed=true;}
    return changed;
  }

  resumeAfterUpgrade() {
    this.paused = false;
    this.status = "PLAYING";
  }

  extendTime(seconds) {
    if (seconds <= 0 || this.gameOver) return;

    this.duration += seconds;
    this.remainingTime += seconds;
  }

  pause() {
    if (this.gameOver) return;

    this.paused = true;
    this.status = "PAUSED";
  }

  resume() {
    if (this.gameOver) return;

    this.paused = false;
    this.status = "PLAYING";
  }

  end() {
    this.remainingTime = 0;
    this.gameOver = true;
    this.paused = false;
    this.status = "GAME_OVER";
  }

  getResult() {
    return {
      score: this.score,
      kills: this.kills,
      level: this.level,
      elapsedTime: this.elapsedTime,
      remainingTime: this.remainingTime,
    };
  }

  reset() {
    const duration = this.duration;
    Object.assign(this, new GameState(duration));
  }
}
