
export const ULTIMATE_SKILLS = {
  nova: {
    id: "nova",
    name: "NOVA BURST",
    description: "화면 전체에 강력한 에너지 폭발을 일으킵니다.",
    duration: 0.5,
    damage: 120,
    radius: 900,
    effect: "areaDamage",
  },

  timeStop: {
    id: "timeStop",
    name: "TIME FRACTURE",
    description: "일정 시간 동안 적의 움직임을 정지시킵니다.",
    duration: 4,
    effect: "freezeEnemies",
  },

  overdrive: {
    id: "overdrive",
    name: "OVERDRIVE",
    description: "일정 시간 동안 공격 속도와 이동 속도가 크게 증가합니다.",
    duration: 8,
    attackSpeedMultiplier: 2,
    moveSpeedMultiplier: 1.5,
    effect: "overdrive",
  },

  blackHole: {
    id: "blackHole",
    name: "BLACK HOLE",
    description: "적들을 중심으로 끌어당기고 지속 피해를 줍니다.",
    duration: 5,
    damagePerSecond: 35,
    radius: 350,
    effect: "gravityField",
  },

  celestialRain: {
    id: "celestialRain",
    name: "CELESTIAL RAIN",
    description: "무작위 위치에 강력한 에너지 탄막을 퍼붓습니다.",
    duration: 3,
    damage: 45,
    projectileCount: 24,
    effect: "projectileRain",
  },
};

export function getUltimateSkill(id) {
  return ULTIMATE_SKILLS[id] ?? null;
}

export function getAllUltimateSkills() {
  return Object.values(ULTIMATE_SKILLS);
}
