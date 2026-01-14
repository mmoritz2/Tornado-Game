/**
 * Star Ranch - Horse Care System
 * Handles feeding, grooming, and horse health
 */

const CareSystem = {
    // Feed a horse with an item
    feedHorse(horse, itemId, inventory) {
        const item = ITEMS[itemId];
        if (!item) {
            return { success: false, message: 'Invalid item' };
        }

        if (item.category !== ITEM_CATEGORIES.FOOD && item.category !== ITEM_CATEGORIES.TREATS) {
            return { success: false, message: 'This item cannot be fed to horses' };
        }

        // Check inventory
        if (!inventory[itemId] || inventory[itemId] <= 0) {
            return { success: false, message: `You don't have any ${item.name}` };
        }

        // Use item
        inventory[itemId]--;
        if (inventory[itemId] <= 0) {
            delete inventory[itemId];
        }

        // Apply effects
        const effects = [];
        if (item.effect.hunger) {
            const oldHunger = horse.needs.hunger;
            horse.needs.hunger = Math.min(100, horse.needs.hunger + item.effect.hunger);
            effects.push(`Hunger +${Math.floor(horse.needs.hunger - oldHunger)}`);
        }
        if (item.effect.happiness) {
            const oldHappiness = horse.needs.happiness;
            horse.needs.happiness = Math.min(100, horse.needs.happiness + item.effect.happiness);
            effects.push(`Happiness +${Math.floor(horse.needs.happiness - oldHappiness)}`);
        }
        if (item.effect.energy) {
            const oldEnergy = horse.needs.energy;
            horse.needs.energy = Math.min(100, horse.needs.energy + item.effect.energy);
            effects.push(`Energy +${Math.floor(horse.needs.energy - oldEnergy)}`);
        }
        if (item.effect.health) {
            const oldHealth = horse.needs.health;
            horse.needs.health = Math.min(100, horse.needs.health + item.effect.health);
            effects.push(`Health +${Math.floor(horse.needs.health - oldHealth)}`);
        }
        if (item.effect.bonding) {
            const oldBonding = horse.bonding;
            horse.bonding = Math.min(100, horse.bonding + item.effect.bonding);
            effects.push(`Bonding +${Math.floor(horse.bonding - oldBonding)}`);
        }

        // Add small XP for feeding
        horse.addXp(2);
        horse.lastFed = Date.now();

        return {
            success: true,
            message: `Fed ${horse.name} with ${item.name}!`,
            effects
        };
    },

    // Groom a horse
    groomHorse(horse, itemId, inventory) {
        const item = ITEMS[itemId];
        if (!item) {
            return { success: false, message: 'Invalid item' };
        }

        if (item.category !== ITEM_CATEGORIES.GROOMING) {
            return { success: false, message: 'This item cannot be used for grooming' };
        }

        // Check inventory (for non-reusable items)
        if (!item.reusable) {
            if (!inventory[itemId] || inventory[itemId] <= 0) {
                return { success: false, message: `You don't have any ${item.name}` };
            }
            inventory[itemId]--;
            if (inventory[itemId] <= 0) {
                delete inventory[itemId];
            }
        }

        // Apply effects
        const effects = [];
        if (item.effect.cleanliness) {
            const oldCleanliness = horse.needs.cleanliness;
            horse.needs.cleanliness = Math.min(100, horse.needs.cleanliness + item.effect.cleanliness);
            effects.push(`Cleanliness +${Math.floor(horse.needs.cleanliness - oldCleanliness)}`);
        }
        if (item.effect.happiness) {
            const oldHappiness = horse.needs.happiness;
            horse.needs.happiness = Math.min(100, horse.needs.happiness + item.effect.happiness);
            effects.push(`Happiness +${Math.floor(horse.needs.happiness - oldHappiness)}`);
        }
        if (item.effect.health) {
            const oldHealth = horse.needs.health;
            horse.needs.health = Math.min(100, horse.needs.health + item.effect.health);
            effects.push(`Health +${Math.floor(horse.needs.health - oldHealth)}`);
        }

        // Bonding increases when grooming
        const oldBonding = horse.bonding;
        horse.bonding = Math.min(100, horse.bonding + 3);
        effects.push(`Bonding +${Math.floor(horse.bonding - oldBonding)}`);

        // Add small XP
        horse.addXp(3);
        horse.lastGroomed = Date.now();

        return {
            success: true,
            message: `Groomed ${horse.name}!`,
            effects
        };
    },

    // Give medicine to a horse
    giveMedicine(horse, itemId, inventory) {
        const item = ITEMS[itemId];
        if (!item) {
            return { success: false, message: 'Invalid item' };
        }

        if (item.category !== ITEM_CATEGORIES.MEDICINE) {
            return { success: false, message: 'This is not a medicine item' };
        }

        // Check inventory
        if (!inventory[itemId] || inventory[itemId] <= 0) {
            return { success: false, message: `You don't have any ${item.name}` };
        }

        // Use item
        inventory[itemId]--;
        if (inventory[itemId] <= 0) {
            delete inventory[itemId];
        }

        // Apply effects
        const effects = [];
        if (item.effect.health) {
            const oldHealth = horse.needs.health;
            horse.needs.health = Math.min(100, horse.needs.health + item.effect.health);
            effects.push(`Health +${Math.floor(horse.needs.health - oldHealth)}`);

            // Cure sickness if health is restored enough
            if (horse.needs.health >= 50 && horse.isSick) {
                horse.isSick = false;
                effects.push('Sickness cured!');
            }
        }
        if (item.effect.energy) {
            const oldEnergy = horse.needs.energy;
            horse.needs.energy = Math.min(100, horse.needs.energy + item.effect.energy);
            effects.push(`Energy +${Math.floor(horse.needs.energy - oldEnergy)}`);
        }
        if (item.effect.stamina) {
            horse.needs.energy = Math.min(100, horse.needs.energy + item.effect.stamina);
        }

        horse.addXp(2);

        return {
            success: true,
            message: `Gave ${item.name} to ${horse.name}`,
            effects
        };
    },

    // Pet a horse (simple interaction)
    petHorse(horse) {
        const oldHappiness = horse.needs.happiness;
        const oldBonding = horse.bonding;

        horse.needs.happiness = Math.min(100, horse.needs.happiness + 5);
        horse.bonding = Math.min(100, horse.bonding + 2);

        return {
            success: true,
            message: `${horse.name} loves being petted! ${horse.getMoodEmoji()}`,
            effects: [
                `Happiness +${Math.floor(horse.needs.happiness - oldHappiness)}`,
                `Bonding +${Math.floor(horse.bonding - oldBonding)}`
            ]
        };
    },

    // Put horse to rest
    restHorse(horse) {
        if (horse.isResting) {
            return { success: false, message: `${horse.name} is already resting` };
        }

        horse.isResting = true;
        horse.isTraining = false;

        return {
            success: true,
            message: `${horse.name} is now resting and will recover energy`
        };
    },

    // Wake horse from rest
    wakeHorse(horse) {
        if (!horse.isResting) {
            return { success: false, message: `${horse.name} is not resting` };
        }

        horse.isResting = false;

        return {
            success: true,
            message: `${horse.name} is now awake and ready!`
        };
    },

    // Update all horses' needs over time
    updateAllHorses(horses, deltaSeconds) {
        const alerts = [];

        horses.forEach(horse => {
            const beforeNeeds = { ...horse.needs };

            horse.updateNeeds(deltaSeconds);

            // Check for alerts
            if (horse.needs.hunger < 30 && beforeNeeds.hunger >= 30) {
                alerts.push({
                    type: 'warning',
                    horse: horse.name,
                    message: `${horse.name} is getting hungry!`,
                    icon: '🍎'
                });
            }
            if (horse.needs.happiness < 30 && beforeNeeds.happiness >= 30) {
                alerts.push({
                    type: 'warning',
                    horse: horse.name,
                    message: `${horse.name} is feeling sad`,
                    icon: '💔'
                });
            }
            if (horse.needs.health < 30 && beforeNeeds.health >= 30) {
                alerts.push({
                    type: 'danger',
                    horse: horse.name,
                    message: `${horse.name} needs medical attention!`,
                    icon: '🏥'
                });
            }
            if (horse.isSick && !beforeNeeds.isSick) {
                alerts.push({
                    type: 'danger',
                    horse: horse.name,
                    message: `${horse.name} has become sick!`,
                    icon: '🤒'
                });
            }
        });

        return alerts;
    },

    // Get care actions available for a horse
    getAvailableActions(horse, inventory) {
        const actions = [];

        // Always can pet
        actions.push({
            id: 'pet',
            name: 'Pet',
            icon: '🤚',
            description: 'Give your horse some love'
        });

        // Food items
        const foodItems = Object.keys(inventory).filter(itemId => {
            const item = ITEMS[itemId];
            return item && (item.category === ITEM_CATEGORIES.FOOD || item.category === ITEM_CATEGORIES.TREATS);
        });

        if (foodItems.length > 0) {
            actions.push({
                id: 'feed',
                name: 'Feed',
                icon: '🍎',
                description: 'Feed your horse',
                items: foodItems.map(id => ({ id, ...ITEMS[id], quantity: inventory[id] }))
            });
        }

        // Grooming items
        const groomItems = Object.keys(inventory).filter(itemId => {
            const item = ITEMS[itemId];
            return item && item.category === ITEM_CATEGORIES.GROOMING;
        });

        if (groomItems.length > 0) {
            actions.push({
                id: 'groom',
                name: 'Groom',
                icon: '🪥',
                description: 'Groom your horse',
                items: groomItems.map(id => ({ id, ...ITEMS[id], quantity: inventory[id] }))
            });
        }

        // Medicine items
        const medicineItems = Object.keys(inventory).filter(itemId => {
            const item = ITEMS[itemId];
            return item && item.category === ITEM_CATEGORIES.MEDICINE;
        });

        if (medicineItems.length > 0 || horse.isSick || horse.needs.health < 50) {
            actions.push({
                id: 'medicine',
                name: 'Medicine',
                icon: '💊',
                description: 'Give medicine',
                items: medicineItems.map(id => ({ id, ...ITEMS[id], quantity: inventory[id] }))
            });
        }

        // Rest action
        if (!horse.isResting && horse.needs.energy < 50) {
            actions.push({
                id: 'rest',
                name: 'Rest',
                icon: '😴',
                description: 'Put horse to rest to recover energy'
            });
        } else if (horse.isResting) {
            actions.push({
                id: 'wake',
                name: 'Wake Up',
                icon: '⏰',
                description: 'Wake horse from rest'
            });
        }

        return actions;
    },

    // Calculate horse value based on stats and level
    calculateHorseValue(horse) {
        const breed = HORSE_BREEDS[horse.breedId];
        let value = breed.price;

        // Level multiplier
        value *= (1 + (horse.level - 1) * 0.1);

        // Stats bonus
        const avgStats = horse.getOverallRating();
        value *= (1 + avgStats / 100);

        // Training bonus
        const totalTraining = Object.values(horse.training).reduce((a, b) => a + b, 0);
        value *= (1 + totalTraining / 200);

        // Competition history bonus
        const winRate = horse.getWinRate();
        value *= (1 + winRate / 100);

        // Rarity multiplier
        const rarityMultipliers = {
            common: 1,
            uncommon: 1.5,
            rare: 2.5,
            epic: 4,
            legendary: 10
        };
        value *= rarityMultipliers[breed.rarity] || 1;

        return Math.floor(value);
    }
};
