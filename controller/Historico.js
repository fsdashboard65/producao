import { Banco } from '../model/database.js';
import { Util } from '../utils/Utils.js';
import { Avisos } from '../src/Avisos.js';
import { Tabelas } from '../service/Tabelas.js';
import { Eventos } from '../service/Eventos.js';
import { Csv } from '../service/Csv.js';

export class Historico {

    static filtradas() {
        const inicio = document.getElementById('filterFrom').value;
        const fim = document.getElementById('filterTo').value;
        const causa = document.querySelector('[name="filterCause"]:checked')?.value ?? '';

        return Eventos.filtrar(Banco.dados.events, inicio, fim, causa);
    }

    static mostrar() {
        const eventos = Eventos.agruparOcorrencias(this.filtradas());
        const quantidades = Eventos.totaisPorCausa(eventos);
        const duracoes = Eventos.totaisPorCausa(eventos, true);

        quantidades.sort((a, b) => b.valor - a.valor);
        duracoes.sort((a, b) => b.valor - a.valor);

        document.getElementById('totalHistory').textContent = `${eventos.length} ocorrência(s)`;
        document.getElementById('paretoCount').innerHTML = Tabelas.barras(quantidades);
        document.getElementById('paretoTime').innerHTML = Tabelas.barras(duracoes, true);
        document.getElementById('historyEvents').innerHTML = Tabelas.ocorrencias(eventos, true);
    }

    static async excluir(id) {
        const confirmou = await Avisos.confirmar(
            'Excluir ocorrência?',
            'O registro será apagado do Firebase definitivamente.',
            true
        );

        if (!confirmou) {
            return;
        }

        try {
            await Banco.excluir(`events/${Util.chave(id)}`);
            Avisos.mostrar('Ocorrência excluída.');
        } catch (erro) {
            Avisos.mostrar(erro.message || 'Erro ao excluir.', 'erro');
        }
    }

    static limparFiltros() {
        document.getElementById('filterFrom').value = '';
        document.getElementById('filterTo').value = '';
        document.querySelector('[name="filterCause"][value=""]').checked = true;
        this.mostrar();
    }

    static iniciar() {
        ['filterFrom', 'filterTo'].forEach(id => {
            document.getElementById(id).onchange = () => this.mostrar();
        });

        document.querySelectorAll('[name="filterCause"]').forEach(campo => {
            campo.onchange = () => this.mostrar();
        });

        document.getElementById('clearFilters').onclick = () => this.limparFiltros();
        document.getElementById('exportCsv').onclick = () => Csv.exportar(this.filtradas());
        document.getElementById('historyEvents').onclick = evento => {
            const botao = evento.target.closest('[data-del]');
            if (botao) this.excluir(botao.dataset.del);
        };
    }
}
