export class Sidebar {
    static abrir() {
        document.getElementById('sidebar').classList.remove('-translate-x-full');
        document.getElementById('sidebarOverlay').classList.remove('hidden');
        document.getElementById('sidebarOpen').setAttribute('aria-expanded', 'true');
    }

    static fechar() {
        document.getElementById('sidebar').classList.add('-translate-x-full');
        document.getElementById('sidebarOverlay').classList.add('hidden');
        document.getElementById('sidebarOpen').setAttribute('aria-expanded', 'false');
    }

    static iniciar() {
        document.getElementById('sidebarOpen').onclick = () => this.abrir();
        document.getElementById('sidebarClose').onclick = () => this.fechar();
        document.getElementById('sidebarOverlay').onclick = () => this.fechar();

        document.querySelectorAll('#mainNav [data-tab]').forEach(botao => {
            botao.addEventListener('click', () => this.fechar());
        });

        document.addEventListener('keydown', evento => {
            if (evento.key === 'Escape') {
                this.fechar();
            }
        });
    }
}
