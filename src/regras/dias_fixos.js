// Regra: certas pessoas sempre trabalham em um dia fixo da semana (ex.: toda terça).
// Novas regras de escala entram em src/regras/, uma por arquivo, sem mexer na tela ou nas rotas.
const DIAS_FIXOS = [
  { colaborador: 'C0037', dia: 'ter' }, // Tatiane Lopes: sempre trabalha às terças
  { colaborador: 'C0033', dia: 'seg' }, // Kaique Ramos: sempre trabalha às segundas
];

// Devolve { colaborador: [datas] } com os dias fixos dentro do período em que a pessoa está disponível.
function diasFixos(loja, regras = DIAS_FIXOS) {
  const fixos = {};
  for (const { colaborador, dia } of regras) {
    const pessoa = loja.colaboradores.find((c) => c.id === colaborador);
    if (!pessoa) continue;
    fixos[colaborador] = loja.dias
      .filter((d) => d.dia === dia && !pessoa.indisponiveis.includes(d.data))
      .map((d) => d.data);
  }
  return fixos;
}

module.exports = { diasFixos, DIAS_FIXOS };
