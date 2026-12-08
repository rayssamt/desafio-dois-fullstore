const test = require('node:test');
const assert = require('node:assert');
const { abrirBanco } = require('../src/banco');
const { criarServidor } = require('../src/servidor');

async function subir() {
  const servidor = criarServidor(abrirBanco(':memory:'));
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const post = (rota, corpo, cookie) => fetch(base + rota, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) }, body: JSON.stringify(corpo),
  });
  return { base, post, fechar: () => servidor.close() };
}

const conta = { nome: 'Ana Teste', usuario: 'ana', email: 'ana@aurora.test', senha: 'senha-segura-1' };

test('cadastro, login por usuário e por e-mail, sessão e logout', async () => {
  const s = await subir();
  try {
    assert.strictEqual((await s.post('/api/cadastro', conta)).status, 201);

    for (const identificador of ['ana', 'ANA@aurora.test']) {
      const r = await s.post('/api/login', { identificador, senha: conta.senha });
      assert.strictEqual(r.status, 200);
      const cookie = r.headers.get('set-cookie').split(';')[0];
      assert.match(r.headers.get('set-cookie'), /HttpOnly/);
      const eu = await fetch(s.base + '/api/eu', { headers: { Cookie: cookie } });
      assert.strictEqual((await eu.json()).usuario, 'ana');
    }

    const r = await s.post('/api/login', { identificador: 'ana', senha: conta.senha });
    const cookie = r.headers.get('set-cookie').split(';')[0];
    await s.post('/api/logout', {}, cookie);
    assert.strictEqual((await fetch(s.base + '/api/eu', { headers: { Cookie: cookie } })).status, 401);
  } finally { s.fechar(); }
});

test('rejeita senha errada, usuário inexistente e cadastro duplicado ou inválido', async () => {
  const s = await subir();
  try {
    await s.post('/api/cadastro', conta);
    assert.strictEqual((await s.post('/api/login', { identificador: 'ana', senha: 'errada123' })).status, 401);
    assert.strictEqual((await s.post('/api/login', { identificador: 'ninguem', senha: 'qualquer123' })).status, 401);
    assert.strictEqual((await s.post('/api/cadastro', conta)).status, 409);
    assert.strictEqual((await s.post('/api/cadastro', { ...conta, usuario: 'outra', email: 'ANA@aurora.test' })).status, 409);
    assert.strictEqual((await s.post('/api/cadastro', { ...conta, usuario: 'b', senha: 'curta' })).status, 400);
  } finally { s.fechar(); }
});

test('página privada redireciona para o login sem sessão', async () => {
  const s = await subir();
  try {
    const r = await fetch(s.base + '/inicio.html', { redirect: 'manual' });
    assert.strictEqual(r.status, 302);
    assert.strictEqual(r.headers.get('location'), '/login.html');
    assert.strictEqual((await fetch(s.base + '/')).status, 200);
    assert.strictEqual((await fetch(s.base + '/..%2fpackage.json')).status, 404);
  } finally { s.fechar(); }
});
