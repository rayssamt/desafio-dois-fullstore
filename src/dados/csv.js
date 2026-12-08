// Leitor de CSV mínimo (vírgula, aspas duplas, UTF-8). Só lê; nunca escreve.
function lerCsv(texto) {
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  const texto2 = texto.replace(/^﻿/, '');
  for (let i = 0; i < texto2.length; i++) {
    const c = texto2[i];
    if (aspas) {
      if (c === '"' && texto2[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto2[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if (linha.some((x) => x !== '')) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  if (campo !== '' || linha.length) { linha.push(campo); if (linha.some((x) => x !== '')) linhas.push(linha); }
  const [cab, ...resto] = linhas;
  return resto.map((l) => Object.fromEntries(cab.map((nome, i) => [nome.trim(), (l[i] ?? '').trim()])));
}

module.exports = { lerCsv };
