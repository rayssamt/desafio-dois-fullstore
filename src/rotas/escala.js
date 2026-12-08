// Rotas da escala: dados da loja (vindos dos CSVs, só leitura) e a escala montada à mão (no banco).
// Regras de escala (5x2, cobertura, etc.) entrarão aqui como verificações separadas, quando forem definidas.
const { carregarLoja } = require('../dados/loja');

const LOJA = 'L004';

module.exports = function rotasEscala(db) {
  return {
    'GET /api/escala/dados': () => ({ status: 200, corpo: carregarLoja(LOJA, db) }),

    'GET /api/escala': () => {
      const trabalham = {};
      for (const { data, colaborador_id } of db.prepare('SELECT data, colaborador_id FROM escala_celulas WHERE loja_id = ? ORDER BY data').all(LOJA)) {
        (trabalham[data] ||= []).push(colaborador_id);
      }
      return { status: 200, corpo: { loja: LOJA, trabalham } };
    },

    // Marca ou desmarca um dia de trabalho: { data, colaborador, trabalha }
    'PUT /api/escala': ({ corpo }) => {
      const { data, colaborador, trabalha } = corpo;
      const loja = carregarLoja(LOJA, db);
      const pessoa = loja.colaboradores.find((c) => c.id === colaborador);
      if (!pessoa) return { status: 400, corpo: { erro: 'Colaborador desconhecido.' } };
      if (!loja.dias.some((d) => d.data === data)) return { status: 400, corpo: { erro: 'Data fora do período da escala.' } };
      if (typeof trabalha !== 'boolean') return { status: 400, corpo: { erro: 'Informe "trabalha" como verdadeiro ou falso.' } };
      if (trabalha && pessoa.indisponiveis.includes(data)) return { status: 409, corpo: { erro: 'Colaborador indisponível nesse dia.' } };
      if (trabalha) db.prepare('INSERT OR IGNORE INTO escala_celulas (loja_id, data, colaborador_id) VALUES (?, ?, ?)').run(LOJA, data, colaborador);
      else db.prepare('DELETE FROM escala_celulas WHERE loja_id = ? AND data = ? AND colaborador_id = ?').run(LOJA, data, colaborador);
      return { status: 200, corpo: { ok: true } };
    },
  };
};
