// Rota de cadastro de colaboradores da loja (exige login, ver API_PUBLICA em servidor.js).
const { criarColaborador } = require('../colaboradores');

const CARGOS = ['vendedor', 'gerente'];
const JORNADAS = ['integral', 'meio_periodo'];

const erro = (campo, mensagem) => ({ status: 400, corpo: { erro: mensagem, campo } });

function dataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto || '')) return false;
  const d = new Date(texto + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

function diasInteiros(valor) {
  if (valor === undefined || valor === null || valor === '') return null;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 && n <= 7 ? n : NaN;
}

module.exports = function rotasColaboradores(db) {
  return {
    'POST /api/colaboradores': ({ corpo }) => {
      const nome = String(corpo.nome || '').trim();
      if (nome.length < 2 || nome.length > 80) return erro('nome', 'Informe o nome (2 a 80 caracteres).');
      if (!CARGOS.includes(corpo.cargo)) return erro('cargo', 'Escolha o cargo.');
      if (!JORNADAS.includes(corpo.jornada)) return erro('jornada', 'Escolha a jornada.');
      if (!dataValida(corpo.admissao)) return erro('admissao', 'Informe a data de admissão.');
      const diasTrabalho = diasInteiros(corpo.diasTrabalho), diasFolga = diasInteiros(corpo.diasFolga);
      if (Number.isNaN(diasTrabalho)) return erro('diasTrabalho', 'Dias de trabalho: um número de 1 a 7.');
      if (Number.isNaN(diasFolga)) return erro('diasFolga', 'Dias de folga: um número de 1 a 7.');
      if ((diasTrabalho === null) !== (diasFolga === null)) {
        return erro(diasTrabalho === null ? 'diasTrabalho' : 'diasFolga', 'Preencha os dias de trabalho e de folga, ou deixe os dois vazios.');
      }
      const id = criarColaborador(db, { nome, cargo: corpo.cargo, jornada: corpo.jornada, admissao: corpo.admissao, diasTrabalho, diasFolga });
      return { status: 201, corpo: { ok: true, id } };
    },
  };
};
