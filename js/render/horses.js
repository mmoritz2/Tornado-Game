/**
 * Star Ranch - Horse Rendering Helpers
 * Helper functions for rendering horse-related UI elements
 */

const HorseRenderer = {
    // Create horse card HTML
    createHorseCard(horse, options = {}) {
        const breed = HORSE_BREEDS[horse.breedId];
        const needsCare = horse.needsCare();
        const urgentNeeds = horse.getUrgentNeeds();

        const card = document.createElement('div');
        card.className = `horse-card ${needsCare ? 'needs-care' : ''} rarity-${breed.rarity}`;
        card.dataset.horseId = horse.id;

        card.innerHTML = `
            <div class="horse-avatar" style="background: ${this.getAvatarGradient(breed.rarity)}">
                ${breed.emoji}
            </div>
            <div class="horse-card-name">${horse.name}</div>
            <div class="horse-card-breed">${breed.name}</div>
            <div class="horse-needs-icons">
                ${urgentNeeds.map(need => `
                    <div class="need-icon low" title="${need.type}: ${need.value}%">
                        ${need.icon}
                    </div>
                `).join('')}
                ${horse.isResting ? '<div class="need-icon" style="background: #60a5fa;">💤</div>' : ''}
                ${horse.isTraining ? '<div class="need-icon" style="background: #a78bfa;">💪</div>' : ''}
            </div>
        `;

        if (options.onClick) {
            card.addEventListener('click', () => options.onClick(horse));
        }

        return card;
    },

    // Create horse detail HTML
    createHorseDetail(horse) {
        const breed = HORSE_BREEDS[horse.breedId];
        const effectiveStats = horse.getEffectiveStats();
        const xpProgress = horse.getXpProgress();
        const mood = horse.getMood();

        return `
            <div class="horse-portrait" style="background: ${this.getAvatarGradient(breed.rarity)}">
                ${breed.emoji}
            </div>
            <div class="horse-details">
                <h2 id="detail-name">${horse.name}</h2>
                <p class="breed-tag" style="background: ${getRarityColor(breed.rarity)}">${breed.name}</p>

                <div class="horse-info-row">
                    <span>Level ${horse.level}</span>
                    <span>${horse.gender === 'male' ? '♂️ Male' : '♀️ Female'}</span>
                    <span>Rating: ${horse.getOverallRating()}</span>
                </div>

                <div class="xp-bar-container">
                    <div class="xp-bar" style="width: ${xpProgress.percentage}%"></div>
                    <span class="xp-text">${xpProgress.current} / ${xpProgress.needed} XP</span>
                </div>

                <div class="stats-grid">
                    <div class="stat-item">
                        <span class="stat-label">💨 Speed</span>
                        <span class="stat-value">${effectiveStats.speed}</span>
                        <div class="stat-bar"><div class="stat-bar-fill" style="width: ${effectiveStats.speed}%"></div></div>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">🦘 Jumping</span>
                        <span class="stat-value">${effectiveStats.jumping}</span>
                        <div class="stat-bar"><div class="stat-bar-fill" style="width: ${effectiveStats.jumping}%"></div></div>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">💃 Dressage</span>
                        <span class="stat-value">${effectiveStats.dressage}</span>
                        <div class="stat-bar"><div class="stat-bar-fill" style="width: ${effectiveStats.dressage}%"></div></div>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">❤️ Stamina</span>
                        <span class="stat-value">${effectiveStats.stamina}</span>
                        <div class="stat-bar"><div class="stat-bar-fill" style="width: ${effectiveStats.stamina}%"></div></div>
                    </div>
                </div>

                <div class="mood-display">
                    <span>Mood: ${horse.getMoodEmoji()}</span>
                    <div class="mood-bar">
                        <div class="mood-bar-fill mood-${mood}" style="width: ${horse.needs.happiness}%"></div>
                    </div>
                </div>

                <div class="needs-display">
                    <div class="need-item">
                        <span class="need-item-icon">🍎</span>
                        <span>Hunger</span>
                        <div class="need-item-bar">
                            <div class="need-item-fill" style="width: ${horse.needs.hunger}%; background: ${this.getNeedColor(horse.needs.hunger)}"></div>
                        </div>
                    </div>
                    <div class="need-item">
                        <span class="need-item-icon">✨</span>
                        <span>Clean</span>
                        <div class="need-item-bar">
                            <div class="need-item-fill" style="width: ${horse.needs.cleanliness}%; background: ${this.getNeedColor(horse.needs.cleanliness)}"></div>
                        </div>
                    </div>
                    <div class="need-item">
                        <span class="need-item-icon">⚡</span>
                        <span>Energy</span>
                        <div class="need-item-bar">
                            <div class="need-item-fill" style="width: ${horse.needs.energy}%; background: ${this.getNeedColor(horse.needs.energy)}"></div>
                        </div>
                    </div>
                </div>

                <div class="bonding-display">
                    <span>💕 Bonding: ${horse.bonding}%</span>
                    <div class="bonding-bar">
                        <div class="bonding-bar-fill" style="width: ${horse.bonding}%"></div>
                    </div>
                </div>

                <div class="action-buttons" id="horse-actions">
                    <!-- Actions will be added dynamically -->
                </div>
            </div>
        `;
    },

    // Create shop horse card
    createShopHorseCard(breedId, playerLevel, playerCoins) {
        const breed = HORSE_BREEDS[breedId];
        const isLocked = breed.unlockLevel > playerLevel;
        const canAfford = playerCoins >= breed.price;

        const card = document.createElement('div');
        card.className = `shop-item rarity-${breed.rarity} ${isLocked ? 'locked' : ''}`;
        card.dataset.breedId = breedId;

        card.innerHTML = `
            <div class="shop-item-icon" style="background: ${this.getAvatarGradient(breed.rarity)}; border-radius: 50%; padding: 10px;">
                ${breed.emoji}
            </div>
            <div class="shop-item-name">${breed.name}</div>
            <div class="shop-item-rarity" style="color: ${getRarityColor(breed.rarity)}; font-size: 0.75rem;">
                ${breed.rarity.charAt(0).toUpperCase() + breed.rarity.slice(1)}
            </div>
            ${isLocked ? `
                <div class="shop-item-lock">🔒 Level ${breed.unlockLevel}</div>
            ` : `
                <div class="shop-item-price ${canAfford ? '' : 'expensive'}">
                    <span>🪙</span> ${formatNumber(breed.price)}
                </div>
            `}
        `;

        return card;
    },

    // Get gradient for avatar based on rarity
    getAvatarGradient(rarity) {
        switch (rarity) {
            case 'common':
                return 'linear-gradient(180deg, #e5e5e5 0%, #cccccc 100%)';
            case 'uncommon':
                return 'linear-gradient(180deg, #6ee7b7 0%, #34d399 100%)';
            case 'rare':
                return 'linear-gradient(180deg, #93c5fd 0%, #60a5fa 100%)';
            case 'epic':
                return 'linear-gradient(180deg, #c4b5fd 0%, #a78bfa 100%)';
            case 'legendary':
                return 'linear-gradient(180deg, #fde68a 0%, #fbbf24 100%)';
            default:
                return 'linear-gradient(180deg, #f0f0f0 0%, #e0e0e0 100%)';
        }
    },

    // Get color for need bar
    getNeedColor(value) {
        if (value >= 70) return '#48bb78';
        if (value >= 40) return '#ed8936';
        return '#f56565';
    },

    // Create training option card
    createTrainingOption(horse, trainingType, typeData) {
        const currentLevel = horse.training[typeData.stat];
        const effectiveStat = horse.getEffectiveStat(typeData.stat);

        return `
            <div class="training-option" data-type="${trainingType}">
                <div class="training-option-icon">${typeData.icon}</div>
                <div class="training-option-info">
                    <div class="training-option-name">${typeData.name}</div>
                    <div class="training-option-level">Training: +${currentLevel} | Total: ${effectiveStat}</div>
                </div>
                <div class="training-option-cost">
                    <span>⚡ ${typeData.energyCost}</span>
                    <span>⏱️ ${formatTime(typeData.baseDuration)}</span>
                </div>
            </div>
        `;
    },

    // Create competition card
    createCompetitionCard(competition, horse, playerLevel, canEnter) {
        const difficultyColor = getDifficultyColor(competition.difficulty);

        return `
            <div class="competition-card ${canEnter.canEnter ? '' : 'locked'}" data-competition-id="${competition.id}">
                <div class="competition-header">
                    <span class="competition-icon">${competition.emoji}</span>
                    <div>
                        <div class="competition-title">${competition.name}</div>
                        <div class="competition-level" style="color: ${difficultyColor}">
                            ${competition.difficulty.charAt(0).toUpperCase() + competition.difficulty.slice(1)}
                        </div>
                    </div>
                </div>
                <p class="competition-description">${competition.description}</p>
                ${!canEnter.canEnter ? `
                    <div class="competition-locked-reason">${canEnter.reason}</div>
                ` : ''}
                <div class="competition-entry">
                    <span>Entry: 🪙 ${formatNumber(competition.entryCost)}</span>
                </div>
                <div class="competition-rewards">
                    <div class="reward-item">🪙 ${formatNumber(competition.rewards.coins.min)}-${formatNumber(competition.rewards.coins.max)}</div>
                    <div class="reward-item">⭐ ${competition.rewards.xp} XP</div>
                    <div class="reward-item">🏆 ${competition.rewards.trophyPoints} pts</div>
                </div>
            </div>
        `;
    },

    // Render horses list
    renderHorsesList(horses, container, filter = 'all') {
        container.innerHTML = '';

        let filteredHorses = horses;
        if (filter === 'needs-care') {
            filteredHorses = horses.filter(h => h.needsCare());
        } else if (filter === 'ready') {
            filteredHorses = horses.filter(h => !h.needsCare() && !h.isResting && !h.isTraining);
        }

        if (filteredHorses.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>${filter === 'all' ? 'No horses yet! Buy your first horse from the shop.' : 'No horses match this filter.'}</p>
                </div>
            `;
            return;
        }

        filteredHorses.forEach(horse => {
            const card = this.createHorseCard(horse, {
                onClick: (h) => {
                    if (typeof PanelManager !== 'undefined') {
                        PanelManager.showHorseDetail(h);
                    }
                }
            });
            container.appendChild(card);
        });
    },

    // Render shop horses
    renderShopHorses(container, playerLevel, playerCoins) {
        container.innerHTML = '';

        const availableBreeds = Object.keys(HORSE_BREEDS).sort((a, b) => {
            const breedA = HORSE_BREEDS[a];
            const breedB = HORSE_BREEDS[b];
            return breedA.unlockLevel - breedB.unlockLevel;
        });

        availableBreeds.forEach(breedId => {
            const card = this.createShopHorseCard(breedId, playerLevel, playerCoins);
            card.addEventListener('click', () => {
                if (typeof PanelManager !== 'undefined') {
                    PanelManager.showBuyHorseModal(breedId);
                }
            });
            container.appendChild(card);
        });
    }
};
