export const ForgeStates = {
    OFFICE: 'OFFICE',
    SELECT_MATERIAL: 'SELECT_MATERIAL',
    HEATING: 'HEATING',
    CASTING: 'CASTING',
    CASTING_FINISHED: 'CASTING_FINISHED',
    MOVE_TO_ANVIL: 'MOVE_TO_ANVIL',
    FORGING: 'FORGING',
    TEMPERING: 'TEMPERING',
    FINISH: 'FINISH'
};

export class ForgeStateMachine {
    constructor(game) {
        this.game = game;
        this.events = game.events;
        this.stateManager = game.state;
        
        this.currentState = ForgeStates.OFFICE;
        console.log(`[STATE] ${this.currentState}`);
        this.stateData = {};
        
        this.setupGlobalStateListeners();
    }
    
    setupGlobalStateListeners() {
        // Escuta gatilhos externos do jogo para iniciar fluxo
        this.events.on('START_FORGE_FLOW', (data) => {
            this.transitionTo(ForgeStates.SELECT_MATERIAL, data);
        });

        this.events.on('FORGE_MATERIAL_SELECTED', (data) => {
            this.transitionTo(ForgeStates.HEATING, data);
        });

        this.events.on('FORGE_HEATING_SUCCESS', (data) => {
            this.transitionTo(ForgeStates.CASTING, data);
        });

        this.events.on('FORGE_CASTING_COMPLETE', (data) => {
            this.transitionTo(ForgeStates.CASTING_FINISHED, data);
        });

        this.events.on('FORGE_MOVE_BLADE_TO_ANVIL', (data) => {
            this.transitionTo(ForgeStates.MOVE_TO_ANVIL, data);
        });

        this.events.on('FORGE_START_HAMMERING', (data) => {
            this.transitionTo(ForgeStates.FORGING, data);
        });

        this.events.on('FORGE_HAMMERING_COMPLETE', (data) => {
            this.transitionTo(ForgeStates.TEMPERING, data);
        });

        this.events.on('FORGE_TEMPERING_COMPLETE', (data) => {
            this.transitionTo(ForgeStates.FINISH, data);
        });

        this.events.on('FORGE_FLOW_RESET', () => {
            this.transitionTo(ForgeStates.OFFICE);
        });
    }
    
    transitionTo(nextState, data = {}) {
        const previousState = this.currentState;
        
        this.exitState(previousState);
        
        this.currentState = nextState;
        this.stateData = { ...this.stateData, ...data };
        
        console.log(`[STATE] ${nextState}`);
        this.enterState(nextState, previousState);
    }
    
    enterState(state, fromState) {
        this.events.emit('FSM_STATE_CHANGED', { current: state, previous: fromState, data: this.stateData });
        
        switch (state) {
            case ForgeStates.OFFICE:
                // Destrói todo e qualquer objeto temporário ou fantasma no DOM
                this.destroyAllSpasms();
                
                // Força o reset da câmera para a visão geral da oficina
                this.events.emit('REQUEST_STATION_FOCUS', null);
                
                // Reseta variáveis temporárias do estado
                this.stateData = {};
                break;
                
            case ForgeStates.SELECT_MATERIAL:
                this.events.emit('REQUEST_STATION_FOCUS', 'forge');
                break;
                
            case ForgeStates.HEATING:
                // O ForgeMenu cuida do minigame de fole de ar de forma reativa
                break;
                
            case ForgeStates.CASTING:
                // Desfoca e oculta os painéis normais
                document.body.classList.add('focus-pouring');
                this.events.emit('PLAY_SOUND', 'bellows');
                break;
                
            case ForgeStates.CASTING_FINISHED:
                // Animação terminou e a lâmina bruta quente está no molde aberto
                this.transitionTo(ForgeStates.MOVE_TO_ANVIL);
                break;
                
            case ForgeStates.MOVE_TO_ANVIL:
                console.log("Entering MOVE_TO_ANVIL");
                // Ativa a transição cinemática de mover a espada do molde até a bigorna
                break;
                
            case ForgeStates.FORGING:
                console.log("Entering FORGING");
                // Remove o foco da fundição do body
                document.body.classList.remove('focus-pouring');
                
                // Garante foco imersivo visual na bigorna
                this.events.emit('REQUEST_STATION_FOCUS', 'anvil');
                break;
                
            case ForgeStates.TEMPERING:
                // Entra na fase de têmpera no barril de água
                this.events.emit('REQUEST_STATION_FOCUS', 'cooling');
                break;
                
            case ForgeStates.FINISH:
                // Exibe os resultados e salvar
                break;
        }
    }
    
    exitState(state) {
        switch (state) {
            case ForgeStates.OFFICE:
                break;
            case ForgeStates.FORGING:
                // Destrói martelo, pontos brilhantes, marcas e a espada física da bigorna
                this.destroySelector('.custom-hammer');
                this.destroySelector('.anvil-hotspot');
                this.destroySelector('.interactive-sword');
                this.destroySelector('.hit-success-mark');
                this.destroySelector('.hit-miss-mark');
                break;
            case ForgeStates.TEMPERING:
                this.destroySelector('.tempering-sword');
                break;
            case ForgeStates.FINISH:
                this.destroySelector('.result-plaque-container');
                this.destroyAllSpasms();
                break;
        }
    }
    
    destroySelector(selector) {
        document.querySelectorAll(selector).forEach(el => el.remove());
    }
    
    destroyAllSpasms() {
        const selectors = [
            '.anvil-rough-sword',
            '.interactive-sword',
            '.tempering-sword',
            '.result-plaque-container',
            '.custom-hammer',
            '.anvil-hotspot',
            '.game-spark',
            '.game-smoke',
            '.casting-environment',
            '.casting-ambient-light',
            '.hammer-counter-hud'
        ];
        selectors.forEach(selector => this.destroySelector(selector));
        
        // Remove classes utilitárias globais do body
        document.body.classList.remove('focus-pouring', 'victory-shake', 'failure-descend');

        // Restaura explicitamente o estado pristine do cenário, câmera, camadas e bigorna
        const scene = document.getElementById('scene');
        if (scene) {
            scene.className = '';
            scene.style.transform = '';
            scene.style.scale = '';
            scene.style.translate = '';
            scene.style.filter = '';
        }

        const layers = document.querySelectorAll('#scene .layer');
        layers.forEach(layer => {
            layer.style.transform = '';
            layer.style.scale = '';
            layer.style.translate = '';
            layer.style.filter = '';
            layer.style.opacity = '';
        });

        const anvil = document.getElementById('station-anvil');
        if (anvil) {
            anvil.classList.remove('casting-hidden', 'casting-fade-in');
            anvil.style.transform = '';
            anvil.style.opacity = '';
            anvil.style.display = '';
            
            const anvilContainer = anvil.querySelector('.cinematic-anvil-container');
            if (anvilContainer) {
                anvilContainer.classList.remove('minigame-entrance', 'anvil-impact-vibrate', 'casting-fade-in');
                anvilContainer.style.transform = '';
                anvilContainer.style.opacity = '';
            }
        }
    }
}
