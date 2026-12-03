import { introText } from '../../introText.js';
import {AUTO_UPGRADE_LEVEL,RECRUIT_UPGRADE_LEVEL} from './core/betaConfig.js';
import BattleStats from './BattleStats.jsx';
import {BOSS_BUFFS,bossBuffLabel,bossBuffGain,bossBuffLevel,MAX_BOSS_BUFF_LEVEL} from './core/bossBuffs.js';
import {runShardReward} from './core/achievements.js';

import SettingsPanel from '../../SettingsPanel.jsx';
import {RECRUIT_TIME,relicMergeColor} from './core/runProgress.js';
import {portPosition} from './core/StationaryBase.js';
import RevivalPanel from "./RevivalPanel.jsx";
import {localizeTree} from "../../i18n.jsx";
import GameGuide from "./GameGuide.jsx";
import { bodyDamageBonus, SYNERGY_LEVEL, chapterNumber, chapterProgress, chapterLabel } from "./core/balance.js";

import React, { useEffect, useRef, useState } from "react";
import GameEngine, { BOSS_COLOR_ORDER, BOSS_COLORS } from "./core/GameEngine.js";
import { ATTACK_TYPES,SUPPORT_TYPES,DEFAULT_ATTACK,DEFAULT_SUPPORT,fusionColor, SHAPES, COLORS, CAPTURE_COST, CAPTURE_INCREMENT, RAINBOW_CAPTURE_COST, MAX_FLEET, START_GOLD, mergeResult, SHOT_COUNT, EVOLUTION, attackInterval, evolutionOffer, featureUnlocked } from "./core/Fleet.js";
import { isTestReward, prepareReward } from "./core/rewardedAds.js";
const GAME_CONFIG = {
  title: "디펜스 매니저",
  duration: Infinity,
  width: 960,
  height: 1440,
};

const SHORT_UPGRADE_NAMES={damage:'기본공격력',attackSpeed:'공속',critDamage:'치피',crit:'치확',piercing:'관통',maxHp:'체력',regen:'체력회복',goldRate:'골드생산'};
function UpgradeGlyph({id}){const shapes={damage:<path d="M19 3 16 12 8 20 4 16 12 8 19 3ZM4 11l9 9M3 21l4-4"/>,attackSpeed:<path d="m14 2-9 12h7l-2 8 9-12h-7z"/>,critDamage:<path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7z"/>,crit:<><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/></>,piercing:<path d="m3 5 18 7-18 7 4-7z"/>,maxHp:<path d="M12 21 3.5 12.5C-2 6 6 1 12 7c6-6 14-1 8.5 5.5Z"/>,goldRate:<><path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/></>,regen:<><path d="M12 21 3.5 12.5C-2 6 6 1 12 7c6-6 14-1 8.5 5.5Z"/><path d="M12 9v7m-3.5-3.5h7"/></>};return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[id]||shapes.damage}</svg>;}
export default function StarBreaker({ openingPlan, onFirstFinish, onPlanApplied, onExit, autoStart = false, betaMode=false, resumeData=null, onSave, onClear, onProfile, profile={}, accountId=null, locale='ko', onLanguage, audio={music:.65,effects:.7},onAudio }) {
  const canvasRef = useRef(null);
  const damageFlashRef=useRef(null);
  const seenHitRef=useRef(-Infinity);
  const screenRef = useRef(null);
  const arenaRef = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);const fullWanted=useRef(Boolean(document.fullscreenElement||document.webkitFullscreenElement));const fullRequest=useRef(false),fullManual=useRef(false),fullAway=useRef(false),fullReturnAt=useRef(0),fullLost=useRef(false);
  const [clock,setClock]=useState('');
  useEffect(()=>{const update=()=>setClock(new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()));update();const timer=setInterval(update,1000);return()=>clearInterval(timer);},[locale]);
  const [speed,setSpeed]=useState(1);
  const [recruitQueue,setRecruitQueue]=useState([]),[queueActive,setQueueActive]=useState(false);
  const syncQueue=e=>{setRecruitQueue([...e.recruitQueue]);setQueueActive(e.enemies.some(v=>v.alive&&v.reservedRecruit&&v.recruitShield>0));};
  const changeQueue=next=>{const e=engineRef.current;if(!e?.running||e.state.gameOver)return;e.setRecruitQueue(next);syncQueue(e);safeSave();};
  const [manualPause,setManualPause]=useState(false);const [menuOpen,setMenuOpen]=useState(false),[settingsOpen,setSettingsOpen]=useState(false);const aimPointer=useRef(null);
  const [life,setLife]=useState({lives:0,earned:0,used:0,multiplier:1,sets:[],collected:0,invulnerable:0,speeds:[.5,1,2],trials:[],relicCount:0});
  const lifeSeen=useRef({earned:0,used:0,relicCount:0,ids:[]});const [lifeEvents,setLifeEvents]=useState([]);const lifeEvent=lifeEvents[0]||null;const enqueueLife=event=>setLifeEvents(q=>[...q,event]);
  useEffect(()=>{if(!lifeEvent)return;const t=window.setTimeout(()=>setLifeEvents(q=>q.slice(1)),4000);return()=>window.clearTimeout(t);},[lifeEvent]);
  const syncLife=e=>{const next=e.lifeProgress,prev=lifeSeen.current;if(next.used>prev.used)enqueueLife({kind:"revive",value:next.multiplier});if(next.earned>prev.earned)enqueueLife({kind:"earned",value:next.earned-prev.earned});for(const relic of next.sets.filter(v=>v.claimed&&!prev.ids?.includes(v.id)))enqueueLife({kind:'relic',value:1,relics:[relic]});lifeSeen.current={earned:next.earned,used:next.used,relicCount:next.relicCount,ids:next.sets.filter(v=>v.claimed).map(v=>v.id)};setLife(next);};
  const changeSpeed=n=>{const e=engineRef.current;if(e&&!e.availableSpeeds.includes(n)){showLock('6색 함대를 편성하세요. 4배속은 오각형 6기, 5배속은 육각형 6기입니다.');return;}if(!e?.running||e.state.paused||e.state.gameOver)return;setSpeed(e.setSpeed(n));};
  const [screenHint, setScreenHint] = useState("");
  const [lockToast,setLockToast]=useState(''),toastAt=useRef(-Infinity),toastTimer=useRef(null);
  const showLock=message=>{if(performance.now()-toastAt.current<3000)return;toastAt.current=performance.now();setLockToast(message);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setLockToast(''),2000);};
  useEffect(()=>()=>clearTimeout(toastTimer.current),[]);
  const [upgradeChoice,setUpgradeChoice]=useState('damage');
  const availableShop=shop=>shop;
  const isFull=()=>Boolean(document.fullscreenElement||document.webkitFullscreenElement);
  const restoreFullscreen=async()=>{if(!fullWanted.current||isFull()||fullRequest.current||document.hidden)return;const root=document.documentElement,request=root.requestFullscreen||root.webkitRequestFullscreen;if(!request)return;fullRequest.current=true;try{await request.call(root);setScreenHint('');}catch{}finally{fullRequest.current=false;}};
  const toggleFullscreen=async()=>{if(fullRequest.current)return;try{if(isFull()){fullWanted.current=false;fullManual.current=true;const exit=document.exitFullscreen||document.webkitExitFullscreen;await exit.call(document);}else{fullWanted.current=true;await restoreFullscreen();}setScreenHint('');}catch{setScreenHint('전체화면 미지원 · 외부 브라우저 또는 홈 화면 앱에서 실행하세요.');}};
  const fullExitHandler=useRef(null);
  useEffect(()=>{const sync=()=>{const active=isFull();setFullscreen(active);if(active){fullWanted.current=true;fullLost.current=false;return;}if(fullManual.current){fullManual.current=false;return;}if(!fullWanted.current)return;if(document.hidden||fullAway.current||Date.now()-fullReturnAt.current<1000){fullLost.current=true;return;}fullExitHandler.current?.();};
    const away=()=>{fullAway.current=true;};const returned=()=>{fullAway.current=false;fullReturnAt.current=Date.now();if(fullWanted.current&&!isFull()){fullLost.current=true;void restoreFullscreen();}};const visibility=()=>{if(document.hidden)away();else returned();};const touch=()=>{if(fullLost.current&&fullWanted.current&&!isFull())void restoreFullscreen();};
    document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);document.addEventListener('visibilitychange',visibility);window.addEventListener('blur',away);window.addEventListener('focus',returned);window.addEventListener('pageshow',returned);window.addEventListener('pointerdown',touch,true);window.addEventListener('touchend',touch,true);sync();return()=>{document.removeEventListener('fullscreenchange',sync);document.removeEventListener('webkitfullscreenchange',sync);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',away);window.removeEventListener('focus',returned);window.removeEventListener('pageshow',returned);window.removeEventListener('pointerdown',touch,true);window.removeEventListener('touchend',touch,true);};},[]);
  const engineRef = useRef(null);
  useEffect(() => {
    const arena=arenaRef.current,canvas=canvasRef.current;
    if(!arena||!canvas)return;
    const fit=()=>{const w=arena.clientWidth,h=arena.clientHeight;if(w<1||h<1)return;const width=960,height=Math.max(120,Math.round(width*h/w));if(engineRef.current)engineRef.current.resize(width,height);else if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}};
    fit();const observer=new ResizeObserver(fit);observer.observe(arena);return ()=>observer.disconnect();
  }, []);
  const startLockRef = useRef(false);
  const rewardAction = useRef(null);
  const [musicMuted, setMusicMuted] = useState(false);
  const [rewardStatus, setRewardStatus] = useState("idle");
  const [testSeconds, setTestSeconds] = useState(5);
  const [revived, setRevived] = useState(false);
  const [rewardAttempt, setRewardAttempt] = useState(0);

  const [status, setStatus] = useState("READY");
  const [time, setTime] = useState(0);
  const [score, setScore] = useState(0);
  const [kills, setKills] = useState(0);
  const [hp, setHp] = useState(100);
  const [lesson, setLesson] = useState(() => {
    try { return openingPlan?.stage !== 'first' || betaMode || localStorage.getItem('defence-manager-tutorial') ? null : 'aim'; }
    catch { return betaMode ? null : 'aim'; }
  });
  const appliedRun = useRef(null);
  const [gold, setGold] = useState(START_GOLD);
  const [shop, setShop] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [storage,setStorage]=useState(Array(4).fill(null)),[storageSelected,setStorageSelected]=useState(-1);
  const [rainbow,setRainbow]=useState(0),[dragGhost,setDragGhost]=useState(null),[tutorial,setTutorial]=useState('');
  const dragRef=useRef(null),holdRef=useRef(null),tutorialTimer=useRef(null),shieldSeen=useRef(false);
  const showTutorial=msg=>{clearTimeout(tutorialTimer.current);setTutorial(msg);tutorialTimer.current=setTimeout(()=>setTutorial(''),5000);};
  const atPointer=ev=>{const e=engineRef.current,canvas=canvasRef.current;if(!e||!canvas)return null;const el=document.elementFromPoint(ev.clientX,ev.clientY),store=el?.closest('[data-storage-index]');if(store)return {kind:'storage',index:Number(store.dataset.storageIndex)};const r=canvas.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)return null;const x=(ev.clientX-r.left)*e.width/r.width,y=(ev.clientY-r.top)*e.height/r.height;const port=Array.from({length:e.slotCapacity},(_,i)=>({i,...portPosition(e,i)})).find(p=>Math.hypot(p.x-x,p.y-y)<=48);return port?{kind:'active',index:port.i}:null;};
  const beginDrag=(ev,from)=>{const e=engineRef.current;if(!e?.fleet.canMove()||fleetGuide||menuOpen||detailOpen||exitOpen||rewardOptions)return false;const unit=e.fleet.getAt(from);if(from.kind==='rainbow'?!e.fleet.rainbow:!unit)return false;ev.preventDefault();ev.currentTarget.setPointerCapture?.(ev.pointerId);const data={from,unit,pointer:ev.pointerId,x:ev.clientX,y:ev.clientY,active:false};dragRef.current=data;data.timer=setTimeout(()=>{if(dragRef.current===data){data.active=true;setDragGhost({...data});}},300);return true;};
  const moveDrag=ev=>{const d=dragRef.current;if(!d||d.pointer!==ev.pointerId)return false;if(d.active)setDragGhost({...d,x:ev.clientX,y:ev.clientY});return true;};
  const finishDrag=(ev,cancel=false)=>{const d=dragRef.current;if(!d||d.pointer!==ev.pointerId)return false;clearTimeout(d.timer);dragRef.current=null;setDragGhost(null);const e=engineRef.current;if(cancel||!e)return true;if(d.active){const to=atPointer(ev);if(to&&(d.from.kind==='rainbow'||e.fleet.getAt(d.from)===d.unit)&&e.fleet.moveUnit(d.from,to,true)){syncFleet(e);syncLife(e);safeSave();}}else if(d.from.kind==='storage'){selectStorage(d.from.index);}else if(d.from.kind==='active'){const i=e.fleet.units.findIndex(u=>u.slot===d.from.index);if(i>=0){e.fleet.selected=i;syncFleet(e);e.pause();setDetailOpen(true);}}return true;};
  const toggleBetaRelic=id=>{const e=engineRef.current;if(!e?.running||e.state.gameOver||!e.betaMode)return;e.betaUsed=true;if(e.lifeClaims.has(id)){e.lifeClaims.delete(id);e.betaDisabled.add(id);}else{e.betaDisabled.delete(id);e.lifeClaims.add(id);}e.speed=e.setSpeed(e.speed);setSpeed(e.speed);syncLife(e);setShop(e.getShop());safeSave();};
  const stopHold=(ev,cancel=false)=>{const h=holdRef.current;if(!h||(ev&&ev.pointerId!==h.pointer))return;clearTimeout(h.timer);clearInterval(h.interval);holdRef.current=null;if(!cancel&&!h.long&&h.orb){if(h.orb==='compact'){if(buyUpgrade(h.id))safeSave();}else setUpgradeChoice(h.id);}};
  const startHold=(ev,id,orb=false)=>{if(ev.button!==0)return;ev.preventDefault();ev.currentTarget.setPointerCapture?.(ev.pointerId);stopHold(null,true);const h={id,orb,long:false,pointer:ev.pointerId};holdRef.current=h;if(!orb)buyUpgrade(id);h.timer=setTimeout(()=>{if(holdRef.current!==h)return;h.long=true;if(!orb){h.interval=setInterval(()=>{if(holdRef.current===h)buyUpgrade(id);},100);return;}const e=engineRef.current;if(!e?.autoUpgradeUnlocked){showLock('합계 강화 Lv.20부터 자동 강화 가능');return;}if(e.toggleAutoUpgrade(id)){setShop(e.getShop());safeSave();}},orb?500:400);};
  useEffect(()=>()=>{stopHold(null,true);clearTimeout(tutorialTimer.current);clearTimeout(dragRef.current?.timer);clearTimeout(detailOpenTimer.current);},[]);
  const selectStorage=i=>{const e=engineRef.current;if(!e?.running||e.state.gameOver||fleetGuide||notice||rewardOptions||exitOpen||menuOpen||detailOpen||(e.state.paused&&!e.planning))return;if(!e.recruitmentUnlocked){showLock('합계 강화 Lv.50부터 해금됩니다.');return;}cancelMerge();cancelDiscard();e.fleet.selectStorage(i);syncFleet(e);};
  const [controlTab,setControlTab]=useState("upgrade");
  const [controlMode,setControlMode]=useState(0);const controlsCollapsed=controlMode!==0;const setControlsCollapsed=v=>setControlMode(v?2:0);const [trialExpanded,setTrialExpanded]=useState(false);
  const [recruitUnlocked,setRecruitUnlocked]=useState(false);
  const [bossKills,setBossKills]=useState(0);const [unlockToast,setUnlockToast]=useState(null);const bossSeen=useRef(0);
  useEffect(()=>{if(!unlockToast)return;const timer=setTimeout(()=>setUnlockToast(null),3200);return()=>clearTimeout(timer);},[unlockToast]);
  const [level,setLevel]=useState(1),[xpProgress,setXpProgress]=useState(0),[bossCountdown,setBossCountdown]=useState(null),[bossColor,setBossColor]=useState('red');
  const detailTap=useRef(null),detailOpenTimer=useRef(null);
  const [notice,setNotice]=useState(null),[exitOpen,setExitOpen]=useState(false),[rewardOptions,setRewardOptions]=useState(null),[result,setResult]=useState(null),[collection,setCollection]=useState(profile.collection||[]),[detailOpen,setDetailOpen]=useState(false);
  const resumeRef=useRef(resumeData),lastSave=useRef(0),lastProfile=useRef(""),profileBest=useRef(profile.best||0),resultRecorded=useRef(false),runKey=useRef(null);
  const saveRef=useRef(onSave);saveRef.current=onSave;
  const safeSave=()=>{const e=engineRef.current;if(e?.running&&!e.state.gameOver&&saveRef.current)Promise.resolve(saveRef.current(e.snapshot())).catch(()=>setScreenHint('저장 실패 · 연결을 확인해 주세요.'));};
  const exitOpenRef=useRef(false);const requestExit=()=>{if(exitBusy.current)return;if(exitOpenRef.current){closeExit();return;}const e=engineRef.current;if(e?.running&&!e.state.gameOver){stopHold(null,true);e.pause();e.planning=false;setFleetGuide(false);setGuidePlaying(false);setSettingsOpen(false);setMenuOpen(false);setDetailOpen(false);cancelDiscard();exitOpenRef.current=true;setExitOpen(true);}else onExit();};
  const closeExit=()=>{if(exitBusy.current)return;exitOpenRef.current=false;setExitOpen(false);setMenuOpen(false);setSettingsOpen(false);setManualPause(false);setDetailOpen(false);const e=engineRef.current;if(e){e.planning=false;if(!e.unlockNotice&&!e.rewardOptions&&!e.state.gameOver)e.resume();}};
  const exitBusy=useRef(false),[savingExit,setSavingExit]=useState(false);
  const confirmExit=async()=>{if(exitBusy.current)return;exitBusy.current=true;setSavingExit(true);setScreenHint('');const e=engineRef.current;if(e?.running&&!e.state.gameOver&&onSave){try{await onSave(e.snapshot());}catch{setScreenHint("저장 실패 · 다시 시도하세요.");exitBusy.current=false;setSavingExit(false);return;}}onExit();};

  const [captureCost, setCaptureCost] = useState(CAPTURE_COST);
  const [fleetNote, setFleetNote] = useState("전투 화면의 색상 도형을 터치해 영입");
  const [selectedSlot, setSelectedSlot] = useState(-1);
  const [synergies, setSynergies] = useState([]);
  const [abilities, setAbilities] = useState([]);
  const [fleetGuide, setFleetGuide] = useState(false);
  const [guidePlaying,setGuidePlaying]=useState(false);
  const musicVolume=audio.music,effectVolume=audio.effects;
  const changeAudio=(kind,value)=>{onAudio?.(kind,value);engineRef.current?.setAudioVolume(kind,value);};
  useEffect(()=>{engineRef.current?.setAudioVolume('music',audio.music);engineRef.current?.setAudioVolume('effects',audio.effects);},[audio.music,audio.effects]);
  const [autoMerge, setAutoMerge] = useState(false);
  const [mergeMode, setMergeMode] = useState(false);
  const [mergeTarget, setMergeTarget] = useState(-1);
  const [discardTarget, setDiscardTarget] = useState(null);
  const [replacementArmed,setReplacementArmed]=useState(false);
  const combinePreview=(a,b)=>{const color=relicMergeColor(a,b,engineRef.current?.lifeClaims);return color?{relic:color}:mergeResult(a,b);};
  const compatible = fleet.map((u,i)=>recruitUnlocked&&i!==selectedSlot && Boolean(combinePreview(fleet[selectedSlot],u)));
  const preview = mergeMode && selectedSlot>=0 && mergeTarget>=0 ? combinePreview(fleet[selectedSlot],fleet[mergeTarget]) : null;
  const cancelMerge = () => {setMergeMode(false);setMergeTarget(-1);};
  const confirmMerge = () => {const engine=engineRef.current;if(!preview||engine?.fleet.selected!==selectedSlot||!engine?.fleet.merge(selectedSlot,mergeTarget))return;cancelMerge();syncFleet(engine);syncLife(engine);safeSave();};
  const tryEvolution=()=>{const e=engineRef.current;if(!e||e.fleet.selected!==selectedSlot)return;const result=e.fleet.tryEvolution(selectedSlot);if(!result)return;cancelMerge();cancelDiscard();setGold(e.gold);syncFleet(e);syncLife(e);safeSave();};
  const syncFleet = (engine) => {
    engine.fleet.ensureSlots();setFleet(engine.fleet.units.map(u => ({slot:u.slot,shape:u.shape,colorId:u.colorId,attackType:DEFAULT_ATTACK[u.colorId],details:engine.fleet.unitDetails(u),combat:engine.fleet.combatStats(u),nextCombat:engine.fleet.combatStats(u,Math.min(10,(u.level||1)+1)),level:u.level||1,xp:u.xp||0,goal:engine.fleet.levelGoal(u),evolutionFailures:u.evolutionFailures||0})));
    setStorage(engine.fleet.storage.map(u=>u?{...u}:null));setRainbow(engine.fleet.rainbow);setStorageSelected(engine.fleet.storageSelected);
    setSelectedSlot(engine.fleet.selected);
    setReplacementArmed(Boolean(engine.fleet.replaceTarget));
    setFleetNote(engine.fleet.message);
    setCaptureCost(engine.fleet.cost);
    setSynergies(engine.fleet.activeSynergies);
    setAbilities(engine.fleet.activeAbilities);
  };
  const requestDiscard = () => {
    const engine=engineRef.current, index=engine?.fleet.selected;
    const unit=engine?.fleet.units[index];
    if(!engine?.running||(engine.state.paused&&!engine.planning)||!unit||mergeMode)return;
    engine.fleet.replaceTarget=null;setReplacementArmed(false);
    setDiscardTarget({index,unit});
  };
  const cancelDiscard = () => setDiscardTarget(null);
  const confirmDiscard = () => {
    const engine=engineRef.current;
    if(!discardTarget||!engine?.running||(engine.state.paused&&!engine.planning))return;
    engine.fleet.discard(discardTarget.index,discardTarget.unit);
    cancelDiscard();cancelMerge();syncFleet(engine);
  };
  const toggleAutoMerge = () => {
    const engine=engineRef.current;if(!engine?.running||(engine.state.paused&&!engine.planning))return;
    const next=!engine.fleet.autoMergeEnabled;engine.fleet.autoMergeEnabled=next;setAutoMerge(next);cancelMerge();cancelDiscard();
    engine.fleet.replaceTarget=null;engine.fleet.notify(`자동합성 ${next?'ON':'OFF'}`);if(next)engine.fleet.autoCombine();safeSave();
    syncFleet(engine);
  };
  const changeControls=(direction=1)=>{stopHold(null,true);const e=engineRef.current;if(!e?.running||(e.state.paused&&!e.planning)||e.state.gameOver)return;if(!controlsCollapsed){cancelMerge();cancelDiscard();if(e.fleet.replaceTarget){e.fleet.cancelReplacement();syncFleet(e);}}setControlMode(v=>Math.max(0,Math.min(2,v+direction)));};
  const controlSwipe=useRef(null);
  const switchControlTab = (tab) => {
    if(fleetGuide)return;if((tab==='capture'||tab==='revival')&&!recruitUnlocked){showLock('합계 강화 Lv.50부터 해금됩니다.');return;}setControlsCollapsed(false);if(tab===controlTab)return;
    cancelMerge();cancelDiscard();
    const engine=engineRef.current;
    if(engine?.fleet.replaceTarget){engine.fleet.cancelReplacement();syncFleet(engine);}
    setControlTab(tab);
  };
  const captureEnemy = (event) => {
    const engine = engineRef.current;
    if (!engine?.running || (engine.state.paused&&!engine.planning)||detailOpen||menuOpen||exitOpen||fleetGuide||notice||rewardOptions||detailTap.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scaleX = rect.width / engine.width, scaleY = rect.height / engine.height;
    if (!(scaleX > 0 && scaleY > 0)) return;
    const x = (event.clientX - rect.left) / scaleX;
    const y = (event.clientY - rect.top) / scaleY;
    if (x < 0 || x > engine.width || y < 0 || y > engine.height) return;
    if(engine.recruitmentUnlocked&&engine.fleet.storageSelected>=0){const port=Array.from({length:engine.slotCapacity},(_,i)=>({i,...portPosition(engine,i)})).find(p=>Math.hypot(p.x-x,p.y-y)<=47);if(port){engine.fleet.swapStorage(engine.fleet.storageSelected,port.i);syncFleet(engine);syncLife(engine);safeSave();return;}}
    const ref=atPointer(event);if(ref?.kind==='active'){const u=engine.fleet.units.find(u=>u.slot===ref.index);if(u){event.preventDefault();event.stopPropagation();detailTap.current={pointer:event.pointerId,slot:u.slot,x:event.clientX,y:event.clientY};event.currentTarget.setPointerCapture?.(event.pointerId);return;}}
    if(aimPointer.current!==null&&aimPointer.current!==event.pointerId)return;engine.aimAt(x,y);engine.manualAim=true;if (lesson === 'aim') setLesson('upgrade');
    aimPointer.current=event.pointerId;event.currentTarget.setPointerCapture?.(event.pointerId);
    const captured=engine.recruitmentUnlocked&&!mergeMode&&!discardTarget&&engine.fleet.captureAt(x,y,Math.min(18, 6/Math.min(scaleX,scaleY)));
    setGold(engine.gold); syncFleet(engine);syncQueue(engine);if(captured){showTutorial(engine.fleet.message);safeSave();}
  };
  const moveAim=event=>{const tap=detailTap.current;if(tap?.pointer===event.pointerId){if(Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>12)tap.cancelled=true;return;}if(moveDrag(event))return;const e=engineRef.current;if(!e||aimPointer.current!==event.pointerId)return;const r=event.currentTarget.getBoundingClientRect();if(r.width&&r.height)e.aimAt((event.clientX-r.left)*e.width/r.width,(event.clientY-r.top)*e.height/r.height);};
  const releaseAim=event=>{const tap=detailTap.current;if(tap?.pointer===event.pointerId){detailTap.current=null;event.preventDefault();event.stopPropagation();if(event.type==='pointerup'&&!tap.cancelled){clearTimeout(detailOpenTimer.current);detailOpenTimer.current=setTimeout(()=>{const e=engineRef.current;if(!e?.running||e.state.gameOver||e.unlockNotice||e.rewardOptions)return;const i=e.fleet.units.findIndex(u=>u.slot===tap.slot);if(i>=0){e.fleet.selected=i;syncFleet(e);e.pause();setDetailOpen(true);}},60);}return;}if(finishDrag(event,event.type!=='pointerup'))return;if(aimPointer.current!==event.pointerId)return;aimPointer.current=null;if(engineRef.current)engineRef.current.manualAim=false;};
  const selectSlot = (index) => {
    const engine = engineRef.current;
    if (!engine?.running || (engine.state.paused&&!engine.planning)) return;
    cancelDiscard();
    if(mergeMode && selectedSlot>=0){if(index===selectedSlot)setMergeTarget(-1);else if(compatible[index])setMergeTarget(index);return;}
    engine.fleet.select(index); syncFleet(engine);
  };
  const toggleGuide = () => {
    const engine = engineRef.current;
    if (!engine?.running) return;
    cancelDiscard();cancelMerge();
    if(fleetGuide){setFleetGuide(false);setGuidePlaying(false);if(!engine.unlockNotice&&!engine.rewardOptions&&!exitOpen&&!detailOpen){if(manualPause)engine.planning=true;else engine.resume();}return;}
    if((engine.state.paused&&!engine.planning)||engine.state.gameOver)return;
    engine.pause();setGuidePlaying(false);setFleetGuide(true);
  };
  const openStats=()=>{const e=engineRef.current;if(!e?.running||e.state.gameOver||fleetGuide||menuOpen||notice||rewardOptions||exitOpen||detailOpen||manualPause)return;stopHold(null,true);e.pause();e.planning=false;setGuidePlaying(false);setFleetGuide('stats');};
  const openBuffs=()=>{const e=engineRef.current;if(!e?.running||e.state.gameOver||fleetGuide||menuOpen||notice||rewardOptions||exitOpen||detailOpen||(e.state.paused&&!e.planning))return;stopHold(null,true);e.pause();e.planning=false;setGuidePlaying(false);setFleetGuide('buffs');syncLife(e);};
  const openRelics=()=>{const e=engineRef.current;if(!e?.running||e.state.gameOver||fleetGuide||menuOpen||notice||rewardOptions||exitOpen||detailOpen||(e.state.paused&&!e.planning))return;cancelMerge();cancelDiscard();e.pause();e.planning=false;setGuidePlaying(false);setFleetGuide('relics');};
  const openCollection=()=>{const e=engineRef.current;if(!e?.running||(e.state.paused&&!e.planning)||e.state.gameOver)return;cancelMerge();cancelDiscard();e.pause();e.planning=false;setGuidePlaying(false);setFleetGuide('collection');};
  const toggleGuidePlay=()=>{const e=engineRef.current;if(!e?.running||e.state.gameOver||e.unlockNotice||e.rewardOptions||exitOpen||detailOpen)return;if(e.state.paused){setManualPause(false);e.planning=false;e.resume();setGuidePlaying(true);}else{e.pause();setGuidePlaying(false);safeSave();}};
  const [maxHp, setMaxHp] = useState(100);
  const [wave, setWave] = useState(1);

  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const togglePause=()=>{const e=engineRef.current;if(!e?.running||e.state.gameOver||fleetGuide||exitOpen||menuOpen||notice||rewardOptions||detailOpen)return;if(manualPause){setManualPause(false);e.planning=false;e.resume();}else if(!e.state.paused){stopHold(null,true);aimPointer.current=null;e.manualAim=false;e.pause();e.planning=false;setManualPause(true);safeSave();}};
  const openMenu=()=>{const e=engineRef.current;if(!e?.running||e.state.gameOver||fleetGuide||notice||rewardOptions||detailOpen)return;e.pause();e.planning=false;setMenuOpen(true);};
  const closeMenu=()=>{setMenuOpen(false);setSettingsOpen(false);setManualPause(false);const e=engineRef.current;if(e){e.planning=false;if(!e.unlockNotice&&!e.rewardOptions)e.resume();}};
  useEffect(()=>{if(!started)return;const save=()=>{try{safeSave();}catch{}};const hide=()=>{if(document.hidden)save();};window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',hide);return()=>{window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',hide);};},[started,accountId]);
  const exitRef=useRef(requestExit);exitRef.current=requestExit;
  const lastBack=useRef({time:0,source:''});
  const handleBack=source=>{const now=Date.now(),last=lastBack.current;if(now-last.time<180&&last.source!==source)return;lastBack.current={time:now,source};exitRef.current();};
  fullExitHandler.current=()=>{if(started){fullLost.current=true;handleBack('fullscreen');}};
  useEffect(()=>{if(!started)return;const marker={...history.state,starRushGuard:true,starRushRun:engineRef.current?.runId};const arm=()=>{try{history.pushState(marker,'',location.href);}catch{}};arm();const back=()=>{arm();handleBack('history');};const key=ev=>{if((ev.key==='Escape'||ev.key==='BrowserBack'||ev.key==='GoBack')&&!ev.repeat){ev.preventDefault();ev.stopPropagation();handleBack('key');}};window.addEventListener('popstate',back);window.addEventListener('keydown',key,true);return()=>{window.removeEventListener('popstate',back);window.removeEventListener('keydown',key,true);};},[started]);
  const acknowledgeUnlock=()=>{const e=engineRef.current;if(!e?.recruitmentUnlocked)return;e.unlockNotice=false;e.unlockShown=true;e.ensureFirstRecruit();setNotice(null);setControlTab('upgrade');setControlsCollapsed(false);if(!exitOpen&&!e.rewardOptions)e.resume();safeSave();};
  const [autoReward,setAutoReward]=useState(()=>{try{return localStorage.getItem('star-rush-auto-reward')==='1';}catch{return false;}}),[rewardSeconds,setRewardSeconds]=useState(3);const chooseReward=id=>{const e=engineRef.current;if(e?.chooseReward(id)){setRewardOptions(null);setManualPause(false);e.planning=false;setHp(Math.ceil(e.player.hp));setMaxHp(Math.round(e.player.maxHp));setShop(e.getShop());syncFleet(e);syncLife(e);if(!exitOpen&&!e.unlockNotice&&!fleetGuide)e.resume();safeSave();}};
  const [rewardPriority,setRewardPriority]=useState(()=>{try{const a=JSON.parse(localStorage.getItem('star-rush-reward-priority')||'[]');return [0,1,2].map(i=>Object.hasOwn(BOSS_BUFFS,a[i])?a[i]:'');}catch{return ['','',''];}});const priorityRef=useRef(rewardPriority);priorityRef.current=rewardPriority;const changePriority=(i,id)=>{const next=rewardPriority.map((v,j)=>j===i?id:id&&v===id?'':v);setRewardPriority(next);try{localStorage.setItem('star-rush-reward-priority',JSON.stringify(next));}catch{}};const rewardChooseRef=useRef(chooseReward);rewardChooseRef.current=chooseReward;const rewardKey=rewardOptions?.join('|')||'';
  useEffect(()=>{setRewardSeconds(3);if(!started||!autoReward||!rewardKey||exitOpen||notice)return;let left=3;const timer=setInterval(()=>{if(document.hidden)return;left--;setRewardSeconds(left);if(left<=0){clearInterval(timer);const opts=engineRef.current?.rewardOptions;if(opts?.length)rewardChooseRef.current(priorityRef.current.find(id=>opts.includes(id))||opts[Math.floor(Math.random()*opts.length)]);}},1000);return()=>clearInterval(timer);},[started,autoReward,rewardKey,exitOpen,notice]);
  const quickBoss=()=>{const e=engineRef.current;if(e?.quickBoss()){setBossCountdown(null);safeSave();}};


  // Prevent browser scroll/refresh gestures only while the game is active.
  useEffect(() => {
    if (!started) return;
    const root = document.documentElement;
    root.classList.add("star-breaker-playing");
    const preventPageGesture = (event) => {
      if (event.cancelable && !event.target.closest?.(".fleet-guide,.v20-modal,.v20-result,.fleet-controls-panels,.game-guide,.queue-editor")) event.preventDefault();
    };
    document.addEventListener("touchmove", preventPageGesture, { passive: false });
    return () => {
      document.removeEventListener("touchmove", preventPageGesture);
      root.classList.remove("star-breaker-playing");
    };
  }, [started]);

  const startGame = (event) => {
    event?.preventDefault?.();
    if (startLockRef.current || started) return;
    startLockRef.current = true;
    if(event&&!document.fullscreenElement&&!document.webkitFullscreenElement)void toggleFullscreen();
    if (engineRef.current) {
      engineRef.current.destroy();
    }

    const canvas = canvasRef.current;
    if (!canvas) { startLockRef.current = false; return; }

    const engine = new GameEngine(canvas, {...GAME_CONFIG,betaMode,achievements:profile.achievements||[],achievementLevels:profile.achievementLevels||{},onAchievements:(ids,gained)=>{onProfile?.({achievements:ids});showTutorial('🏆 업적 달성! '+gained.map(a=>a.name).join(' · '));}});

    engineRef.current = engine;engine.locale=locale;
    setSpeed(engine.setSpeed(1));setManualPause(false);setMenuOpen(false);setSettingsOpen(false);setControlsCollapsed(false);
    seenHitRef.current=-Infinity;
    engine.fleet.autoMergeEnabled=autoMerge;

    engine.musicMuted = musicMuted;engine.setAudioVolume('music',musicVolume);engine.setAudioVolume('effects',effectVolume);setFleetGuide(false);setGuidePlaying(false);
    const continuing=Boolean(resumeRef.current);if(resumeRef.current){try{engine.restore(resumeRef.current);}catch(err){engine.destroy();engineRef.current=null;startLockRef.current=false;setScreenHint(err.message);return;}resumeRef.current=null;}
    engine.start();shieldSeen.current=!!engine.shieldHintSeen;if(!continuing){showTutorial(betaMode?'BETA · 전체 슬롯·배속 해금! 좌우 원을 길게 눌러 자동 강화.':'합계 강화 Lv.20 자동 강화 · Lv.50 부하 영입 해금.');}if(continuing){engine.pause();engine.planning=true;setManualPause(true);}syncQueue(engine);setSpeed(engine.speed);if(engine.unlockNotice||engine.rewardOptions)engine.pause();lifeSeen.current={earned:engine.livesEarned,used:engine.livesUsed,relicCount:engine.lifeProgress.relicCount,ids:[...engine.lifeClaims]};setLifeEvents([]);setLife(engine.lifeProgress);
    resultRecorded.current=false;lastSave.current=Date.now();setNotice(engine.unlockNotice?'unlock':null);setRewardOptions(engine.rewardOptions);setLevel(engine.state.level);setXpProgress(engine.state.xp/engine.state.xpToNextLevel);setRecruitUnlocked(engine.recruitmentUnlocked);setBossKills(engine.bossKills);bossSeen.current=engine.bossKills;setUnlockToast(null);setAutoMerge(engine.fleet.autoMergeEnabled);

    setTime(Math.floor(engine.state.elapsedTime));
    setScore(engine.state.score);
    setKills(engine.state.kills);
    setHp(Math.ceil(engine.player.hp));
    cancelMerge();
    cancelDiscard();
    setGold(engine.gold);
    syncFleet(engine);
    setFleetGuide(false);
    setControlTab('upgrade');
    setShop(engine.getShop());
    setMaxHp(Math.round(engine.player.maxHp));
    setWave(1+Math.floor(engine.state.elapsedTime/30));

    setStatus("PLAYING");
    setStarted(true);
    setGameOver(false);
    setRevived(engine.revived);setResult(null);setExitOpen(false);setDetailOpen(false);
    setRewardStatus("idle");
  };

  useEffect(() => {
    if (autoStart) startGame();
  }, [autoStart]);

  const applyRevive = (engine) => {
    if (engineRef.current !== engine || !engine?.revive()) return false;
    startLockRef.current = true;
    setRevived(true);resultRecorded.current=false;safeSave();
    setRewardStatus("idle");
    setGameOver(false);
    setTime(Math.floor(engine.state.elapsedTime));
    setHp(Math.ceil(engine.player.hp));setLife(engine.lifeProgress);
    setStatus("PLAYING");
    setStarted(true);
    return true;
  };

  useEffect(() => {
    if (!gameOver || revived || !engineRef.current?.lives) return;
    const engine = engineRef.current;
    if (!engine || engine.revived) return;
    let active = true;
    rewardAction.current = null;
    if (isTestReward) {
      setRewardStatus("available");
    } else {
      setRewardStatus("loading");
      prepareReward({
        onAvailable: (show) => {
          if (!active) return;
          rewardAction.current = show;
          setRewardStatus("available");
        },
        onFinished: (viewed) => {
          if (!active || engineRef.current !== engine) return;
          rewardAction.current = null;
          if (viewed) applyRevive(engine);
          else setRewardStatus("unavailable");
        },
      });
    }
    return () => { active = false; rewardAction.current = null; };
  }, [gameOver, revived, rewardAttempt]);

  useEffect(() => {
    if (rewardStatus !== "test") return;
    const timer = window.setInterval(() => setTestSeconds((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [rewardStatus]);

  const watchReward = () => {
    if (rewardStatus !== "available") return;
    if (isTestReward) {
      setTestSeconds(5);
      setRewardStatus("test");
    } else if (rewardAction.current) {
      const show = rewardAction.current;
      rewardAction.current = null;
      setRewardStatus("watching");
      show();
    }
  };

  const toggleMusic = () => {
    const next = !musicMuted;
    setMusicMuted(next);
    engineRef.current?.setMusicMuted(next);
  };

  // Mobile browsers may require a direct gesture before unlocking audio.
  const unlockMusic = () => {
    const engine = engineRef.current;
    if (engine?.running && !musicMuted && engine.audioContext?.state === "suspended") engine.initAudio();
  };

  const buyUpgrade = (id) => {
    const engine = engineRef.current;
    if (!engine?.buyUpgrade(id)) return false;
    if (lesson === 'upgrade') {
      setLesson(null);
      try { localStorage.setItem('defence-manager-tutorial', 'done'); } catch {}
      showTutorial(introText[locale].done);
    }
    setGold(engine.gold);
    setShop(engine.getShop());
    setHp(Math.ceil(engine.player.hp));
    setMaxHp(Math.round(engine.player.maxHp));return true;
  };

  useEffect(() => {
    if (!started || !engineRef.current) return;

    const timer = setInterval(() => {
      const engine = engineRef.current;

      if (!engine) return;
      if (openingPlan && ['armed','free'].includes(openingPlan.stage) && engine.running && !engine.state.paused && !engine.state.gameOver && engine.state.elapsedTime >= 15 && appliedRun.current !== engine.runId && engine.openingPlanApplied !== true && engine.buyUpgrade(openingPlan.target)) {
        appliedRun.current = engine.runId;
        engine.openingPlanApplied = true;
        setShop(engine.getShop());
        if (openingPlan.stage === 'armed') {
          showTutorial('플랜이 첫 강화를 구매했습니다. 이제 자유롭게 지휘하세요.');
          onPlanApplied();
        }
        safeSave();
      }
      if(!shieldSeen.current&&(engine.shieldEncountered||engine.enemies.some(v=>v.alive&&v.trialArmor>0))){shieldSeen.current=true;engine.shieldHintSeen=true;showTutorial('🛡 보호막 적! 공격 1회마다 보호막 1 감소. 보호막을 없애야 체력이 줄어듭니다.');}
      for(const enemy of engine.enemies)if(enemy.trialId)enemy.trialLabel=({ko:'시련 보스',en:'Trial Boss',ja:'試練ボス',zh:'试炼首领',es:'Jefe de prueba',fr:'Boss d’épreuve',de:'Prüfungsboss',pt:'Chefe de desafio'})[locale]||'Trial Boss';setTime(Math.floor(engine.state.elapsedTime));syncLife(engine);syncQueue(engine);setBossKills(engine.bossKills);if(engine.bossKills>bossSeen.current){const labels={7:'챕터 2 진입!',9:'부하 슬롯 2 개방!',11:'부하 슬롯 3 개방!',13:'부하 슬롯 4 개방!',15:'부하 슬롯 5 개방!',17:'부하 슬롯 6 개방!'};const label=(!engine.betaMode&&labels[engine.bossKills])||(engine.bossKills%7===0?chapterLabel(chapterNumber(engine.bossKills),locale):null);if(label)setUnlockToast(label);bossSeen.current=engine.bossKills;}
      setScore(engine.state.score);
      setKills(engine.state.kills);
      setHp(Math.ceil(engine.player.hp));
      if(engine.lastHitTime>seenHitRef.current){seenHitRef.current=engine.lastHitTime;damageFlashRef.current?.animate?.([{opacity:0.72},{opacity:0}],{duration:320,easing:"ease-out"});}
      setGold(engine.gold);
      syncFleet(engine);
      setShop(engine.getShop());
      setMaxHp(Math.round(engine.player.maxHp));
      setWave(1 + Math.floor(engine.state.elapsedTime / 30));
      setLevel(engine.state.level);setRecruitUnlocked(engine.recruitmentUnlocked);setXpProgress(engine.state.xp/engine.state.xpToNextLevel);const left=Math.ceil(engine.nextBossTime-engine.state.elapsedTime);setBossCountdown(!engine.enemies.some(v=>v.alive&&v.isBoss&&!v.trialId)?Math.max(0,left):null);setBossColor(BOSS_COLOR_ORDER[engine.bossSpawnCount%BOSS_COLOR_ORDER.length]);
      if(engine.unlockNotice){setNotice('unlock');setFleetGuide(false);setGuidePlaying(false);}if(engine.rewardOptions){setRewardOptions(engine.rewardOptions);setFleetGuide(false);setGuidePlaying(false);}
      // V43 no persistent collection UI or collection profile writes.
      if(engine.running&&!engine.state.gameOver&&Date.now()-lastSave.current>=30000){lastSave.current=Date.now();safeSave();}
      if (engine.state.gameOver) {
        setManualPause(false);setMenuOpen(false);setSettingsOpen(false);setFleetGuide(false);setGuidePlaying(false);cancelDiscard();cancelMerge();setNotice(null);setRewardOptions(null);setExitOpen(false);setDetailOpen(false);
        if(!resultRecorded.current){resultRecorded.current=true;const best=profileBest.current,shards=runShardReward({time:engine.state.elapsedTime,bossKills:engine.bossKills,relicCount:engine.lifeProgress.relicCount,beta:engine.betaUsed});setResult({shards,score:engine.state.score,kills:engine.state.kills,level:engine.state.level,time:Math.floor(engine.state.elapsedTime),bossKills:engine.bossKills,recruits:engine.fleet.captureCount,gold:engine.totalGold,bonusGold:engine.bonusGold,damageStats:{...engine.damageStats},hex:engine.fleet.units.filter(u=>u.shape==='hexagon').length,beta:engine.betaUsed,record:!engine.betaUsed&&engine.state.score>best});if(!engine.betaUsed)profileBest.current=Math.max(best,engine.state.score);if(!engine.betaUsed)onProfile?.({best:profileBest.current,finishedRun:{id:engine.runId,shards}});onClear?.();}
            setStatus("GAME OVER");
        setGameOver(true);
        setStarted(false);
        startLockRef.current = false;
      }
    }, 100);

    return () => clearInterval(timer);
  }, [started,accountId]);

  useEffect(() => {
    return () => {
      engineRef.current?.destroy();
      engineRef.current = null;
      // React StrictMode replays effects in development. Allow a fresh engine.
      startLockRef.current = false;
    };
  }, []);

  return localizeTree(
    <main ref={screenRef} onPointerDown={unlockMusic} className={`tower-screen ${started ? "tower-active" : ""} ${fullscreen?"tower-fullscreen":""}`}>
      <div ref={damageFlashRef} className="tower-damage-flash" aria-hidden="true"/>
      <div className="tower-shell">
        <header className="tower-top">
          <div className="real-time-clock v53-clock" aria-label="현재 시각">{clock}</div>
          <div className="tower-title v43-title"><button className="tower-guide-button" onClick={toggleGuide} disabled={!started||Boolean(notice||rewardOptions||exitOpen||detailOpen)} aria-label="게임 설명">설명</button><strong className="rush-wordmark">✦ 디펜스 매니저 {betaMode?"BETA":"✦"}</strong><div className="tower-actions"><button type="button" className="v41-relic-button" onClick={openRelics} disabled={!started||fleetGuide||menuOpen||Boolean(notice||rewardOptions||exitOpen||detailOpen)} aria-label="유물 현황">✦ 유물 {life.relicCount||0}/11</button><button type="button" className="v49-fullscreen-toggle" onClick={toggleFullscreen} aria-label={fullscreen?'전체화면 해제':'전체화면 전환'} title={fullscreen?'전체화면 해제':'전체화면 전환'} aria-pressed={fullscreen}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{fullscreen?<path d="M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5"/>:<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>}</svg></button><button className="tower-pause-button" onClick={openMenu} disabled={!started||fleetGuide||Boolean(notice||rewardOptions||exitOpen||detailOpen)} aria-label="메뉴">☰</button></div></div>
          {screenHint && <div className="screen-hint" role="status">{screenHint}<button onClick={()=>setScreenHint("")}>×</button></div>}
          <div className="compact-status"><span>{chapterLabel(chapterNumber(bossKills),locale)} · {chapterProgress(bossKills)}/7</span><span>{String(Math.floor(time/60)).padStart(2,"0")}:{String(time%60).padStart(2,"0")}</span><b>{score.toLocaleString(locale)} <small>PTS</small></b>{recruitUnlocked&&<span>Lv.{level}</span>}</div>
          <div className="tower-vitals"><div className="tower-hp" role="meter" aria-label="체력" aria-valuemin={0} aria-valuemax={maxHp} aria-valuenow={hp}><div style={{width:`${Math.max(0,Math.min(100,hp/maxHp*100))}%`}}/><span className="v52-hp-value">♥ {hp}/{maxHp} <small>+{(engineRef.current?.healRate||0).toLocaleString(locale,{maximumFractionDigits:2})}/s</small></span></div><div className="tower-gold"><b>◆ {gold.toLocaleString(locale,{maximumFractionDigits:1})}</b><small> +{(engineRef.current?.goldRate||0).toLocaleString(locale,{maximumFractionDigits:2})}/s</small></div><div className="tower-speed" role="group" aria-label="게임 배속"><button type="button" onClick={togglePause} aria-label={manualPause?'전투 계속하기':'일시정지'} aria-pressed={manualPause} disabled={!started||fleetGuide||menuOpen||Boolean(notice||rewardOptions||exitOpen||detailOpen)}>{manualPause?'▶':'Ⅱ'}</button>{[.5,1,2,3,4,5].map(n=><button key={n} type="button" aria-pressed={speed===n} disabled={!started||manualPause||fleetGuide||menuOpen||Boolean(notice||rewardOptions||exitOpen||detailOpen)} data-locked={!(life.speeds||[.5,1]).includes(n)} title={!(life.speeds||[.5,1]).includes(n)?'함대 편성 해금':'×'+n} onClick={()=>changeSpeed(n)}>×{n}</button>)}</div></div>
          {<div className="tower-life compact-life"><strong>✦ 부활 {life.lives}/5</strong><b>DMG ×{life.multiplier.toLocaleString(locale)}</b><button className="v43-toggle" aria-pressed={!!engineRef.current?.bossPriority} onClick={()=>{const e=engineRef.current;if(e){e.bossPriority=!e.bossPriority;syncLife(e);safeSave();}}}>보스우선 {engineRef.current?.bossPriority?'ON':'OFF'}</button><button type="button" className="v51-buff-toggle" onClick={openBuffs} disabled={!started||!!(fleetGuide||menuOpen||notice||rewardOptions||exitOpen||detailOpen)} aria-label="보스 버프 현황">⚡ 버프 {Object.values(life.bossBuffs||{}).filter(n=>n>0).length}/6</button><button type="button" className="v51-buff-toggle v52-stats-toggle" onClick={openStats} disabled={!started||!!(fleetGuide||menuOpen||notice||rewardOptions||exitOpen||detailOpen||manualPause)} aria-label="전투 통계">▤ 통계</button>{life.invulnerable>0&&<small className="life-shield">🛡 {life.invulnerable}s</small>}</div>}

        </header>
        <div ref={arenaRef} className="tower-arena">
          {started&&!gameOver&&engineRef.current?.recruitableBoss&&<button type="button" className="v44-boss-recruit" disabled={gold<100||manualPause||Boolean(fleetGuide||menuOpen||detailOpen||exitOpen)||!engineRef.current.fleet.canRecruit('pentagon',engineRef.current.recruitableBoss.colorId==='indigo'?'blue':engineRef.current.recruitableBoss.colorId)} onClick={()=>{const e=engineRef.current,b=e?.recruitableBoss;if(!b)return;e.fleet.captureBoss(b);setGold(e.gold);syncFleet(e);syncLife(e);showTutorial(e.fleet.message);safeSave();}}>⬠ 보스 영입 · 100 G <small>5% · 1회</small></button>}
          {started && lesson && !gameOver && !manualPause && !fleetGuide && !notice && !rewardOptions && !menuOpen && !exitOpen && <div className="v42-tutorial" style={{pointerEvents:"none"}} role="status">{introText[locale][lesson]}</div>}
          {started&&!lesson&&tutorial&&<div className="v42-tutorial" role="status">{tutorial}</div>}
          {started&&lockToast&&<div className="v37-lock-toast" role="status">{lockToast}</div>}

          {started&&<div className={`v53-trial-hud ${trialExpanded?"v54-trial-expanded":"v54-trial-mini"}`}><div className="v53-trial-heading"><button type="button" className="v54-trial-toggle" onClick={()=>setTrialExpanded(v=>!v)} aria-expanded={trialExpanded}>시련 {(life.trials||[]).filter(t=>t.status==='won').length}/5 {trialExpanded?"▴":"▾"}</button></div>{(life.trials||[]).filter(t=>t.status==='active'||(t.status==='ready'&&!(life.trials||[]).some(v=>v.status==='active'))).slice(0,1).map(t=><div key={t.id} className="v53-trial-card"><div className="v53-trial-main"><strong>시련 {t.id}</strong><b data-urgent={t.left<=10}>{Math.floor(t.left/60)}:{String(t.left%60).padStart(2,'0')}</b></div><div className="v53-trial-meta"><span>HP {(t.status==='active'?Math.ceil(engineRef.current?.enemies.find(v=>v.alive&&v.trialId===t.id)?.hp??t.hp):t.hp).toLocaleString(locale)}</span>{(t.id===2||t.id===5)&&<span>🛡 {t.status==='active'?(engineRef.current?.enemies.find(v=>v.alive&&v.trialId===t.id)?.trialArmor||0):t.id===2?12:24}</span>}</div>{t.status==='active'?<span className="v53-trial-active">전투 중</span>:<button type="button" disabled={manualPause||!!(fleetGuide||menuOpen||exitOpen||notice||rewardOptions||detailOpen)} onClick={()=>{const e=engineRef.current;if(e?.startTrial(t.id)){syncLife(e);safeSave();}}}>도전</button>}</div>)}<div className="v53-trial-dots">{(life.trials||[]).map(t=><span key={t.id} data-status={t.status} title={'시련 '+t.id}>{t.id}</span>)}</div><label className="v53-trial-auto"><input type="checkbox" defaultChecked={!!engineRef.current?.autoTrial} onChange={ev=>{const e=engineRef.current;if(e){e.autoTrial=ev.target.checked;safeSave();}}}/>자동 도전</label></div>}

          {started&&unlockToast&&<div className="boss-unlock-toast" role="status">✦ {unlockToast}</div>}
          {started&&lifeEvent&&<div className="life-event" role="status"><strong>{lifeEvent.kind==="revive"?"부활 성공!":lifeEvent.kind==='relic'?lifeEvent.relics[0].name+' 유물 해금!':'부활 코어 획득!'}</strong><span>{lifeEvent.kind==="revive"?`DMG ×${lifeEvent.value.toLocaleString(locale)}`:`✦ +${lifeEvent.value}`}</span>{lifeEvent.kind==='relic'&&lifeEvent.relics?.map(r=><small key={r.id}>{r.effect}</small>)}{lifeEvent.kind==='earned'&&<small>사망 시 1회 부활 · 부활 후 모든 공격 피해 ×2</small>}</div>}
          <canvas ref={canvasRef} width={GAME_CONFIG.width} height={GAME_CONFIG.height} onPointerDown={captureEnemy} onPointerMove={moveAim} onPointerUp={releaseAim} onPointerCancel={releaseAim} onLostPointerCapture={releaseAim} style={{touchAction:'none'}} aria-label="전투 화면: 색상 도형을 터치해 영입. 흰색 원형은 영입 불가" />
          {started&&bossCountdown!==null&&!rewardOptions&&!exitOpen&&<div className="v50-next-boss"><span style={{color:BOSS_COLORS[bossColor].hex}}>{BOSS_COLORS[bossColor].name} 보스 · {bossCountdown}초</span><button type="button" disabled={manualPause||!!(menuOpen||fleetGuide||detailOpen||notice)} onClick={quickBoss}>⚡ 즉시 소환</button></div>}
          {started&&recruitUnlocked&&fleet.length===0&&recruitQueue.length===0&&<div className="recruit-first-hint">{gold<captureCost?`영입 골드 ${captureCost.toLocaleString()} 필요 · 적을 처치하세요`:"전투 화면의 색깔 도형을 직접 터치하세요"}</div>}
          {started && abilities.length > 0 && <aside className="fleet-ability-hud" aria-label="활성 부하 특수능력">{abilities.map(a=><div key={a.id} style={{color:a.id==='black'?'#c4c7e3':COLORS[a.id]?.hex||'#ffd66b'}}><span className="ability-dot">●</span> {a.label}</div>)}</aside>}
          {!started && (
            <div style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              background: "rgba(8,11,24,0.82)"
            }}>
              <h2 style={{
                color: "#8cecff",
                letterSpacing: "3px"
              }}>
                {gameOver ? "MISSION ENDED" : "READY TO FIGHT?"}
              </h2>

              {gameOver&&result&&<div className="v20-result"><strong>{result.score.toLocaleString()} SCORE</strong>{result.record&&<b>개인 최고 기록!</b>}{openingPlan?.stage==="first"&&<b style={{color:"#8cecff"}}>첫 출격 완료 · 지휘 플랜과 연구소 해금!</b>}{result.beta&&<b>베타 테스트 · 기록 제외</b>}{!result.beta&&<b className="v47-result-shards">✦ 별의 조각 {result.shards||0}개 획득</b>}<small>생존 {Math.floor(result.time/60)}m {result.time%60}s · Lv.{result.level}</small><small>적 {result.kills} · 보스 {result.bossKills} · 영입 {result.recruits}회</small><small>육각 {result.hex}/6 · 누적 골드 {result.gold.toLocaleString(locale,{maximumFractionDigits:1})}</small><small>추가 골드 {Number((result.bonusGold||0).toFixed(1))}</small><div style={{maxHeight:100,overflowY:'auto'}}>{Object.entries(result.damageStats||{}).sort((a,b)=>b[1]-a[1]).map(([name,d])=><div key={name}>{name} · 피해 {Number(d.toFixed(1))} · DPS {Number((d/Math.max(1,result.time)).toFixed(1))}</div>)}</div><small>부활 코어 {life.earned} · 사용 {life.used} · DMG ×{life.multiplier.toLocaleString()}</small></div>}

              {false && gameOver && !revived && (
                <div style={{display:"grid",gap:"8px",maxWidth:"90%",justifyItems:"center"}}>
                  <p style={{margin:"0",fontSize:"13px",color:"#d6e9ff"}}>한 판에 1회 · 체력 100% 회복 · 10초 무적<br />기존 점수·부하 및 강화 유지</p>
                  {rewardStatus === "available" && <button onClick={watchReward} style={{background:"#ffd66b",color:"#171324",border:0,borderRadius:"10px",padding:"13px 18px",fontWeight:800,cursor:"pointer"}}>{isTestReward ? "▶ 테스트 광고로 부활" : "▶ 광고 보고 부활"}</button>}
                  {rewardStatus === "test" && <div style={{padding:"12px",background:"#20243a",borderRadius:"10px",display:"grid",gap:"8px"}}>
                    <strong>모의 광고 (실제 광고 아님)</strong>
                    <span>{testSeconds > 0 ? `${testSeconds}초 후 부활 가능` : "테스트 시청 완료"}</span>
                    {testSeconds === 0 && <button onClick={() => applyRevive(engineRef.current)}>부활하기</button>}
                    <button onClick={() => setRewardStatus("available")}>광고 취소</button>
                  </div>}
                  {rewardStatus === "unavailable" && <><small>현재 시청 가능한 광고가 없습니다.</small><button onClick={() => setRewardAttempt((n) => n + 1)}>광고 다시 확인</button></>}
                  {rewardStatus === "loading" && <small>광고 확인 중...</small>}
                  {rewardStatus === "watching" && <small>광고 시청 중...</small>}
                </div>
              )}
              <button
                disabled={rewardStatus === "watching" || rewardStatus === "test"}
                onClick={gameOver&&openingPlan?.stage==="first"?onFirstFinish:startGame}
                style={{
                  marginTop: "15px",
                  background: "#8cecff",
                  color: "#080b18",
                  border: "none",
                  borderRadius: "10px",
                  padding: "14px 32px",
                  fontSize: "16px",
                  fontWeight: "bold",
                  cursor: "pointer"
                }}
              >
                {gameOver ? (openingPlan?.stage==="first"?"플랜 해금 · 지휘 본부로":"PLAY AGAIN") : "START GAME"}
              </button>
              {gameOver && openingPlan?.stage!=="first" && (
                <button disabled={rewardStatus === "watching" || rewardStatus === "test"} onClick={openingPlan?.stage==="first"?onFirstFinish:onExit} style={{
                  marginTop: "10px", background: "#20243a", color: "white",
                  border: "1px solid #566080", borderRadius: "10px",
                  padding: "12px 28px", fontSize: "15px", fontWeight: "bold"
                }}>
                  MAIN MENU
                </button>
              )}
            </div>
          )}
        </div>
        <div className={`fleet-controls ${controlsCollapsed?"fleet-controls-collapsed":""} ${controlMode===1?"v54-mid":controlMode===2?"v54-mini":""}`}>

          <button type="button" aria-label="강화창 크기 조절: 위로 펼치기, 아래로 접기" disabled={!started||fleetGuide} style={{display:'flex',justifyContent:'center',alignItems:'center',width:'100%',height:22,background:'transparent',border:0,touchAction:'none',cursor:'ns-resize'}} onPointerDown={ev=>{if(ev.button!==0)return;controlSwipe.current={id:ev.pointerId,y:ev.clientY};ev.currentTarget.setPointerCapture?.(ev.pointerId);}} onPointerUp={ev=>{const s=controlSwipe.current;controlSwipe.current=null;if(s?.id!==ev.pointerId)return;const dy=ev.clientY-s.y;if(Math.abs(dy)>=18)changeControls(dy>0?1:-1);}} onPointerCancel={()=>{controlSwipe.current=null;}} onLostPointerCapture={()=>{controlSwipe.current=null;}} onKeyDown={ev=>{if(ev.key==='ArrowUp'||ev.key==='ArrowDown'){ev.preventDefault();changeControls(ev.key==='ArrowUp'?-1:1);}}} onClick={ev=>{if(ev.detail===0)changeControls(controlMode===2?-2:1);}}><span aria-hidden="true" style={{width:48,height:5,borderRadius:8,background:'#a6b6d0'}}/></button>
          <div className="fleet-control-tabs v40-tabs v42-tabs"><span>⚡ 강화 {shop.reduce((n,v)=>n+(v.level||0),0)} · 전투 {fleet.length}/{engineRef.current?.slotCapacity??0}</span><small className="v54-unlock">{!engineRef.current?.autoUpgradeUnlocked?`자동 ${Math.min(AUTO_UPGRADE_LEVEL,engineRef.current?.totalUpgradeLevel||0)}/${AUTO_UPGRADE_LEVEL}`:!recruitUnlocked?`영입 ${Math.min(RECRUIT_UPGRADE_LEVEL,engineRef.current?.totalUpgradeLevel||0)}/${RECRUIT_UPGRADE_LEVEL}`:""}</small></div>
          {controlsCollapsed&&started&&<div className="v48-compact-upgrades" role="group" aria-label="빠른 강화">{availableShop(shop).map(item=><button type="button" key={item.id} className="v48-compact-button" aria-label={item.name+' Lv.'+item.level+' · 터치 강화, 길게 눌러 자동 강화'} aria-pressed={!!item.auto} data-locked={item.locked?'true':undefined} data-capped={item.capped?'true':undefined} disabled={!started||!!(fleetGuide||menuOpen||detailOpen||exitOpen||notice||rewardOptions)} onContextMenu={ev=>ev.preventDefault()} onPointerDown={ev=>startHold(ev,item.id,'compact')} onPointerUp={stopHold} onPointerCancel={ev=>stopHold(ev,true)} onLostPointerCapture={ev=>stopHold(ev,true)} onClick={ev=>{if(ev.detail===0&&buyUpgrade(item.id))safeSave();}}><span className="v48-compact-orb" data-affordable={!item.locked&&!item.capped&&gold>=item.cost?'true':'false'} data-auto={item.auto&&!item.capped?'true':undefined} ref={node=>{if(node&&item.pulse&&node.dataset.lastPulse!==String(item.pulse)){node.dataset.lastPulse=String(item.pulse);node.animate?.([{transform:'scale(1)'},{transform:'scale(1.2)',offset:.45},{transform:'scale(1)'}],{duration:200,easing:'ease-out'});}}}><span className="v43-orb-icon"><UpgradeGlyph id={item.id}/></span>{item.locked&&<span className="v48-lock">🔒</span>}</span><span className="v48-compact-name">{SHORT_UPGRADE_NAMES[item.id]}</span><small className="v54-upgrade-value">{item.value}</small>{controlMode===1&&<small>{item.capped?'MAX':'Lv.'+item.level} · ◆{item.cost}</small>}</button>)}</div>}
          <div id="fleet-controls-panels" className="fleet-controls-panels" hidden={controlsCollapsed}>
        <section className={`command-dock ${recruitUnlocked?"":"early-upgrades"}`} aria-label="실시간 강화">
          <div className="command-caption"><strong>강화</strong></div>
          <div className="v39-console">
            <img className="v39-art" src="/upgrade-cockpit.svg" alt="" draggable="false"/>
            {availableShop(shop).map((item,i,arr)=>{const left=i<4,j=left?3-i:i-4,f=j/3;const selected=(availableShop(shop).find(v=>v.id===upgradeChoice)||arr[0])?.id===item.id;return <button key={item.id} className="v39-orb" data-auto={item.auto&&!item.capped?"true":undefined} ref={node=>{if(node&&item.pulse&&node.dataset.lastPulse!==String(item.pulse)){node.dataset.lastPulse=String(item.pulse);node.animate?.([{transform:"translate(-50%,-50%) scale(1)"},{transform:"translate(-50%,-50%) scale(1.2)",offset:.45},{transform:"translate(-50%,-50%) scale(1)"}],{duration:200,easing:"ease-out"});}}} onContextMenu={ev=>ev.preventDefault()} style={{left:(50+(left?-1:1)*(24+20*f))+'%',top:(14+68*f)+'%'}} aria-label={`${item.name} Lv.${item.level}`} data-locked={item.locked?'true':undefined} aria-pressed={selected} disabled={!started||fleetGuide} onPointerDown={ev=>startHold(ev,item.id,true)} onPointerUp={stopHold} onPointerCancel={ev=>stopHold(ev,true)} onLostPointerCapture={ev=>stopHold(ev,true)} onClick={ev=>{if(ev.detail===0)setUpgradeChoice(item.id);}}><span className="v43-orb-icon"><UpgradeGlyph id={item.id}/></span><span key={item.pulse} className="v44-pulse-ring" aria-hidden="true"/><small className="v41-orb-level" data-max={item.capped?'true':undefined}>{item.capped?'MAX':item.level}</small></button>;})}
            {(()=>{const item=availableShop(shop).find(v=>v.id===upgradeChoice)||availableShop(shop)[0];return item&&<div className="v39-content"><div className="v39-main-icon"><UpgradeGlyph id={item.id}/></div><strong>{item.name} 강화</strong><div className="v39-divider"/><span>Lv. {item.level} <em>→ Lv. {item.capped?item.level:item.level+1}</em></span><span>{item.value} <em>→ {item.capped?item.value:item.next}</em></span><button className="v39-buy" disabled={!started||fleetGuide||item.locked||item.capped} onPointerDown={ev=>startHold(ev,item.id)} onPointerUp={stopHold} onPointerCancel={ev=>stopHold(ev,true)} onLostPointerCapture={ev=>stopHold(ev,true)} onClick={ev=>{if(ev.detail===0)buyUpgrade(item.id);}}>{item.locked?'🔒 유물 해금':item.capped?'MAX':<><span>◆</span> {item.cost.toLocaleString(locale)} <b>강화</b></>}</button></div>;})()}
          </div>
        </section>
          </div>

        </div>
      </div>
      {started&&manualPause&&!gameOver&&!fleetGuide&&!menuOpen&&!exitOpen&&!notice&&!rewardOptions&&!detailOpen&&<button type="button" className="v52-pause-screen" aria-label="화면 아무 곳이나 터치하여 계속하기" onPointerDown={ev=>ev.stopPropagation()} onPointerUp={ev=>ev.stopPropagation()} onClick={ev=>{ev.stopPropagation();togglePause();}}><span className="v52-pause-icon">Ⅱ</span><strong>일시정지</strong><small>화면 아무 곳이나 터치하여 계속하기</small></button>}
      {menuOpen&&!settingsOpen&&!exitOpen&&started&&<div className="v20-overlay"><div className="v20-modal" role="dialog" aria-modal="true"><h2>메뉴</h2><button onClick={closeMenu}>▶ 게임 계속하기</button><button onClick={()=>setSettingsOpen(true)}>⚙ 설정</button><button onClick={requestExit}>게임 종료</button></div></div>}
      {settingsOpen&&<SettingsPanel locale={locale} onLanguage={onLanguage} audio={audio} onAudio={changeAudio} onClose={()=>setSettingsOpen(false)}/>}
      {fleetGuide==='stats'&&started&&!exitOpen&&<BattleStats stats={engineRef.current?.battleStats} onClose={toggleGuide} locale={locale}/>}
      {fleetGuide==='buffs'&&started&&!exitOpen&&<div className="v20-overlay"><div className="v20-modal v51-buff-panel" role="dialog" aria-modal="true" aria-label="보스 버프 현황"><h2>⚡ 보스 버프 현황</h2><p>이번 판 누적 효과 · 유물 및 영구 업적 별도</p><div className="v51-buff-list">{Object.entries(BOSS_BUFFS).map(([id,b])=>{const n=life.bossBuffs?.[id]||0,max=bossBuffGain(id,1,life.bossBuffs||{})<=1e-9;return <div className="v51-buff-row" key={id} data-active={n>0}><span>{b.name} <small className="v53-buff-level">{bossBuffLevel(id,life.bossBuffs||{})}/99</small></span><strong data-max={max}>+{Math.round(n*100)}{id==='crit'?'%p':'%'}{max?' · MAX':''}</strong>{id==='crit'&&<div className="v51-crit-progress"><i style={{width:Math.min(100,n/.2*100)+'%'}}/></div>}</div>;})}</div><small>보스 치명타 확률 최대 +20%p</small><button onClick={toggleGuide}>닫기</button></div></div>}
      {fleetGuide&&fleetGuide!=='buffs'&&fleetGuide!=='stats'&&started&&<GameGuide onClose={toggleGuide} collection={collection} runSets={life.sets} earned={life.earned} onToggleRelic={betaMode?toggleBetaRelic:undefined} relicOnly={fleetGuide==="relics"} initialTab={fleetGuide==="collection"?"collection":fleetGuide==="relics"?"relics":"start"} inGame playing={guidePlaying} onTogglePlay={toggleGuidePlay} musicVolume={musicVolume} effectVolume={effectVolume} onAudioChange={changeAudio} locale={locale}/>}
      {exitOpen&&<div className="v20-overlay"><div className="v20-modal" role="dialog" aria-modal="true"><h2>게임을 종료하시겠습니까?</h2><p>{betaMode?"베타 테스트는 저장하거나 최고 기록에 반영하지 않습니다.":accountId?"진행 상황을 저장하고 메인 화면으로 이동합니다.":"현재 브라우저에 저장됩니다. 브라우저 데이터를 삭제하면 저장 내용이 사라질 수 있습니다. 계정 저장을 원하시면 로그인해 주세요."}</p>{screenHint&&<p role="status">{screenHint}</p>}<button disabled={savingExit} onClick={confirmExit}>{savingExit?'저장 중…':'저장하고 메인 메뉴'}</button><button disabled={savingExit} onClick={requestExit}>취소</button></div></div>}
      {!exitOpen&&notice==="unlock"&&started&&<div className="v20-overlay"><div className="v20-modal" role="dialog" aria-modal="true"><h2>영입 해금</h2><div className="recruit-tutorial-example" aria-hidden="true"><span style={{color:"#ff526a"}}>△</span><span style={{color:"#ffdf52"}}>△</span><span style={{color:"#56e58a"}}>△</span><span style={{color:"#4aa7ff"}}>△</span></div><p><strong>1. 전투 화면에서 움직이는 색깔 도형을 직접 터치하세요.</strong> 흰색 원형은 영입할 수 없습니다.</p><p><strong>2. 무료로 빈 슬롯에 부하를 장착합니다.</strong> 첫 영입 대상은 5초 동안 보호됩니다.</p><p><strong>3. 같은 색·도형을 영입하면 Lv.1씩 올라갑니다.</strong> 상위 도형을 직접 영입해야 교체됩니다.</p><button onClick={acknowledgeUnlock}>확인 · 첫 영입하기</button></div></div>}
      {!exitOpen&&!notice&&!rewardOptions&&detailOpen&&fleet[selectedSlot]&&started&&<div className="v20-overlay"><div className="v20-modal" role="dialog" aria-modal="true"><h2>{COLORS[fleet[selectedSlot].colorId].name} {SHAPES[fleet[selectedSlot].shape].name}</h2><p>{fleet[selectedSlot].details}</p><div className="v50-unit-stats">{[['공격력','damage',''],['공격속도','rate','회/초']].map(([label,key,suffix])=><div key={key}><span>{label}</span><b>{Number(fleet[selectedSlot].combat[key].toFixed(2))}{suffix}</b>{fleet[selectedSlot].level<10?<><i>→</i><strong>{Number(fleet[selectedSlot].nextCombat[key].toFixed(2))}{suffix}</strong></>:<strong>MAX</strong>}</div>)}<small>현재 → 다음 레벨 · 주 대상 기준 / 치명타 제외</small></div><p>{fleet[selectedSlot].level>=10?'MAX':'Lv.'+fleet[selectedSlot].level} · 같은 색·도형 영입 시 레벨 +1. 상위 도형을 직접 영입하면 교체됩니다.</p><p className="v49-detail-xp">{fleet[selectedSlot].level>=10?'경험치 MAX':('경험치 '+Math.floor(fleet[selectedSlot].xp)+' / '+Math.ceil(fleet[selectedSlot].goal))}</p>{discardTarget?<><p>이 부하를 방출하시겠습니까?</p><button onClick={()=>{const e=engineRef.current;if(e.fleet.units.includes(discardTarget.unit)){e.fleet.units=e.fleet.units.filter(u=>u!==discardTarget.unit);e.fleet.selected=-1;syncFleet(e);setDetailOpen(false);if(!manualPause)e.resume();safeSave();}cancelDiscard();}}>방출 확정</button><button onClick={cancelDiscard}>취소</button></>:<button onClick={()=>{const e=engineRef.current,u=e.fleet.units[selectedSlot];if(u)setDiscardTarget({index:selectedSlot,unit:u});}}>부하 방출</button>}<button onClick={()=>{cancelDiscard();setDetailOpen(false);if(!manualPause)engineRef.current?.resume();}}>닫기</button></div></div>}
      {!exitOpen&&!notice&&rewardOptions&&started&&<div className="v20-overlay"><div className="v20-modal v50-boss-reward" data-strong={engineRef.current?.bossReward?.multiplier===3} role="dialog" aria-modal="true"><h2>{engineRef.current?.bossReward?.multiplier===3?"✦ 강력 버프 · 3배":"보스 처치 성공!"}</h2><p>이번 전투에 누적 적용할 버프 하나를 선택하세요.</p>{rewardOptions.map(id=><button key={id} className="v50-buff-choice" onClick={()=>chooseReward(id)}><span className="v53-reward-name">{BOSS_BUFFS[id]?.name}<small>Lv. {bossBuffLevel(id,engineRef.current?.bossBuffs||{})}/99</small></span><strong>{ '+'+Math.round(bossBuffGain(id,engineRef.current?.bossReward?.multiplier||1,engineRef.current?.bossBuffs||{})*100)+(id==='crit'?'%p':'%')}</strong></button>)}<label className="v53-auto-reward"><input type="checkbox" checked={autoReward} onChange={ev=>{const checked=ev.target.checked;setAutoReward(checked);try{localStorage.setItem('star-rush-auto-reward',checked?'1':'0');}catch{}}}/>3초 후 자동 선택하기{autoReward&&<b>{rewardSeconds}초</b>}</label><div className="v54-priority">{rewardPriority.map((id,i)=><label key={i}>{i+1}순위<select value={id} onChange={ev=>changePriority(i,ev.target.value)}><option value="">지정 안 함</option>{Object.entries(BOSS_BUFFS).filter(([k])=>k===id||!rewardPriority.includes(k)).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}</select></label>)}</div></div></div>}
    </main>,locale
  );
}
