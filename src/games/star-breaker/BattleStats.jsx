import React from 'react';
import {COLORS,SHAPES} from './core/Fleet.js';
export default function BattleStats({stats:s,onClose,locale='ko'}){
 if(!s)return null;
 const num=(v,d=2)=>Number(v||0).toLocaleString(locale,{maximumFractionDigits:d}),time=Math.floor(s.time),total=Object.values(s.damageStats).reduce((a,b)=>a+Math.max(0,Number(b)||0),0),entries=Object.entries(s.damageStats).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
 const row=(name,value)=><div className="v52-stat-row" key={name}><span>{name}</span><b>{value}</b></div>;
 const colorFor=name=>Object.values(COLORS).find(c=>name.includes(c.name))?.hex|| (name==='본체'?'#79d5ff':'#b5a3e8');
 return <div className="v20-overlay"><div className="v20-modal v52-stat-modal" role="dialog" aria-modal="true" aria-label="전투 통계"><h2>▤ 전투 통계</h2><div className="v52-stat-scroll">
 <div className="v52-stat-grid">{[['생존 시간',Math.floor(time/60)+':'+String(time%60).padStart(2,'0')],['현재 챕터',num(s.chapter,0)],['적 처치',num(s.kills,0)],['일반 보스 처치',num(s.bossKills,0)],['점수',num(s.score,0)],['본체 레벨',num(s.level,0)]].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
 <h3>실제 적용 능력치 · 본체</h3>{row('공격력 (비치명타)',num(s.damage))}{row('공격속도',num(s.attackSpeed)+' 회/초')}{row('치명타 확률',num(s.crit*100)+'%')}{row('치명타 피해',num(s.critDamage*100)+'%')}{row('관통',num(s.piercing,0))}{row('체력',num(s.hp)+' / '+num(s.maxHp))}{row('초당 체력 회복',num(s.healRate)+' HP/s')}{row('초당 골드 생산',num(s.goldRate)+' G/s')}
 <p className="v52-stat-note">유물 · 보스 버프 · 업적 · 부활을 반영한 게임 내 1초 기준 수치입니다.</p>
 <h3>부하 능력치</h3>{s.units.length?s.units.map(u=>row((u.slot+1)+'. '+COLORS[u.colorId].name+' '+SHAPES[u.shape].name+' Lv.'+u.level,num(u.damage)+' DMG / '+num(u.rate)+' 회/초')):<p className="v52-stat-note">현재 영입된 부하가 없습니다.</p>}
 <h3>누적 피해량 · {num(total)}</h3>{s.partial&&<p className="v52-stat-note">이전 버전의 저장 게임은 본체의 과거 피해량이 누락되어 있습니다. 갱신 이후 피해량부터 집계됩니다.</p>}{entries.length?entries.map(([name,value])=>{const pct=total?value/total*100:0;return <div className="v52-dmg-entry" key={name}><div><span>{name}</span><b>{num(value)} · {num(pct,1)}%</b></div><div className="v52-dmg-bar"><i style={{width:pct+'%',background:colorFor(name)}}/></div></div>}):<p className="v52-stat-note">아직 피해량 기록이 없습니다.</p>}<p className="v52-stat-note">실제로 감소한 체력과 보호막을 합산합니다. 과잉 피해는 제외합니다.</p>
 <h3>경제 통계</h3>{row('보유 골드',num(s.gold)+' G')}{row('누적 골드 획득',num(s.totalGold)+' G')}{row('보너스 골드 획득',num(s.bonusGold)+' G')}{s.partial&&<p className="v52-stat-note">이전 버전에서 자동 생산으로 얻은 보너스 골드는 일부 누락될 수 있습니다.</p>}</div><button onClick={onClose}>닫기</button></div></div>;
}
