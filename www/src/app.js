import { Banco } from '../model/database.js';
import { Util } from '../utils/Utils.js';
import { INDICADORES } from '../utils/indicadores.js';
import { Producao } from '../controller/Producao.js';
import { Navegacao } from '../controller/Navegacao.js';
import { StatusBanco } from '../view/StatusBanco.js';

import { Ocorrencias } from '../controller/Ocorrencias.js';
import { Historico } from '../controller/Historico.js';
import { Dashboard } from '../view/Dashboard.js';
import { Sidebar } from '../view/Sidebar.js';
import { Rolagem } from '../service/rolagem.js';
import { IndicadoresAfetados } from '../view/IndicadoresAfetados.js';

import { etanol } from '../view/Etanol.js';

export class App {
    static iniciar() {
        this.prepararTela();
        Sidebar.iniciar();
        Rolagem.iniciar();

        const obterDia = () => Navegacao.dia;
        Navegacao.iniciar(() => this.atualizar());
        Producao.iniciar(obterDia, () => this.atualizar());
        Ocorrencias.iniciar(obterDia, async registro => {
            if (await Navegacao.mudarData(registro.date)) Navegacao.abrir('dashboard');
        });
        Historico.iniciar();
        document.getElementById('editarEtanol').onclick = () => {
            Navegacao.abrir('results');
            const indice = INDICADORES.indexOf(etanol);
            const campo = document.querySelector(`#entryRows [data-prod="${indice}"][data-k="actual"]`);
            campo.scrollIntoView({ block: 'center', inline: 'center' });
            campo.focus({ preventScroll: true });
            campo.select();
        };
        document.getElementById('summaryRows').onclick = evento => {
            const botao = evento.target.closest('[data-motivo]');
            if (!botao) return;
            Navegacao.abrir('results');
            const campo = document.getElementById(`reason_${botao.dataset.motivo}`);
            campo.scrollIntoView({ block: 'center' });
            campo.focus({ preventScroll: true });
        };

        this.atualizar();
        Banco.iniciar(
            () => this.atualizar(),
            (tipo, titulo, detalhe) => StatusBanco.mostrar(tipo, titulo, detalhe)
        );
    }

    static prepararTela() {
        document.getElementById('day').value = Navegacao.dia;
        document.getElementById('dayMobile').value = Navegacao.dia;
        document.getElementById('eDate').value = Navegacao.dia;

        IndicadoresAfetados.iniciar();

        const metas = INDICADORES.map(({ curto, meta, unidade }) =>
            `${curto} ${meta.toLocaleString('pt-BR')} ${unidade}`);
        document.getElementById('productionReferences').textContent = `Referências: ${metas.join(' · ')}.`;

        const referencias = INDICADORES.map(indicador => `
            <tr>
                <td><strong>${Util.html(indicador.nome)}</strong></td>
                <td class="direita numero">${Util.numero(indicador.meta)} ${indicador.unidade}</td>
            </tr>
        `);

        document.getElementById('referenceRows').innerHTML = referencias.join('');
    }

    static atualizar() {
        const dia = Navegacao.dia;

        Dashboard.mostrar(Banco.dados, dia, data => Navegacao.mudarData(data));
        Producao.atualizarFormulario(dia);
        Historico.mostrar();
    }
}

