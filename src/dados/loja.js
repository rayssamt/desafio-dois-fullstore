// Lê os CSVs de dados/ (somente leitura) e devolve a loja já limpa, em memória.
// Limpezas: datas dd/mm/aaaa -> aaaa-mm-dd, cargo em minúsculo sem flexão, colaboradores repetidos uma vez só.
const fs = require('node:fs');
const path = require('node:path');
const { lerCsv } = require('./csv');

const PASTA = path.join(__dirname, '..', '..', 'dados');
const PERIODO = { inicio: '2027-03-01', fim: '2027-03-28' }; // segunda a domingo, 4 semanas (BRIEFING.md)
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

const ler = (nome) => lerCsv(fs.readFileSync(path.join(PASTA, nome), 'utf8'));

function paraIso(data) {
  if (!data) return null;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data);
  return br ? `${br[3]}-${br[2]}-${br[1]}` : data;
}

const normalizarCargo = (cargo) => cargo.toLowerCase().replace(/^vendedora$/, 'vendedor');

function diasDoPeriodo({ inicio, fim } = PERIODO) {
  const dias = [];
  for (let d = new Date(inicio + 'T00:00:00Z'); d <= new Date(fim + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
    const data = d.toISOString().slice(0, 10);
    dias.push({ data, dia: DIAS_SEMANA[d.getUTCDay()] });
  }
  return dias;
}

// `db` (opcional) acrescenta as pessoas cadastradas pelo sistema aos colaboradores do CSV.
function carregarLoja(lojaId = 'L004', db = null) {
  const loja = ler('lojas.csv').find((l) => l.loja_id === lojaId);
  if (!loja) throw new Error(`Loja ${lojaId} não encontrada em dados/lojas.csv`);

  const vistos = new Set();
  const colaboradores = [];
  for (const c of ler('colaboradores.csv')) {
    if (c.loja_id !== lojaId || vistos.has(c.colaborador_id)) continue;
    vistos.add(c.colaborador_id);
    colaboradores.push({
      id: c.colaborador_id, nome: c.nome, cargo: normalizarCargo(c.cargo),
      admissao: paraIso(c.data_admissao), desligamento: paraIso(c.data_desligamento),
      anotacao: c.anotacao_do_gerente,
    });
  }

  if (db) {
    for (const e of db.prepare('SELECT id, nome, cargo, admissao FROM colaboradores_extra WHERE loja_id = ? ORDER BY usuario_id').all(lojaId)) {
      if (vistos.has(e.id)) continue;
      vistos.add(e.id);
      colaboradores.push({ id: e.id, nome: e.nome, cargo: e.cargo, admissao: e.admissao, desligamento: null, anotacao: '' });
    }
  }

  if (db) {
    for (const m of db.prepare('SELECT * FROM colaboradores_manuais WHERE loja_id = ? ORDER BY id').all(lojaId)) {
      if (vistos.has(m.id)) continue;
      vistos.add(m.id);
      colaboradores.push({
        id: m.id, nome: m.nome, cargo: m.cargo, jornada: m.jornada, admissao: m.admissao, desligamento: null, anotacao: '',
        regime: m.dias_trabalho ? { trabalho: m.dias_trabalho, folga: m.dias_folga } : null,
      });
    }
  }

  const ferias = ler('ferias.csv').filter((f) => f.loja_id === lojaId)
    .map((f) => ({ colaborador: f.colaborador_id, inicio: paraIso(f.inicio), fim: paraIso(f.fim) }));

  const cob = ler('cobertura_minima.csv').find((c) => c.loja_id === lojaId) || {};
  const cobertura = Object.fromEntries(DIAS_SEMANA.map((d) => [d, Number(cob[d]) || 0]));

  const dias = diasDoPeriodo();
  for (const c of colaboradores) {
    c.jornada ??= 'integral';
    c.regime ??= null;
    const fer = ferias.filter((f) => f.colaborador === c.id);
    c.indisponiveis = dias.map((d) => d.data).filter((data) =>
      (c.admissao && data < c.admissao) || (c.desligamento && data > c.desligamento) ||
      fer.some((f) => data >= f.inicio && data <= f.fim));
  }

  return {
    loja: { id: loja.loja_id, nome: loja.nome, cidade: loja.cidade, uf: loja.uf, gerente: loja.gerente_loja, abreDomingo: loja.abre_domingo === 'sim' },
    periodo: PERIODO, dias, colaboradores, ferias, cobertura,
  };
}

module.exports = { carregarLoja, PERIODO };
