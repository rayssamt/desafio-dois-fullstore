// Utilitários compartilhados pelas telas.
async function chamarApi(url, dados) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados || {}),
  });
  const corpo = await r.json().catch(() => ({}));
  return { ok: r.ok, corpo };
}

// Liga um formulário a um endpoint: envia JSON, mostra erro na tela, chama `aoSucesso` se der certo.
function ligarFormulario(idForm, url, aoSucesso) {
  const form = document.getElementById(idForm);
  const msg = document.getElementById('msg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.hidden = true;
    form.querySelectorAll('input').forEach((i) => i.removeAttribute('aria-invalid'));
    const botao = form.querySelector('button[type=submit]');
    botao.disabled = true;
    try {
      const { ok, corpo } = await chamarApi(url, Object.fromEntries(new FormData(form)));
      if (ok) return aoSucesso(corpo);
      msg.textContent = corpo.erro || 'Algo deu errado. Tente de novo.';
      msg.hidden = false;
      const campo = corpo.campo && form.elements[corpo.campo];
      if (campo) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); }
    } catch {
      msg.textContent = 'Não foi possível falar com o servidor.';
      msg.hidden = false;
    } finally {
      botao.disabled = false;
    }
  });
}
