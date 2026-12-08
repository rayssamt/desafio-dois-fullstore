# Desafio final do Programa de Estágio FullStore: Escala 5x2

Repositório modelo do Bloco 3. Cada participante cria a sua cópia, privada, a partir dele.

**Comece pelo [BRIEFING.md](BRIEFING.md):** o problema, as regras da escala e o que entregar.

## Como começar

Faça isto antes de o tempo começar a contar:

1. Nesta página do GitHub, clique em **Use this template** e depois em **Create a new repository**.
2. Dê um nome ao repositório, marque **Private** e crie.
3. Em **Settings → Collaborators**, convide o usuário `rodrigoimenes`.
4. Clone o repositório, abra o terminal na pasta dele e rode `claude`.
5. Mande um primeiro pedido qualquer e confira se a pasta `prompts/claude-code/` apareceu.

## Regras

- Tudo vai para o repositório: código, o `DECISOES.md` e os prompts.
- Faça commits pequenos, cada um com uma ideia só, inclusive do que deu errado.
- Não apague nem reescreva o histórico: nada de squash, de `--amend` em commit já enviado ou de `push --force`.
- Use só os dados de `dados/`. São fictícios.
- A tecnologia é livre, entre as que estão instaladas neste notebook.
- Para encerrar, digite `/terminar` no Claude Code. Ele faz o commit final, envia tudo para o GitHub e confere se chegou.

## IA e prompts

O Claude Code está liberado e é esperado que você use. Tudo o que você pedir a ele é registrado e será lido pela banca:
queremos ver como você usa a IA, não só o resultado.

A cada mensagem, o prompt vai sozinho para `prompts/claude-code/<data>.md`. Não apague nem edite esses arquivos.

## Como rodar o sistema

Precisa do Node 22.13 ou mais novo (testado no 24). Não há dependências para instalar.

```text
npm start      # abre em http://localhost:3000 (a tela inicial é o login)
npm test       # testes de cadastro e login
```

Depois de entrar, a tela **Escala** (`/escala.html`) mostra a loja L004 de 01 a 28/03/2027 com os dados de `dados/*.csv`, que são só lidos, nunca alterados. O botão **Adicionar colaborador** cadastra mais gente, com jornada e, se quiser, um regime próprio (ex.: 4 dias de trabalho e 3 de folga, que vem pré-marcado e pode ser ajustado). A escala não é obrigatoriamente 5x2.

O banco é um arquivo SQLite local em `banco/aurora.db`, criado na primeira execução e fora do git.

## Pastas

| Pasta ou arquivo | O que vai nela |
| --- | --- |
| `BRIEFING.md` | O problema, as regras e o que entregar |
| `CONTRATO.md` | Os dois formatos que o seu sistema precisa respeitar |
| `DECISOES.md` | As suas decisões, com as suas palavras |
| `dados/` | As lojas, os colaboradores, a cobertura mínima e as férias |
| `saida/` | A escala que o seu sistema gerar ou salvar |
| `src/` | O servidor: `servidor.js`, `banco.js`, `autenticacao.js` e uma pasta `rotas/` com um arquivo por área |
| `src/regras/` | As regras da escala, uma por arquivo (hoje: dias fixos de trabalho e ciclos de trabalho/folga) |
| `publico/` | As telas (HTML, CSS e JS do navegador) |
| `teste/` | Os testes automatizados |
| `banco/` | O arquivo do banco SQLite (não vai para o git) |
| `prompts/` | O histórico dos prompts, preenchido sozinho |
