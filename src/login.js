import { Login } from '../controller/Login.js';
import { LOGIN_ATIVO } from '../utils/acesso.js';

if (LOGIN_ATIVO) Login.iniciar();
else window.location.replace('./index.html');
