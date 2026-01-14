/**
 * Star Ranch - Breeding System
 * Handles horse breeding and genetics
 */

const BreedingSystem = {
    // Breeding cooldown per horse (24 hours)
    breedingCooldown: 24 * 60 * 60 * 1000,

    // Breeding cost in coins
    breedingCost: 500,

    // Check if two horses can breed
    canBreed(horse1, horse2, ranch) {
        // Check if ranch has breeding facility
        if (!ranch.canBreed()) {
            return { canBreed: false, reason: 'You need a Breeding Barn to breed horses' };
        }

        // Can't breed with self
        if (horse1.id === horse2.id) {
            return { canBreed: false, reason: 'Cannot breed a horse with itself' };
        }

        // Must be opposite genders
        if (horse1.gender === horse2.gender) {
            return { canBreed: false, reason: 'Horses must be opposite genders to breed' };
        }

        // Check ages (must be mature)
        const minAge = 30; // 30 days old
        if (horse1.age < minAge) {
            return { canBreed: false, reason: `${horse1.name} is too young to breed` };
        }
        if (horse2.age < minAge) {
            return { canBreed: false, reason: `${horse2.name} is too young to breed` };
        }

        // Check health
        if (horse1.needs.health < 50) {
            return { canBreed: false, reason: `${horse1.name} is not healthy enough` };
        }
        if (horse2.needs.health < 50) {
            return { canBreed: false, reason: `${horse2.name} is not healthy enough` };
        }

        // Check breeding cooldowns
        if (horse1.lastBred && Date.now() - horse1.lastBred < this.breedingCooldown) {
            const remaining = this.breedingCooldown - (Date.now() - horse1.lastBred);
            return {
                canBreed: false,
                reason: `${horse1.name} can breed again in ${formatTime(Math.ceil(remaining / 1000))}`
            };
        }
        if (horse2.lastBred && Date.now() - horse2.lastBred < this.breedingCooldown) {
            const remaining = this.breedingCooldown - (Date.now() - horse2.lastBred);
            return {
                canBreed: false,
                reason: `${horse2.name} can breed again in ${formatTime(Math.ceil(remaining / 1000))}`
            };
        }

        return { canBreed: true };
    },

    // Breed two horses
    breed(horse1, horse2, ranch, coins) {
        const canBreedResult = this.canBreed(horse1, horse2, ranch);
        if (!canBreedResult.canBreed) {
            return { success: false, message: canBreedResult.reason };
        }

        // Calculate breeding cost
        const cost = this.calculateBreedingCost(horse1, horse2, ranch);
        if (coins < cost) {
            return { success: false, message: `Not enough coins! Need ${cost} coins.` };
        }

        // Determine if breeding succeeds
        const successChance = this.calculateSuccessChance(horse1, horse2, ranch);
        const succeeded = Math.random() < successChance;

        if (!succeeded) {
            // Set cooldowns even on failure
            horse1.lastBred = Date.now();
            horse2.lastBred = Date.now();

            return {
                success: false,
                message: 'Breeding was unsuccessful. Try again later!',
                cost: Math.floor(cost / 2) // Partial refund on failure
            };
        }

        // Create foal
        const foal = this.createFoal(horse1, horse2);

        // Set cooldowns
        horse1.lastBred = Date.now();
        horse2.lastBred = Date.now();

        return {
            success: true,
            foal,
            cost,
            message: `Congratulations! ${horse1.name} and ${horse2.name} had a foal!`
        };
    },

    // Calculate breeding cost
    calculateBreedingCost(horse1, horse2, ranch) {
        let cost = this.breedingCost;

        // Higher rarity horses cost more
        const breed1 = HORSE_BREEDS[horse1.breedId];
        const breed2 = HORSE_BREEDS[horse2.breedId];

        const rarityMultiplier = {
            common: 1,
            uncommon: 1.5,
            rare: 2,
            epic: 3,
            legendary: 5
        };

        cost *= Math.max(
            rarityMultiplier[breed1.rarity] || 1,
            rarityMultiplier[breed2.rarity] || 1
        );

        // Apply ranch bonus discount
        const bonuses = ranch.getCombinedBonuses();
        if (bonuses.breedingBonus) {
            cost *= (1 - bonuses.breedingBonus / 100);
        }

        return Math.floor(cost);
    },

    // Calculate breeding success chance
    calculateSuccessChance(horse1, horse2, ranch) {
        let chance = 0.7; // Base 70% chance

        // Health affects success
        const avgHealth = (horse1.needs.health + horse2.needs.health) / 2;
        chance *= (avgHealth / 100);

        // Happiness affects success
        const avgHappiness = (horse1.needs.happiness + horse2.needs.happiness) / 2;
        chance *= (0.5 + avgHappiness / 200);

        // Ranch bonuses
        const bonuses = ranch.getCombinedBonuses();
        if (bonuses.breedingBonus) {
            chance *= (1 + bonuses.breedingBonus / 100);
        }

        return Math.min(0.95, chance); // Cap at 95%
    },

    // Create a foal from two parents
    createFoal(parent1, parent2) {
        // Determine breed
        const inheritedBreedId = this.inheritBreed(parent1, parent2);

        // Create foal
        const foal = new Horse({
            breedId: inheritedBreedId,
            age: 0,
            level: 1,
            xp: 0
        });

        // Inherit stats with genetic variance
        foal.stats = this.inheritStats(parent1, parent2);

        // Inherit color
        foal.color = this.inheritColor(parent1, parent2, inheritedBreedId);

        // Generate name
        foal.name = generateHorseName();

        // Record parents
        foal.parents = {
            parent1Id: parent1.id,
            parent2Id: parent2.id,
            parent1Name: parent1.name,
            parent2Name: parent2.name
        };

        return foal;
    },

    // Determine inherited breed
    inheritBreed(parent1, parent2) {
        const breed1 = HORSE_BREEDS[parent1.breedId];
        const breed2 = HORSE_BREEDS[parent2.breedId];

        // Same breed - always inherit
        if (parent1.breedId === parent2.breedId) {
            return parent1.breedId;
        }

        // Different breeds - weighted by rarity
        const rarityWeight = {
            common: 1,
            uncommon: 2,
            rare: 3,
            epic: 4,
            legendary: 5
        };

        const weight1 = rarityWeight[breed1.rarity] || 1;
        const weight2 = rarityWeight[breed2.rarity] || 1;
        const totalWeight = weight1 + weight2;

        // Small chance for rare breed mutation
        if (Math.random() < 0.05) { // 5% chance
            const mutationBreed = this.getMutationBreed(parent1, parent2);
            if (mutationBreed) return mutationBreed;
        }

        // Normal inheritance
        if (Math.random() < weight1 / totalWeight) {
            return parent1.breedId;
        } else {
            return parent2.breedId;
        }
    },

    // Get possible mutation breed (rare outcome)
    getMutationBreed(parent1, parent2) {
        const breed1 = HORSE_BREEDS[parent1.breedId];
        const breed2 = HORSE_BREEDS[parent2.breedId];

        // Get highest rarity between parents
        const rarityOrder = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
        const maxRarityIndex = Math.max(
            rarityOrder.indexOf(breed1.rarity),
            rarityOrder.indexOf(breed2.rarity)
        );

        // Can only mutate to one rarity higher
        const targetRarity = rarityOrder[Math.min(maxRarityIndex + 1, rarityOrder.length - 1)];

        // Get breeds of target rarity
        const possibleBreeds = getBreedsByRarity(targetRarity);
        if (possibleBreeds.length === 0) return null;

        return randomElement(possibleBreeds).id;
    },

    // Inherit stats from parents
    inheritStats(parent1, parent2) {
        const stats = {};
        const statNames = ['speed', 'jumping', 'dressage', 'stamina'];

        statNames.forEach(stat => {
            // Average of parents
            const avg = (parent1.stats[stat] + parent2.stats[stat]) / 2;

            // Add genetic variance (±15%)
            const variance = avg * 0.15;
            const inherited = avg + (Math.random() * variance * 2 - variance);

            // Small chance for exceptional stat (10%)
            const exceptional = Math.random() < 0.1;
            const bonus = exceptional ? randomInt(5, 15) : 0;

            stats[stat] = clamp(Math.floor(inherited + bonus), 1, 100);
        });

        return stats;
    },

    // Inherit color from parents
    inheritColor(parent1, parent2, breedId) {
        const breed = HORSE_BREEDS[breedId];
        const availableColors = breed.colors;

        // 40% chance to inherit from parent 1
        // 40% chance to inherit from parent 2
        // 20% chance for random breed color

        const roll = Math.random();
        if (roll < 0.4 && availableColors.includes(parent1.color)) {
            return parent1.color;
        } else if (roll < 0.8 && availableColors.includes(parent2.color)) {
            return parent2.color;
        } else {
            return randomElement(availableColors);
        }
    },

    // Get breeding prediction (expected foal quality)
    getBreedingPrediction(horse1, horse2) {
        const stats1 = horse1.stats;
        const stats2 = horse2.stats;

        const prediction = {
            speed: { min: 0, max: 0, avg: 0 },
            jumping: { min: 0, max: 0, avg: 0 },
            dressage: { min: 0, max: 0, avg: 0 },
            stamina: { min: 0, max: 0, avg: 0 }
        };

        Object.keys(prediction).forEach(stat => {
            const avg = (stats1[stat] + stats2[stat]) / 2;
            prediction[stat].avg = Math.floor(avg);
            prediction[stat].min = Math.floor(avg * 0.85);
            prediction[stat].max = Math.min(100, Math.floor(avg * 1.15) + 15);
        });

        // Possible breeds
        const possibleBreeds = [
            { breed: HORSE_BREEDS[horse1.breedId], chance: 50 },
            { breed: HORSE_BREEDS[horse2.breedId], chance: 45 }
        ];

        // Add mutation possibility
        const mutationBreed = this.getMutationBreed(horse1, horse2);
        if (mutationBreed) {
            possibleBreeds.push({
                breed: HORSE_BREEDS[mutationBreed],
                chance: 5,
                isMutation: true
            });
        }

        return {
            stats: prediction,
            possibleBreeds,
            successChance: this.calculateSuccessChance(horse1, horse2,
                typeof Game !== 'undefined' ? Game.ranch : new Ranch())
        };
    },

    // Get eligible breeding partners for a horse
    getEligiblePartners(horse, allHorses, ranch) {
        return allHorses.filter(other => {
            if (other.id === horse.id) return false;
            if (other.gender === horse.gender) return false;

            const canBreedResult = this.canBreed(horse, other, ranch);
            return canBreedResult.canBreed;
        });
    }
};
