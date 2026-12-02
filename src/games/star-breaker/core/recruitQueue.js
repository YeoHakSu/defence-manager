export const SLOW_ZONE_RADIUS=181, SLOW_ZONE_FACTOR=.5, RECRUIT_PROTECTION=5, MAX_RECRUIT_QUEUE=12;
export const QUEUE_COLORS=['red','orange','yellow','green','blue','purple'];
export function normalizeQueue(value){return Array.isArray(value)?value.filter(v=>QUEUE_COLORS.includes(v)).slice(0,MAX_RECRUIT_QUEUE):[];}
export function queueAllows(queue,enemy){return !queue?.length||queue[0]===enemy?.colorId;}
export function inSlowZone(distance){return distance<=SLOW_ZONE_RADIUS?SLOW_ZONE_FACTOR:1;}
export function consumeReservation(queue,enemy){return queue?.length&&queueAllows(queue,enemy)?queue.slice(1):normalizeQueue(queue);}
export function protectedStep(shield,dt,speed){return Math.max(0,(shield||0)-dt/Math.max(.5,speed||1));}
export function reserveEnemy(engine,enemy){
 if(!engine.recruitQueue?.length||!enemy?.alive||enemy.isBoss||enemy.isComet||!enemy.capturable||!queueAllows(engine.recruitQueue,enemy)||engine.enemies.some(v=>v.alive&&v.reservedRecruit&&v.recruitShield>0))return false;
 const margin=enemy.radius+24;
 enemy.x=Math.max(margin,Math.min(engine.width-margin,enemy.x));
 enemy.y=Math.max(margin,Math.min(engine.height-margin,enemy.y));
 enemy.reservedRecruit=true;enemy.recruitShield=RECRUIT_PROTECTION;
 engine.playTone(1047,.16,'sine',.13,1568);
 return true;
}
