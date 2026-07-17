import { Game } from './core/Game.js';

// Ponto de entrada da aplicação
document.addEventListener('DOMContentLoaded', () => {
    console.log('Inicializando Blacksmith Legend...');
    
    const game = new Game();
    game.init();
});
