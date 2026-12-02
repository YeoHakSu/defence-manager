
export const BUFFS = {
  speed: {
    id: "speed",
    name: "OVERDRIVE",
    description: "이동 속도가 증가합니다.",
    type: "buff",
    duration: 8,
    value: 0.3,
    maxStacks: 3,
    refreshDuration: true,
  },

  damageReduction: {
    id: "damageReduction",
    name: "ENERGY SHIELD",
    description: "받는 피해가 감소합니다.",
    type: "buff",
    duration: 6,
    value: 0.25,
    maxStacks: 2,
    refreshDuration: true,
  },

  regeneration: {
    id: "regeneration",
    name: "REGENERATION",
    description: "시간이 지나면서 체력을 회복합니다.",
    type: "buff",
    duration: 5,
    value: 4,
    tickInterval: 1,
    maxStacks: 3,
    refreshDuration: true,
  },

  attackSpeed: {
    id: "attackSpeed",
    name: "RAPID FIRE",
    description: "무기 공격 속도가 증가합니다.",
    type: "buff",
    duration: 8,
    value: 0.2,
    maxStacks: 3,
    refreshDuration: true,
  },
};

export function getBuff(id) {
  return BUFFS[id] ?? null;
}

export function getAllBuffs() {
  return Object.values(BUFFS);
}
