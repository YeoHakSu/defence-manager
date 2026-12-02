import React from "react";
import { rows } from "./localeStrings.js";
export const LANGUAGES=[["ko","한국어","Korean"],["en","English","English"],["ja","日本語","Japanese"],["zh-CN","简体中文","Chinese (Simplified)"],["es","Español","Spanish"],["fr","Français","French"],["de","Deutsch","German"],["pt","Português","Portuguese"]];
const locales=LANGUAGES.slice(1).map(x=>x[0]);
const dict=new Map(rows.map(row=>[row[0],row.slice(1)]));
const sorted=[...dict.keys()].sort((a,b)=>b.length-a.length);
const cache=new Map();
export function translate(value,locale="ko"){
 if(typeof value!=="string"||locale==="ko"||!/[\uac00-\ud7af]|MISSION ENDED|READY TO FIGHT\?|PLAY AGAIN|START GAME|MAIN MENU/.test(value))return value;
 const idx=locales.indexOf(locale);if(idx<0)return value;
 const key=locale+"\u0000"+value;if(cache.has(key))return cache.get(key);
 let output="",remaining=value;
 while(remaining.length){const match=sorted.find(k=>remaining.startsWith(k));if(match){const a=dict.get(match);output+=(a[idx]||a[0]||match);remaining=remaining.slice(match.length);}else{output+=remaining[0];remaining=remaining.slice(1);}}
 if(cache.size>3500)cache.clear();cache.set(key,output);return output;
}
export function localizeTree(node,locale){
 if(locale==="ko"||!locale)return node;
 if(typeof node==="string")return translate(node,locale);
 if(Array.isArray(node))return node.map(x=>localizeTree(x,locale));
 if(!React.isValidElement(node))return node;
 const props={};let changed=false;
 for(const k of ["title","aria-label","placeholder","alt","label"]){if(typeof node.props[k]==="string"){const v=translate(node.props[k],locale);if(v!==node.props[k]){props[k]=v;changed=true;}}}
 if(node.props.children!==undefined){const v=localizeTree(node.props.children,locale);if(v!==node.props.children){props.children=v;changed=true;}}
 return changed?React.cloneElement(node,props):node;
}
export function LanguagePicker({onSelect,onClose}){return <div className="language-picker"><section className="language-panel" role="dialog" aria-modal="true" aria-label="Choose your language"><small>PLAYGROUND</small><h1>✦ STAR RUSH ✦</h1><p>Choose your language · 언어를 선택하세요</p><div className="language-grid">{LANGUAGES.map(([id,n,en])=><button key={id} lang={id} onClick={()=>onSelect(id)}><strong>{n}</strong><small>{en}</small></button>)}</div>{onClose&&<button className="language-close" onClick={onClose}>× Close</button>}</section></div>;}
