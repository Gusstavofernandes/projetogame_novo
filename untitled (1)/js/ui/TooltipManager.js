export class TooltipManager {
    constructor() {
        this.tooltip = document.getElementById('global-tooltip');
        this.titleEl = this.tooltip.querySelector('.tooltip-title');
        this.descEl = this.tooltip.querySelector('.tooltip-desc');
        
        this.bindEvents();
    }

    bindEvents() {
        // Encontra todos os elementos com data-tooltip-title no documento
        // Como o DOM pode mudar, usamos event delegation no body
        document.body.addEventListener('mouseover', (e) => {
            const target = e.target.closest('[data-tooltip-title]');
            if (target) {
                const title = target.getAttribute('data-tooltip-title');
                const desc = target.getAttribute('data-tooltip-desc');
                this.show(title, desc, e);
            }
        });

        document.body.addEventListener('mousemove', (e) => {
            if (!this.tooltip.classList.contains('hidden')) {
                this.move(e);
            }
        });

        document.body.addEventListener('mouseout', (e) => {
            const target = e.target.closest('[data-tooltip-title]');
            if (target) {
                this.hide();
            }
        });
    }

    show(title, desc, e) {
        if (!this.tooltip) return;
        
        this.titleEl.textContent = title;
        if (desc) {
            this.descEl.textContent = desc;
            this.descEl.style.display = 'block';
        } else {
            this.descEl.style.display = 'none';
        }

        this.tooltip.classList.remove('hidden');
        this.move(e);
    }

    move(e) {
        if (!this.tooltip) return;
        
        // Posição baseada no mouse, com offset
        let x = e.clientX + 15;
        let y = e.clientY + 15;

        // Evita que saia da tela
        const rect = this.tooltip.getBoundingClientRect();
        if (x + rect.width > window.innerWidth) {
            x = window.innerWidth - rect.width - 15;
        }
        if (y + rect.height > window.innerHeight) {
            y = window.innerHeight - rect.height - 15;
        }

        this.tooltip.style.left = `${x}px`;
        this.tooltip.style.top = `${y}px`;
        // Garantindo que não use transformações conflitantes via css transform,
        // o css tem transform: translate(15px,15px), removeremos e tratamos apenas top/left aqui
        this.tooltip.style.transform = 'none'; 
    }

    hide() {
        if (!this.tooltip) return;
        this.tooltip.classList.add('hidden');
    }
}
