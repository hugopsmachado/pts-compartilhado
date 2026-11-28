#!/usr/bin/env node
/*
 * Gera as duas páginas do site a partir de src/:
 *   demonstracao.html  – versão sem servidor (dados no navegador)
 *   index.html         – versão com login (Supabase)
 * Uso: node build.js        (ou: npm run build)
 * Não precisa instalar nada além do Node 18+.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = __dirname;
const ler = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const base64 = (f) => fs.readFileSync(path.join(RAIZ, f)).toString('base64');

// Endereço do servidor. Para trocar de servidor, mude aqui e rode o build de novo.
const SUPABASE_URL = 'https://vnhqyvbwvuawzewzgjcs.supabase.co';
// Chave pública (anon). Ela pode ficar no site: o banco só aceita chamadas às funções pts_*, que validam a sessão.
const SUPABASE_CHAVE_PUBLICA =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZuaHF5dmJ3dnVhd3pld3pnamNzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMwNDk1OTIsImV4cCI6MjEwODYyNTU5Mn0.jZs0CFKFtmBsWN-MOUEvOKL8XaVUSlwvESxV31X4CDk';

// Um <script> embutido não pode conter a sequência "</script".
const seguro = (js) => js.replace(/<\/script/gi, '<\\/script');
const tag = (js) => `<script>\n${seguro(js)}\n</script>`;

function montar({ modo, titulo, csp, cssExtra, js, inicio, bibliotecas }) {
  const srv = modo === 'servidor' ? `const SRV=${JSON.stringify({ url: SUPABASE_URL, key: SUPABASE_CHAVE_PUBLICA })};\n` : '';
  const logos =
    `const LOGO_APAE="data:image/jpeg;base64,${base64('assets/logo-apae.jpg')}";\n` +
    `const LOGO_CER="data:image/jpeg;base64,${base64('assets/logo-cer.jpg')}";\n`;
  const app =
    '(function(){\n"use strict";\n' +
    `const MODO=${JSON.stringify(modo)};\n` +
    srv +
    logos +
    fs.readdirSync(path.join(RAIZ, 'src/nucleo')).filter((f) => f.endsWith('.js')).sort().map((f) => ler('src/nucleo/' + f)).join('\n') + '\n' +
    js.map(ler).join('\n') + '\n' +
    ler(inicio) +
    '})();';
  const scripts = [...bibliotecas.map((b) => tag(ler(b))), tag(app)].join('\n');
  return ler('src/pagina.html')
    .replace('{{TITULO}}', titulo)
    .replace('{{CSP}}', csp ? `<meta http-equiv="Content-Security-Policy" content="${csp}">` : '')
    .replace('{{CSS}}', () => ler('src/estilos.css') + (cssExtra ? '\n' + ler(cssExtra) : ''))
    .replace('{{SCRIPTS}}', () => scripts);
}

const CSP_SERVIDOR = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: blob:",
  `connect-src ${SUPABASE_URL} https://viacep.com.br https://brasilapi.com.br`,
  "object-src 'none'",
  'frame-src blob:',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const PDF = 'vendor/jspdf-4.2.1.umd.min.js';
const QR = 'vendor/qrcode-generator-1.4.4.js';

const saidas = {
  'demonstracao.html': montar({
    modo: 'demo',
    titulo: 'PTS Compartilhado – Demonstração',
    js: ['src/demo.js'],
    inicio: 'src/demo-inicio.js',
    bibliotecas: [PDF],
  }),
  'index.html': montar({
    modo: 'servidor',
    titulo: 'PTS Compartilhado',
    csp: CSP_SERVIDOR,
    cssExtra: 'src/estilos-servidor.css',
    js: ['src/servidor.js'],
    inicio: 'src/servidor-inicio.js',
    bibliotecas: [PDF, QR],
  }),
};

for (const [arq, html] of Object.entries(saidas)) {
  fs.writeFileSync(path.join(RAIZ, arq), html);
  console.log(`${arq}: ${(html.length / 1024).toFixed(0)} KB`);
}
