import { introText } from './introText.js';
import {upgradeAchievement,rewardFinishedRun} from './games/star-breaker/core/achievements.js';
import Achievements from './games/star-breaker/Achievements.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import {localizeTree,LANGUAGES,LanguagePicker} from "./i18n.jsx";
import GameGuide from "./games/star-breaker/GameGuide.jsx";
import React, { useEffect, useRef, useState } from "react";
import { cloud, localRead, localWrite, localRemove } from "./account.js";
import { COLORS, SHAPES } from "./games/star-breaker/core/Fleet.js";
import {
  Gamepad2,
  Trophy,
  Users,
  Ghost,
  Zap,
  ChevronRight,
  Swords, Maximize, Minimize
} from "lucide-react";
import StarBreaker from "./games/star-breaker/StarBreaker.jsx";

const RESEARCH = [
  {id:'scout',name:'정찰 분석',minutes:30,reward:3},
  {id:'supply',name:'보급 작전',minutes:120,reward:8},
  {id:'command',name:'지휘 연구',minutes:480,reward:20}
];
export default function App() {
  const [activeGame, setActiveGame] = useState(null);
  const [locale,setLocale]=useState(()=>{const saved=localRead('star-rush-language');return LANGUAGES.some(x=>x[0]===saved)?saved:null;});
  const [plan, setPlan] = useState(() => localRead('dm-opening-plan') || {stage:'first', target:'damage'});
  const [planOpen, setPlanOpen] = useState(false);
  const updatePlan = next => { localWrite('dm-opening-plan', next); setPlan(next); };
  const finishFirst = () => { updatePlan({...plan, stage:'unlocked'}); setActiveGame(null); };
  const [firstVisit, setFirstVisit] = useState(() => !localRead('defence-manager-entered'));
  const [selected, setSelected] = useState(locale || 'ko');
  const [languageOpen,setLanguageOpen]=useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [audio,setAudio]=useState(()=>({...{music:.65,effects:.7},...localRead('star-rush-audio')}));
  const changeAudio=(kind,value)=>setAudio(old=>{const next={...old,[kind]:Math.max(0,Math.min(1,Number(value)||0))};localWrite('star-rush-audio',next);return next;});
  const selectLanguage=id=>{if(!LANGUAGES.some(x=>x[0]===id))return;localWrite('star-rush-language',id);setLocale(id);setLanguageOpen(false);};
  useEffect(()=>{document.documentElement.lang=locale||'en';},[locale]);
  const [showGuide,setShowGuide]=useState(false),[showAchievements,setShowAchievements]=useState(false);
  const [session,setSession]=useState(null),[authReady,setAuthReady]=useState(!cloud),[loginOpen,setLoginOpen]=useState(false),[authMode,setAuthMode]=useState('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[authMessage,setAuthMessage]=useState(''),[authBusy,setAuthBusy]=useState(false),[saveStatus,setSaveStatus]=useState(''),[resumeData,setResumeData]=useState(null),[saved,setSaved]=useState(()=>localRead('star-rush-guest-save')||null),[newConfirm,setNewConfirm]=useState(false),[showCollection,setShowCollection]=useState(false);
  const [betaMode,setBetaMode]=useState(false);
  const normalSaved=saved&&!saved.betaUsed?saved:null;
  const [profile,setProfile]=useState(()=>localRead('star-rush-guest-profile')||{collection:[],best:0});
  const profileRef=useRef(profile),savedRef=useRef(saved),userRef=useRef(undefined),queue=useRef(Promise.resolve()),revision=useRef(0);
  const persist=(id,snapshot,stats)=>{if(!id)return Promise.resolve();const localOk=localWrite('star-rush-account-'+id,{snapshot,profile:stats,updatedAt:Date.now()});const payload={user_id:id,snapshot,profile:stats,updated_at:new Date().toISOString()};queue.current=queue.current.catch(()=>{}).then(async()=>{if(userRef.current!==id)return;const {error}=await cloud.from('star_rush_saves').upsert(payload,{onConflict:'user_id'});if(error){const failure=new Error(error.message);failure.localSaved=localOk;throw failure;}});return queue.current;};
  useEffect(()=>{if(!cloud)return;let mounted=true;const load=async s=>{if(!mounted)return;const id=s?.user?.id||null;if(userRef.current===id){setSession(s);return;}const token=++revision.current;userRef.current=id;setSession(s);setAuthReady(false);setSaveStatus('');if(!id){const guest=localRead('star-rush-guest-profile')||{collection:[],best:0};profileRef.current=guest;setProfile(guest);savedRef.current=localRead('star-rush-guest-save')||null;setSaved(savedRef.current);setAuthReady(true);return;}let record=localRead('star-rush-account-'+id);try{const {data,error}=await cloud.from('star_rush_saves').select('snapshot,profile,updated_at').eq('user_id',id).maybeSingle();if(error)throw error;if(data&&(!record||Date.parse(data.updated_at)>=record.updatedAt))record={snapshot:data.snapshot,profile:data.profile,updatedAt:Date.parse(data.updated_at)};}catch{if(mounted&&revision.current===token)setSaveStatus('클라우드 연결 불가 · 이 기기의 저장 기록을 사용합니다.');}if(!mounted||revision.current!==token)return;const stats=record?.profile||{collection:[],best:0};profileRef.current=stats;setProfile(stats);const snapshot=record?.snapshot?.version===20?record.snapshot:null;savedRef.current=snapshot;setSaved(snapshot);setAuthReady(true);};
    const {data:{subscription}}=cloud.auth.onAuthStateChange((_event,s)=>{setTimeout(()=>load(s),0);});cloud.auth.getSession().then(({data,error})=>{if(error)throw error;return load(data.session);}).catch(()=>{if(mounted&&userRef.current===undefined){setAuthReady(true);setSaveStatus("로그인 연결 불가 · 게스트 플레이 가능");}});return()=>{mounted=false;subscription.unsubscribe();};},[]);
  const [resetBusy, setResetBusy] = useState(false);
  const resetProgress = async () => {
    if (resetBusy || !authReady || !window.confirm('저장된 전투, 강화, 업적, 수집품과 최고 기록을 모두 삭제하고 처음부터 시작할까요? 복구할 수 없습니다.')) return;
    setResetBusy(true);
    const id = userRef.current;
    try {
      if (id) {
        await queue.current.catch(() => {});
        if (userRef.current !== id) throw new Error();
        const {error} = await cloud.from('star_rush_saves').upsert({
          user_id: id, snapshot: null, profile: {collection: [], best: 0}, updated_at: new Date().toISOString()
        }, {onConflict: 'user_id'});
        if (error || userRef.current !== id) throw new Error();
      }
      const keys = ['dm-opening-plan', 'defence-manager-entered', 'defence-manager-tutorial',
        'star-rush-language', 'star-rush-audio', 'star-rush-auto-reward', 'star-rush-reward-priority'];
      keys.push(...(id ? ['star-rush-account-' + id] :
        ['star-rush-guest-profile', 'star-rush-guest-save', 'star-rush-legacy-beta-save']));
      for (const key of keys) localStorage.removeItem(key);
      window.location.reload();
    } catch {
      window.alert('초기화를 완료하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.');
      setResetBusy(false);
    }
  };
  const openLogin=()=>{setAuthMode('login');setAuthMessage('');setLoginOpen(true);};
  const submitAuth=async e=>{e.preventDefault();if(!cloud||authBusy)return;setAuthBusy(true);setAuthMessage('');try{const response=authMode==='signup'?await cloud.auth.signUp({email,password}):await cloud.auth.signInWithPassword({email,password});if(response.error)throw response.error;if(response.data.session){setLoginOpen(false);setPassword('');}else setAuthMessage('가입 확인 메일을 확인한 후 로그인해 주세요.');}catch(err){setAuthMessage(err.message||'로그인에 실패했습니다.');}finally{setAuthBusy(false);}};
  const saveGame=async snapshot=>{const id=userRef.current;if(!id){if(!localWrite('star-rush-guest-save',snapshot))throw Error('저장 실패');savedRef.current=snapshot;setSaved(snapshot);return;}savedRef.current=snapshot;setSaved(snapshot);try{await persist(id,snapshot,profileRef.current);setSaveStatus('자동 저장 완료');}catch(err){if(err.localSaved){setSaveStatus('이 기기에 저장됨 · 클라우드 동기화 실패');}else{setSaveStatus('저장 실패');throw err;}}};
  const clearGame=()=>{const id=userRef.current;if(!id){localRemove('star-rush-guest-save');savedRef.current=null;setSaved(null);return;}savedRef.current=null;setSaved(null);persist(id,null,profileRef.current).catch(()=>setSaveStatus('클라우드 저장 삭제 동기화 실패'));};
  const commitProfile=next=>{profileRef.current=next;setProfile(next);const id=userRef.current;if(id)persist(id,savedRef.current,next).catch(()=>setSaveStatus('업적 클라우드 동기화 실패'));else if(!localWrite('star-rush-guest-profile',next))setSaveStatus('업적 저장 실패');};
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{if(activeGame)return;const tick=()=>setNow(Date.now());tick();const timer=setInterval(tick,1000);window.addEventListener('focus',tick);return()=>{clearInterval(timer);window.removeEventListener('focus',tick);};},[activeGame]);
  const research=profile.dmResearch;
  const project=RESEARCH.find(x=>x.id===research?.id);
  const remaining=project?Math.max(0,Math.ceil((research.endsAt-now)/1000)):0;
  const startResearch=id=>{const p=RESEARCH.find(x=>x.id===id),old=profileRef.current;if(!authReady||old.dmResearch||!p)return;const t=Date.now();setNow(t);commitProfile({...old,dmResearch:{id,startedAt:t,endsAt:t+p.minutes*60000}});};
  const claimResearch=()=>{const old=profileRef.current,job=old.dmResearch,p=RESEARCH.find(x=>x.id===job?.id);if(!authReady||!p||!Number.isFinite(job.endsAt)||Date.now()<job.endsAt)return;commitProfile({...old,dmResearch:null,starShards:Math.max(0,Number(old.starShards)||0)+p.reward});};
  const upgradePermanent=id=>{const next=upgradeAchievement(profileRef.current,id);if(next)commitProfile(next);};
  const updateProfile=patch=>{const old=profileRef.current;let next={...old,achievements:[...new Set([...(old.achievements||[]),...(patch.achievements||[])])],collection:[...new Set([...(old.collection||[]),...(patch.collection||[])])],best:Math.max(old.best||0,patch.best||0)};if(patch.finishedRun)next=rewardFinishedRun(next,patch.finishedRun.id,patch.finishedRun.shards);if(next.best===old.best&&next.collection.length===(old.collection||[]).length&&next.achievements.length===(old.achievements||[]).length&&(next.starShards||0)===(old.starShards||0))return;commitProfile(next);};
  const launch=(data=null,beta=false)=>{try{history.replaceState({...history.state,starRushEntry:Date.now()},'',location.href);}catch{}setBetaMode(beta);setResumeData(data);setActiveGame('star-breaker');};
  const newGame=()=>{if(normalSaved)setNewConfirm(true);else{if(saved?.betaUsed)localWrite('star-rush-legacy-beta-save',saved);launch();}};
  const [fullscreen,setFullscreen]=useState(false);
  const [fullscreenHint,setFullscreenHint]=useState("");
  useEffect(()=>{const sync=()=>setFullscreen(Boolean(document.fullscreenElement||document.webkitFullscreenElement));document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);sync();return()=>{document.removeEventListener('fullscreenchange',sync);document.removeEventListener('webkitfullscreenchange',sync);};},[]);
  const toggleFullscreen=async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement){const exit=document.exitFullscreen||document.webkitExitFullscreen;await exit.call(document);}else{const root=document.documentElement,request=root.requestFullscreen||root.webkitRequestFullscreen;if(!request)throw new Error('unsupported');await request.call(root);}setFullscreenHint('');}catch{setFullscreenHint('전체화면 미지원 · 외부 브라우저 또는 홈 화면 앱에서 실행하세요.');}};
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => window.matchMedia("(display-mode: standalone)").matches || Boolean(navigator.standalone));
  const [installHelp, setInstallHelp] = useState("");
  useEffect(() => {
    const ready = e => { e.preventDefault(); setInstallPrompt(e); };
    const done = () => { setInstalled(true); setInstallPrompt(null); setInstallHelp(""); };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", ready); window.removeEventListener("appinstalled", done); };
  }, []);
  const installGame = async () => {
    if (installPrompt) {
      try { await installPrompt.prompt(); await installPrompt.userChoice; } catch {}
      setInstallPrompt(null);
    } else {
      setInstallHelp(window.isSecureContext ? "크롬 메뉴 → 앱 설치 또는 홈 화면 추가. 아이폰 Safari는 공유 → 홈 화면에 추가. 카카오톡에서는 외부 브라우저로 여세요." : "현재 로컬 HTTP 주소는 앱 설치가 제한됩니다. 배포된 HTTPS 사이트에서 크롬 또는 Safari로 열어 설치하세요.");
    }
  };

  if (firstVisit) {
    const copy = introText[selected];
    const start = () => {
      selectLanguage(selected);
      localWrite('defence-manager-entered', true);
      setFirstVisit(false);
      launch(normalSaved);
    };
    return <main className="language-picker" lang={selected}>
      <section className="language-panel" style={{maxHeight:'95dvh',overflowY:'auto'}}>
        <h1>디펜스 매니저</h1><p>{copy.language}</p><p style={{color:'#a6d7ff',fontSize:14,lineHeight:1.6}}>전투에서 생존하고, 함대를 성장시키고, 지휘 플랜을 해금하세요. 첫 출격으로 시작합니다.</p>
        <div className="language-grid">{LANGUAGES.map(([id,name]) =>
          <button key={id} lang={id} aria-pressed={selected === id}
            style={selected === id ? {outline:'2px solid #67e8f9'} : undefined}
            onClick={() => setSelected(id)}>{name}</button>)}</div>
        <button className="install-button" aria-pressed={fullscreen} onClick={toggleFullscreen}>{fullscreen ? copy.windowed : copy.full}</button>
        {fullscreenHint && <p role="status">{fullscreenHint}</p>}
        <button className="start-button" disabled={!authReady} onClick={start}>{copy.start}</button>
      </section>
    </main>;
  }
  if(!locale)return <LanguagePicker onSelect={selectLanguage}/>;
  if (activeGame === "star-breaker") {
    return <StarBreaker openingPlan={betaMode ? null : plan} onFirstFinish={finishFirst} onPlanApplied={() => updatePlan({...plan,stage:'free'})} locale={locale} onLanguage={selectLanguage} audio={audio} onAudio={changeAudio} autoStart betaMode={betaMode} resumeData={resumeData} accountId={session?.user?.id||null} onSave={betaMode?undefined:saveGame} onClear={betaMode?undefined:clearGame} profile={profile} onProfile={betaMode?undefined:updateProfile} onExit={() => setActiveGame(null)} />;
  }

  return localizeTree(
    <div className="app">
      <fieldset disabled={resetBusy} style={{border:0, padding:0, margin:0, minWidth:0, display:"contents"}}>
      <header className="header">
        <div className="logo">
          <Gamepad2 size={27} />
          <span>디펜스 매니저</span>
        </div>
        <div className="home-header-actions"><button className="home-language" onClick={()=>setShowGuide(true)} aria-label="게임 설명">? 가이드</button><button className="home-language" onClick={()=>setSettingsOpen(true)} aria-label="설정">⚙ 설정</button><button className="home-fullscreen" onClick={toggleFullscreen} aria-pressed={fullscreen}>{fullscreen?<Minimize size={17}/>:<Maximize size={17}/>} {fullscreen?"전체화면 종료":"전체화면"}</button></div>
      </header>

      <main className="main">
        {!fullscreen&&<p className="fullscreen-recommend">더 넓은 전투 화면과 쾌적한 플레이를 위해 전체화면을 권장합니다.</p>}
        {fullscreenHint && <p className="install-help" role="status">{fullscreenHint}</p>}
        <section className="hero">
          <div className="eyebrow">
            <Zap size={14} /> ENDLESS FLEET CHALLENGE
          </div>

          <h1>
            <span>디펜스 매니저</span>
          </h1>

          <p>
            전투는 시작일 뿐입니다.
            <br />
            함대를 성장시키고 지휘 플랜과 연구로 다음 출격을 준비하세요.
          </p>

          {plan.stage !== 'first' && <section style={{border:'1px solid #36516c',borderRadius:16,padding:12,margin:'12px 0'}}>
            <button className="start-button" style={plan.stage==='unlocked'?{outline:'3px solid #67e8f9'}:undefined} onClick={()=>setPlanOpen(!planOpen)}>{plan.stage==='unlocked'?'플랜 해금 · 첫 전투 준비':'플랜 설정'}</button>
            {planOpen && <div><p>전투 시작 15초 후, 골드가 모이면 자동으로 구매할 첫 강화를 고르세요.</p>
              <label>첫 강화 <select value={plan.target} onChange={e=>updatePlan({...plan,target:e.target.value})}><option value="damage">공격력</option><option value="attackSpeed">공격 속도</option></select></label>
              <p>전투 중 강화 합계 Lv.20에 도달하면 기존 자동 강화 기능을 사용할 수 있습니다.</p>
              <button className="start-button" onClick={()=>{updatePlan({...plan,stage:plan.stage==='unlocked'?'armed':plan.stage});setPlanOpen(false);if(normalSaved)launch(normalSaved);else launch();}}>플랜 적용하고 출격</button>
            </div>}</section>}
          {normalSaved&&<button className="start-button" disabled={!authReady} onClick={()=>launch(normalSaved)}>전투 이어하기 <ChevronRight size={20}/></button>}
          <button
            className="start-button"
            disabled={!authReady} onClick={plan.stage==='unlocked'?()=>setPlanOpen(true):newGame}
          >
            {plan.stage==='first'?'첫 출격':normalSaved?'새 전투 시작':'출격하기'} <ChevronRight size={20} />
          </button>

          
          <div className="v20-resume">{normalSaved&&<><small>Lv.{normalSaved.state.level} · {Math.floor(normalSaved.state.elapsedTime/60)}m {Math.floor(normalSaved.state.elapsedTime%60)}s · {Math.floor(normalSaved.gold)} G · 부하 {normalSaved.units.length}</small><small>{new Date(normalSaved.savedAt).toLocaleString(locale)} 저장</small></>}</div>
          
          {!session&&<p className="v20-login-hint">현재 브라우저에 저장됩니다. 브라우저 데이터를 삭제하면 저장 내용이 사라질 수 있습니다. 계정에 저장하려면 로그인해 주세요. <button onClick={openLogin}>로그인</button></p>}
          {session&&<p className="v20-login-hint">{saveStatus||'로그인 상태 · 자동 저장 활성화'}</p>}
          {!installed && <><button className="install-button" onClick={installGame}>홈 화면에 게임 추가</button>{installHelp && <p className="install-help" role="status">{installHelp}</p>}</>}
          <div className="free-info">
            현재 버전 <strong>무료 플레이</strong>
          </div>
        </section>

        

        {plan.stage!=='first'&&<section style={{margin:'16px 0',padding:16,border:'1px solid #36516c',borderRadius:18,background:'linear-gradient(145deg,#14243b,#101727)',color:'#e6f3ff',textAlign:'left'}}>
          <div style={{fontSize:12,letterSpacing:2,color:'#8cecff'}}>COMMAND LAB</div><h2 style={{margin:'6px 0'}}>지휘 연구소</h2>
          <p style={{fontSize:13,lineHeight:1.6,color:'#b9cde5'}}>전투 밖에서도 성장하세요. 연구는 앱을 닫아도 진행되며, 완료 후 별의 조각을 받아 업적 강화에 사용합니다.</p>
          {project?<><strong>{project.name}</strong><p role="status">{remaining?Math.floor(remaining/3600)+'시간 '+Math.floor(remaining%3600/60)+'분 '+remaining%60+'초 남음':'연구 완료 · 보상 수령 가능'}</p><progress aria-label="연구 진행률" style={{width:'100%'}} max={project.minutes*60} value={Math.max(0,project.minutes*60-remaining)}/><button className="install-button" disabled={!authReady||remaining>0} onClick={claimResearch}>✦ {project.reward}개 수령</button></>:RESEARCH.map(p=><button key={p.id} className="install-button" disabled={!authReady} onClick={()=>startResearch(p.id)} style={{width:'100%',margin:'5px 0'}}>{p.name} · {p.minutes<60?p.minutes+'분':p.minutes/60+'시간'} · ✦ {p.reward}</button>)}
          <small style={{color:'#b9cde5'}}>동시 연구 1개 · 보상 수령 후 다음 연구 가능</small>
        </section>}
        <button className="install-button v46-ach-button" onClick={()=>setShowAchievements(true)}>🏆 업적 {(profile.achievements||[]).length}/30 <small>✦ {profile.starShards||0}</small></button><p className="install-help">최고 점수 {(profile.best||0).toLocaleString()}</p>
        <details style={{margin:'18px 0',color:'#a6b9d1'}}><summary>고급 설정 · 연습 모드 / 초기화</summary><button className="install-button" disabled={!authReady} onClick={()=>launch(null,true)}>연습 모드 · 기록 제외</button><button className="install-button" disabled={!authReady} onClick={resetProgress}>{resetBusy ? "초기화 중…" : "전체 진행 기록 초기화"}</button></details>
        <section className="coming-soon">
          <Swords size={20} />
          <span>YOUR RECORD. YOUR CHALLENGE.</span>
        </section>
      </main>

      <footer>
        <nav aria-label="사이트 정보" style={{display:"flex",flexWrap:"wrap",justifyContent:"center",gap:"12px",margin:"12px 0"}}>{[["/guide.html","게임 가이드·공략"],["/about.html","소개·문의"],["/privacy.html","개인정보처리방침"],["/terms.html","이용 안내"]].map(([href,label])=><a key={href} href={href} style={{color:"#a6d7ff",fontSize:"13px"}}>{label}</a>)}</nav>
        <button className="login-button home-login" onClick={session?()=>cloud.auth.signOut():openLogin}>{session?"로그아웃":"로그인"}</button>
        <br/>
        © 2026 디펜스 매니저. PLAY YOUR BEST.
      </footer>
      {settingsOpen&&<SettingsPanel locale={locale} onLanguage={selectLanguage} audio={audio} onAudio={changeAudio} onClose={()=>setSettingsOpen(false)}/>}
      {languageOpen&&<LanguagePicker onSelect={selectLanguage} onClose={()=>setLanguageOpen(false)}/>}
      {showAchievements&&<Achievements ids={profile.achievements||[]} levels={profile.achievementLevels||{}} shards={profile.starShards||0} onUpgrade={upgradePermanent} onClose={()=>setShowAchievements(false)}/>}
      {showGuide&&<GameGuide onClose={()=>setShowGuide(false)} collection={profile.collection||[]} locale={locale}/>}
      {newConfirm&&<div className="v20-overlay"><div className="v20-modal" role="dialog" aria-modal="true"><h2>새 게임을 시작하시겠습니까?</h2><p>기존 저장 기록이 삭제됩니다.</p><button onClick={()=>{setNewConfirm(false);clearGame();launch();}}>새로하기</button><button onClick={()=>setNewConfirm(false)}>취소</button></div></div>}
      {loginOpen&&<div className="v20-overlay"><div className="v20-modal" role="dialog" aria-modal="true"><h2>{authMode==='signup'?'회원가입':'로그인'}</h2><p>로그인하면 게임 진행 상황을 저장하고 이어할 수 있습니다.</p>{!cloud?<p>현재 로그인 서비스 설정이 완료되지 않았습니다.</p>:<form className="v20-auth" onSubmit={submitAuth}><input type="email" required placeholder="이메일" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/><input type="password" required minLength={6} placeholder="비밀번호" autoComplete={authMode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/><button disabled={authBusy}>{authBusy?'처리 중…':authMode==='signup'?'가입하기':'로그인'}</button><button type="button" onClick={()=>{setAuthMode(authMode==='signup'?'login':'signup');setAuthMessage('');}}>{authMode==='signup'?'로그인으로':'회원가입'}</button></form>}{authMessage&&<p role="status">{authMessage}</p>}<button onClick={()=>setLoginOpen(false)}>닫기</button></div></div>}
      </fieldset>
    </div>,locale
  );
}
