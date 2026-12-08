// Rotas de conta: cadastro, login, logout e "quem sou eu".
const { criarColaboradorDaConta } = require('../banco');
const { hashSenha, conferirSenha, criarSessao, usuarioDaSessao, encerrarSessao, DURACAO_SESSAO_MS } = require('../autenticacao');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USUARIO_RE = /^[a-z0-9._-]{3,30}$/i;

// Hash falso para gastar o mesmo tempo quando o usuário não existe (evita revelar quais contas existem).
const HASH_FALSO = hashSenha('senha-inexistente');

function cookieSessao(token, maxAgeSeg) {
  return `sessao=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeg}`;
}

function erro(status, mensagem, campo) {
  return { status, corpo: { erro: mensagem, campo } };
}

function validarCadastro({ nome, usuario, email, senha }) {
  if (!nome || nome.trim().length < 2) return erro(400, 'Informe seu nome.', 'nome');
  if (!USUARIO_RE.test(usuario || '')) return erro(400, 'Usuário: 3 a 30 caracteres, só letras, números, ponto, hífen e sublinhado.', 'usuario');
  if (!EMAIL_RE.test(email || '')) return erro(400, 'Informe um e-mail válido.', 'email');
  if (typeof senha !== 'string' || senha.length < 8) return erro(400, 'A senha precisa ter pelo menos 8 caracteres.', 'senha');
  return null;
}

module.exports = function rotasAuth(db) {
  return {
    'POST /api/cadastro': ({ corpo }) => {
      const falha = validarCadastro(corpo);
      if (falha) return falha;
      const nome = corpo.nome.trim(), usuario = corpo.usuario.trim(), email = corpo.email.trim();
      const existe = db.prepare('SELECT usuario, email FROM usuarios WHERE usuario = ? OR email = ?').get(usuario, email);
      if (existe) {
        return existe.usuario.toLowerCase() === usuario.toLowerCase()
          ? erro(409, 'Esse usuário já está em uso.', 'usuario')
          : erro(409, 'Esse e-mail já está cadastrado.', 'email');
      }
      const { lastInsertRowid } = db.prepare('INSERT INTO usuarios (nome, usuario, email, senha_hash) VALUES (?, ?, ?, ?)')
        .run(nome, usuario, email, hashSenha(corpo.senha));
      criarColaboradorDaConta(db, Number(lastInsertRowid), nome);
      return { status: 201, corpo: { ok: true } };
    },

    'POST /api/login': ({ corpo }) => {
      const identificador = String(corpo.identificador || '').trim();
      const senha = String(corpo.senha || '');
      if (!identificador || !senha) return erro(400, 'Informe usuário ou e-mail e a senha.');
      const u = db.prepare('SELECT * FROM usuarios WHERE usuario = ? OR email = ?').get(identificador, identificador);
      const senhaOk = conferirSenha(senha, u ? u.senha_hash : HASH_FALSO);
      if (!u || !senhaOk) return erro(401, 'Usuário ou senha incorretos.');
      const token = criarSessao(db, u.id);
      return {
        status: 200,
        cabecalhos: { 'Set-Cookie': cookieSessao(token, DURACAO_SESSAO_MS / 1000) },
        corpo: { ok: true, usuario: { nome: u.nome, usuario: u.usuario } },
      };
    },

    'POST /api/logout': ({ cookies }) => {
      encerrarSessao(db, cookies.sessao);
      return { status: 200, cabecalhos: { 'Set-Cookie': cookieSessao('', 0) }, corpo: { ok: true } };
    },

    'GET /api/eu': ({ cookies }) => {
      const u = usuarioDaSessao(db, cookies.sessao);
      return u ? { status: 200, corpo: u } : erro(401, 'Não autenticado.');
    },
  };
};
