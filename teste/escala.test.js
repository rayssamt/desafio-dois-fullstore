const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { abrirBanco } = require('../src/banco');
const { criarServidor } = require('../src/servidor');
const { carregarLoja } = require('../src/dados/loja');
const { lerCsv } = require('../src/dados/csv');
const { diasDoCiclo } = require('../src/regras/ciclo');
const { diasFixos } = require('../src/regras/dias_fixos');

const PASTA = path.join(__dirname, '..', 'dados');
const hashDados = () => crypto.createHash('sha256').update(
  fs.readdirSync(PASTA).sort().map((f) => fs.readFileSync(path.join(PASTA, f))).join('\0')).digest('hex');

test('lê os CSVs da loja: duplicata, datas dd/mm/aaaa, cargo e indisponibilidades', () => {
  const antes = hashDados();
  const l = carregarLoja('L004');
  const por = Object.fromEntries(l.colaboradores.map((c) => [c.id, c]));
  assert.strictEqual(l.colaboradores.length, 11);
  assert.strictEqual(l.colaboradores.filter((c) => c.id === 'C0033').length, 1);
  assert.strictEqual(l.dias.length, 28);
  assert.strictEqual(por.C1203.admissao, '2027-03-17');
  assert.strictEqual(por.C0036.cargo, 'vendedor');
  assert.ok(por.C1203.indisponiveis.includes('2027-03-16') && !por.C1203.indisponiveis.includes('2027-03-17'));
  assert.ok(por.C0038.indisponiveis.includes('2027-03-20') && !por.C0038.indisponiveis.includes('2027-03-19'));
  assert.deepStrictEqual(por.C0035.indisponiveis[0], '2027-03-08');
  assert.strictEqual(por.C0036.indisponiveis.length, 7); // férias 17/03 a 23/03
  assert.deepStrictEqual(l.cobertura, { seg: 5, ter: 5, qua: 5, qui: 6, sex: 7, sab: 8, dom: 7 });
  assert.strictEqual(hashDados(), antes, 'os CSVs não podem mudar');
});

test('dias fixos: Kaique nas segundas, Tatiane nas terças, só quando disponíveis', () => {
  const loja = carregarLoja('L004');
  const f = diasFixos(loja);
  assert.deepStrictEqual(f.C0033, ['2027-03-01', '2027-03-08', '2027-03-15', '2027-03-22']);
  assert.deepStrictEqual(f.C0037, ['2027-03-02', '2027-03-09', '2027-03-16', '2027-03-23']);
  // dia em que a pessoa está de férias não vira dia fixo
  const ferias = diasFixos(loja, [{ colaborador: 'C0035', dia: 'ter' }]); // Marcelo, férias 08 a 14/03
  assert.deepStrictEqual(ferias.C0035, ['2027-03-02', '2027-03-16', '2027-03-23']);
});

test('ciclo 4x3 do Otávio a partir de 22/03 (e respeita indisponibilidade)', () => {
  const loja = carregarLoja('L004');
  const otavio = { admissao: '2027-03-22', regime: { trabalho: 4, folga: 3 }, indisponiveis: [] };
  assert.deepStrictEqual(diasDoCiclo(otavio, loja), ['2027-03-22', '2027-03-23', '2027-03-24', '2027-03-25']);
  const semRegime = { admissao: '2027-03-01', regime: null, indisponiveis: [] };
  assert.deepStrictEqual(diasDoCiclo(semRegime, loja), []);
  // ciclo 4x3 desde 01/03 cobre seg-qui das 4 semanas; um dia indisponível some
  const todo = { admissao: '2027-03-01', regime: { trabalho: 4, folga: 3 }, indisponiveis: ['2027-03-02'] };
  const dias = diasDoCiclo(todo, loja);
  assert.strictEqual(dias.length, 15);
  assert.ok(!dias.includes('2027-03-02'));
});

test('leitor de CSV respeita aspas e vírgulas', () => {
  assert.deepStrictEqual(lerCsv('a,b\n1,"x, y"\n'), [{ a: '1', b: 'x, y' }]);
});

test('API da escala exige login e grava só dias disponíveis', async () => {
  const servidor = criarServidor(abrirBanco(':memory:'));
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const json = (rota, metodo, corpo, cookie) => fetch(base + rota, {
    method: metodo, headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) }, body: corpo && JSON.stringify(corpo),
  });
  try {
    assert.strictEqual((await json('/api/escala/dados', 'GET')).status, 401);
    assert.strictEqual((await json('/api/escala', 'PUT', {})).status, 401);

    await json('/api/cadastro', 'POST', { nome: 'Ana', usuario: 'ana', email: 'a@a.test', senha: 'senha-segura-1' });
    const cookie = (await json('/api/login', 'POST', { identificador: 'ana', senha: 'senha-segura-1' })).headers.get('set-cookie').split(';')[0];

    // quem se cadastra passa a aparecer na escala, junto com os 11 dos CSVs
    const dados = await (await json('/api/escala/dados', 'GET', null, cookie)).json();
    assert.strictEqual(dados.colaboradores.length, 12);
    const ana = dados.colaboradores.find((c) => c.nome === 'Ana');
    assert.ok(ana && ana.indisponiveis.length === 0);
    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-03-02', colaborador: ana.id, trabalha: true }, cookie)).status, 200);
    await json('/api/escala', 'PUT', { data: '2027-03-02', colaborador: ana.id, trabalha: false }, cookie);

    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-03-02', colaborador: 'C0031', trabalha: true }, cookie)).status, 200);
    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-03-09', colaborador: 'C0035', trabalha: true }, cookie)).status, 409); // férias
    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-03-10', colaborador: 'C1203', trabalha: true }, cookie)).status, 409); // antes da admissão
    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-04-01', colaborador: 'C0031', trabalha: true }, cookie)).status, 400);
    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-03-02', colaborador: 'X', trabalha: true }, cookie)).status, 400);

    // dias fixos já vêm marcados e não podem virar folga
    const fixa = await (await json('/api/escala', 'GET', null, cookie)).json();
    assert.deepStrictEqual(fixa.trabalham['2027-03-01'], ['C0033']);
    assert.deepStrictEqual(fixa.trabalham['2027-03-02'].sort(), ['C0031', 'C0037']);
    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-03-01', colaborador: 'C0033', trabalha: false }, cookie)).status, 409);
    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-03-02', colaborador: 'C0037', trabalha: false }, cookie)).status, 409);

    // cadastro de colaborador: validação e ciclo pré-marcado, ajustável à mão
    assert.strictEqual((await json('/api/colaboradores', 'POST', { nome: 'X' })).status, 401);
    const ruim = await json('/api/colaboradores', 'POST', { nome: 'Otávio', cargo: 'vendedor', jornada: 'meio_periodo', admissao: '2027-03-22', diasTrabalho: 4 }, cookie);
    assert.strictEqual(ruim.status, 400);
    assert.strictEqual((await ruim.json()).campo, 'diasFolga');
    assert.strictEqual((await json('/api/colaboradores', 'POST', { nome: 'Otávio', cargo: 'chefe', jornada: 'integral', admissao: '2027-03-22' }, cookie)).status, 400);
    const novo = await json('/api/colaboradores', 'POST', { nome: 'Otávio', cargo: 'vendedor', jornada: 'meio_periodo', admissao: '2027-03-22', diasTrabalho: '4', diasFolga: '3' }, cookie);
    assert.strictEqual(novo.status, 201);
    const otavioId = (await novo.json()).id;
    const d2 = await (await json('/api/escala/dados', 'GET', null, cookie)).json();
    const o = d2.colaboradores.find((c) => c.id === otavioId);
    assert.deepStrictEqual(o.regime, { trabalho: 4, folga: 3 });
    assert.strictEqual(o.jornada, 'meio_periodo');
    assert.strictEqual(o.indisponiveis.length, 21);
    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-03-10', colaborador: otavioId, trabalha: true }, cookie)).status, 409);
    const cic = await (await json('/api/escala', 'GET', null, cookie)).json();
    assert.ok(['22', '23', '24', '25'].every((d) => cic.trabalham[`2027-03-${d}`].includes(otavioId)));
    assert.ok(!(cic.trabalham['2027-03-26'] || []).includes(otavioId));
    assert.strictEqual((await json('/api/escala', 'PUT', { data: '2027-03-25', colaborador: otavioId, trabalha: false }, cookie)).status, 200);

    let esc = await (await json('/api/escala', 'GET', null, cookie)).json();
    assert.deepStrictEqual(esc.trabalham['2027-03-02'].sort(), ['C0031', 'C0037']);
    await json('/api/escala', 'PUT', { data: '2027-03-02', colaborador: 'C0031', trabalha: false }, cookie);
    esc = await (await json('/api/escala', 'GET', null, cookie)).json();
    assert.deepStrictEqual(esc.trabalham['2027-03-02'], ['C0037']);
  } finally { servidor.close(); }
});
