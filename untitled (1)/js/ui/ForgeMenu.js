import { CinematicCasting } from '../minigames/casting/CinematicCasting.js';

export class ForgeMenu {
    constructor(eventManager, fsm) {
        this.events = eventManager;
        this.fsm = fsm;
        this.panelContainer = document.getElementById('panel-forge');
        this.stationForge = document.getElementById('station-forge');
        
        // Remove pre-baked ingot from index.html to manage its lifecycle dynamically
        this.ingotIndicator = document.getElementById('forge-ingot-indicator');
        if (this.ingotIndicator) {
            this.ingotIndicator.remove();
            this.ingotIndicator = null;
        }
        
        // Estados Macro da Fornalha
        this.state = null; // 'material', 'heating', 'pouring'
        
        // Estados da Máquina de Estados do Minigame (Fase 2)
        this.minigameState = 'IDLE'; // 'IDLE', 'OPENING', 'HEATING', 'SUCCESS', 'FAIL', 'RESETTING'
        
        // Elementos Dinâmicos
        this.currentPanel = null;
        this.ghost = null;
        this.dropzone = null;
        this.activeTimeouts = [];
        this.rafId = null;
        
        // Configurações de Materiais
        this.materialsConfig = {
            copper: {
                heatingTime: 15,
                targetMin: 40,
                targetMax: 70,
                successThreshold: 120, // 2s at 60fps
                decayRate: 0.05, // Gravidade térmica
                bellowsBoost: 0.2, // Impacto drasticamente reduzido (ensinar o jogador)
                inertiaFriction: 0.98, // Inércia mais longa e controlável
                noiseAmplitude: 0.2
            }
        };
        
        this.currentMaterial = 'copper';
        
        this.resetInternalVariables();
        this.bindEvents();
    }
    
    ensureIngotIndicator() {
        this.ingotIndicator = document.getElementById('forge-ingot-indicator');
        if (!this.ingotIndicator) {
            const chamber = document.querySelector('.forge-inner-chamber');
            if (chamber) {
                this.ingotIndicator = document.createElement('div');
                this.ingotIndicator.id = 'forge-ingot-indicator';
                this.ingotIndicator.className = 'forge-ingot-indicator cinematic-ingot';
                chamber.appendChild(this.ingotIndicator);
            }
        }
    }

    destroyIngot() {
        console.log("destroyIngot(): Completely destroying all ingot instances, references, and indicators from the DOM.");
        
        // 1. Remove draggable ingot from the DOM
        if (this.ingot) {
            this.ingot.remove();
            this.ingot = null;
        }
        const draggableCopper = document.getElementById('draggable-copper');
        if (draggableCopper) {
            draggableCopper.remove();
        }

        // 2. Remove the hot glowing ingot indicator from the DOM
        if (this.ingotIndicator) {
            this.ingotIndicator.remove();
            this.ingotIndicator = null;
        }
        const ingotIndicatorEl = document.getElementById('forge-ingot-indicator');
        if (ingotIndicatorEl) {
            ingotIndicatorEl.remove();
        }

        // 3. Remove any drag ghosts
        if (this.ghost) {
            this.ghost.remove();
            this.ghost = null;
        }
        this.isDragging = false;
    }
    
    bindEvents() {
        this.events.on('STATION_FOCUSED', (station) => {
            if (station === 'forge') {
                this.panelContainer.classList.remove('hidden');
                if (this.fsm && this.fsm.currentState === 'OFFICE') {
                    this.fsm.transitionTo('SELECT_MATERIAL');
                } else {
                    const shouldRecreate = (this.fsm && this.fsm.currentState === 'SELECT_MATERIAL');
                    this.resetForgeMinigame(shouldRecreate);
                }
            }
        });
        
        this.events.on('STATION_DEFOCUSED', () => {
            this.clearCurrentState();
            this.panelContainer.classList.add('hidden');
        });
        
        this.events.on('FSM_STATE_CHANGED', ({ current }) => {
            if (current === 'SELECT_MATERIAL') {
                this.resetInternalVariables();
                this.startState('material');
            } else if (current === 'HEATING') {
                this.startState('heating');
            } else if (current === 'CASTING') {
                this.playCastingSequence();
            } else if (current === 'OFFICE') {
                this.resetForgeMinigame(false);
            }
        });
        
        document.addEventListener('mousemove', (e) => this.onDrag(e));
        document.addEventListener('mouseup', (e) => this.endDrag(e));
        
        // Game Loop
        this.rafId = requestAnimationFrame(() => this.update());
    }

    // Registrador inteligente de Timeouts que guarda as IDs
    registerTimeout(fn, delay) {
        const id = setTimeout(() => {
            fn();
            this.activeTimeouts = this.activeTimeouts.filter(t => t !== id);
        }, delay);
        this.activeTimeouts.push(id);
        return id;
    }
    
    // Mata todos os Timeouts pendentes
    clearAllTimeouts() {
        this.activeTimeouts.forEach(clearTimeout);
        this.activeTimeouts = [];
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    resetInternalVariables() {
        this.temperature = 10;
        this.tempVelocity = 0;
        this.successTimer = 0;
        
        this.forgeConfig = this.materialsConfig[this.currentMaterial];
        
        this.timeLeft = this.forgeConfig.heatingTime;
        this.lastTime = Date.now();
    }

    resetForgeMinigame(recreateMaterial = false) {
        this.clearAllTimeouts();
        this.minigameState = 'RESETTING';
        this.resetInternalVariables();
        
        if (this.castingCinematic) {
            this.castingCinematic.cleanup();
            this.castingCinematic = null;
        }

        // Limpar o DOM global associado à fornalha e destruir o lingote
        if (this.stationForge) {
            this.stationForge.classList.remove('state-cold', 'state-ideal', 'state-overheat', 'state-urgency', 'forge-white-hot');
        }
        this.destroyIngot();
        
        // Remove classes visuais globais injetadas nos finais
        document.body.classList.remove('victory-shake', 'failure-descend');
        
        this.isDragging = false;
        
        if (recreateMaterial) {
            this.startState('material');
            this.minigameState = 'IDLE';
        } else {
            this.clearCurrentState();
            this.minigameState = 'IDLE';
        }
    }

    restartHeatingMinigame() {
        this.clearAllTimeouts();
        this.minigameState = 'RESETTING';
        this.resetInternalVariables();
        
        if (this.stationForge) {
            this.stationForge.classList.remove('state-ideal', 'state-overheat', 'state-urgency', 'forge-white-hot');
            this.stationForge.classList.add('state-cold');
        }
        
        this.ensureIngotIndicator();
        if (this.ingotIndicator) {
            this.ingotIndicator.classList.add('active');
        }
        
        document.body.classList.remove('victory-shake', 'failure-descend');
        
        // Retorna perfeitamente para o momento em que o lingote foi inserido
        this.startState('heating');
    }

    clearCurrentState() {
        this.clearAllTimeouts();
        if (this.currentPanel) {
            this.currentPanel.remove();
            this.currentPanel = null;
        }
        if (this.castingCinematic) {
            this.castingCinematic.cleanup();
            this.castingCinematic = null;
        }
        if (this.dropzone) {
            this.dropzone.remove();
            this.dropzone = null;
        }
        this.state = null;
        this.syncDropzone = false;
    }

    startState(newState) {
        this.clearCurrentState();
        this.state = newState;
        
        if (newState === 'material') {
            this.renderMaterialState();
        } else if (newState === 'heating') {
            this.renderHeatingState();
        }
        
        if (!this.rafId) {
            this.rafId = requestAnimationFrame(() => this.update());
        }
    }

    // ==========================================
    // STATE 1: MATERIAL
    // ==========================================
    renderMaterialState() {
        this.currentPanel = document.createElement('div');
        this.currentPanel.className = 'station-panel artisanal-board small-board';
        
        this.currentPanel.innerHTML = `
            <div class="board-rivets top-left"></div>
            <div class="board-rivets top-right"></div>
            <div class="board-rivets bottom-left"></div>
            <div class="board-rivets bottom-right"></div>
            
            <div class="slot-container">
                <div class="slot-base wood-tray">
                    <div class="physical-slot material-slot" id="draggable-copper" data-type="material" data-id="copper">
                        <div class="item-visual copper-ingot"></div>
                    </div>
                </div>
            </div>
        `;
        
        this.panelContainer.appendChild(this.currentPanel);
        
        // Setup Drag
        this.ingot = this.currentPanel.querySelector('#draggable-copper');
        this.ingot.addEventListener('mousedown', (e) => {
            e.stopPropagation();
            this.startDrag(e);
        });
        
        // Setup Dropzone
        this.createDropzone();
    }
    
    createDropzone() {
        this.dropzone = document.createElement('div');
        this.dropzone.className = 'forge-dropzone';
        document.getElementById('ui-layer').appendChild(this.dropzone);
        this.updateDropzonePosition();
        this.syncDropzone = true;
    }

    updateDropzonePosition() {
        if (!this.dropzone) return;
        const forgeMouth = document.querySelector('.forge-inner-chamber');
        if (forgeMouth) {
            const rect = forgeMouth.getBoundingClientRect();
            this.dropzone.style.left = `${rect.left + rect.width/2}px`;
            this.dropzone.style.top = `${rect.top + rect.height/2}px`;
            this.dropzone.style.width = `${rect.width * 1.8}px`;
            this.dropzone.style.height = `${rect.height * 1.8}px`;
        }
    }

    startDrag(e) {
        if (this.state !== 'material') return;
        if (!this.ingot) return;
        this.isDragging = true;
        this.ingot.classList.add('is-dragging');
        
        this.ghost = document.createElement('div');
        this.ghost.className = 'drag-ghost';
        document.body.appendChild(this.ghost);
        this.moveGhost(e);
        
        this.dropzone.classList.add('active');
        this.events.emit('PLAY_SOUND', 'clank');
    }

    onDrag(e) {
        if (!this.isDragging) return;
        if (!this.ingot) return;
        this.moveGhost(e);
        
        // Hit test
        const dropRect = this.dropzone.getBoundingClientRect();
        if (e.clientX >= dropRect.left && e.clientX <= dropRect.right &&
            e.clientY >= dropRect.top && e.clientY <= dropRect.bottom) {
            this.dropzone.classList.add('hover');
        } else {
            this.dropzone.classList.remove('hover');
        }
    }

    moveGhost(e) {
        if (this.ghost) {
            this.ghost.style.left = `${e.clientX}px`;
            this.ghost.style.top = `${e.clientY}px`;
        }
    }

    endDrag(e) {
        if (!this.isDragging) return;
        if (!this.ingot) return;
        this.isDragging = false;
        
        this.ingot.classList.remove('is-dragging');
        
        const isHovering = this.dropzone.classList.contains('hover');
        this.dropzone.classList.remove('active');
        this.dropzone.classList.remove('hover');

        if (isHovering) {
            // Dropou na fornalha
            if (this.ingot) {
                this.ingot.style.visibility = 'hidden';
            }
            this.events.emit('PLAY_SOUND', 'sizzle');
            
            if (this.ghost) {
                this.ghost.style.transition = 'all 0.5s ease-in';
                this.ghost.style.transform = 'translate(-50%, -50%) scale(0.3)';
                this.ghost.style.opacity = '0';
                this.ghost.style.filter = 'brightness(2) blur(3px)';
                
                this.registerTimeout(() => {
                    if (this.ghost) this.ghost.remove();
                    this.ghost = null;
                    if (this.fsm) {
                        this.fsm.transitionTo('HEATING');
                    } else {
                        this.startState('heating');
                    }
                }, 500);
            } else {
                if (this.fsm) {
                    this.fsm.transitionTo('HEATING');
                } else {
                    this.startState('heating');
                }
            }
        } else {
            this.events.emit('PLAY_SOUND', 'heavy-slide');
            if (this.ghost) {
                this.ghost.remove();
                this.ghost = null;
            }
        }
    }

    // ==========================================
    // STATE 2: HEATING
    // ==========================================
    renderHeatingState() {
        this.syncDropzone = false; 
        
        this.ensureIngotIndicator();
        if (this.ingotIndicator) this.ingotIndicator.classList.add('active');
        if (this.stationForge) this.stationForge.classList.add('state-cold');

        this.currentPanel = document.createElement('div');
        this.currentPanel.className = 'station-panel artisanal-board heating-board';
        
        this.currentPanel.innerHTML = `
            <div class="board-rivets top-left"></div>
            <div class="board-rivets top-right"></div>
            <div class="board-rivets bottom-left"></div>
            <div class="board-rivets bottom-right"></div>
            
            <div class="heating-apparatus">
                <div class="physical-bellows" id="forge-bellows">
                    <div class="bellows-top-wood"></div>
                    <div class="bellows-leather-folds"></div>
                    <div class="bellows-bottom-wood"></div>
                </div>
                
                <div class="medieval-hourglass" id="medieval-hourglass">
                    <div class="hourglass-glass">
                        <div class="hourglass-bulb top-bulb">
                            <div class="sand-top" id="sand-top"></div>
                        </div>
                        <div class="hourglass-neck">
                            <div class="sand-stream" id="sand-stream"></div>
                        </div>
                        <div class="hourglass-bulb bottom-bulb">
                            <div class="sand-bottom" id="sand-bottom"></div>
                        </div>
                    </div>
                </div>
                
                <div class="metal-thermometer" id="metal-thermometer">
                    <div class="thermo-tube">
                        <div class="thermo-sweet-spot" id="thermo-sweet-spot" style="bottom: ${this.forgeConfig.targetMin}%; height: ${this.forgeConfig.targetMax - this.forgeConfig.targetMin}%;"></div>
                        <div class="thermo-fill" id="thermo-fill"></div>
                    </div>
                    <div class="thermo-bulb"></div>
                </div>
            </div>
        `;
        
        this.panelContainer.appendChild(this.currentPanel);
        
        this.bellows = this.currentPanel.querySelector('#forge-bellows');
        this.thermoFill = this.currentPanel.querySelector('#thermo-fill');
        this.thermometer = this.currentPanel.querySelector('#metal-thermometer');
        
        this.hourglass = this.currentPanel.querySelector('#medieval-hourglass');
        this.sandTop = this.currentPanel.querySelector('#sand-top');
        this.sandBottom = this.currentPanel.querySelector('#sand-bottom');
        this.sandStream = this.currentPanel.querySelector('#sand-stream');
        
        this.bellows.addEventListener('mousedown', () => this.pumpBellows());
        
        this.resetInternalVariables();
        this.minigameState = 'OPENING'; // Interlock contra update solto
        
        // Aguarda 0.5s para a tela aparecer confortavelmente e inicia o cronômetro
        this.registerTimeout(() => {
            this.minigameState = 'HEATING';
            this.lastTime = Date.now();
        }, 500);
    }

    pumpBellows() {
        // Bloqueia caso já tenha falhado, vencido, ou ainda esteja carregando
        if (this.minigameState !== 'HEATING') return; 
        
        this.tempVelocity += this.forgeConfig.bellowsBoost; 
        this.events.emit('PLAY_SOUND', 'bellows');
        this.events.emit('SPAWN_SPARK');
    }

    // ==========================================
    // SEQUÊNCIA AUTOMÁTICA DE FUNDIÇÃO (PLAYBACK)
    // ==========================================
    playCastingSequence() {
        this.clearCurrentState();
        this.minigameState = 'POURING';
        this.state = 'pouring';
        
        document.body.classList.add('focus-pouring');
        
        this.castingCinematic = new CinematicCasting(
            this.events, 
            () => {
                document.body.classList.remove('focus-pouring');
                if (this.stationForge) {
                    this.stationForge.classList.remove('forge-white-hot');
                }
                console.log("Casting sequence completed successfully.");
                this.events.emit('PLAY_SOUND', 'ding');
                this.clearCurrentState();
                
                // Reseta a fornalha silenciosamente para estar pronta para o próximo lingote (sem recriar o lingote no DOM!)
                this.resetForgeMinigame(false);
                
                // Transita para o estado FORGING de forma limpa
                if (this.fsm) {
                    this.fsm.transitionTo('FORGING');
                } else {
                    this.events.emit('REQUEST_STATION_FOCUS', 'anvil');
                }
            }
        );
        
        this.castingCinematic.start();
    }

    // ==========================================
    // LOOP
    // ==========================================
    update() {
        if (this.syncDropzone && this.dropzone) {
            this.updateDropzonePosition();
        }

        if (this.minigameState === 'HEATING') {
            const now = Date.now();
            let dt = (now - this.lastTime) / 1000;
            if (dt > 0.1) dt = 0.1; // Trava o delta time caso troque de aba no browser
            this.lastTime = now;
            
            // Lógica do tempo
            if (this.timeLeft > 0) {
                this.timeLeft -= dt;
                if (this.timeLeft < 0) this.timeLeft = 0;
                
                const timeProgress = 1 - (this.timeLeft / this.forgeConfig.heatingTime);
                
                if (this.sandTop) this.sandTop.style.height = `${(1 - timeProgress) * 100}%`;
                if (this.sandBottom) this.sandBottom.style.height = `${timeProgress * 100}%`;
                
                // Urgência (Restando 3s)
                if (this.timeLeft <= 3 && this.timeLeft > 0) {
                    if (this.hourglass && !this.hourglass.classList.contains('urgency')) {
                        this.hourglass.classList.add('urgency');
                    }
                    if (this.stationForge && !this.stationForge.classList.contains('state-urgency')) {
                        this.stationForge.classList.add('state-urgency');
                    }
                    if (Math.random() < 0.05) this.events.emit('PLAY_SOUND', 'sizzle');
                    if (Math.random() < 0.1) this.events.emit('SPAWN_SPARK');
                }
                
                // Derrota (Tempo Zerou)
                if (this.timeLeft <= 0) {
                    this.failHeating();
                    return; // Aborta o update
                }
            }
            
            // Lógica Inercial e Gradual da Temperatura
            this.tempVelocity *= this.forgeConfig.inertiaFriction; 
            this.temperature += this.tempVelocity;
            
            // Resfriamento (Gravidade térmica)
            if (this.temperature > 0) {
                this.temperature -= this.forgeConfig.decayRate; 
            }
            
            // Ruído / Vida Orgânica
            const noiseAmp = this.forgeConfig.noiseAmplitude !== undefined ? this.forgeConfig.noiseAmplitude : 1;
            const noise = ((Math.sin(now/1000 * 3) * 0.1) + (Math.sin(now/1000 * 1.5) * 0.2)) * noiseAmp;
            this.temperature += noise;
            
            if (this.temperature < 0) this.temperature = 0;
            if (this.temperature > 100) this.temperature = 100;
            
            if (this.thermoFill) {
                this.thermoFill.style.height = `${this.temperature}%`;
            }
            
            // Avaliação dos Estágios de Feedback Visual
            if (this.temperature < this.forgeConfig.targetMin - 10) {
                // Muito Frio
                if (this.stationForge && !this.stationForge.classList.contains('state-cold')) {
                    this.stationForge.classList.remove('state-ideal', 'state-overheat', 'state-urgency');
                    this.stationForge.classList.add('state-cold');
                }
                if (Math.random() < 0.03) this.events.emit('SPAWN_GRAY_SMOKE');
                this.successTimer = 0;
            } else if (this.temperature >= this.forgeConfig.targetMin && this.temperature <= this.forgeConfig.targetMax) {
                // Temperatura Ideal
                if (this.stationForge && !this.stationForge.classList.contains('state-ideal')) {
                    this.stationForge.classList.remove('state-cold', 'state-overheat', 'state-urgency');
                    this.stationForge.classList.add('state-ideal');
                }
                if (Math.random() < 0.15) this.events.emit('SPAWN_GOLD_SPARK');
                
                this.successTimer++;
                
            } else if (this.temperature > this.forgeConfig.targetMax + 5) {
                // Superaquecimento
                if (this.stationForge && !this.stationForge.classList.contains('state-overheat')) {
                    this.stationForge.classList.remove('state-cold', 'state-ideal', 'state-urgency');
                    this.stationForge.classList.add('state-overheat');
                }
                if (Math.random() < 0.2) this.events.emit('SPAWN_BLACK_SMOKE');
                this.successTimer = 0;
            } else {
                // Transição neutra
                if (this.stationForge && !this.stationForge.classList.contains('state-urgency')) {
                    this.stationForge.classList.remove('state-cold', 'state-ideal', 'state-overheat');
                }
                this.successTimer = 0;
            }
            
            // Condição de Vitória Completa (3s de permanência enquanto há tempo)
            if (this.successTimer > this.forgeConfig.successThreshold && this.timeLeft > 0) {
                this.finishHeating();
            }
            
        } else {
            // Se o minigame está IDLE ou numa transição, apenas ajusta o tick pra evitar saltos temporais futuros
            this.lastTime = Date.now(); 
        }
        
        this.rafId = requestAnimationFrame(() => this.update());
    }
    
    // Processamento da Falha
    failHeating() {
        this.minigameState = 'FAIL';
        
        // Remove visuais orgânicos
        if (this.sandStream) this.sandStream.style.opacity = '0';
        if (this.hourglass) this.hourglass.classList.remove('urgency');
        if (this.stationForge) {
            this.stationForge.classList.remove('state-ideal', 'state-overheat', 'state-urgency');
            this.stationForge.classList.add('state-cold');
        }
        
        this.events.emit('PLAY_SOUND', 'fail');
        
        this.registerTimeout(() => {
            this.restartHeatingMinigame(); 
        }, 800);
    }
    
    // Processamento do Sucesso
    finishHeating() {
        this.minigameState = 'SUCCESS';
        
        this.events.emit('PLAY_SOUND', 'ding');
        
        // O lingote deixa de existir completamente após o aquecimento terminando (removido do DOM)
        this.destroyIngot();
        
        // A câmera retorna suavemente para a posição ORIGINAL da oficina (idêntico ao início do jogo)
        const scene = document.getElementById('scene');
        if (scene) {
            scene.className = '';
        }
        
        if (this.sandStream) this.sandStream.style.opacity = '0';
        if (this.hourglass) {
            this.hourglass.style.transition = 'opacity 1.5s';
            this.hourglass.style.opacity = '0';
        }
        
        if (this.thermometer) {
            this.thermometer.style.transition = 'opacity 1.5s';
            this.thermometer.style.opacity = '0';
        }
        
        if (this.stationForge) {
            this.stationForge.classList.add('forge-white-hot');
        }
        
        document.body.classList.add('victory-shake');
        this.registerTimeout(() => document.body.classList.remove('victory-shake'), 400);
        
        this.registerTimeout(() => {
            if (this.currentPanel) {
                this.currentPanel.style.transition = 'transform 1s ease-in, opacity 1s';
                this.currentPanel.style.transform = 'translateY(50px)';
                this.currentPanel.style.opacity = '0';
            }
            
            this.registerTimeout(() => {
                if (this.fsm) {
                    this.fsm.transitionTo('CASTING');
                } else {
                    this.playCastingSequence();
                }
            }, 1000);
        }, 1500);
    }
}
