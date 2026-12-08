// Cadastro de colaboradores feito pelo sistema (os CSVs de dados/ nunca são alterados).
const { carregarLoja } = require('./dados/loja');
const { diasDoCiclo } = require('./regras/ciclo');

// Cria o colaborador e, se ele tiver regime (ex.: 4 dias de trabalho e 3 de folga), pré-marca o ciclo na escala.
// Depois de criado, os dias podem ser ajustados à mão normalmente.
function criarColaborador(db, { loja = 'L004', nome, cargo, jornada, admissao, diasTrabalho = null, diasFolga = null }) {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM colaboradores_manuais").get();
  const id = 'M' + String(n + 1).padStart(4, '0');
  db.prepare(`INSERT INTO colaboradores_manuais (id, loja_id, nome, cargo, jornada, admissao, dias_trabalho, dias_folga)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(id, loja, nome, cargo, jornada, admissao, diasTrabalho, diasFolga);

  const dadosLoja = carregarLoja(loja, db);
  const pessoa = dadosLoja.colaboradores.find((c) => c.id === id);
  const inserir = db.prepare('INSERT OR IGNORE INTO escala_celulas (loja_id, data, colaborador_id) VALUES (?, ?, ?)');
  for (const data of diasDoCiclo(pessoa, dadosLoja)) inserir.run(loja, data, id);
  return id;
}

module.exports = { criarColaborador };
