/**
 * Star Ranch - Local Storage Manager
 * Handles saving and loading game data
 */

const STORAGE_KEY = 'starRanch_saveData';
const SETTINGS_KEY = 'starRanch_settings';
const BACKUP_KEY = 'starRanch_backup';

const StorageManager = {
    // Default game state
    getDefaultState() {
        return {
            version: '1.0.0',
            createdAt: Date.now(),
            lastSaved: Date.now(),
            player: {
                name: 'Rancher',
                ranchName: 'Star Ranch',
                level: 1,
                xp: 0,
                coins: 1000,
                gems: 10,
                energy: 100,
                maxEnergy: 100,
                trophyPoints: 0
            },
            horses: [],
            ranch: {
                buildings: [
                    { id: 'basicStable', x: 5, y: 5, placed: Date.now() }
                ],
                decorations: [],
                unlockedAreas: [0]
            },
            inventory: {
                hay: 10,
                carrots: 5,
                brush: 1
            },
            progress: {
                tutorialComplete: false,
                tutorialStep: 0,
                competitionsWon: 0,
                horsesOwned: 0,
                highestLevel: 1,
                totalEarnings: 0,
                achievements: []
            },
            cooldowns: {},
            statistics: {
                totalPlayTime: 0,
                horsesRaised: 0,
                competitionsEntered: 0,
                competitionsWon: 0,
                coinsEarned: 0,
                coinsSpent: 0
            }
        };
    },

    // Check if save exists
    hasSave() {
        try {
            return localStorage.getItem(STORAGE_KEY) !== null;
        } catch (e) {
            console.error('Error checking save:', e);
            return false;
        }
    },

    // Save game state
    save(gameState) {
        try {
            const saveData = {
                ...gameState,
                lastSaved: Date.now()
            };

            // Create backup before saving
            const currentSave = localStorage.getItem(STORAGE_KEY);
            if (currentSave) {
                localStorage.setItem(BACKUP_KEY, currentSave);
            }

            localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
            console.log('Game saved successfully');
            return true;
        } catch (e) {
            console.error('Error saving game:', e);
            return false;
        }
    },

    // Load game state
    load() {
        try {
            const saveData = localStorage.getItem(STORAGE_KEY);
            if (!saveData) {
                return null;
            }

            const parsed = JSON.parse(saveData);

            // Migrate old saves if needed
            const migrated = this.migrate(parsed);

            return migrated;
        } catch (e) {
            console.error('Error loading game:', e);
            // Try loading backup
            return this.loadBackup();
        }
    },

    // Load backup save
    loadBackup() {
        try {
            const backupData = localStorage.getItem(BACKUP_KEY);
            if (!backupData) {
                return null;
            }
            console.log('Loaded from backup');
            return JSON.parse(backupData);
        } catch (e) {
            console.error('Error loading backup:', e);
            return null;
        }
    },

    // Delete save data
    deleteSave() {
        try {
            localStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem(BACKUP_KEY);
            console.log('Save data deleted');
            return true;
        } catch (e) {
            console.error('Error deleting save:', e);
            return false;
        }
    },

    // Migrate old save versions
    migrate(saveData) {
        const currentVersion = '1.0.0';

        if (!saveData.version) {
            saveData.version = currentVersion;
        }

        // Future migrations would go here
        // if (saveData.version === '0.9.0') {
        //     // Migrate from 0.9.0 to 1.0.0
        // }

        // Ensure all default fields exist
        const defaults = this.getDefaultState();

        // Merge with defaults to add any missing fields
        saveData.player = { ...defaults.player, ...saveData.player };
        saveData.ranch = { ...defaults.ranch, ...saveData.ranch };
        saveData.progress = { ...defaults.progress, ...saveData.progress };
        saveData.statistics = { ...defaults.statistics, ...saveData.statistics };

        if (!saveData.inventory) saveData.inventory = defaults.inventory;
        if (!saveData.cooldowns) saveData.cooldowns = {};

        return saveData;
    },

    // Save settings
    saveSettings(settings) {
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
            return true;
        } catch (e) {
            console.error('Error saving settings:', e);
            return false;
        }
    },

    // Load settings
    loadSettings() {
        try {
            const settings = localStorage.getItem(SETTINGS_KEY);
            if (!settings) {
                return this.getDefaultSettings();
            }
            return { ...this.getDefaultSettings(), ...JSON.parse(settings) };
        } catch (e) {
            console.error('Error loading settings:', e);
            return this.getDefaultSettings();
        }
    },

    // Default settings
    getDefaultSettings() {
        return {
            soundEnabled: true,
            musicEnabled: true,
            soundVolume: 0.7,
            musicVolume: 0.5,
            notifications: true,
            autoSave: true,
            autoSaveInterval: 60, // seconds
            language: 'en',
            showTutorial: true
        };
    },

    // Export save data as JSON string
    exportSave() {
        try {
            const saveData = this.load();
            if (!saveData) return null;
            return JSON.stringify(saveData, null, 2);
        } catch (e) {
            console.error('Error exporting save:', e);
            return null;
        }
    },

    // Import save data from JSON string
    importSave(jsonString) {
        try {
            const saveData = JSON.parse(jsonString);

            // Validate basic structure
            if (!saveData.player || !saveData.horses || !saveData.ranch) {
                throw new Error('Invalid save format');
            }

            // Save the imported data
            return this.save(saveData);
        } catch (e) {
            console.error('Error importing save:', e);
            return false;
        }
    },

    // Calculate offline progress
    calculateOfflineProgress(lastSaved) {
        const now = Date.now();
        const offlineTime = Math.floor((now - lastSaved) / 1000); // in seconds

        // Cap offline time at 24 hours
        const maxOfflineTime = 24 * 60 * 60;
        const effectiveTime = Math.min(offlineTime, maxOfflineTime);

        return {
            offlineSeconds: effectiveTime,
            energyRegen: Math.floor(effectiveTime / 60), // 1 energy per minute
            passiveIncome: 0 // Can be calculated based on ranch buildings
        };
    }
};

// Auto-save interval reference
let autoSaveInterval = null;

// Start auto-save
function startAutoSave(gameState, intervalSeconds = 60) {
    stopAutoSave();
    autoSaveInterval = setInterval(() => {
        if (typeof Game !== 'undefined' && Game.state) {
            StorageManager.save(Game.state);
        }
    }, intervalSeconds * 1000);
}

// Stop auto-save
function stopAutoSave() {
    if (autoSaveInterval) {
        clearInterval(autoSaveInterval);
        autoSaveInterval = null;
    }
}

// Save before leaving page
window.addEventListener('beforeunload', () => {
    if (typeof Game !== 'undefined' && Game.state) {
        StorageManager.save(Game.state);
    }
});
