import { Auth } from '../model/Auth.js';
import { Avisos } from '../src/Avisos.js';

export class AcessoPainel {

    static inicializado = false;
    static uid = null;

    static ocultar() {
        document.documentElement.classList.add('auth-pendente');
    }

    static redirecionarLogin() {
        this.ocultar();
        window.location.replace('./login.html');
    }

    static iniciar(iniciarApp) {
        const sair = document.getElementById('sairConta');
        sair.addEventListener('click', () => this.sair());

        this.ocultar();

        try {
            Auth.observar(usuario => {
                if (!usuario) {
                    this.redirecionarLogin();
                    return;
                }

                if (this.inicializado) {
                    if (this.uid !== usuario.uid) {
                        // Evita reaproveitar dados de outra sessão autenticada.
                        this.ocultar();
                        window.location.reload();
                    }
                    return;
                }

                try {
                    this.uid = usuario.uid;
                    document.getElementById('contaEmail').textContent = usuario.email || 'Usuário autenticado';
                    iniciarApp();
                    this.inicializado = true;
                    document.documentElement.classList.remove('auth-pendente');
                } catch (erro) {
                    this.mostrarFalha('Não foi possível iniciar o painel. Recarregue a página.');
                    console.error('Falha ao iniciar o painel:', erro);
                }
            }, erro => this.mostrarFalha(Auth.mensagemErro(erro)));
        } catch (erro) {
            this.redirecionarLogin();
        }

        // Se o navegador restaurar uma página da memória, confira a sessão novamente.
        window.addEventListener('pageshow', evento => {
            if (evento.persisted && !Auth.instancia?.currentUser) {
                this.redirecionarLogin();
            }
        });
    }

    static mostrarFalha(mensagem) {
        this.ocultar();
        document.getElementById('authGateText').textContent = mensagem;
        document.getElementById('authGateLink').hidden = false;
    }

    static async sair() {
        const botao = document.getElementById('sairConta');
        if (botao.disabled) return;

        botao.disabled = true;

        try {
            await Auth.sair();
            this.redirecionarLogin();
        } catch (erro) {
            Avisos.mostrar(Auth.mensagemErro(erro), 'erro');
            botao.disabled = false;
        }
    }
}
