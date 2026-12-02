import {RELICS,SET_COLORS,SET_SHAPES} from './runProgress.js';
const colors=['빨강','주황','노랑','초록','파랑','보라'],shapes=['삼각형','사각형','오각형','육각형'];
export const STAT_NAMES={damage:'공격력',speed:'공격속도',hp:'최대 체력',gold:'골드 획득량',fleet:'부하 공격력',crit:'치명타 확률',critDamage:'치명타 피해'};
const stats=['damage','crit','gold','hp','speed','fleet','critDamage'];
const distinct=units=>new Set(units.map(u=>u.colorId)).size;
const rank=u=>SET_SHAPES.indexOf(u.shape);
const make=(id,name,description,stat,amount,check)=>({id,name,description,stat,amount,check});
export const ACHIEVEMENTS=[
...RELICS.map((r,i)=>make('relic:'+r.id,r.name+'의 주인',r.name+' 유물 획득',stats[i%stats.length],i===6?.03:.01,e=>e.lifeClaims.has(r.id))),
...SET_COLORS.map((color,i)=>make('hex:'+color,colors[i]+' 정예',colors[i]+' 육각형 부하를 직접 영입','fleet',.01,e=>e.fleet.units.some(u=>u.colorId===color&&u.shape==='hexagon'))),
...SET_COLORS.map((color,i)=>make('max:'+color,colors[i]+' 마스터',colors[i]+' 육각형 부하를 Lv.10까지 강화',stats[i],.02,e=>e.fleet.units.some(u=>u.colorId===color&&u.shape==='hexagon'&&u.level>=10))),
...SET_SHAPES.map((shape,i)=>make('fleet:'+shape,shapes[i]+' 함대','6개 슬롯에 '+shapes[i]+' 이상 부하를 동시에 배치'+(i===0?' (모든 도형 가능)':i===1?' (사각·오각·육각)':i===2?' (오각·육각)':' (전부 육각형)'),stats[i],.02,e=>distinct(e.fleet.units)===6&&e.fleet.units.every(u=>rank(u)>=i))),
make('fleet:mixed','다채로운 함대','부하 6기를 동시에 배치하고 삼각·사각·오각·육각 중 3종 이상 포함','speed',.01,e=>distinct(e.fleet.units)===6&&new Set(e.fleet.units.map(u=>u.shape)).size>=3),
make('fleet:elite','최정예 함대','육각형 부하 6기를 동시에 배치하고 모두 Lv.10 달성','damage',.05,e=>distinct(e.fleet.units)===6&&e.fleet.units.every(u=>u.shape==='hexagon'&&u.level>=10)),
make('fleet:veteran','베테랑 함대','6개 슬롯의 부하를 모두 Lv.10으로 강화 (도형 무관)','hp',.03,e=>distinct(e.fleet.units)===6&&e.fleet.units.every(u=>u.level>=10))
];
export const ACHIEVEMENT_MAX=10;
export function achievementLevel(ids=[],levels={},id){return new Set(ids).has(id)?Math.min(ACHIEVEMENT_MAX,Math.max(1,Math.floor(Number(levels[id])||1))):0;}
export function achievementBonuses(ids=[],levels={}){const out=Object.fromEntries(Object.keys(STAT_NAMES).map(k=>[k,0]));for(const a of ACHIEVEMENTS)out[a.stat]+=a.amount*achievementLevel(ids,levels,a.id);return out;}
export function earnedAchievements(e,ids=[]){const old=new Set(ids);return e.betaUsed||e.betaMode?[]:ACHIEVEMENTS.filter(a=>!old.has(a.id)&&a.check(e));}
export const rewardText=(a,level=1)=>STAT_NAMES[a.stat]+' +'+Math.round(a.amount*level*100)+(a.stat==='crit'?'%p':'%');

export const upgradeAchievementCost=level=>level>=1&&level<ACHIEVEMENT_MAX?10*(level+1):null;
export function upgradeAchievement(profile,id){const a=ACHIEVEMENTS.find(a=>a.id===id),level=achievementLevel(profile.achievements||[],profile.achievementLevels||{},id),cost=upgradeAchievementCost(level),balance=Math.max(0,Math.floor(Number(profile.starShards)||0));if(!a||cost===null||balance<cost)return null;return {...profile,starShards:balance-cost,achievementLevels:{...(profile.achievementLevels||{}),[id]:level+1}};}
export function runShardReward({time=0,bossKills=0,relicCount=0,beta=false}={}){if(beta||time<60)return 0;return Math.floor(time/60)*2+Math.max(0,Math.floor(bossKills))*3+Math.max(0,Math.floor(relicCount))*5;}
export function rewardFinishedRun(profile,runId,amount){if(!runId||typeof runId!=='string')return profile;const old=profile.rewardedRuns||{},previous=Math.max(0,Number(old[runId])||0),total=Math.max(previous,Math.floor(Number(amount)||0));if(total<=previous)return profile;return {...profile,starShards:Math.max(0,Math.floor(Number(profile.starShards)||0))+total-previous,rewardedRuns:{...old,[runId]:total}};}
