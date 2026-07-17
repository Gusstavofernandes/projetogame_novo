export class EventManager {
    constructor() {
        this.events = {};
    }

    /**
     * Inscreve-se para ouvir um evento específico.
     * @param {string} eventName - Nome do evento (ex: 'GOLD_CHANGED')
     * @param {Function} listener - Callback a ser executado
     */
    on(eventName, listener) {
        if (!this.events[eventName]) {
            this.events[eventName] = [];
        }
        this.events[eventName].push(listener);
    }

    /**
     * Emite um evento, notificando todos os ouvintes.
     * @param {string} eventName - Nome do evento
     * @param {any} data - Dados opcionais passados para os ouvintes
     */
    emit(eventName, data) {
        if (this.events[eventName]) {
            this.events[eventName].forEach(listener => listener(data));
        }
    }

    /**
     * Remove um ouvinte de um evento.
     * @param {string} eventName - Nome do evento
     * @param {Function} listenerToRemove - Callback a ser removido
     */
    off(eventName, listenerToRemove) {
        if (!this.events[eventName]) return;
        this.events[eventName] = this.events[eventName].filter(
            listener => listener !== listenerToRemove
        );
    }
}
