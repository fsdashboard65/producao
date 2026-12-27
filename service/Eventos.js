import { Util } from '../utils/Utils.js';
import { CORES_CAUSA, INDICADORES } from '../utils/indicadores.js';

export class Eventos {

    static normalizar(valor) {
        return String(valor ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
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
            // O lote anterior já usava a mesma data de criação para todos os indicadores.
            const chave = JSON.stringify([
                evento.occurrenceId || evento.created || '',
                evento.next === 'yes' ? 'yes' : 'no',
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
                    impactos: [],
                    produtosDetalhados: [],
                    possuiImpacto: false,
                    indicadores: [],
                    ids: [],
                    observacoes: [],
                    responsaveis: []
                });
            }

            const grupo = grupos.get(chave);

            const valor = Util.decimal(evento.impact);
            const unidade = INDICADORES.find(i => this.normalizar(i.nome) === this.normalizar(evento.product))?.unidade;
            grupo.produtosDetalhados.push(evento.product);
            grupo.impactos.push({ valor, unidade });
            // Sem unidade compatível, não há um total físico único.
            if (valor !== null && grupo.impact !== null && unidade === grupo.impactos[0].unidade) {
                grupo.impact += valor;
            } else {
                grupo.impact = null;
            }
            if (valor !== null) {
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

    static categoria(causa) {
        const normalizada = this.normalizar(causa);
        return Object.keys(CORES_CAUSA).find(nome => this.normalizar(nome) === normalizada) || 'Outras';
    }

    static totaisPorCausa(eventos, porDuracao = false) {
        const totais = new Map(Object.keys(CORES_CAUSA).map(nome => [nome, 0]));
        let outras = false;
        for (const evento of eventos) {
            const nome = this.categoria(evento.cause);
            if (nome === 'Outras') outras = true;
            totais.set(nome, totais.get(nome) + (porDuracao ? Util.duracao(evento) : 1));
        }
        if (!outras) totais.delete('Outras');
        return Array.from(totais, ([nome, valor]) => ({ nome, valor }));
    }

    static filtrar(eventos, inicio, fim, causa) {
        return eventos.filter(evento => {
            const passouInicio = !inicio || evento.date >= inicio;
            const passouFim = !fim || evento.date <= fim;
            const passouCausa = !causa || (causa === 'Outras'
                ? this.categoria(evento.cause) === 'Outras'
                : this.normalizar(evento.cause) === this.normalizar(causa));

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
