/**
 * Star Ranch - Competition System
 * Handles horse competitions and events
 */

const CompetitionSystem = {
    // Cooldowns for competitions
    cooldowns: {},

    // Check if horse can enter competition
    canEnter(horse, competitionId, playerLevel, coins) {
        const competition = COMPETITIONS[competitionId];
        if (!competition) {
            return { canEnter: false, reason: 'Competition not found' };
        }

        // Check player level
        if (playerLevel < competition.unlockLevel) {
            return { canEnter: false, reason: `Requires level ${competition.unlockLevel}` };
        }

        // Check horse requirements
        if (!meetsRequirements(horse, competition)) {
            const reqs = competition.requirements;
            let reason = 'Horse does not meet requirements:';
            if (horse.level < reqs.minLevel) reason += ` Level ${reqs.minLevel}+`;
            if (reqs.minSpeed && horse.stats.speed < reqs.minSpeed) reason += ` Speed ${reqs.minSpeed}+`;
            if (reqs.minJumping && horse.stats.jumping < reqs.minJumping) reason += ` Jumping ${reqs.minJumping}+`;
            if (reqs.minDressage && horse.stats.dressage < reqs.minDressage) reason += ` Dressage ${reqs.minDressage}+`;
            if (reqs.minStamina && horse.stats.stamina < reqs.minStamina) reason += ` Stamina ${reqs.minStamina}+`;
            return { canEnter: false, reason };
        }

        // Check cooldown
        const cooldownKey = `${horse.id}_${competitionId}`;
        if (this.cooldowns[cooldownKey]) {
            const remaining = this.cooldowns[cooldownKey] - Date.now();
            if (remaining > 0) {
                return {
                    canEnter: false,
                    reason: `Cooldown: ${formatTime(Math.ceil(remaining / 1000))} remaining`
                };
            }
        }

        // Check entry cost
        if (coins < competition.entryCost) {
            return { canEnter: false, reason: `Need ${competition.entryCost} coins to enter` };
        }

        // Check horse condition
        if (horse.isTraining) {
            return { canEnter: false, reason: `${horse.name} is currently training` };
        }
        if (horse.isResting) {
            return { canEnter: false, reason: `${horse.name} is resting` };
        }
        if (horse.isSick) {
            return { canEnter: false, reason: `${horse.name} is sick and cannot compete` };
        }
        if (horse.needs.energy < 30) {
            return { canEnter: false, reason: `${horse.name} is too tired to compete` };
        }

        return { canEnter: true };
    },

    // Enter a competition
    enter(horse, competitionId, player) {
        const canEnterResult = this.canEnter(horse, competitionId, player.level, player.coins);
        if (!canEnterResult.canEnter) {
            return { success: false, message: canEnterResult.reason };
        }

        const competition = COMPETITIONS[competitionId];

        // Deduct entry cost
        player.coins -= competition.entryCost;

        // Use horse energy
        horse.needs.energy -= 20;

        // Calculate horse's score
        const horseScore = this.calculateScore(horse, competition);

        // Generate opponents
        const opponents = this.generateOpponents(competition, horse);

        // Add horse to competition
        const allCompetitors = [
            { name: horse.name, score: horseScore, isPlayer: true },
            ...opponents
        ];

        // Sort by score (highest first)
        allCompetitors.sort((a, b) => b.score - a.score);

        // Determine placement
        const placement = allCompetitors.findIndex(c => c.isPlayer) + 1;

        // Calculate rewards
        const rewards = this.calculateRewards(competition, placement, allCompetitors.length);

        // Apply rewards
        player.coins += rewards.coins;
        player.xp = (player.xp || 0) + rewards.xp;
        player.trophyPoints = (player.trophyPoints || 0) + rewards.trophyPoints;
        if (rewards.gems) player.gems = (player.gems || 0) + rewards.gems;

        // Horse gets XP
        horse.addXp(rewards.xp);

        // Record in horse history
        horse.recordCompetition(competitionId, placement, horseScore);

        // Set cooldown
        const cooldownKey = `${horse.id}_${competitionId}`;
        this.cooldowns[cooldownKey] = Date.now() + (competition.cooldown * 1000);

        // Update statistics
        if (typeof Game !== 'undefined' && Game.state) {
            Game.state.statistics.competitionsEntered++;
            if (placement === 1) {
                Game.state.statistics.competitionsWon++;
                Game.state.progress.competitionsWon++;
            }
        }

        return {
            success: true,
            placement,
            totalCompetitors: allCompetitors.length,
            score: horseScore,
            competitors: allCompetitors,
            rewards,
            message: this.getResultMessage(placement, allCompetitors.length)
        };
    },

    // Calculate horse's competition score
    calculateScore(horse, competition) {
        const weights = competition.statWeights;
        let score = 0;

        const effectiveStats = horse.getEffectiveStats();

        if (weights.speed) score += effectiveStats.speed * weights.speed;
        if (weights.jumping) score += effectiveStats.jumping * weights.jumping;
        if (weights.dressage) score += effectiveStats.dressage * weights.dressage;
        if (weights.stamina) score += effectiveStats.stamina * weights.stamina;
        if (weights.bonding) score += horse.bonding * weights.bonding;
        if (weights.beauty) score += horse.needs.cleanliness * weights.beauty;

        // Condition modifiers
        const conditionMod = (horse.needs.happiness / 100) * 0.1 + 0.9; // 90-100%
        const energyMod = (horse.needs.energy / 100) * 0.15 + 0.85; // 85-100%
        const healthMod = (horse.needs.health / 100) * 0.2 + 0.8; // 80-100%

        score *= conditionMod * energyMod * healthMod;

        // Add some randomness (±10%)
        const variance = 0.10;
        const randomFactor = 1 + (Math.random() * variance * 2 - variance);
        score *= randomFactor;

        return Math.floor(score);
    },

    // Generate AI opponents
    generateOpponents(competition, playerHorse) {
        const difficulty = competition.difficulty;
        const numOpponents = this.getOpponentCount(difficulty);

        const opponents = [];
        const baseScore = this.calculateScore(playerHorse, competition);

        for (let i = 0; i < numOpponents; i++) {
            const scoreVariance = this.getScoreVariance(difficulty);
            const minScore = baseScore * (1 - scoreVariance);
            const maxScore = baseScore * (1 + scoreVariance);
            const score = Math.floor(randomInt(minScore, maxScore));

            opponents.push({
                name: this.generateOpponentName(),
                score,
                isPlayer: false
            });
        }

        return opponents;
    },

    // Get number of opponents based on difficulty
    getOpponentCount(difficulty) {
        switch (difficulty) {
            case COMPETITION_DIFFICULTIES.BEGINNER: return randomInt(3, 5);
            case COMPETITION_DIFFICULTIES.AMATEUR: return randomInt(5, 8);
            case COMPETITION_DIFFICULTIES.PROFESSIONAL: return randomInt(8, 12);
            case COMPETITION_DIFFICULTIES.ELITE: return randomInt(10, 15);
            case COMPETITION_DIFFICULTIES.LEGENDARY: return randomInt(12, 20);
            default: return 5;
        }
    },

    // Get score variance based on difficulty
    getScoreVariance(difficulty) {
        switch (difficulty) {
            case COMPETITION_DIFFICULTIES.BEGINNER: return 0.3; // Easier to win
            case COMPETITION_DIFFICULTIES.AMATEUR: return 0.25;
            case COMPETITION_DIFFICULTIES.PROFESSIONAL: return 0.2;
            case COMPETITION_DIFFICULTIES.ELITE: return 0.15;
            case COMPETITION_DIFFICULTIES.LEGENDARY: return 0.1; // Very competitive
            default: return 0.25;
        }
    },

    // Generate opponent name
    generateOpponentName() {
        const firstNames = [
            'Swift', 'Storm', 'Shadow', 'Star', 'Silver', 'Golden', 'Thunder',
            'Midnight', 'Dawn', 'Blaze', 'Spirit', 'Magic', 'Lucky', 'Noble'
        ];
        const lastNames = [
            'Runner', 'Dancer', 'Champion', 'Legend', 'Dream', 'Knight', 'Queen',
            'Flash', 'Wonder', 'Fire', 'Wind', 'Beauty', 'Heart', 'Soul'
        ];
        return `${randomElement(firstNames)} ${randomElement(lastNames)}`;
    },

    // Calculate rewards based on placement
    calculateRewards(competition, placement, totalCompetitors) {
        const baseRewards = competition.rewards;
        let multiplier = 1;

        // Placement multiplier
        if (placement === 1) {
            multiplier = 1.0;
        } else if (placement === 2) {
            multiplier = 0.7;
        } else if (placement === 3) {
            multiplier = 0.5;
        } else if (placement <= Math.ceil(totalCompetitors / 2)) {
            multiplier = 0.3;
        } else {
            multiplier = 0.1; // Participation reward
        }

        const rewards = {
            coins: Math.floor(randomInt(baseRewards.coins.min, baseRewards.coins.max) * multiplier),
            xp: Math.floor(baseRewards.xp * multiplier),
            trophyPoints: Math.floor(baseRewards.trophyPoints * multiplier)
        };

        // Gems only for top 3
        if (baseRewards.gems && placement <= 3) {
            rewards.gems = Math.floor(randomInt(baseRewards.gems.min, baseRewards.gems.max) * multiplier);
        }

        // Special rewards for first place in certain competitions
        if (placement === 1 && baseRewards.special) {
            rewards.special = baseRewards.special;
        }

        return rewards;
    },

    // Get result message
    getResultMessage(placement, total) {
        if (placement === 1) {
            return '🏆 VICTORY! You won the competition!';
        } else if (placement === 2) {
            return '🥈 Second place! A great performance!';
        } else if (placement === 3) {
            return '🥉 Third place! You made the podium!';
        } else if (placement <= Math.ceil(total / 2)) {
            return `Finished ${placement}/${total}. Keep training!`;
        } else {
            return `Finished ${placement}/${total}. Better luck next time!`;
        }
    },

    // Get available competitions for a horse
    getAvailableCompetitions(horse, playerLevel, coins) {
        return Object.values(COMPETITIONS).map(comp => {
            const canEnterResult = this.canEnter(horse, comp.id, playerLevel, coins);
            return {
                ...comp,
                canEnter: canEnterResult.canEnter,
                reason: canEnterResult.reason,
                estimatedScore: this.calculateScore(horse, comp)
            };
        }).sort((a, b) => a.unlockLevel - b.unlockLevel);
    },

    // Get competition by type
    getCompetitionsByType(type) {
        return Object.values(COMPETITIONS).filter(c => c.type === type);
    },

    // Get cooldown remaining for a competition
    getCooldownRemaining(horseId, competitionId) {
        const cooldownKey = `${horseId}_${competitionId}`;
        if (this.cooldowns[cooldownKey]) {
            const remaining = this.cooldowns[cooldownKey] - Date.now();
            return remaining > 0 ? remaining : 0;
        }
        return 0;
    },

    // Load cooldowns from saved data
    loadCooldowns(savedCooldowns) {
        this.cooldowns = savedCooldowns || {};

        // Clean up expired cooldowns
        const now = Date.now();
        Object.keys(this.cooldowns).forEach(key => {
            if (this.cooldowns[key] <= now) {
                delete this.cooldowns[key];
            }
        });
    },

    // Save cooldowns
    saveCooldowns() {
        return { ...this.cooldowns };
    }
};
