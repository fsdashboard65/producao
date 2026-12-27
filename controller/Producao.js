import { Tabelas } from '../service/Tabelas.js';
import { Banco } from '../model/database.js';
import { Util } from '../utils/Utils.js';
import { Avisos } from '../src/Avisos.js';
import { INDICADORES } from '../utils/indicadores.js';

export class Producao {
    static alterada = false;
    static base = {};
    static revisao = 0;

    static abaixo(indicador, registro) {
        const { meta, realizado, porcentagem } = Util.valores(indicador, registro);
        return porcentagem !== null && realizado < meta;
    }

    static linhaTabela(indicador, indice, registro) {
        const { porcentagem } = Util.valores(indicador, registro);
        const meta = registro.target ?? indicador.meta;
        const realizado = registro.actual ?? '';
        const nome = Util.html(indicador.nome);




        return `
            <tr>
                <td><strong>${nome}</strong></td>
                <td class="direita numero">${Util.numero(indicador.meta)} ${indicador.unidade}</td>
                <td class="direita">
                    <input type="text" inputmode="decimal" data-prod="${indice}" data-k="target"
                        value="${Util.html(meta)}"
                        aria-label="Meta de ${nome}">
                </td>
                <td class="direita">
                    <input type="text" inputmode="decimal" data-prod="${indice}" data-k="actual"
                        value="${Util.html(realizado)}"
                        aria-label="Realizado de ${nome}">
                </td>
                <td class="direita" id="entryPct_${indice}">${Tabelas.selo(porcentagem)}</td>
            </tr>
            <tr class="motivo" id="motivo_${indice}" ${this.abaixo(indicador, registro) ? '' : 'hidden'}>
                <td colspan="5">
                    <label for="reason_${indice}">${nome} · Por que a meta não foi atingida? (*Obrigatorio)</label>
                    <textarea required id="reason_${indice}" data-prod="${indice}" rows="2"
                        placeholder="Ex.: parada para manutenção por 2 horas.">${Util.html(registro.reason ?? '')}</textarea>
                </td>
            </tr>
        `;
    }

    static mostrar(dia) {
        const producaoDoDia = Banco.dados.production[dia] || {};
        this.base = producaoDoDia;
        this.revisao++;
        const linhas = INDICADORES.map((indicador, indice) => {
            const registro = producaoDoDia[indicador.nome] || {};
            return this.linhaTabela(indicador, indice, registro);
        });

        document.getElementById('entriesRemoteNotice').classList.add('escondido');
        document.getElementById('entryRows').innerHTML = linhas.join('');
    }

    static calcularLinha(indice) {
        const campoMeta = document.querySelector(
            `#entryRows [data-prod="${indice}"][data-k="target"]`
        );
        const campoRealizado = document.querySelector(
            `#entryRows [data-prod="${indice}"][data-k="actual"]`
        );

        const { meta, realizado, porcentagem } = Util.valores(INDICADORES[indice], {
            target: campoMeta.value, actual: campoRealizado.value
        });
        document.getElementById(`motivo_${indice}`).hidden = porcentagem === null || realizado >= meta;
        document.getElementById(`entryPct_${indice}`).innerHTML = Tabelas.selo(porcentagem);
    }

    static preencherBase() {
        let quantidade = 0;
        const campos = document.querySelectorAll('#entryRows [data-k="target"]');

        campos.forEach(campo => {
            if (campo.value !== '') {
                return;
            }

            const indicador = INDICADORES[Number(campo.dataset.prod)];
            campo.value = indicador.meta;
            this.calcularLinha(campo.dataset.prod);
            this.revisao++;
            this.alterada = true;
            quantidade++;
        });

        const mensagem = quantidade
            ? `${quantidade} meta(s) preenchida(s).`
            : 'As metas já estão preenchidas.';

        Avisos.mostrar(mensagem);
    }

    static lerFormulario() {
        const resultado = {};

        for (const indicador of INDICADORES) {
            resultado[indicador.nome] = { target: '', actual: '' };
        }

        for (const campo of document.querySelectorAll('#entryRows input')) {
            const indicador = INDICADORES[Number(campo.dataset.prod)];
            const texto = campo.value.trim();
            const valor = texto === '' ? '' : Util.normalizarDecimal(texto);
            if (campo.validity?.badInput || valor === null) {
                campo.focus();
                const tipo = campo.dataset.k === 'target' ? 'Meta' : 'Realizado';
                throw new Error(`${tipo} de ${indicador.nome}: informe zero ou um número positivo, como 120,50.`);
            }
            resultado[indicador.nome][campo.dataset.k] = valor;
        }

        INDICADORES.forEach((indicador, indice) => {
            const registro = resultado[indicador.nome];
            if (!this.abaixo(indicador, registro)) return;
            const motivo = document.getElementById(`reason_${indice}`).value.trim();
            if (motivo) registro.reason = motivo;
        });
        return resultado;
    }



    static async salvar(dia, aoSalvar) {
        const botao = document.getElementById('saveResults');
        if (botao.disabled) return;
        const revisao = this.revisao;
        const base = this.base;
        let resultado;
        try {
            resultado = this.lerFormulario();
            for (const [indice, indicador] of INDICADORES.entries()) {
                const registro = resultado[indicador.nome];
                if (this.abaixo(indicador, registro) && !registro.reason) {
                    document.getElementById(`reason_${indice}`).focus();
                    throw new Error(`Informe o motivo pelo qual a meta de ${indicador.nome} não foi atingida.`);
                }
            }
        } catch (erro) {
            Avisos.mostrar(erro.message, 'aviso');
            return;
        }

        botao.disabled = true;
        try {
            await Banco.salvarProducao(dia, base, resultado);
            if (this.base === base) this.base = resultado;
            if (this.revisao === revisao) {
                this.alterada = false;
                document.getElementById('entriesRemoteNotice').classList.add('escondido');
            }
        } catch (erro) {
            Avisos.mostrar(erro.message || 'Falha ao salvar.', 'erro');
            return;
        } finally {
            botao.disabled = false;
        }
        try {
            await aoSalvar();
            Avisos.mostrar(`Produção de ${Util.dataBR(dia)} salva.`);
        } catch {
            Avisos.mostrar('Produção salva. Recarregue o painel para visualizar.', 'aviso');
        }
    }

    static iniciar(obterDia, aoSalvar) {
        document.getElementById('entryRows').oninput = evento => {
            const campo = evento.target;

            if (!campo.matches('[data-prod]')) return;

            this.revisao++;
            this.alterada = true;
            if (campo.dataset.k) this.calcularLinha(campo.dataset.prod);
        };

        document.getElementById('applyReference').onclick = () => this.preencherBase();
        document.getElementById('saveResults').onclick = () => this.salvar(obterDia(), aoSalvar);
        document.getElementById('refreshEntriesBtn').onclick = () => {
            this.alterada = false;
            this.mostrar(obterDia());
            Avisos.mostrar('Valores atualizados do Firebase.');
        };
    }

    static atualizarFormulario(dia) {
        const aviso = document.getElementById('entriesRemoteNotice');

        if (!this.alterada) {
            this.mostrar(dia);
            return;
        }
        const mudou = Banco.mudouProducao(this.base, Banco.dados.production[dia], INDICADORES.map(i => i.nome));
        aviso.classList.toggle('escondido', !mudou);
    }
}

