import {FLEET_EFFECT_KIND,makeFleetEffect,drawFleetEffect} from './fleetEffects.js';
import {BOSS_RECRUIT_CHANCE,BOSS_RECRUIT_COST,shapeSpawnMultiplier} from './betaConfig.js';
import {queueAllows,consumeReservation} from './recruitQueue.js';
import {FLEET_BASE_DAMAGE} from "./balance.js";
import { CAPTURE_BASE, CAPTURE_STEP, SYNERGY_LEVEL, RANK_ATTACK, RANK_SPECIAL, MATERIAL_XP_VALUES, capturePrice, specialValue, goldBonus, healBonus } from "./balance.js";
import Projectile from "../entities/Projectile.js";
import {relicMergeColor,awardRelics} from "./runProgress.js";
import { portPosition, drawDockedUnit } from "./StationaryBase.js";

export const CAPTURE_COST = CAPTURE_BASE;
export const CAPTURE_INCREMENT = CAPTURE_STEP;
export const RAINBOW_CAPTURE_COST = 5;

export const MAX_FLEET = 6;
export const STORAGE_SIZE = 4;
export const ATTACK_TYPES={single:'단일 딜러',rapid:'속사',frost:'전체 감속',splash:'스플래시',chain:'번개'};
export const SUPPORT_TYPES={crit:'치명타 확률',critDamage:'치명타 피해',damage:'공격력',speed:'공격속도',gold:'골드 획득'};
export const DEFAULT_ATTACK={red:'single',orange:'rapid',yellow:'single',green:'splash',blue:'frost',purple:'chain'};
export const DEFAULT_SUPPORT={red:'damage',orange:'crit',yellow:'gold',green:'speed',blue:'critDamage',purple:'damage'};
export function fusionColor(a,b){if(!a||!b||a.shape!==b.shape||a.colorId===b.colorId)return null;return ({'blue:red':'purple','red:yellow':'orange','blue:yellow':'green'})[[a.colorId,b.colorId].sort().join(':')]||null;}

export const START_GOLD = 0;
export const EVOLUTION = {triangle:'square',square:'pentagon',pentagon:'hexagon'};
export const COMET_EVOLUTION = {...EVOLUTION};
export const EVOLUTION_RULES=Object.freeze({triangle:{chance:80,cost:20},square:{chance:50,cost:50},pentagon:{chance:25,cost:100}});
export function evolutionOffer(u){const rule=EVOLUTION_RULES[u?.shape];if(!rule||u.level<10)return null;return {cost:rule.cost,chance:Math.min(100,rule.chance+5*Math.max(0,Math.floor(u.evolutionFailures||0))),next:EVOLUTION[u.shape]};}
export const FLEET_XP_MULTIPLIER=5;
export function unitXpGoal(u){return 20*FLEET_XP_MULTIPLIER*Math.pow(1.25,(u.level||1)-1)*({triangle:1,square:2,pentagon:4,hexagon:8}[u.shape]||1);}
export const BOSS_UNLOCKS=Object.freeze({recruit:1,cores:2,evolution:3,synergy:4,auto:5,fleetDamage:6});
export function featureUnlocked(bossKills,feature){return (bossKills||0)>=BOSS_UNLOCKS[feature];}
// Limit only fleet targeting to 80% of the center-to-corner distance.
export const fleetRange = engine => Math.hypot(engine.width,engine.height)*.4;
export const RANK_POWER = RANK_SPECIAL; // Special ability only
export const ATTACK_POWER = RANK_ATTACK;
export const MATERIAL_XP = MATERIAL_XP_VALUES;
export const attackInterval=u=>2.125;
export function mergeResult(a,b){if(!a||!b||a===b||a.shape!==b.shape||a.colorId!==b.colorId||(a.level||1)>=10)return null;return {shape:a.shape,colorId:a.colorId,level:(a.level||1)+1,evolution:false};}
const unitName=u=>`${COLORS[u.colorId].name} ${SHAPES[u.shape].name}`;
// Shapes represent evolution rank. The comet is not a fleet unit.
export const SHAPES = {
  triangle: { name: '삼각', symbol: '△', sides: 3 },
  square: { name: '사각', symbol: '□', sides: 4 },
  pentagon: { name: '오각', symbol: '⬠', sides: 5 },
  hexagon: { name: '육각', symbol: '⬡', sides: 6 },
};
const SET_RANK={triangle:1,square:2,pentagon:3,hexagon:4};
const BASE_DAMAGE = FLEET_BASE_DAMAGE, BASE_INTERVAL = 2.125;
export const COLORS = {
  red: {name:'빨강', hex:'#ff526a', role:'단일 딜러', effect:'공격력', base:30, unit:'%'},
  orange:{name:'주황',hex:'#ff9c45',role:'속사',effect:'치명타 확률',base:25,unit:'%'},
  yellow:{name:'노랑',hex:'#ffdf52',role:'단일 딜러',effect:'골드 획득',base:25,unit:'%'},
  green:{name:'초록',hex:'#56e58a',role:'스플래시',effect:'초당 체력 회복',base:1.2,unit:''},
  blue:{name:'파랑',hex:'#4aa7ff',role:'전체 감속 공격',effect:'적 둔화',base:30,unit:'%'},
  purple:{name:'보라',hex:'#be83ff',role:'번개 연쇄 공격',effect:'연쇄 피해',base:50,unit:'%'},
  rainbow:{name:'무지개',hex:'#ff8ee3',role:'전용 보관함에 저장 · 모든 색상 진화 재료'},
};
// Absolute percentages across all non-boss spawns, including the comet.
export const SHAPE_WEIGHTS = {triangle:4.88,square:.08,pentagon:.015,hexagon:.002};
export const RAINBOW_CHANCE = .00023;
export const GRUNT_CHANCE = .95;
export const SHOT_COUNT = {triangle:1,square:2,pentagon:1,hexagon:2};
const colorIds = Object.keys(COLORS).filter(c=>c!=='rainbow');
export const SLOT_COLORS=Object.freeze(['red','orange','yellow','green','blue','purple']);
export function spawnWeights(elapsed=0,beta=false){const m=shapeSpawnMultiplier(beta),i=elapsed<300?0:elapsed<600?1:elapsed<900?2:elapsed<1200?3:elapsed<1800?4:5;const rows=[[5,.1,.02,.002],[5,.3,.05,.01],[5,.6,.1,.02],[5,1,.2,.04],[5,1.5,.35,.07],[5,2,.5,.1]];return Object.fromEntries(Object.keys(SHAPES).map((shape,j)=>[shape,rows[i][j]*m]));}
export function randomIdentity(random=Math.random,elapsed=0,unlocked=true,beta=false,capacity=6){if(!unlocked||capacity<=0)return {shape:'circle',colorId:'white',capturable:false};const weights=spawnWeights(elapsed,beta);let roll=random()*100;for(const [shape,p] of Object.entries(weights)){if(roll<p)return {shape,colorId:SLOT_COLORS[Math.min(5,Math.floor(random()*SLOT_COLORS.length))],capturable:true};roll-=p;}return {shape:'circle',colorId:'white',capturable:false};}
export function recruitResult(old,incoming){if(!incoming||!SLOT_COLORS.includes(incoming.colorId)||!SHAPES[incoming.shape])return null;if(!old)return {...incoming,level:1};if(old.colorId!==incoming.colorId)return null;const a=SET_RANK[old.shape],b=SET_RANK[incoming.shape];if(b<a||b===a&&(old.level||1)>=10)return null;return b>a?{...incoming,level:1}:{...old,level:(old.level||1)+1};}
export function firstFreeSlot(units,capacity){const used=new Set(units.map(u=>u.slot));for(let i=0;i<Math.min(6,capacity);i++)if(!used.has(i))return i;return -1;}
export function gainUnitXp(u,amount){let gained=0;u.level=Math.min(10,Math.max(1,u.level||1));if(u.level>=10){u.xp=0;return 0;}u.xp=Math.max(0,Number(u.xp)||0)+Math.max(0,Number(amount)||0);while(u.level<10&&u.xp>=unitXpGoal(u)){u.xp-=unitXpGoal(u);u.level++;gained++;}if(u.level>=10)u.xp=0;return gained;}
export function synergy(n) { return [1,1,1.2,1.5,2,2.5,3][Math.min(6,n)] || 1; }
export function drawShape(ctx,x,y,r,shape,colorId,time=0,ally=false) {
  const s=shape==='circle' ? {sides:0} : (SHAPES[shape]||SHAPES.triangle), c=colorId==='white'?{hex:'#f5f7ff'}:(COLORS[colorId]||COLORS.red);
  ctx.save();ctx.translate(x,y);ctx.beginPath();
  if(!s.sides)ctx.arc(0,0,r,0,Math.PI*2);
  else for(let i=0;i<s.sides;i++){const a=i*Math.PI*2/s.sides-Math.PI/2+(s.sides===4?Math.PI/4:0);const px=Math.cos(a)*r,py=Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();
  let paint=c.hex;
  if(colorId==='rainbow'){paint=ctx.createLinearGradient(-r,-r,r,r);for(let i=0;i<=6;i++)paint.addColorStop(i/6,`hsl(${(i*60+time*130)%360},100%,65%)`);}
  ctx.fillStyle=paint;ctx.globalAlpha=colorId==='white'?.45:(ally?.38:.24);ctx.fill();ctx.globalAlpha=1;
  ctx.strokeStyle=colorId==='black'?'#b7bad6':paint;ctx.lineWidth=colorId==='white'?2:(ally?4:3);ctx.shadowColor=colorId==='black'?'#74718f':c.hex;ctx.shadowBlur=ally?12:5;ctx.stroke();
  if(ally){ctx.shadowBlur=0;ctx.strokeStyle='#8cecff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,r+7,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
}
export function isCapturableEnemy(enemy){
  return Boolean(enemy?.alive && !enemy.isBoss && enemy.capturable!==false && enemy.colorId!=='white' &&
    (enemy.colorId==='rainbow' || (SHAPES[enemy.shape] && COLORS[enemy.colorId])));
}
export default class Fleet {
  constructor(engine){this.engine=engine;this.units=[];this.storage=Array(STORAGE_SIZE).fill(null);this.storageSelected=-1;this.rainbow=0;this.effects=[];this.healEffects=[];this.recruitEffects=[];this.selected=-1;this.replaceTarget=null;this.autoMergeEnabled=false;this.autoFillEnabled=false;this.captureCount=0;this.message='색깔 도형을 직접 터치해 무료 영입' ;this.messageTime=0;}
  get capacity(){return this.engine.slotCapacity??MAX_FLEET;}
  ensureSlots(){const selected=this.units[this.selected],best=new Map();for(const u of this.units){if(!SLOT_COLORS.includes(u.colorId)||!SHAPES[u.shape])continue;const old=best.get(u.colorId);if(!old||SET_RANK[u.shape]>SET_RANK[old.shape]||u.shape===old.shape&&(u.level||1)>(old.level||1))best.set(u.colorId,u);}const capacity=this.capacity,placed=[],pending=[],used=new Set();for(const u of best.values()){if(Number.isInteger(u.slot)&&u.slot>=0&&u.slot<capacity&&!used.has(u.slot)){used.add(u.slot);placed.push(u);}else pending.push(u);}for(const u of pending){const slot=firstFreeSlot(placed,capacity);if(slot<0)break;u.slot=slot;placed.push(u);}this.units=placed;this.selected=selected?placed.indexOf(selected):-1;}
  selectStorage(){return false;}
  swapStorage(){return false;}
  canMove(){const e=this.engine;return e.running&&!e.state.gameOver&&(!e.state.paused||e.planning)&&e.recruitmentUnlocked;}
  getAt(ref){return ref?.kind==='storage'?this.storage[ref.index]:ref?.kind==='active'?this.units.find(u=>u.slot===ref.index):null;}
  removeAt(ref){if(ref.kind==='storage')this.storage[ref.index]=null;else this.units=this.units.filter(u=>u.slot!==ref.index);}
  putAt(ref,u){if(!u)return;if(ref.kind==='storage')this.storage[ref.index]={...u,slot:-1};else this.units.push({...u,slot:ref.index});}
  moveUnit(){return false;}
  autoCombine(){}
  positionUnits(){this.ensureSlots();for(const u of this.units){const p=portPosition(this.engine,u.slot);u.x=p.x;u.y=p.y;}}
  get cost(){return 0;}
  captureCost(enemy){return 0;}
  rank(u){return RANK_POWER[u.shape]||1;}
  colorMultiplier(u){return 1;}
  shapeMultiplier(u){return 1;}
  rawSpecial(id){return this.units.filter(u=>u.colorId===id).reduce((sum,u)=>sum+specialValue(id,this.colorMultiplier(u)*this.rank(u)),0);}
  effectiveSpecial(u){const id=u.colorId,raw=specialValue(id,this.colorMultiplier(u)*this.rank(u));if(id==='green'||id==='yellow'){const total=this.rawSpecial(id);const cap=id==='green'?healBonus(total,this.engine.player.maxHp):goldBonus(total/100)*100;return total>0?raw*cap/total:0;}return raw;}
  get bonuses(){return {crit:0,critDamage:0,damage:0,speed:0,gold:0,heal:0,defense:0};}
  configure(){return false;}
  fuse(){return false;}
  hitUnit(u,target,damage){if(!target.alive||target.recruitShield>0||target.isComet)return;const hp=target.hp,shield=target.trialArmor||0;this.strike(u,target,damage);const key=(u.slot+1)+' '+unitName(u);this.engine.recordDamage?.(target,hp,shield,key);this.engine.relicChain?.(target,damage);}

  get activeSynergies(){return [];}
  get activeAbilities(){
    return Object.entries(this.bonuses).filter(([k,v])=>k in SUPPORT_TYPES&&v>0).map(([k,v])=>({id:k,label:SUPPORT_TYPES[k]+' +'+Number((v*100).toFixed(1))+'%',detail:'함대 전체'}));
    const result=[],fmt=v=>Number(v.toFixed(2));
    for(const [id,c] of Object.entries(COLORS)){
      const units=this.units.filter(u=>u.colorId===id);if(!units.length||id==='rainbow')continue;
      const m=this.colorMultiplier(units[0]),total=id==='green'||id==='yellow',values=units.map(u=>this.effectiveSpecial(u));
      const n=units.length,pct=Math.round((m-1)*100),suffix=c.unit+(id==='green'?'/초':'');
      const value=total?fmt(values.reduce((a,b)=>a+b,0)):values.every(v=>v===values[0])?fmt(values[0]):fmt(Math.min(...values))+'~'+fmt(Math.max(...values));
      const limit=id==='green'?' · 최대 HP 4%/초':id==='yellow'?' · 최대 +200%':id==='red'||id==='purple'?' · 최대 150%':id==='blue'?' · 최대 80%':id==='orange'?' · 최대 90%':'';
      const detail='색 시너지 +'+pct+'%'+limit;
      result.push({id,n,label:c.effect+' '+value+suffix+(total?'':' /기'),detail,fullDetail:detail+' · 상한 적용 후 실제 수치'});
    }return result;
  }
  unitDetails(u){
    return (ATTACK_TYPES[DEFAULT_ATTACK[u.colorId]]||'단일 딜러')+' · 고정 공격 유형';
    const v=Number(this.effectiveSpecial(u).toFixed(2)),shapeBonus=Math.round((this.shapeMultiplier(u)-1)*100);
    const effect={red:'자신의 공격력 +'+v+'%',orange:'치명타 '+v+'% · 피해 200%',yellow:'골드 획득 +'+v+'%',green:'본체 HP '+v+'/초 회복',blue:'적 이동속도 -'+v+'%',purple:'연쇄 피해 '+v+'%'}[u.colorId]||'';
    return '기본 DPS '+ATTACK_POWER[u.shape]+'배 · '+SHOT_COUNT[u.shape]+(['pentagon','hexagon'].includes(u.shape)?'줄 관통 레이저':'발')+' · '+effect+(shapeBonus?' · 도형 공격력 +'+shapeBonus+'%':'');
  }
  levelGoal(u){return unitXpGoal(u);}
  gainUnitXp(){}
  gainXp(){}
  applyMaterial(u,material){const result=mergeResult(u,material);if(!result)return false;u.shape=result.shape;u.level=result.level;u.xp=0;u.timer=.2;this.record(u);this.notify(unitName(u)+(result.evolution?' 진화!':' Lv.'+u.level+' 강화!'));return true;}
  tryEvolution(){return null;}
  record(u){this.engine.recordUnit(u);}
  flash(u){this.recruitEffects.push({x:u.x,y:u.y,color:COLORS[u.colorId]?.hex||'#fff',time:this.engine.state.elapsedTime});this.engine.playTone(660,.15,'triangle',.035,1100);}
  notify(message){this.message=message;this.messageTime=this.engine.state.elapsedTime;}
  select(index){if(index<0||index>=this.units.length)return false;this.storageSelected=-1;this.replaceTarget=null;this.selected=this.selected===index?-1:index;this.notify(this.selected>=0?`${this.units[index].slot+1}번 선택 · 상세 정보`:'선택 취소');return true;}
  armReplacement(){const u=this.units[this.selected];if(!u||this.units.length!==this.capacity)return false;this.replaceTarget=u;this.notify(`${unitName(u)} 교체 대기 · 새 적을 터치하세요`);return true;}
  cancelReplacement(){this.replaceTarget=null;this.notify('교체 취소');}
  discard(index, expectedUnit){
    const e=this.engine;
    if(!e.running||(e.state.paused&&!e.planning)||e.state.gameOver||!Number.isInteger(index)||index<0||index>=this.units.length)return false;
    const unit=this.units[index];
    if(!unit||(expectedUnit&&unit!==expectedUnit))return false;
    this.units.splice(index,1);
    this.selected=-1;this.replaceTarget=null;
    this.notify(`${unitName(unit)} 부하 방출 · 빈 슬롯 확보`);
    return true;
  }
  merge(){return false;}
  autoFill(){}
  canRecruit(shape,colorId){const old=this.units.find(u=>u.colorId===colorId);return !!recruitResult(old,{shape,colorId})&&(!!old||firstFreeSlot(this.units,this.capacity)>=0);}
  grantCombatXp(amount){for(const u of this.units){if(gainUnitXp(u,amount)){this.record(u);this.notify(unitName(u)+' Lv.'+u.level+' 성장!');}}}
  accept(enemy,shape,colorId){const e=this.engine,old=this.units.find(u=>u.colorId===colorId),slot=old?old.slot:firstFreeSlot(this.units,this.capacity),next=recruitResult(old,{shape,colorId,x:enemy.x,y:enemy.y,timer:.2,healTimer:0});if(slot<0||slot>=this.capacity||!next)return false;next.slot=slot;next.xp=old&&old.shape===shape&&next.level<10?Math.max(0,Number(old.xp)||0):0;next.timer=.2;if(old)this.units[this.units.indexOf(old)]=next;else this.units.push(next);enemy.alive=false;enemy.rewardGiven=true;e.enemies=e.enemies.filter(v=>v!==enemy);this.captureCount++;this.selected=-1;this.positionUnits();this.record(next);this.flash(enemy);this.notify(unitName(next)+(old?(old.shape===shape?' Lv.'+next.level+' 강화!':' 상위 개체 영입!'):' 영입!'));return true;}
  captureBoss(enemy){const e=this.engine,colorId=enemy?.colorId==='indigo'?'blue':enemy?.colorId;if(!this.canMove()||!enemy?.alive||!enemy.isBoss||enemy.trialId||enemy.recruitAttempted||!e.enemies.includes(enemy)||!this.canRecruit('pentagon',colorId)||e.gold<BOSS_RECRUIT_COST)return false;e.gold-=BOSS_RECRUIT_COST;enemy.recruitAttempted=true;if(Math.random()>=BOSS_RECRUIT_CHANCE){this.notify('보스 영입 실패 · 기회 소진');return false;}return this.accept(enemy,'pentagon',colorId);}
  capture(enemy){const e=this.engine;if(!this.canMove()||!enemy?.alive||enemy.isBoss||!e.enemies.includes(enemy)||!isCapturableEnemy(enemy))return false;if(!this.canRecruit(enemy.shape,enemy.colorId)){this.notify(!this.units.some(u=>u.colorId===enemy.colorId)&&firstFreeSlot(this.units,this.capacity)<0?'빈 슬롯이 없습니다. 부하를 방출하거나 다음 슬롯을 해금하세요.':'하위 도형 또는 최대 레벨은 영입 불가');return false;}return this.accept(enemy,enemy.shape,enemy.colorId);}
  captureAt(x,y,tolerance=14){
    const candidates=this.engine.enemies.filter(e=>e.alive&&!e.isBoss).map((e,i)=>({e,i,d:Math.hypot(e.x-x,e.y-y)}));
    const inside=({e,d})=>{
      const n=SHAPES[e.shape]?.sides||0;
      if(!n)return d<=e.radius;
      const vertices=Array.from({length:n},(_,k)=>{const a=k*Math.PI*2/n-Math.PI/2+(n===4?Math.PI/4:0);return [e.x+Math.cos(a)*e.radius,e.y+Math.sin(a)*e.radius];});
      let sign=0;
      for(let k=0;k<n;k++){const [ax,ay]=vertices[k],[bx,by]=vertices[(k+1)%n];const cross=(bx-ax)*(y-ay)-(by-ay)*(x-ax);if(Math.abs(cross)<1e-8)continue;const next=Math.sign(cross);if(sign&&next!==sign)return false;sign=next;}
      return true;
    };
    const starter=candidates.find(({e,d})=>(e.reservedRecruit||e.recruitTutorial)&&e.recruitShield>0&&queueAllows(this.engine.recruitQueue,e)&&d<=e.radius+tolerance);if(starter)return this.capture(starter.e);
    const hits=candidates.filter(inside);
    if(hits.length)return this.capture(hits[hits.length-1].e); // last drawn enemy is visible on top
    const nearby=candidates.filter(({e,d})=>isCapturableEnemy(e)&&d<=e.radius+tolerance).sort((a,b)=>a.d-b.d);
    if(nearby.length>1&&nearby[1].d-nearby[0].d<8){this.notify('적이 겹쳐 있습니다 · 몸통을 정확히 터치하세요');return false;}
    return nearby.length?this.capture(nearby[0].e):false;
  }
  pushEffect({kind,x,y,tx,ty,color,duration=.24,radius=0}){if(this.effects.length>=240)this.effects.splice(0,this.effects.length-239);this.effects.push(makeFleetEffect(kind,x,y,tx,ty,color,this.engine.state.elapsedTime,duration,radius));}
  strike(u,target,damage,offset=0){if(!target.alive)return;target.takeDamage(damage);if(!target.alive)this.engine.awardEnemy(target);const angle=Math.atan2(target.y-u.y,target.x-u.x)+Math.PI/2;const ox=Math.cos(angle)*offset,oy=Math.sin(angle)*offset;const kind=FLEET_EFFECT_KIND[u.colorId]||'laser';this.pushEffect({kind,x:u.x+ox,y:u.y+oy,tx:target.x+ox,ty:target.y+oy,color:COLORS[u.colorId].hex,duration:kind==='rapid'?.16:kind==='frost'?.32:.24});}
  fireBeam(u,target,damage,c,offset){
    const e=this.engine,a=Math.atan2(target.y-u.y,target.x-u.x),dx=Math.cos(a),dy=Math.sin(a);
    const x=u.x-dy*offset,y=u.y+dx*offset,range=Math.hypot(e.width,e.height)+200;
    const candidates=e.enemies.filter(v=>v.alive&&!v.isComet&&!(v.recruitShield>0)).map(v=>{const px=v.x-x,py=v.y-y;return {v,d:px*dx+py*dy,side:Math.abs(px*dy-py*dx)};}).filter(({v,d,side})=>d>=0&&d<=range&&side<=v.radius+4).sort((a,b)=>a.d-b.d);
    for(const {v} of candidates){if(!v.alive)continue;this.applyHitEffect(u.colorId,c,v);v.takeDamage(damage);if(!v.alive)e.awardEnemy(v);this.chainAttack(u.colorId,c,v,damage);}
    this.effects.push({x,y,tx:x+dx*range,ty:y+dy*range,color:COLORS[u.colorId].hex,until:e.state.elapsedTime+.17});
  }
  applyHitEffect(colorId,c,target){
    if(colorId==='blue')target.addStatusEffect({id:'slow',duration:1.5,value:specialValue('blue',c)/100});
  }
  chainAttack(colorId,c,target,damage){
    if(colorId!=='purple')return;
    const v=this.engine.enemies.find(v=>v!==target&&v.alive&&!v.isComet&&!(v.recruitShield>0)&&Math.hypot(v.x-target.x,v.y-target.y)<180);
    if(v)this.strike({...target,colorId},v,damage*specialValue('purple',c)/100);
  }
  combatStats(u,level=u.level||1){const e=this.engine,mode=DEFAULT_ATTACK[u.colorId]||'single',factor=1+.1*(level-1),speed=1+(e.relicEffects?.speed||0)+.05*(level-1),base=BASE_DAMAGE*(1+(e.shopLevels.damage||0)*.12)*this.shapeMultiplier(u)*ATTACK_POWER[u.shape]*factor*(e.lifeMultiplier||1)*(e.relicAttack||1)*(e.fleetRelic||1),interval=({frost:5,rapid:.45,splash:2.5,chain:2.125,single:attackInterval(u)})[mode],hitMultiplier=({frost:.7,rapid:.45,single:2})[mode]||1;return {mode,base,damage:base*hitMultiplier,rate:speed/interval,interval:interval/speed};}
  update(dt){
    const e=this.engine,t=e.state.elapsedTime;
    this.effects=this.effects.filter(f=>f.until>t);this.recruitEffects=this.recruitEffects.filter(f=>t-f.time<.45);
    this.healEffects=this.healEffects.filter(f=>t-f.time<.95);
    this.positionUnits();const units=this.units;
    const buffs=this.bonuses;
    for(const u of units){
      u.timer=(u.timer||0)-dt;if(u.timer>0)continue;
      const stats=this.combatStats(u),mode=stats.mode,range=fleetRange(e);
      const targets=e.enemies.filter(v=>v.alive&&!v.isComet&&!(v.recruitShield>0)&&(mode==='frost'||Math.hypot(v.x-u.x,v.y-u.y)<=range)).sort((a,b)=>(e.bossPriority?Number(b.isBoss||false)-Number(a.isBoss||false):0)||(e.bossPriority&&a.isBoss&&b.isBoss?Math.hypot(a.x-e.player.x,a.y-e.player.y)-Math.hypot(b.x-e.player.x,b.y-e.player.y):Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y)));
      if(!targets.length||(!e.autoAim&&!e.manualAim))continue;
      let d=stats.base;
      if(Math.random()<Math.min(1,buffs.crit+(e.relicEffects?.crit||0)))d*=2+buffs.critDamage+(e.relicEffects?.critDamage||0);
      const hit=(v,m=1,origin=u)=>this.hitUnit({...origin,slot:u.slot,shape:u.shape,colorId:u.colorId},v,d*m);
      const first=targets[0];
      if(t-(this.lastEffectTone??-Infinity)>.14){this.lastEffectTone=t;const tone=({red:[460,'triangle',880],orange:[720,'square',520],yellow:[600,'sine',1040],green:[160,'triangle',70],blue:[880,'sine',340],purple:[980,'sawtooth',180]})[u.colorId];if(tone)e.playTone?.(tone[0],.075,tone[1],.013,tone[2]);}
      if(mode==='frost'){this.pushEffect({kind:'wave',x:u.x,y:u.y,tx:u.x,ty:u.y,color:COLORS[u.colorId].hex,duration:.55,radius:Math.min(Math.hypot(e.width,e.height)*.5,420)});for(const v of targets){v.addStatusEffect({id:'slow',duration:3,value:Math.max(.1,(SET_RANK[u.shape]||1)*.1)});hit(v,.7);}u.timer=stats.interval;}
      else if(mode==='rapid'){hit(first,.45);u.timer=stats.interval;}
      else if(mode==='splash'){this.pushEffect({kind:'blast',x:u.x,y:u.y,tx:first.x,ty:first.y,color:COLORS[u.colorId].hex,duration:.4,radius:110});for(const v of targets.filter(v=>Math.hypot(v.x-first.x,v.y-first.y)<=110))hit(v,v===first?1:.65);u.timer=stats.interval;}
      else if(mode==='chain'){let prev=first;const used=new Set([first]);hit(first);for(let j=0;j<3;j++){const next=targets.filter(v=>!used.has(v)&&v.alive&&Math.hypot(v.x-prev.x,v.y-prev.y)<=260).sort((a,b)=>Math.hypot(a.x-prev.x,a.y-prev.y)-Math.hypot(b.x-prev.x,b.y-prev.y))[0];if(!next)break;hit(next,Math.pow(.8,j+1),prev);used.add(next);prev=next;}u.timer=stats.interval;}
      else {hit(first,2);u.timer=stats.interval;}
    }
  }

  draw(ctx){const e=this.engine;for(const u of this.units)drawDockedUnit(ctx,u,e);for(const f of this.recruitEffects){const age=(e.state.elapsedTime-f.time)/.45;ctx.save();ctx.globalAlpha=Math.max(0,1-age);ctx.strokeStyle=f.color;ctx.lineWidth=4;ctx.beginPath();ctx.arc(f.x,f.y,20+age*65,0,Math.PI*2);ctx.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.fillStyle=f.color;ctx.fillRect(f.x+Math.cos(a)*(18+age*45),f.y+Math.sin(a)*(18+age*45),5,5);}ctx.restore();}for(const f of this.effects)drawFleetEffect(ctx,f,e.state.elapsedTime);
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 34px sans-serif';ctx.fillStyle='#68ff9c';ctx.strokeStyle='#07180f';ctx.lineWidth=5;ctx.lineJoin='round';
    for(const f of this.healEffects){const age=e.state.elapsedTime-f.time;ctx.globalAlpha=Math.min(1,Math.max(0,(.95-age)/.25));const text='+'+Number(f.amount.toFixed(2));const y=f.y-25-age*65;ctx.strokeText(text,f.x,y);ctx.fillText(text,f.x,y);}
    ctx.restore();}
}
