// Acesso ao banco SQLite (arquivo local em banco/). Novas tabelas entram em `migrar`.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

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
  `);
}

module.exports = { abrirBanco };
