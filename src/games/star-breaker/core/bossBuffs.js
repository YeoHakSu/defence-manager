export const BOSS_BUFFS=Object.freeze({damage:{name:'기본공격력',amount:.10},speed:{name:'공격속도',amount:.05},gold:{name:'골드 획득량',amount:.10},hp:{name:'최대 체력',amount:.10},crit:{name:'치명타 확률',amount:.02,cap:.2},critDamage:{name:'치명타 피해',amount:.10}});
export const MAX_BOSS_BUFF_LEVEL=99;
export function bossBuffCap(id){const b=BOSS_BUFFS[id];return b?Math.min(b.cap??Infinity,b.amount*MAX_BOSS_BUFF_LEVEL):0;}
export function bossBuffLevel(id,previous={}){const b=BOSS_BUFFS[id];return b?Math.min(MAX_BOSS_BUFF_LEVEL,Math.max(0,Math.round((previous[id]||0)/b.amount))):0;}
export function emptyBossBuffs(){return Object.fromEntries(Object.keys(BOSS_BUFFS).map(k=>[k,0]));}
export function normalizeBossBuffs(previous={}){return Object.fromEntries(Object.entries(BOSS_BUFFS).map(([id,b])=>[id,Math.min(bossBuffCap(id),Math.max(0,Number(previous[id])||0))]));}
export function bossBuffGain(id,multiplier=1,previous={}){const b=BOSS_BUFFS[id];if(!b)return 0;return Math.max(0,Math.min(b.amount*(multiplier===3?3:1),bossBuffCap(id)-(previous[id]||0)));}
export function rollBossReward(color,random=Math.random,previous={},preserve=[]){const multiplier=color==='purple'?3:1,pool=Object.keys(BOSS_BUFFS).filter(id=>bossBuffGain(id,multiplier,previous)>1e-9),options=[...new Set(preserve)].filter(id=>pool.includes(id)).slice(0,3);for(const id of options)pool.splice(pool.indexOf(id),1);while(options.length<3&&pool.length){options.push(pool.splice(Math.min(pool.length-1,Math.floor(random()*pool.length)),1)[0]);}return {options,multiplier,color};}
export function applyBossBuff(previous,id,multiplier=1){const gain=bossBuffGain(id,multiplier,previous);if(gain<=1e-9)return previous;return normalizeBossBuffs({...previous,[id]:(previous[id]||0)+gain});}
export function bossBuffLabel(id,multiplier=1,previous={}){const b=BOSS_BUFFS[id];return b?b.name+' +'+Math.round(bossBuffGain(id,multiplier,previous)*100)+(id==='crit'?'%p':'%'):'';}
