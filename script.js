const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 1024;
canvas.height = 576;

const container = document.getElementById('game-container');
const p1HealthEl = document.getElementById('p1-health');
const p2HealthEl = document.getElementById('p2-health');
const gameOverScreen = document.getElementById('game-over-screen');
const winnerText = document.getElementById('winner-text');
const restartBtn = document.getElementById('restart-btn');

let keys = {};
window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);

let time = 0;

class Player {
    constructor(x, y, color, isP1) {
        this.x = x;
        this.y = y; // y represents the feet of the player
        this.color = color;
        this.isP1 = isP1;
        this.speed = 4;
        this.health = 100;
        this.shootCooldown = 0;
        this.walkTime = 0;
        this.hatBob = 0;
        this.legAngle = 0;
        this.recoil = 0;
        this.aimAngle = 0;
    }

    update() {
        // Continuous aiming arc up and down
        this.aimAngle = Math.sin(time * 0.05 + (this.isP1 ? 0 : Math.PI)) * 0.5;
        if (this.health <= 0) return;

        let moved = false;
        if (this.isP1) {
            if (keys['KeyW']) { this.y -= this.speed; moved = true; }
            if (keys['KeyS']) { this.y += this.speed; moved = true; }
        } else {
            if (keys['ArrowUp']) { this.y -= this.speed; moved = true; }
            if (keys['ArrowDown']) { this.y += this.speed; moved = true; }
        }

        // Clamp to path (perspective pseudo-3D)
        if (this.y < 410) this.y = 410; 
        if (this.y > canvas.height - 10) this.y = canvas.height - 10;

        // Walk animation cycle
        if (moved) {
            this.walkTime += 0.3;
            this.hatBob = Math.abs(Math.sin(this.walkTime)) * 4;
            this.legAngle = Math.sin(this.walkTime) * 0.5;
        } else {
            this.walkTime = 0;
            this.hatBob = 0;
            this.legAngle = 0;
        }

        if (this.shootCooldown > 0) this.shootCooldown--;
        if (this.recoil > 0) this.recoil -= 0.1;

        if (this.isP1 && keys['KeyD'] && this.shootCooldown <= 0) {
            this.shoot();
        }
        if (!this.isP1 && keys['ArrowLeft'] && this.shootCooldown <= 0) {
            this.shoot();
        }
    }

    shoot() {
        this.shootCooldown = 35;
        this.recoil = 1.0; 
        const gunLength = 45;
        const dir = this.isP1 ? 1 : -1;
        
        // Calculate aiming velocity
        const speed = 25;
        const bulletVx = Math.cos(this.aimAngle) * speed * dir;
        const bulletVy = Math.sin(this.aimAngle) * speed;
        
        // Calculate exact gun tip position based on angle
        const shoulderY = this.y - 55;
        const bulletX = this.x + Math.cos(this.aimAngle) * gunLength * dir;
        const bulletY = shoulderY + Math.sin(this.aimAngle) * gunLength;
        
        bullets.push(new Bullet(bulletX, bulletY, bulletVx, bulletVy));
        particles.push(new MuzzleFlash(bulletX, bulletY));

        for(let i=0; i<15; i++) {
            particles.push(new Particle(bulletX, bulletY, (Math.random()-0.5)*4 + 5*dir, (Math.random()-0.5)*4 - 1, 'smoke'));
        }
        for(let i=0; i<8; i++) {
            particles.push(new Particle(bulletX, bulletY, (Math.random()-0.5)*10 + 8*dir, (Math.random()-0.5)*10 - 2, 'spark'));
        }
    }

    draw() {
        // Draw Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y, 25, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        if (this.health <= 0) {
            // Draw dead
            ctx.save();
            ctx.translate(this.x, this.y - 10);
            ctx.rotate(this.isP1 ? -Math.PI / 2 + 0.2 : Math.PI / 2 - 0.2);
            this.drawAvatar(0, 0, this.isP1 ? 1 : -1);
            ctx.restore();
            return;
        }
        
        ctx.save();
        ctx.translate(this.x, this.y);
        this.drawAvatar(0, 0, this.isP1 ? 1 : -1);
        ctx.restore();
    }

    drawAvatar(cx, cy, dir) {
        // Legs
        ctx.strokeStyle = '#2d1b11';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        
        // Left leg
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 30);
        ctx.lineTo(cx - 6 + Math.sin(this.legAngle)*12*dir, cy - 5);
        ctx.stroke();

        // Right leg
        ctx.beginPath();
        ctx.moveTo(cx + 6, cy - 30);
        ctx.lineTo(cx + 6 - Math.sin(this.legAngle)*12*dir, cy - 5);
        ctx.stroke();

        // Body bobbing Y offset
        let bY = cy - 40 + this.hatBob;

        // Poncho Base
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(cx - 15, bY - 20); 
        ctx.lineTo(cx + 15, bY - 20);
        ctx.lineTo(cx + 24, bY + 16); 
        ctx.lineTo(cx - 24, bY + 16);
        ctx.fill();
        
        // Poncho patterns
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(cx - 16, bY + 5, 32, 4);
        ctx.fillRect(cx - 20, bY + 12, 40, 2);

        // Head and Neck
        ctx.fillStyle = '#ffb380';
        ctx.fillRect(cx - 6, bY - 28, 12, 10); // Neck
        ctx.beginPath();
        ctx.arc(cx, bY - 35, 14, 0, Math.PI*2); // Face
        ctx.fill();

        // Bandana
        ctx.fillStyle = '#cc0000';
        ctx.beginPath();
        ctx.moveTo(cx - 14, bY - 25);
        ctx.lineTo(cx + 14, bY - 25);
        ctx.lineTo(cx, bY - 8);
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(cx + 6*dir, bY - 40, 2.5, 0, Math.PI*2);
        ctx.fill();

        // Hat
        const hY = bY - 46;
        ctx.fillStyle = '#4a2c13';
        ctx.beginPath();
        ctx.ellipse(cx, hY + 5, 26, 6, 0, 0, Math.PI*2); // Brim
        ctx.fill();
        
        ctx.beginPath();
        ctx.moveTo(cx - 13, hY + 4); // Crown
        ctx.bezierCurveTo(cx - 11, hY - 18, cx + 11, hY - 18, cx + 13, hY + 4);
        ctx.fill();
        
        ctx.strokeStyle = '#221105'; // Hat band
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx - 13, hY + 2);
        ctx.bezierCurveTo(cx - 5, hY + 7, cx + 5, hY + 7, cx + 13, hY + 2);
        ctx.stroke();

        // Arm and Gun
        ctx.save();
        ctx.translate(cx, bY - 15); // Shoulder point
        
        // Apply continuous aiming and recoil
        let currentRot = (this.aimAngle * dir) + (this.recoil * -0.6 * dir);
        ctx.rotate(currentRot);

        // Arm
        ctx.strokeStyle = this.color; // Same as poncho
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(22*dir, 0);
        ctx.stroke();

        // Hand
        ctx.fillStyle = '#ffb380';
        ctx.beginPath();
        ctx.arc(24*dir, 0, 5, 0, Math.PI*2);
        ctx.fill();

        // Gun 
        ctx.fillStyle = '#666'; // barrel
        ctx.fillRect(16*dir, -5, 30*dir, 7); 
        ctx.fillStyle = '#222'; // grip
        ctx.fillRect(16*dir, 2, 7*dir, 12); 
        ctx.fillStyle = '#aaa'; // shine
        ctx.fillRect(16*dir, -5, 25*dir, 2);

        ctx.restore();
    }
}

class Bullet {
    constructor(x, y, vx, vy) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.width = 30;
        this.height = 5;
        this.active = true;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        
        particles.push(new Particle(this.x - (this.vx>0?15:-15), this.y, Math.random()*2-1, Math.random()*2-1, 'trail'));

        if (this.x < -100 || this.x > canvas.width + 100 || this.y < -100 || this.y > canvas.height + 100) {
            this.active = false;
        }

        let target = this.vx > 0 ? player2 : player1;
        if (this.active && target.health > 0) {
            let tx = target.x - 18;
            let tw = 36;
            let ty = target.y - 85;
            let th = 85;

            // Simplified point collision based on bullet center
            if (this.x > tx && this.x < tx + tw &&
                this.y > ty && this.y < ty + th) {
                    
                target.health -= 25; 
                if(target.health < 0) target.health = 0;
                this.active = false;
                
                updateHealthBars();
                checkGameOver();
                shakeScreen();

                for(let i=0; i<35; i++) {
                    particles.push(new Particle(this.x, this.y, (Math.random()-0.5)*16, (Math.random()-0.5)*16 - 4, 'blood'));
                }
            }
        }
    }

    draw() {
        ctx.save();
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ffaa00';
        
        // Translate and rotate bullet to match its aim angle
        ctx.translate(this.x, this.y);
        let angle = Math.atan2(this.vy, this.vx);
        ctx.rotate(angle);
        
        let grad = ctx.createLinearGradient(-this.width/2, 0, this.width/2, 0);
        grad.addColorStop(0, 'rgba(255, 50, 0, 0)');
        grad.addColorStop(1, '#ffffff');
        
        ctx.fillStyle = grad;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(-this.width/2, -this.height/2, this.width, this.height, 3);
        } else {
            ctx.fillRect(-this.width/2, -this.height/2, this.width, this.height);
        }
        ctx.fill();
        ctx.restore();
    }
}

class MuzzleFlash {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.life = 1.0;
    }
    update() {
        this.life -= 0.15;
    }
    draw() {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.translate(this.x, this.y);
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ff9900';
        ctx.beginPath();
        for(let i=0; i<8; i++) {
            ctx.rotate(Math.PI / 4);
            ctx.lineTo(0, -18);
            ctx.lineTo(5, -5);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI*2);
        ctx.fill();
        ctx.restore();
    }
}

class Particle {
    constructor(x, y, vx, vy, type) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.type = type; 
        this.life = 1.0;
        this.decay = 0.02 + Math.random() * 0.03;
        this.size = Math.random() * 4 + 2;
        
        if (type === 'blood') {
            this.decay = 0.015;
            this.size = Math.random() * 6 + 3;
        } else if (type === 'trail') {
            this.decay = 0.1;
            this.size = Math.random() * 4 + 1;
        } else if (type === 'dust') {
            this.decay = 0.004;
            this.size = Math.random() * 2 + 1;
        }
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        
        if (this.type === 'blood') {
            this.vy += 0.6; // gravity
            if (this.y > canvas.height - 10) {
                this.y = canvas.height - 10;
                this.vy *= -0.3; 
                this.vx *= 0.6; 
            }
        } else if (this.type === 'smoke' || this.type === 'dust') {
            this.vy -= 0.03; 
            this.vx *= 0.98; 
        }

        this.life -= this.decay;
    }

    draw() {
        if (this.life <= 0) return;
        ctx.save();
        ctx.globalAlpha = this.life;
        
        if (this.type === 'smoke') { ctx.fillStyle = '#aaa'; }
        else if (this.type === 'spark') {
            ctx.fillStyle = '#ffff00';
            ctx.shadowBlur = 12;
            ctx.shadowColor = '#ff8800';
        }
        else if (this.type === 'blood') { ctx.fillStyle = '#a60000'; }
        else if (this.type === 'trail') {
            ctx.fillStyle = '#ff7e5f';
            ctx.shadowBlur = 8;
            ctx.shadowColor = '#ff2200';
        }
        else if (this.type === 'dust') { ctx.fillStyle = '#d2b48c'; }

        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * this.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class Cactus {
    constructor(x, y, scale) {
        this.x = x;
        this.y = y;
        this.scale = scale;
    }
    
    draw() {
        // Shadow on ground
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y, 45 * this.scale, 12 * this.scale, 0, 0, Math.PI * 2);
        ctx.fill();

        let w = 22 * this.scale;
        let h = 100 * this.scale;
        
        ctx.save();
        ctx.translate(this.x, this.y);

        const drawSegment = (sx, sy, sw, sh) => {
            let grad = ctx.createLinearGradient(sx - sw/2, 0, sx + sw/2, 0);
            grad.addColorStop(0, '#0c2610');
            grad.addColorStop(0.7, '#24522c');
            grad.addColorStop(1, '#3b8247');
            
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(sx, sy, sw/2, 0, Math.PI);
            ctx.arc(sx, sy - sh, sw/2, Math.PI, 0);
            ctx.closePath();
            ctx.fill();

            // Ribs
            ctx.strokeStyle = '#051206';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx, sy - sh);
            ctx.stroke();
            
            // Prickles
            ctx.fillStyle = '#ffeedd';
            for(let i=0; i<sh/15; i++) {
                ctx.fillRect(sx - sw/2 - 2, sy - 10 - i*15, 3, 1);
                ctx.fillRect(sx + sw/2 - 1, sy - 15 - i*15, 3, 1);
            }
        };

        drawSegment(0, 0, w, h); // Main trunk
        drawSegment(-w*1.5, -h*0.5, w*2.5, w*0.9); // Left arm horiz
        drawSegment(-w*1.5, -h*0.5+w/2, w*0.9, h*0.45); // Left arm vert
        drawSegment(w*1.2, -h*0.35, w*2.5, w*0.9); // Right arm horiz
        drawSegment(w*2.1, -h*0.35+w/2, w*0.9, h*0.35); // Right arm vert

        ctx.restore();
    }
}

let player1, player2;
let bullets = [];
let particles = [];
let cactuses = [];
let gameActive = false;

function init() {
    player1 = new Player(150, 480, '#990000', true);
    player2 = new Player(canvas.width - 150, 480, '#004499', false);
    bullets = [];
    particles = [];
    
    cactuses = [];
    for(let i=0; i<7; i++) {
        cactuses.push(new Cactus(100 + Math.random() * 800, 390 + Math.random() * 60, 0.4 + Math.random()*0.5));
    }
    cactuses.sort((a,b) => a.y - b.y);

    gameActive = true;
    gameOverScreen.classList.add('hidden');
    updateHealthBars();
    keys = {};
}

function updateHealthBars() {
    p1HealthEl.style.width = player1.health + '%';
    p2HealthEl.style.width = player2.health + '%';
}

function checkGameOver() {
    if (player1.health <= 0 || player2.health <= 0) {
        setTimeout(() => {
            gameActive = false;
            gameOverScreen.classList.remove('hidden');
            if (player1.health <= 0 && player2.health <= 0) {
                winnerText.innerText = "It's a Draw!";
                winnerText.style.color = '#fff';
            } else if (player1.health <= 0) {
                winnerText.innerText = "Player 2 Wins!";
                winnerText.style.color = '#3399ff';
            } else {
                winnerText.innerText = "Player 1 Wins!";
                winnerText.style.color = '#ff4d4d';
            }
        }, 1000); // 1 second dramatic pause
    }
}

function shakeScreen() {
    container.classList.remove('shake');
    void container.offsetWidth; // trigger reflow
    container.classList.add('shake');
}

function drawBackground() {
    // 1. Sky Gradient
    let skyGrad = ctx.createLinearGradient(0, 0, 0, 400);
    skyGrad.addColorStop(0, '#150624'); 
    skyGrad.addColorStop(0.4, '#5e1521'); 
    skyGrad.addColorStop(0.8, '#d44933'); 
    skyGrad.addColorStop(1, '#ffc65c'); 
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Stars
    ctx.fillStyle = '#fff';
    for(let i=0; i<35; i++) {
        let sc = (Math.sin(time*0.05 + i) + 1) / 2; 
        ctx.globalAlpha = sc * 0.9;
        let sx = (i * 97) % canvas.width;
        let sy = (i * 31) % 250;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5, 0, Math.PI*2);
        ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // 3. Glowing Sun
    let sunCenterX = canvas.width / 2;
    let sunCenterY = 280;
    
    ctx.save();
    ctx.translate(sunCenterX, sunCenterY);
    ctx.rotate(time * 0.002);
    ctx.fillStyle = 'rgba(255, 200, 100, 0.06)';
    for(let i=0; i<16; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(800, -80);
        ctx.lineTo(800, 80);
        ctx.fill();
        ctx.rotate(Math.PI * 2 / 16);
    }
    ctx.restore();

    let sunGrad = ctx.createRadialGradient(sunCenterX, sunCenterY, 0, sunCenterX, sunCenterY, 180);
    sunGrad.addColorStop(0, '#fff4d4');
    sunGrad.addColorStop(0.3, '#ffcc52');
    sunGrad.addColorStop(0.6, 'rgba(255, 100, 0, 0.5)');
    sunGrad.addColorStop(1, 'rgba(255, 100, 0, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunCenterX, sunCenterY, 180, 0, Math.PI*2);
    ctx.fill();

    // 4. Distant Mountains (Parallax layer 1)
    ctx.fillStyle = '#30101c';
    ctx.beginPath();
    ctx.moveTo(0, 380);
    ctx.lineTo(150, 180);
    ctx.lineTo(380, 390);
    ctx.lineTo(650, 150);
    ctx.lineTo(880, 390);
    ctx.lineTo(1024, 260);
    ctx.lineTo(1024, 420);
    ctx.lineTo(0, 420);
    ctx.fill();

    // 5. Closer Mountains (Parallax layer 2)
    ctx.fillStyle = '#1e050a';
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.lineTo(280, 240);
    ctx.lineTo(520, 430);
    ctx.lineTo(760, 220);
    ctx.lineTo(1024, 440);
    ctx.lineTo(1024, 460);
    ctx.lineTo(0, 460);
    ctx.fill();

    // Fog gradient bridging ground
    let fog = ctx.createLinearGradient(0, 340, 0, 420);
    fog.addColorStop(0, 'rgba(255, 120, 30, 0.5)');
    fog.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 340, canvas.width, 100);

    // 6. Ground Area
    ctx.fillStyle = '#261109'; 
    ctx.fillRect(0, 390, canvas.width, canvas.height - 390);
    
    // 7. Ground details (ambient lines)
    ctx.fillStyle = '#36180c';
    for(let i=0; i<16; i++) {
        let dy = 400 + i*13;
        ctx.fillRect(0, dy, canvas.width, 2.5);
    }

    cactuses.forEach(c => c.draw());
}

function gameLoop() {
    time++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawBackground();

    // Spawn ambient atmosphere dust
    if(Math.random() < 0.4) {
        particles.push(new Particle(canvas.width, 390 + Math.random() * (canvas.height-390), -Math.random() * 3 - 1, 0, 'dust'));
    }

    if (gameActive) {
        player1.update();
        player2.update();
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].update();
        bullets[i].draw();
        if (!bullets[i].active) {
            bullets.splice(i, 1);
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].draw();
        if (particles[i].life <= 0) {
            particles.splice(i, 1);
        }
    }

    // Y-sort drawing to simulate 3D depth
    if(player1.y < player2.y) {
        player1.draw();
        player2.draw();
    } else {
        player2.draw();
        player1.draw();
    }

    // CRT Vignette Overlay natively rendered onto canvas edges
    let vig = ctx.createRadialGradient(canvas.width/2, canvas.height/2, 250, canvas.width/2, canvas.height/2, canvas.width/1.1);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.65)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    requestAnimationFrame(gameLoop);
}

restartBtn.addEventListener('click', init);

init();
gameLoop();
