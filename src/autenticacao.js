// Senhas (scrypt) e sessões (token aleatório no cookie; só o hash fica no banco).
const crypto = require('node:crypto');

const DURACAO_SESSAO_MS = 8 * 60 * 60 * 1000;

function hashSenha(senha) {
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(senha, sal, 64);
  return `${sal.toString('hex')}:${hash.toString('hex')}`;
}

function conferirSenha(senha, armazenado) {
  const [salHex, hashHex] = String(armazenado).split(':');
  if (!salHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, 'hex');
  const obtido = crypto.scryptSync(senha, Buffer.from(salHex, 'hex'), esperado.length);
  return crypto.timingSafeEqual(esperado, obtido);
}

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

function criarSessao(db, usuarioId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessoes WHERE expira_em < ?').run(Date.now());
  db.prepare('INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)')
    .run(hashToken(token), usuarioId, Date.now() + DURACAO_SESSAO_MS);
  return token;
}

function usuarioDaSessao(db, token) {
  if (!token) return null;
  return db.prepare(`
    SELECT u.id, u.nome, u.usuario, u.email FROM sessoes s
    JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.token_hash = ? AND s.expira_em > ?`).get(hashToken(token), Date.now()) || null;
}

function encerrarSessao(db, token) {
  if (token) db.prepare('DELETE FROM sessoes WHERE token_hash = ?').run(hashToken(token));
}

module.exports = { hashSenha, conferirSenha, criarSessao, usuarioDaSessao, encerrarSessao, DURACAO_SESSAO_MS };
