import { Tabelas } from '../service/Tabelas.js';
import { Banco } from '../model/database.js';
import { Util } from '../utils/Utils.js';
import { Avisos } from '../src/Avisos.js';
import { INDICADORES } from '../utils/indicadores.js';

export class Producao {
    static alterada = false;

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
                    <input type="number" data-prod="${indice}" data-k="target"
                        min="0" step="any" value="${Util.html(meta)}"
                        aria-label="Meta de ${nome}">
                </td>
                <td class="direita">
                    <input type="number" data-prod="${indice}" data-k="actual"
                        min="0" step="any" value="${Util.html(realizado)}"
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

        const meta = Number(campoMeta.value);
        const realizado = Number(campoRealizado.value);
        const dadosValidos = campoMeta.value !== '' && meta > 0 && campoRealizado.value !== '';
        const porcentagem = dadosValidos ? (realizado / meta) * 100 : null;

        document.getElementById(`motivo_${indice}`).hidden = !this.abaixo(INDICADORES[indice], {
            target: campoMeta.value, actual: campoRealizado.value
        });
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
            const valor = campo.value.trim();
            const numero = Number(valor);

            if (valor !== '' && (!Number.isFinite(numero) || numero < 0)) {
                campo.focus();
                throw new Error('Preencha apenas valores maiores ou iguais a zero.');
            }

            const indicador = INDICADORES[Number(campo.dataset.prod)];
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
        let resultado;




        try {


            const textAreas = document.querySelectorAll(
                '#entryRows tr:not([hidden]) textarea[required]:enabled'
            );

        
          
            
            for (const campo of textAreas) {
              
                if (!campo.value.trim()) {
                    const indicador = INDICADORES[Number(campo.dataset.prod)]
                    throw new Error( `Preenchimento obrigatório! Informe o motivo pelo qual a meta de ${indicador.nome} não foi atingida.`,
                'aviso');
                }
            }






            resultado = this.lerFormulario();
        } catch (erro) {
            Avisos.mostrar(erro.message, 'aviso');
            return;
        }

        const botao = document.getElementById('saveResults');
        botao.disabled = true;

        try {
            await Banco.salvar(`production/${Util.chave(dia)}`, resultado);

            this.alterada = false;
            document.getElementById('entriesRemoteNotice').classList.add('escondido');
            Avisos.mostrar(`Produção de ${Util.dataBR(dia)} salva.`);
            aoSalvar();
        } catch (erro) {
            Avisos.mostrar(erro.message || 'Falha ao salvar.', 'erro');
        } finally {
            botao.disabled = false;
        }
    }

    static iniciar(obterDia, aoSalvar) {
        document.getElementById('entryRows').oninput = evento => {
            const campo = evento.target;

            if (!campo.matches('[data-prod]')) return;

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

    static atualizarFormulario(dia, remoto) {
        const aviso = document.getElementById('entriesRemoteNotice');

        if (remoto && this.alterada) {
            aviso.classList.remove('escondido');
            return;
        }

        if (!this.alterada) this.mostrar(dia);
    }
}

