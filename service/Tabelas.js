
import { Util } from '../utils/Utils.js';
import { CORES_CAUSA } from '../utils/indicadores.js';



export class Tabelas {

    static getVALUES = 0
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

        const texto = String(valor ?? '0').trim().replace(/\s/g, '');
        const numero = texto.includes(',')
            ? Number(texto.replace(/\./g, '').replace(',', '.'))
            : Number(texto);

        return Number.isFinite(numero) ? numero : 0;
    }


    static adicionarUnico(lista, valor) {
        const texto = String(valor ?? '').trim();

        if (!texto) return;

        const existe = lista.some(
            item => this.normalizar(item) === this.normalizar(texto)
        );

        if (!existe) lista.push(texto);
    }


    static agruparOcorrencias(eventos) {
        const grupos = new Map();

        for (const evento of eventos) {
            const chave = JSON.stringify([
                evento.date,
                evento.shift,
                evento.cause,
                evento.start,
                evento.end
            ].map(valor => this.normalizar(valor)));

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
          
            

            grupo.impact += this.converterNumero(evento.impact);



            this.adicionarUnico(grupo.indicadores, evento.product);
            this.adicionarUnico(grupo.observacoes, evento.note);
            this.adicionarUnico(grupo.responsaveis, evento.owner);

            if (evento.id != null && !grupo.ids.includes(evento.id)) {
                grupo.ids.push(evento.id);
            }

            if (evento.next === 'yes') {
                grupo.next = 'yes';
            }
        }


        const data = [...grupos.values()].map(grupo => ({
            ...grupo,
            product: grupo.indicadores.join(', '),
            note: grupo.observacoes.join(' | '),
            owner: grupo.responsaveis.join(', '),
            quantidadeRegistros: grupo.ids.length
        }));

      

        

        return data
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
        const cor = CORES_CAUSA[evento.cause] || '#475569';
        const diaSeguinte = evento.next === 'yes' ? ' (+1d)' : '';
        const lengthCountsItens = evento.ids?.length
        
        document.getElementById(`mCount`).textContent = lengthCountsItens

        
        document.getElementById(`graficShow`).textContent = lengthCountsItens
    
        
        
       

      
        
        
        

        const responsavel = evento.owner
            ? `<br><small>Registro: ${Util.html(evento.owner)}</small>`
            : '';

          
        return `
            <tr>
                <td class="numero">${Util.dataBR(evento.date)}</td>
                <td>${Util.html(evento.shift)}</td>
                <td>
                    <span class="nome-causa" style="color:${cor}">
                        ${Util.html(evento.cause)}
                    </span>
                </td>
                <td class="numero">
                    ${Util.html(evento.start)}–${Util.html(evento.end)}${diaSeguinte}
                </td>
                <td class="numero">
                    <strong>${Util.horas(Util.duracao(evento))}</strong>
                </td>
                <td>${Util.html(evento.product)}</td>
                <td class="direita numero">${Util.numero(evento.impact)}</td>
                <td>${Util.html(evento.note)}${responsavel}</td>
                ${this.botaoExcluir(evento, permitirExcluir)}
            </tr>
        `;
    }


    static ocorrencias(eventos, permitirExcluir = false) {
        if (!Array.isArray(eventos) || !eventos.length) {
            return this.vazio('Nenhuma redução registrada.');
        }

        const agrupados = this.agruparOcorrencias(eventos);
        const linhas = agrupados.map(evento =>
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
