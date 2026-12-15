 export class Avisos {
    static mostrar(mensagem, tipo = 'ok') {
        const aviso = document.createElement('div');
        aviso.className = `toast ${tipo}`;

        const texto = document.createElement('p');
        texto.textContent = mensagem;

        const fechar = document.createElement('button');
        fechar.type = 'button';
        fechar.textContent = '×';
        fechar.setAttribute('aria-label', 'Fechar aviso');
        fechar.onclick = () => aviso.remove();

        aviso.append(texto, fechar);
        document.getElementById('toastContainer').append(aviso);

        setTimeout(() => aviso.remove(), 4500);
    }

    static confirmar(titulo, mensagem, perigo = false) {
        return new Promise(resolve => {
            const fundo = document.getElementById('modalBackdrop');
            const confirmar = document.getElementById('modalConfirm');
            const cancelar = document.getElementById('modalCancel');

            document.getElementById('modalTitle').textContent = titulo;
            document.getElementById('modalMsg').textContent = mensagem;

            confirmar.className = perigo ? 'btn btn-perigo' : 'btn btn-primario';
            confirmar.textContent = perigo ? 'Sim, confirmar' : 'Confirmar';

            fundo.classList.remove('escondido');
            confirmar.focus();

            const fechar = resposta => {
                fundo.classList.add('escondido');
                confirmar.onclick = null;
                cancelar.onclick = null;
                fundo.onclick = null;
                document.removeEventListener('keydown', verificarTecla);
                resolve(resposta);
            };

            const verificarTecla = evento => {
                if (evento.key === 'Escape') {
                    fechar(false);
                }
            };

            confirmar.onclick = () => fechar(true);
            cancelar.onclick = () => fechar(false);
            fundo.onclick = evento => {
                if (evento.target === fundo) {
                    fechar(false);
                }
            };

            document.addEventListener('keydown', verificarTecla);
        });
    }
}
