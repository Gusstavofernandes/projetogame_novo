export class HammeringMinigame {
    constructor(eventManager, stateManager, particleSystem, fsm) {
        this.events = eventManager;
        this.state = stateManager;
        this.globalParticles = particleSystem;
        this.fsm = fsm;

        // Elementos DOM principais
        this.scene = document.getElementById('scene');
        this.panelAnvil = document.getElementById('panel-anvil');
        this.stationAnvil = document.getElementById('station-anvil');

        // Estado do Minigame
        this.isActive = false;
        this.strikesLeft = 7;
        this.successCount = 0;
        this.currentStep = 0; // De 0 a 6
        this.isSwinging = false;

        // Posições do martelo para interpolação (suavidade e peso)
        this.hammerX = window.innerWidth / 2;
        this.hammerY = window.innerHeight / 2;
        this.targetX = window.innerWidth / 2;
        this.targetY = window.innerHeight / 2;
        this.hammerRot = 0;
        this.swingYOffset = 0;
        this.swingXOffset = 0;
        this.swingRotOffset = 0;
        this.swingStartTime = 0;

        // Definição dos 7 pontos brilhantes (hotspots) ao longo da espada horizontal (hilt-to-tip)
        // Valores representam porcentagem (X, Y) na div da espada
        this.steps = [
            { id: 1, xPct: 22, yPct: 50 }, // Base (perto do punho)
            { id: 2, xPct: 33, yPct: 50 },
            { id: 3, xPct: 44, yPct: 50 },
            { id: 4, xPct: 55, yPct: 50 }, // Centro da lâmina
            { id: 5, xPct: 66, yPct: 50 },
            { id: 6, xPct: 77, yPct: 50 },
            { id: 7, xPct: 88, yPct: 50 }  // Ponta
        ];

        this.bindEvents();
    }

    bindEvents() {
        this.events.on('FSM_STATE_CHANGED', ({ current }) => {
            if (current === 'FORGING') {
                this.startMinigame();
            } else if (this.isActive && current !== 'FORGING') {
                this.endMinigame(false);
            }
        });
    }

    startMinigame() {
        if (this.isActive) return;
        this.isActive = true;
        this.strikesLeft = 7;
        this.successCount = 0;
        this.currentStep = 0;
        this.isSwinging = false;

        console.log("Hammer Enabled");
        console.log("Forging Started");

        // Prepara o painel da bigorna para modo imersivo fullscreen
        if (this.panelAnvil) {
            this.panelAnvil.classList.add('immersive');
            this.panelAnvil.innerHTML = ''; // Limpa conteúdo original/menus padrão
        }

        // Aguarda 500ms para a câmera terminar o movimento e foca totalmente
        setTimeout(() => {
            if (!this.isActive) return;

            // Define o cursor do mouse original como invisível
            if (this.panelAnvil) {
                this.panelAnvil.style.cursor = 'none';
            }

            // Cria a espada horizontal e o martelo na tela
            this.setupGameElements();

            // Inicia o loop de renderização/movimento do martelo
            this.startLoop();

            // Adiciona escuta de cliques e movimentos
            this.setupInteractionListeners();

            // Validação estrita de integridade exigida
            try {
                const castingEnv = document.querySelector('.casting-environment');
                if (castingEnv) {
                    throw new Error("O molde ou cadinho (.casting-environment) ainda existe no DOM durante o estado FORGING!");
                }
                const interactiveSword = document.querySelector('.interactive-sword');
                if (!interactiveSword) {
                    throw new Error("A espada interativa (.interactive-sword) não foi criada sobre a bigorna!");
                }
                const customHammer = document.querySelector('.custom-hammer');
                if (!customHammer) {
                    throw new Error("O martelo (.custom-hammer) não foi criado!");
                }
                const activeHotspot = document.querySelector('.anvil-hotspot');
                if (!activeHotspot) {
                    throw new Error("O ponto brilhante (.anvil-hotspot) de martelagem não foi criado!");
                }
                console.log("[VAL] Todas as validações de integridade do DOM do estado FORGING passaram com sucesso!");
            } catch (err) {
                console.error("[FSM ERROR] Estado FORGING falhou na validação:", err.message);
                throw err;
            }
        }, 510);
    }

    setupGameElements() {
        if (!this.panelAnvil || !this.stationAnvil) return;

        // Usa a bigorna cinematográfica existente no DOM em vez de criar uma nova
        this.anvilEl = document.querySelector('#station-anvil .cinematic-anvil-container');
        
        // Ativa a animação de entrada na bigorna real da oficina
        if (this.anvilEl) {
            this.anvilEl.classList.remove('casting-fade-in');
            this.anvilEl.classList.add('minigame-entrance');
        }

        const topFace = this.anvilEl ? this.anvilEl.querySelector('.anvil-top-face-cinematic-new') : null;
        const faceRect = topFace ? topFace.getBoundingClientRect() : this.stationAnvil.getBoundingClientRect();
        
        const anvilCenterX = faceRect.left + faceRect.width / 2;
        
        // Posição centralizada no topo da bigorna para a espada
        const swordWidth = 320;
        const swordHeight = 60;
        const swordX = anvilCenterX - swordWidth / 2;
        
        // Posiciona a espada perfeitamente em cima da superfície metálica da bigorna
        const swordY = faceRect.top - (swordHeight / 2) + 5;

        if (this.anvilEl) {
            this.anvilSwordGlow = this.anvilEl.querySelector('.anvil-sword-heat-glow-reflection');
            this.anvilHeatShimmer = this.anvilEl.querySelector('.anvil-heat-shimmer-container');
            
            if (this.anvilSwordGlow) {
                this.anvilSwordGlow.style.opacity = '0.9'; // Começa bem quente
            }
            if (this.anvilHeatShimmer) {
                this.anvilHeatShimmer.style.opacity = '0.9'; // Começa bem quente
            }
        }

        // 1. Cria o contêiner da espada interativa
        this.swordEl = document.createElement('div');
        this.swordEl.className = 'interactive-sword sword-horizontal-shape minigame-entrance';
        this.swordEl.style.left = `${swordX}px`;
        this.swordEl.style.top = `${swordY}px`;

        // 2. Camada superaquecida brilhante
        this.swordHeat = document.createElement('div');
        this.swordHeat.className = 'sword-heat-overlay';
        this.swordEl.appendChild(this.swordHeat);

        // 3. Rebarba visual de espada bruta (grossa e imperfeita)
        this.swordRough = document.createElement('div');
        this.swordRough.className = 'sword-rough-edges';
        this.swordEl.appendChild(this.swordRough);

        this.panelAnvil.appendChild(this.swordEl);

        // 4. Cria o martelo medieval customizado (cursor visual de alta qualidade)
        this.hammerEl = document.createElement('div');
        this.hammerEl.className = 'custom-hammer custom-hammer-realistic';
        
        this.hammerEl.innerHTML = `
            <div class="hammer-container minigame-entrance">
                <!-- Placa de conexão de ferro -->
                <div class="hammer-connection-plate"></div>
                <!-- Cabeça Massiva do Martelo -->
                <div class="hammer-head-realistic">
                    <div class="head-top-bevel"></div>
                    <div class="head-bottom-bevel"></div>
                    <div class="head-body-metal">
                        <div class="metal-noise"></div>
                        <div class="metal-scratches"></div>
                        <div class="use-marks"></div>
                        <div class="burnt-corners"></div>
                        <div class="engraving-crossed-hammers">
                            <svg viewBox="0 0 64 64" fill="currentColor" style="width: 100%; height: 100%;">
                                <!-- Martelo Esquerdo -->
                                <g transform="rotate(-45 32 32)">
                                    <rect x="28" y="6" width="8" height="48" rx="2" fill="currentColor" />
                                    <rect x="18" y="8" width="28" height="12" rx="3" fill="currentColor" />
                                </g>
                                <!-- Martelo Direito -->
                                <g transform="rotate(45 32 32)">
                                    <rect x="28" y="6" width="8" height="48" rx="2" fill="currentColor" />
                                    <rect x="18" y="8" width="28" height="12" rx="3" fill="currentColor" />
                                </g>
                            </svg>
                        </div>
                        <div class="furnace-glint"></div>
                    </div>
                    <div class="head-front-cheek"></div>
                    <div class="head-back-cheek"></div>
                </div>
                <!-- Anéis metálicos do cabo -->
                <div class="hammer-collar-ring ring-1"></div>
                <div class="hammer-collar-ring ring-2"></div>
                <!-- Cabo de madeira com grip de couro -->
                <div class="hammer-handle-realistic">
                    <div class="wood-grain-texture"></div>
                    <div class="leather-grip-wrap">
                        <div class="grip-strap strap-1"></div>
                        <div class="grip-strap strap-2"></div>
                        <div class="grip-strap strap-3"></div>
                        <div class="grip-strap strap-4"></div>
                        <div class="grip-strap strap-5"></div>
                        <div class="leather-stitches"></div>
                    </div>
                    <div class="sweat-wear-layer"></div>
                </div>
                <!-- Base pommel metálico -->
                <div class="hammer-pommel-cap"></div>
            </div>
        `;
        
        this.panelAnvil.appendChild(this.hammerEl);

        // 5. Cria o Contador das 7 batidas (HUD)
        this.counterEl = document.createElement('div');
        this.counterEl.className = 'hammer-counter-hud minigame-entrance';
        this.counterEl.innerHTML = `
            <div class="hud-label">BATIDAS RESTANTES</div>
            <div class="hud-value">${this.strikesLeft}</div>
        `;
        this.panelAnvil.appendChild(this.counterEl);

        // Define posições iniciais
        this.hammerX = window.innerWidth / 2;
        this.hammerY = window.innerHeight / 2;
        this.targetX = window.innerWidth / 2;
        this.targetY = window.innerHeight / 2;
        this.hammerRot = 0;
        this.swingYOffset = 0;
        this.swingXOffset = 0;
        this.swingRotOffset = 0;

        // Ativa o primeiro hotspot
        this.spawnActiveHotspot();

        // Emite fumaça inicial subindo da espada
        this.startSmokeInterval();
    }

    spawnActiveHotspot() {
        // Remove hotspot antigo, se houver
        if (this.hotspotEl) {
            this.hotspotEl.remove();
        }

        if (this.currentStep >= 7) return;

        const step = this.steps[this.currentStep];
        
        // Cria elemento visual do hotspot
        this.hotspotEl = document.createElement('div');
        this.hotspotEl.className = 'anvil-hotspot minigame-entrance';
        this.hotspotEl.style.left = `${step.xPct}%`;
        this.hotspotEl.style.top = `${step.yPct}%`;

        if (this.swordEl) {
            this.swordEl.appendChild(this.hotspotEl);
        }
    }

    startLoop() {
        const update = () => {
            if (!this.isActive) return;

            // Interpolação linear (LERP) para simular o peso real do martelo (atraso suave e inércia)
            // 0.08 cria uma sensação perfeita de peso e inércia de vários quilos!
            this.hammerX += (this.targetX - this.hammerX) * 0.08;
            this.hammerY += (this.targetY - this.hammerY) * 0.08;

            // Rotação acompanhando a direção do movimento (inércia/ângulo de arraste)
            const dx = this.targetX - this.hammerX;
            let targetRot = dx * 0.06; // Pequena rotação acompanhando a direção do movimento
            targetRot = Math.max(-15, Math.min(15, targetRot)); // Limita a rotação máxima
            this.hammerRot += (targetRot - this.hammerRot) * 0.1;

            // Micro-balanço contínuo (idle sway) para o martelo nunca parecer morto/estático
            const time = Date.now();
            const idleX = Math.sin(time * 0.002) * 2;
            const idleY = Math.cos(time * 0.0015) * 2;
            const idleRot = Math.sin(time * 0.001) * 0.7;

            // Animação de swing baseada em física pura no JS
            if (this.isSwinging) {
                const elapsed = Date.now() - this.swingStartTime;
                const totalDur = 380; // Duração completa
                
                if (elapsed >= totalDur) {
                    this.isSwinging = false;
                    this.swingYOffset = 0;
                    this.swingXOffset = 0;
                    this.swingRotOffset = 0;
                } else {
                    // 1. Wind-up (subir e rotacionar para trás) [0ms - 150ms]
                    if (elapsed < 150) {
                        const p = elapsed / 150;
                        const ease = 1 - Math.pow(1 - p, 2); // Ease out quad
                        this.swingYOffset = -40 * ease;
                        this.swingXOffset = -15 * ease;
                        this.swingRotOffset = -25 * ease;
                    } 
                    // 2. Downswing (acelerar rapidamente para baixo atingindo o alvo) [150ms - 190ms]
                    else if (elapsed < 190) {
                        const p = (elapsed - 150) / 40;
                        const ease = p * p; // Ease in quad para batida violenta
                        this.swingYOffset = -40 + (46 * ease); // vai ligeiramente abaixo da espada para feeling de impacto
                        this.swingXOffset = -15 + (18 * ease);
                        this.swingRotOffset = -25 + (37 * ease); // inclina a cabeça do martelo na horizontal para a batida plana
                    }
                    // 3. Impacto e Recuo Vibracional (quique e oscilação rápida do metal) [190ms - 260ms]
                    else if (elapsed < 260) {
                        const p = (elapsed - 190) / 70;
                        const bounceAmp = 1 - p;
                        const bounceFreq = Math.sin(p * Math.PI * 3); // Oscilação rápida
                        this.swingYOffset = 6 - (16 * p); // Quica ligeiramente para cima
                        this.swingXOffset = 3 - (3 * p);
                        this.swingRotOffset = 12 - (18 * p) + (bounceFreq * 7 * bounceAmp);
                    }
                    // 4. Retorno Suave à Posição Inicial [260ms - 380ms]
                    else {
                        const p = (elapsed - 260) / 120;
                        const ease = p * (2 - p); // Ease out quad
                        this.swingYOffset = -10 * (1 - ease);
                        this.swingRotOffset = -6 * (1 - ease);
                    }
                }
            }

            if (this.hammerEl) {
                // Alinha o ponto de pegada do cabo (X=90px, Y=220px) exatamente à posição rastreada
                const posX = this.hammerX + this.swingXOffset + idleX;
                const posY = this.hammerY + this.swingYOffset + idleY;
                const finalRot = this.hammerRot + this.swingRotOffset + idleRot;
                
                // Força left/top a 0 para que o transform posicione o martelo de forma absoluta
                this.hammerEl.style.left = '0px';
                this.hammerEl.style.top = '0px';
                this.hammerEl.style.transform = `translate3d(${posX - 90}px, ${posY - 220}px, 0) rotate(${finalRot}deg)`;
            }

            requestAnimationFrame(update);
        };
        requestAnimationFrame(update);
    }

    setupInteractionListeners() {
        if (!this.panelAnvil) return;

        // Acompanha a movimentação do mouse
        this._onMouseMove = (e) => {
            this.targetX = e.clientX;
            this.targetY = e.clientY;
        };
        this.panelAnvil.addEventListener('mousemove', this._onMouseMove);

        // Lida com cliques do martelo
        this._onClick = (e) => {
            this.handleHammerClick(e);
        };
        this.panelAnvil.addEventListener('click', this._onClick);
    }

    handleHammerClick(e) {
        if (this.isSwinging || this.strikesLeft <= 0) return;
        this.isSwinging = true;

        // Consome uma batida
        this.strikesLeft--;

        // Atualiza o contador do HUD
        if (this.counterEl) {
            const valueEl = this.counterEl.querySelector('.hud-value');
            if (valueEl) {
                valueEl.textContent = this.strikesLeft;
                valueEl.classList.remove('pop-anim');
                void valueEl.offsetWidth; // Força reflow
                valueEl.classList.add('pop-anim');
            }
        }

        // Grava o timestamp de início para o render loop
        this.swingStartTime = Date.now();

        // O momento exato do impacto visual é de 150ms após o clique
        const hitX = e.clientX;
        const hitY = e.clientY;

        setTimeout(() => {
            if (!this.isActive) return;
            
            this.executeImpact(hitX, hitY);
        }, 150);

        // Aguarda a finalização completa para liberar o próximo clique ou completar
        setTimeout(() => {
            if (this.strikesLeft === 0) {
                this.handleMinigameCompletion();
            }
        }, 380);
    }

    executeImpact(hitX, hitY) {
        // Encontra o hotspot ativo atual para verificar acerto
        const activeStep = this.steps[this.currentStep];
        let isHit = false;

        if (activeStep && this.swordEl) {
            // Obtém as coordenadas reais em pixels do hotspot ativo na tela
            const swordRect = this.swordEl.getBoundingClientRect();
            const targetX = swordRect.left + (activeStep.xPct / 100) * swordRect.width;
            const targetY = swordRect.top + (activeStep.yPct / 100) * swordRect.height;

            // Calcula a distância do clique ao alvo
            const dx = hitX - targetX;
            const dy = hitY - targetY;
            const distance = Math.sqrt(dx * dx + dy * dy);

            // Se estiver a menos de 45px do ponto superaquecido, é um ACERTO!
            if (distance < 45) {
                isHit = true;
            }
        }

        // Aplica o efeito de deformação física e oscilação por impacto na espada
        if (this.swordEl) {
            this.swordEl.classList.remove('sword-impact-wobble');
            // Força reflow para reiniciar a animação
            void this.swordEl.offsetWidth;
            this.swordEl.classList.add('sword-impact-wobble');
        }

        // Aplica micro-vibrações de impacto na bigorna pesada
        if (this.anvilEl) {
            this.anvilEl.classList.remove('anvil-impact-vibrate');
            void this.anvilEl.offsetWidth; // Força reflow para reiniciar a animação
            this.anvilEl.classList.add('anvil-impact-vibrate');
        }

        // 1. Tremer a câmera (cenário) levemente
        if (this.scene) {
            this.scene.classList.add('camera-shake');
            setTimeout(() => {
                if (this.scene) this.scene.classList.remove('camera-shake');
            }, 180);
        }

        // 2. Consequências do Acerto ou Erro
        if (isHit) {
            this.successCount++;
            
            // Som de metal de alta qualidade com ressonância de sino
            this.events.emit('PLAY_SOUND', 'forge-success');

            // Cria marca de acabamento perfeito/polido
            this.createPolishedMark(hitX, hitY);

            // Explosão gigantesca de faíscas brilhantes
            this.spawnExplosionSparks(hitX, hitY, true);

            // Reduz visualmente a imperfeição (roughness) da espada
            if (this.swordRough) {
                const newOpacity = 0.85 * ((6 - this.currentStep) / 7);
                this.swordRough.style.opacity = newOpacity;
            }
        } else {
            // Som metálico horrível/abafado de erro
            this.events.emit('PLAY_SOUND', 'forge-miss');

            // Amassa o metal: adiciona marca de amassado na espada
            this.createDentMark(hitX, hitY);

            // Faíscas fracas e sem brilho
            this.spawnExplosionSparks(hitX, hitY, false);
        }

        // Cria partículas de poeira de carvão/cinza que voam do metal e da superfície da bigorna
        this.spawnCoalDustParticles(hitX, hitY);

        // 3. Diminui gradualmente o brilho do metal superaquecido (temperatura decai)
        const tempRatio = this.strikesLeft / 7;
        if (this.swordHeat) {
            this.swordHeat.style.opacity = Math.max(0.15, tempRatio);
        }
        if (this.swordEl) {
            this.swordEl.style.filter = `drop-shadow(0 0 ${10 + tempRatio * 15}px rgba(255, 60, 0, ${0.4 + tempRatio * 0.6}))`;
        }

        // Atualiza a iluminação do brilho térmico da espada na face superior de aço da bigorna
        if (this.anvilSwordGlow) {
            this.anvilSwordGlow.style.opacity = Math.max(0, tempRatio * 0.95);
        }
        if (this.anvilHeatShimmer) {
            this.anvilHeatShimmer.style.opacity = Math.max(0, tempRatio * 0.85);
        }

        // 4. Avança para a próxima etapa/ponto na espada
        this.currentStep++;
        this.spawnActiveHotspot();
    }

    createPolishedMark(hitX, hitY) {
        if (!this.swordEl) return;
        const swordRect = this.swordEl.getBoundingClientRect();
        
        // Converte coordenadas da tela para coordenadas relativas da espada
        const relX = hitX - swordRect.left;
        const relY = hitY - swordRect.top;

        const mark = document.createElement('div');
        mark.className = 'hit-success-mark';
        mark.style.left = `${relX}px`;
        mark.style.top = `${relY}px`;

        this.swordEl.appendChild(mark);
    }

    createDentMark(hitX, hitY) {
        if (!this.swordEl) return;
        const swordRect = this.swordEl.getBoundingClientRect();
        
        // Converte coordenadas da tela para coordenadas relativas da espada
        const relX = hitX - swordRect.left;
        const relY = hitY - swordRect.top;

        const mark = document.createElement('div');
        mark.className = 'hit-miss-mark';
        mark.style.left = `${relX}px`;
        mark.style.top = `${relY}px`;

        this.swordEl.appendChild(mark);
    }

    spawnExplosionSparks(x, y, isSuccess) {
        if (!this.panelAnvil) return;

        const sparkCount = isSuccess ? 25 : 8;
        const colors = isSuccess ? ['#ffffff', '#ffea70', '#ffaa00', '#ff3300'] : ['#cc3300', '#7a1100', '#555555'];

        for (let i = 0; i < sparkCount; i++) {
            const spark = document.createElement('div');
            spark.className = 'game-spark';
            
            // Cor aleatória do grupo
            const color = colors[Math.floor(Math.random() * colors.length)];
            spark.style.background = color;
            if (isSuccess) {
                spark.style.boxShadow = `0 0 8px ${color}, 0 0 15px #ff5500`;
            } else {
                spark.style.boxShadow = `0 0 4px ${color}`;
            }

            spark.style.left = `${x}px`;
            spark.style.top = `${y}px`;

            // Escala aleatória
            const size = (isSuccess ? 5 : 3) + Math.random() * 4;
            spark.style.width = `${size}px`;
            spark.style.height = `${size}px`;

            this.panelAnvil.appendChild(spark);

            // Vetor de velocidade física
            const angle = Math.random() * Math.PI * 2;
            const velocity = (isSuccess ? 4 : 2) + Math.random() * 8;
            let vx = Math.cos(angle) * velocity;
            // Força as faíscas a irem predominantemente para cima
            let vy = Math.sin(angle) * velocity - (isSuccess ? 4 : 1);

            let currentX = x;
            let currentY = y;
            let gravity = 0.35;
            let opacity = 1;

            const animateSpark = () => {
                if (!this.isActive) {
                    spark.remove();
                    return;
                }

                vy += gravity; // Gravidade empurra para baixo
                currentX += vx;
                currentY += vy;
                opacity -= 0.025;

                spark.style.left = `${currentX}px`;
                spark.style.top = `${currentY}px`;
                spark.style.opacity = opacity;

                if (opacity > 0) {
                    requestAnimationFrame(animateSpark);
                } else {
                    spark.remove();
                }
            };
            requestAnimationFrame(animateSpark);
        }
    }

    spawnCoalDustParticles(x, y) {
        if (!this.panelAnvil) return;
        
        // Spawna entre 12 a 20 partículas escuras de carvão e fuligem para simular realismo de impacto
        const count = 12 + Math.floor(Math.random() * 8);
        for (let i = 0; i < count; i++) {
            const dust = document.createElement('div');
            dust.className = 'game-coal-dust';
            
            const colors = ['#0e0f11', '#191b1d', '#2b2d30', '#3b3835', '#080809'];
            const color = colors[Math.floor(Math.random() * colors.length)];
            
            dust.style.backgroundColor = color;
            dust.style.left = `${x}px`;
            dust.style.top = `${y}px`;
            
            // Tamanho minúsculo variado
            const size = 1.5 + Math.random() * 4.5;
            dust.style.width = `${size}px`;
            dust.style.height = `${size}px`;
            
            this.panelAnvil.appendChild(dust);
            
            // Vetor físico com propagação parabólica 3D
            const angle = Math.random() * Math.PI * 2;
            const velocity = 1.2 + Math.random() * 6;
            let vx = Math.cos(angle) * velocity;
            let vy = Math.sin(angle) * velocity - 2.5; // empurra levemente para cima
            
            let currentX = x;
            let currentY = y;
            let gravity = 0.28;
            let opacity = 0.95;
            let rotation = Math.random() * 360;
            let rotVelocity = (Math.random() - 0.5) * 16;
            
            const animateDust = () => {
                if (!this.isActive) {
                    dust.remove();
                    return;
                }
                
                vy += gravity;
                currentX += vx;
                currentY += vy;
                opacity -= 0.022;
                rotation += rotVelocity;
                
                dust.style.left = `${currentX}px`;
                dust.style.top = `${currentY}px`;
                dust.style.opacity = opacity;
                dust.style.transform = `rotate(${rotation}deg)`;
                
                if (opacity > 0) {
                    requestAnimationFrame(animateDust);
                } else {
                    dust.remove();
                }
            };
            requestAnimationFrame(animateDust);
        }
    }

    startSmokeInterval() {
        this.smokeTimer = setInterval(() => {
            if (!this.isActive || !this.swordEl || !this.panelAnvil) return;

            const swordRect = this.swordEl.getBoundingClientRect();
            // Fumaça brota de posições aleatórias da espada quente
            const randomX = swordRect.left + Math.random() * swordRect.width;
            const randomY = swordRect.top + Math.random() * swordRect.height;

            const smoke = document.createElement('div');
            smoke.className = 'game-smoke';
            smoke.style.left = `${randomX}px`;
            smoke.style.top = `${randomY}px`;

            this.panelAnvil.appendChild(smoke);

            let currentY = randomY;
            let opacity = 0.45;
            let scale = 1;

            const animateSmoke = () => {
                if (!this.isActive) {
                    smoke.remove();
                    return;
                }

                currentY -= 1.2; // Sobe suavemente
                opacity -= 0.015;
                scale += 0.03;

                smoke.style.top = `${currentY}px`;
                smoke.style.opacity = opacity;
                smoke.style.transform = `scale(${scale})`;

                if (opacity > 0) {
                    requestAnimationFrame(animateSmoke);
                } else {
                    smoke.remove();
                }
            };
            requestAnimationFrame(animateSmoke);
        }, 350);
    }

    handleMinigameCompletion() {
        // Para os timers de fumaça e interações
        if (this.smokeTimer) clearInterval(this.smokeTimer);
        
        // Remove ouvintes de eventos para travar interações
        if (this.panelAnvil) {
            this.panelAnvil.removeEventListener('mousemove', this._onMouseMove);
            this.panelAnvil.removeEventListener('click', this._onClick);
            this.panelAnvil.style.cursor = 'default'; // Restaura cursor
        }

        // Esconde o martelo customizado suavemente
        if (this.hammerEl) {
            this.hammerEl.style.transition = 'opacity 0.5s ease';
            this.hammerEl.style.opacity = '0';
            setTimeout(() => this.hammerEl?.remove(), 500);
        }

        // Deixa a espada estável, quase fria e cinzenta, soltando apenas um fio de fumaça
        if (this.swordHeat) {
            this.swordHeat.style.transition = 'opacity 2s ease';
            this.swordHeat.style.opacity = '0.08';
        }
        if (this.swordEl) {
            this.swordEl.style.transition = 'filter 2s ease';
            this.swordEl.style.filter = 'drop-shadow(0 0 5px rgba(255, 60, 0, 0.25))';
        }

        // Guarda a pontuação de qualidade na classe de estado temporária
        this.state.update('tempHammerQuality', this.successCount);

        // A câmera permanece estática por alguns instantes (2500ms) para apreciação
        setTimeout(() => {
            if (!this.isActive) return;

            // Transição automática perfeita para a etapa de Têmpera (Resfriamento)
            this.endMinigame(true);
        }, 2500);
    }

    endMinigame(transitionToTempering = false) {
        this.isActive = false;
        if (this.smokeTimer) clearInterval(this.smokeTimer);

        if (this.panelAnvil) {
            this.panelAnvil.classList.remove('immersive');
            this.panelAnvil.style.cursor = 'default';
            this.panelAnvil.innerHTML = '';
        }

        // Restaura as classes de animação da bigorna
        if (this.anvilEl) {
            this.anvilEl.classList.remove('minigame-entrance');
        }
        if (this.stationAnvil) {
            this.stationAnvil.classList.remove('casting-hidden', 'casting-fade-in');
        }

        // Restaura estilo padrão de desfoque
        const blurredLayers = document.querySelectorAll('#scene.camera-zoom-anvil .layer:not(.center-stage)');
        blurredLayers.forEach(el => {
            el.style.filter = '';
        });

        if (transitionToTempering) {
            if (this.fsm) {
                this.fsm.transitionTo('TEMPERING');
            } else {
                this.events.emit('REQUEST_STATION_FOCUS', 'cooling');
            }
        }
    }
}
