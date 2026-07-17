export class ParticleSystem {
    constructor() {
        this.containers = {
            forge: document.getElementById('forge-particles'),
            steam: document.getElementById('steam-particles'),
            dust: document.getElementById('dust-particles')
        };
        
        this.lastSpawn = {
            spark: 0,
            smoke: 0,
            dust: 0
        };
    }

    update(currentTime) {
        // Spawn sparks
        if (currentTime - this.lastSpawn.spark > 100) {
            this.spawnSpark();
            this.lastSpawn.spark = currentTime;
        }

        // Spawn smoke
        if (currentTime - this.lastSpawn.smoke > 300) {
            this.spawnSmoke();
            this.lastSpawn.smoke = currentTime;
        }
        
        // Spawn steam
        if (currentTime - (this.lastSpawn.steam || 0) > 800) {
            this.spawnSteam();
            this.lastSpawn.steam = currentTime;
        }

        // Spawn dust ambient
        if (currentTime - this.lastSpawn.dust > 500) {
            this.spawnDust();
            this.lastSpawn.dust = currentTime;
        }
    }

    spawnSteam() {
        if (!this.containers.steam) return;
        
        const steam = document.createElement('div');
        steam.classList.add('particle-smoke');
        steam.style.background = 'rgba(255, 255, 255, 0.1)';
        steam.style.width = '30px';
        steam.style.height = '30px';
        
        const startX = 20 + (Math.random() * 40);
        
        steam.style.left = `${startX}px`;
        steam.style.bottom = `100px`;
        
        this.containers.steam.appendChild(steam);
        
        const duration = 2 + Math.random() * 2;
        
        const animation = steam.animate([
            { transform: 'translate(0, 0) scale(0.5)', opacity: 0 },
            { transform: `translate(${-10 + Math.random()*20}px, -40px) scale(1.5)`, opacity: 0.5, offset: 0.5 },
            { transform: `translate(${-20 + Math.random()*40}px, -80px) scale(3)`, opacity: 0 }
        ], {
            duration: duration * 1000,
            easing: 'linear'
        });
        
        animation.onfinish = () => steam.remove();
    }

    spawnGoldSpark() {
        if (!this.containers.forge) return;
        const spark = document.createElement('div');
        spark.classList.add('particle-spark');
        spark.style.background = '#fbbf24';
        spark.style.boxShadow = '0 0 10px #fbbf24, 0 0 20px #fbbf24';
        
        const startX = 50 + (Math.random() * 60);
        const startY = 80;
        const angle = -Math.PI / 2 + (Math.random() * 0.8 - 0.4);
        const velocity = 80 + Math.random() * 150;
        const duration = 1 + Math.random() * 2;
        
        spark.style.left = `${startX}px`;
        spark.style.bottom = `${startY}px`;
        
        this.containers.forge.appendChild(spark);
        
        const animation = spark.animate([
            { transform: 'translate(0, 0) scale(1.5)', opacity: 1 },
            { transform: `translate(${Math.cos(angle) * velocity}px, ${Math.sin(angle) * velocity - 100}px) scale(0)`, opacity: 0 }
        ], {
            duration: duration * 1000,
            easing: 'cubic-bezier(0.25, 1, 0.5, 1)'
        });
        
        animation.onfinish = () => spark.remove();
    }

    spawnBlackSmoke() {
        if (!this.containers.forge) return;
        const smoke = document.createElement('div');
        smoke.classList.add('particle-smoke');
        smoke.style.background = 'rgba(20, 20, 20, 0.9)';
        
        const startX = 60 + (Math.random() * 40);
        smoke.style.left = `${startX}px`;
        smoke.style.bottom = `120px`;
        
        this.containers.forge.appendChild(smoke);
        
        const duration = 2 + Math.random() * 2;
        
        const animation = smoke.animate([
            { transform: 'translate(0, 0) scale(1)', opacity: 0.8 },
            { transform: `translate(${-30 + Math.random()*60}px, -250px) scale(3)`, opacity: 0 }
        ], {
            duration: duration * 1000,
            easing: 'ease-in'
        });
        
        animation.onfinish = () => smoke.remove();
    }

    spawnGraySmoke() {
        if (!this.containers.forge) return;
        const smoke = document.createElement('div');
        smoke.classList.add('particle-smoke');
        smoke.style.background = 'rgba(150, 150, 150, 0.4)';
        
        const startX = 60 + (Math.random() * 40);
        smoke.style.left = `${startX}px`;
        smoke.style.bottom = `120px`;
        
        this.containers.forge.appendChild(smoke);
        
        const duration = 3 + Math.random() * 2;
        
        const animation = smoke.animate([
            { transform: 'translate(0, 0) scale(0.5)', opacity: 0.5 },
            { transform: `translate(${-20 + Math.random()*40}px, -150px) scale(2)`, opacity: 0 }
        ], {
            duration: duration * 1000,
            easing: 'ease-out'
        });
        
        animation.onfinish = () => smoke.remove();
    }

    spawnSpark() {
        if (!this.containers.forge) return;
        
        const spark = document.createElement('div');
        spark.classList.add('particle-spark');
        
        // Posição inicial (Boca da fornalha)
        const startX = 50 + (Math.random() * 60); // 50 a 110px
        const startY = 80;
        
        // Direção e física
        const angle = -Math.PI / 2 + (Math.random() * 0.5 - 0.25); // Pra cima, com cone
        const velocity = 50 + Math.random() * 100;
        const duration = 1 + Math.random() * 1.5;
        
        spark.style.left = `${startX}px`;
        spark.style.bottom = `${startY}px`;
        
        this.containers.forge.appendChild(spark);
        
        // Animação usando Web Animations API
        const animation = spark.animate([
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${Math.cos(angle) * velocity}px, ${Math.sin(angle) * velocity - 150}px) scale(0)`, opacity: 0 }
        ], {
            duration: duration * 1000,
            easing: 'cubic-bezier(0.25, 1, 0.5, 1)'
        });
        
        animation.onfinish = () => spark.remove();
    }

    spawnSmoke() {
        if (!this.containers.forge) return;
        
        const smoke = document.createElement('div');
        smoke.classList.add('particle-smoke');
        
        const startX = 60 + (Math.random() * 40);
        
        smoke.style.left = `${startX}px`;
        smoke.style.bottom = `120px`;
        
        this.containers.forge.appendChild(smoke);
        
        const duration = 3 + Math.random() * 2;
        
        const animation = smoke.animate([
            { transform: 'translate(0, 0) scale(0.5)', opacity: 0.5 },
            { transform: `translate(${-20 + Math.random()*40}px, -200px) scale(2)`, opacity: 0 }
        ], {
            duration: duration * 1000,
            easing: 'linear'
        });
        
        animation.onfinish = () => smoke.remove();
    }

    spawnDust() {
        if (!this.containers.dust) return;
        
        const dust = document.createElement('div');
        dust.classList.add('particle-dust');
        
        // Spawnear aleatoriamente na tela
        const startX = Math.random() * window.innerWidth;
        const startY = Math.random() * window.innerHeight;
        
        dust.style.left = `${startX}px`;
        dust.style.top = `${startY}px`;
        
        this.containers.dust.appendChild(dust);
        
        const duration = 5 + Math.random() * 5;
        
        const animation = dust.animate([
            { transform: 'translate(0, 0)', opacity: 0 },
            { transform: 'translate(10px, -10px)', opacity: 0.8, offset: 0.5 },
            { transform: `translate(${20 + Math.random()*20}px, ${-20 - Math.random()*20}px)`, opacity: 0 }
        ], {
            duration: duration * 1000,
            easing: 'ease-in-out'
        });
        
        animation.onfinish = () => dust.remove();
    }
}
