/**
 * Star Ranch - Training System
 * Handles horse training and skill improvement
 */

const TrainingSystem = {
    // Active training sessions
    activeSessions: new Map(),

    // Training types with their details
    trainingTypes: {
        speed: {
            name: 'Speed Training',
            icon: '💨',
            description: 'Improve your horse\'s racing speed',
            stat: 'speed',
            energyCost: 15,
            baseDuration: 60, // seconds
            baseXp: 10
        },
        jumping: {
            name: 'Jump Training',
            icon: '🦘',
            description: 'Practice jumping over obstacles',
            stat: 'jumping',
            energyCost: 20,
            baseDuration: 90,
            baseXp: 12
        },
        dressage: {
            name: 'Dressage Training',
            icon: '💃',
            description: 'Refine movement and discipline',
            stat: 'dressage',
            energyCost: 15,
            baseDuration: 120,
            baseXp: 15
        },
        stamina: {
            name: 'Endurance Training',
            icon: '❤️',
            description: 'Build stamina and endurance',
            stat: 'stamina',
            energyCost: 25,
            baseDuration: 180,
            baseXp: 20
        }
    },

    // Check if horse can train
    canTrain(horse, trainingType, ranch) {
        const training = this.trainingTypes[trainingType];
        if (!training) {
            return { canTrain: false, reason: 'Invalid training type' };
        }

        // Check if already training
        if (horse.isTraining) {
            return { canTrain: false, reason: `${horse.name} is already training` };
        }

        // Check if resting
        if (horse.isResting) {
            return { canTrain: false, reason: `${horse.name} is resting` };
        }

        // Check energy
        if (horse.needs.energy < training.energyCost) {
            return { canTrain: false, reason: `${horse.name} doesn't have enough energy` };
        }

        // Check health
        if (horse.needs.health < 30) {
            return { canTrain: false, reason: `${horse.name} is too unwell to train` };
        }

        // Check if horse is sick
        if (horse.isSick) {
            return { canTrain: false, reason: `${horse.name} needs medical attention first` };
        }

        // Check training facility
        const facilities = ranch.getTrainingFacilities();
        if (facilities.length === 0) {
            return { canTrain: false, reason: 'No training facilities available' };
        }

        // Check max training level
        const bonuses = ranch.getCombinedBonuses();
        if (horse.training[training.stat] >= bonuses.maxTrainingLevel) {
            return { canTrain: false, reason: `${horse.name} has reached maximum ${training.stat} training for current facilities` };
        }

        return { canTrain: true };
    },

    // Start a training session
    startTraining(horse, trainingType, ranch) {
        const canTrainResult = this.canTrain(horse, trainingType, ranch);
        if (!canTrainResult.canTrain) {
            return { success: false, message: canTrainResult.reason };
        }

        const training = this.trainingTypes[trainingType];
        const bonuses = ranch.getCombinedBonuses();

        // Calculate duration with bonuses
        const duration = Math.floor(training.baseDuration / bonuses.trainingSpeed);

        // Use energy
        horse.needs.energy -= training.energyCost;
        horse.isTraining = true;

        // Create session
        const session = {
            horseId: horse.id,
            type: trainingType,
            stat: training.stat,
            startTime: Date.now(),
            duration: duration * 1000, // Convert to ms
            xpReward: training.baseXp,
            statGain: 1 + Math.floor(bonuses.trainingBonus / 20)
        };

        this.activeSessions.set(horse.id, session);

        // Schedule completion
        setTimeout(() => {
            this.completeTraining(horse.id);
        }, session.duration);

        return {
            success: true,
            message: `${horse.name} started ${training.name}!`,
            session
        };
    },

    // Complete a training session
    completeTraining(horseId) {
        const session = this.activeSessions.get(horseId);
        if (!session) return null;

        this.activeSessions.delete(horseId);

        // Find the horse in the game
        if (typeof Game !== 'undefined' && Game.horses) {
            const horse = Game.horses.find(h => h.id === horseId);
            if (horse) {
                horse.isTraining = false;

                // Apply training gains
                horse.training[session.stat] = Math.min(100, horse.training[session.stat] + session.statGain);
                horse.addXp(session.xpReward);
                horse.lastTrained = Date.now();

                // Small happiness boost
                horse.needs.happiness = Math.min(100, horse.needs.happiness + 5);

                // Notify
                if (typeof NotificationSystem !== 'undefined') {
                    NotificationSystem.show({
                        type: 'success',
                        title: 'Training Complete!',
                        message: `${horse.name} improved ${session.stat} by ${session.statGain}`,
                        icon: this.trainingTypes[session.type].icon
                    });
                }

                return {
                    horse,
                    session,
                    statGain: session.statGain,
                    xpGain: session.xpReward
                };
            }
        }

        return null;
    },

    // Cancel training
    cancelTraining(horseId) {
        const session = this.activeSessions.get(horseId);
        if (!session) {
            return { success: false, message: 'No active training session' };
        }

        this.activeSessions.delete(horseId);

        // Find horse and reset status
        if (typeof Game !== 'undefined' && Game.horses) {
            const horse = Game.horses.find(h => h.id === horseId);
            if (horse) {
                horse.isTraining = false;

                // Refund some energy
                const training = this.trainingTypes[session.type];
                horse.needs.energy = Math.min(100, horse.needs.energy + Math.floor(training.energyCost / 2));

                return {
                    success: true,
                    message: `Cancelled training for ${horse.name}`,
                    energyRefund: Math.floor(training.energyCost / 2)
                };
            }
        }

        return { success: true, message: 'Training cancelled' };
    },

    // Get training progress
    getTrainingProgress(horseId) {
        const session = this.activeSessions.get(horseId);
        if (!session) return null;

        const elapsed = Date.now() - session.startTime;
        const progress = Math.min(100, (elapsed / session.duration) * 100);
        const remaining = Math.max(0, session.duration - elapsed);

        return {
            type: session.type,
            stat: session.stat,
            progress,
            remaining: Math.ceil(remaining / 1000),
            statGain: session.statGain,
            xpReward: session.xpReward
        };
    },

    // Quick train (instant with gems)
    quickTrain(horse, trainingType, gems) {
        const gemCost = 5;

        if (gems < gemCost) {
            return { success: false, message: 'Not enough gems' };
        }

        const session = this.activeSessions.get(horse.id);
        if (session) {
            // Complete current session immediately
            this.completeTraining(horse.id);
            return { success: true, gemCost, message: 'Training completed instantly!' };
        }

        // Start and complete training instantly
        const canTrainResult = this.canTrain(horse, trainingType, Game.ranch);
        if (!canTrainResult.canTrain) {
            return { success: false, message: canTrainResult.reason };
        }

        const training = this.trainingTypes[trainingType];
        const bonuses = Game.ranch.getCombinedBonuses();

        // Apply training gains directly
        const statGain = 1 + Math.floor(bonuses.trainingBonus / 20);
        horse.training[training.stat] = Math.min(100, horse.training[training.stat] + statGain);
        horse.addXp(training.baseXp);
        horse.lastTrained = Date.now();

        return {
            success: true,
            gemCost,
            statGain,
            xpGain: training.baseXp,
            message: `${horse.name} completed ${training.name}! +${statGain} ${training.stat}`
        };
    },

    // Get recommended training for a horse
    getRecommendedTraining(horse) {
        const stats = horse.getEffectiveStats();
        const training = horse.training;

        // Find the stat with most room for improvement
        const opportunities = [
            { type: 'speed', potential: 100 - stats.speed, trained: training.speed },
            { type: 'jumping', potential: 100 - stats.jumping, trained: training.jumping },
            { type: 'dressage', potential: 100 - stats.dressage, trained: training.dressage },
            { type: 'stamina', potential: 100 - stats.stamina, trained: training.stamina }
        ];

        // Sort by potential improvement, prioritizing less trained stats
        opportunities.sort((a, b) => {
            const scoreA = a.potential * (1 - a.trained / 100);
            const scoreB = b.potential * (1 - b.trained / 100);
            return scoreB - scoreA;
        });

        return opportunities[0].type;
    },

    // Get training summary for a horse
    getTrainingSummary(horse) {
        const training = this.trainingTypes;
        return Object.keys(training).map(type => ({
            type,
            ...training[type],
            currentLevel: horse.training[training[type].stat],
            effectiveValue: horse.getEffectiveStat(training[type].stat)
        }));
    }
};
