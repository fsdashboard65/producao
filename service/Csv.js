import { Util } from '../utils/Utils.js';
import { Avisos } from '../src/Avisos.js';

export class Csv {
    static exportar(eventos) {

        if (!eventos.length) {
            Avisos.mostrar('Não há registros para exportar.', 'aviso');
            return;
        }

        const cabecalho = [
            'Data', 'Turno', 'Causa', 'Inicio', 'Termino', 'Dia seguinte',
            'Duracao minutos', 'Indicador', 'Impacto estimado',
            'Responsavel', 'Observacoes', 'Criado em'
        ];

        const linhas = eventos.map(evento => [
            evento.date,
            evento.shift,
            evento.cause,
            evento.start,
            evento.end,
            evento.next === 'yes' ? 'Sim' : 'Não',
            Util.duracao(evento),
            evento.product,
            evento.impact,
            evento.owner,
            evento.note,
            evento.created
        ]);

        const todasLinhas = [cabecalho, ...linhas];
        const conteudo = todasLinhas
            .map(linha => linha.map(valor => Util.csv(valor)).join(';'))
            .join('\r\n');

        const arquivo = new Blob(['\ufeff' + conteudo], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(arquivo);
        const link = document.createElement('a');

        link.href = url;
        link.download = `FS_SMT_ocorrencias_${Util.hoje()}.csv`;
        document.body.append(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
        Avisos.mostrar('Arquivo CSV exportado.');
    }
}
