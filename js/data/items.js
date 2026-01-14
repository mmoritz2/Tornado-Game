/**
 * Star Ranch - Items Data
 * Defines all items available in the game
 */

const ITEM_CATEGORIES = {
    FOOD: 'food',
    GROOMING: 'grooming',
    MEDICINE: 'medicine',
    TREATS: 'treats',
    EQUIPMENT: 'equipment'
};

const ITEMS = {
    // Food Items
    hay: {
        id: 'hay',
        name: 'Fresh Hay',
        emoji: '🌾',
        category: ITEM_CATEGORIES.FOOD,
        description: 'Basic nutrition for your horses.',
        effect: { hunger: 30 },
        price: 10,
        unlockLevel: 1
    },

    oats: {
        id: 'oats',
        name: 'Premium Oats',
        emoji: '🌾',
        category: ITEM_CATEGORIES.FOOD,
        description: 'High-quality oats for extra energy.',
        effect: { hunger: 50, energy: 10 },
        price: 25,
        unlockLevel: 3
    },

    apples: {
        id: 'apples',
        name: 'Fresh Apples',
        emoji: '🍎',
        category: ITEM_CATEGORIES.FOOD,
        description: 'Delicious and nutritious fruit.',
        effect: { hunger: 20, happiness: 15 },
        price: 15,
        unlockLevel: 2
    },

    carrots: {
        id: 'carrots',
        name: 'Crunchy Carrots',
        emoji: '🥕',
        category: ITEM_CATEGORIES.FOOD,
        description: 'A favorite healthy snack.',
        effect: { hunger: 25, happiness: 10 },
        price: 12,
        unlockLevel: 1
    },

    grainMix: {
        id: 'grainMix',
        name: 'Grain Mix',
        emoji: '🌾',
        category: ITEM_CATEGORIES.FOOD,
        description: 'Premium blend of grains and vitamins.',
        effect: { hunger: 70, energy: 20 },
        price: 50,
        unlockLevel: 8
    },

    superFeed: {
        id: 'superFeed',
        name: 'Champion Feed',
        emoji: '⭐',
        category: ITEM_CATEGORIES.FOOD,
        description: 'The ultimate nutrition for champions.',
        effect: { hunger: 100, energy: 50, happiness: 20 },
        price: 150,
        unlockLevel: 15
    },

    // Grooming Items
    brush: {
        id: 'brush',
        name: 'Soft Brush',
        emoji: '🪥',
        category: ITEM_CATEGORIES.GROOMING,
        description: 'Basic brush for daily grooming.',
        effect: { cleanliness: 30, happiness: 10 },
        price: 20,
        unlockLevel: 1,
        reusable: true,
        durability: 50
    },

    premiumBrush: {
        id: 'premiumBrush',
        name: 'Premium Brush',
        emoji: '✨',
        category: ITEM_CATEGORIES.GROOMING,
        description: 'High-quality brush that makes coats shine.',
        effect: { cleanliness: 50, happiness: 20 },
        price: 100,
        unlockLevel: 5,
        reusable: true,
        durability: 100
    },

    hoofPick: {
        id: 'hoofPick',
        name: 'Hoof Pick',
        emoji: '🔧',
        category: ITEM_CATEGORIES.GROOMING,
        description: 'Essential for hoof care.',
        effect: { cleanliness: 20, health: 10 },
        price: 30,
        unlockLevel: 2,
        reusable: true,
        durability: 80
    },

    shampoo: {
        id: 'shampoo',
        name: 'Horse Shampoo',
        emoji: '🧴',
        category: ITEM_CATEGORIES.GROOMING,
        description: 'Luxurious shampoo for a beautiful coat.',
        effect: { cleanliness: 80, happiness: 15 },
        price: 40,
        unlockLevel: 4
    },

    maneConditioner: {
        id: 'maneConditioner',
        name: 'Mane Conditioner',
        emoji: '💆',
        category: ITEM_CATEGORIES.GROOMING,
        description: 'Makes manes silky smooth.',
        effect: { cleanliness: 40, happiness: 25, beauty: 10 },
        price: 60,
        unlockLevel: 7
    },

    // Medicine Items
    vitamins: {
        id: 'vitamins',
        name: 'Vitamin Supplement',
        emoji: '💊',
        category: ITEM_CATEGORIES.MEDICINE,
        description: 'Daily vitamins for overall health.',
        effect: { health: 20, stamina: 5 },
        price: 35,
        unlockLevel: 3
    },

    healingSalve: {
        id: 'healingSalve',
        name: 'Healing Salve',
        emoji: '🏥',
        category: ITEM_CATEGORIES.MEDICINE,
        description: 'Heals minor injuries and ailments.',
        effect: { health: 50 },
        price: 75,
        unlockLevel: 6
    },

    energyTonic: {
        id: 'energyTonic',
        name: 'Energy Tonic',
        emoji: '⚡',
        category: ITEM_CATEGORIES.MEDICINE,
        description: 'Restores energy quickly.',
        effect: { energy: 50 },
        price: 60,
        unlockLevel: 5
    },

    superMedicine: {
        id: 'superMedicine',
        name: 'Miracle Cure',
        emoji: '🌟',
        category: ITEM_CATEGORIES.MEDICINE,
        description: 'Cures all ailments and fully restores health.',
        effect: { health: 100, energy: 100 },
        price: 250,
        unlockLevel: 12
    },

    // Treats
    sugarCube: {
        id: 'sugarCube',
        name: 'Sugar Cube',
        emoji: '🧊',
        category: ITEM_CATEGORIES.TREATS,
        description: 'A sweet reward your horse will love.',
        effect: { happiness: 25, bonding: 5 },
        price: 8,
        unlockLevel: 1
    },

    peppermint: {
        id: 'peppermint',
        name: 'Peppermint Treat',
        emoji: '🍬',
        category: ITEM_CATEGORIES.TREATS,
        description: 'Refreshing minty treat.',
        effect: { happiness: 35, bonding: 8 },
        price: 15,
        unlockLevel: 3
    },

    goldenApple: {
        id: 'goldenApple',
        name: 'Golden Apple',
        emoji: '🍏',
        category: ITEM_CATEGORIES.TREATS,
        description: 'A magical golden apple.',
        effect: { happiness: 50, bonding: 15, health: 10 },
        price: 100,
        unlockLevel: 10
    },

    starTreat: {
        id: 'starTreat',
        name: 'Star Treat',
        emoji: '⭐',
        category: ITEM_CATEGORIES.TREATS,
        description: 'Legendary treat that grants temporary stat boost.',
        effect: { happiness: 100, bonding: 25, tempBoost: { all: 10, duration: 3600 } },
        price: 500,
        unlockLevel: 20
    },

    // Equipment
    basicSaddle: {
        id: 'basicSaddle',
        name: 'Basic Saddle',
        emoji: '🐎',
        category: ITEM_CATEGORIES.EQUIPMENT,
        description: 'Standard riding saddle.',
        effect: { comfort: 10 },
        price: 200,
        unlockLevel: 2,
        equipSlot: 'saddle'
    },

    premiumSaddle: {
        id: 'premiumSaddle',
        name: 'Premium Saddle',
        emoji: '🏆',
        category: ITEM_CATEGORIES.EQUIPMENT,
        description: 'High-quality leather saddle.',
        effect: { comfort: 25, dressage: 5 },
        price: 800,
        unlockLevel: 10,
        equipSlot: 'saddle'
    },

    championSaddle: {
        id: 'championSaddle',
        name: 'Champion Saddle',
        emoji: '👑',
        category: ITEM_CATEGORIES.EQUIPMENT,
        description: 'Saddle fit for a champion.',
        effect: { comfort: 50, dressage: 15, speed: 5 },
        price: 3000,
        unlockLevel: 20,
        equipSlot: 'saddle'
    },

    basicBridle: {
        id: 'basicBridle',
        name: 'Basic Bridle',
        emoji: '🐴',
        category: ITEM_CATEGORIES.EQUIPMENT,
        description: 'Standard bridle for control.',
        effect: { control: 10 },
        price: 150,
        unlockLevel: 2,
        equipSlot: 'bridle'
    },

    racingHorseshoes: {
        id: 'racingHorseshoes',
        name: 'Racing Horseshoes',
        emoji: '🏃',
        category: ITEM_CATEGORIES.EQUIPMENT,
        description: 'Lightweight shoes for speed.',
        effect: { speed: 10 },
        price: 500,
        unlockLevel: 8,
        equipSlot: 'horseshoes'
    },

    jumpingHorseshoes: {
        id: 'jumpingHorseshoes',
        name: 'Jumping Horseshoes',
        emoji: '🦘',
        category: ITEM_CATEGORIES.EQUIPMENT,
        description: 'Special shoes for better jumping.',
        effect: { jumping: 10 },
        price: 500,
        unlockLevel: 8,
        equipSlot: 'horseshoes'
    },

    protectiveBoots: {
        id: 'protectiveBoots',
        name: 'Protective Boots',
        emoji: '🥾',
        category: ITEM_CATEGORIES.EQUIPMENT,
        description: 'Leg protection during training.',
        effect: { stamina: 10, protection: 15 },
        price: 300,
        unlockLevel: 6,
        equipSlot: 'boots'
    },

    blanket: {
        id: 'blanket',
        name: 'Warm Blanket',
        emoji: '🛡️',
        category: ITEM_CATEGORIES.EQUIPMENT,
        description: 'Keeps your horse warm and cozy.',
        effect: { health: 5, happiness: 10 },
        price: 100,
        unlockLevel: 3,
        equipSlot: 'blanket'
    }
};

// Get items by category
function getItemsByCategory(category) {
    return Object.values(ITEMS).filter(item => item.category === category);
}

// Get available items for player level
function getAvailableItems(level) {
    return Object.values(ITEMS).filter(item => item.unlockLevel <= level);
}

// Get item price with any discounts
function getItemPrice(itemId, discountPercent = 0) {
    const item = ITEMS[itemId];
    if (!item) return 0;
    return Math.floor(item.price * (1 - discountPercent / 100));
}
