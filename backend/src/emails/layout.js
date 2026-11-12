// Padrão visual de todos os emails do SERLabs. Mudar a "cara" dos emails é mexer só aqui:
// os modelos (pasta templates/) descrevem apenas o conteúdo, e este arquivo monta o HTML
// e a versão em texto puro a partir dele.
//
// Conteúdo que um modelo devolve:
//   assunto     string                      assunto do email
//   titulo      string                      título em destaque no topo
//   paragrafos  string[]                    texto corrido, um item por parágrafo
//   detalhes    [rotulo, valor][]           (opcional) tabela de dados; valor pode ser string[]
//   acao        { rotulo, url }             (opcional) botão principal
//   notas       string[]                    (opcional) observações em letra menor
//
// Todo texto é escapado aqui. Os modelos nunca escrevem HTML, então dados digitados por
// usuários (justificativa, nome, curso...) não conseguem injetar marcação no email.

const CORES = {
  fundo: '#eef4fa',
  cartao: '#ffffff',
  marca: '#2f5bb7',
  texto: '#0b0b0b',
  textoSuave: '#5a6572',
  borda: '#d4dfe8',
  detalhe: '#f4f8fc',
};

const FONTE = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const RODAPE = 'Este é um email automático do SERLabs. Não é preciso responder.';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

const linhasDe = (valor) => (Array.isArray(valor) ? valor : [valor]).map((item) => String(item));

function detalhesHtml(detalhes) {
  if (detalhes.length === 0) return '';

  const linhas = detalhes
    .map(
      ([rotulo, valor]) => `
            <tr>
              <td style="padding:8px 12px;${FONTE}font-size:13px;color:${CORES.textoSuave};vertical-align:top;white-space:nowrap;">${escapeHtml(rotulo)}</td>
              <td style="padding:8px 12px;${FONTE}font-size:14px;color:${CORES.texto};">${linhasDe(valor).map(escapeHtml).join('<br>')}</td>
            </tr>`,
    )
    .join('');

  return `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;background:${CORES.detalhe};border:1px solid ${CORES.borda};border-radius:8px;">${linhas}
          </table>`;
}

function acaoHtml(acao) {
  if (!acao) return '';

  const url = escapeHtml(acao.url);
  return `
          <p style="margin:8px 0 20px;">
            <a href="${url}" style="display:inline-block;padding:12px 24px;background:${CORES.marca};color:#ffffff;${FONTE}font-size:15px;font-weight:600;text-decoration:none;border-radius:8px;">${escapeHtml(acao.rotulo)}</a>
          </p>
          <p style="margin:0 0 20px;${FONTE}font-size:12px;color:${CORES.textoSuave};word-break:break-all;">Se o botão não funcionar, copie e cole este endereço no navegador:<br>${url}</p>`;
}

function renderHtml({ assunto, titulo, paragrafos, detalhes, acao, notas }) {
  const paragrafosHtml = paragrafos
    .map(
      (texto) => `
          <p style="margin:0 0 16px;${FONTE}font-size:15px;line-height:1.5;color:${CORES.texto};">${escapeHtml(texto)}</p>`,
    )
    .join('');
  const notasHtml = notas
    .map(
      (texto) => `
          <p style="margin:0 0 8px;${FONTE}font-size:12px;line-height:1.5;color:${CORES.textoSuave};">${escapeHtml(texto)}</p>`,
    )
    .join('');

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(assunto)}</title>
</head>
<body style="margin:0;padding:0;background:${CORES.fundo};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CORES.fundo};padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${CORES.cartao};border:1px solid ${CORES.borda};border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:18px 28px;background:${CORES.marca};${FONTE}font-size:18px;font-weight:700;color:#ffffff;">SERLabs</td>
          </tr>
          <tr>
            <td style="padding:28px;">
          <h1 style="margin:0 0 16px;${FONTE}font-size:20px;line-height:1.3;color:${CORES.texto};">${escapeHtml(titulo)}</h1>${paragrafosHtml}${detalhesHtml(detalhes)}${acaoHtml(acao)}${notasHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;border-top:1px solid ${CORES.borda};${FONTE}font-size:12px;color:${CORES.textoSuave};">${RODAPE}</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;
}

// Versão sem formatação, para clientes de email que não exibem HTML.
function renderTexto({ titulo, paragrafos, detalhes, acao, notas }) {
  const blocos = [titulo, ...paragrafos];

  if (detalhes.length > 0) {
    blocos.push(
      detalhes.map(([rotulo, valor]) => `${rotulo}: ${linhasDe(valor).join('; ')}`).join('\n'),
    );
  }
  if (acao) blocos.push(`${acao.rotulo}: ${acao.url}`);

  blocos.push(...notas, RODAPE);
  return blocos.join('\n\n');
}

export function renderLayout(conteudo) {
  const completo = { paragrafos: [], detalhes: [], acao: null, notas: [], ...conteudo };

  return {
    assunto: completo.assunto,
    html: renderHtml(completo),
    texto: renderTexto(completo),
  };
}
