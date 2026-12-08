// Servidor HTTP sem dependências: API em /api/* e páginas estáticas em publico/.
// Para acrescentar uma área nova (lojistas, escala), crie src/rotas/<area>.js e registre em `rotas` abaixo.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { abrirBanco } = require('./banco');
const { usuarioDaSessao } = require('./autenticacao');

const PUBLICO = path.join(__dirname, '..', 'publico');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
// Páginas que exigem login; as demais (login, cadastro, estáticos) são públicas.
const PAGINAS_PRIVADAS = new Set(['/inicio.html', '/escala.html']);
// Rotas da API abertas a quem não está logado; todas as outras exigem sessão.
const API_PUBLICA = new Set(['POST /api/cadastro', 'POST /api/login', 'POST /api/logout', 'GET /api/eu']);
const LIMITE_CORPO = 10 * 1024;

function lerCookies(req) {
  const cookies = {};
  for (const par of String(req.headers.cookie || '').split(';')) {
    const i = par.indexOf('=');
    if (i > 0) cookies[par.slice(0, i).trim()] = decodeURIComponent(par.slice(i + 1).trim());
  }
  return cookies;
}

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let dados = '';
    req.on('data', (parte) => {
      dados += parte;
      if (dados.length > LIMITE_CORPO) { reject(new Error('grande')); req.destroy(); }
    });
    req.on('end', () => {
      if (!dados) return resolve({});
      try { resolve(JSON.parse(dados)); } catch { reject(new Error('json')); }
    });
    req.on('error', reject);
  });
}

function responder(res, status, corpo, cabecalhos = {}) {
  const base = { 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', ...cabecalhos };
  if (typeof corpo === 'object' && !Buffer.isBuffer(corpo)) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...base });
    return res.end(JSON.stringify(corpo));
  }
  res.writeHead(status, base);
  res.end(corpo);
}

function criarServidor(db = abrirBanco()) {
  const rotas = { ...require('./rotas/auth')(db), ...require('./rotas/escala')(db), ...require('./rotas/colaboradores')(db) };

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const cookies = lerCookies(req);

      if (url.pathname.startsWith('/api/')) {
        const chave = `${req.method} ${url.pathname}`;
        const rota = rotas[chave];
        if (!rota) return responder(res, 404, { erro: 'Rota não encontrada.' });
        if (!API_PUBLICA.has(chave) && !usuarioDaSessao(db, cookies.sessao)) return responder(res, 401, { erro: 'Não autenticado.' });
        let corpo = {};
        if (req.method !== 'GET') {
          // Bloqueia requisições vindas de outros sites (CSRF) além do SameSite do cookie.
          const origem = req.headers.origin;
          if (origem && new URL(origem).host !== req.headers.host) return responder(res, 403, { erro: 'Origem não permitida.' });
          corpo = await lerCorpo(req);
        }
        const r = await rota({ corpo, cookies, req });
        return responder(res, r.status, r.corpo, r.cabecalhos);
      }

      if (req.method !== 'GET') return responder(res, 405, 'Método não permitido');
      let caminho = url.pathname === '/' ? '/login.html' : url.pathname;
      const logado = usuarioDaSessao(db, cookies.sessao);
      if (PAGINAS_PRIVADAS.has(caminho) && !logado) return responder(res, 302, '', { Location: '/login.html' });
      if ((caminho === '/login.html' || caminho === '/cadastro.html') && logado) return responder(res, 302, '', { Location: '/escala.html' });

      const arquivo = path.normalize(path.join(PUBLICO, caminho));
      if (!arquivo.startsWith(PUBLICO + path.sep) || !fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
        return responder(res, 404, 'Página não encontrada');
      }
      responder(res, 200, fs.readFileSync(arquivo), { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
    } catch (e) {
      if (e.message === 'json' || e.message === 'grande') return responder(res, 400, { erro: 'Requisição inválida.' });
      console.error(e);
      responder(res, 500, { erro: 'Erro interno.' });
    }
  });
}

if (require.main === module) {
  const porta = Number(process.env.PORT) || 3000;
  criarServidor().listen(porta, '127.0.0.1', () => console.log(`Escala 5x2 rodando em http://localhost:${porta}`));
}

module.exports = { criarServidor };
