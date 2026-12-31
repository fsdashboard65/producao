import { INDICADORES } from '../utils/indicadores.js';
import { Util } from '../utils/Utils.js';

export const etanol = INDICADORES.find(item => item.nome === 'Etanol Anidro Total');

function volume(valor) {
    return valor === null ? '—' : Util.numero(valor, 2) + ' m³';
}

export function resumoEtanol(production, dia) {
    const { meta, realizado, porcentagem } = Util.valores(etanol, production[dia]?.[etanol.nome]);
    const atingiu = porcentagem !== null && realizado >= meta;
    const estado = realizado === null ? 'Sem lançamento' : porcentagem === null ? 'Sem meta válida'
        : atingiu ? 'Meta atingida' : 'Abaixo da meta';
    const saldo = porcentagem === null ? '—' : (realizado > meta ? '+' : '') + volume(realizado - meta);
    return {
        data: Util.dataBR(dia), meta: volume(meta), realizado: volume(realizado), saldo, estado,
        taxa: porcentagem === null ? '—' : Util.numero(porcentagem, 2) + '%',
        classe: porcentagem === null ? 'neutro' : atingiu ? 'bom' : 'negativo',
        progresso: Math.min(100, porcentagem ?? 0),
        acao: realizado === null ? 'Lançar realizado' : 'Editar realizado'
    };
}

export function mostrarEtanol(production, dia) {
    const resumo = resumoEtanol(production, dia);
    document.querySelectorAll('[data-etanol]').forEach(elemento => {
        elemento.textContent = resumo[elemento.dataset.etanol];
        if (elemento.dataset.etanol === "estado") elemento.className = "selo " + resumo.classe;
    });
    const barra = document.getElementById('etanolBar');
    barra.style.width = resumo.progresso + '%';
    barra.style.background = resumo.classe === 'negativo' ? '#d97706' : '#059669';
    document.getElementById('etanolDias').innerHTML = Array.from({length: 7}, (_, i) => {
        const item = resumoEtanol(production, Util.mudarDia(dia, -i));
        return `<tr><th scope="row">${item.data}</th><td>${item.meta}</td><td>${item.realizado}</td>
            <td>${item.saldo}</td><td><span class="selo ${item.classe}">${item.taxa}</span></td></tr>`;
    }).join('');
}
