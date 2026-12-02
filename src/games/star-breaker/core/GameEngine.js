import {emptyBossBuffs,rollBossReward,applyBossBuff,normalizeBossBuffs} from './bossBuffs.js';
import {achievementBonuses,earnedAchievements} from './achievements.js';
import {RECRUIT_UPGRADE_LEVEL,AUTO_UPGRADE_LEVEL,totalUpgradeLevel,UPGRADE_MAX,upgradeCooldown,upgradeCost,slotCapacity} from './betaConfig.js';
import {normalizeQueue,reserveEnemy} from './recruitQueue.js';
import SpaceMusic from "./SpaceMusic.js";
import {allowedSpeed,advanceFrame,lifePower,spendLife,REVIVE_INVULNERABILITY,collectionProgress,awardLifeSets,clearRevivalEnemies,migrateLifeSets,LIFE_SET_VERSION,RECRUIT_TIME,MAX_TRIAL_LIVES,TRIALS,relicProgress,awardRelics,runSpeeds,allowedRunSpeed,trialRows,trialPower,relicBonuses} from "./runProgress.js";
import Fleet, { COLORS, SHAPES, SLOT_COLORS, START_GOLD, featureUnlocked } from "./Fleet.js";
import { FIRST_BOSS_TIME, BOSS_INTERVAL, bodyDamageBonus, openingProgress, tunedEnemyInterval, enemyScales, bossScale, threatTier, lateThreat, coreVisualTier, hpLabel, damageLabel, coreBaseDamage, coreHitDamage, enemyHealth, bossHealth, COMBAT_SCALE_VERSION, BOSS_ORDER, INDIGO_BOSS, chapterNumber, chapterPalette } from "./balance.js";
import { drawBase, drawCore } from "./StationaryBase.js";

export const BOSS_COLOR_ORDER = BOSS_ORDER;
export const BOSS_COLORS={...COLORS,indigo:INDIGO_BOSS};

import Player from "../entities/Player.js";
import Projectile from "../entities/Projectile.js";
import Enemy from "../entities/Enemy.js";
import WeaponManager from "../weapons/WeaponManager.js";
import GameState from "./GameState.js";

export default class GameEngine {
  constructor(canvas, config = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.width = canvas.width;
    this.height = canvas.height;

    this.config = {
      duration: Infinity,
      enemySpawnInterval: 0.4,
      ...config,
    };

    this.betaMode=Boolean(config.betaMode);this.legacySlots=0;
    this.state = new GameState(this.config.duration);
    this.player = new Player(this.width / 2, this.height / 2);
    this.runId=globalThis.crypto?.randomUUID?.()||('run-'+Date.now()+'-'+Math.random().toString(36).slice(2));this.achievementLevels={...(config.achievementLevels||{})};this.achievements=new Set(config.achievements||[]);this.achievementStats=achievementBonuses(this.achievements,this.achievementLevels);this.hpAchievementFactor=1+this.achievementStats.hp;this.player.maxHp*=this.hpAchievementFactor;this.player.hp=this.player.maxHp;
    this.weaponManager = new WeaponManager();
    this.gold = START_GOLD;this.damageStats={};this.openingPlanApplied=false;this.statsPartial=false;this.bonusGold=0;
    this.fleet = new Fleet(this);
    this.shopLevels = { damage: 0, attackSpeed: 0, piercing: 0, maxHp: 0, regen: 0, goldRate: 0, crit:0, critDamage:0 };
    this.goldEffects = [];this.damageEffects=[];
    this.unlockNotice=false;this.unlockShown=this.betaMode;this.nextRewardTime=180;this.rewardOptions=null;this.bossBuffs=emptyBossBuffs();this.bossReward=null;this.damageBonus=1;this.bossKills=0;this.firstBossDefeated=false;this.recruitUnlockedAt=this.betaMode?0:null;this.autoUpgrades=new Set();this.autoAttackEnabled=true;this.bossPriority=false;this.upgradeTimes={};this.autoUpgradeTimer=0;this.totalGold=0;this.collection=new Set();this.bossTimers=new Map();
    this.weaponManager.weapons.laser.range = Math.hypot(this.width, this.height) + 100;

    this.enemies = [];
    this.keys = {};
    this.mobileInput = { x: 0, y: 0 };

    this.lastTime = 0;
    this.spawnTimer = 0;
    this.lastShot = 0;
    this.nextBossTime = FIRST_BOSS_TIME;
    this.lastHitTime = -Infinity;
    this.nextRecruitTutorialTime=0;
    this.bossSpawnCount = 0;

    this.animationId = null;
    this.running = false;
    this.recruitQueue=[];this.betaUsed=this.betaMode;this.betaDisabled=new Set();this.shieldEncountered=false;this.speed=1;this.lives=0;this.livesEarned=0;this.livesUsed=0;this.lifeClaims=new Set();this.revivePulse=-Infinity;
    this.revived = false;this.aimAngle=-Math.PI/2;this.manualAim=false;this.trialStatus={};this.trialEnd=0;this.autoTrial=false;this.planning=false;
    this.musicMuted = false;this.musicVolume=.65;this.effectVolume=.7;

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.loop = this.loop.bind(this);

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
  }

  setRecruitQueue(next){this.recruitQueue=normalizeQueue(next);for(const v of this.enemies)if(v.reservedRecruit&&v.colorId!==this.recruitQueue[0]){v.reservedRecruit=false;v.recruitShield=0;}return [...this.recruitQueue];}
  get recruitmentUnlocked(){return this.recruitUnlockedAt!==null;}
  hasFeature(f){return f==='auto'?this.autoUpgradeUnlocked:this.recruitmentUnlocked;}
  get availableSpeeds(){return runSpeeds(this.lifeClaims,this.betaMode);}
  get totalUpgradeLevel(){return totalUpgradeLevel(this.shopLevels);}
  get slotCapacity(){return this.recruitmentUnlocked?Math.max(1,this.legacySlots,slotCapacity(this.bossKills,this.betaMode)):0;}
  get recruitableBoss(){return this.recruitmentUnlocked?this.enemies.find(v=>v.alive&&v.isBoss&&!v.trialId&&!v.recruitAttempted):null;}
  get autoAim(){return true;}
  get autoUpgradeUnlocked(){return this.betaMode||this.totalUpgradeLevel>=AUTO_UPGRADE_LEVEL;}
  toggleAutoUpgrade(id){const item=this.getShop().find(v=>v.id===id);if(!this.autoUpgradeUnlocked||!item||item.locked||item.capped)return false;if(this.autoUpgrades.has(id))this.autoUpgrades.delete(id);else this.autoUpgrades.add(id);return true;}
  checkAchievements(){const gained=earnedAchievements(this,this.achievements);if(!gained.length)return;for(const a of gained)this.achievements.add(a.id);this.achievementStats=achievementBonuses(this.achievements,this.achievementLevels);const factor=1+this.achievementStats.hp;this.player.maxHp*=factor/this.hpAchievementFactor;this.player.hp=Math.min(this.player.maxHp,this.player.hp*factor/this.hpAchievementFactor);this.hpAchievementFactor=factor;this.config.onAchievements?.([...this.achievements],gained);}
  get relicEffects(){const r=relicBonuses(this.lifeClaims),a=this.achievementStats,b=this.bossBuffs;return {...r,damage:r.damage*(1+a.damage)*(1+b.damage),speed:r.speed+a.speed+b.speed,crit:r.crit+a.crit+b.crit,critDamage:r.critDamage+a.critDamage+b.critDamage,gold:r.gold*(1+a.gold)*(1+b.gold)};}
  get hpBuffFactor(){return 1+(this.bossBuffs.hp||0);}
  get healRate(){return (this.shopLevels.regen||0)+this.player.maxHp*this.relicEffects.heal;}
  get canQuickBoss(){return this.running&&!this.state.gameOver&&!this.state.paused&&!this.rewardOptions&&!this.enemies.some(v=>v.alive&&v.isBoss&&!v.trialId);}
  quickBoss(){if(!this.canQuickBoss)return false;this.spawnBoss();return true;}
  get goldRate(){return (this.shopLevels.goldRate||0)/10*this.relicEffects.gold;}
  get coreCombatStats(){const w=this.weaponManager.weapons.laser,r=this.relicEffects,b=this.fleet.bonuses,slow=this.enemies.some(v=>v.alive&&v.isBoss&&v.colorId==='blue'&&Math.hypot(v.x-this.player.x,v.y-this.player.y)<220)?1.3:1;return {damage:coreHitDamage(w.damage,this.state.level,this.damageBonus*r.damage,this.lifeMultiplier)*(1+b.damage),attackSpeed:(1+b.speed+r.speed)/(w.cooldown*slow),crit:Math.min(1,b.crit+this.shopLevels.crit*.02+r.crit),critDamage:2+b.critDamage+this.shopLevels.critDamage*.1+r.critDamage,piercing:w.piercing};}
  get battleStats(){return {...this.coreCombatStats,time:this.state.elapsedTime,chapter:chapterNumber(this.bossKills),kills:this.state.kills,bossKills:this.bossKills,level:this.state.level,score:this.state.score,hp:this.player.hp,maxHp:this.player.maxHp,healRate:this.healRate,goldRate:this.goldRate,gold:this.gold,totalGold:this.totalGold,bonusGold:this.bonusGold,damageStats:{...this.damageStats},partial:this.statsPartial,units:this.fleet.units.map(u=>({slot:u.slot,colorId:u.colorId,shape:u.shape,level:u.level||1,...this.fleet.combatStats(u)}))};}
  recordDamage(enemy,hpBefore,armorBefore,key){const actual=Math.max(0,hpBefore-enemy.hp)+Math.max(0,armorBefore-(enemy.trialArmor||0));if(actual<=0)return;this.damageStats[key]=(this.damageStats[key]||0)+actual;if(this.damageEffects.length>=120)this.damageEffects.shift();this.damageEffects.push({x:enemy.x,y:enemy.y,amount:enemy.lastDamage||actual,time:this.state.elapsedTime,boss:enemy.isBoss});}
  get relicAttack(){return this.relicEffects.damage;}
  get fleetRelic(){return 1+this.achievementStats.fleet;}
  aimAt(x,y){if(Math.hypot(x-this.player.x,y-this.player.y)>1)this.aimAngle=Math.atan2(y-this.player.y,x-this.player.x);}
  startTrial(id){const t=TRIALS.find(v=>v.id===id);if(!t||!this.running||this.state.paused||this.state.gameOver||this.trialStatus[id]||this.state.elapsedTime>=t.deadline||this.enemies.some(v=>v.alive&&v.trialId))return false;const b=new Enemy(this.width*.75,-60,'boss');Object.assign(b,{isBoss:true,trialId:id,stage:id,maxHp:t.hp,hp:t.hp,colorId:t.color,color:BOSS_COLORS[t.color].hex,radius:48,speed:t.speed,damage:t.damage,score:2500,xp:60,trialArmor:id===2?12:id===5?24:0});this.enemies.push(b);if(b.trialArmor>0)this.shieldEncountered=true;this.trialStatus[id]='active';this.trialEnd=this.state.elapsedTime+t.duration;return true;}
  updateTrials(){if(this.state.elapsedTime>=this.trialEnd){for(const e of this.enemies)if(e.trialId&&e.alive){e.alive=false;this.trialStatus[e.trialId]='failed';}}}
  get lifeMultiplier(){return trialPower(this.livesUsed);}
  get lifeProgress(){return {lives:this.lives,earned:this.livesEarned,used:this.livesUsed,multiplier:this.lifeMultiplier,sets:relicProgress(this.collection,this.fleet.units,this.lifeClaims,0,[],this),relicCount:relicProgress(this.collection,this.fleet.units,this.lifeClaims,0,[],this).filter(v=>v.claimed).length,speeds:this.availableSpeeds,autoAim:this.autoAim,trials:trialRows(this),bossBuffs:{...this.bossBuffs},collected:this.collection.size,invulnerable:Math.ceil(this.player.invulnerableTime>1?this.player.invulnerableTime:0)};}
  setSpeed(value){this.speed=allowedRunSpeed(value,this.lifeClaims,this.betaMode);return this.speed;}
  useLife(){if(!spendLife(this))return false;this.player.alive=true;this.player.hp=this.player.maxHp;this.player.invulnerableTime=REVIVE_INVULNERABILITY;this.revivePulse=this.state.elapsedTime;clearRevivalEnemies(this);for(const p of this.weaponManager.getProjectiles())p.damage*=2;this.playTone(880,.2,'triangle',.04,1320);return true;}
  recordUnit(u){if(u?.shape&&u?.colorId){this.collection.add(u.colorId+':'+u.shape);awardRelics(this);}}
  snapshot(){
    const enemies=this.enemies.filter(e=>e.alive);
    const clean=o=>JSON.parse(JSON.stringify(o));
    const projectiles=this.weaponManager.getProjectiles().filter(p=>!p.destroyed).map(p=>{const {hitTargets,target,...rest}=p;return {...clean(rest),hitIndices:[...hitTargets].map(e=>enemies.indexOf(e)).filter(i=>i>=0),hitCount:hitTargets.size};});
    return {version:20,runId:this.runId,combatScaleVersion:COMBAT_SCALE_VERSION,savedAt:Date.now(),width:this.width,height:this.height,state:{...this.state,duration:null,remainingTime:null},player:clean(this.player),enemies:clean(enemies),projectiles,weapons:clean(this.weaponManager.weapons),gold:this.gold,damageStats:{...this.damageStats},bonusGold:this.bonusGold,economyVersion:2,openingPlanApplied:!!this.openingPlanApplied,shopLevels:{...this.shopLevels},units:clean(this.fleet.units),storage:clean(this.fleet.storage),rainbow:this.fleet.rainbow,betaMode:this.betaMode,legacySlots:this.legacySlots,betaUsed:this.betaUsed,betaDisabled:[...this.betaDisabled],shieldHintSeen:!!this.shieldHintSeen,captureCount:this.fleet.captureCount,autoMerge:this.fleet.autoMergeEnabled,autoFill:this.fleet.autoFillEnabled,autoUpgrades:[...this.autoUpgrades],autoAttackEnabled:this.autoAttackEnabled,bossPriority:this.bossPriority,v43:true,v44:true,v46:true,v49:true,v50:true,v52:true,statsPartial:this.statsPartial,bossBuffs:{...this.bossBuffs},bossReward:this.bossReward,hpAchievementFactor:this.hpAchievementFactor,spawnTimer:this.spawnTimer,nextBossTime:this.nextBossTime,bossSpawnCount:this.bossSpawnCount,revived:this.revived,unlockShown:this.unlockShown,nextRewardTime:this.nextRewardTime,rewardOptions:this.rewardOptions,damageBonus:this.damageBonus,bossKills:this.bossKills,relicVersion:2,revivePowerVersion:2,recruitQueue:[...this.recruitQueue],trialStatus:{...this.trialStatus},trialEnd:this.trialEnd,autoTrial:this.autoTrial,aimAngle:this.aimAngle,speed:this.speed,lifeSetVersion:LIFE_SET_VERSION,lifeClaims:[...this.lifeClaims],lives:this.lives,livesEarned:this.livesEarned,livesUsed:this.livesUsed,firstBossDefeated:this.firstBossDefeated,recruitUnlockedAt:this.recruitUnlockedAt,totalGold:this.totalGold,collection:[...this.collection]};
  }
  restore(s){
    if(s?.version!==20||s.state?.gameOver||!Array.isArray(s.enemies)||!Array.isArray(s.units)||s.units.length>6)throw Error('저장 기록을 불러올 수 없습니다.');
    const dx=(this.width-s.width)/2,dy=(this.height-s.height)/2;
    this.runId=s.runId||('legacy-'+String(s.savedAt));Object.assign(this.state,s.state,{duration:Infinity,remainingTime:Infinity,paused:false,status:'PLAYING',gameOver:false});
    Object.assign(this.player,s.player,{x:this.width/2,y:this.height/2});this.player.maxHp*=this.hpAchievementFactor/(s.hpAchievementFactor||1);this.player.hp*=this.hpAchievementFactor/(s.hpAchievementFactor||1);
    this.enemies=s.enemies.map(o=>{const e=Object.assign(new Enemy(o.x,o.y,o.type),o);e.x+=dx;e.y+=dy;if(e.isComet)e.arenaWidth=this.width;return e;});
    this.weaponManager.weapons=s.weapons;this.weaponManager.weapons.laser.range=Math.hypot(this.width,this.height)+100;
    this.weaponManager.projectiles=s.projectiles.map(o=>{const p=Object.assign(new Projectile({...o,target:{x:o.x+o.dx,y:o.y+o.dy}}),o);p.x+=dx;p.y+=dy;p.hitTargets=new Set(o.hitIndices.map(i=>this.enemies[i]).filter(Boolean));while(p.hitTargets.size<o.hitCount)p.hitTargets.add({});return p;});
    this.lifeClaims=new Set((s.lifeClaims||[]).filter(id=>s.v46||!id.startsWith('shape:')));this.lives=Math.max(0,Math.floor(Number(s.lives)||0));this.livesUsed=Math.max(0,Math.floor(Number(s.livesUsed)||0));this.livesEarned=Math.max(this.lives+this.livesUsed,Math.floor(Number(s.livesEarned)||0));this.livesUsed=Math.min(MAX_TRIAL_LIVES,this.livesUsed);this.lives=Math.min(MAX_TRIAL_LIVES-this.livesUsed,this.lives);this.livesEarned=this.lives+this.livesUsed;this.trialStatus=s.relicVersion?{...(s.trialStatus||{})}:Object.fromEntries(TRIALS.slice(0,this.livesEarned).map(t=>[t.id,'won']));this.trialEnd=Number(s.trialEnd)||0;this.autoTrial=!!s.autoTrial;this.aimAngle=Number.isFinite(s.aimAngle)?s.aimAngle:-Math.PI/2;
    this.gold=(s.gold||0)/(s.economyVersion===2?1:10);this.damageStats=s.damageStats||{};thithis.openingPlanApplied=!!s.openingPlanApplied;s.statsPartial=!s.v52||!!s.statsPartial;this.bonusGold=s.bonusGold||0;this.shopLevels={regen:s.shopLevels?.fleetDamage||0,goldRate:0,crit:0,critDamage:0,...s.shopLevels};delete this.shopLevels.fleetDamage;this.bossBuffs=normalizeBossBuffs(s.bossBuffs);this.bossReward=s.bossReward?rollBossReward(s.bossReward.color,Math.random,this.bossBuffs,s.bossReward.options):null;this.betaUsed=this.betaMode||!!s.betaUsed;this.betaDisabled=new Set(s.betaDisabled||[]);this.shieldHintSeen=!!s.shieldHintSeen;this.fleet.rainbow=0;this.fleet.units=[...s.units,...(s.storage||[]).filter(Boolean)].filter(u=>COLORS[u.colorId]&&SHAPES[u.shape]).map(u=>({...u,level:Math.min(10,Math.max(1,u.level||1)),xp:Math.max(0,Number(u.xp)||0)}));this.fleet.storage=[];this.fleet.storageSelected=-1;this.fleet.captureCount=s.captureCount;this.fleet.autoMergeEnabled=false;this.fleet.autoFillEnabled=false;this.autoUpgrades=new Set((s.autoUpgrades||[]).map(id=>id==='fleetDamage'?'regen':id));this.autoAttackEnabled=true;this.bossPriority=!!s.bossPriority;const excess=Math.max(0,(this.shopLevels.piercing||0)-5);this.shopLevels.piercing=Math.min(5,this.shopLevels.piercing||0);this.weaponManager.weapons.laser.piercing=Math.max(0,this.weaponManager.weapons.laser.piercing-excess);this.weaponManager.weapons.laser.cooldown=upgradeCooldown(this.shopLevels.attackSpeed);this.spawnTimer=s.spawnTimer;this.nextBossTime=Number.isFinite(s.nextBossTime)?s.nextBossTime:FIRST_BOSS_TIME;this.bossSpawnCount=s.bossSpawnCount;this.revived=s.revived;this.firstBossDefeated=s.firstBossDefeated??((s.bossKills||0)>0);this.legacySlots=s.v44?Math.min(6,Math.max(0,s.legacySlots||0)):Math.min(6,Math.max(s.units.length,...s.units.map(u=>(u.slot??-1)+1)));if(!s.v50&&s.recruitUnlockedAt!=null)this.legacySlots=Math.max(this.legacySlots,[4,6,8,10,12,14].filter(n=>(s.bossKills||0)>=n).length);this.recruitUnlockedAt=this.betaMode?0:(this.totalUpgradeLevel>=RECRUIT_UPGRADE_LEVEL||s.recruitUnlockedAt!=null||this.legacySlots>0?(s.recruitUnlockedAt??this.state.elapsedTime):null);this.unlockShown=Boolean(this.recruitmentUnlocked);this.unlockNotice=false;this.nextRewardTime=s.nextRewardTime;this.rewardOptions=this.bossReward?.options?.length?this.bossReward.options:null;if(!this.rewardOptions)this.bossReward=null;this.damageBonus=s.damageBonus;this.bossKills=Math.max(0,Number(s.bossKills)||0);this.legacySlots=Math.max(this.legacySlots,new Set(this.fleet.units.filter(u=>SLOT_COLORS.includes(u.colorId)).map(u=>u.colorId)).size);if(this.legacySlots)this.recruitUnlockedAt??=this.state.elapsedTime;this.fleet.ensureSlots();this.fleet.units=this.fleet.units.filter(u=>u.slot<this.slotCapacity);this.totalGold=(s.totalGold||0)/(s.economyVersion===2?1:10);this.collection=new Set(s.collection||[]);for(const u of this.fleet.units)this.collection.add(u.colorId+':'+u.shape);awardRelics(this);
    this.setRecruitQueue([]);
    this.setSpeed(s.speed||1);
    // Discard only transient shots with obsolete damage scaling; retain saved progression.
    if(s.revivePowerVersion!==2)this.weaponManager.projectiles=[];
    // Migrate old combat values without deleting saved fleets, gold, score or progression.
    if(s.combatScaleVersion!==COMBAT_SCALE_VERSION){
      const oldBase=Math.max(1,Number(this.weaponManager.weapons.laser.damage)||20);
      const newBase=coreBaseDamage(this.shopLevels.damage);
      for(const enemy of this.enemies){
        if(enemy.isComet)continue;
        const ratio=Math.max(0,Math.min(1,enemy.hp/Math.max(1,enemy.maxHp)));
        const max=enemy.isBoss||enemy.type==='boss'?Math.round(bossHealth(enemy.stage||Math.max(1,this.bossSpawnCount))*(enemy.colorId==='yellow'?1.5:1)):enemyHealth(enemy.type,this.state.elapsedTime,this.recruitUnlockedAt);
        enemy.maxHp=max;enemy.hp=Math.max(1,Math.min(max,Math.ceil(max*ratio)));
        delete enemy.lastDamage;delete enemy.hitAt;
      }
      for(const p of this.weaponManager.projectiles)p.damage=p.fleetHit?p.damage/12:Math.max(1,p.damage*newBase/oldBase);
      this.weaponManager.weapons.laser.damage=newBase;
    }
  }
  chooseReward(id){if(!this.bossReward||!this.rewardOptions?.includes(id))return false;const before=this.hpBuffFactor,oldDamage=1+this.bossBuffs.damage;this.bossBuffs=applyBossBuff(this.bossBuffs,id,this.bossReward.multiplier);if(id==='damage'){const ratio=(1+this.bossBuffs.damage)/oldDamage;for(const p of this.weaponManager.getProjectiles())p.damage*=ratio;this.damageEffects=[];for(const v of this.enemies){delete v.lastDamage;delete v.hitAt;}}if(id==='hp'){const ratio=this.hpBuffFactor/before;this.player.maxHp*=ratio;this.player.hp=Math.min(this.player.maxHp,this.player.hp*ratio);}this.bossReward=null;this.rewardOptions=null;return true;}
  resize(width,height) {
    if(width===this.width&&height===this.height)return;
    const dx=(width-this.width)/2,dy=(height-this.height)/2;
    const move=o=>{if(Number.isFinite(o.x))o.x+=dx;if(Number.isFinite(o.y))o.y+=dy;if(Number.isFinite(o.tx))o.tx+=dx;if(Number.isFinite(o.ty))o.ty+=dy;};
    for(const list of [this.enemies,this.fleet.units,this.fleet.effects,this.fleet.healEffects,this.fleet.recruitEffects,this.goldEffects,this.weaponManager.getProjectiles()])for(const o of list)move(o);
    for(const enemy of this.enemies)if(enemy.isComet)enemy.arenaWidth=width;
    this.width=width;this.height=height;this.canvas.width=width;this.canvas.height=height;
    this.player.x=width/2;this.player.y=height/2;
    this.weaponManager.weapons.laser.range=Math.hypot(width,height)+100;
  }

  initAudio() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      this.audioContext = this.audioContext || new AudioContextClass();
      if (this.audioContext.state === "suspended") this.audioContext.resume().catch(() => {});
      this.audioEnabled = true;
    } catch { this.audioEnabled = false; }
  }

  playTone(frequency, duration = 0.07, type = "sine", volume = 0.025, endFrequency = null) {
    if (!this.audioEnabled || !this.audioContext || this.effectVolume<=0) return;
    volume=Math.max(.0001,volume*this.effectVolume);
    try {
      const now = this.audioContext.currentTime;
      const oscillator = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), now + duration);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(this.audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.01);
    } catch { /* Audio is optional; never interrupt gameplay. */ }
  }

  playLightningSound() {
    this.playTone(900, 0.09, "sawtooth", 0.035, 180);
    this.playTone(1450, 0.055, "square", 0.018, 420);
  }

  startBackgroundMusic() {
    if(!this.audioEnabled||!this.audioContext||this.spaceMusic||this.musicMuted)return;
    try{this.spaceMusic=new SpaceMusic(this.audioContext,()=>({chapter:chapterNumber(this.bossKills),boss:this.enemies.some(v=>v.alive&&v.isBoss),revives:this.livesUsed}),this.musicVolume);this.spaceMusic.start();}catch{this.spaceMusic?.stop();this.spaceMusic=null;}
  }
  stopBackgroundMusic(){this.spaceMusic?.stop();this.spaceMusic=null;}
  setAudioVolume(kind,value){const v=Math.max(0,Math.min(1,Number(value)||0));if(kind==='music'){this.musicVolume=v;this.spaceMusic?.setVolume(v);}else if(kind==='effects')this.effectVolume=v;}

  start() {
    if (this.running) return;

    this.initAudio();
    this.startBackgroundMusic();
    this.running = true;
    this.state.start();

    this.lastTime = performance.now();
    this.render();
    this.animationId = requestAnimationFrame(this.loop);
  }

  setMusicMuted(muted) {
    this.musicMuted = muted;
    if (muted) this.stopBackgroundMusic();
    else if (this.running) {
      this.initAudio();
      this.startBackgroundMusic();
    }
  }

  revive() {
    // Trial cores are the only revival route; used automatically on lethal damage.
    if (this.running || !this.state.gameOver || this.revived || this.lives<=0 || !this.useLife()) return false;
    this.revived = true;
    // Preserve score, gold, stage, upgrades and existing enemies.
    const remaining = Math.max(0, this.state.duration - this.state.elapsedTime);
    if (remaining <= 0) this.state.duration = this.state.elapsedTime + 30;
    this.state.remainingTime = this.state.duration - this.state.elapsedTime;
    this.player.alive = true;
    this.player.hp = this.player.maxHp;
    this.player.invulnerableTime = REVIVE_INVULNERABILITY;
    this.revivePulse=this.state.elapsedTime;clearRevivalEnemies(this);
    this.start();
    return true;
  }

  handleKeyDown(event) {
    const key = event.key.toLowerCase();
    this.keys[key] = true;

    if (
      ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]
        .includes(key)
    ) {
      event.preventDefault();
    }
  }

  handleKeyUp(event) {
    this.keys[event.key.toLowerCase()] = false;
  }

  setMobileInput(x, y) {
    this.mobileInput = { x, y };
  }

  update(deltaTime) {
    if (this.state.gameOver || this.state.paused) return;

    this.state.update(deltaTime);
    const income=this.goldRate*deltaTime;this.gold+=income;this.totalGold+=income;this.bonusGold+=Math.max(0,income-(this.shopLevels.goldRate||0)/10*deltaTime);

    if (this.state.gameOver) return;

    if(!this.recruitmentUnlocked&&(this.betaMode||this.totalUpgradeLevel>=RECRUIT_UPGRADE_LEVEL)){this.recruitUnlockedAt=this.state.elapsedTime;this.unlockShown=true;}
    if(this.autoUpgradeUnlocked&&this.autoUpgrades.size){this.autoUpgradeTimer+=deltaTime;if(this.autoUpgradeTimer>=.15){this.autoUpgradeTimer=0;const item=this.getShop().filter(v=>this.autoUpgrades.has(v.id)&&!v.locked&&!v.capped&&this.gold>=v.cost).sort((a,b)=>a.cost-b.cost)[0];if(item)this.buyUpgrade(item.id);}}
    this.updateTrials();
    if(this.autoTrial){const t=TRIALS.find(v=>!this.trialStatus[v.id]&&this.state.elapsedTime>=v.deadline-1&&this.state.elapsedTime<v.deadline);if(t)this.startTrial(t.id);}
    this.player.updateStatusEffects(deltaTime);
    if(this.healRate>0)this.player.heal(this.healRate*deltaTime);
    this.ensureFirstRecruit();awardRelics(this);

    // Hard-lock the turret to the exact arena center every frame.
    this.player.x = this.width / 2;
    this.player.y = this.height / 2;

    if (this.state.elapsedTime >= this.nextBossTime && !this.enemies.some(v=>v.alive&&v.isBoss&&!v.trialId)) {
      this.spawnBoss();
      
    }

    this.spawnTimer += deltaTime;
    const spawnInterval = tunedEnemyInterval(this.state.elapsedTime,this.recruitUnlockedAt,this.config.enemySpawnInterval,this.enemies.some(v=>v.alive&&v.isBoss));

    if (this.spawnTimer >= spawnInterval) {
      this.spawnTimer -= spawnInterval;
      this.spawnEnemy();
    }

    this.enemies.forEach((enemy) => {
      if(enemy.isBoss){
        if(enemy.colorId==='green')enemy.hp=Math.min(enemy.maxHp,enemy.hp+enemy.maxHp*(enemy.trialId ? .012 : .003)*deltaTime);
        if(enemy.colorId==='purple'){enemy.summonTimer=(enemy.summonTimer||0)+deltaTime;if(enemy.summonTimer>=(enemy.trialId?4:8)){enemy.summonTimer=0;if(Math.random()<.5)this.spawnEnemy();}}
      }
      enemy.update(deltaTime, this.player,this.speed,this.relicEffects.slow);
    });

    // Prevent any gameplay effect from displacing the stationary player.
    this.player.x = this.width / 2;
    this.player.y = this.height / 2;

    this.enemies = this.enemies.filter(
      (enemy) => enemy.alive
    );

    this.goldEffects = this.goldEffects.filter(e => this.state.elapsedTime - e.time < 1.0);
    this.damageEffects=this.damageEffects.filter(e=>this.state.elapsedTime-e.time<.65);

    this.autoAttack(deltaTime);

    this.weaponManager.update(deltaTime, {
      player: this.player,
      enemies: this.enemies.filter(enemy=>!enemy.isComet),
      width: this.width,
      height: this.height,
    });
    this.fleet.update(deltaTime);

    this.checkProjectileCollisions();
    if(this.recruitmentUnlocked){const signature=this.fleet.units.map(u=>u.colorId+':'+u.shape+':'+u.level).join('|')+'#'+this.collection.size;if(signature!==this.lifeSetSignature){this.lifeSetSignature=signature;awardRelics(this);}}
    if(!this.state.paused)this.checkPlayerCollisions();

  }

  spawnBoss() {
    const boss = new Enemy(this.width / 2, -60, "boss");
    const stage = Math.max(1,this.bossSpawnCount+1);
    const openingBossScale = bossScale(stage,this.recruitmentUnlocked);
    boss.stage=stage;boss.threatTier=threatTier(this.state.elapsedTime);
    boss.maxHp = bossHealth(stage);
    boss.hp = boss.maxHp;
    boss.speed = Math.min(95,(38 + stage * 4) * .8);
    boss.radius = 52;
    boss.damage = (25 + stage * 4.5)*openingBossScale;
    boss.score = 2500;
    boss.xp = 60;
    boss.colorId = BOSS_COLOR_ORDER[this.bossSpawnCount % BOSS_COLOR_ORDER.length];
    boss.color = BOSS_COLORS[boss.colorId].hex;
    this.bossSpawnCount += 1;this.nextBossTime=this.state.elapsedTime+BOSS_INTERVAL;
    boss.isBoss = true;
    if(boss.colorId==='indigo'){boss.maxHp=Math.round(boss.maxHp*1.25);boss.hp=boss.maxHp;}if(boss.colorId==='red')boss.damage*=1.35;if(boss.colorId==='orange')boss.speed=Math.min(120,boss.speed*1.45);if(boss.colorId==='yellow'){boss.maxHp=Math.round(boss.maxHp*1.5);boss.hp=boss.maxHp;}
    this.enemies.push(boss);
  }

  ensureFirstRecruit(){
    if(!this.recruitmentUnlocked||!this.unlockShown||this.fleet.captureCount>0||this.fleet.units.length||this.state.gameOver)return;
    const t=this.state.elapsedTime;
    if(t<this.nextRecruitTutorialTime||this.enemies.some(v=>v.alive&&v.recruitTutorial))return;
    if(this.gold<this.fleet.cost)return;
    // A visible, ordinary-priced starter recruit, briefly protected to allow a deliberate tap.
    const x=this.width*.72,y=this.height*.24;
    const v=new Enemy(x,y,'normal',t,false);
    const colorId=SLOT_COLORS[Math.floor(Math.random()*SLOT_COLORS.length)];
    Object.assign(v,{shape:'triangle',colorId,color:COLORS[colorId].hex,capturable:true,radius:32,hp:12,maxHp:12,speed:20,damage:5,recruitTutorial:true,recruitShield:5});
    if(!reserveEnemy(this,v))this.playTone(1047,.16,'sine',.13,1568);this.enemies.push(v);this.nextRecruitTutorialTime=t+16;
  }

  spawnEnemy() {
    const side = Math.floor(Math.random() * 4);

    let x;
    let y;

    if (side === 0) {
      x = Math.random() * this.width;
      y = -30;
    } else if (side === 1) {
      x = this.width + 30;
      y = Math.random() * this.height;
    } else if (side === 2) {
      x = Math.random() * this.width;
      y = this.height + 30;
    } else {
      x = -30;
      y = Math.random() * this.height;
    }

    const roll = Math.random();

    let type = "normal";

    const ch=chapterNumber(this.bossKills),tank=[.15,.28,.1,.35][(ch-1)%4],fast=[.4,.43,.7,.55][(ch-1)%4];
    if (roll < tank && this.state.elapsedTime>=30) {
      type = "tank";
    } else if (roll < fast) {
      type = "fast";
    }

    const enemy = new Enemy(x, y, type,this.state.elapsedTime,this.recruitmentUnlocked,this.betaMode);if(enemy.capturable&&enemy.colorId!=='rainbow'){if(this.slotCapacity>0){enemy.colorId=SLOT_COLORS[Math.floor(Math.random()*SLOT_COLORS.length)];enemy.color=COLORS[enemy.colorId].hex;}else{enemy.colorId='white';enemy.shape='circle';enemy.color='#f5f7ff';enemy.capturable=false;}}
    if(enemy.colorId==='rainbow'&&!this.hasFeature('evolution')){enemy.colorId='white';enemy.shape='circle';enemy.color='#f5f7ff';enemy.capturable=false;}
    if(enemy.colorId==='rainbow'){
      enemy.isComet=true;enemy.shape='circle';enemy.radius=28;
      const direction=Math.random()<.5?1:-1;
      const startY=this.height*(.15+Math.random()*.7),endY=this.height*(.15+Math.random()*.7);
      enemy.x=direction>0?-enemy.radius:this.width+enemy.radius;enemy.y=startY;
      enemy.arenaWidth=this.width;enemy.vx=direction*720;enemy.vy=(endY-startY)*720/(this.width+2*enemy.radius);
      this.enemies.push(enemy);return;
    }
    const {speed:speedMultiplier,damage:damageMultiplier}=enemyScales(this.state.elapsedTime,this.recruitUnlockedAt);
    enemy.threatTier=threatTier(this.state.elapsedTime);
    enemy.maxHp = enemyHealth(type,this.state.elapsedTime,this.recruitUnlockedAt)*(enemy.capturable?4:1);
    enemy.hp = enemy.maxHp;
    enemy.speed *= speedMultiplier;
    enemy.damage = Math.round(enemy.damage * damageMultiplier);
    if(type==='tank'&&enemy.colorId==='white'&&this.state.elapsedTime>=90&&Math.random()<.35){enemy.trialArmor=5+Math.floor(this.state.elapsedTime/60);this.shieldEncountered=true;}
    reserveEnemy(this,enemy);this.enemies.push(enemy);
  }

  autoAttack(deltaTime) {
    const weapon = this.weaponManager.weapons.laser;
    if (!weapon||(!this.autoAim&&!this.manualAim)) return;

    const nearestEnemy = this.autoAim&&!this.manualAim?this.findNearestEnemy():null;
    const laserTarget = nearestEnemy||{x:this.player.x+Math.cos(this.aimAngle)*100,y:this.player.y+Math.sin(this.aimAngle)*100};

    if(weapon.cooldownRemaining>0)return;const stats=this.coreCombatStats,damage=stats.damage*(Math.random()<stats.crit?stats.critDamage:1);
    const fired=this.weaponManager.fireWeapon("laser", this.player, laserTarget,damage);
    if (fired) {
      weapon.cooldownRemaining=1/stats.attackSpeed;
      this.playTone(520, 0.045, "triangle", 0.012, 300);
    }
  }

  findNearestEnemy() {
    let nearest = null;
    let nearestDistance = Infinity;

    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy.isComet || enemy.recruitShield>0) continue;

      const distance = Math.hypot(
        enemy.x - this.player.x,
        enemy.y - this.player.y
      );

      if (this.bossPriority&&nearest?.isBoss&&!enemy.isBoss)continue;
      if ((this.bossPriority&&enemy.isBoss&&!nearest?.isBoss)||distance < nearestDistance) {
        nearest = enemy;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  relicChain(target,damage){const ratio=this.relicEffects.chain;if(!ratio)return;const nearby=this.enemies.filter(v=>v!==target&&v.alive&&!v.isComet&&!(v.recruitShield>0)&&Math.hypot(v.x-target.x,v.y-target.y)<=260).sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y)).slice(0,2);for(const v of nearby){const hp=v.hp,armor=v.trialArmor||0;v.takeDamage(damage*ratio);this.recordDamage(v,hp,armor,'보라 유물');this.fleet.pushEffect({kind:'chain',x:target.x,y:target.y,tx:v.x,ty:v.y,color:'#be83ff',duration:.22});if(!v.alive)this.awardEnemy(v);}}
  checkProjectileCollisions() {
    const projectiles = this.weaponManager.getProjectiles();

    for (const projectile of projectiles) {
      for (const enemy of this.enemies) {
        if(projectile.destroyed)break;
        if (!enemy.alive || enemy.isComet || enemy.recruitShield>0) continue;

        if(projectile.fleetHit && projectile.canHit(enemy))this.fleet.applyHitEffect(projectile.fleetHit.colorId,projectile.fleetHit.power,enemy);
        const hpBefore=enemy.hp,armorBefore=enemy.trialArmor||0;
        if (projectile.hit(enemy)) {
          this.recordDamage(enemy,hpBefore,armorBefore,projectile.fleetHit?'부하(이전 탄환)':'본체');
          this.relicChain(enemy,projectile.damage);
          if(projectile.fleetHit)this.fleet.chainAttack(projectile.fleetHit.colorId,projectile.fleetHit.power,enemy,projectile.damage);
          if (!enemy.alive && !enemy.rewardGiven) {
            this.awardEnemy(enemy);
          }
        }
      }
    }

    this.enemies = this.enemies.filter(
      (enemy) => enemy.alive
    );
  }

  defeatEnemy(enemy) {
    if (!enemy.alive || enemy.rewardGiven) return;
    enemy.alive = false;
    this.awardEnemy(enemy);
  }

  awardEnemy(enemy) {
    if (enemy.isComet || enemy.rewardGiven || this.state.gameOver) return;
    enemy.rewardGiven = true;
    const reward = enemy.getReward();

    this.state.addKill(reward.score);
    this.state.addExperience(reward.xp);this.fleet.grantCombatXp(enemy.isBoss?25:enemy.type==='tank'?3:1);if(enemy.trialId&&this.trialStatus[enemy.trialId]==='active'){this.trialStatus[enemy.trialId]='won';if(this.livesEarned<MAX_TRIAL_LIVES){this.lives++;this.livesEarned++;}}else if(enemy.isBoss&&!enemy.trialId){this.bossKills++;this.firstBossDefeated=true;if(!this.recruitmentUnlocked&&this.totalUpgradeLevel>=RECRUIT_UPGRADE_LEVEL){this.recruitUnlockedAt=this.state.elapsedTime;this.unlockShown=true;}if(!this.betaMode&&[7,9,11,13,15,17].includes(this.bossKills))this.playTone(880,.16,'sine',.045,1320);this.bossReward=rollBossReward(enemy.colorId,Math.random,this.bossBuffs);this.rewardOptions=this.bossReward.options.length?this.bossReward.options:null;if(this.rewardOptions){this.planning=false;this.pause();}else this.bossReward=null;}awardRelics(this);
    const baseGold=({normal:1,fast:1,tank:3,boss:50}[enemy.type]??1)*(enemy.isBoss&&enemy.colorId==='yellow'?1.5:1);
    const amount=baseGold*(1+this.fleet.bonuses.gold)*this.relicEffects.gold;this.bonusGold+=amount-baseGold;
    this.gold += amount;this.totalGold+=amount;
    this.goldEffects.push({ x: enemy.x, y: enemy.y, amount, time: this.state.elapsedTime });
  }

  getShop() {
    const w = this.weaponManager.weapons.laser;
    const definitions = [
      { id: "damage", name: "기본공격력", icon: "⚔", base: 2, max: 25, value: damageLabel(this.coreCombatStats.damage), next: damageLabel(coreHitDamage(coreBaseDamage(this.shopLevels.damage+1),this.state.level,this.damageBonus*this.relicEffects.damage,this.lifeMultiplier)*(1+this.fleet.bonuses.damage)) },
      { id: "attackSpeed", name: "공격속도", icon: "⚡", base: 3, max: 12, value: this.coreCombatStats.attackSpeed.toFixed(2), next: (this.coreCombatStats.attackSpeed*w.cooldown/upgradeCooldown(this.shopLevels.attackSpeed+1)).toFixed(2) },
      {id:"critDamage",name:"치명타 피해",icon:"✦",base:5,max:20,value:`+${this.shopLevels.critDamage*10}%`,next:`+${(this.shopLevels.critDamage+1)*10}%`},
      {id:"crit",name:"치명타 확률",icon:"◎",base:5,max:10,value:`+${this.shopLevels.crit*2}%`,next:`+${(this.shopLevels.crit+1)*2}%`},
      { id: "piercing", name: "관통", icon: "➤", base: 20, max: 5, value: String(w.piercing), next: String(w.piercing + 1) },
      { id: "maxHp", name: "최대 체력", icon: "♥", base: 2, max: 20, value: String(this.player.maxHp), next: String(Math.round(this.player.maxHp + 20*this.hpAchievementFactor*this.hpBuffFactor)) },
      { id: "regen", name: "체력회복", icon: "✚", base: 5, max: Infinity, value: `${Number(this.healRate.toFixed(2))} HP/s`, next: `${Number((this.healRate+1).toFixed(2))} HP/s` },
      {id:'goldRate',name:'골드 생산',icon:'◆',base:5,max:25,value:`${Number(this.goldRate.toFixed(2))}/s`,next:`${Number((this.goldRate+.1*this.relicEffects.gold).toFixed(2))}/s`},
    ];
    return definitions.map(item => ({...item,max:UPGRADE_MAX[item.id],level:this.shopLevels[item.id],cost:upgradeCost(item.id,item.base,this.shopLevels[item.id]),capped:this.shopLevels[item.id]>=UPGRADE_MAX[item.id],auto:this.autoUpgrades.has(item.id),pulse:this.upgradeTimes[item.id]||0}));
  }

  buyUpgrade(id) {
    if (!this.running || this.state.gameOver || (this.state.paused&&!this.planning)) return false;
    const item = this.getShop().find(i => i.id === id);
    if (!item || item.locked || item.capped || this.gold < item.cost) return false;
    const w = this.weaponManager.weapons.laser;
    this.gold -= item.cost;
    this.shopLevels[id] += 1;
    if(!this.recruitmentUnlocked&&this.totalUpgradeLevel>=RECRUIT_UPGRADE_LEVEL){this.recruitUnlockedAt=this.state.elapsedTime;this.unlockShown=true;this.ensureFirstRecruit();}
    switch (id) {
      case "damage": w.damage = coreBaseDamage(this.shopLevels.damage); break;
      case "attackSpeed": w.cooldown = upgradeCooldown(this.shopLevels[id]); break;
      case "piercing": w.piercing += 1; break;
      case "maxHp": this.player.maxHp += 20*this.hpAchievementFactor*this.hpBuffFactor; this.player.heal(20*this.hpAchievementFactor*this.hpBuffFactor); break;
    }
    this.upgradeTimes[id]=(this.upgradeTimes[id]||0)+1;
    const max=this.shopLevels[id]>=item.max;if(max)this.autoUpgrades.delete(id);
    if(!this.lastUpgradeTone||this.state.elapsedTime-this.lastUpgradeTone>=.12||max){this.playTone(max?1047:740,max?.16:.07,'sine',.028,max?1568:980);this.lastUpgradeTone=this.state.elapsedTime;}
    return true;
  }

  checkPlayerCollisions() {
    for (const enemy of this.enemies) {
      if(enemy.isComet||enemy.recruitShield>0)continue;
      const distance = Math.hypot(
        enemy.x - this.player.x,
        enemy.y - this.player.y
      );

      if (
        distance <
        enemy.radius + this.player.radius
      ) {
        if (enemy.alive) {const before=this.player.hp;this.player.takeDamage(enemy.damage * (1 - 0));if(this.player.hp<before)this.lastHitTime=this.state.elapsedTime;}
      }
    }

    if (!this.player.alive && !this.useLife()) {
      this.state.end();
    }
  }

  render() {
    const ctx = this.ctx;

    ctx.clearRect(0, 0, this.width, this.height);

    const ch=chapterNumber(this.bossKills),palette=chapterPalette(ch);
    const bg=ctx.createRadialGradient(this.width*.6,this.height*.38,0,this.width*.5,this.height*.5,Math.max(this.width,this.height)*.75);bg.addColorStop(0,palette.glow);bg.addColorStop(1,palette.base);ctx.fillStyle=bg;ctx.fillRect(0,0,this.width,this.height);
    ctx.fillStyle=palette.star;for(let i=0;i<45;i++){const x=((i*137.51+ch*89)%997)/997*this.width,y=((i*251.37+ch*53)%991)/991*this.height;ctx.fillRect(x,y,2+(i%3),2+(i%3));}
    ctx.strokeStyle = palette.grid;

    for (let x = 0; x < this.width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }

    for (let y = 0; y < this.height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    this.fleet.positionUnits();drawBase(ctx,this);drawCore(ctx,this);
    const renderNow=performance.now();this.enemies.forEach((enemy) => { enemy.draw(ctx,renderNow); });

    ctx.save();
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd66b";
    for (const effect of this.goldEffects) {
      const age = this.state.elapsedTime - effect.time;
      ctx.globalAlpha = Math.max(0, 1 - age);
      ctx.fillText(`+${Number(effect.amount.toFixed(1))}`, effect.x, effect.y - 22 - age * 45);
    }
    ctx.restore();
    this.fleet.draw(ctx);
    this.drawProjectiles(ctx);
    const pulseAge=this.state.elapsedTime-this.revivePulse;if(pulseAge>=0&&pulseAge<.7){ctx.save();ctx.globalAlpha=1-pulseAge/.7;ctx.strokeStyle='#e1c6ff';ctx.shadowColor='#ac79ff';ctx.shadowBlur=22;ctx.lineWidth=9;ctx.beginPath();ctx.arc(this.player.x,this.player.y,55+Math.hypot(this.width,this.height)*pulseAge/.7,0,Math.PI*2);ctx.stroke();ctx.restore();}
    ctx.save();ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineJoin="round";ctx.strokeStyle="#07101e";ctx.lineWidth=4;    for(const f of this.damageEffects.slice(-32)){const age=this.state.elapsedTime-f.time;if(!f.amount)continue;ctx.globalAlpha=Math.max(0,1-age/.65);ctx.fillStyle=f.boss?"#ffd78d":"#a9e9ff";ctx.font="bold "+(f.boss?28:20)+"px sans-serif";const y=f.y-25-age*45;const label="-"+damageLabel(f.amount);ctx.strokeText(label,f.x,y);ctx.fillText(label,f.x,y);}ctx.restore();
  }

  drawProjectiles(ctx) {
    this.weaponManager.getProjectiles().forEach((projectile) => {
      ctx.save();
      ctx.fillStyle = projectile.color;
      ctx.shadowColor = projectile.homing ? "#b9fbff" : projectile.color;
      ctx.shadowBlur = projectile.homing ? 13 : 8;
      ctx.beginPath();
      const tier=coreVisualTier(this.shopLevels,this.state.level,this.livesUsed);const body=!projectile.fleetHit;const r=projectile.radius*(body?1+tier*.12:1);if(body&&tier>0){ctx.strokeStyle=this.livesUsed>0?"#c49aff":"#7ee6ff";ctx.lineWidth=2+tier*.6;ctx.globalAlpha=.65;ctx.beginPath();ctx.moveTo(projectile.x-projectile.dx*(12+tier*8),projectile.y-projectile.dy*(12+tier*8));ctx.lineTo(projectile.x,projectile.y);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle=this.livesUsed>0?"#e5ceff":projectile.color;}
      ctx.beginPath();ctx.arc(projectile.x, projectile.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  loop(timestamp) {
    if (!this.running) return;

    const deltaTime = Math.min(
      (timestamp - this.lastTime) / 1000,
      0.05
    );

    this.lastTime = timestamp;

    if(!this.state.paused)advanceFrame(this,deltaTime);this.render();

    if (this.state.gameOver) {
      this.running = false;
      this.animationId = null;
      this.stopBackgroundMusic();
      return;
    }

    if (this.running) {
      this.animationId = requestAnimationFrame(this.loop);
    }
  }

  pause() {
    this.state.pause();
  }

  resume() {
    this.state.resume();
  }

  destroy() {
    this.running = false;
    this.stopBackgroundMusic();
    if (this.audioContext && this.audioContext.state !== "closed") {
      this.audioContext.close().catch(() => {});
    }
    this.audioContext = null;
    this.audioEnabled = false;

    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }

    window.removeEventListener(
      "keydown",
      this.handleKeyDown
    );

    window.removeEventListener(
      "keyup",
      this.handleKeyUp
    );
  }
}
