import { App } from './app.js';
import { AcessoPainel } from '../controller/AcessoPainel.js';
import { LOGIN_ATIVO } from '../utils/acesso.js';

if (LOGIN_ATIVO) {
    AcessoPainel.iniciar(() => App.iniciar());
} else {
    document.querySelector('.conta-sessao').remove();
    App.iniciar();
    document.documentElement.classList.remove('auth-pendente');
}
