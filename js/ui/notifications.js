/**
 * Star Ranch - Notification System
 * Handles in-game notifications and alerts
 */

const NotificationSystem = {
    container: null,
    queue: [],
    maxVisible: 5,

    // Initialize the notification system
    init() {
        this.container = document.getElementById('notification-area');
        if (!this.container) {
            this.container = document.createElement('div');
            this.container.id = 'notification-area';
            document.body.appendChild(this.container);
        }
    },

    // Show a notification
    show(options = {}) {
        const {
            type = 'info',
            title = '',
            message = '',
            icon = null,
            duration = 4000,
            onClick = null
        } = options;

        // Default icons based on type
        const defaultIcons = {
            success: '✅',
            warning: '⚠️',
            error: '❌',
            info: 'ℹ️'
        };

        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <div class="notification-icon">${icon || defaultIcons[type]}</div>
            <div class="notification-content">
                <div class="notification-title">${title}</div>
                ${message ? `<div class="notification-message">${message}</div>` : ''}
            </div>
        `;

        if (onClick) {
            notification.style.cursor = 'pointer';
            notification.addEventListener('click', () => {
                onClick();
                this.dismiss(notification);
            });
        }

        // Add to container
        this.container.appendChild(notification);

        // Limit visible notifications
        const notifications = this.container.querySelectorAll('.notification:not(.hiding)');
        if (notifications.length > this.maxVisible) {
            this.dismiss(notifications[0]);
        }

        // Auto dismiss after duration
        if (duration > 0) {
            setTimeout(() => {
                this.dismiss(notification);
            }, duration);
        }

        return notification;
    },

    // Dismiss a notification
    dismiss(notification) {
        if (!notification || notification.classList.contains('hiding')) return;

        notification.classList.add('hiding');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    },

    // Clear all notifications
    clearAll() {
        const notifications = this.container.querySelectorAll('.notification');
        notifications.forEach(n => this.dismiss(n));
    },

    // Convenience methods
    success(title, message = '', options = {}) {
        return this.show({ ...options, type: 'success', title, message });
    },

    warning(title, message = '', options = {}) {
        return this.show({ ...options, type: 'warning', title, message });
    },

    error(title, message = '', options = {}) {
        return this.show({ ...options, type: 'error', title, message });
    },

    info(title, message = '', options = {}) {
        return this.show({ ...options, type: 'info', title, message });
    },

    // Show coin gain animation
    showCoinGain(amount) {
        this.success(`+${formatNumber(amount)} 🪙`, 'Coins earned!', { duration: 2000 });
    },

    // Show XP gain
    showXpGain(amount) {
        this.info(`+${amount} XP`, '', { duration: 2000, icon: '⭐' });
    },

    // Show level up
    showLevelUp(level) {
        this.success('Level Up!', `You reached level ${level}!`, {
            duration: 5000,
            icon: '🎉'
        });
    },

    // Show horse notification
    showHorseNotification(horse, message, type = 'info') {
        const breed = HORSE_BREEDS[horse.breedId];
        this.show({
            type,
            title: horse.name,
            message,
            icon: breed.emoji,
            duration: 4000
        });
    },

    // Show reward notification
    showRewards(rewards) {
        let message = '';
        if (rewards.coins) message += `🪙 ${formatNumber(rewards.coins)} `;
        if (rewards.gems) message += `💎 ${rewards.gems} `;
        if (rewards.xp) message += `⭐ ${rewards.xp} XP `;
        if (rewards.trophyPoints) message += `🏆 ${rewards.trophyPoints} `;

        this.success('Rewards!', message.trim(), { duration: 4000 });
    },

    // Show achievement
    showAchievement(name, description) {
        this.show({
            type: 'success',
            title: `🏅 Achievement Unlocked!`,
            message: `${name}: ${description}`,
            duration: 6000
        });
    }
};
