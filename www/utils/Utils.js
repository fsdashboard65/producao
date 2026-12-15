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

    static valores(indicador, registro = {}) {
        // Os campos target e actual já existem no Firebase.
        let meta = indicador.meta;
        let realizado = null;

        if (registro.target !== undefined) {
            meta = registro.target === '' || registro.target === null
                ? null
                : Number(registro.target);
        }

        if (registro.actual !== '' && registro.actual !== null && registro.actual !== undefined) {
            realizado = Number(registro.actual);
        }

        const metaValida = Number.isFinite(meta) && meta > 0;
        const realizadoValido = realizado !== null && Number.isFinite(realizado);
        const porcentagem = metaValida && realizadoValido
            ? (realizado / meta) * 100
            : null;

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

