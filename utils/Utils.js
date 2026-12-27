export class Util {
    static html(valor) {
        const caracteres = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };

        return String(valor ?? '').replace(/[&<>"']/g, letra => caracteres[letra]);
    }

    static numero(valor, casas = 1) {
        if (valor === '' || valor === null || valor === undefined) {
            return '—';
        }

        const numero = Number(valor);
        if (!Number.isFinite(numero)) {
            return '—';
        }

        return numero.toLocaleString('pt-BR', {
            minimumFractionDigits: casas,
            maximumFractionDigits: casas
        });
    }

    static hoje() {
        const agora = new Date();
        const ano = agora.getFullYear();
        const mes = String(agora.getMonth() + 1).padStart(2, '0');
        const dia = String(agora.getDate()).padStart(2, '0');

        return `${ano}-${mes}-${dia}`;
    }

    static mudarDia(data, quantidade) {
        const [ano, mes, dia] = data.split('-').map(Number);
        const novaData = new Date(ano, mes - 1, dia + quantidade);

        const novoAno = novaData.getFullYear();
        const novoMes = String(novaData.getMonth() + 1).padStart(2, '0');
        const novoDia = String(novaData.getDate()).padStart(2, '0');

        return `${novoAno}-${novoMes}-${novoDia}`;
    }

    static dataBR(data) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data || '')) {
            return '—';
        }

        return data.split('-').reverse().join('/');
    }

    static minutos(hora) {
        if (!/^\d{2}:\d{2}$/.test(hora || '')) {
            return 0;
        }

        const [horas, minutos] = hora.split(':').map(Number);
        return horas * 60 + minutos;
    }

    static duracao(evento) {
        const inicio = this.minutos(evento.start);
        const fim = this.minutos(evento.end);
        const diaSeguinte = evento.next === 'yes' ? 24 * 60 : 0;

        return Math.max(0, fim - inicio + diaSeguinte);
    }

    static somarDuracoes(eventos) {
        return eventos.reduce((total, evento) => total + this.duracao(evento), 0);
    }

    static horas(minutos) {
        const horas = Math.floor(minutos / 60);
        const resto = String(minutos % 60).padStart(2, '0');

        return `${horas}h${resto}`;
    }

    static chave(valor) {
        // O Firebase não permite estes caracteres no nome das chaves.
        return String(valor ?? '').replace(/[.#$\[\]/]/g, '_');
    }

    static novoId() {
        return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    }

    static normalizarDecimal(valor) {
        const texto = String(valor ?? '').trim();
        // Ponto isolado continua decimal. Com vírgula, aceite milhares no padrão brasileiro.
        const decimal = /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;
        const brasileiro = /^\d{1,3}(?:\.\d{3})+,\d+$/;
        if (!decimal.test(texto) && !brasileiro.test(texto)) return null;

        const normalizado = texto.includes(',')
            ? texto.replace(/\./g, '').replace(',', '.')
            : texto;
        // Mantém o tipo texto dos registros existentes.
        return Number.isFinite(Number(normalizado)) ? normalizado : null;
    }

    static decimal(valor) {
        const texto = this.normalizarDecimal(valor);
        return texto === null ? null : Number(texto);
    }

    static valores(indicador, registro = {}) {
        const meta = this.decimal(registro.target === undefined ? indicador.meta : registro.target);
        const realizado = this.decimal(registro.actual);
        const taxa = meta > 0 && realizado !== null ? (realizado / meta) * 100 : null;
        const porcentagem = Number.isFinite(taxa) ? taxa : null;
        return { meta, realizado, porcentagem };
    }

    static csv(valor) {
        let texto = String(valor ?? '');

      
        if (/^\s*[=+\-@]/.test(texto)) {
            texto = "'" + texto;
        }

        return '"' + texto.replace(/"/g, '""') + '"';
    }
}

