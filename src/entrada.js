import { App } from './app.js';
import { AcessoPainel } from '../controller/AcessoPainel.js';

AcessoPainel.iniciar(() => App.iniciar());
