export class InteractionManager {
    constructor(eventManager) {
        this.events = eventManager;
        
        // Elementos do DOM
        this.scene = document.getElementById('scene');
        this.overlayContainer = document.getElementById('camera-overlay');
        this.btnBack = document.getElementById('btn-back');
        this.panels = {
            forge: document.getElementById('panel-forge'),
            anvil: document.getElementById('panel-anvil'),
            workbench: document.getElementById('panel-workbench')
        };
        
        this.stations = {
            forge: document.getElementById('station-forge'),
            anvil: document.getElementById('station-anvil'),
            workbench: document.getElementById('station-workbench'),
            door: document.getElementById('station-door')
        };

        this.currentFocus = null;

        this.bindEvents();
    }

    bindEvents() {
        // Interações com as estações
        Object.entries(this.stations).forEach(([key, element]) => {
            if (element) {
                element.addEventListener('click', (e) => {
                    e.stopPropagation(); // Previne fechar imediatamente
                    this.focusStation(key);
                });
            }
        });

        // Escuta requisições de foco externas (ex: cinemáticas)
        this.events.on('REQUEST_STATION_FOCUS', (stationKey) => {
            if (!stationKey) {
                this.resetFocus();
            } else {
                this.focusStation(stationKey);
            }
        });

        // Botão de voltar
        if (this.btnBack) {
            this.btnBack.addEventListener('click', () => {
                this.resetFocus();
            });
        }
    }

    focusStation(stationKey) {
        if (this.currentFocus === stationKey) return;
        this.currentFocus = stationKey;

        // 1. Aplica a classe de zoom no cenário
        this.scene.className = `camera-zoom-${stationKey}`;
        
        // 2. Mostra a camada de overlay global
        if (this.overlayContainer) {
            this.overlayContainer.classList.remove('hidden');
        }

        // 3. Oculta todos os painéis primeiro
        Object.values(this.panels).forEach(panel => {
            if (panel) panel.classList.add('hidden');
        });

        // 4. Mostra o painel específico da estação (se existir)
        const activePanel = this.panels[stationKey];
        if (activePanel) {
            activePanel.classList.remove('hidden');
        }

        // 5. Dispara evento global para o sistema saber onde o jogador está
        this.events.emit(`STATION_FOCUSED`, stationKey);
    }

    resetFocus() {
        this.currentFocus = null;

        // 1. Remove qualquer classe de zoom do cenário
        this.scene.className = '';
        
        // 2. Oculta a camada de overlay global
        if (this.overlayContainer) {
            this.overlayContainer.classList.add('hidden');
        }

        // 3. Oculta todos os painéis
        Object.values(this.panels).forEach(panel => {
            if (panel) panel.classList.add('hidden');
        });

        this.events.emit(`STATION_DEFOCUSED`);
    }
}
