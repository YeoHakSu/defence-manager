// Shared balance rules. Keep guide, simulation and UI in sync.
export const FIRST_BOSS_TIME=50, BOSS_INTERVAL=30, SYNERGY_LEVEL=15;
export const CAPTURE_BASE=5, CAPTURE_STEP=4, GOLD_BONUS_CAP=2, HEAL_HP_CAP=.04;
export const RANK_ATTACK={triangle:1,square:3.5,pentagon:11,hexagon:32};
export const RANK_SPECIAL={triangle:1,square:2.5,pentagon:5,hexagon:9};
export const MATERIAL_XP_VALUES={triangle:100,square:250,pentagon:600,hexagon:1500};
export function capturePrice(n){n=Math.max(0,Math.floor(n||0));return Math.ceil(CAPTURE_BASE+CAPTURE_STEP*n+.2*Math.max(0,n-10)**2);}
export function bodyDamageBonus(level){return Math.min(.35,Math.max(0,(level||1)-1)*.01);}
export function openingProgress(elapsed,unlockAt){return unlockAt==null?0:Math.max(0,Math.min(1,(elapsed-unlockAt)/90));}
export function enemyInterval(t,unlockAt,base=.4){const density=t<20?.55:t<40?.8:t<80?1:1.15;const normal=Math.max(.28,base*Math.pow(.88,Math.floor(t/15)))/density;const opening=1.02-.23*Math.min(1,t/100);return Math.max(normal,opening*(1-openingProgress(t,unlockAt)));}
export function enemyScales(t,unlockAt){const stage=t/15,b=openingProgress(t,unlockAt),after=unlockAt==null?0:Math.max(0,t-unlockAt);return {hp:1+Math.floor(Math.max(0,Math.min(t,60))/30)+Math.floor(after/30)+Math.floor(Math.pow(after/120,1.5)),speed:Math.min(2,.78+.22*b+stage*.033),damage:.54+.46*b+stage*.085};}
export function bossScale(stage,unlocked){return stage===1?.48:!unlocked?.65:1;}
export function specialValue(id,m){const bases={red:30,orange:25,yellow:25,green:1.2,blue:30,purple:50};const caps={red:150,orange:90,blue:80,purple:150};return Math.min(caps[id]??Infinity,(bases[id]||0)*m);}
export function goldBonus(raw){return Math.max(0,Math.min(GOLD_BONUS_CAP,raw));}
export function healBonus(raw,maxHp){return Math.max(0,Math.min(raw,Math.max(0,maxHp)*HEAL_HP_CAP));}

// Visual ranks are tied to elapsed simulation time, not frame rate or player speed.
export function threatTier(t){return Math.min(5,Math.max(0,Math.floor((t-60)/90)));}
export function lateThreat(t){return 1+Math.max(0,t-150)/480;}
export function coreVisualTier(upgrades,level,revives){return Math.min(5,Math.max(0,Math.floor(Object.values(upgrades||{}).reduce((a,b)=>a+b,0)/60)+Math.floor((level||1)/45)+Math.min(1,revives||0)));}
export function hpLabel(hp){const n=Math.max(0,Math.ceil(hp));if(n<1000)return String(n);for(const [v,s] of [[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']])if(n>=v)return (n/v).toFixed(n/v<10?1:0).replace(/\.0$/,'')+s;return String(n);}

export const COMBAT_SCALE_VERSION=1;
export const CORE_BASE_DAMAGE=1,CORE_DAMAGE_STEP=1,FLEET_BASE_DAMAGE=1;
export const ENEMY_BASE_HP=Object.freeze({normal:1,fast:1,tank:3,boss:25});
export function coreBaseDamage(upgrades=0){return CORE_BASE_DAMAGE+CORE_DAMAGE_STEP*Math.max(0,Math.floor(upgrades||0));}
// Round once before revival multiplication so each revival always doubles outgoing damage.
export function coreHitDamage(base,level=1,reward=1,life=1){return Math.max(1,base*(1+bodyDamageBonus(level))*reward)*life;}
export function enemyHealth(type,t,unlockAt){return Math.max(1,Math.round((ENEMY_BASE_HP[type]??1)*enemyScales(t,unlockAt).hp));}
export function bossHealth(stage){stage=Math.max(1,Math.floor(stage||1));return Math.round(50*Math.pow(1.5,stage-1));}
export function damageLabel(value){if(value>=1000)return hpLabel(value);return String(Number(Math.max(0,value).toFixed(2)));}

export const BOSSES_PER_CHAPTER=7;
export const BOSS_ORDER=Object.freeze(['red','orange','yellow','green','blue','indigo','purple']);
export const INDIGO_BOSS=Object.freeze({name:'남색',hex:'#6266dc'});
export function chapterNumber(kills){return 1+Math.floor(Math.max(0,kills||0)/BOSSES_PER_CHAPTER);}
export function chapterProgress(kills){return Math.max(0,kills||0)%BOSSES_PER_CHAPTER;}
export function chapterPalette(chapter){const hues=[220,280,164,18,326,195,48];const h=hues[(chapter-1)%hues.length];return {base:chapter===1?'#090f20':`hsl(${h},55%,8%)`,glow:`hsl(${h},63%,19%)`,grid:`hsla(${h},75%,66%,.13)`,star:`hsla(${h},80%,85%,.37)`};}

export function chapterLabel(n,locale='ko'){const labels={ko:'챕터 ',en:'Chapter ',es:'Capítulo ',fr:'Chapitre ',de:'Kapitel ',pt:'Capítulo '};return locale==='ja'||locale==='zh-CN'?'第'+n+'章':(labels[locale]||labels.en)+n;}

// V45: double normal spawn rate until the previous late-game maximum rate.
export const MIN_ENEMY_INTERVAL=.28/1.15;
export function tunedEnemyInterval(t,unlockAt,base=.4,bossAlive=false){return Math.max(MIN_ENEMY_INTERVAL,enemyInterval(t,unlockAt,base)/2)*(bossAlive?2:1);}
