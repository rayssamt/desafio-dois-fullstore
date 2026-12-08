// Regra: regime de ciclo por pessoa (N dias de trabalho e M de folga, repetidos), não necessariamente 5x2.
// Devolve as datas de trabalho do ciclo, começando no primeiro dia da admissão dentro do período
// e pulando os dias em que a pessoa está indisponível.
function diasDoCiclo(pessoa, loja) {
  if (!pessoa.regime) return [];
  const { trabalho, folga } = pessoa.regime;
  const inicio = loja.dias.findIndex((d) => !pessoa.admissao || d.data >= pessoa.admissao);
  if (inicio < 0) return [];
  return loja.dias
    .slice(inicio)
    .filter((d, i) => i % (trabalho + folga) < trabalho)
    .map((d) => d.data)
    .filter((data) => !pessoa.indisponiveis.includes(data));
}

module.exports = { diasDoCiclo };
