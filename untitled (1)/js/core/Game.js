import { ParticleSystem } from '../systems/ParticleSystem.js';
import { EventManager } from './EventManager.js';
import { StateManager } from './StateManager.js';
import { UIManager } from '../ui/UIManager.js';
import { InteractionManager } from '../ui/InteractionManager.js';
import { TooltipManager } from '../ui/TooltipManager.js';
import { ForgeMenu } from '../ui/ForgeMenu.js';
import { AudioSystem } from '../systems/AudioSystem.js';
import { HammeringMinigame } from '../minigames/anvil/HammeringMinigame.js';
import { TemperingMinigame } from '../minigames/anvil/TemperingMinigame.js';
import { ForgeStateMachine } from './ForgeStateMachine.js';

export class Game {
    constructor() {
        this.isRunning = false;
        this.lastTime = 0;
        
        // Arquitetura Base
        this.events = new EventManager();
        this.state = new StateManager(this.events);
        
        // Máquina de Estados da Forja (Central)
        this.fsm = new ForgeStateMachine(this);
        
        this.ui = new UIManager(this.events, this.state);
        this.interactions = new InteractionManager(this.events);
        this.tooltips = new TooltipManager();
        this.forgeMenu = new ForgeMenu(this.events, this.fsm);
        
        // Minigames
        this.hammeringMinigame = new HammeringMinigame(this.events, this.state, this.particleSystem, this.fsm);
        this.temperingMinigame = new TemperingMinigame(this.events, this.state, this.fsm);
        
        // Sistemas
        this.particleSystem = new ParticleSystem();
        this.audioSystem = new AudioSystem(this.events);
    }

    init() {
        this.setupEvents();
        
        this.isRunning = true;
        requestAnimationFrame((time) => this.loop(time));
        
        console.log('Blacksmith Legend - Engine Modular Inicializada.');
    }

    setupEvents() {
        // Exemplo de integração central: o ambiente pede para emitir fumaça/faísca
        this.events.on('STATION_FOCUSED', (station) => {
            console.log(`Focou na estação: ${station}`);
            if (station === 'forge') {
                this.events.emit('SPAWN_SPARK');
            }
        });

        this.events.on('SPAWN_SPARK', () => {
            this.particleSystem.spawnSpark();
        });

        this.events.on('SPAWN_GOLD_SPARK', () => {
            this.particleSystem.spawnGoldSpark();
        });

        this.events.on('SPAWN_BLACK_SMOKE', () => {
            this.particleSystem.spawnBlackSmoke();
        });

        this.events.on('SPAWN_GRAY_SMOKE', () => {
            this.particleSystem.spawnGraySmoke();
        });
    }

    loop(currentTime) {
        if (!this.isRunning) return;

        const deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;

        this.update(deltaTime, currentTime);
        this.render();

        requestAnimationFrame((time) => this.loop(time));
    }

    update(deltaTime, currentTime) {
        // Atualizações lógicas baseadas no tempo irão aqui
        this.particleSystem.update(currentTime);
    }

    render() {
        // Atualizações visuais frame a frame que não dependem da UI baseada em DOM irão aqui
    }
}
