/**
 * Star Ranch - Competitions Data
 * Defines all competitions and events
 */

const COMPETITION_TYPES = {
    RACE: 'race',
    JUMPING: 'jumping',
    DRESSAGE: 'dressage',
    CROSS_COUNTRY: 'crossCountry',
    CHAMPIONSHIP: 'championship'
};

const COMPETITION_DIFFICULTIES = {
    BEGINNER: 'beginner',
    AMATEUR: 'amateur',
    PROFESSIONAL: 'professional',
    ELITE: 'elite',
    LEGENDARY: 'legendary'
};

const COMPETITIONS = {
    // Beginner Competitions
    localRace: {
        id: 'localRace',
        name: 'Local Sprint Race',
        emoji: '🏃',
        type: COMPETITION_TYPES.RACE,
        difficulty: COMPETITION_DIFFICULTIES.BEGINNER,
        description: 'A friendly race at the local fairgrounds.',
        requirements: {
            minLevel: 1,
            minSpeed: 30
        },
        statWeights: {
            speed: 0.6,
            stamina: 0.3,
            bonding: 0.1
        },
        entryCost: 50,
        rewards: {
            coins: { min: 100, max: 300 },
            xp: 50,
            trophyPoints: 1
        },
        cooldown: 300, // 5 minutes
        unlockLevel: 1
    },

    beginnerJump: {
        id: 'beginnerJump',
        name: 'Pony Club Jumps',
        emoji: '🦘',
        type: COMPETITION_TYPES.JUMPING,
        difficulty: COMPETITION_DIFFICULTIES.BEGINNER,
        description: 'Low jumps perfect for beginners.',
        requirements: {
            minLevel: 2,
            minJumping: 25
        },
        statWeights: {
            jumping: 0.5,
            speed: 0.2,
            dressage: 0.2,
            bonding: 0.1
        },
        entryCost: 75,
        rewards: {
            coins: { min: 150, max: 400 },
            xp: 75,
            trophyPoints: 2
        },
        cooldown: 300,
        unlockLevel: 2
    },

    farmShow: {
        id: 'farmShow',
        name: 'County Fair Show',
        emoji: '💃',
        type: COMPETITION_TYPES.DRESSAGE,
        difficulty: COMPETITION_DIFFICULTIES.BEGINNER,
        description: 'Show off your horse at the county fair.',
        requirements: {
            minLevel: 3,
            minDressage: 25
        },
        statWeights: {
            dressage: 0.6,
            bonding: 0.3,
            beauty: 0.1
        },
        entryCost: 60,
        rewards: {
            coins: { min: 120, max: 350 },
            xp: 60,
            trophyPoints: 2
        },
        cooldown: 300,
        unlockLevel: 3
    },

    // Amateur Competitions
    districtRace: {
        id: 'districtRace',
        name: 'District Derby',
        emoji: '🏇',
        type: COMPETITION_TYPES.RACE,
        difficulty: COMPETITION_DIFFICULTIES.AMATEUR,
        description: 'Regional racing competition.',
        requirements: {
            minLevel: 5,
            minSpeed: 50
        },
        statWeights: {
            speed: 0.5,
            stamina: 0.35,
            bonding: 0.15
        },
        entryCost: 200,
        rewards: {
            coins: { min: 500, max: 1200 },
            xp: 150,
            trophyPoints: 5
        },
        cooldown: 600,
        unlockLevel: 5
    },

    regionalJumping: {
        id: 'regionalJumping',
        name: 'Regional Showjumping',
        emoji: '🏆',
        type: COMPETITION_TYPES.JUMPING,
        difficulty: COMPETITION_DIFFICULTIES.AMATEUR,
        description: 'Competitive jumping event.',
        requirements: {
            minLevel: 7,
            minJumping: 45
        },
        statWeights: {
            jumping: 0.45,
            speed: 0.25,
            dressage: 0.2,
            bonding: 0.1
        },
        entryCost: 300,
        rewards: {
            coins: { min: 700, max: 1500 },
            xp: 200,
            trophyPoints: 8
        },
        cooldown: 600,
        unlockLevel: 7
    },

    dressageClassic: {
        id: 'dressageClassic',
        name: 'Dressage Classic',
        emoji: '🎭',
        type: COMPETITION_TYPES.DRESSAGE,
        difficulty: COMPETITION_DIFFICULTIES.AMATEUR,
        description: 'Classical dressage competition.',
        requirements: {
            minLevel: 8,
            minDressage: 50
        },
        statWeights: {
            dressage: 0.55,
            bonding: 0.25,
            beauty: 0.2
        },
        entryCost: 250,
        rewards: {
            coins: { min: 600, max: 1400 },
            xp: 175,
            trophyPoints: 7
        },
        cooldown: 600,
        unlockLevel: 8
    },

    crossCountryTrial: {
        id: 'crossCountryTrial',
        name: 'Cross-Country Trial',
        emoji: '🌲',
        type: COMPETITION_TYPES.CROSS_COUNTRY,
        difficulty: COMPETITION_DIFFICULTIES.AMATEUR,
        description: 'Navigate through varied terrain.',
        requirements: {
            minLevel: 10,
            minStamina: 50,
            minJumping: 40
        },
        statWeights: {
            stamina: 0.35,
            speed: 0.25,
            jumping: 0.25,
            bonding: 0.15
        },
        entryCost: 400,
        rewards: {
            coins: { min: 900, max: 2000 },
            xp: 250,
            trophyPoints: 10
        },
        cooldown: 900,
        unlockLevel: 10
    },

    // Professional Competitions
    nationalRace: {
        id: 'nationalRace',
        name: 'National Stakes',
        emoji: '🎪',
        type: COMPETITION_TYPES.RACE,
        difficulty: COMPETITION_DIFFICULTIES.PROFESSIONAL,
        description: 'Prestigious national racing event.',
        requirements: {
            minLevel: 15,
            minSpeed: 70
        },
        statWeights: {
            speed: 0.45,
            stamina: 0.4,
            bonding: 0.15
        },
        entryCost: 1000,
        rewards: {
            coins: { min: 3000, max: 7000 },
            xp: 500,
            trophyPoints: 25,
            gems: { min: 1, max: 3 }
        },
        cooldown: 1800,
        unlockLevel: 15
    },

    grandPrixJumping: {
        id: 'grandPrixJumping',
        name: 'Grand Prix Jumping',
        emoji: '🥇',
        type: COMPETITION_TYPES.JUMPING,
        difficulty: COMPETITION_DIFFICULTIES.PROFESSIONAL,
        description: 'Elite showjumping competition.',
        requirements: {
            minLevel: 18,
            minJumping: 75
        },
        statWeights: {
            jumping: 0.4,
            speed: 0.25,
            dressage: 0.2,
            stamina: 0.15
        },
        entryCost: 1500,
        rewards: {
            coins: { min: 4000, max: 9000 },
            xp: 600,
            trophyPoints: 35,
            gems: { min: 2, max: 5 }
        },
        cooldown: 1800,
        unlockLevel: 18
    },

    dressageChampionship: {
        id: 'dressageChampionship',
        name: 'Dressage Championship',
        emoji: '👑',
        type: COMPETITION_TYPES.DRESSAGE,
        difficulty: COMPETITION_DIFFICULTIES.PROFESSIONAL,
        description: 'Top-tier dressage event.',
        requirements: {
            minLevel: 20,
            minDressage: 80
        },
        statWeights: {
            dressage: 0.5,
            bonding: 0.25,
            beauty: 0.15,
            stamina: 0.1
        },
        entryCost: 1200,
        rewards: {
            coins: { min: 3500, max: 8000 },
            xp: 550,
            trophyPoints: 30,
            gems: { min: 1, max: 4 }
        },
        cooldown: 1800,
        unlockLevel: 20
    },

    // Elite Competitions
    internationalDerby: {
        id: 'internationalDerby',
        name: 'International Derby',
        emoji: '🌍',
        type: COMPETITION_TYPES.RACE,
        difficulty: COMPETITION_DIFFICULTIES.ELITE,
        description: 'World-class racing event.',
        requirements: {
            minLevel: 25,
            minSpeed: 85
        },
        statWeights: {
            speed: 0.4,
            stamina: 0.4,
            bonding: 0.2
        },
        entryCost: 5000,
        rewards: {
            coins: { min: 15000, max: 35000 },
            xp: 1500,
            trophyPoints: 100,
            gems: { min: 10, max: 20 }
        },
        cooldown: 3600,
        unlockLevel: 25
    },

    worldCupJumping: {
        id: 'worldCupJumping',
        name: 'World Cup Jumping',
        emoji: '🌟',
        type: COMPETITION_TYPES.JUMPING,
        difficulty: COMPETITION_DIFFICULTIES.ELITE,
        description: 'The pinnacle of showjumping.',
        requirements: {
            minLevel: 28,
            minJumping: 90
        },
        statWeights: {
            jumping: 0.35,
            speed: 0.25,
            dressage: 0.2,
            stamina: 0.2
        },
        entryCost: 7500,
        rewards: {
            coins: { min: 20000, max: 45000 },
            xp: 2000,
            trophyPoints: 150,
            gems: { min: 15, max: 30 }
        },
        cooldown: 3600,
        unlockLevel: 28
    },

    olympicEventing: {
        id: 'olympicEventing',
        name: 'Olympic Eventing',
        emoji: '🏅',
        type: COMPETITION_TYPES.CROSS_COUNTRY,
        difficulty: COMPETITION_DIFFICULTIES.ELITE,
        description: 'Three-day eventing at Olympic level.',
        requirements: {
            minLevel: 30,
            minSpeed: 80,
            minJumping: 80,
            minDressage: 80,
            minStamina: 85
        },
        statWeights: {
            dressage: 0.25,
            jumping: 0.25,
            speed: 0.2,
            stamina: 0.2,
            bonding: 0.1
        },
        entryCost: 10000,
        rewards: {
            coins: { min: 30000, max: 60000 },
            xp: 3000,
            trophyPoints: 200,
            gems: { min: 25, max: 50 }
        },
        cooldown: 7200,
        unlockLevel: 30
    },

    // Legendary Championship
    starChampionship: {
        id: 'starChampionship',
        name: 'Star Championship',
        emoji: '⭐',
        type: COMPETITION_TYPES.CHAMPIONSHIP,
        difficulty: COMPETITION_DIFFICULTIES.LEGENDARY,
        description: 'The ultimate test for legendary horses.',
        requirements: {
            minLevel: 35,
            minSpeed: 95,
            minJumping: 95,
            minDressage: 95,
            minStamina: 95
        },
        statWeights: {
            speed: 0.2,
            jumping: 0.2,
            dressage: 0.2,
            stamina: 0.2,
            bonding: 0.2
        },
        entryCost: 25000,
        rewards: {
            coins: { min: 100000, max: 200000 },
            xp: 10000,
            trophyPoints: 500,
            gems: { min: 100, max: 200 },
            special: 'legendaryTrophy'
        },
        cooldown: 86400, // 24 hours
        unlockLevel: 35
    }
};

// Get competitions by type
function getCompetitionsByType(type) {
    return Object.values(COMPETITIONS).filter(c => c.type === type);
}

// Get competitions by difficulty
function getCompetitionsByDifficulty(difficulty) {
    return Object.values(COMPETITIONS).filter(c => c.difficulty === difficulty);
}

// Get available competitions for player level
function getAvailableCompetitions(level) {
    return Object.values(COMPETITIONS).filter(c => c.unlockLevel <= level);
}

// Check if horse meets competition requirements
function meetsRequirements(horse, competition) {
    const reqs = competition.requirements;
    if (horse.level < reqs.minLevel) return false;
    if (reqs.minSpeed && horse.stats.speed < reqs.minSpeed) return false;
    if (reqs.minJumping && horse.stats.jumping < reqs.minJumping) return false;
    if (reqs.minDressage && horse.stats.dressage < reqs.minDressage) return false;
    if (reqs.minStamina && horse.stats.stamina < reqs.minStamina) return false;
    return true;
}

// Calculate competition score
function calculateCompetitionScore(horse, competition) {
    const weights = competition.statWeights;
    let score = 0;

    if (weights.speed) score += horse.stats.speed * weights.speed;
    if (weights.jumping) score += horse.stats.jumping * weights.jumping;
    if (weights.dressage) score += horse.stats.dressage * weights.dressage;
    if (weights.stamina) score += horse.stats.stamina * weights.stamina;
    if (weights.bonding) score += horse.bonding * weights.bonding;
    if (weights.beauty) score += (horse.cleanliness || 50) * weights.beauty;

    // Add some randomness (±15%)
    const variance = 0.15;
    const randomFactor = 1 + (Math.random() * variance * 2 - variance);

    return Math.floor(score * randomFactor);
}

// Difficulty colors
function getDifficultyColor(difficulty) {
    const colors = {
        [COMPETITION_DIFFICULTIES.BEGINNER]: '#34d399',
        [COMPETITION_DIFFICULTIES.AMATEUR]: '#60a5fa',
        [COMPETITION_DIFFICULTIES.PROFESSIONAL]: '#a78bfa',
        [COMPETITION_DIFFICULTIES.ELITE]: '#f59e0b',
        [COMPETITION_DIFFICULTIES.LEGENDARY]: '#ef4444'
    };
    return colors[difficulty] || colors.beginner;
}
