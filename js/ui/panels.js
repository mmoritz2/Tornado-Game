/**
 * Star Ranch - Panel Manager
 * Handles side panels and overlays
 */

const PanelManager = {
    activePanel: null,
    panels: {},

    // Initialize panels
    init() {
        this.panels = {
            ride: document.getElementById('ride-panel'),
            horses: document.getElementById('horses-panel'),
            shop: document.getElementById('shop-panel'),
            training: document.getElementById('training-panel'),
            competitions: document.getElementById('competitions-panel')
        };

        // Set up close buttons
        Object.values(this.panels).forEach(panel => {
            if (panel) {
                const closeBtn = panel.querySelector('.close-panel-btn');
                if (closeBtn) {
                    closeBtn.addEventListener('click', () => this.closeAll());
                }
            }
        });

        // Set up navigation buttons
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const view = btn.dataset.view;
                this.handleNavClick(view);
            });
        });

        // Set up horse filters
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.updateHorsesList(btn.dataset.filter);
            });
        });

        // Set up shop tabs
        document.querySelectorAll('.shop-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                document.querySelectorAll('.shop-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.updateShopContent(tab.dataset.shop);
            });
        });

        // Set up training type buttons
        document.querySelectorAll('.training-type-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.training-type-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.selectTrainingType(btn.dataset.type);
            });
        });

        // Set up overlay close
        const overlay = document.getElementById('horse-info-overlay');
        if (overlay) {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    this.closeHorseDetail();
                }
            });
            const closeBtn = overlay.querySelector('.close-btn');
            if (closeBtn) {
                closeBtn.addEventListener('click', () => this.closeHorseDetail());
            }
        }
    },

    // Handle navigation click
    handleNavClick(view) {
        RanchRenderer.cancelPlacement();

        // Update nav buttons
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === view);
        });

        if (view === 'ranch') {
            this.closeAll();
            return;
        }

        // Show appropriate panel
        this.closeAll();
        switch (view) {
            case 'ride':
                this.showPanel('ride');
                this.updateRidePanel();
                break;
            case 'horses':
                this.showPanel('horses');
                this.updateHorsesList('all');
                break;
            case 'shop':
                this.showPanel('shop');
                this.updateShopContent('horses');
                break;
            case 'training':
                this.showPanel('training');
                this.updateTrainingPanel();
                break;
            case 'competitions':
                this.showPanel('competitions');
                this.updateCompetitionsPanel();
                break;
        }
    },

    // Show a panel
    showPanel(panelName) {
        this.closeAll();
        const panel = this.panels[panelName];
        if (panel) {
            panel.classList.remove('hidden');
            panel.classList.add('visible');
            this.activePanel = panelName;
        }
    },

    // Close all panels
    closeAll() {
        Object.values(this.panels).forEach(panel => {
            if (panel) {
                panel.classList.remove('visible');
                panel.classList.add('hidden');
            }
        });
        this.activePanel = null;
    },

    // Update horses list
    updateHorsesList(filter = 'all') {
        const container = document.getElementById('horses-list');
        if (!container || typeof Game === 'undefined') return;

        HorseRenderer.renderHorsesList(Game.horses, container, filter);
    },

    // Update shop content
    updateShopContent(tab) {
        const container = document.getElementById('shop-content');
        if (!container || typeof Game === 'undefined') return;

        container.innerHTML = '';

        switch (tab) {
            case 'horses':
                HorseRenderer.renderShopHorses(container, Game.state.player.level, Game.state.player.coins);
                break;
            case 'buildings':
                this.renderShopBuildings(container);
                break;
            case 'items':
                this.renderShopItems(container);
                break;
            case 'decorations':
                this.renderShopDecorations(container);
                break;
        }
    },

    // Render buildings in shop
    renderShopBuildings(container) {
        const buildings = getAvailableBuildings(Game.state.player.level)
            .filter(b => b.type !== BUILDING_TYPES.DECORATION);

        buildings.forEach(building => {
            const card = document.createElement('div');
            const canAfford = Game.state.player.coins >= building.price;
            card.className = `shop-item ${canAfford ? '' : 'locked'}`;

            card.innerHTML = `
                <div class="shop-item-icon">${building.emoji}</div>
                <div class="shop-item-name">${building.name}</div>
                <div class="shop-item-size">${building.size.width}x${building.size.height}</div>
                <div class="shop-item-price ${canAfford ? '' : 'expensive'}">
                    <span>🪙</span> ${formatNumber(building.price)}
                </div>
            `;

            card.addEventListener('click', () => {
                if (canAfford) {
                    this.startBuildingPlacement(building.id);
                } else {
                    NotificationSystem.warning('Not enough coins', `Need ${formatNumber(building.price)} coins`);
                }
            });

            container.appendChild(card);
        });
    },

    // Render items in shop
    renderShopItems(container) {
        const items = getAvailableItems(Game.state.player.level)
            .filter(i => i.category !== ITEM_CATEGORIES.EQUIPMENT);

        items.forEach(item => {
            const card = document.createElement('div');
            const canAfford = Game.state.player.coins >= item.price;
            card.className = `shop-item ${canAfford ? '' : 'locked'}`;

            card.innerHTML = `
                <div class="shop-item-icon">${item.emoji}</div>
                <div class="shop-item-name">${item.name}</div>
                <div class="shop-item-category">${item.category}</div>
                <div class="shop-item-price ${canAfford ? '' : 'expensive'}">
                    <span>🪙</span> ${formatNumber(item.price)}
                </div>
            `;

            card.addEventListener('click', () => {
                this.showBuyItemModal(item.id);
            });

            container.appendChild(card);
        });
    },

    // Render decorations in shop
    renderShopDecorations(container) {
        const decorations = getAvailableBuildings(Game.state.player.level)
            .filter(b => b.type === BUILDING_TYPES.DECORATION);

        decorations.forEach(deco => {
            const card = document.createElement('div');
            const canAfford = Game.state.player.coins >= deco.price;
            card.className = `shop-item ${canAfford ? '' : 'locked'}`;

            card.innerHTML = `
                <div class="shop-item-icon">${deco.emoji}</div>
                <div class="shop-item-name">${deco.name}</div>
                <div class="shop-item-beauty">✨ +${deco.beauty}</div>
                <div class="shop-item-price ${canAfford ? '' : 'expensive'}">
                    <span>🪙</span> ${formatNumber(deco.price)}
                </div>
            `;

            card.addEventListener('click', () => {
                if (canAfford) {
                    this.startBuildingPlacement(deco.id);
                } else {
                    NotificationSystem.warning('Not enough coins', `Need ${formatNumber(deco.price)} coins`);
                }
            });

            container.appendChild(card);
        });
    },

    // Start building placement mode
    startBuildingPlacement(buildingId) {
        const building = BUILDINGS[buildingId];
        if (!building) return;

        this.closeAll();
        RanchRenderer.setPlacementMode(buildingId);

        NotificationSystem.info('Placement Mode', `Click on the ranch to place ${building.name}. Tap Ranch below to cancel.`);
    },

    // Update training panel
    updateTrainingPanel() {
        const horseSelect = document.getElementById('training-horse-select');
        if (!horseSelect || typeof Game === 'undefined') return;

        // Get trainable horses
        const trainableHorses = Game.horses.filter(h => !h.isTraining && !h.isResting && !h.isSick);

        if (trainableHorses.length === 0) {
            horseSelect.innerHTML = '<p class="empty-state">No horses available for training</p>';
            return;
        }

        horseSelect.innerHTML = '<h3>Select Horse</h3>';
        trainableHorses.forEach(horse => {
            const breed = HORSE_BREEDS[horse.breedId];
            const option = document.createElement('div');
            option.className = 'training-horse-option';
            option.dataset.horseId = horse.id;

            option.innerHTML = `
                <div class="training-horse-avatar">${Horse3D.photoTag(horse.breedId, horse.color)}</div>
                <div class="training-horse-info">
                    <div class="training-horse-name">${horse.name}</div>
                    <div class="training-horse-energy">⚡ ${Math.floor(horse.needs.energy)}%</div>
                </div>
            `;

            option.addEventListener('click', () => {
                document.querySelectorAll('.training-horse-option').forEach(o => o.classList.remove('selected'));
                option.classList.add('selected');
                this.selectedTrainingHorse = horse;
                this.updateTrainingButton();
            });

            horseSelect.appendChild(option);
        });

        // Add train button
        const trainBtn = document.createElement('button');
        trainBtn.id = 'start-training-btn';
        trainBtn.className = 'btn primary';
        trainBtn.textContent = 'Start Training';
        trainBtn.disabled = true;
        trainBtn.addEventListener('click', () => this.startTraining());
        horseSelect.appendChild(trainBtn);
    },

    // Select training type
    selectTrainingType(type) {
        this.selectedTrainingType = type;
        this.updateTrainingButton();
    },

    // Update training button state
    updateTrainingButton() {
        const btn = document.getElementById('start-training-btn');
        if (!btn) return;

        btn.disabled = !this.selectedTrainingHorse || !this.selectedTrainingType;
    },

    // Start training
    startTraining() {
        if (!this.selectedTrainingHorse || !this.selectedTrainingType) return;

        const result = TrainingSystem.startTraining(
            this.selectedTrainingHorse,
            this.selectedTrainingType,
            Game.ranch
        );

        if (result.success) {
            NotificationSystem.success('Training Started', result.message);
            this.showTrainingProgress(this.selectedTrainingHorse);
        } else {
            NotificationSystem.warning('Cannot Train', result.message);
        }
    },

    // Show training progress
    showTrainingProgress(horse) {
        const progressDiv = document.getElementById('training-progress');
        if (!progressDiv) return;

        progressDiv.classList.remove('hidden');

        const updateProgress = () => {
            const progress = TrainingSystem.getTrainingProgress(horse.id);
            if (!progress) {
                progressDiv.classList.add('hidden');
                this.updateTrainingPanel();
                return;
            }

            const training = TrainingSystem.trainingTypes[progress.type];
            progressDiv.innerHTML = `
                <h3>${training.icon} ${training.name}</h3>
                <p>Training ${horse.name}</p>
                <div class="progress-bar-container">
                    <div class="progress-bar" style="width: ${progress.progress}%"></div>
                </div>
                <p>${formatTime(progress.remaining)} remaining</p>
                <button class="btn secondary" id="cancel-training-btn">Cancel</button>
            `;

            document.getElementById('cancel-training-btn')?.addEventListener('click', () => {
                TrainingSystem.cancelTraining(horse.id);
                progressDiv.classList.add('hidden');
                this.updateTrainingPanel();
            });

            if (progress.progress < 100) {
                setTimeout(updateProgress, 1000);
            }
        };

        updateProgress();
    },

    // Update competitions panel
    updateCompetitionsPanel() {
        const container = document.getElementById('competition-list');
        if (!container || typeof Game === 'undefined' || Game.horses.length === 0) {
            if (container) {
                container.innerHTML = '<p class="empty-state">You need at least one horse to compete!</p>';
            }
            return;
        }

        // Get first available horse for checking requirements
        const horse = Game.horses[0];
        const competitions = CompetitionSystem.getAvailableCompetitions(
            horse,
            Game.state.player.level,
            Game.state.player.coins
        );

        container.innerHTML = '';

        if (competitions.length === 0) {
            container.innerHTML = '<p class="empty-state">No competitions available yet</p>';
            return;
        }

        competitions.forEach(comp => {
            const card = document.createElement('div');
            card.innerHTML = HorseRenderer.createCompetitionCard(
                comp, horse, Game.state.player.level,
                { canEnter: comp.canEnter, reason: comp.reason }
            );

            const compCard = card.firstElementChild;
            compCard.addEventListener('click', () => {
                if (comp.canEnter) {
                    this.showCompetitionModal(comp.id);
                }
            });

            container.appendChild(compCard);
        });
    },

    // Update ride panel: pick a horse, then a course
    updateRidePanel() {
        const container = document.getElementById('ride-options');
        if (!container || !Game.state) return;
        if (Game.horses.length === 0) {
            container.innerHTML = '<p class="empty-state">You need a horse to ride! Buy one from the shop.</p>';
            return;
        }
        if (!Game.horses.includes(Ride.selectedHorse)) Ride.selectedHorse = Game.horses[0];
        const horse = Ride.selectedHorse;
        const card = (id, title, detail, reward) => {
            const reason = Ride.blocked(horse, id);
            return `
                <button class="ride-card ${id}" data-course="${id}" ${reason ? 'disabled' : ''}>
                    <strong>${title}</strong>
                    <span>${detail}</span>
                    <em>${reason || reward}</em>
                </button>`;
        };
        container.innerHTML = `
            <h3>Your horse</h3>
            <div class="ride-horses">
                ${Game.horses.map(h => `
                    <button class="ride-horse ${h === horse ? 'selected' : ''}" data-horse-id="${h.id}">
                        ${Horse3D.photoTag(h.breedId, h.color, 'body')}
                        <strong>${h.name}</strong>
                        <span>⚡ ${Math.floor(h.needs.energy)}%</span>
                    </button>`).join('')}
            </div>
            <h3>Where to?</h3>
            ${card('free', 'Free Ride', 'Explore the countryside, jump logs and find 12 golden horseshoes', 'No energy needed')}
            ${Object.entries(RIDE_COURSES).map(([id, c]) => card(id, c.name,
                `Show jumping, 8 fences up to ${Math.round(c.height * 100)} cm`,
                `Win up to 🪙 ${c.coins} and ⭐ ${c.xp} XP. Uses ${c.energy} energy`)).join('')}
            <p class="ride-help"><b>Keyboard:</b> ↑ ↓ change pace, ← → steer, Space jumps, C changes view.<br><b>Touch:</b> use the buttons on screen.</p>
        `;
        container.querySelectorAll('.ride-horse').forEach(button => button.addEventListener('click', () => {
            Ride.selectedHorse = Game.horses.find(h => h.id === button.dataset.horseId);
            this.updateRidePanel();
        }));
        container.querySelectorAll('.ride-card').forEach(button => button.addEventListener('click', () => {
            Ride.start(horse, button.dataset.course);
        }));
    },

    // Show horse detail overlay
    showHorseDetail(horse) {
        const overlay = document.getElementById('horse-info-overlay');
        const content = overlay.querySelector('.overlay-content');
        if (!overlay || !content) return;

        content.innerHTML = `
            <button class="close-btn">&times;</button>
            ${HorseRenderer.createHorseDetail(horse)}
        `;

        // Add action buttons
        const actionsContainer = content.querySelector('#horse-actions');
        if (actionsContainer) {
            const rideBtn = document.createElement('button');
            rideBtn.className = 'btn primary';
            rideBtn.textContent = '🏇 Ride';
            rideBtn.addEventListener('click', () => {
                Ride.selectedHorse = horse;
                this.closeHorseDetail();
                this.handleNavClick('ride');
            });
            actionsContainer.appendChild(rideBtn);
            const actions = CareSystem.getAvailableActions(horse, Game.state.inventory);
            actions.forEach(action => {
                const btn = document.createElement('button');
                btn.className = 'btn secondary';
                btn.innerHTML = `${action.icon} ${action.name}`;
                btn.addEventListener('click', () => this.handleHorseAction(horse, action));
                actionsContainer.appendChild(btn);
            });
        }

        // Set up close button
        content.querySelector('.close-btn').addEventListener('click', () => {
            this.closeHorseDetail();
        });

        overlay.classList.remove('hidden');
    },

    // Close horse detail
    closeHorseDetail() {
        const overlay = document.getElementById('horse-info-overlay');
        if (overlay) {
            overlay.classList.add('hidden');
        }
    },

    // Handle horse care action
    handleHorseAction(horse, action) {
        switch (action.id) {
            case 'pet':
                const petResult = CareSystem.petHorse(horse);
                NotificationSystem.success(petResult.message);
                this.showHorseDetail(horse); // Refresh
                break;
            case 'rest':
                const restResult = CareSystem.restHorse(horse);
                if (restResult.success) {
                    NotificationSystem.info(restResult.message);
                }
                this.showHorseDetail(horse);
                break;
            case 'wake':
                const wakeResult = CareSystem.wakeHorse(horse);
                if (wakeResult.success) {
                    NotificationSystem.info(wakeResult.message);
                }
                this.showHorseDetail(horse);
                break;
            case 'feed':
            case 'groom':
            case 'medicine':
                this.showItemSelectModal(horse, action);
                break;
        }
    },

    // Show item select modal
    showItemSelectModal(horse, action) {
        if (!action.items || action.items.length === 0) {
            NotificationSystem.warning('No Items', `You don't have any ${action.name.toLowerCase()} items`);
            return;
        }

        ModalManager.show({
            title: `Select ${action.name} Item`,
            content: `
                <div class="item-select-grid">
                    ${action.items.map(item => `
                        <div class="item-option" data-item-id="${item.id}">
                            <span class="item-emoji">${item.emoji}</span>
                            <span class="item-name">${item.name}</span>
                            <span class="item-quantity">x${item.quantity}</span>
                        </div>
                    `).join('')}
                </div>
            `,
            onShow: (modal) => {
                modal.querySelectorAll('.item-option').forEach(opt => {
                    opt.addEventListener('click', () => {
                        const itemId = opt.dataset.itemId;
                        let result;

                        if (action.id === 'feed') {
                            result = CareSystem.feedHorse(horse, itemId, Game.state.inventory);
                        } else if (action.id === 'groom') {
                            result = CareSystem.groomHorse(horse, itemId, Game.state.inventory);
                        } else if (action.id === 'medicine') {
                            result = CareSystem.giveMedicine(horse, itemId, Game.state.inventory);
                        }

                        if (result.success) {
                            NotificationSystem.success(result.message, result.effects.join(', '));
                        } else {
                            NotificationSystem.error('Failed', result.message);
                        }

                        ModalManager.close();
                        this.showHorseDetail(horse);
                    });
                });
            }
        });
    },

    // Show buy horse modal
    showBuyHorseModal(breedId) {
        const breed = HORSE_BREEDS[breedId];
        if (!breed) return;

        const canAfford = Game.state.player.coins >= breed.price;
        const isLocked = breed.unlockLevel > Game.state.player.level;

        if (isLocked) {
            NotificationSystem.warning('Locked', `Reach level ${breed.unlockLevel} to unlock ${breed.name}`);
            return;
        }

        ModalManager.show({
            title: `Buy ${breed.name}?`,
            content: `
                <div class="buy-horse-preview">
                    <div class="buy-horse-photo">
                        ${Horse3D.photoTag(breedId, null, 'body')}
                    </div>
                    <p>${breed.description}</p>
                    <div class="breed-stats">
                        <div>💨 Speed: ${breed.baseStats.speed}</div>
                        <div>🦘 Jumping: ${breed.baseStats.jumping}</div>
                        <div>💃 Dressage: ${breed.baseStats.dressage}</div>
                        <div>❤️ Stamina: ${breed.baseStats.stamina}</div>
                    </div>
                    <div class="price-display">
                        <span>🪙</span> ${formatNumber(breed.price)}
                    </div>
                </div>
            `,
            buttons: [
                {
                    text: 'Cancel',
                    class: 'secondary',
                    onClick: () => ModalManager.close()
                },
                {
                    text: canAfford ? 'Buy' : 'Not Enough Coins',
                    class: canAfford ? 'primary' : 'secondary',
                    disabled: !canAfford,
                    onClick: () => {
                        const result = Game.buyHorse(breedId);
                        if (result.success) {
                            NotificationSystem.success('New Horse!', `Welcome ${result.horse.name} to your ranch!`);
                            this.updateHorsesList('all');
                            Game.updateUI();
                        } else {
                            NotificationSystem.error('Failed', result.message);
                        }
                        ModalManager.close();
                    }
                }
            ]
        });
    },

    // Show buy item modal
    showBuyItemModal(itemId) {
        const item = ITEMS[itemId];
        if (!item) return;

        ModalManager.show({
            title: `Buy ${item.name}`,
            content: `
                <div class="buy-item-preview">
                    <div class="item-icon large">${item.emoji}</div>
                    <p>${item.description}</p>
                    <div class="quantity-selector">
                        <button class="qty-btn minus">-</button>
                        <span class="qty-value">1</span>
                        <button class="qty-btn plus">+</button>
                    </div>
                    <div class="price-display">
                        <span>🪙</span> <span class="total-price">${formatNumber(item.price)}</span>
                    </div>
                </div>
            `,
            buttons: [
                { text: 'Cancel', class: 'secondary', onClick: () => ModalManager.close() },
                {
                    text: 'Buy',
                    class: 'primary',
                    onClick: () => {
                        const qty = parseInt(document.querySelector('.qty-value').textContent);
                        const result = Game.buyItem(itemId, qty);
                        if (result.success) {
                            NotificationSystem.success('Purchased!', `Bought ${qty}x ${item.name}`);
                            Game.updateUI();
                        } else {
                            NotificationSystem.error('Failed', result.message);
                        }
                        ModalManager.close();
                    }
                }
            ],
            onShow: (modal) => {
                let qty = 1;
                const maxQty = Math.floor(Game.state.player.coins / item.price);

                const updateQty = () => {
                    modal.querySelector('.qty-value').textContent = qty;
                    modal.querySelector('.total-price').textContent = formatNumber(qty * item.price);
                };

                modal.querySelector('.minus').addEventListener('click', () => {
                    qty = Math.max(1, qty - 1);
                    updateQty();
                });

                modal.querySelector('.plus').addEventListener('click', () => {
                    qty = Math.min(maxQty, qty + 1);
                    updateQty();
                });
            }
        });
    },

    // Show competition modal
    showCompetitionModal(competitionId) {
        const competition = COMPETITIONS[competitionId];
        if (!competition) return;

        const eligibleHorses = Game.horses.filter(h => {
            const result = CompetitionSystem.canEnter(h, competitionId, Game.state.player.level, Game.state.player.coins);
            return result.canEnter;
        });

        if (eligibleHorses.length === 0) {
            NotificationSystem.warning('No Eligible Horses', 'None of your horses can enter this competition');
            return;
        }

        ModalManager.show({
            title: competition.name,
            content: `
                <p>${competition.description}</p>
                <p>Entry: 🪙 ${formatNumber(competition.entryCost)}</p>
                <h4>Select Horse:</h4>
                <div class="horse-select-list">
                    ${eligibleHorses.map(h => {
                const breed = HORSE_BREEDS[h.breedId];
                const score = CompetitionSystem.calculateScore(h, competition);
                return `
                            <div class="horse-select-option" data-horse-id="${h.id}">
                                <span class="horse-select-photo">${Horse3D.photoTag(h.breedId, h.color)}</span>
                                <span>${h.name}</span>
                                <span>Est. Score: ${score}</span>
                            </div>
                        `;
            }).join('')}
                </div>
            `,
            buttons: [
                { text: 'Cancel', class: 'secondary', onClick: () => ModalManager.close() },
                {
                    text: 'Enter Competition',
                    class: 'primary',
                    id: 'enter-comp-btn',
                    disabled: true,
                    onClick: () => {
                        const selectedId = document.querySelector('.horse-select-option.selected')?.dataset.horseId;
                        if (!selectedId) return;

                        const horse = Game.horses.find(h => h.id === selectedId);
                        if (!horse) return;

                        const result = CompetitionSystem.enter(horse, competitionId, Game.state.player);

                        ModalManager.close();
                        this.showCompetitionResult(result);
                        Game.updateUI();
                    }
                }
            ],
            onShow: (modal) => {
                modal.querySelectorAll('.horse-select-option').forEach(opt => {
                    opt.addEventListener('click', () => {
                        modal.querySelectorAll('.horse-select-option').forEach(o => o.classList.remove('selected'));
                        opt.classList.add('selected');
                        modal.querySelector('#enter-comp-btn').disabled = false;
                    });
                });
            }
        });
    },

    // Show competition result
    showCompetitionResult(result) {
        const icon = result.placement === 1 ? '🏆' : result.placement === 2 ? '🥈' : result.placement === 3 ? '🥉' : '🏅';

        ModalManager.show({
            title: result.message,
            icon,
            content: `
                <div class="competition-result">
                    <div class="placement-display">
                        <span class="placement-icon">${icon}</span>
                        <span class="placement-text">${result.placement}${this.getOrdinalSuffix(result.placement)} Place</span>
                    </div>
                    <p>Score: ${result.score} / ${result.totalCompetitors} competitors</p>
                    <div class="result-rewards">
                        <h4>Rewards:</h4>
                        <div class="rewards-list">
                            <span>🪙 ${formatNumber(result.rewards.coins)}</span>
                            <span>⭐ ${result.rewards.xp} XP</span>
                            <span>🏆 ${result.rewards.trophyPoints} pts</span>
                            ${result.rewards.gems ? `<span>💎 ${result.rewards.gems}</span>` : ''}
                        </div>
                    </div>
                </div>
            `,
            buttons: [
                { text: 'Great!', class: 'primary', onClick: () => ModalManager.close() }
            ]
        });
    },

    // Get ordinal suffix (1st, 2nd, 3rd, etc.)
    getOrdinalSuffix(n) {
        const s = ['th', 'st', 'nd', 'rd'];
        const v = n % 100;
        return s[(v - 20) % 10] || s[v] || s[0];
    },

    // Show building info
    showBuildingInfo(placed) {
        const building = BUILDINGS[placed.id];
        if (!building) return;

        ModalManager.show({
            title: building.name,
            content: `
                <div class="building-info">
                    <div class="building-icon">${building.emoji}</div>
                    <p>${building.description}</p>
                    ${building.capacity ? `<p>Capacity: ${building.capacity} horses</p>` : ''}
                    ${building.benefits ? `
                        <div class="building-benefits">
                            <h4>Benefits:</h4>
                            ${Object.entries(building.benefits).map(([key, val]) =>
                `<span>${key}: ${val}</span>`
            ).join('')}
                        </div>
                    ` : ''}
                </div>
            `,
            buttons: [
                { text: 'Close', class: 'secondary', onClick: () => ModalManager.close() },
                {
                    text: 'Remove',
                    class: 'danger',
                    onClick: () => {
                        Game.ranch.removeBuilding(placed.instanceId);
                        NotificationSystem.info('Building Removed');
                        ModalManager.close();
                    }
                }
            ]
        });
    }
};
