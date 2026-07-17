export class StateManager {
    constructor(eventManager) {
        this.events = eventManager;
        this.state = this.getDefaultState();
        this.load();
    }

    getDefaultState() {
        return {
            gold: 150,
            reputation: 0,
            day: 1,
            timeOfDay: 'Manhã',
            energy: 100,
            maxEnergy: 100,
            inventory: {
                materials: {},
                weapons: []
            },
            upgrades: {}
        };
    }

    /**
     * Atualiza um valor no estado e emite um evento de mudança.
     */
    update(key, value) {
        this.state[key] = value;
        this.events.emit(`STATE_CHANGED_${key.toUpperCase()}`, value);
        this.events.emit('STATE_UPDATED', this.state);
    }

    /**
     * Adiciona ou subtrai ouro.
     */
    addGold(amount) {
        this.state.gold += amount;
        this.events.emit('GOLD_CHANGED', this.state.gold);
        this.save();
    }

    /**
     * Adiciona ou subtrai energia.
     */
    modifyEnergy(amount) {
        this.state.energy = Math.max(0, Math.min(this.state.maxEnergy, this.state.energy + amount));
        this.events.emit('ENERGY_CHANGED', { current: this.state.energy, max: this.state.maxEnergy });
        this.save();
    }

    /**
     * Retorna uma cópia do estado atual para evitar mutações diretas.
     */
    getState() {
        return JSON.parse(JSON.stringify(this.state));
    }

    save() {
        try {
            localStorage.setItem('forgeLegend_save', JSON.stringify(this.state));
            this.events.emit('GAME_SAVED');
        } catch (e) {
            console.error('Erro ao salvar o jogo', e);
        }
    }

    load() {
        try {
            const savedData = localStorage.getItem('forgeLegend_save');
            if (savedData) {
                const parsed = JSON.parse(savedData);
                this.state = { ...this.getDefaultState(), ...parsed };
                console.log('Jogo carregado com sucesso');
            }
        } catch (e) {
            console.error('Erro ao carregar o save, iniciando novo jogo', e);
            this.state = this.getDefaultState();
        }
    }

    reset() {
        this.state = this.getDefaultState();
        this.save();
        this.events.emit('GAME_RESET');
    }
}
