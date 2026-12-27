/**
 * Star Ranch - Canvas Renderer
 * Handles rendering the ranch view
 */

const RanchRenderer = {
    canvas: null,
    ctx: null,
    tileSize: 64,
    offsetX: 0,
    offsetY: 0,
    zoom: 1,
    isDragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
    selectedBuilding: null,
    hoveredTile: null,
    animationFrame: 0,

    // Initialize the renderer
    init() {
        this.canvas = document.getElementById('ranch-canvas');
        if (!this.canvas) return;

        this.ctx = this.canvas.getContext('2d');
        this.resize();

        // Event listeners
        window.addEventListener('resize', () => this.resize());
        this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));
        this.canvas.addEventListener('wheel', (e) => this.onWheel(e));
        this.canvas.addEventListener('click', (e) => this.onClick(e));

        // Touch events for mobile
        this.canvas.addEventListener('touchstart', (e) => this.onTouchStart(e));
        this.canvas.addEventListener('touchmove', (e) => this.onTouchMove(e));
        this.canvas.addEventListener('touchend', (e) => this.onTouchEnd(e));

        // Start animation loop
        this.startAnimation();
    },

    // Resize canvas to fit container
    resize() {
        if (!this.canvas) return;

        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = container.clientHeight;

        // Center the view
        if (typeof Game !== 'undefined' && Game.ranch) {
            const ranchWidth = Game.ranch.gridWidth * this.tileSize;
            const ranchHeight = Game.ranch.gridHeight * this.tileSize;
            // Fill the view with ranch, centred on the first stable where possible
            this.zoom = clamp(Math.max(this.canvas.width / ranchWidth, this.canvas.height / ranchHeight), 0.5, 2);
            const stable = Game.ranch.getStables()[0];
            const size = stable ? BUILDINGS[stable.id].size : null;
            const focusX = stable ? (stable.x + size.width / 2) * this.tileSize : ranchWidth / 2;
            const focusY = stable ? (stable.y + size.height / 2) * this.tileSize : ranchHeight / 2;
            const place = (view, ranchSize, focus) => view >= ranchSize
                ? (view - ranchSize) / 2
                : clamp(view / 2 - focus * this.zoom, view - ranchSize, 0);
            this.offsetX = place(this.canvas.width, ranchWidth * this.zoom, focusX);
            this.offsetY = place(this.canvas.height, ranchHeight * this.zoom, focusY);
        }
    },

    // Start animation loop
    startAnimation() {
        const animate = () => {
            this.animationFrame++;
            this.render();
            requestAnimationFrame(animate);
        };
        animate();
    },

    // Main render function
    render() {
        if (!this.ctx || typeof Game === 'undefined' || !Game.ranch || Ride.active || Walk.active) return;

        const ctx = this.ctx;
        const ranch = Game.ranch;

        // Clear canvas
        ctx.fillStyle = '#87CEEB'; // Sky blue
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Apply transformations
        ctx.save();
        ctx.translate(this.offsetX, this.offsetY);
        ctx.scale(this.zoom, this.zoom);

        // Draw grass background
        this.drawGrass(ranch);

        // Draw grid (subtle)
        this.drawGrid(ranch);

        // Draw buildings
        this.drawBuildings(ranch);

        // Draw horses
        this.drawHorses();

        // Draw hover indicator
        if (this.hoveredTile) {
            this.drawHoverTile();
        }

        // Draw placement preview
        if (this.selectedBuilding) {
            this.drawPlacementPreview();
        }

        ctx.restore();

        // Draw UI overlays (not affected by zoom)
        this.drawUIOverlays();
    },

    // Draw grass tiles
    drawGrass(ranch) {
        const ctx = this.ctx;
        const grassColors = ['#7CCD7C', '#90EE90', '#82D982'];

        for (let y = 0; y < ranch.gridHeight; y++) {
            for (let x = 0; x < ranch.gridWidth; x++) {
                // Checkered pattern for grass variation
                const colorIndex = (x + y) % grassColors.length;
                ctx.fillStyle = grassColors[colorIndex];
                ctx.fillRect(
                    x * this.tileSize,
                    y * this.tileSize,
                    this.tileSize,
                    this.tileSize
                );

                // Add some grass detail
                // (position-based so it stays put between frames)
                if ((x * 7 + y * 13) % 10 === 0 && !ranch.grid[y][x]) {
                    this.drawGrassDetail(x * this.tileSize, y * this.tileSize);
                }
            }
        }
    },

    // Draw grass details
    drawGrassDetail(x, y) {
        const ctx = this.ctx;
        ctx.fillStyle = '#228B22';
        ctx.font = '12px Arial';

        // Random grass tuft
        const tufts = ['🌿', '🌱', ''];
        const tuft = tufts[Math.floor((x + y) / this.tileSize) % tufts.length];
        if (tuft) {
            ctx.fillText(tuft, x + 10, y + 40);
        }
    },

    // Draw grid lines
    drawGrid(ranch) {
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(0, 100, 0, 0.2)';
        ctx.lineWidth = 1;

        for (let x = 0; x <= ranch.gridWidth; x++) {
            ctx.beginPath();
            ctx.moveTo(x * this.tileSize, 0);
            ctx.lineTo(x * this.tileSize, ranch.gridHeight * this.tileSize);
            ctx.stroke();
        }

        for (let y = 0; y <= ranch.gridHeight; y++) {
            ctx.beginPath();
            ctx.moveTo(0, y * this.tileSize);
            ctx.lineTo(ranch.gridWidth * this.tileSize, y * this.tileSize);
            ctx.stroke();
        }
    },

    // Draw all buildings
    drawBuildings(ranch) {
        // Sort by Y position for proper layering
        const allBuildings = [...ranch.buildings, ...ranch.decorations]
            .sort((a, b) => a.y - b.y);

        allBuildings.forEach(placed => {
            this.drawBuilding(placed);
        });
    },

    // Draw a single building
    drawBuilding(placed) {
        const ctx = this.ctx;
        const building = BUILDINGS[placed.id];
        if (!building) return;

        const x = placed.x * this.tileSize;
        const y = placed.y * this.tileSize;
        const width = building.size.width * this.tileSize;
        const height = building.size.height * this.tileSize;

        // Draw shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.beginPath();
        ctx.ellipse(
            x + width / 2,
            y + height - 5,
            width / 2 - 10,
            10,
            0, 0, Math.PI * 2
        );
        ctx.fill();

        // Draw building base
        const colors = this.getBuildingColors(building.type);
        ctx.fillStyle = colors.main;
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 2;

        // Simple building shape
        ctx.beginPath();
        ctx.roundRect(x + 5, y + 5, width - 10, height - 10, 8);
        ctx.fill();
        ctx.stroke();

        // Draw roof for stables
        if (building.type === BUILDING_TYPES.STABLE) {
            ctx.fillStyle = colors.roof;
            ctx.beginPath();
            ctx.moveTo(x, y + height * 0.3);
            ctx.lineTo(x + width / 2, y - 10);
            ctx.lineTo(x + width, y + height * 0.3);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }

        // Draw emoji icon
        ctx.fillStyle = '#000'; // emoji inherit the fill's opacity
        ctx.font = `${this.tileSize * 0.6}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
            building.emoji,
            x + width / 2,
            y + height / 2
        );
    },

    // Get colors for building type
    getBuildingColors(type) {
        switch (type) {
            case BUILDING_TYPES.STABLE:
                return { main: '#DEB887', border: '#8B4513', roof: '#A0522D' };
            case BUILDING_TYPES.PASTURE:
                return { main: '#90EE90', border: '#228B22', roof: null };
            case BUILDING_TYPES.TRAINING:
                return { main: '#F5DEB3', border: '#D2691E', roof: '#CD853F' };
            case BUILDING_TYPES.UTILITY:
                return { main: '#E6E6FA', border: '#9370DB', roof: null };
            case BUILDING_TYPES.DECORATION:
                return { main: 'transparent', border: 'transparent', roof: null };
            default:
                return { main: '#DCDCDC', border: '#A9A9A9', roof: null };
        }
    },

    // Draw horses on the ranch
    drawHorses() {
        if (typeof Game === 'undefined' || !Game.horses) return;

        const ctx = this.ctx;

        Game.horses.forEach((horse, index) => {
            // Animate horse position slightly
            const time = this.animationFrame * 0.02;
            const bobY = Math.sin(time + index) * 3;

            // Calculate position (distribute horses in pastures/stables)
            const pos = this.getHorsePosition(horse, index);

            // Draw horse shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.beginPath();
            const photo = this.getHorseImage(horse);
            ctx.ellipse(pos.x, pos.y + (photo ? 37 : 20), photo ? 30 : 15, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Draw horse emoji
            ctx.fillStyle = '#000'; // emoji inherit the fill's opacity
            const breed = HORSE_BREEDS[horse.breedId];
            ctx.font = '32px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (photo) {
                ctx.save();
                ctx.translate(pos.x, pos.y);
                if (pos.flip) ctx.scale(-1, 1);
                ctx.drawImage(photo, -48, -48, 96, 96);
                ctx.restore();
            } else {
                ctx.fillText(breed.emoji, pos.x, pos.y + bobY);
            }

            // Draw status indicators
            if (horse.needsCare()) {
                ctx.fillStyle = '#000';
                ctx.font = '16px Arial';
                ctx.fillText('❗', pos.x + 15, pos.y - 15);
            }
            if (horse.isResting) {
                ctx.font = '16px Arial';
                ctx.fillText('💤', pos.x + 15, pos.y - 15);
            }
            if (horse.isTraining) {
                ctx.font = '16px Arial';
                ctx.fillText('💪', pos.x + 15, pos.y - 15);
            }
        });
    },

    // Portrait of a horse for the ranch view, once it has been rendered
    getHorseImage(horse) {
        const url = Horse3D.photo(horse.breedId, horse.color, 'body');
        if (!url) return null;
        this.horseImages = this.horseImages || {};
        const image = this.horseImages[url] || (this.horseImages[url] = Object.assign(new Image(), { src: url }));
        return image.complete ? image : null;
    },

    // Get position for a horse
    getHorsePosition(horse, index) {
        if (!Game.ranch) {
            return { x: 100 + (index % 5) * 80, y: 200 + Math.floor(index / 5) * 80 };
        }

        // Find pastures or stables
        const stables = Game.ranch.getStables();
        if (stables.length === 0) {
            return { x: 100 + (index % 5) * 80, y: 200 + Math.floor(index / 5) * 80 };
        }

        // Distribute horses among stables
        const stableIndex = index % stables.length;
        const stable = stables[stableIndex];
        const building = BUILDINGS[stable.id];

        // Horses graze in rows in front of their stable, wandering a little
        const spot = Math.floor(index / stables.length);
        const time = Date.now() / 1000;
        const wander = Math.sin(time * 0.12 + index * 2.1);

        return {
            x: (stable.x + building.size.width / 2) * this.tileSize + ((spot % 3) - 1) * 112 + wander * 16,
            y: (stable.y + building.size.height) * this.tileSize + 52 + Math.floor(spot / 3) * 92,
            flip: Math.cos(time * 0.12 + index * 2.1) < 0
        };
    },

    // Draw hover tile indicator
    drawHoverTile() {
        const ctx = this.ctx;
        const x = this.hoveredTile.x * this.tileSize;
        const y = this.hoveredTile.y * this.tileSize;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(x, y, this.tileSize, this.tileSize);
        ctx.setLineDash([]);
    },

    // Draw placement preview
    drawPlacementPreview() {
        if (!this.hoveredTile || !this.selectedBuilding) return;

        const ctx = this.ctx;
        const building = BUILDINGS[this.selectedBuilding];
        if (!building) return;

        const x = this.hoveredTile.x * this.tileSize;
        const y = this.hoveredTile.y * this.tileSize;
        const width = building.size.width * this.tileSize;
        const height = building.size.height * this.tileSize;

        const canPlace = Game.ranch.canPlaceBuilding(this.selectedBuilding, this.hoveredTile.x, this.hoveredTile.y);

        ctx.fillStyle = canPlace ? 'rgba(0, 255, 0, 0.3)' : 'rgba(255, 0, 0, 0.3)';
        ctx.strokeStyle = canPlace ? '#00ff00' : '#ff0000';
        ctx.lineWidth = 2;

        ctx.fillRect(x, y, width, height);
        ctx.strokeRect(x, y, width, height);

        // Draw building preview
        ctx.font = `${this.tileSize * 0.6}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = 0.7;
        ctx.fillText(building.emoji, x + width / 2, y + height / 2);
        ctx.globalAlpha = 1;
    },

    // Draw UI overlays
    drawUIOverlays() {
        // Can add additional UI elements here
    },

    // Convert screen coordinates to grid coordinates
    screenToGrid(screenX, screenY) {
        const gridX = Math.floor((screenX - this.offsetX) / (this.tileSize * this.zoom));
        const gridY = Math.floor((screenY - this.offsetY) / (this.tileSize * this.zoom));
        return { x: gridX, y: gridY };
    },

    // Mouse event handlers
    onMouseDown(e) {
        this.isDragging = true;
        this.dragDistance = 0;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
    },

    onMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Update hovered tile
        this.hoveredTile = this.screenToGrid(mouseX, mouseY);

        // Pan if dragging
        if (this.isDragging && !this.selectedBuilding) {
            const deltaX = e.clientX - this.lastMouseX;
            const deltaY = e.clientY - this.lastMouseY;
            this.dragDistance += Math.abs(deltaX) + Math.abs(deltaY);
            this.offsetX += deltaX;
            this.offsetY += deltaY;
            this.lastMouseX = e.clientX;
            this.lastMouseY = e.clientY;
        }
    },

    onMouseUp(e) {
        this.isDragging = false;
    },

    onClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const gridPos = this.screenToGrid(mouseX, mouseY);

        // If placing a building
        if (this.selectedBuilding) {
            if (typeof Game !== 'undefined') {
                const result = Game.placeBuilding(this.selectedBuilding, gridPos.x, gridPos.y);
                if (result.success) {
                    this.selectedBuilding = null;
                }
            }
            return;
        }

        // Releasing after a pan is not a click
        if (this.dragDistance > 5) return;

        // Horses stand in front of buildings, so check them first
        const clickedHorse = Game.horses.find((horse, index) => {
            const pos = this.getHorsePosition(horse, index);
            return Math.hypot(
                mouseX - (pos.x * this.zoom + this.offsetX),
                mouseY - (pos.y * this.zoom + this.offsetY)
            ) < 42 * this.zoom;
        });
        if (clickedHorse) {
            PanelManager.showHorseDetail(clickedHorse);
            return;
        }

        // Check if clicked on a building
        if (typeof Game !== 'undefined' && Game.ranch) {
            const placed = Game.ranch.getBuildingAt(gridPos.x, gridPos.y);
            if (placed) {
                // Show building info
                if (typeof PanelManager !== 'undefined') {
                    PanelManager.showBuildingInfo(placed);
                }
            }
        }
    },

    onWheel(e) {
        e.preventDefault();
        const zoomSpeed = 0.1;
        const oldZoom = this.zoom;

        if (e.deltaY < 0) {
            this.zoom = Math.min(2, this.zoom + zoomSpeed);
        } else {
            this.zoom = Math.max(0.5, this.zoom - zoomSpeed);
        }

        // Zoom towards mouse position
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const zoomRatio = this.zoom / oldZoom;
        this.offsetX = mouseX - (mouseX - this.offsetX) * zoomRatio;
        this.offsetY = mouseY - (mouseY - this.offsetY) * zoomRatio;
    },

    // Touch event handlers
    onTouchStart(e) {
        if (e.touches.length === 1) {
            const touch = e.touches[0];
            this.isDragging = true;
            this.lastMouseX = touch.clientX;
            this.lastMouseY = touch.clientY;
        }
    },

    onTouchMove(e) {
        if (e.touches.length === 1 && this.isDragging) {
            e.preventDefault();
            const touch = e.touches[0];
            const deltaX = touch.clientX - this.lastMouseX;
            const deltaY = touch.clientY - this.lastMouseY;
            this.offsetX += deltaX;
            this.offsetY += deltaY;
            this.lastMouseX = touch.clientX;
            this.lastMouseY = touch.clientY;
        }
    },

    onTouchEnd(e) {
        this.isDragging = false;
    },

    // Set building to place
    setPlacementMode(buildingId) {
        if (Walk.active) return Walk.startPlacing(buildingId);
        this.selectedBuilding = buildingId;
    },

    // Cancel placement mode
    cancelPlacement() {
        Walk.stopPlacing();
        this.selectedBuilding = null;
    }
};
