export class TemperingMinigame {
    constructor(eventManager, stateManager, fsm) {
        this.events = eventManager;
        this.state = stateManager;
        this.fsm = fsm;

        this.scene = document.getElementById('scene');
        this.overlay = document.getElementById('camera-overlay');
        this.stationCooling = document.getElementById('station-cooling');

        this.isActive = false;
        this.isPlunged = false;

        this.bindEvents();
    }

    bindEvents() {
        this.events.on('FSM_STATE_CHANGED', ({ current }) => {
            if (current === 'TEMPERING') {
                const tempQuality = this.state.state.tempHammerQuality;
                if (tempQuality !== undefined) {
                    this.startTempering(tempQuality);
                } else {
                    this.startTempering(4); // Fallback caso acione solto
                }
            } else if (this.isActive && current !== 'TEMPERING' && current !== 'FINISH') {
                this.cleanup();
            }
        });
    }

    startTempering(qualityScore) {
        if (this.isActive) return;
        this.isActive = true;
        this.isPlunged = false;
        this.qualityScore = qualityScore;

        // Desfoca as outras camadas do cenário para imersão total
        if (this.scene) {
            this.scene.className = 'camera-zoom-cooling';
        }

        // Prepara overlay de têmpera no camera-overlay
        this.temperingContainer = document.createElement('div');
        this.temperingContainer.className = 'tempering-overlay';
        this.overlay.appendChild(this.temperingContainer);

        // Posiciona a espada em cima do barril
        this.setupTemperingElements();
    }

    setupTemperingElements() {
        if (!this.stationCooling || !this.temperingContainer) return;

        const barrelRect = this.stationCooling.getBoundingClientRect();
        
        // Posiciona a espada suspensa acima da boca do barril de têmpera
        const swordWidth = 320;
        const swordHeight = 60;
        const startX = barrelRect.left + barrelRect.width / 2;
        // Suspensa cerca de 120px acima da boca do barril
        const startY = barrelRect.top + barrelRect.height * 0.1;

        // Cria espada quente pronta para ser temperada
        this.swordEl = document.createElement('div');
        this.swordEl.className = 'tempering-sword interactive-sword sword-horizontal-shape';
        this.swordEl.style.left = `${startX}px`;
        this.swordEl.style.top = `${startY}px`;

        // Luz vermelha fraca remanescente do martelo
        this.swordHeat = document.createElement('div');
        this.swordHeat.className = 'sword-heat-overlay';
        this.swordHeat.style.opacity = '0.35';
        this.swordEl.appendChild(this.swordHeat);

        this.temperingContainer.appendChild(this.swordEl);

        // Mensagem flutuante discreta incentivando o clique
        this.promptEl = document.createElement('div');
        this.promptEl.style.position = 'absolute';
        this.promptEl.style.left = '50%';
        this.promptEl.style.transform = 'translateX(-50%)';
        this.promptEl.style.top = `${startY - 60}px`;
        this.promptEl.style.color = '#e0e6ed';
        this.promptEl.style.fontFamily = 'var(--font-sans)';
        this.promptEl.style.fontSize = '14px';
        this.promptEl.style.fontWeight = 'bold';
        this.promptEl.style.letterSpacing = '1.5px';
        this.promptEl.style.textTransform = 'uppercase';
        this.promptEl.style.textShadow = '0 2px 10px rgba(0,0,0,0.9)';
        this.promptEl.style.pointerEvents = 'none';
        this.promptEl.style.animation = 'hotspotPulse 0.6s infinite alternate ease-in-out';
        this.promptEl.textContent = 'Clique para temperar a lâmina';

        this.temperingContainer.appendChild(this.promptEl);

        // Ao clicar em qualquer lugar da tela de têmpera, mergulha a espada!
        this.temperingContainer.addEventListener('click', () => {
            this.plungeSword();
        });

        // Fumaça sutil flutuando enquanto está quente
        this.startHotSmoke();
    }

    startHotSmoke() {
        this.hotSmokeTimer = setInterval(() => {
            if (!this.isActive || this.isPlunged || !this.swordEl) return;

            const swordRect = this.swordEl.getBoundingClientRect();
            const randomX = swordRect.left + Math.random() * swordRect.width;
            const randomY = swordRect.top + Math.random() * swordRect.height;

            const smoke = document.createElement('div');
            smoke.className = 'game-smoke';
            smoke.style.left = `${randomX}px`;
            smoke.style.top = `${randomY}px`;
            this.temperingContainer.appendChild(smoke);

            let currentY = randomY;
            let opacity = 0.35;
            let scale = 1;

            const animateSmoke = () => {
                if (!this.isActive || this.isPlunged) {
                    smoke.remove();
                    return;
                }
                currentY -= 1.0;
                opacity -= 0.02;
                scale += 0.02;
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
        }, 500);
    }

    plungeSword() {
        if (this.isPlunged) return;
        this.isPlunged = true;

        if (this.promptEl) this.promptEl.remove();
        if (this.hotSmokeTimer) clearInterval(this.hotSmokeTimer);

        // 1. Desce a espada verticalmente para dentro do barril
        if (this.swordEl) {
            this.swordEl.style.transform = 'translate(-50%, 60px) scale(0.7) rotate(15deg)';
            this.swordEl.style.opacity = '0.35'; // Submerge na água
        }

        // 2. Toca som de chiado extremo de têmpera (sizzle)
        this.events.emit('PLAY_SOUND', 'sizzle');

        // 3. Spawna uma imensa nuvem de fumaça de vapor da água
        this.spawnSteamExplosion();

        // 4. Tremer a câmera levemente
        if (this.scene) {
            this.scene.classList.add('camera-shake');
            setTimeout(() => {
                if (this.scene) this.scene.classList.remove('camera-shake');
            }, 300);
        }

        // 5. Após o resfriamento terminar (1.8 segundos), retira a espada agora prata e reluzente
        setTimeout(() => {
            if (!this.isActive) return;

            this.revealCooledSword();
        }, 1800);
    }

    spawnSteamExplosion() {
        if (!this.stationCooling || !this.temperingContainer) return;

        const barrelRect = this.stationCooling.getBoundingClientRect();
        const spawnX = barrelRect.left + barrelRect.width / 2;
        const spawnY = barrelRect.top + barrelRect.height * 0.35; // Nível da água

        for (let i = 0; i < 40; i++) {
            const steam = document.createElement('div');
            steam.className = 'game-smoke'; // Reutiliza estilo de fumaça, mas faremos branca/espessa de vapor
            steam.style.background = 'rgba(240, 243, 246, 0.65)';
            steam.style.filter = 'blur(6px)';
            steam.style.left = `${spawnX}px`;
            steam.style.top = `${spawnY}px`;

            const size = 15 + Math.random() * 25;
            steam.style.width = `${size}px`;
            steam.style.height = `${size}px`;

            this.temperingContainer.appendChild(steam);

            const angle = Math.PI + (Math.random() * Math.PI); // Apenas para cima (180° a 360°)
            const speed = 2 + Math.random() * 5;
            let vx = Math.cos(angle) * speed;
            let vy = Math.sin(angle) * speed - 2;

            let currentX = spawnX;
            let currentY = spawnY;
            let opacity = 0.85;
            let scale = 1;

            const animateSteam = () => {
                if (!this.isActive) {
                    steam.remove();
                    return;
                }

                currentX += vx;
                currentY += vy;
                opacity -= 0.015;
                scale += 0.04;

                steam.style.left = `${currentX}px`;
                steam.style.top = `${currentY}px`;
                steam.style.opacity = opacity;
                steam.style.transform = `scale(${scale})`;

                if (opacity > 0) {
                    requestAnimationFrame(animateSteam);
                } else {
                    steam.remove();
                }
            };
            requestAnimationFrame(animateSteam);
        }
    }

    revealCooledSword() {
        if (!this.swordEl) return;

        // Traz a espada de volta ao topo, agora brilhando fria
        this.swordEl.style.transform = 'translate(-50%, -50%) scale(1) rotate(0deg)';
        this.swordEl.style.opacity = '1';
        this.swordEl.style.filter = 'drop-shadow(0 0 20px rgba(235, 245, 255, 0.9))';

        // Esconde o overlay vermelho, muda cor da espada para aço puro cinza-prateado impecável
        if (this.swordHeat) {
            this.swordHeat.style.opacity = '0';
        }
        
        // Estilo prateado metálico refinado
        this.swordEl.style.backgroundImage = 'linear-gradient(0deg, #5a6065 0%, #d5e0e6 50%, #5a6065 100%)';

        // Toca o som glorioso de forja completada
        this.events.emit('PLAY_SOUND', 'forge-complete');

        // Mostra a placa de vitória/resultados temáticos
        setTimeout(() => {
            if (!this.isActive) return;
            this.showResultPlaque();
        }, 1200);
    }

    showResultPlaque() {
        if (!this.temperingContainer) return;

        // Informações sobre a espada baseada no placar de acertos (0 a 7)
        const qualityNames = [
            "Quase inutilizável",   // 0
            "Péssima",             // 1
            "Muito ruim",           // 2
            "Ruim",                 // 3
            "Comum",                // 4
            "Boa",                  // 5
            "Excelente",            // 6
            "Espada Perfeita"       // 7
        ];

        const qualityClasses = [
            "inutilizavel",
            "pessima",
            "muitoruim",
            "ruim",
            "comum",
            "boa",
            "excelente",
            "perfeita"
        ];

        const qualityDescriptions = [
            "A lâmina está cheia de amassados catastróficos e rachaduras. Mal se sustenta unida. Uma vergonha de forja.",
            "Um resultado trágico. O metal foi severamente danificado e o gume é inexistente. Praticamente sucata.",
            "Visualmente torta, cheia de falhas internas estruturais. Dificilmente aguentaria um combate real.",
            "Uma espada fraca e imperfeita. Ela servirá para treinar golpes rudimentares, mas não confie sua vida a ela.",
            "Uma espada de ferro padrão. Sem ornamentos ou qualidades extraordinárias, mas cumpre seu papel básico de corte.",
            "Uma lâmina de respeito! Possui boa têmpera, excelente consistência e um gume afiado capaz de cortar armaduras leves.",
            "Trabalho formidável! O metal fluiu perfeitamente sob seu martelo, gerando uma lâmina majestosa de alto equilíbrio.",
            "Uma obra-prima digna de reis e generais! Alinhamento cirúrgico, brilho estelar e gume cortador de fios de cabelo no ar!"
        ];

        const finalName = qualityNames[this.qualityScore];
        const finalClass = qualityClasses[this.qualityScore];
        const finalDesc = qualityDescriptions[this.qualityScore];

        // Cria estrutura do Placa de Resultado
        this.plaqueContainer = document.createElement('div');
        this.plaqueContainer.className = 'result-plaque-container';

        const plaque = document.createElement('div');
        plaque.className = 'result-plaque';

        plaque.innerHTML = `
            <div class="plaque-title">Arma Concluída</div>
            <div class="plaque-subtitle">Espada de Ferro</div>
            <div class="plaque-quality quality-${finalClass}">${finalName}</div>
            <div class="plaque-desc">${finalDesc}</div>
            <button class="plaque-btn" id="btn-save-weapon">Guardar no Inventário</button>
        `;

        this.plaqueContainer.appendChild(plaque);
        this.temperingContainer.appendChild(this.plaqueContainer);

        // Força renderização antes de animar fade
        requestAnimationFrame(() => {
            this.plaqueContainer.classList.add('visible');
        });

        // Configura salvamento no inventário ao clicar
        const btnSave = plaque.querySelector('#btn-save-weapon');
        if (btnSave) {
            btnSave.addEventListener('click', (e) => {
                e.stopPropagation();
                this.saveWeaponAndExit();
            });
        }
    }

    saveWeaponAndExit() {
        // Cria a arma e insere no estado durável
        const qualityNames = [
            "Quase inutilizável",
            "Péssima",
            "Muito ruim",
            "Ruim",
            "Comum",
            "Boa",
            "Excelente",
            "Espada Perfeita"
        ];

        const weaponId = 'weapon_' + Date.now();
        const newWeapon = {
            id: weaponId,
            name: 'Espada de Ferro',
            quality: this.qualityScore,
            qualityName: qualityNames[this.qualityScore],
            created_at: new Date().toISOString()
        };

        const currentState = this.state.getState();
        currentState.inventory.weapons.push(newWeapon);

        // Recompensas em Ouro e Reputação baseado na qualidade
        const goldRewards = [5, 10, 15, 25, 45, 70, 110, 180];
        const repRewards = [1, 2, 3, 5, 10, 18, 30, 55];

        const rewardGold = goldRewards[this.qualityScore];
        const rewardRep = repRewards[this.qualityScore];

        currentState.gold += rewardGold;
        currentState.reputation += rewardRep;

        // Atualiza e salva o estado global de forma persistente
        this.state.update('gold', currentState.gold);
        this.state.update('reputation', currentState.reputation);
        this.state.update('inventory', currentState.inventory);
        this.state.save();

        // Limpa a qualidade de martelada temporária
        delete this.state.state.tempHammerQuality;

        // Exibe um feedback flutuante rápido
        this.showFloatFeedback(`+${rewardGold} Ouro / +${rewardRep} Rep`);

        // Reseta o foco da câmera de volta para a oficina usando a FSM
        setTimeout(() => {
            this.cleanup();
            if (this.fsm) {
                this.fsm.transitionTo('OFFICE');
            } else {
                this.events.emit('REQUEST_STATION_FOCUS', null);
            }
        }, 500);
    }

    showFloatFeedback(text) {
        const feedback = document.createElement('div');
        feedback.style.position = 'fixed';
        feedback.style.left = '50%';
        feedback.style.top = '70%';
        feedback.style.transform = 'translate(-50%, -50%)';
        feedback.style.color = 'var(--color-gold)';
        feedback.style.fontSize = '24px';
        feedback.style.fontFamily = 'var(--font-serif)';
        feedback.style.fontWeight = 'bold';
        feedback.style.textShadow = '0 3px 15px rgba(0,0,0,1)';
        feedback.style.zIndex = '1000';
        feedback.style.transition = 'all 1.5s ease-out';
        feedback.style.pointerEvents = 'none';
        feedback.textContent = text;

        document.body.appendChild(feedback);

        requestAnimationFrame(() => {
            feedback.style.top = '40%';
            feedback.style.opacity = '0';
        });

        setTimeout(() => feedback.remove(), 1600);
    }

    cleanup() {
        this.isActive = false;
        this.isPlunged = false;

        if (this.hotSmokeTimer) clearInterval(this.hotSmokeTimer);

        if (this.temperingContainer) {
            this.temperingContainer.remove();
        }

        // Restaura desfoque de cenário
        if (this.scene) {
            const blurredLayers = document.querySelectorAll('#scene .layer');
            blurredLayers.forEach(el => {
                el.style.filter = '';
            });
        }
    }
}
