
import { Util } from '../utils/Utils.js';
import {
    INDICADORES, CORES_CAUSA, PAGINAS
} from '../utils/indicadores.js';
export class Tabelas {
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

    static linhaOcorrencia(evento, permitirExcluir = false) {
        const cor = CORES_CAUSA[evento.cause] || '#475569';
        const diaSeguinte = evento.next === 'yes' ? ' (+1d)' : '';
        const responsavel = evento.owner
            ? `<br><small>Registro: ${Util.html(evento.owner)}</small>`
            : '';
        const botaoExcluir = permitirExcluir
            ? `<td><button class="btn btn-perigo" type="button" data-del="${Util.html(evento.id)}">Excluir</button></td>`
            : '';

        return `
            <tr>
                <td class="numero">${Util.dataBR(evento.date)}</td>
                <td>${Util.html(evento.shift)}</td>
                <td><span class="nome-causa" style="color:${cor}">${Util.html(evento.cause)}</span></td>
                <td class="numero">${Util.html(evento.start)}–${Util.html(evento.end)}${diaSeguinte}</td>
                <td class="numero"><strong>${Util.horas(Util.duracao(evento))}</strong></td>
                <td>${Util.html(evento.product)}</td>
                <td class="direita numero">${Util.numero(evento.impact)}</td>
                <td>${Util.html(evento.note)}${responsavel}</td>
                ${botaoExcluir}
            </tr>
        `;
    }

    static ocorrencias(eventos, permitirExcluir = false) {
        if (!eventos.length) {
            return this.vazio('Nenhuma redução registrada.');
        }

        const colunaAcao = permitirExcluir ? '<th>Ação</th>' : '';
        const linhas = eventos.map(evento => this.linhaOcorrencia(evento, permitirExcluir));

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