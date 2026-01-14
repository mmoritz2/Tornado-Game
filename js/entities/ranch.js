/**
 * Star Ranch - Ranch Entity
 * Manages the ranch, buildings, and layout
 */

class Ranch {
    constructor(data = {}) {
        this.name = data.name || 'Star Ranch';

        // Grid size (in tiles)
        this.gridWidth = data.gridWidth || 20;
        this.gridHeight = data.gridHeight || 15;
        this.tileSize = 64;

        // Buildings placed on the ranch
        this.buildings = data.buildings || [
            { id: 'basicStable', x: 5, y: 5, placed: Date.now() }
        ];

        // Decorations
        this.decorations = data.decorations || [];

        // Unlocked expansion areas
        this.unlockedAreas = data.unlockedAreas || [0];

        // Ranch beauty score
        this.beautyScore = data.beautyScore || 0;

        // Grid occupied state
        this.grid = this.initializeGrid();

        // Update grid with existing buildings
        this.rebuildGrid();
    }

    // Initialize empty grid
    initializeGrid() {
        const grid = [];
        for (let y = 0; y < this.gridHeight; y++) {
            grid[y] = [];
            for (let x = 0; x < this.gridWidth; x++) {
                grid[y][x] = null;
            }
        }
        return grid;
    }

    // Rebuild grid from buildings
    rebuildGrid() {
        this.grid = this.initializeGrid();

        [...this.buildings, ...this.decorations].forEach(placed => {
            const building = BUILDINGS[placed.id];
            if (!building) return;

            for (let dy = 0; dy < building.size.height; dy++) {
                for (let dx = 0; dx < building.size.width; dx++) {
                    const gx = placed.x + dx;
                    const gy = placed.y + dy;
                    if (this.isValidPosition(gx, gy)) {
                        this.grid[gy][gx] = placed.id;
                    }
                }
            }
        });

        this.calculateBeauty();
    }

    // Check if position is valid
    isValidPosition(x, y) {
        return x >= 0 && x < this.gridWidth && y >= 0 && y < this.gridHeight;
    }

    // Check if area is free for building
    canPlaceBuilding(buildingId, x, y) {
        const building = BUILDINGS[buildingId];
        if (!building) return false;

        // Check all tiles the building would occupy
        for (let dy = 0; dy < building.size.height; dy++) {
            for (let dx = 0; dx < building.size.width; dx++) {
                const gx = x + dx;
                const gy = y + dy;

                if (!this.isValidPosition(gx, gy)) return false;
                if (this.grid[gy][gx] !== null) return false;
            }
        }

        return true;
    }

    // Place a building
    placeBuilding(buildingId, x, y) {
        if (!this.canPlaceBuilding(buildingId, x, y)) {
            return false;
        }

        const building = BUILDINGS[buildingId];
        const isDecoration = building.type === BUILDING_TYPES.DECORATION;

        const placedBuilding = {
            id: buildingId,
            x,
            y,
            placed: Date.now(),
            instanceId: generateId()
        };

        if (isDecoration) {
            this.decorations.push(placedBuilding);
        } else {
            this.buildings.push(placedBuilding);
        }

        // Update grid
        for (let dy = 0; dy < building.size.height; dy++) {
            for (let dx = 0; dx < building.size.width; dx++) {
                this.grid[y + dy][x + dx] = buildingId;
            }
        }

        this.calculateBeauty();
        return true;
    }

    // Remove a building
    removeBuilding(instanceId) {
        // Find in buildings
        let index = this.buildings.findIndex(b => b.instanceId === instanceId);
        let placed = null;

        if (index !== -1) {
            placed = this.buildings[index];
            this.buildings.splice(index, 1);
        } else {
            // Check decorations
            index = this.decorations.findIndex(d => d.instanceId === instanceId);
            if (index !== -1) {
                placed = this.decorations[index];
                this.decorations.splice(index, 1);
            }
        }

        if (placed) {
            // Clear grid
            const building = BUILDINGS[placed.id];
            for (let dy = 0; dy < building.size.height; dy++) {
                for (let dx = 0; dx < building.size.width; dx++) {
                    this.grid[placed.y + dy][placed.x + dx] = null;
                }
            }
            this.calculateBeauty();
            return placed.id;
        }

        return null;
    }

    // Move a building
    moveBuilding(instanceId, newX, newY) {
        // Find the building
        let placed = this.buildings.find(b => b.instanceId === instanceId) ||
            this.decorations.find(d => d.instanceId === instanceId);

        if (!placed) return false;

        const building = BUILDINGS[placed.id];

        // Clear old position from grid
        for (let dy = 0; dy < building.size.height; dy++) {
            for (let dx = 0; dx < building.size.width; dx++) {
                this.grid[placed.y + dy][placed.x + dx] = null;
            }
        }

        // Check if new position is valid
        if (!this.canPlaceBuilding(placed.id, newX, newY)) {
            // Restore old position
            for (let dy = 0; dy < building.size.height; dy++) {
                for (let dx = 0; dx < building.size.width; dx++) {
                    this.grid[placed.y + dy][placed.x + dx] = placed.id;
                }
            }
            return false;
        }

        // Update position
        placed.x = newX;
        placed.y = newY;

        // Update grid
        for (let dy = 0; dy < building.size.height; dy++) {
            for (let dx = 0; dx < building.size.width; dx++) {
                this.grid[newY + dy][newX + dx] = placed.id;
            }
        }

        return true;
    }

    // Get building at grid position
    getBuildingAt(x, y) {
        if (!this.isValidPosition(x, y)) return null;

        const buildingId = this.grid[y][x];
        if (!buildingId) return null;

        // Find the actual placed building
        const placed = [...this.buildings, ...this.decorations].find(b => {
            const building = BUILDINGS[b.id];
            return x >= b.x && x < b.x + building.size.width &&
                y >= b.y && y < b.y + building.size.height;
        });

        return placed || null;
    }

    // Calculate total horse capacity
    getHorseCapacity() {
        return this.buildings.reduce((total, placed) => {
            const building = BUILDINGS[placed.id];
            return total + (building?.capacity || 0);
        }, 0);
    }

    // Get all stables
    getStables() {
        return this.buildings.filter(b => {
            const building = BUILDINGS[b.id];
            return building?.type === BUILDING_TYPES.STABLE;
        });
    }

    // Get all training facilities
    getTrainingFacilities() {
        return this.buildings.filter(b => {
            const building = BUILDINGS[b.id];
            return building?.type === BUILDING_TYPES.TRAINING;
        });
    }

    // Get combined bonuses from all buildings
    getCombinedBonuses() {
        const bonuses = {
            happinessBonus: 0,
            healthBonus: 0,
            trainingBonus: 0,
            breedingBonus: 0,
            speedBonus: 0,
            jumpingBonus: 0,
            dressageBonus: 0,
            staminaBonus: 0,
            trainingSpeed: 1,
            maxTrainingLevel: 20
        };

        [...this.buildings, ...this.decorations].forEach(placed => {
            const building = BUILDINGS[placed.id];
            if (!building?.benefits) return;

            const b = building.benefits;
            if (b.happinessBonus) bonuses.happinessBonus += b.happinessBonus;
            if (b.healthBonus) bonuses.healthBonus += b.healthBonus;
            if (b.trainingBonus) bonuses.trainingBonus += b.trainingBonus;
            if (b.breedingBonus) bonuses.breedingBonus += b.breedingBonus;
            if (b.speedBonus) bonuses.speedBonus += b.speedBonus;
            if (b.jumpingBonus) bonuses.jumpingBonus += b.jumpingBonus;
            if (b.dressageBonus) bonuses.dressageBonus += b.dressageBonus;
            if (b.staminaBonus) bonuses.staminaBonus += b.staminaBonus;
            if (b.allStatsBonus) {
                bonuses.speedBonus += b.allStatsBonus;
                bonuses.jumpingBonus += b.allStatsBonus;
                bonuses.dressageBonus += b.allStatsBonus;
                bonuses.staminaBonus += b.allStatsBonus;
            }
            if (b.trainingSpeed) bonuses.trainingSpeed = Math.max(bonuses.trainingSpeed, b.trainingSpeed);
            if (b.maxTrainingLevel) bonuses.maxTrainingLevel = Math.max(bonuses.maxTrainingLevel, b.maxTrainingLevel);
            if (b.happinessAura) bonuses.happinessBonus += b.happinessAura;
        });

        return bonuses;
    }

    // Check if ranch has specific building type
    hasBuilding(buildingId) {
        return this.buildings.some(b => b.id === buildingId) ||
            this.decorations.some(d => d.id === buildingId);
    }

    // Check if ranch has breeding capability
    canBreed() {
        return this.buildings.some(b => {
            const building = BUILDINGS[b.id];
            return building?.benefits?.canBreed;
        });
    }

    // Get best training facility for a stat
    getBestTrainingFacility(statName) {
        let best = null;
        let bestBonus = 0;

        this.buildings.forEach(placed => {
            const building = BUILDINGS[placed.id];
            if (building?.type !== BUILDING_TYPES.TRAINING) return;

            const bonus = building.benefits?.[statName + 'Bonus'] || 0;
            if (bonus > bestBonus || (bonus >= bestBonus && !best)) {
                bestBonus = bonus;
                best = placed;
            }
        });

        return best;
    }

    // Calculate beauty score
    calculateBeauty() {
        this.beautyScore = this.decorations.reduce((total, placed) => {
            const building = BUILDINGS[placed.id];
            return total + (building?.beauty || 0);
        }, 0);
    }

    // Unlock new area
    unlockArea(areaIndex) {
        if (this.unlockedAreas.includes(areaIndex)) return false;
        this.unlockedAreas.push(areaIndex);

        // Expand grid if needed
        // This is simplified - could be more complex area unlocking
        this.gridWidth += 5;
        this.gridHeight += 3;
        this.rebuildGrid();

        return true;
    }

    // Serialize for saving
    serialize() {
        return {
            name: this.name,
            gridWidth: this.gridWidth,
            gridHeight: this.gridHeight,
            buildings: this.buildings.map(b => ({ ...b })),
            decorations: this.decorations.map(d => ({ ...d })),
            unlockedAreas: [...this.unlockedAreas],
            beautyScore: this.beautyScore
        };
    }

    // Deserialize from saved data
    static deserialize(data) {
        return new Ranch(data);
    }
}
