import { Util } from '../utils/Utils.js';
import { INDICADORES } from '../utils/indicadores.js';
import { Tabelas } from '../service/Tabelas.js';
import { Graficos } from '../service/Graficos.js';
import { Eventos } from '../service/Eventos.js';

import { mostrarEtanol } from './Etanol.js';

export class Dashboard {

    static comparar(id, diferenca, formato) {
        const elemento = document.getElementById(id);
        let tipo = 'neutro';
        let texto = '= dia anterior';

        if (diferenca < 0) {
            tipo = 'bom';
            texto = `↓ ${formato(Math.abs(diferenca))}`;
        } else if (diferenca > 0) {
            tipo = 'negativo';
            texto = `↑ ${formato(diferenca)}`;
        }

        elemento.className = `selo ${tipo}`;
        elemento.textContent = texto;
    }

    static atualizarIndicadores(eventos, ontem, valores, totalHistorico) {
        const preenchidos = valores.filter(item => item.porcentagem !== null);
        const percentual = (preenchidos.length / INDICADORES.length) * 100;
        const comImpacto = eventos.filter(evento => evento.possuiImpacto);

        document.getElementById('tabCountDay').textContent = eventos.length;
        document.getElementById('tabCountHist').textContent = totalHistorico;
        document.getElementById('mCount').textContent = eventos.length;
        document.getElementById('mDuration').textContent = Util.horas(Util.somarDuracoes(eventos));
        document.getElementById('mLoss').textContent = comImpacto.length;
        document.getElementById('mFilled').textContent = `${preenchidos.length}/${INDICADORES.length}`;
        document.getElementById('mFilledBadge').textContent = `${Math.round(percentual)}%`;
        document.getElementById('mFilledBar').style.width = `${percentual}%`;

        if (preenchidos.length) {
            const soma = preenchidos.reduce((total, item) => total + item.porcentagem, 0);
            const media = soma / preenchidos.length;
            document.getElementById('mAvgAdh').textContent = `Média: ${Util.numero(media)}%`;
        } else {
            document.getElementById('mAvgAdh').textContent = 'Aguardando';
        }

        const diferencaQuantidade = eventos.length - ontem.length;
        const diferencaDuracao = Util.somarDuracoes(eventos) - Util.somarDuracoes(ontem);

        this.comparar('mCountDelta', diferencaQuantidade, quantidade => `${quantidade}x`);
        this.comparar('mDurationDelta', diferencaDuracao, minutos => Util.horas(minutos));
    }

    static atualizarGraficos(eventos, producao, todos, dia, aoMudarData) {
        const causas = Eventos.totaisPorCausa(eventos);
        const causaPrincipal = [...causas].sort((a, b) => b.valor - a.valor)[0];

        Graficos.aderencia(producao);
        Graficos.rosca(causas);
        Graficos.tendencia(dia, Eventos.tendencia(todos, dia), aoMudarData);
        document.getElementById('bars').innerHTML = Tabelas.barras(causas);

        let resumo = `<p>Sem reduções registradas em ${Util.dataBR(dia)}.</p>`;
        if (eventos.length) {
            resumo = `
                <p><strong>${eventos.length} ocorrência(s)</strong> em ${Util.dataBR(dia)}.</p>
                <p>Causa principal: <strong>${Util.html(causaPrincipal.nome)}</strong>
                    (${causaPrincipal.valor}x).</p>
            `;
        }

        document.getElementById('insights').innerHTML = `<div class="resumo-dia">${resumo}</div>`;
    }

    static linhaResumo(item, indice) {
        
        const { indicador, meta, realizado, porcentagem } = item;
        const desvio = porcentagem === null ? null : realizado - meta;
        let classeDesvio = 'valor-neutro';
        let textoDesvio = '—';

        if (desvio !== null) {
            classeDesvio = desvio >= 0 ? 'valor-positivo' : 'valor-negativo';
            textoDesvio = `${desvio > 0 ? '+' : ''}${Util.numero(desvio)}`;
        }

        return `
            <tr>
                <td><strong>${Util.html(indicador.nome)}</strong>
                    ${desvio < 0 ? `<div class="motivo-resumo">
                        ${item.reason ? `<p>${Util.html(item.reason)}</p>` : ''}
                        <button type="button" data-motivo="${indice}">${item.reason ? 'Editar motivo' : 'Aguardando motivo...'}</button>
                    </div>` : ''}
                </td>
                <td class="direita numero">${Util.numero(meta)} ${indicador.unidade}</td>
                <td class="direita numero">${Util.numero(realizado)}</td>
                <td class="direita numero ${classeDesvio}">${textoDesvio}</td>
                <td class="direita">${Tabelas.selo(porcentagem)}</td>
            </tr>
        `;
    }

    static atualizarTabelas(eventos, valores, todos) {
        const linhas = valores.map((item, indice) => this.linhaResumo(item, indice));
        const recentes = [...todos]
            .sort((a, b) => {
                const instante = item => Date.parse(item.created) || 0;
                return instante(b) - instante(a) || Eventos.ordenarPorData(a, b);
            })
            .slice(0, 5);

        document.getElementById('summaryRows').innerHTML = linhas.join('');
        document.getElementById('dailyEvents').innerHTML = Tabelas.ocorrencias(eventos);
        document.getElementById('recentEvents').innerHTML = Tabelas.ocorrencias(recentes);
    }

    static mostrar(dados, dia, aoMudarData) {
        const todos = Eventos.agruparOcorrencias(dados.events);
        const eventos = Eventos.doDia(todos, dia);
        const ontem = Eventos.doDia(todos, Util.mudarDia(dia, -1));
        const producao = dados.production[dia] || {};
        const valores = INDICADORES.map(indicador => ({
            indicador,
            reason: producao[indicador.nome]?.reason,
            ...Util.valores(indicador, producao[indicador.nome] || {})
        }));

        document.getElementById('selectedDateLabel').textContent =
            `Data selecionada: ${Util.dataBR(dia)}`;

        mostrarEtanol(dados.production, dia);
        this.atualizarIndicadores(eventos, ontem, valores, todos.length);
        this.atualizarGraficos(eventos, producao, todos, dia, aoMudarData);
        this.atualizarTabelas(eventos, valores, todos);
    }
}
