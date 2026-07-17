export class UIManager {
    constructor(eventManager, stateManager) {
        this.events = eventManager;
        this.state = stateManager;
        
        this.elements = {
            gold: document.getElementById('gold-display'),
            rep: document.getElementById('rep-display'),
            day: document.getElementById('day-display'),
            energyFill: document.getElementById('energy-fill')
        };

        this.setupListeners();
        this.updateAll();
    }

    setupListeners() {
        // Escuta os eventos do sistema para atualizar a interface sem acoplamento
        this.events.on('GOLD_CHANGED', (newGold) => {
            this.updateGold(newGold);
        });

        this.events.on('ENERGY_CHANGED', (data) => {
            this.updateEnergy(data.current, data.max);
        });

        this.events.on('STATE_CHANGED_REPUTATION', (newRep) => {
            if (this.elements.rep) this.elements.rep.textContent = newRep;
        });

        // Adicionar eventos de clique nos painéis da oficina
        const forge = document.getElementById('station-forge');
        if (forge) {
            forge.addEventListener('click', () => {
                this.events.emit('INTERACTION_FORGE_CLICKED');
            });
        }
    }

    updateAll() {
        const currentState = this.state.getState();
        this.updateGold(currentState.gold);
        this.updateEnergy(currentState.energy, currentState.maxEnergy);
        if (this.elements.rep) this.elements.rep.textContent = currentState.reputation;
        if (this.elements.day) this.elements.day.textContent = `Dia ${currentState.day} - ${currentState.timeOfDay}`;
    }

    updateGold(goldAmount) {
        if (this.elements.gold) {
            this.elements.gold.textContent = goldAmount;
            
            // Pequena animação de feedback visual ao ganhar/gastar ouro
            this.elements.gold.style.color = '#fff';
            this.elements.gold.style.transform = 'scale(1.2)';
            setTimeout(() => {
                this.elements.gold.style.color = '';
                this.elements.gold.style.transform = 'scale(1)';
            }, 200);
        }
    }

    updateEnergy(current, max) {
        if (this.elements.energyFill) {
            const percentage = (current / max) * 100;
            this.elements.energyFill.style.width = `${percentage}%`;
            
            if (percentage <= 20) {
                this.elements.energyFill.style.background = 'linear-gradient(90deg, #e74c3c, #c0392b)';
            } else {
                this.elements.energyFill.style.background = 'linear-gradient(90deg, #27ae60, #2ecc71)';
            }
        }
    }
}
