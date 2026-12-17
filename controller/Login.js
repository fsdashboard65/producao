import { Auth } from '../model/Auth.js';

export class Login {

    static pronto = false;

    static iniciar() {
        const formulario = document.getElementById('formLogin');
        formulario.addEventListener('submit', evento => this.entrar(evento));

        document.getElementById('verSenha').addEventListener('click', () => {
            this.alternarSenha();
        });

        try {
            Auth.observar(usuario => {
                if (usuario) {
                    window.location.replace('./index.html');
                    return;
                }

                this.pronto = true;
                this.estado('pronto');
            }, erro => this.falhaInicial(erro));
        } catch (erro) {
            this.falhaInicial(erro);
        }
    }

    static estado(tipo) {
        const aguardando = tipo === 'carregando';
        const desabilitado = aguardando || !this.pronto;
        document.getElementById('entrar').disabled = desabilitado;
        document.getElementById('email').disabled = desabilitado;
        document.getElementById('senha').disabled = desabilitado;
        document.getElementById('verSenha').disabled = desabilitado;
        document.getElementById('entrar').textContent = aguardando ? 'Entrando...' : 'Entrar no sistema';
        document.getElementById('estadoLogin').textContent = tipo === 'pronto'
            ? ''
            : aguardando ? 'Verificando suas credenciais...' : '';
    }

    static mostrarErro(mensagem) {
        const aviso = document.getElementById('avisoLogin');
        aviso.textContent = mensagem;
        aviso.hidden = !mensagem;
    }

    static falhaInicial(erro) {
        this.pronto = false;
        this.estado('erro');
        this.mostrarErro(Auth.mensagemErro(erro));
    }

    static alternarSenha() {
        const senha = document.getElementById('senha');
        const botao = document.getElementById('verSenha');
        const mostrar = senha.type === 'password';

        senha.type = mostrar ? 'text' : 'password';
        botao.textContent = mostrar ? 'Ocultar' : 'Mostrar';
        botao.setAttribute('aria-pressed', String(mostrar));
    }

    static async entrar(evento) {
        evento.preventDefault();
        if (!this.pronto || document.getElementById('entrar').disabled) return;

        this.mostrarErro('');
        const email = document.getElementById('email').value;
        const senha = document.getElementById('senha').value;
        this.estado('carregando');

        try {
            await Auth.entrar(email, senha);
            window.location.replace('./index.html');
          
        } catch (erro) {
            this.mostrarErro(Auth.mensagemErro(erro));
            this.estado('pronto');
        }
    }
}
