
export const WEAPON_EVOLUTIONS = {
  laser: {
    split: {
      id: "laser_split",
      name: "SPLIT RAY",
      description: "레이저가 여러 갈래로 분열됩니다.",
      changes: {
        projectileCount: 3,
        damage: 14,
        cooldown: 0.65,
      },
    },

    pierce: {
      id: "laser_pierce",
      name: "PHASE BEAM",
      description: "적을 관통하는 위상 레이저입니다.",
      changes: {
        piercing: 5,
        damage: 22,
      },
    },
  },

  plasma: {
    orbit: {
      id: "plasma_orbit",
      name: "NOVA ORBIT",
      description: "플라즈마 구체가 더 넓게 회전합니다.",
      changes: {
        projectileCount: 4,
        attackRange: 210,
        damage: 16,
      },
    },

    gravity: {
      id: "plasma_gravity",
      name: "GRAVITY WELL",
      description: "주변 적을 끌어당기는 힘을 얻습니다.",
      changes: {
        attackRange: 230,
        damage: 18,
      },
    },
  },

  missile: {
    split: {
      id: "missile_split",
      name: "CLUSTER MISSILE",
      description: "미사일이 여러 발로 분열됩니다.",
      changes: {
        projectileCount: 3,
        damage: 20,
      },
    },

    chain: {
      id: "missile_chain",
      name: "HUNTER CHAIN",
      description: "다음 적을 연속 추적합니다.",
      changes: {
        piercing: 2,
        damage: 32,
      },
    },
  },

  lightning: {
    chain: {
      id: "lightning_chain",
      name: "THUNDER CHAIN",
      description: "전류가 더 많은 적에게 전달됩니다.",
      changes: {
        piercing: 5,
        attackRange: 380,
        damage: 19,
      },
    },

    conduction: {
      id: "lightning_conduction",
      name: "OVERLOAD",
      description: "전류의 공격력이 강화됩니다.",
      changes: {
        damage: 28,
        cooldown: 0.9,
      },
    },
  },
};

export function getEvolution(weaponType, catalystType) {
  return WEAPON_EVOLUTIONS[weaponType]?.[catalystType] || null;
}

export function getAvailableEvolutions(weaponType) {
  return Object.values(WEAPON_EVOLUTIONS[weaponType] || {});
}
