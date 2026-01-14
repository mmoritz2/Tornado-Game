/**
 * Star Ranch - Horse Breeds Data
 * Defines all available horse breeds with their characteristics
 */

const HORSE_BREEDS = {
    // Common Breeds
    quarterHorse: {
        id: 'quarterHorse',
        name: 'Quarter Horse',
        emoji: '🐴',
        rarity: 'common',
        description: 'A versatile American breed known for speed in short distances.',
        baseStats: {
            speed: 70,
            jumping: 50,
            dressage: 45,
            stamina: 65
        },
        colors: ['bay', 'chestnut', 'black', 'palomino', 'buckskin'],
        price: 500,
        unlockLevel: 1
    },

    appaloosa: {
        id: 'appaloosa',
        name: 'Appaloosa',
        emoji: '🐴',
        rarity: 'common',
        description: 'Beautiful spotted coat patterns and gentle temperament.',
        baseStats: {
            speed: 55,
            jumping: 55,
            dressage: 50,
            stamina: 70
        },
        colors: ['leopard', 'blanket', 'snowflake', 'marble'],
        price: 600,
        unlockLevel: 1
    },

    mustang: {
        id: 'mustang',
        name: 'Mustang',
        emoji: '🐎',
        rarity: 'common',
        description: 'Wild spirit of the American West, hardy and resilient.',
        baseStats: {
            speed: 60,
            jumping: 45,
            dressage: 40,
            stamina: 80
        },
        colors: ['bay', 'black', 'dun', 'grulla', 'roan'],
        price: 450,
        unlockLevel: 1
    },

    // Uncommon Breeds
    arabian: {
        id: 'arabian',
        name: 'Arabian',
        emoji: '🐴',
        rarity: 'uncommon',
        description: 'One of the oldest breeds, known for endurance and beauty.',
        baseStats: {
            speed: 75,
            jumping: 55,
            dressage: 65,
            stamina: 85
        },
        colors: ['gray', 'chestnut', 'bay', 'black'],
        price: 1500,
        unlockLevel: 5
    },

    thoroughbred: {
        id: 'thoroughbred',
        name: 'Thoroughbred',
        emoji: '🏇',
        rarity: 'uncommon',
        description: 'The ultimate racing breed, built for speed.',
        baseStats: {
            speed: 90,
            jumping: 60,
            dressage: 50,
            stamina: 60
        },
        colors: ['bay', 'chestnut', 'black', 'gray'],
        price: 2000,
        unlockLevel: 7
    },

    paint: {
        id: 'paint',
        name: 'Paint Horse',
        emoji: '🐴',
        rarity: 'uncommon',
        description: 'Colorful coat patterns combined with stock horse build.',
        baseStats: {
            speed: 65,
            jumping: 55,
            dressage: 55,
            stamina: 70
        },
        colors: ['tobiano', 'overo', 'tovero', 'splashed'],
        price: 1200,
        unlockLevel: 4
    },

    // Rare Breeds
    friesian: {
        id: 'friesian',
        name: 'Friesian',
        emoji: '🐴',
        rarity: 'rare',
        description: 'Majestic black horses with flowing manes and feathered hooves.',
        baseStats: {
            speed: 55,
            jumping: 65,
            dressage: 85,
            stamina: 70
        },
        colors: ['black'],
        price: 4000,
        unlockLevel: 10
    },

    andalusian: {
        id: 'andalusian',
        name: 'Andalusian',
        emoji: '🐴',
        rarity: 'rare',
        description: 'Spanish breed of elegance and power, perfect for dressage.',
        baseStats: {
            speed: 65,
            jumping: 70,
            dressage: 90,
            stamina: 65
        },
        colors: ['gray', 'bay', 'black'],
        price: 4500,
        unlockLevel: 12
    },

    hanoverian: {
        id: 'hanoverian',
        name: 'Hanoverian',
        emoji: '🐴',
        rarity: 'rare',
        description: 'German warmblood breed, exceptional for show jumping.',
        baseStats: {
            speed: 70,
            jumping: 90,
            dressage: 75,
            stamina: 70
        },
        colors: ['bay', 'chestnut', 'black', 'gray'],
        price: 5000,
        unlockLevel: 15
    },

    // Epic Breeds
    lipizzan: {
        id: 'lipizzan',
        name: 'Lipizzan',
        emoji: '🐴',
        rarity: 'epic',
        description: 'The famous dancing white horses of Vienna.',
        baseStats: {
            speed: 60,
            jumping: 75,
            dressage: 95,
            stamina: 75
        },
        colors: ['gray', 'white'],
        price: 10000,
        unlockLevel: 20
    },

    akhalTeke: {
        id: 'akhalTeke',
        name: 'Akhal-Teke',
        emoji: '🐴',
        rarity: 'epic',
        description: 'The "golden horse" known for its metallic sheen coat.',
        baseStats: {
            speed: 85,
            jumping: 70,
            dressage: 75,
            stamina: 90
        },
        colors: ['cremello', 'palomino', 'buckskin', 'bay'],
        price: 12000,
        unlockLevel: 22
    },

    gypsy: {
        id: 'gypsy',
        name: 'Gypsy Vanner',
        emoji: '🐴',
        rarity: 'epic',
        description: 'Stunning feathered hooves and flowing mane, gentle giants.',
        baseStats: {
            speed: 50,
            jumping: 60,
            dressage: 80,
            stamina: 85
        },
        colors: ['piebald', 'skewbald', 'black', 'palomino'],
        price: 8000,
        unlockLevel: 18
    },

    // Legendary Breeds
    unicorn: {
        id: 'unicorn',
        name: 'Star Unicorn',
        emoji: '🦄',
        rarity: 'legendary',
        description: 'A magical creature of legend, blessed by the stars.',
        baseStats: {
            speed: 95,
            jumping: 95,
            dressage: 95,
            stamina: 95
        },
        colors: ['white', 'silver', 'rainbow', 'starlight'],
        price: 50000,
        unlockLevel: 30
    },

    pegasus: {
        id: 'pegasus',
        name: 'Cloud Pegasus',
        emoji: '🐴',
        rarity: 'legendary',
        description: 'Winged horse that soars through the clouds.',
        baseStats: {
            speed: 100,
            jumping: 100,
            dressage: 85,
            stamina: 90
        },
        colors: ['white', 'celestial', 'stardust'],
        price: 75000,
        unlockLevel: 35,
        special: 'wings'
    },

    nightMare: {
        id: 'nightMare',
        name: 'Night Mare',
        emoji: '🐴',
        rarity: 'legendary',
        description: 'A mystical dark horse that glows under moonlight.',
        baseStats: {
            speed: 90,
            jumping: 85,
            dressage: 90,
            stamina: 100
        },
        colors: ['midnight', 'shadow', 'eclipse'],
        price: 60000,
        unlockLevel: 32
    }
};

// Color definitions for coat rendering
const COAT_COLORS = {
    bay: { primary: '#8B4513', secondary: '#654321', mane: '#1a1a1a' },
    chestnut: { primary: '#CD853F', secondary: '#A0522D', mane: '#8B4513' },
    black: { primary: '#1a1a1a', secondary: '#333333', mane: '#000000' },
    palomino: { primary: '#FFD700', secondary: '#DAA520', mane: '#FFFACD' },
    buckskin: { primary: '#C4A777', secondary: '#8B7355', mane: '#1a1a1a' },
    gray: { primary: '#808080', secondary: '#696969', mane: '#C0C0C0' },
    white: { primary: '#FFFAFA', secondary: '#F5F5F5', mane: '#FFFFFF' },
    dun: { primary: '#C9B896', secondary: '#8B7355', mane: '#5C4033' },
    grulla: { primary: '#708090', secondary: '#5F6A6A', mane: '#2F4F4F' },
    roan: { primary: '#BC8F8F', secondary: '#8B6969', mane: '#5C4033' },
    leopard: { primary: '#FFFAFA', secondary: '#2F4F4F', mane: '#1a1a1a', pattern: 'spots' },
    blanket: { primary: '#8B4513', secondary: '#FFFAFA', mane: '#1a1a1a', pattern: 'blanket' },
    snowflake: { primary: '#8B4513', secondary: '#FFFAFA', mane: '#1a1a1a', pattern: 'snowflake' },
    marble: { primary: '#FFFAFA', secondary: '#C0C0C0', mane: '#808080', pattern: 'marble' },
    tobiano: { primary: '#FFFAFA', secondary: '#8B4513', mane: '#1a1a1a', pattern: 'tobiano' },
    overo: { primary: '#8B4513', secondary: '#FFFAFA', mane: '#5C4033', pattern: 'overo' },
    tovero: { primary: '#FFFAFA', secondary: '#8B4513', mane: '#1a1a1a', pattern: 'tovero' },
    splashed: { primary: '#FFFAFA', secondary: '#1a1a1a', mane: '#1a1a1a', pattern: 'splashed' },
    piebald: { primary: '#1a1a1a', secondary: '#FFFAFA', mane: '#1a1a1a', pattern: 'piebald' },
    skewbald: { primary: '#8B4513', secondary: '#FFFAFA', mane: '#5C4033', pattern: 'skewbald' },
    cremello: { primary: '#FFFDD0', secondary: '#F5DEB3', mane: '#FFFACD' },
    midnight: { primary: '#191970', secondary: '#000080', mane: '#4169E1', glow: true },
    shadow: { primary: '#2F2F2F', secondary: '#1a1a1a', mane: '#4a4a4a', glow: true },
    eclipse: { primary: '#2E0854', secondary: '#1a0033', mane: '#9400D3', glow: true },
    silver: { primary: '#C0C0C0', secondary: '#A9A9A9', mane: '#E8E8E8', sparkle: true },
    rainbow: { primary: '#FFB6C1', secondary: '#87CEEB', mane: '#DDA0DD', rainbow: true },
    starlight: { primary: '#E6E6FA', secondary: '#D8BFD8', mane: '#FFFACD', sparkle: true },
    celestial: { primary: '#87CEEB', secondary: '#B0E0E6', mane: '#FFFACD', sparkle: true },
    stardust: { primary: '#DDA0DD', secondary: '#E6E6FA', mane: '#FFFACD', sparkle: true }
};

// Helper function to get breed by rarity
function getBreedsByRarity(rarity) {
    return Object.values(HORSE_BREEDS).filter(breed => breed.rarity === rarity);
}

// Helper function to get available breeds for player level
function getAvailableBreeds(level) {
    return Object.values(HORSE_BREEDS).filter(breed => breed.unlockLevel <= level);
}

// Get rarity color
function getRarityColor(rarity) {
    const colors = {
        common: '#9ca3af',
        uncommon: '#34d399',
        rare: '#60a5fa',
        epic: '#a78bfa',
        legendary: '#fbbf24'
    };
    return colors[rarity] || colors.common;
}
