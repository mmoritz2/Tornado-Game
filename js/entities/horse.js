/**
 * Star Ranch - Horse Entity
 * Represents a horse in the game
 */

class Horse {
    constructor(data = {}) {
        this.id = data.id || generateId();
        this.name = data.name || generateHorseName();
        this.breedId = data.breedId || 'quarterHorse';
        this.color = data.color || this.getRandomColor();
        this.gender = data.gender || (Math.random() > 0.5 ? 'male' : 'female');

        // Age in days
        this.age = data.age || 0;
        this.birthday = data.birthday || Date.now();

        // Level and experience
        this.level = data.level || 1;
        this.xp = data.xp || 0;

        // Core stats (0-100)
        this.stats = data.stats || this.generateStats();

        // Needs (0-100, higher is better)
        this.needs = data.needs || {
            hunger: 100,
            thirst: 100,
            cleanliness: 100,
            happiness: 100,
            energy: 100,
            health: 100
        };

        // Bonding level with player (0-100)
        this.bonding = data.bonding || 0;

        // Equipment slots
        this.equipment = data.equipment || {
            saddle: null,
            bridle: null,
            horseshoes: null,
            boots: null,
            blanket: null
        };

        // Training progress for each discipline
        this.training = data.training || {
            speed: 0,
            jumping: 0,
            dressage: 0,
            stamina: 0
        };

        // Competition history
        this.competitionHistory = data.competitionHistory || [];

        // Status flags
        this.isSick = data.isSick || false;
        this.isResting = data.isResting || false;
        this.isTraining = data.isTraining || false;

        // Timestamps
        this.lastFed = data.lastFed || Date.now();
        this.lastGroomed = data.lastGroomed || Date.now();
        this.lastTrained = data.lastTrained || 0;
        this.obtainedAt = data.obtainedAt || Date.now();

        // Location on ranch
        this.location = data.location || { x: 0, y: 0 };
    }

    // Get breed data
    get breed() {
        return HORSE_BREEDS[this.breedId] || HORSE_BREEDS.quarterHorse;
    }

    // Get random color for breed
    getRandomColor() {
        const breed = HORSE_BREEDS[this.breedId] || HORSE_BREEDS.quarterHorse;
        return randomElement(breed.colors);
    }

    // Generate initial stats based on breed
    generateStats() {
        const breed = this.breed;
        const variance = 10; // ±10 from base stats

        return {
            speed: clamp(breed.baseStats.speed + randomInt(-variance, variance), 1, 100),
            jumping: clamp(breed.baseStats.jumping + randomInt(-variance, variance), 1, 100),
            dressage: clamp(breed.baseStats.dressage + randomInt(-variance, variance), 1, 100),
            stamina: clamp(breed.baseStats.stamina + randomInt(-variance, variance), 1, 100)
        };
    }

    // Get effective stat (base + training + equipment bonuses)
    getEffectiveStat(statName) {
        let value = this.stats[statName] || 0;

        // Add training bonus
        value += this.training[statName] || 0;

        // Add equipment bonuses
        Object.values(this.equipment).forEach(itemId => {
            if (itemId) {
                const item = ITEMS[itemId];
                if (item && item.effect && item.effect[statName]) {
                    value += item.effect[statName];
                }
            }
        });

        // Level bonus
        value += this.level * 0.5;

        // Happiness modifier
        const happinessModifier = this.needs.happiness / 100;
        value *= (0.8 + happinessModifier * 0.2);

        return Math.min(100, Math.floor(value));
    }

    // Get all effective stats
    getEffectiveStats() {
        return {
            speed: this.getEffectiveStat('speed'),
            jumping: this.getEffectiveStat('jumping'),
            dressage: this.getEffectiveStat('dressage'),
            stamina: this.getEffectiveStat('stamina')
        };
    }

    // Get overall rating
    getOverallRating() {
        const stats = this.getEffectiveStats();
        return Math.floor((stats.speed + stats.jumping + stats.dressage + stats.stamina) / 4);
    }

    // Get mood based on needs
    getMood() {
        const avgNeeds = (this.needs.hunger + this.needs.happiness + this.needs.cleanliness + this.needs.health) / 4;
        if (avgNeeds >= 70) return 'happy';
        if (avgNeeds >= 40) return 'neutral';
        return 'sad';
    }

    // Get emoji representing mood
    getMoodEmoji() {
        const mood = this.getMood();
        switch (mood) {
            case 'happy': return '😊';
            case 'neutral': return '😐';
            case 'sad': return '😢';
            default: return '😐';
        }
    }

    // Check if horse needs care
    needsCare() {
        return this.needs.hunger < 50 ||
            this.needs.cleanliness < 50 ||
            this.needs.happiness < 50 ||
            this.needs.health < 50;
    }

    // Get list of urgent needs
    getUrgentNeeds() {
        const urgent = [];
        if (this.needs.hunger < 30) urgent.push({ type: 'hunger', icon: '🍎', value: this.needs.hunger });
        if (this.needs.cleanliness < 30) urgent.push({ type: 'cleanliness', icon: '🪥', value: this.needs.cleanliness });
        if (this.needs.happiness < 30) urgent.push({ type: 'happiness', icon: '💔', value: this.needs.happiness });
        if (this.needs.health < 30) urgent.push({ type: 'health', icon: '💊', value: this.needs.health });
        return urgent;
    }

    // Update needs over time
    updateNeeds(deltaSeconds) {
        const decayRates = {
            hunger: 0.5,      // per minute
            thirst: 0.7,      // per minute
            cleanliness: 0.3, // per minute
            happiness: 0.2,   // per minute
            energy: 0        // only decays during activities
        };

        const minutes = deltaSeconds / 60;

        Object.keys(decayRates).forEach(need => {
            if (decayRates[need] > 0) {
                this.needs[need] = Math.max(0, this.needs[need] - decayRates[need] * minutes);
            }
        });

        // Health decreases if other needs are very low
        if (this.needs.hunger < 20 || this.needs.thirst < 20) {
            this.needs.health = Math.max(0, this.needs.health - 0.1 * minutes);
            if (this.needs.health < 30 && !this.isSick) {
                this.isSick = true;
            }
        }

        // Happiness affected by other needs
        if (this.needs.hunger < 40 || this.needs.cleanliness < 40) {
            this.needs.happiness = Math.max(0, this.needs.happiness - 0.2 * minutes);
        }

        // Energy regenerates slowly on its own, faster when resting
        if (!this.isTraining) {
            this.needs.energy = Math.min(100, this.needs.energy + (this.isResting ? 5 : 1) * minutes);
        }
    }

    // Feed the horse
    feed(item) {
        const itemData = ITEMS[item];
        if (!itemData || !itemData.effect) return false;

        if (itemData.effect.hunger) {
            this.needs.hunger = Math.min(100, this.needs.hunger + itemData.effect.hunger);
        }
        if (itemData.effect.happiness) {
            this.needs.happiness = Math.min(100, this.needs.happiness + itemData.effect.happiness);
        }
        if (itemData.effect.energy) {
            this.needs.energy = Math.min(100, this.needs.energy + itemData.effect.energy);
        }
        if (itemData.effect.health) {
            this.needs.health = Math.min(100, this.needs.health + itemData.effect.health);
        }
        if (itemData.effect.bonding) {
            this.bonding = Math.min(100, this.bonding + itemData.effect.bonding);
        }

        this.lastFed = Date.now();
        return true;
    }

    // Groom the horse
    groom(item) {
        const itemData = ITEMS[item];
        if (!itemData || !itemData.effect) return false;

        if (itemData.effect.cleanliness) {
            this.needs.cleanliness = Math.min(100, this.needs.cleanliness + itemData.effect.cleanliness);
        }
        if (itemData.effect.happiness) {
            this.needs.happiness = Math.min(100, this.needs.happiness + itemData.effect.happiness);
        }
        if (itemData.effect.health) {
            this.needs.health = Math.min(100, this.needs.health + itemData.effect.health);
        }

        this.bonding = Math.min(100, this.bonding + 2);
        this.lastGroomed = Date.now();
        return true;
    }

    // Pet the horse (increases bonding and happiness)
    pet() {
        this.needs.happiness = Math.min(100, this.needs.happiness + 5);
        this.bonding = Math.min(100, this.bonding + 3);
        return true;
    }

    // Add XP and potentially level up
    addXp(amount) {
        this.xp += amount;

        const xpNeeded = getXpForLevel(this.level);
        while (this.xp >= xpNeeded) {
            this.xp -= xpNeeded;
            this.levelUp();
        }
    }

    // Level up
    levelUp() {
        this.level++;

        // Small stat boost on level up
        const statBoost = 1;
        this.stats.speed = Math.min(100, this.stats.speed + statBoost);
        this.stats.jumping = Math.min(100, this.stats.jumping + statBoost);
        this.stats.dressage = Math.min(100, this.stats.dressage + statBoost);
        this.stats.stamina = Math.min(100, this.stats.stamina + statBoost);

        return this.level;
    }

    // Get XP progress to next level
    getXpProgress() {
        const xpNeeded = getXpForLevel(this.level);
        return {
            current: this.xp,
            needed: xpNeeded,
            percentage: (this.xp / xpNeeded) * 100
        };
    }

    // Train a specific stat
    train(statName, amount = 1) {
        if (!this.training.hasOwnProperty(statName)) return false;

        const maxTraining = 50; // Max training bonus
        this.training[statName] = Math.min(maxTraining, this.training[statName] + amount);

        // Training uses energy
        this.needs.energy = Math.max(0, this.needs.energy - 10);

        // Training gives XP
        this.addXp(5);

        this.lastTrained = Date.now();
        return true;
    }

    // Equip an item
    equip(itemId) {
        const item = ITEMS[itemId];
        if (!item || !item.equipSlot) return false;

        this.equipment[item.equipSlot] = itemId;
        return true;
    }

    // Unequip an item from slot
    unequip(slot) {
        if (!this.equipment[slot]) return null;
        const itemId = this.equipment[slot];
        this.equipment[slot] = null;
        return itemId;
    }

    // Record competition result
    recordCompetition(competitionId, placement, score) {
        this.competitionHistory.push({
            competitionId,
            placement,
            score,
            date: Date.now()
        });

        // Keep only last 50 results
        if (this.competitionHistory.length > 50) {
            this.competitionHistory = this.competitionHistory.slice(-50);
        }
    }

    // Get competition win rate
    getWinRate() {
        if (this.competitionHistory.length === 0) return 0;
        const wins = this.competitionHistory.filter(c => c.placement === 1).length;
        return (wins / this.competitionHistory.length) * 100;
    }

    // Serialize for saving
    serialize() {
        return {
            id: this.id,
            name: this.name,
            breedId: this.breedId,
            color: this.color,
            gender: this.gender,
            age: this.age,
            birthday: this.birthday,
            level: this.level,
            xp: this.xp,
            stats: { ...this.stats },
            needs: { ...this.needs },
            bonding: this.bonding,
            equipment: { ...this.equipment },
            training: { ...this.training },
            competitionHistory: [...this.competitionHistory],
            isSick: this.isSick,
            isResting: this.isResting,
            isTraining: this.isTraining,
            lastFed: this.lastFed,
            lastGroomed: this.lastGroomed,
            lastTrained: this.lastTrained,
            obtainedAt: this.obtainedAt,
            location: { ...this.location }
        };
    }

    // Create from saved data
    static deserialize(data) {
        return new Horse(data);
    }

    // Create a new horse of a specific breed
    static createFromBreed(breedId, customData = {}) {
        return new Horse({
            breedId,
            ...customData
        });
    }

    // Create a baby from two parents (breeding)
    static breed(parent1, parent2) {
        // Determine breed (one of the parents')
        const breedId = Math.random() > 0.5 ? parent1.breedId : parent2.breedId;

        // Inherit stats from parents with some variance
        const baby = new Horse({
            breedId,
            age: 0,
            level: 1,
            xp: 0
        });

        // Average parent stats with variance
        const variance = 5;
        baby.stats = {
            speed: clamp(Math.floor((parent1.stats.speed + parent2.stats.speed) / 2) + randomInt(-variance, variance), 1, 100),
            jumping: clamp(Math.floor((parent1.stats.jumping + parent2.stats.jumping) / 2) + randomInt(-variance, variance), 1, 100),
            dressage: clamp(Math.floor((parent1.stats.dressage + parent2.stats.dressage) / 2) + randomInt(-variance, variance), 1, 100),
            stamina: clamp(Math.floor((parent1.stats.stamina + parent2.stats.stamina) / 2) + randomInt(-variance, variance), 1, 100)
        };

        // Chance to inherit color from either parent
        baby.color = Math.random() > 0.5 ? parent1.color : parent2.color;

        return baby;
    }
}
