
import { Util } from '../utils/Utils.js';

import {
    INDICADORES,
    CORES_CAUSA,
    PAGINAS
} from '../utils/indicadores.js';

import { Banco } from '../model/database.js';

export class Tabelas {

    static vazio(mensagem) {
        return `<div class="vazio">${Util.html(mensagem)}</div>`;
    }

    
    static barras(lista, mostrarTempo = false) {

        const total = lista.reduce(
            (soma, item) => soma + item.valor,
            0
        );

        if (total === 0) {
            return this.vazio('Sem ocorrências para este período.');
        }

        const maior = Math.max(
            ...lista.map(item => item.valor)
        );

        const linhas = lista.map(item => {

            const percentual = Math.round(
                (item.valor / total) * 100
            );

            const largura = (item.valor / maior) * 100;

            const cor = CORES_CAUSA[item.nome] || '#059669';

            const valor = mostrarTempo
                ? Util.horas(item.valor)
                : item.valor;

            return `
                <div class="linha-barra">
                    <div class="linha-barra-topo">
                        <span>${Util.html(item.nome)}</span>
                        <span>
                            ${valor}
                            <small>(${percentual}%)</small>
                        </span>
                    </div>

                    <div class="barra-fundo">
                        <span style="width:${largura}%;background:${cor}"></span>
                    </div>
                </div>
            `;
        });

        return `<div class="barras">${linhas.join('')}</div>`;
    }

 
    static normalizar(valor) {
        return String(valor ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

   
    static converterNumero(valor) {

        if (typeof valor === 'number') {
            return Number.isFinite(valor) ? valor : 0;
        }

        const texto = String(valor ?? '0')
            .trim()
            .replace(/\s/g, '');

        const convertido = texto.includes(',')
            ? Number(
                texto.replace(/\./g, '').replace(',', '.')
            )
            : Number(texto);

        return Number.isFinite(convertido)
            ? convertido
            : 0;
    }

 
    static agruparOcorrencias(eventos) {

        const grupos = new Map();

        for (const evento of eventos) {

            // Clave de agrupación
            const chave = JSON.stringify([
                this.normalizar(evento.date),
                this.normalizar(evento.shift),
                this.normalizar(evento.cause),
                this.normalizar(evento.start),
                this.normalizar(evento.end)
            ]);

            const impacto = this.converterNumero(
                evento.impact
            );

            if (!grupos.has(chave)) {

                grupos.set(chave, {
                    ...evento,
                    impact: 0,
                    indicadores: [],
                    ids: [],
                    observacoes: [],
                    responsaveis: []
                });
            }

            const grupo = grupos.get(chave);

         
            grupo.impact += impacto;

         
            const indicador = String(
                evento.product ?? ''
            ).trim();

            if (indicador) {

                const existente = grupo.indicadores.some(
                    item =>
                        this.normalizar(item) ===
                        this.normalizar(indicador)
                );

                if (!existente) {
                    grupo.indicadores.push(indicador);
                }
            }

         
            if (evento.id != null) {
                if (!grupo.ids.includes(evento.id)) {
                    grupo.ids.push(evento.id);
                }
            }

       
            const observacao = String(
                evento.note ?? ''
            ).trim();

            if (observacao) {

                const existe = grupo.observacoes.some(
                    item =>
                        this.normalizar(item) ===
                        this.normalizar(observacao)
                );

                if (!existe) {
                    grupo.observacoes.push(observacao);
                }
            }

        
            const responsavel = String(
                evento.owner ?? ''
            ).trim();

            if (responsavel) {

                const existe = grupo.responsaveis.some(
                    item =>
                        this.normalizar(item) ===
                        this.normalizar(responsavel)
                );

                if (!existe) {
                    grupo.responsaveis.push(responsavel);
                }
            }

          
            if (evento.next === 'yes') {
                grupo.next = 'yes';
            }
        }

        return [...grupos.values()].map(grupo => ({

            ...grupo,

            product: grupo.indicadores.join(', '),

            note: grupo.observacoes.join(' | '),

            owner: grupo.responsaveis.join(', '),

            quantidadeRegistros: grupo.ids.length

        }));
    }

   

    static linhaOcorrencia(evento, permitirExcluir = false) {

        const cor =
            CORES_CAUSA[evento.cause] || '#475569';

        const diaSeguinte = evento.next === 'yes'
            ? ' (+1d)'
            : '';

        const responsavel = evento.owner
            ? `<br><small>Registro: ${Util.html(evento.owner)}</small>`
            : '';

      
        const variosRegistros =
            Array.isArray(evento.ids) &&
            evento.ids.length > 1;

        const botaoExcluir = permitirExcluir
            ? variosRegistros
                ? `
                    <td>
                        <button
                            class="btn btn-perigo"
                            type="button"
                            disabled
                            title="Esta ocorrência reúne vários registros. Exclua os registros individualmente."
                        >
                            Agrupado
                        </button>
                    </td>
                `
                : `
                    <td>
                        <button
                            class="btn btn-perigo"
                            type="button"
                            data-del="${Util.html(evento.id)}"
                        >
                            Excluir
                        </button>
                    </td>
                `
            : '';

        return `
            <tr>
                <td class="numero">
                    ${Util.dataBR(evento.date)}
                </td>

                <td>
                    ${Util.html(evento.shift)}
                </td>

                <td>
                    <span
                        class="nome-causa"
                        style="color:${cor}"
                    >
                        ${Util.html(evento.cause)}
                    </span>
                </td>

                <td class="numero">
                    ${Util.html(evento.start)}–${Util.html(evento.end)}${diaSeguinte}
                </td>

                <td class="numero">
                    <strong>
                        ${Util.horas(Util.duracao(evento))}
                    </strong>
                </td>

                <td>
                    ${Util.html(evento.product)}
                </td>

                <td class="direita numero">
                    ${Util.numero(evento.impact)}
                </td>

                <td>
                    ${Util.html(evento.note)}
                    ${responsavel}
                </td>

                ${botaoExcluir}
            </tr>
        `;
    }

  
    static ocorrencias(eventos, permitirExcluir = false) {

        if (!Array.isArray(eventos) || !eventos.length) {
            return this.vazio(
                'Nenhuma redução registrada.'
            );
        }

     
        const eventosAgrupados =
            this.agruparOcorrencias(eventos);

        const colunaAcao = permitirExcluir
            ? '<th>Ação</th>'
            : '';

        const linhas = eventosAgrupados.map(
            evento =>
                this.linhaOcorrencia(
                    evento,
                    permitirExcluir
                )
        );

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

                    <tbody>
                        ${linhas.join('')}
                    </tbody>
                </table>
            </div>
        `;
    }
}
