/**
 * Star Ranch - Horse Paradise
 * Main Game Controller
 */

const Game = {
    state: null,
    horses: [],
    ranch: null,
    isRunning: false,
    lastUpdate: 0,
    updateInterval: null,

    // Initialize the game
    async init() {
        console.log('🐴 Star Ranch - Initializing...');

        // Initialize UI systems
        NotificationSystem.init();
        ModalManager.init();
        PanelManager.init();
        RanchRenderer.init();
        Ride.init();
        Walk.init();
        this.setUpCharacters();
        Horse3D.init();

        // Check for existing save
        if (StorageManager.hasSave()) {
            this.loadGame();
            document.getElementById('continue-btn').style.display = 'block';
        }

        // Set up event listeners
        this.setupEventListeners();

        console.log('🐴 Star Ranch - Ready!');
    },

    // Set up event listeners
    setupEventListeners() {
        // Title screen buttons
        document.getElementById('new-game-btn')?.addEventListener('click', () => {
            this.showScreen('name-screen');
        });

        document.getElementById('continue-btn')?.addEventListener('click', () => {
            this.startGame(false);
        });

        document.getElementById('how-to-play-btn')?.addEventListener('click', () => {
            ModalManager.showWelcome();
        });

        // Name screen
        document.getElementById('start-adventure-btn')?.addEventListener('click', () => {
            const playerName = document.getElementById('player-name').value.trim() || 'Rancher';
            const ranchName = document.getElementById('ranch-name').value.trim() || 'Star Ranch';
            this.createNewGame(playerName, ranchName);
        });

        // Settings button
        document.getElementById('settings-btn')?.addEventListener('click', () => {
            ModalManager.showSettings();
        });

        // Save button
        document.getElementById('save-btn')?.addEventListener('click', () => {
            this.save();
            NotificationSystem.success('Game Saved!');
        });
    },

    // Character choice on the new game screen
    setUpCharacters() {
        const box = document.getElementById('character-choice');
        box.innerHTML = People.choices(People.list[0].id);
        People.listenToChoices(box);
    },

    // Show a screen
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenId)?.classList.add('active');
    },

    // Create new game
    createNewGame(playerName, ranchName) {
        // Create default state
        this.state = StorageManager.getDefaultState();
        this.state.player.name = playerName;
        this.state.player.ranchName = ranchName;
        this.state.player.character = document.querySelector('#character-choice .chosen')?.dataset.character;

        // Create ranch
        this.ranch = new Ranch({
            name: ranchName,
            buildings: [
                { id: 'basicStable', x: 5, y: 5, placed: Date.now(), instanceId: generateId() }
            ]
        });
        this.state.ranch = this.ranch.serialize();

        // Create starter horse
        const starterHorse = Horse.createFromBreed('quarterHorse', {
            name: generateHorseName()
        });
        this.horses = [starterHorse];
        this.state.horses = this.horses.map(h => h.serialize());

        // Save initial state
        this.save();

        // Start the game
        this.startGame(true);
    },

    // Load saved game
    loadGame() {
        const saveData = StorageManager.load();
        if (!saveData) return false;

        this.state = saveData;

        // Deserialize horses
        this.horses = (saveData.horses || []).map(h => Horse.deserialize(h));
        // Training sessions are not saved, so free any horse saved mid-session
        this.horses.forEach(h => { h.isTraining = false; });

        // Deserialize ranch
        this.ranch = Ranch.deserialize(saveData.ranch);

        // Load competition cooldowns
        CompetitionSystem.loadCooldowns(saveData.cooldowns);

        return true;
    },

    // Start the game
    startGame(isNewGame = false) {
        this.showScreen('game-screen');
        RanchRenderer.resize(); // canvas has no size until its screen is visible
        Walk.enter();
        this.isRunning = true;
        this.lastUpdate = Date.now();

        // Update UI
        this.updateUI();

        // Show welcome for new game
        if (isNewGame) {
            ModalManager.showWelcome();
        } else {
            // Calculate offline progress
            const progress = StorageManager.calculateOfflineProgress(this.state.lastSaved);
            if (progress.offlineSeconds > 60) {
                // Apply offline progress
                this.horses.forEach(horse => {
                    horse.needs.energy = Math.min(100, horse.needs.energy + progress.energyRegen);
                });
                ModalManager.showOfflineProgress(progress);
            }
        }

        // Start game loop
        this.startGameLoop();

        // Start auto-save
        const settings = StorageManager.loadSettings();
        if (settings.autoSave) {
            startAutoSave(this.state, settings.autoSaveInterval);
        }
    },

    // Start the game update loop
    startGameLoop() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }

        this.updateInterval = setInterval(() => {
            this.update();
        }, 1000); // Update every second
    },

    // Main game update
    update() {
        if (!this.isRunning) return;

        const now = Date.now();
        const delta = (now - this.lastUpdate) / 1000; // Delta in seconds
        this.lastUpdate = now;

        // Update horse needs
        const alerts = CareSystem.updateAllHorses(this.horses, delta);
        alerts.forEach(alert => {
            NotificationSystem.show({
                type: alert.type,
                title: alert.message,
                icon: alert.icon
            });
        });

        // Regenerate player energy
        if (this.state.player.energy < this.state.player.maxEnergy) {
            this.state.player.energy = Math.min(
                this.state.player.maxEnergy,
                this.state.player.energy + delta / 60 // 1 energy per minute
            );
        }

        // Update statistics
        this.state.statistics.totalPlayTime += delta;

        // Check for level up
        this.checkLevelUp();

        // Sync state
        this.syncState();
    },

    // Check for player level up
    checkLevelUp() {
        const xpNeeded = getXpForLevel(this.state.player.level);
        if (this.state.player.xp >= xpNeeded) {
            this.state.player.xp -= xpNeeded;
            this.state.player.level++;
            this.state.progress.highestLevel = Math.max(
                this.state.progress.highestLevel,
                this.state.player.level
            );

            NotificationSystem.showLevelUp(this.state.player.level);
            this.updateUI();
        }
    },

    // Sync game objects to state
    syncState() {
        this.state.horses = this.horses.map(h => h.serialize());
        this.state.ranch = this.ranch.serialize();
        this.state.cooldowns = CompetitionSystem.saveCooldowns();
    },

    // Save game
    save() {
        this.syncState();
        return StorageManager.save(this.state);
    },

    // Update UI elements
    updateUI() {
        // Update resources
        document.querySelector('#coins-display .resource-value').textContent =
            formatNumber(Math.floor(this.state.player.coins));
        document.querySelector('#gems-display .resource-value').textContent =
            formatNumber(this.state.player.gems);
        document.querySelector('#energy-display .resource-value').textContent =
            `${Math.floor(this.state.player.energy)}/${this.state.player.maxEnergy}`;

        // Update ranch info
        document.getElementById('ranch-name-display').textContent = this.state.player.ranchName;
        document.getElementById('level-display').textContent = `Level ${this.state.player.level}`;
    },

    // Buy a horse
    buyHorse(breedId) {
        const breed = HORSE_BREEDS[breedId];
        if (!breed) {
            return { success: false, message: 'Invalid breed' };
        }

        // Check level
        if (this.state.player.level < breed.unlockLevel) {
            return { success: false, message: `Requires level ${breed.unlockLevel}` };
        }

        // Check coins
        if (this.state.player.coins < breed.price) {
            return { success: false, message: 'Not enough coins' };
        }

        // Check capacity
        const capacity = this.ranch.getHorseCapacity();
        if (this.horses.length >= capacity) {
            return { success: false, message: 'No stable space available. Build more stables!' };
        }

        // Create horse
        const horse = Horse.createFromBreed(breedId);

        // Deduct coins
        this.state.player.coins -= breed.price;
        this.state.statistics.coinsSpent += breed.price;

        // Add horse
        this.horses.push(horse);
        this.state.progress.horsesOwned++;
        this.state.statistics.horsesRaised++;

        this.syncState();
        this.save();

        return { success: true, horse };
    },

    // Sell a horse
    sellHorse(horseId) {
        const horseIndex = this.horses.findIndex(h => h.id === horseId);
        if (horseIndex === -1) {
            return { success: false, message: 'Horse not found' };
        }

        const horse = this.horses[horseIndex];
        const value = CareSystem.calculateHorseValue(horse);

        // Remove horse
        this.horses.splice(horseIndex, 1);

        // Add coins
        this.state.player.coins += value;
        this.state.statistics.coinsEarned += value;

        this.syncState();
        this.save();

        return { success: true, value };
    },

    // Buy an item
    buyItem(itemId, quantity = 1) {
        const item = ITEMS[itemId];
        if (!item) {
            return { success: false, message: 'Invalid item' };
        }

        const totalCost = item.price * quantity;
        if (this.state.player.coins < totalCost) {
            return { success: false, message: 'Not enough coins' };
        }

        // Deduct coins
        this.state.player.coins -= totalCost;
        this.state.statistics.coinsSpent += totalCost;

        // Add to inventory
        if (!this.state.inventory[itemId]) {
            this.state.inventory[itemId] = 0;
        }
        this.state.inventory[itemId] += quantity;

        this.save();

        return { success: true, quantity };
    },

    // Place a building
    placeBuilding(buildingId, x, y) {
        const building = BUILDINGS[buildingId];
        if (!building) {
            return { success: false, message: 'Invalid building' };
        }

        // Check if can afford
        if (this.state.player.coins < building.price) {
            NotificationSystem.warning('Not enough coins', `Need ${formatNumber(building.price)} coins`);
            return { success: false, message: 'Not enough coins' };
        }

        // Try to place
        if (!this.ranch.placeBuilding(buildingId, x, y)) {
            NotificationSystem.warning('Cannot Place', 'This location is blocked');
            return { success: false, message: 'Cannot place here' };
        }

        // Deduct coins
        this.state.player.coins -= building.price;
        this.state.statistics.coinsSpent += building.price;

        NotificationSystem.success('Building Placed!', building.name);
        this.updateUI();
        this.syncState();
        this.save();

        return { success: true };
    },

    // Add XP to player
    addPlayerXp(amount) {
        this.state.player.xp += amount;
        this.checkLevelUp();
    },

    // Add coins
    addCoins(amount) {
        this.state.player.coins += amount;
        this.state.statistics.coinsEarned += amount;
        this.updateUI();
    }
};

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Game.init();
});

// Add additional styles for dynamic elements
const dynamicStyles = document.createElement('style');
dynamicStyles.textContent = `
    .horse-info-row {
        display: flex;
        justify-content: space-around;
        margin-bottom: 15px;
        color: #666;
    }

    .xp-bar-container {
        width: 100%;
        height: 20px;
        background: #e2e8f0;
        border-radius: 10px;
        overflow: hidden;
        position: relative;
        margin-bottom: 15px;
    }

    .xp-bar {
        height: 100%;
        background: linear-gradient(90deg, #fbbf24 0%, #f59e0b 100%);
        border-radius: 10px;
        transition: width 0.3s ease;
    }

    .xp-text {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        font-size: 12px;
        font-weight: 600;
        color: #333;
    }

    .bonding-display {
        margin: 15px 0;
        padding: 10px;
        background: #f8f9fa;
        border-radius: 8px;
    }

    .bonding-bar {
        width: 100%;
        height: 10px;
        background: #e2e8f0;
        border-radius: 5px;
        margin-top: 5px;
        overflow: hidden;
    }

    .bonding-bar-fill {
        height: 100%;
        background: linear-gradient(90deg, #ec4899 0%, #f472b6 100%);
        border-radius: 5px;
    }

    .horse-avatar.large {
        width: 100px;
        height: 100px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 3rem;
        margin: 0 auto 15px;
    }

    .item-icon.large {
        font-size: 4rem;
        margin-bottom: 15px;
    }

    .breed-stats {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
        margin: 15px 0;
        padding: 15px;
        background: #f8f9fa;
        border-radius: 8px;
    }

    .price-display {
        font-size: 1.3rem;
        font-weight: 700;
        color: #7c4dff;
        margin-top: 10px;
    }

    .price-display.expensive {
        color: #f56565;
    }

    .quantity-selector {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 15px;
        margin: 20px 0;
    }

    .qty-btn {
        width: 40px;
        height: 40px;
        border: 2px solid #7c4dff;
        background: white;
        border-radius: 8px;
        font-size: 1.5rem;
        cursor: pointer;
        color: #7c4dff;
    }

    .qty-btn:hover {
        background: #7c4dff;
        color: white;
    }

    .qty-value {
        font-size: 1.5rem;
        font-weight: 700;
        min-width: 40px;
        text-align: center;
    }

    .item-select-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
        gap: 10px;
        margin-top: 15px;
    }

    .item-option {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 15px;
        background: #f8f9fa;
        border: 2px solid transparent;
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .item-option:hover {
        border-color: #7c4dff;
        background: rgba(124, 77, 255, 0.1);
    }

    .item-emoji {
        font-size: 2rem;
        margin-bottom: 5px;
    }

    .item-name {
        font-weight: 600;
        font-size: 0.9rem;
    }

    .item-quantity {
        color: #666;
        font-size: 0.8rem;
    }

    .horse-select-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: 15px;
    }

    .horse-select-option {
        display: flex;
        align-items: center;
        gap: 15px;
        padding: 12px;
        background: #f8f9fa;
        border: 2px solid transparent;
        border-radius: 8px;
        cursor: pointer;
    }

    .horse-select-option:hover {
        border-color: #7c4dff;
    }

    .horse-select-option.selected {
        border-color: #7c4dff;
        background: rgba(124, 77, 255, 0.1);
    }

    .competition-result {
        text-align: center;
    }

    .placement-display {
        display: flex;
        flex-direction: column;
        align-items: center;
        margin-bottom: 20px;
    }

    .placement-icon {
        font-size: 4rem;
    }

    .placement-text {
        font-size: 1.5rem;
        font-weight: 700;
        color: #7c4dff;
    }

    .result-rewards {
        margin-top: 20px;
        padding: 15px;
        background: #f8f9fa;
        border-radius: 8px;
    }

    .rewards-list {
        display: flex;
        justify-content: center;
        flex-wrap: wrap;
        gap: 15px;
        margin-top: 10px;
    }

    .rewards-list span {
        padding: 5px 10px;
        background: white;
        border-radius: 5px;
        font-weight: 600;
    }

    .welcome-content {
        text-align: left;
    }

    .welcome-tips {
        list-style: none;
        padding: 0;
        margin: 15px 0;
    }

    .welcome-tips li {
        padding: 8px 0;
        border-bottom: 1px solid #eee;
    }

    .welcome-tips li:last-child {
        border-bottom: none;
    }

    .settings-list {
        display: flex;
        flex-direction: column;
        gap: 15px;
        text-align: left;
    }

    .setting-item label {
        display: flex;
        align-items: center;
        gap: 10px;
        cursor: pointer;
    }

    .setting-item input[type="checkbox"] {
        width: 20px;
        height: 20px;
    }

    .settings-danger {
        margin-top: 20px;
        padding-top: 20px;
        border-top: 1px solid #eee;
    }

    .offline-gains {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: 15px;
    }

    .gain-item {
        padding: 10px;
        background: #f0fdf4;
        border-radius: 8px;
        font-weight: 600;
    }

    .save-load-options {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .modal-input {
        width: 100%;
        padding: 12px;
        font-size: 1rem;
        border: 2px solid #e2e8f0;
        border-radius: 8px;
        margin-top: 10px;
    }

    .modal-input:focus {
        outline: none;
        border-color: #7c4dff;
    }

    .training-option {
        display: flex;
        align-items: center;
        gap: 15px;
        padding: 15px;
        background: #f8f9fa;
        border-radius: 8px;
        margin-bottom: 10px;
    }

    .training-option-icon {
        font-size: 2rem;
    }

    .training-option-info {
        flex: 1;
    }

    .training-option-name {
        font-weight: 700;
    }

    .training-option-level {
        font-size: 0.85rem;
        color: #666;
    }

    .training-option-cost {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        font-size: 0.85rem;
        color: #666;
    }

    .empty-state {
        text-align: center;
        padding: 40px 20px;
        color: #666;
    }

    .competition-entry {
        margin: 10px 0;
        font-weight: 600;
    }

    .competition-locked-reason {
        color: #f56565;
        font-size: 0.85rem;
        margin: 5px 0;
    }

    .competition-description {
        color: #666;
        font-size: 0.9rem;
        margin: 10px 0;
    }

    .building-info {
        text-align: center;
    }

    .building-icon {
        font-size: 4rem;
        margin-bottom: 15px;
    }

    .building-benefits {
        margin-top: 15px;
        padding: 15px;
        background: #f8f9fa;
        border-radius: 8px;
        text-align: left;
    }

    .building-benefits span {
        display: block;
        padding: 5px 0;
    }

    .shop-item-lock {
        color: #666;
        font-size: 0.85rem;
    }

    .shop-item-size {
        font-size: 0.75rem;
        color: #666;
    }

    .shop-item-category {
        font-size: 0.75rem;
        color: #666;
        text-transform: capitalize;
    }

    .shop-item-rarity {
        font-weight: 600;
    }

    .shop-item-beauty {
        color: #fbbf24;
        font-size: 0.85rem;
    }

    .buy-horse-preview, .buy-item-preview {
        text-align: center;
    }

    .training-horse-avatar {
        font-size: 2rem;
    }

    .training-horse-info {
        flex: 1;
    }

    .training-horse-name {
        font-weight: 700;
    }

    .training-horse-energy {
        font-size: 0.85rem;
        color: #666;
    }
`;
document.head.appendChild(dynamicStyles);
