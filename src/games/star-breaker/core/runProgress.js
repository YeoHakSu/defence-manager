import {bossHealth,BOSS_INTERVAL,FIRST_BOSS_TIME,BOSS_ORDER} from './balance.js';
export const FREE_SPEEDS=Object.freeze([.5,1,2,3]);
export function allowedSpeed(value){return FREE_SPEEDS.includes(value)?value:1;}
export function advanceFrame(engine,dt){const speed=engine.availableSpeeds?allowedRunSpeed(engine.speed,engine.lifeClaims,engine.betaMode):allowedSpeed(engine.speed);const steps=Math.ceil(speed);for(let i=0;i<steps;i++){if(engine.state.paused||engine.state.gameOver||!engine.running)break;engine.update(dt*speed/steps);}}
export const lifeGoal=earned=>Math.ceil(100*Math.pow(1.6,Math.max(0,earned||0))-1e-9);
export const lifePower=used=>Math.pow(2,Math.max(0,used||0));
export const lifeChargeFor=type=>({normal:1,fast:2,tank:3,boss:25}[type]??1);
export function addLifeCharge(state,amount){state.lifeCharge+=Math.max(0,amount);while(state.lifeCharge>=lifeGoal(state.livesEarned)){state.lifeCharge-=lifeGoal(state.livesEarned);state.livesEarned++;state.lives++;}}
export function spendLife(state){if(state.lives<1)return false;state.lives--;state.livesUsed++;return true;}

export const REVIVE_INVULNERABILITY=10;
export const SET_COLORS=['red','orange','yellow','green','blue','purple'];
export const SET_SHAPES=['triangle','square','pentagon','hexagon'];
export const MAX_LIVES=10;
export const LIFE_SET_VERSION=2;
const req=(color=null,shape=null,minRank=0,level=0)=>({color,shape,minRank,level});
const repeat=(n,r)=>Array.from({length:n},()=>({...r}));
export const LIFE_SETS=[
 ...SET_SHAPES.map((shape,i)=>({id:'shape:'+shape,name:['삼각 마스터','사각 마스터','오각 마스터','육각 마스터'][i],description:'해당 도형의 모든 색상 수집',hidden:false,mode:'collection',requirements:SET_COLORS.map(c=>req(c,shape)),reward:1})),
 {id:'elite',name:'최정예 함대',description:'육각형 Lv.10 6기 동시 보유 · 색상 무관',mode:'fleet',requirements:repeat(6,req(null,'hexagon',0,10)),reward:1},
 {id:'berserker',name:'광전사',description:'빨강 3기 + 주황 3기 · 등급 무관',hidden:true,mode:'fleet',requirements:[...repeat(3,req('red')),...repeat(3,req('orange'))],reward:1},
 {id:'gold',name:'황금 제국',description:'노랑 6기 · 등급 무관',hidden:true,mode:'fleet',requirements:repeat(6,req('yellow')),reward:1},
 {id:'shield',name:'불멸의 방패',description:'초록 사각형 이상 3기 + 파랑 사각형 이상 3기',hidden:true,mode:'fleet',requirements:[...repeat(3,req('green',null,2)),...repeat(3,req('blue',null,2))],reward:1},
 {id:'abyss',name:'보라색 심연',description:'보라 6기 · 네 도형 등급 모두 포함',hidden:true,mode:'fleet',requirements:[...SET_SHAPES.map(s=>req('purple',s)),...repeat(2,req('purple'))],reward:1},
 {id:'order',name:'완벽한 질서',description:'서로 다른 색상의 오각형 6기 동시 보유',hidden:true,mode:'fleet',requirements:SET_COLORS.map(c=>req(c,'pentagon')),reward:1}
];
function matches(u,r){return (!r.color||u.colorId===r.color)&&(!r.shape||u.shape===r.shape)&&(!r.minRank||SET_SHAPES.indexOf(u.shape)+1>=r.minRank)&&(!r.level||(u.level||1)>=r.level);}
function fleetLights(requirements,units){
 const owners=Array(units.length).fill(-1);
 function assign(i,seen){for(let j=0;j<units.length;j++){if(seen.has(j)||!matches(units[j],requirements[i]))continue;seen.add(j);if(owners[j]===-1||assign(owners[j],seen)){owners[j]=i;return true;}}return false;}
 for(let i=0;i<requirements.length;i++)assign(i,new Set());
 return requirements.map((_,i)=>owners.includes(i));
}
export function collectionProgress(collection=new Set(),units=[],claims=new Set()){
 return LIFE_SETS.map(s=>{const current=s.mode==='collection'?s.requirements.map(r=>collection.has(r.color+':'+r.shape)):fleetLights(s.requirements,units);const claimed=claims.has(s.id);const lights=claimed?current.map(()=>true):current;return {...s,lights,count:lights.filter(Boolean).length,claimed};});
}
export function awardLifeSets(state){for(const s of collectionProgress(state.collection,state.fleet?.units||state.units||[],state.lifeClaims)){if(s.count!==s.requirements.length||state.lifeClaims.has(s.id))continue;if(state.livesEarned>=MAX_LIVES)break;state.lifeClaims.add(s.id);state.lives++;state.livesEarned++;}}
export function migrateLifeSets(state,version){if(version===LIFE_SET_VERSION)return;state.lifeClaims=new Set([...state.lifeClaims].filter(id=>LIFE_SETS.some(s=>s.id===id)));state.livesUsed=Math.min(MAX_LIVES,state.livesUsed);state.lives=Math.min(MAX_LIVES-state.livesUsed,state.lives);state.livesEarned=Math.min(MAX_LIVES,Math.max(state.lives+state.livesUsed,state.livesEarned));}
export function clearRevivalEnemies(engine){for(const e of [...engine.enemies])if(e.alive&&!e.isBoss&&e.type!=='boss'&&!e.isComet){e.hp=0;e.alive=false;e.rewardGiven=true;}engine.enemies=engine.enemies.filter(e=>e.alive);}

export const RECRUIT_TIME=45, MAX_TRIAL_LIVES=5;
export const TRIALS=Object.freeze([300,600,900,1200,1500].map((deadline,i)=>{const stage=1+Math.floor((deadline-FIRST_BOSS_TIME)/BOSS_INTERVAL),color=BOSS_ORDER[(stage-1)%BOSS_ORDER.length];return {id:i+1,deadline,duration:40+i*5,hp:Math.round(bossHealth(stage)*(color==='yellow'?1.5:color==='indigo'?1.25:1)*2),damage:(25+stage*4.5)*(color==='red'?1.35:1)*1.5,speed:(color==='orange'?Math.min(120,Math.min(95,(38+stage*4)*.8)*1.45):Math.min(95,(38+stage*4)*.8))*1.2,color:['red','yellow','green','purple','indigo'][i],name:['힘의 시련','장갑의 시련','재생의 시련','소환의 시련','최후의 시련'][i]};}));
const colorInfo=[['red','붉은 심장','모든 공격력 +100% · 부하 공격력 강화 해금',5],['orange','치명의 눈','치명타 확률 +50%p',9],['yellow','황금 제국','골드 획득 +100%',13],['green','생명의 핵','초당 최대 체력 3% 회복',17],['blue','빙결의 핵','모든 적 이동속도 60% 감소',21],['purple','번개의 핵','공격 적중 시 주변 적 최대 2기에게 피해 50% 연쇄',25]];
export const COLOR_RELICS=Object.freeze(colorInfo.map(([color,name,effect,goal])=>({id:'color:'+color,name,effect,description:'일반 보스 '+goal+'기 처치',mode:'boss',goal,requirements:[req(color)]})));
export const RELICS=[...COLOR_RELICS,{id:'color:rainbow',name:'무지개 코어',description:'색상 유물 6개 모두 획득',effect:'6색 유물 보너스 20% 강화 · 공격속도 및 치명타 피해 +20%',mode:'final',requirements:SET_COLORS.map(c=>req(c))},...[[5,'전투의 증표','골드 획득 +10%'],[10,'강철의 증표','모든 공격력 +10%'],[15,'질주의 증표','공격속도 +10%'],[20,'치명의 증표','치명타 피해 +20%']].map(([minutes,name,effect])=>({id:'time:'+minutes,name,effect,description:minutes+'분 생존',mode:'time',goal:minutes*60,requirements:[req()]}))];
export function relicMergeColor(a,b,claims=new Set()){return a&&b&&a.shape==='hexagon'&&(a.level||1)>=10&&b.colorId==='rainbow'&&SET_COLORS.includes(a.colorId)&&!claims.has('color:'+a.colorId)?a.colorId:null;}
export function relicBonuses(claims=new Set()){const rainbow=claims.has('color:rainbow'),m=rainbow?1.2:1,has=c=>claims.has('color:'+c);return {damage:(1+(has('red')?m:0))*(claims.has('time:10')?1.1:1),crit:has('orange')?.5*m:0,gold:(1+(has('yellow')?m:0))*(claims.has('time:5')?1.1:1),heal:has('green')?.03*m:0,slow:has('blue')?.6*m:0,chain:has('purple')?.5*m:0,speed:(rainbow?.2:0)+(claims.has('time:15')?.1:0),critDamage:(rainbow?.2:0)+(claims.has('time:20')?.2:0)};}
export function relicProgress(collection=new Set(),units=[],claims=new Set(),rainbow=0,storage=[],run={}){return RELICS.map(s=>{const value=s.mode==='boss'?(run.bossKills||0):s.mode==='time'?(run.state?.elapsedTime||0):0;const current=s.mode==='final'?SET_COLORS.map(c=>claims.has('color:'+c)):[value>=s.goal];const claimed=claims.has(s.id),lights=claimed?current.map(()=>true):current;return {...s,lights,count:lights.filter(Boolean).length,claimed,progress:s.goal?Math.min(s.goal,value):undefined};});}
export function awardRelics(e){for(const s of relicProgress(e.collection,e.fleet?.units||[],e.lifeClaims,0,[],e))if(s.count===s.requirements.length&&!e.betaDisabled?.has(s.id))e.lifeClaims.add(s.id);if(SET_COLORS.every(c=>e.lifeClaims.has('color:'+c))&&!e.betaDisabled?.has('color:rainbow'))e.lifeClaims.add('color:rainbow');const units=e.fleet?.units||[];if(new Set(units.map(u=>u.colorId)).size===6){e.lifeClaims.add('speed:3');if(units.every(u=>u.shape==='pentagon'))e.lifeClaims.add('speed:4');if(units.every(u=>u.shape==='hexagon')){e.lifeClaims.add('speed:4');e.lifeClaims.add('speed:5');}}e.checkAchievements?.();}
export function runSpeeds(claims=new Set(),beta=false){if(beta)return [.5,1,2,3,4,5];return [.5,1,2,...[3,4,5].filter(n=>claims.has('speed:'+n))];}
export function allowedRunSpeed(value,claims,beta=false){return runSpeeds(claims,beta).includes(value)?value:1;}
export function trialRows(e){return TRIALS.map(t=>{const status=e.trialStatus?.[t.id]||(e.state.elapsedTime>=t.deadline?'expired':'ready');return {...t,status,left:Math.max(0,Math.ceil((status==='active'?e.trialEnd:t.deadline)-e.state.elapsedTime))};});}
export function trialPower(used){return lifePower(Math.max(0,Math.min(MAX_TRIAL_LIVES,Math.floor(Number(used)||0))));}
