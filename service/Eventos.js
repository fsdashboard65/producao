import { Util } from '../utils/Utils.js';
import { CORES_CAUSA } from '../utils/indicadores.js';

export class Eventos {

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
                    possuiImpacto: false,
                    indicadores: [],
                    ids: [],
                    observacoes: [],
                    responsaveis: []
                });
            }

            const grupo = grupos.get(chave);

            grupo.impact += this.converterNumero(evento.impact);
            if (evento.impact != null && evento.impact !== '') {
                grupo.possuiImpacto = true;
            }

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

        return [...grupos.values()].map(grupo => ({
            ...grupo,
            product: grupo.indicadores.join(', '),
            note: grupo.observacoes.join(' | '),
            owner: grupo.responsaveis.join(', '),
            quantidadeRegistros: grupo.ids.length
        }));
    }

    static ordenarPorData(a, b) {
        const datas = String(b.date).localeCompare(String(a.date));
        if (datas !== 0) {
            return datas;
        }

        return String(b.start).localeCompare(String(a.start));
    }

    static totaisPorCausa(eventos, porDuracao = false) {
        return Object.keys(CORES_CAUSA).map(nome => {
            const destaCausa = eventos.filter(evento => this.normalizar(evento.cause) === this.normalizar(nome));
            const valor = porDuracao
                ? Util.somarDuracoes(destaCausa)
                : destaCausa.length;

            return { nome, valor };
        });
    }

    static filtrar(eventos, inicio, fim, causa) {
        return eventos.filter(evento => {
            const passouInicio = !inicio || evento.date >= inicio;
            const passouFim = !fim || evento.date <= fim;
            const passouCausa = !causa || this.normalizar(evento.cause) === this.normalizar(causa);

            return passouInicio && passouFim && passouCausa;
        }).sort(this.ordenarPorData);
    }

    static doDia(eventos, dia) {
        return eventos.filter(evento => evento.date === dia)
            .sort((a, b) => String(a.start).localeCompare(String(b.start)));
    }

    static tendencia(eventos, data) {
        const dados = [];

        for (let i = -6; i <= 0; i++) {
            const dia = Util.mudarDia(data, i);
            const doDia = this.doDia(eventos, dia);

            dados.push({
                dia,
                quantidade: doDia.length,
                tempo: Util.somarDuracoes(doDia)
            });
        }

        return dados;
    }
}
