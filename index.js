import { app, BrowserWindow, shell } from 'electron';
import { fileURLToPath } from 'node:url';

const paginas = ['index.html', 'login.html'].map(nome => new URL(nome, import.meta.url));
const externos = new Set(['https://github.com/carlos676767',
    'https://www.linkedin.com/in/carloshenriquerodrigues', 'https://carloshenriquers.com.br/',
    'https://carloshenriquers.com.br']);

function abrirPainel() {
    const janela = new BrowserWindow({
        width: 1280, height: 800, autoHideMenuBar: true,
        webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
    });
    janela.webContents.setWindowOpenHandler(({ url }) => {
        if (externos.has(url)) shell.openExternal(url).catch(console.error);
        return { action: 'deny' };
    });
    janela.webContents.on('will-navigate', (evento, destino) => {
        if (!paginas.some(pagina => pagina.href === destino)) evento.preventDefault();
    });
    janela.loadFile(fileURLToPath(paginas[0])).catch(console.error);
}

app.whenReady().then(() => {
    abrirPainel();
    app.on('activate', () => {
        if (!BrowserWindow.getAllWindows().length) abrirPainel();
    });
});
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
