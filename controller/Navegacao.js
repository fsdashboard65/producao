import { Util } from '../utils/Utils.js';
import { Avisos } from '../src/Avisos.js';
import { Producao } from '../controller/Producao.js';

import { PAGINAS } from '../utils/indicadores.js';

export class Navegacao {
    static dia = Util.hoje();

    static iniciar(aoAtualizar) {
        this.aoAtualizar = aoAtualizar;
        this.sincronizarCamposData();
        document.querySelectorAll('[data-tab]').forEach(botao => {
            botao.onclick = () => this.abrir(botao.dataset.tab);
        });

        document.querySelectorAll('[data-goto]').forEach(botao => {
            botao.onclick = () => this.abrir(botao.dataset.goto);
        });

        document.getElementById('day').onchange = evento => {
            this.mudarData(evento.target.value);
        };

        document.getElementById('dayMobile').onchange = evento => {
            this.mudarData(evento.target.value);
        };

        document.getElementById('today').onclick = () => {
            this.mudarData(Util.hoje());
        };
    }

    static abrir(pagina) {
        if (!PAGINAS[pagina]) {
            return;
        }

        Object.keys(PAGINAS).forEach(id => {
            document.getElementById(id).classList.toggle('escondido', id !== pagina);
        });

        document.querySelectorAll('[data-tab]').forEach(botao => {
            botao.classList.toggle('ativo', botao.dataset.tab === pagina);
        });

        document.getElementById('pageTitle').textContent = PAGINAS[pagina].titulo;
        document.getElementById('pageSub').textContent = PAGINAS[pagina].subtitulo;

        this.aoAtualizar();
    }

    static async mudarData(novaData) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(novaData || '')) {
            this.sincronizarCamposData();
            return false;
        }

        if (novaData === this.dia) {
            this.sincronizarCamposData();
            return true;
        }

        if (Producao.alterada) {
            const confirmou = await Avisos.confirmar(
                'Descartar alterações?',
                'Há valores de produção editados e ainda não salvos.',
                true
            );

            if (!confirmou) {
                this.sincronizarCamposData();
                return false;
            }
        }

        this.dia = novaData;
        Producao.alterada = false;
        this.sincronizarCamposData();
        if (!document.getElementById('eventForm').dataset.rascunho) {
            document.getElementById('eDate').value = this.dia;
        }
        this.aoAtualizar();

        return true;
    }

    static sincronizarCamposData() {
        document.getElementById('day').value = this.dia;
        document.getElementById('dayMobile').value = this.dia;
    }
}
