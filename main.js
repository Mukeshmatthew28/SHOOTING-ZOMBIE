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

    // Player (stationary center, rotates to aim)
    const player = { x: W / 2, y: H / 2, angle: 0, radius: 30 };
    let gameOver = false;
    let paused = false;

    // Load player image
    const playerImg = new Image();
    playerImg.src = 'player.png';

    // Load zombie face image
    const zombieFaceImg = new Image();
    zombieFaceImg.src = 'zombie.png';

    // Input
    const mouse = { x: player.x, y: player.y, down: false };
    canvas.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
    canvas.addEventListener('mousedown', e => {
        if (gameOver) {
            // restart game
            gameOver = false;
            bullets.length = 0;
            zombies.length = 0;
            spawnIntervalMs = 1200;
            clearInterval(spawnTimer);
            spawnTimer = setInterval(spawnZombie, spawnIntervalMs);
            for (let i = 0; i < 3; i++) spawnZombie();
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
    function startFiring() { if (fireInterval || gameOver || paused) return; fireInterval = setInterval(createBullet, 100); }
    function stopFiring() { if (fireInterval) { clearInterval(fireInterval); fireInterval = null; } }
    function createBullet() {
        const angle = player.angle;
        const bx = player.x + Math.cos(angle) * (player.radius + 8);
        const by = player.y + Math.sin(angle) * (player.radius + 8);
        bullets.push({ x: bx, y: by, dx: Math.cos(angle) * BULLET_SPEED, dy: Math.sin(angle) * BULLET_SPEED, r: 4 });
    }

    // Zombies
    const zombies = [];
    let spawnIntervalMs = 1200;
    let spawnTimer = setInterval(spawnZombie, spawnIntervalMs);
    function spawnZombie() {
        if (gameOver || paused) return;
        const edge = Math.floor(Math.random() * 4);
        let x = 0, y = 0;
        if (edge === 0) { x = Math.random() * W; y = -40; }
        if (edge === 1) { x = Math.random() * W; y = H + 40; }
        if (edge === 2) { x = -40; y = Math.random() * H; }
        if (edge === 3) { x = W + 40; y = Math.random() * H; }
        const speed = 0.8 + Math.random() * 0.9;
        const angle = Math.atan2(player.y - y, player.x - x);
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        zombies.push({ x, y, vx, vy, r: 35 });
        // increase difficulty slowly
        if (spawnIntervalMs > 400) { spawnIntervalMs = Math.max(400, spawnIntervalMs - 10); clearInterval(spawnTimer); spawnTimer = setInterval(spawnZombie, spawnIntervalMs); }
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
    });

    // Update & draw loop
    function update() {
        if (paused) return;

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
                    zombies.splice(zi, 1);
                    break;
                }
            }
            // collision with player
            if (!gameOver) {
                const pdx = z.x - player.x;
                const pdy = z.y - player.y;
                if (pdx * pdx + pdy * pdy < (z.r + player.radius) * (z.r + player.radius)) {
                    gameOver = true;
                    stopFiring();
                    clearInterval(spawnTimer);
                }
            }
        }
    }

    function draw() {
        // Fill background
        ctx.fillStyle = '#3a5f5a';
        ctx.fillRect(0, 0, W, H);

        // Draw a grid for visibility
        ctx.strokeStyle = '#4a6f6a';
        ctx.lineWidth = 1;
        for (let i = 0; i < W; i += 50) {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke();
        }
        for (let j = 0; j < H; j += 50) {
            ctx.beginPath(); ctx.moveTo(0, j); ctx.lineTo(W, j); ctx.stroke();
        }

        // draw player
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);

        // draw player image (face)
        if (playerImg.complete && playerImg.width > 0) {
            const size = player.radius * 2;
            ctx.drawImage(playerImg, -size / 2, -size / 2, size, size);
        } else {
            // fallback circle while image loads
            ctx.fillStyle = '#4488ff';
            ctx.beginPath(); ctx.arc(0, 0, player.radius, 0, Math.PI * 2); ctx.fill();
        }

        // player outline
        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, player.radius, 0, Math.PI * 2); ctx.stroke();

        // player gun (bigger and more visible)
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, -8, player.radius + 25, 16);
        ctx.restore();

        // draw bullets
        ctx.fillStyle = '#ffea70';
        bullets.forEach(b => { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); });

        // draw zombies
        zombies.forEach(z => {
            // body
            ctx.fillStyle = '#00ff44';
            ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();

            // draw zombie face image if available
            if (zombieFaceImg.complete && zombieFaceImg.width > 0) {
                ctx.save();
                ctx.beginPath(); ctx.arc(z.x, z.y, z.r - 2, 0, Math.PI * 2); ctx.clip();
                const size = (z.r * 2) - 4;
                ctx.drawImage(zombieFaceImg, z.x - size / 2, z.y - size / 2, size, size);
                ctx.restore();
            } else {
                // fallback: eyes and mouth
                ctx.fillStyle = '#000';
                ctx.beginPath(); ctx.arc(z.x - 8, z.y - 8, 4, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(z.x + 8, z.y - 8, 4, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#000';
                ctx.fillRect(z.x - 8, z.y + 6, 16, 3);
            }
            // zombie outline
            ctx.strokeStyle = '#ff0000';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.stroke();
        });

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
