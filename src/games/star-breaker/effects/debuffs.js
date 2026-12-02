
export const DEBUFFS = {
  poison: {
    id: "poison",
    name: "TOXIC",
    description: "일정 시간마다 지속 피해를 입힙니다.",
    type: "debuff",
    duration: 6,
    value: 5,
    tickInterval: 1,
    maxStacks: 5,
    refreshDuration: true,
  },

  slow: {
    id: "slow",
    name: "TIME DILATION",
    description: "이동 속도가 감소합니다.",
    type: "debuff",
    duration: 4,
    value: 0.35,
    maxStacks: 2,
    refreshDuration: true,
  },

  curse: {
    id: "curse",
    name: "VOID CURSE",
    description: "받는 피해가 증가합니다.",
    type: "debuff",
    duration: 5,
    value: 0.25,
    maxStacks: 3,
    refreshDuration: true,
  },

  weaken: {
    id: "weaken",
    name: "WEAKEN",
    description: "공격력이 감소합니다.",
    type: "debuff",
    duration: 5,
    value: 0.2,
    maxStacks: 3,
    refreshDuration: true,
  },

  root: {
    id: "root",
    name: "GRAVITY LOCK",
    description: "이동할 수 없습니다.",
    type: "debuff",
    duration: 2,
    value: 1,
    maxStacks: 1,
    refreshDuration: true,
  },
};

export function getDebuff(id) {
  return DEBUFFS[id] ?? null;
}

export function getAllDebuffs() {
  return Object.values(DEBUFFS);
}
