export class StatusBanco {
    static mostrar(tipo, titulo, detalhe) {
        const indicador = document.getElementById('syncBadge');
        const texto = document.getElementById('syncText');
        const informacao = document.getElementById('dbStatusBox');

        let classe = 'aviso';

        if (tipo === 'conectado') {
            classe = 'sucesso';
        }

        if (tipo === 'erro') {
            classe = 'erro';
        }

        if (indicador) {
            indicador.className = `status-banco ${tipo}`;
        }

        if (texto) {
            texto.textContent = titulo;
        }

        if (informacao) {
            informacao.textContent = detalhe;
            informacao.hidden = tipo !== 'erro';
            informacao.className = tipo === 'erro' ? 'informacao erro' : 'sr-only';
        }
    }
}
