// Acesso ao banco SQLite (arquivo local em banco/). Novas tabelas entram em `migrar`.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const LOJA_PADRAO = 'L004';

function abrirBanco(arquivo = process.env.BANCO_ARQUIVO || path.join(__dirname, '..', 'banco', 'aurora.db')) {
  if (arquivo !== ':memory:') fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  const db = new DatabaseSync(arquivo);
  db.exec('PRAGMA foreign_keys = ON');
  migrar(db);
  return db;
}

function migrar(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      nome       TEXT NOT NULL,
      usuario    TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email      TEXT NOT NULL UNIQUE COLLATE NOCASE,
      senha_hash TEXT NOT NULL,
      criado_em  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sessoes (
      token_hash TEXT PRIMARY KEY,
      usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      expira_em  INTEGER NOT NULL
    );
    -- Escala montada à mão: uma linha por pessoa que trabalha em um dia. Os CSVs de dados/ não são tocados.
    CREATE TABLE IF NOT EXISTS escala_celulas (
      loja_id        TEXT NOT NULL,
      data           TEXT NOT NULL,
      colaborador_id TEXT NOT NULL,
      PRIMARY KEY (loja_id, data, colaborador_id)
    );
    -- Pessoas cadastradas pelo sistema (além das de dados/colaboradores.csv, que nunca é alterado).
    CREATE TABLE IF NOT EXISTS colaboradores_extra (
      id         TEXT PRIMARY KEY,
      usuario_id INTEGER NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
      loja_id    TEXT NOT NULL,
      nome       TEXT NOT NULL,
      cargo      TEXT NOT NULL,
      admissao   TEXT NOT NULL
    );
    -- Colaboradores cadastrados pelo formulário da escala. dias_trabalho/dias_folga vazios = sem regime fixo.
    CREATE TABLE IF NOT EXISTS colaboradores_manuais (
      id            TEXT PRIMARY KEY,
      loja_id       TEXT NOT NULL,
      nome          TEXT NOT NULL,
      cargo         TEXT NOT NULL,
      jornada       TEXT NOT NULL,
      admissao      TEXT NOT NULL,
      dias_trabalho INTEGER,
      dias_folga    INTEGER
    );
  `);
  // Contas criadas antes desta tabela existir também entram na escala.
  for (const u of db.prepare('SELECT id, nome FROM usuarios WHERE id NOT IN (SELECT usuario_id FROM colaboradores_extra)').all()) {
    criarColaboradorDaConta(db, u.id, u.nome);
  }
}

// Toda conta cadastrada vira uma pessoa da loja padrão na escala (cargo e admissão padrão: vendedor, hoje).
function criarColaboradorDaConta(db, usuarioId, nome, lojaId = LOJA_PADRAO) {
  db.prepare(`INSERT INTO colaboradores_extra (id, usuario_id, loja_id, nome, cargo, admissao)
              VALUES (?, ?, ?, ?, 'vendedor', date('now'))`)
    .run('U' + String(usuarioId).padStart(4, '0'), usuarioId, lojaId, nome);
}

module.exports = { abrirBanco, criarColaboradorDaConta, LOJA_PADRAO };
