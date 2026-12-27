import { Util } from '../utils/Utils.js';
import { CORES_CAUSA } from '../utils/indicadores.js';

export class Tabelas {

    static selo(porcentagem) {
        if (porcentagem === null) {
            return '<span class="valor-neutro">—</span>';
        }

        const classe = porcentagem >= 100 ? 'bom' : 'ruim';
        return `<span class="selo ${classe}">${Util.numero(porcentagem)}%</span>`;
    }

    static vazio(mensagem) {
        return `<div class="vazio">${Util.html(mensagem)}</div>`;
    }

    static barras(lista, mostrarTempo = false) {
        const total = lista.reduce((soma, item) => soma + item.valor, 0);

        if (total === 0) {
            return this.vazio('Sem ocorrências para este período.');
        }

        const maior = Math.max(...lista.map(item => item.valor));

        const linhas = lista.map(item => {
            const percentual = Math.round((item.valor / total) * 100);
            const largura = (item.valor / maior) * 100;
            const cor = CORES_CAUSA[item.nome] || '#059669';
            const valor = mostrarTempo ? Util.horas(item.valor) : item.valor;

            return `
                <div class="linha-barra">
                    <div class="linha-barra-topo">
                        <span>${Util.html(item.nome)}</span>
                        <span>${valor} <small>(${percentual}%)</small></span>
                    </div>
                    <div class="barra-fundo">
                        <span style="width:${largura}%;background:${cor}"></span>
                    </div>
                </div>
            `;
        });

        return `<div class="barras">${linhas.join('')}</div>`;
    }

    static botaoExcluir(evento, permitirExcluir) {
        if (!permitirExcluir) return '';

        const agrupado = evento.ids?.length > 1;

        if (agrupado) {
            return `
                <td>
                    <button class="btn btn-perigo" type="button" disabled
                        title="Esta ocorrência reúne vários registros. Exclua os registros individualmente.">
                        Agrupado
                    </button>
                </td>
            `;
        }

        return `
            <td>
                <button class="btn btn-perigo" type="button"
                    data-del="${Util.html(evento.id)}">
                    Excluir
                </button>
            </td>
        `;
    }

    static linhaOcorrencia(evento, permitirExcluir = false) {
        const impactos = evento.impactos?.map(({ valor, unidade }) =>
            valor === null ? '—' : `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 12 })} ${unidade || ''}`.trim()
        ).join('<br>') || Util.numero(evento.impact);
        const cor = CORES_CAUSA[evento.cause] || '#475569';
        const diaSeguinte = evento.next === 'yes' ? ' (+1d)' : '';
        const responsavel = evento.owner
            ? `<br><small>Registro: ${Util.html(evento.owner)}</small>`
            : '';

        return `
            <tr>
                <td class="numero">${Util.dataBR(evento.date)}</td>
                <td>${Util.html(evento.shift)}</td>
                <td>
                    <span class="nome-causa" style="color:${cor}">
                        ${Util.html(evento.cause || 'Sem causa')}
                    </span>
                </td>
                <td class="numero">
                    ${Util.html(evento.start)}–${Util.html(evento.end)}${diaSeguinte}
                </td>
                <td class="numero">
                    <strong>${Util.horas(Util.duracao(evento))}</strong>
                </td>
                <td>${evento.produtosDetalhados?.map(Util.html).join('<br>') || Util.html(evento.product)}</td>
                <td class="direita numero">${impactos}</td>
                <td>${Util.html(evento.note)}${responsavel}</td>
                ${this.botaoExcluir(evento, permitirExcluir)}
            </tr>
        `;
    }

    static ocorrencias(eventos, permitirExcluir = false) {
        if (!Array.isArray(eventos) || !eventos.length) {
            return this.vazio('Nenhuma redução registrada.');
        }

        const linhas = eventos.map(evento =>
            this.linhaOcorrencia(evento, permitirExcluir)
        );

        const colunaAcao = permitirExcluir ? '<th>Ação</th>' : '';

        return `
            <div class="tabela-area">
                <table>
                    <thead>
                        <tr>
                            <th>Data</th>
                            <th>Turno</th>
                            <th>Causa</th>
                            <th>Horário</th>
                            <th>Duração</th>
                            <th>Indicador</th>
                            <th class="direita">Impacto</th>
                            <th>Observações</th>
                            ${colunaAcao}
                        </tr>
                    </thead>
                    <tbody>${linhas.join('')}</tbody>
                </table>
            </div>
        `;
    }
}
