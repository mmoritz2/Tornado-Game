/**
 * Star Ranch - Modal Manager
 * Handles modal dialogs
 */

const ModalManager = {
    modal: null,
    content: null,
    isOpen: false,

    // Initialize modal
    init() {
        this.modal = document.getElementById('modal');
        this.content = document.getElementById('modal-content');

        // Close on background click
        if (this.modal) {
            this.modal.addEventListener('click', (e) => {
                if (e.target === this.modal) {
                    this.close();
                }
            });
        }

        // Close on escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen) {
                this.close();
            }
        });
    },

    // Show modal
    show(options = {}) {
        const {
            title = '',
            content = '',
            icon = null,
            buttons = [],
            onShow = null,
            onClose = null,
            closeable = true
        } = options;

        if (!this.modal || !this.content) return;

        this.onCloseCallback = onClose;

        // Build modal content
        this.content.innerHTML = `
            ${icon ? `<div class="modal-icon">${icon}</div>` : ''}
            ${title ? `<h2 class="modal-title">${title}</h2>` : ''}
            <div class="modal-body">${content}</div>
            ${buttons.length > 0 ? `
                <div class="modal-buttons">
                    ${buttons.map(btn => `
                        <button
                            class="btn ${btn.class || 'secondary'}"
                            ${btn.id ? `id="${btn.id}"` : ''}
                            ${btn.disabled ? 'disabled' : ''}
                        >${btn.text}</button>
                    `).join('')}
                </div>
            ` : ''}
        `;

        // Add button event listeners
        buttons.forEach((btn, index) => {
            const btnEl = this.content.querySelectorAll('.modal-buttons .btn')[index];
            if (btnEl && btn.onClick) {
                btnEl.addEventListener('click', btn.onClick);
            }
        });

        // Show modal
        this.modal.classList.remove('hidden');
        this.isOpen = true;

        // Callback
        if (onShow) {
            onShow(this.content);
        }
    },

    // Close modal
    close() {
        if (!this.modal) return;

        this.modal.classList.add('hidden');
        this.isOpen = false;

        if (this.onCloseCallback) {
            this.onCloseCallback();
            this.onCloseCallback = null;
        }
    },

    // Confirm dialog
    confirm(title, message, onConfirm, onCancel = null) {
        this.show({
            title,
            content: `<p class="modal-message">${message}</p>`,
            buttons: [
                {
                    text: 'Cancel',
                    class: 'secondary',
                    onClick: () => {
                        if (onCancel) onCancel();
                        this.close();
                    }
                },
                {
                    text: 'Confirm',
                    class: 'primary',
                    onClick: () => {
                        onConfirm();
                        this.close();
                    }
                }
            ]
        });
    },

    // Alert dialog
    alert(title, message, buttonText = 'OK') {
        this.show({
            title,
            content: `<p class="modal-message">${message}</p>`,
            buttons: [
                {
                    text: buttonText,
                    class: 'primary',
                    onClick: () => this.close()
                }
            ]
        });
    },

    // Prompt dialog
    prompt(title, placeholder = '', onSubmit) {
        this.show({
            title,
            content: `
                <input type="text" class="modal-input" placeholder="${placeholder}" autofocus>
            `,
            buttons: [
                {
                    text: 'Cancel',
                    class: 'secondary',
                    onClick: () => this.close()
                },
                {
                    text: 'Submit',
                    class: 'primary',
                    onClick: () => {
                        const input = this.content.querySelector('.modal-input');
                        if (input && input.value) {
                            onSubmit(input.value);
                        }
                        this.close();
                    }
                }
            ],
            onShow: (content) => {
                const input = content.querySelector('.modal-input');
                if (input) {
                    input.focus();
                    input.addEventListener('keypress', (e) => {
                        if (e.key === 'Enter') {
                            onSubmit(input.value);
                            this.close();
                        }
                    });
                }
            }
        });
    },

    // Welcome modal for new players
    showWelcome() {
        this.show({
            icon: '🐴',
            title: 'Welcome to Star Ranch!',
            content: `
                <div class="welcome-content">
                    <p>Your dream horse ranch awaits! Here's how to get started:</p>
                    <ul class="welcome-tips">
                        <li>🚶 <strong>Walk</strong> - Stroll round your ranch, meet your horses and climb on to ride</li>
                        <li>🏇 <strong>Ride</strong> - Jump courses or explore the countryside</li>
                        <li>🐴 <strong>Horses</strong> - Buy, care for, and train your horses</li>
                        <li>🏠 <strong>Ranch</strong> - Build stables and facilities</li>
                        <li>💪 <strong>Training</strong> - Improve your horses' skills</li>
                        <li>🏆 <strong>Competitions</strong> - Win events and earn rewards</li>
                        <li>💕 <strong>Breeding</strong> - Create new horses with inherited traits</li>
                    </ul>
                    <p>You start with 1000 coins - enough to buy your first horse!</p>
                </div>
            `,
            buttons: [
                {
                    text: "Let's Go! 🌟",
                    class: 'primary',
                    onClick: () => this.close()
                }
            ]
        });
    },

    // Show offline progress
    showOfflineProgress(progress) {
        if (!progress || progress.offlineSeconds < 60) return;

        const timeAway = formatTime(progress.offlineSeconds);
        let gains = [];

        if (progress.energyRegen > 0) {
            gains.push(`⚡ +${progress.energyRegen} energy`);
        }
        if (progress.passiveIncome > 0) {
            gains.push(`🪙 +${formatNumber(progress.passiveIncome)} coins`);
        }

        if (gains.length === 0) return;

        this.show({
            icon: '⏰',
            title: 'Welcome Back!',
            content: `
                <p>You were away for ${timeAway}</p>
                <div class="offline-gains">
                    ${gains.map(g => `<div class="gain-item">${g}</div>`).join('')}
                </div>
            `,
            buttons: [
                {
                    text: 'Collect',
                    class: 'primary',
                    onClick: () => this.close()
                }
            ]
        });
    },

    // Show settings modal
    showSettings() {
        const settings = StorageManager.loadSettings();

        this.show({
            title: '⚙️ Settings',
            content: `
                <p>Your character</p>
                <div class="character-row" id="setting-character">${People.choices(People.mine)}</div>
                <div class="settings-list">
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="setting-sound" ${settings.soundEnabled ? 'checked' : ''}>
                            🔊 Sound Effects
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="setting-music" ${settings.musicEnabled ? 'checked' : ''}>
                            🎵 Music
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="setting-notifications" ${settings.notifications ? 'checked' : ''}>
                            🔔 Notifications
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="setting-autosave" ${settings.autoSave ? 'checked' : ''}>
                            💾 Auto-Save
                        </label>
                    </div>
                </div>
                <hr>
                <div class="settings-danger">
                    <button class="btn danger" id="reset-game-btn">🗑️ Reset Game</button>
                </div>
            `,
            buttons: [
                {
                    text: 'Close',
                    class: 'secondary',
                    onClick: () => this.close()
                },
                {
                    text: 'Save',
                    class: 'primary',
                    onClick: () => {
                        const newSettings = {
                            soundEnabled: document.getElementById('setting-sound').checked,
                            musicEnabled: document.getElementById('setting-music').checked,
                            notifications: document.getElementById('setting-notifications').checked,
                            autoSave: document.getElementById('setting-autosave').checked
                        };
                        StorageManager.saveSettings({ ...settings, ...newSettings });
                        NotificationSystem.success('Settings Saved');
                        this.close();
                    }
                }
            ],
            onShow: (content) => {
                People.listenToChoices(content.querySelector('#setting-character'), id => Walk.setCharacter(id));
                content.querySelector('#reset-game-btn').addEventListener('click', () => {
                    this.confirm(
                        'Reset Game?',
                        'This will delete all your progress. This cannot be undone!',
                        () => {
                            StorageManager.deleteSave();
                            location.reload();
                        }
                    );
                });
            }
        });
    },

    // Show save/load modal
    showSaveLoad() {
        this.show({
            title: '💾 Save/Load',
            content: `
                <div class="save-load-options">
                    <button class="btn primary" id="save-game-btn">💾 Save Game</button>
                    <button class="btn secondary" id="export-save-btn">📤 Export Save</button>
                    <button class="btn secondary" id="import-save-btn">📥 Import Save</button>
                    <input type="file" id="import-file" accept=".json" style="display: none;">
                </div>
            `,
            buttons: [
                { text: 'Close', class: 'secondary', onClick: () => this.close() }
            ],
            onShow: (content) => {
                content.querySelector('#save-game-btn').addEventListener('click', () => {
                    if (typeof Game !== 'undefined') {
                        Game.save();
                        NotificationSystem.success('Game Saved!');
                    }
                });

                content.querySelector('#export-save-btn').addEventListener('click', () => {
                    const saveData = StorageManager.exportSave();
                    if (saveData) {
                        const blob = new Blob([saveData], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'starranch_save.json';
                        a.click();
                        URL.revokeObjectURL(url);
                        NotificationSystem.success('Save Exported');
                    }
                });

                content.querySelector('#import-save-btn').addEventListener('click', () => {
                    content.querySelector('#import-file').click();
                });

                content.querySelector('#import-file').addEventListener('change', (e) => {
                    const file = e.target.files[0];
                    if (!file) return;

                    const reader = new FileReader();
                    reader.onload = (event) => {
                        const success = StorageManager.importSave(event.target.result);
                        if (success) {
                            NotificationSystem.success('Save Imported', 'Reloading game...');
                            setTimeout(() => location.reload(), 1000);
                        } else {
                            NotificationSystem.error('Import Failed', 'Invalid save file');
                        }
                    };
                    reader.readAsText(file);
                });
            }
        });
    }
};
