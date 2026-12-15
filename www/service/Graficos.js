


import { Tabelas } from '../service/Tabelas.js';
import { Util } from '../utils/Utils.js';
import { Banco } from '../model/database.js';

import {
    INDICADORES, CORES_CAUSA, PAGINAS
} from '../utils/indicadores.js';
export class Graficos {
    static dicas(area) {
        const dica = document.getElementById('chartTooltip');

        area.querySelectorAll('[data-tip]').forEach(item => {
            item.addEventListener('mousemove', evento => {
                dica.textContent = item.dataset.tip;
                dica.style.left = `${evento.clientX}px`;
                dica.style.top = `${evento.clientY}px`;
                dica.classList.remove('escondido');
            });

            item.addEventListener('mouseleave', () => {
                dica.classList.add('escondido');
            });
        });
    }

    static aderencia(producao) {
        const area = document.getElementById('adherenceChart');
        const dados = INDICADORES.map(indicador => ({
            ...indicador,
            ...Util.valores(indicador, producao[indicador.nome] || {})
        }));

        const largura = 630;
        const altura = 200;
        const esquerda = 40;
        const topo = 20;
        const base = 170;
        const alturaUtil = base - topo;
        const passo = (largura - esquerda - 10) / dados.length;
        const maximo = Math.max(115, ...dados.map(item => item.porcentagem || 0));
        const posicaoY = percentual => base - Math.max(0, percentual) / maximo * alturaUtil;

        const referencias = [0, 50, 100].map(marco => {
            const y = posicaoY(marco);
            const cor = marco === 100 ? '#059669' : '#e2e8f0';
            const tracejado = marco === 100 ? 'stroke-dasharray="4 4"' : '';

            return `
                <line x1="${esquerda}" x2="${largura - 8}"
                    y1="${y}" y2="${y}" stroke="${cor}" ${tracejado}/>
                <text x="${esquerda - 7}" y="${y + 4}"
                    text-anchor="end" font-size="11" fill="#64748b">${marco}%</text>
            `;
        });

        const colunas = dados.map((item, indice) => {
            const centro = esquerda + passo * (indice + 0.5);
            const alturaBarra = item.porcentagem === null
                ? 4
                : (4, base - posicaoY(item.porcentagem));

            let cor = '#cbd5e1';
            if (item.porcentagem !== null) {
                cor = item.porcentagem >= 100 ? '#059669' : '#f59e0b';
            }

            const valor = item.porcentagem === null
    ? '—'
    : `${Number(item.porcentagem).toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
    })}%`;
            const dica = [
                item.nome,
                `Meta: ${Util.numero(item.meta)} ${item.unidade}`,
                `Realizado: ${Util.numero(item.realizado)} ${item.unidade}`,
                `Aderência: ${Util.numero(item.porcentagem)}%`
            ].join('\n');

            return `
                <g data-tip="${Util.html(dica)}">
                    <rect x="${centro - 18}" y="${base - alturaBarra}"
                        width="36" height="${alturaBarra}" rx="5" fill="${cor}"/>
                    <text x="${centro}" y="${base - alturaBarra - 7}"
                        text-anchor="middle" font-size="10.5" fill="#334155">${valor}</text>
                    <text x="${centro}" y="190"
                        text-anchor="middle" font-size="10.5" fill="#64748b">${Util.html(item.curto)}</text>
                </g>
            `;
        });

        area.innerHTML = `
            <svg viewBox="0 0 ${largura} ${altura}"
                role="img" aria-label="Aderência dos indicadores em porcentagem">
                ${referencias.join('')}
                ${colunas.join('')}
            </svg>
        `;

        this.dicas(area);
    }

    static rosca(contagens) {
        const area = document.getElementById('donutChart');
        const total = contagens.reduce((soma, item) => soma + item.valor, 0);
        console.log(total);
        

        document.getElementById('donutSub').textContent = total
            ? `${total} ocorrência(s) na data`
            : 'Sem registros na data';

        if (total === 0) {
            area.innerHTML = Tabelas.vazio('Nenhuma ocorrência nesta data.');
            return;
        }

        const raio = 56;
        const perimetro = 2 * Math.PI * raio;
        let posicao = 0;
        let circulos = '';

        for (const item of contagens) {
            if (item.valor === 0) {
                continue;
            }

            const tamanho = (item.valor / total) * perimetro;
            const cor = CORES_CAUSA[item.nome];

            circulos += `
                <circle r="${raio}" cx="85" cy="85" fill="none"
                    stroke="${cor}" stroke-width="20"
                    stroke-dasharray="${tamanho} ${perimetro - tamanho}"
                    stroke-dashoffset="${-posicao}"
                    transform="rotate(-90 85 85)"/>
            `;

            posicao += tamanho;
        }

        const legenda = contagens.map(item => {
            const cor = CORES_CAUSA[item.nome];
            const percentual = Math.round((item.valor / total) * 100);

            return `
                <div class="linha-legenda">
                    <span>
                        <i class="quadrado" style="background:${cor}"></i>
                        ${Util.html(item.nome)}
                    </span>
                    <strong>${item.valor} (${percentual}%)</strong>
                </div>
            `;
        });

        //aqui
        area.innerHTML = `
            <div class="grafico-rosca">
                <svg viewBox="0 0 170 170" role="img"
                    aria-label="Distribuição das ocorrências por causa">
                    <circle cx="85" cy="85" r="${raio}"
                        fill="none" stroke="#f1f5f9" stroke-width="20"/>
                    ${circulos}
                    <text x="85" y="82" text-anchor="middle"
                        font-size="26" font-weight="700" fill="#172235"id="graficShow"></text>
                    <text x="85" y="101" text-anchor="middle"
                        font-size="11" fill="#64748b">Eventos</text>
                </svg>
                <div class="lista-legenda">${legenda.join('')}</div>
            </div>
        `;
    }

    static tendencia(data) {
        const area = document.getElementById('trendChart');
        const dias = [];

        for (let i = -6; i <= 0; i++) {
            dias.push(Util.mudarDia(data, i));
        }

        const dados = dias.map(dia => {
            const eventos = Banco.dados.events.filter(evento => evento.date === dia);

            return {
                dia,
                quantidade: eventos.length,
                tempo: Util.somarDuracoes(eventos)
            };
        });

        const maior = Math.max(3, ...dados.map(item => item.quantidade));
        const base = 160;
        const passo = 63;

        const colunas = dados.map((item, indice) => {
            const x = 28 + passo * indice;
            const altura = item.quantidade
                ? Math.max(8, item.quantidade / maior * 130)
                : 4;

            let cor = '#cbd5e1';
            if (item.dia === data) {
                cor = '#047857';
            } else if (item.quantidade > 0) {
                cor = '#34d399';
            }

            const dica = [
                Util.dataBR(item.dia),
                `Ocorrências: ${item.quantidade}`,
                `Duração: ${Util.horas(item.tempo)}`
            ].join('\n');
            const diaMes = `${item.dia.slice(8)}/${item.dia.slice(5, 7)}`;

            return `
                <g class="clicavel" data-day="${item.dia}" data-tip="${Util.html(dica)}">
                    <rect x="${x}" y="${base - altura}" width="32"
                        height="${altura}" rx="5" fill="${cor}"/>
                    <text x="${x + 16}" y="${base - altura - 7}"
                        text-anchor="middle" font-size="11" fill="#334155">${item.quantidade || ''}</text>
                    <text x="${x + 16}" y="185"
                        text-anchor="middle" font-size="11" fill="#64748b">${diaMes}</text>
                </g>
            `;
        });

        area.innerHTML = `
            <svg viewBox="0 0 490 193" role="img"
                aria-label="Ocorrências dos últimos sete dias">
                ${colunas.join('')}
            </svg>
        `;

        this.dicas(area);

        area.querySelectorAll('[data-day]').forEach(coluna => {
            coluna.onclick = () => {
                document.getElementById('chartTooltip').classList.add('escondido');
                App.mudarData(coluna.dataset.day);
            };
        });
    }
}




