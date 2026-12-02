import { createClient } from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_ANON_KEY;
let client=null;try{if(url&&key)client=createClient(url,key);}catch{}export const cloud=client;
export function localRead(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
export function localWrite(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
export function localRemove(key){try{localStorage.removeItem(key);}catch{}}
