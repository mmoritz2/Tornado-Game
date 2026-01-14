/**
 * Star Ranch - Buildings Data
 * Defines all ranch buildings and decorations
 */

const BUILDING_TYPES = {
    STABLE: 'stable',
    PASTURE: 'pasture',
    TRAINING: 'training',
    UTILITY: 'utility',
    DECORATION: 'decoration'
};

const BUILDINGS = {
    // Stables
    basicStable: {
        id: 'basicStable',
        name: 'Wooden Stable',
        emoji: '🏠',
        type: BUILDING_TYPES.STABLE,
        description: 'A cozy wooden stable for your horses.',
        capacity: 2,
        size: { width: 3, height: 2 },
        price: 500,
        unlockLevel: 1,
        buildTime: 0, // Instant
        benefits: {
            shelter: true,
            happinessBonus: 5
        }
    },

    mediumStable: {
        id: 'mediumStable',
        name: 'Stone Stable',
        emoji: '🏛️',
        type: BUILDING_TYPES.STABLE,
        description: 'Sturdy stone stable with more room.',
        capacity: 4,
        size: { width: 4, height: 3 },
        price: 2000,
        unlockLevel: 5,
        buildTime: 60, // 1 minute
        benefits: {
            shelter: true,
            happinessBonus: 10,
            healthBonus: 5
        }
    },

    luxuryStable: {
        id: 'luxuryStable',
        name: 'Luxury Barn',
        emoji: '🏰',
        type: BUILDING_TYPES.STABLE,
        description: 'Premium accommodations for elite horses.',
        capacity: 8,
        size: { width: 5, height: 4 },
        price: 10000,
        unlockLevel: 15,
        buildTime: 300, // 5 minutes
        benefits: {
            shelter: true,
            happinessBonus: 20,
            healthBonus: 15,
            trainingBonus: 10
        }
    },

    royalStable: {
        id: 'royalStable',
        name: 'Royal Stables',
        emoji: '👑',
        type: BUILDING_TYPES.STABLE,
        description: 'Fit for royalty. The ultimate horse palace.',
        capacity: 12,
        size: { width: 6, height: 5 },
        price: 50000,
        unlockLevel: 25,
        buildTime: 600, // 10 minutes
        benefits: {
            shelter: true,
            happinessBonus: 35,
            healthBonus: 25,
            trainingBonus: 20,
            breedingBonus: 15
        }
    },

    // Pastures
    smallPasture: {
        id: 'smallPasture',
        name: 'Small Pasture',
        emoji: '🌿',
        type: BUILDING_TYPES.PASTURE,
        description: 'A grassy area for horses to roam.',
        capacity: 3,
        size: { width: 4, height: 4 },
        price: 300,
        unlockLevel: 2,
        buildTime: 0,
        benefits: {
            outdoor: true,
            happinessBonus: 10,
            staminaRegen: 5
        }
    },

    largePasture: {
        id: 'largePasture',
        name: 'Large Meadow',
        emoji: '🏞️',
        type: BUILDING_TYPES.PASTURE,
        description: 'Expansive meadow with lush grass.',
        capacity: 6,
        size: { width: 6, height: 6 },
        price: 1500,
        unlockLevel: 8,
        buildTime: 120,
        benefits: {
            outdoor: true,
            happinessBonus: 20,
            staminaRegen: 10,
            naturalFeeding: true
        }
    },

    paradise: {
        id: 'paradise',
        name: 'Horse Paradise',
        emoji: '🌈',
        type: BUILDING_TYPES.PASTURE,
        description: 'A magical meadow with streams and flowers.',
        capacity: 10,
        size: { width: 8, height: 8 },
        price: 25000,
        unlockLevel: 20,
        buildTime: 600,
        benefits: {
            outdoor: true,
            happinessBonus: 40,
            staminaRegen: 20,
            naturalFeeding: true,
            healingAura: 5
        }
    },

    // Training Facilities
    trainingRing: {
        id: 'trainingRing',
        name: 'Training Ring',
        emoji: '⭕',
        type: BUILDING_TYPES.TRAINING,
        description: 'Basic ring for horse training.',
        size: { width: 4, height: 4 },
        price: 800,
        unlockLevel: 3,
        buildTime: 60,
        benefits: {
            trainingSpeed: 1.0,
            maxTrainingLevel: 20
        }
    },

    jumpingArena: {
        id: 'jumpingArena',
        name: 'Jumping Arena',
        emoji: '🦘',
        type: BUILDING_TYPES.TRAINING,
        description: 'Arena with jumps for training.',
        size: { width: 5, height: 4 },
        price: 3000,
        unlockLevel: 10,
        buildTime: 180,
        benefits: {
            trainingSpeed: 1.5,
            jumpingBonus: 20,
            maxTrainingLevel: 50
        }
    },

    dressageArena: {
        id: 'dressageArena',
        name: 'Dressage Arena',
        emoji: '💃',
        type: BUILDING_TYPES.TRAINING,
        description: 'Precision arena for dressage training.',
        size: { width: 5, height: 5 },
        price: 3500,
        unlockLevel: 12,
        buildTime: 180,
        benefits: {
            trainingSpeed: 1.5,
            dressageBonus: 20,
            maxTrainingLevel: 50
        }
    },

    raceTrack: {
        id: 'raceTrack',
        name: 'Race Track',
        emoji: '🏁',
        type: BUILDING_TYPES.TRAINING,
        description: 'Professional track for speed training.',
        size: { width: 8, height: 6 },
        price: 8000,
        unlockLevel: 15,
        buildTime: 300,
        benefits: {
            trainingSpeed: 2.0,
            speedBonus: 25,
            staminaBonus: 15,
            maxTrainingLevel: 75
        }
    },

    olympicCenter: {
        id: 'olympicCenter',
        name: 'Olympic Center',
        emoji: '🏟️',
        type: BUILDING_TYPES.TRAINING,
        description: 'World-class facility for champions.',
        size: { width: 10, height: 8 },
        price: 50000,
        unlockLevel: 30,
        buildTime: 900,
        benefits: {
            trainingSpeed: 3.0,
            allStatsBonus: 20,
            maxTrainingLevel: 100
        }
    },

    // Utility Buildings
    waterTrough: {
        id: 'waterTrough',
        name: 'Water Trough',
        emoji: '🚰',
        type: BUILDING_TYPES.UTILITY,
        description: 'Fresh water for your horses.',
        size: { width: 1, height: 1 },
        price: 100,
        unlockLevel: 1,
        buildTime: 0,
        benefits: {
            autoWater: true
        }
    },

    feedingStation: {
        id: 'feedingStation',
        name: 'Feeding Station',
        emoji: '🍽️',
        type: BUILDING_TYPES.UTILITY,
        description: 'Automated feeding for convenience.',
        size: { width: 2, height: 1 },
        price: 500,
        unlockLevel: 5,
        buildTime: 30,
        benefits: {
            autoFeed: true,
            feedEfficiency: 1.2
        }
    },

    groomingStation: {
        id: 'groomingStation',
        name: 'Grooming Spa',
        emoji: '🛁',
        type: BUILDING_TYPES.UTILITY,
        description: 'Luxurious spa for horse grooming.',
        size: { width: 2, height: 2 },
        price: 1500,
        unlockLevel: 8,
        buildTime: 120,
        benefits: {
            groomingSpeed: 2.0,
            cleanlinessBonus: 20
        }
    },

    vetClinic: {
        id: 'vetClinic',
        name: 'Veterinary Clinic',
        emoji: '🏥',
        type: BUILDING_TYPES.UTILITY,
        description: 'On-site medical care for your horses.',
        size: { width: 3, height: 2 },
        price: 5000,
        unlockLevel: 12,
        buildTime: 240,
        benefits: {
            autoHeal: true,
            healthBonus: 15,
            sicknessPrevention: 50
        }
    },

    breedingBarn: {
        id: 'breedingBarn',
        name: 'Breeding Barn',
        emoji: '💕',
        type: BUILDING_TYPES.UTILITY,
        description: 'Facility for horse breeding.',
        size: { width: 4, height: 3 },
        price: 10000,
        unlockLevel: 15,
        buildTime: 300,
        benefits: {
            canBreed: true,
            breedingSuccess: 1.2
        }
    },

    // Decorations
    fence: {
        id: 'fence',
        name: 'Wooden Fence',
        emoji: '🪵',
        type: BUILDING_TYPES.DECORATION,
        description: 'Classic wooden fencing.',
        size: { width: 1, height: 1 },
        price: 25,
        unlockLevel: 1,
        buildTime: 0,
        beauty: 2
    },

    flowers: {
        id: 'flowers',
        name: 'Flower Garden',
        emoji: '🌸',
        type: BUILDING_TYPES.DECORATION,
        description: 'Beautiful flowers to brighten the ranch.',
        size: { width: 1, height: 1 },
        price: 50,
        unlockLevel: 2,
        buildTime: 0,
        beauty: 5
    },

    fountain: {
        id: 'fountain',
        name: 'Stone Fountain',
        emoji: '⛲',
        type: BUILDING_TYPES.DECORATION,
        description: 'Elegant fountain centerpiece.',
        size: { width: 2, height: 2 },
        price: 500,
        unlockLevel: 8,
        buildTime: 60,
        beauty: 20
    },

    statue: {
        id: 'statue',
        name: 'Horse Statue',
        emoji: '🗽',
        type: BUILDING_TYPES.DECORATION,
        description: 'Majestic bronze horse statue.',
        size: { width: 1, height: 1 },
        price: 1000,
        unlockLevel: 12,
        buildTime: 120,
        beauty: 30
    },

    windmill: {
        id: 'windmill',
        name: 'Windmill',
        emoji: '🌬️',
        type: BUILDING_TYPES.DECORATION,
        description: 'Charming windmill landmark.',
        size: { width: 2, height: 2 },
        price: 2000,
        unlockLevel: 15,
        buildTime: 180,
        beauty: 40
    },

    pond: {
        id: 'pond',
        name: 'Scenic Pond',
        emoji: '🦆',
        type: BUILDING_TYPES.DECORATION,
        description: 'Peaceful pond with ducks.',
        size: { width: 3, height: 3 },
        price: 3000,
        unlockLevel: 10,
        buildTime: 240,
        beauty: 50,
        benefits: {
            happinessAura: 5
        }
    },

    tree: {
        id: 'tree',
        name: 'Oak Tree',
        emoji: '🌳',
        type: BUILDING_TYPES.DECORATION,
        description: 'Shade-giving oak tree.',
        size: { width: 1, height: 1 },
        price: 100,
        unlockLevel: 1,
        buildTime: 0,
        beauty: 8,
        benefits: {
            shade: true
        }
    },

    haybale: {
        id: 'haybale',
        name: 'Hay Bale',
        emoji: '🌾',
        type: BUILDING_TYPES.DECORATION,
        description: 'Rustic hay bale decoration.',
        size: { width: 1, height: 1 },
        price: 30,
        unlockLevel: 1,
        buildTime: 0,
        beauty: 3
    },

    rainbow: {
        id: 'rainbow',
        name: 'Rainbow Arch',
        emoji: '🌈',
        type: BUILDING_TYPES.DECORATION,
        description: 'Magical rainbow archway.',
        size: { width: 3, height: 1 },
        price: 10000,
        unlockLevel: 25,
        buildTime: 0,
        beauty: 100,
        benefits: {
            magicalAura: true,
            happinessAura: 15
        }
    }
};

// Get buildings by type
function getBuildingsByType(type) {
    return Object.values(BUILDINGS).filter(b => b.type === type);
}

// Get available buildings for player level
function getAvailableBuildings(level) {
    return Object.values(BUILDINGS).filter(b => b.unlockLevel <= level);
}

// Calculate total horse capacity from buildings
function calculateTotalCapacity(ownedBuildings) {
    return ownedBuildings.reduce((total, b) => {
        const building = BUILDINGS[b.id];
        return total + (building?.capacity || 0);
    }, 0);
}
