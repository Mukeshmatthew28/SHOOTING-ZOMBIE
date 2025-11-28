(() => {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    let W = canvas.width = window.innerWidth;
    let H = canvas.height = window.innerHeight;

    console.log('Game initialized:', { W, H, canvas, ctx });

    window.addEventListener('resize', () => {
        W = canvas.width = window.innerWidth;
        H = canvas.height = window.innerHeight;
    });

    // Game state
    let gameStarted = false;
    let gameOver = false;
    let paused = false;

    // Player (stationary center, rotates to aim)
    const player = { x: W / 2, y: H / 2, angle: 0, radius: 30, hp: 3, maxHp: 3 };

    // Score & time
    let score = 0;
    let gameStartTime = 0;
    let timeSurvived = 0;

    // Level & wave system
    let currentLevel = 1;
    let zombiesKilled = 0;
    let levelComplete = false;
    let currentWave = 1;
    let wavePaused = false;
    let waveZombiesRemaining = 0;
    let waveTimer = null;
    const LEVEL_REQUIREMENTS = {
        1: { waves: 3, zombiesPerWave: 10, spawnInterval: 1200, zombieSpeed: 1.8 },
        2: { waves: 4, zombiesPerWave: 15, spawnInterval: 700, zombieSpeed: 2.8 },
        3: { waves: 5, zombiesPerWave: 20, spawnInterval: 450, zombieSpeed: 3.5 }
    };

    // Power-ups
    const powerUps = [];
    let rapidFireActive = false;
    let speedBoostActive = false;
    let powerUpTimers = { rapidFire: 0, speedBoost: 0 };

    // Load player image
    const playerImg = new Image();
    playerImg.src = 'player.png';

    // Load zombie face image
    const zombieFaceImg = new Image();
    zombieFaceImg.src = 'zombie.png';

    // Audio setup
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const audioCtx = new AudioContext();

    function playShootSound() {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.frequency.value = 400;
        oscillator.type = 'square';
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.1);
    }

    function playHitSound() {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.frequency.value = 150;
        oscillator.type = 'sawtooth';
        gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.2);
    }

    function playGameOverSound() {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.frequency.setValueAtTime(300, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.5);
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.5);
    }

    function playPowerUpSound() {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.frequency.setValueAtTime(400, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.2);
        oscillator.type = 'square';
        gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.2);
    }

    // Input
    const mouse = { x: player.x, y: player.y, down: false };
    const keys = { w: false, a: false, s: false, d: false, ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false };
    const PLAYER_SPEED = 4;

    function getPlayerSpeed() {
        return speedBoostActive ? PLAYER_SPEED * 1.8 : PLAYER_SPEED;
    }

    canvas.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
    canvas.addEventListener('mousedown', e => {
        if (!gameStarted) {
            // Start game
            gameStarted = true;
            gameStartTime = Date.now();
            startWave();
        } else if (gameOver) {
            // restart game from level 1
            gameOver = false;
            gameStarted = true;
            currentLevel = 1;
            zombiesKilled = 0;
            score = 0;
            levelComplete = false;
            currentWave = 1;
            wavePaused = false;
            player.hp = player.maxHp;
            player.x = W / 2;
            player.y = H / 2;
            bullets.length = 0;
            zombies.length = 0;
            powerUps.length = 0;
            rapidFireActive = false;
            speedBoostActive = false;
            powerUpTimers.rapidFire = 0;
            powerUpTimers.speedBoost = 0;
            mouse.down = false;
            stopFiring();
            gameStartTime = Date.now();
            clearInterval(spawnTimer);
            if (waveTimer) clearTimeout(waveTimer);
            startWave();
        } else if (levelComplete) {
            // advance to next level or restart
            if (currentLevel < 3) {
                currentLevel++;
                levelComplete = false;
                currentWave = 1;
                wavePaused = false;
                zombiesKilled = 0;
                player.hp = player.maxHp;
                player.x = W / 2;
                player.y = H / 2;
                bullets.length = 0;
                zombies.length = 0;
                powerUps.length = 0;
                rapidFireActive = false;
                speedBoostActive = false;
                powerUpTimers.rapidFire = 0;
                powerUpTimers.speedBoost = 0;
                mouse.down = false;
                stopFiring();
                clearInterval(spawnTimer);
                if (waveTimer) clearTimeout(waveTimer);
                startWave();
            } else {
                // restart from level 1 after winning
                currentLevel = 1;
                zombiesKilled = 0;
                score = 0;
                levelComplete = false;
                currentWave = 1;
                wavePaused = false;
                player.hp = player.maxHp;
                player.x = W / 2;
                player.y = H / 2;
                bullets.length = 0;
                zombies.length = 0;
                powerUps.length = 0;
                rapidFireActive = false;
                speedBoostActive = false;
                powerUpTimers.rapidFire = 0;
                powerUpTimers.speedBoost = 0;
                mouse.down = false;
                stopFiring();
                gameStartTime = Date.now();
                clearInterval(spawnTimer);
                if (waveTimer) clearTimeout(waveTimer);
                startWave();
            }
        } else {
            mouse.down = true;
            startFiring();
        }
    });
    window.addEventListener('mouseup', e => { mouse.down = false; stopFiring(); });

    // Shots
    const bullets = [];
    const BULLET_SPEED = 10;
    let fireInterval = null;
    function startFiring() {
        if (fireInterval || gameOver || paused || !gameStarted) return;
        const fireRate = rapidFireActive ? 50 : 100;
        fireInterval = setInterval(createBullet, fireRate);
    }
    function stopFiring() { if (fireInterval) { clearInterval(fireInterval); fireInterval = null; } }
    function createBullet() {
        playShootSound();
        const angle = player.angle;
        const bx = player.x + Math.cos(angle) * (player.radius + 8);
        const by = player.y + Math.sin(angle) * (player.radius + 8);
        bullets.push({ x: bx, y: by, dx: Math.cos(angle) * BULLET_SPEED, dy: Math.sin(angle) * BULLET_SPEED, r: 4 });
    }

    // Zombies
    const zombies = [];
    let spawnIntervalMs = LEVEL_REQUIREMENTS[currentLevel].spawnInterval;
    let spawnTimer = null;

    function startWave() {
        wavePaused = false;
        waveZombiesRemaining = LEVEL_REQUIREMENTS[currentLevel].zombiesPerWave;
        spawnIntervalMs = LEVEL_REQUIREMENTS[currentLevel].spawnInterval;
        clearInterval(spawnTimer);
        spawnTimer = setInterval(spawnZombie, spawnIntervalMs);
    }

    function spawnZombie() {
        if (gameOver || paused || levelComplete || wavePaused || !gameStarted) return;
        if (waveZombiesRemaining <= 0) {
            clearInterval(spawnTimer);
            return;
        }
        waveZombiesRemaining--;
        const edge = Math.floor(Math.random() * 4);
        let x = 0, y = 0;
        if (edge === 0) { x = Math.random() * W; y = -40; }
        if (edge === 1) { x = Math.random() * W; y = H + 40; }
        if (edge === 2) { x = -40; y = Math.random() * H; }
        if (edge === 3) { x = W + 40; y = Math.random() * H; }
        const baseSpeed = LEVEL_REQUIREMENTS[currentLevel].zombieSpeed;
        const speed = baseSpeed + Math.random() * 0.4;
        const angle = Math.atan2(player.y - y, player.x - x);
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        zombies.push({ x, y, vx, vy, r: 35 });
    }

    // Pause/Resume
    const pauseBtn = document.getElementById('pauseBtn');
    function togglePause() {
        paused = !paused;
        pauseBtn.textContent = paused ? 'Resume (P)' : 'Pause (P)';
        if (paused) {
            stopFiring();
        }
    }
    pauseBtn.addEventListener('click', togglePause);
    window.addEventListener('keydown', e => {
        if (e.key === 'p' || e.key === 'P') {
            togglePause();
        }
        if (e.key in keys) keys[e.key] = true;
    });
    window.addEventListener('keyup', e => {
        if (e.key in keys) keys[e.key] = false;
    });

    // Update & draw loop
    function update() {
        if (paused) return;

        // Update time
        if (gameStarted && !gameOver) {
            timeSurvived = Math.floor((Date.now() - gameStartTime) / 1000);
        }

        // Update power-up timers
        if (rapidFireActive) {
            powerUpTimers.rapidFire -= 16;
            if (powerUpTimers.rapidFire <= 0) {
                rapidFireActive = false;
                // Restart firing with normal rate if mouse is still down
                if (fireInterval && mouse.down) {
                    clearInterval(fireInterval);
                    fireInterval = null;
                    startFiring();
                }
            }
        }
        if (speedBoostActive) {
            powerUpTimers.speedBoost -= 16;
            if (powerUpTimers.speedBoost <= 0) speedBoostActive = false;
        }

        // move player with WASD or arrow keys
        const speed = getPlayerSpeed();
        if (keys.w || keys.ArrowUp) player.y -= speed;
        if (keys.s || keys.ArrowDown) player.y += speed;
        if (keys.a || keys.ArrowLeft) player.x -= speed;
        if (keys.d || keys.ArrowRight) player.x += speed;

        // Power-up pickup
        for (let i = powerUps.length - 1; i >= 0; i--) {
            const p = powerUps[i];
            const dx = p.x - player.x;
            const dy = p.y - player.y;
            if (dx * dx + dy * dy < (p.r + player.radius) * (p.r + player.radius)) {
                if (p.type === 'rapidFire') {
                    rapidFireActive = true;
                    powerUpTimers.rapidFire = 5000;
                    // Restart firing with rapid fire rate if mouse is down
                    if (fireInterval && mouse.down) {
                        clearInterval(fireInterval);
                        fireInterval = null;
                        startFiring();
                    }
                } else if (p.type === 'speedBoost') {
                    speedBoostActive = true;
                    powerUpTimers.speedBoost = 5000;
                }
                playPowerUpSound();
                powerUps.splice(i, 1);
            }
        }

        // keep player within bounds
        player.x = Math.max(player.radius, Math.min(W - player.radius, player.x));
        player.y = Math.max(player.radius, Math.min(H - player.radius, player.y));

        // rotate player to mouse
        player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

        // update bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i]; b.x += b.dx; b.y += b.dy;
            if (b.x < -50 || b.x > W + 50 || b.y < -50 || b.y > H + 50) bullets.splice(i, 1);
        }

        // update zombies
        for (let zi = zombies.length - 1; zi >= 0; zi--) {
            const z = zombies[zi];
            // simple homing
            const ang = Math.atan2(player.y - z.y, player.x - z.x);
            z.vx = Math.cos(ang) * (Math.hypot(z.vx, z.vy) || 1);
            z.vy = Math.sin(ang) * (Math.hypot(z.vx, z.vy) || 1);
            z.x += z.vx; z.y += z.vy;

            // collision with bullets
            for (let bi = bullets.length - 1; bi >= 0; bi--) {
                const b = bullets[bi];
                const dx = b.x - z.x; const dy = b.y - z.y;
                if (dx * dx + dy * dy < (b.r + z.r) * (b.r + z.r)) {
                    bullets.splice(bi, 1);
                    playHitSound();
                    zombiesKilled++;
                    score += 10;

                    // Drop power-up (20% chance)
                    if (Math.random() < 0.2) {
                        const type = Math.random() < 0.5 ? 'rapidFire' : 'speedBoost';
                        powerUps.push({ x: z.x, y: z.y, type, r: 12 });
                    }

                    zombies.splice(zi, 1);

                    // Check wave completion
                    if (zombies.length === 0 && waveZombiesRemaining <= 0) {
                        if (currentWave < LEVEL_REQUIREMENTS[currentLevel].waves) {
                            wavePaused = true;
                            currentWave++;
                            waveTimer = setTimeout(startWave, 3000);
                        } else {
                            // Level complete
                            levelComplete = true;
                            clearInterval(spawnTimer);
                        }
                    }

                    // Check level completion (fallback)
                    if (zombiesKilled >= LEVEL_REQUIREMENTS[currentLevel].kills) {
                        levelComplete = true;
                        clearInterval(spawnTimer);
                    }
                    break;
                }
            }
            // collision with player
            if (!gameOver && !z.hitPlayer) {
                const pdx = z.x - player.x;
                const pdy = z.y - player.y;
                if (pdx * pdx + pdy * pdy < (z.r + player.radius) * (z.r + player.radius)) {
                    z.hitPlayer = true;
                    player.hp--;
                    playHitSound();
                    if (player.hp <= 0) {
                        gameOver = true;
                        stopFiring();
                        clearInterval(spawnTimer);
                        if (waveTimer) clearTimeout(waveTimer);
                        playGameOverSound();
                    }
                }
            }
        }
    }

    function draw() {
        // Main menu
        if (!gameStarted) {
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#ff0000';
            ctx.font = 'bold 80px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('ZOMBIE SHOOTER', W / 2, H / 2 - 100);
            ctx.fillStyle = '#fff';
            ctx.font = '36px Arial';
            ctx.fillText('Click to Start', W / 2, H / 2);
            ctx.font = '24px Arial';
            ctx.fillText('WASD/Arrows: Move  |  Mouse: Aim & Shoot  |  P: Pause', W / 2, H / 2 + 80);
            ctx.fillText('Survive waves of zombies across 3 levels!', W / 2, H / 2 + 120);
            return;
        }

        // Draw grass background (PvZ style)
        const grassLight = '#7ec850';
        const grassDark = '#6fb03f';
        const tileSize = 80;

        for (let y = 0; y < H; y += tileSize) {
            for (let x = 0; x < W; x += tileSize) {
                const isLight = ((x / tileSize) + (y / tileSize)) % 2 === 0;
                ctx.fillStyle = isLight ? grassLight : grassDark;
                ctx.fillRect(x, y, tileSize, tileSize);
            }
        }

        // draw player with 3D effects
        ctx.save();

        // Draw shadow (below player)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(player.x + 3, player.y + 5, player.radius * 0.9, player.radius * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);

        // 3D depth layers (stacked circles for depth)
        const layers = 5;
        for (let i = layers; i > 0; i--) {
            const offset = i * 2;
            const brightness = 80 + (i * 20);
            ctx.fillStyle = `rgb(${brightness}, ${brightness}, ${brightness + 50})`;
            ctx.beginPath();
            ctx.arc(0, -offset, player.radius - i, 0, Math.PI * 2);
            ctx.fill();
        }

        // draw player image (face) on top layer
        if (playerImg.complete && playerImg.width > 0) {
            const size = player.radius * 2;
            // Add slight perspective tilt
            ctx.save();
            ctx.scale(1, 0.9);
            ctx.drawImage(playerImg, -size / 2, -size / 2 - 8, size, size);
            ctx.restore();
        } else {
            // fallback circle with gradient
            const gradient = ctx.createRadialGradient(0, -8, player.radius * 0.3, 0, -8, player.radius);
            gradient.addColorStop(0, '#88ccff');
            gradient.addColorStop(1, '#4488ff');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(0, -8, player.radius, 0, Math.PI * 2);
            ctx.fill();
        }

        // player outline with glow
        ctx.shadowColor = '#ffff00';
        ctx.shadowBlur = 8;
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -8, player.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // player gun with 3D barrel effect
        ctx.fillStyle = '#cc0000';
        ctx.fillRect(0, -10, player.radius + 25, 20);
        ctx.fillStyle = '#ff3333';
        ctx.fillRect(0, -8, player.radius + 25, 4);
        ctx.fillStyle = '#990000';
        ctx.fillRect(0, 4, player.radius + 25, 4);
        // Gun barrel end
        ctx.fillStyle = '#333';
        ctx.fillRect(player.radius + 20, -6, 8, 12);

        ctx.restore();

        // draw bullets with 3D trail effect
        bullets.forEach(b => {
            // Trail shadow
            ctx.fillStyle = 'rgba(255, 234, 112, 0.3)';
            ctx.beginPath(); ctx.arc(b.x - b.dx * 0.5, b.y - b.dy * 0.5, b.r * 1.2, 0, Math.PI * 2); ctx.fill();

            // Main bullet with gradient
            const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
            grad.addColorStop(0, '#ffffaa');
            grad.addColorStop(1, '#ffcc00');
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();

            // Glow
            ctx.shadowColor = '#ffea70';
            ctx.shadowBlur = 8;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
            ctx.shadowBlur = 0;
        });

        // draw power-ups with 3D floating effect
        powerUps.forEach(p => {
            const bobOffset = Math.sin(Date.now() / 200) * 3;
            const py = p.y + bobOffset;

            // Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.beginPath();
            ctx.ellipse(p.x, p.y + 8, p.r * 0.7, p.r * 0.4, 0, 0, Math.PI * 2);
            ctx.fill();

            // Glow ring
            ctx.shadowColor = p.type === 'rapidFire' ? '#ffaa00' : '#00aaff';
            ctx.shadowBlur = 15;
            ctx.strokeStyle = p.type === 'rapidFire' ? '#ffaa00' : '#00aaff';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(p.x, py, p.r + 4, 0, Math.PI * 2); ctx.stroke();

            // Main body with gradient
            const grad = ctx.createRadialGradient(p.x, py, 0, p.x, py, p.r);
            grad.addColorStop(0, p.type === 'rapidFire' ? '#ffdd44' : '#44ddff');
            grad.addColorStop(1, p.type === 'rapidFire' ? '#ff8800' : '#0088ff');
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(p.x, py, p.r, 0, Math.PI * 2); ctx.fill();

            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(p.x, py, p.r, 0, Math.PI * 2); ctx.stroke();
            ctx.shadowBlur = 0;

            // Icon
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 16px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = '#000';
            ctx.shadowBlur = 3;
            ctx.fillText(p.type === 'rapidFire' ? 'RF' : 'SB', p.x, py);
            ctx.shadowBlur = 0;
        });

        // draw zombies with 3D effect
        zombies.forEach(z => {
            // Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
            ctx.beginPath();
            ctx.ellipse(z.x + 2, z.y + 3, z.r * 0.8, z.r * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();

            // 3D depth layers
            for (let i = 3; i > 0; i--) {
                const offset = i * 1.5;
                const greenVal = 150 + (i * 30);
                ctx.fillStyle = `rgb(0, ${greenVal}, ${Math.floor(greenVal * 0.3)})`;
                ctx.beginPath();
                ctx.arc(z.x, z.y - offset, z.r - i * 1.5, 0, Math.PI * 2);
                ctx.fill();
            }

            // Main body
            const gradient = ctx.createRadialGradient(z.x, z.y - 4, z.r * 0.3, z.x, z.y - 4, z.r);
            gradient.addColorStop(0, '#44ff66');
            gradient.addColorStop(1, '#00cc33');
            ctx.fillStyle = gradient;
            ctx.beginPath(); ctx.arc(z.x, z.y - 4, z.r, 0, Math.PI * 2); ctx.fill();

            // draw zombie face image if available
            if (zombieFaceImg.complete && zombieFaceImg.width > 0) {
                ctx.save();
                ctx.beginPath(); ctx.arc(z.x, z.y - 4, z.r - 2, 0, Math.PI * 2); ctx.clip();
                const size = (z.r * 2) - 4;
                ctx.drawImage(zombieFaceImg, z.x - size / 2, z.y - 4 - size / 2, size, size);
                ctx.restore();
            } else {
                // fallback: eyes and mouth with 3D effect
                ctx.fillStyle = '#000';
                ctx.shadowColor = '#000';
                ctx.shadowBlur = 2;
                ctx.beginPath(); ctx.arc(z.x - 8, z.y - 12, 5, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(z.x + 8, z.y - 12, 5, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#000';
                ctx.fillRect(z.x - 10, z.y + 2, 20, 4);
                ctx.shadowBlur = 0;
            }

            // zombie outline with red glow
            ctx.shadowColor = '#ff0000';
            ctx.shadowBlur = 6;
            ctx.strokeStyle = '#ff0000';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(z.x, z.y - 4, z.r, 0, Math.PI * 2); ctx.stroke();
            ctx.shadowBlur = 0;
        });

        // HUD: Top-left info
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(10, 10, 280, 140);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`Level ${currentLevel} - Wave ${currentWave}/${LEVEL_REQUIREMENTS[currentLevel].waves}`, 20, 35);
        ctx.font = '20px Arial';
        ctx.fillText(`Score: ${score}`, 20, 65);
        ctx.fillText(`Time: ${timeSurvived}s`, 20, 90);
        ctx.fillText(`Zombies: ${zombies.length + waveZombiesRemaining}`, 20, 115);

        // Health hearts
        ctx.fillText('HP:', 20, 140);
        for (let i = 0; i < player.maxHp; i++) {
            ctx.fillStyle = i < player.hp ? '#ff0000' : '#555';
            ctx.font = 'bold 24px Arial';
            ctx.fillText('♥', 65 + i * 30, 140);
        }

        // Active power-ups
        let pyOffset = 170;
        if (rapidFireActive) {
            ctx.fillStyle = 'rgba(255,170,0,0.8)';
            ctx.fillRect(10, pyOffset, 200, 30);
            ctx.fillStyle = '#fff';
            ctx.font = '18px Arial';
            ctx.fillText(`Rapid Fire: ${Math.ceil(powerUpTimers.rapidFire / 1000)}s`, 20, pyOffset + 20);
            pyOffset += 35;
        }
        if (speedBoostActive) {
            ctx.fillStyle = 'rgba(0,170,255,0.8)';
            ctx.fillRect(10, pyOffset, 200, 30);
            ctx.fillStyle = '#fff';
            ctx.font = '18px Arial';
            ctx.fillText(`Speed Boost: ${Math.ceil(powerUpTimers.speedBoost / 1000)}s`, 20, pyOffset + 20);
        }

        // Wave pause message
        if (wavePaused && !levelComplete) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, H / 2 - 60, W, 120);
            ctx.fillStyle = '#00ff44';
            ctx.font = 'bold 48px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(`Wave ${currentWave - 1} Complete!`, W / 2, H / 2 - 20);
            ctx.fillStyle = '#fff';
            ctx.font = '28px Arial';
            ctx.fillText('Next wave in 3 seconds...', W / 2, H / 2 + 30);
        }

        // level complete overlay
        if (levelComplete) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#00ff44';
            ctx.font = 'bold 60px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            if (currentLevel < 3) {
                ctx.fillText(`LEVEL ${currentLevel} COMPLETE!`, W / 2, H / 2 - 60);
                ctx.fillStyle = '#fff';
                ctx.font = '28px Arial';
                ctx.fillText(`Score: ${score}`, W / 2, H / 2 - 10);
                ctx.fillText(`Time: ${timeSurvived}s`, W / 2, H / 2 + 20);
                ctx.font = '24px Arial';
                ctx.fillText('Click to continue to next level', W / 2, H / 2 + 70);
            } else {
                ctx.fillText('YOU WIN!', W / 2, H / 2 - 60);
                ctx.fillStyle = '#fff';
                ctx.font = '32px Arial';
                ctx.fillText('All levels completed!', W / 2, H / 2 - 10);
                ctx.font = '28px Arial';
                ctx.fillText(`Final Score: ${score}`, W / 2, H / 2 + 25);
                ctx.fillText(`Time: ${timeSurvived}s`, W / 2, H / 2 + 60);
                ctx.font = '24px Arial';
                ctx.fillText('Click to restart from Level 1', W / 2, H / 2 + 100);
            }
        }

        // pause overlay
        if (paused) {
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#ffea00';
            ctx.font = 'bold 60px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('PAUSED', W / 2, H / 2);
            ctx.fillStyle = '#fff';
            ctx.font = '24px Arial';
            ctx.fillText('Press P or click Resume to continue', W / 2, H / 2 + 50);
        }

        // game over overlay
        if (gameOver) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = '#e03';
            ctx.font = 'bold 72px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('GAME OVER', W / 2, H / 2 - 40);
            ctx.fillStyle = '#fff';
            ctx.font = '32px Arial';
            ctx.fillText('The boy has died!', W / 2, H / 2 + 20);
            ctx.font = '24px Arial';
            ctx.fillText('Click to restart', W / 2, H / 2 + 70);
        }
    }

    function loop() { update(); draw(); requestAnimationFrame(loop); }
    requestAnimationFrame(loop);

    // initial spawn a few
    for (let i = 0; i < 3; i++) spawnZombie();

    // expose some debug controls (optional)
    window.__game = { bullets, zombies };
})();
