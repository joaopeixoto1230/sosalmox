import { EMPRESA } from './empresa'
import { imprimirComNome, nomeArquivo } from './impressao'
import { statusGeradorLabel } from './formatters'

// Lista da frota de geradores, para imprimir ou salvar em PDF.
//
// O João precisava mandar a lista dos geradores para fora da empresa e não
// tinha de onde tirar: os dados vivem no banco e só apareciam na tela, card a
// card. Este documento sai da MESMA lista que está em `/geradores`, já com o
// filtro aplicado — se a tela está mostrando só os disponíveis, é isso que o
// papel traz, e o cabeçalho diz qual recorte foi usado.

const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))

/**
 * Contagem por situação, para o resumo do cabeçalho.
 * Parte pura, coberta por teste: é o número que vai no documento assinado de
 * inventário, e errar aqui é pior que não ter o documento.
 */
export function resumoFrota(geradores = []) {
  const conta = estado => geradores.filter(g => g?.status === estado).length
  return {
    total: geradores.length,
    disponiveis: conta('disponivel'),
    emEvento: conta('em_evento'),
    emLocacao: conta('locacao'),
    sublocados: conta('sublocado'),
    emManutencao: conta('manutencao'),
    comDefeito: geradores.filter(g => g?.temDefeito).length,
  }
}

/** Horímetro formatado, respeitando o equipamento que não tem o aparelho. */
export function horimetroTexto(gg) {
  if (gg?.semHorimetro) return 'sem horímetro'
  const h = Number(gg?.horimetroAtual)
  return Number.isFinite(h) && h > 0 ? `${h.toLocaleString('pt-BR')} h` : '—'
}

/**
 * Monta o HTML do documento. Separado da impressão de propósito: assim dá para
 * renderizar e CONFERIR o papel sem navegador de usuário no meio.
 * @param geradores  a lista JÁ filtrada e ordenada, como está na tela
 * @param recorte    texto do filtro aplicado (ex: "Disponíveis"), ou vazio
 */
export function montarHtmlFrota(geradores = [], recorte = '', hojeTexto) {
  const r = resumoFrota(geradores)
  const hoje = hojeTexto || new Date().toLocaleDateString('pt-BR')

  const linhas = geradores.map(g => `
    <tr>
      <td class="cod">${esc(g.codigo)}</td>
      <td>${esc(g.potencia) || '—'}</td>
      <td>${esc([g.marca, g.modelo].filter(Boolean).join(' ')) || '—'}</td>
      <td><span class="st st-${esc(g.status || 'disponivel')}">${esc(statusGeradorLabel(g.status))}</span>${
        g.temDefeito ? '<span class="def">defeito</span>' : ''}</td>
      <td class="loc">${esc(g.localizacao || 'Pátio SOS')}${
        g.eventoNome ? `<div class="ev">${esc(g.eventoNome)}</div>` : ''}</td>
      <td class="num">${esc(horimetroTexto(g))}</td>
      <td class="prev">${esc(g.proximaPreventiva || '—')}</td>
    </tr>`).join('')

  // Só entram no resumo as situações que existem na lista: imprimir
  // "0 sublocados" num recorte de disponíveis é ruído.
  const pilulas = [
    ['Disponíveis', r.disponiveis, 'disponivel'],
    ['Em evento', r.emEvento, 'em_evento'],
    ['Em locação', r.emLocacao, 'locacao'],
    ['Sublocados', r.sublocados, 'sublocado'],
    ['Em manutenção', r.emManutencao, 'manutencao'],
    ['Com defeito', r.comDefeito, 'defeito'],
  ].filter(([, n]) => n > 0)
    .map(([rotulo, n, estado]) => `<span class="pil pil-${estado}"><b>${n}</b> ${rotulo}</span>`)
    .join('')

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<title>Frota de Geradores — ${esc(EMPRESA.nomeFantasia)}</title>
<style>
  @page { size: A4; margin: 13mm 12mm 15mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1a1a1a; margin: 0;
         font-size: 9.5pt; line-height: 1.35; }

  .topo { display: flex; justify-content: space-between; align-items: flex-end;
          border-bottom: 3px solid #CC0000; padding-bottom: 9px; }
  .topo h1 { font-size: 18pt; margin: 0; color: #0A0A0A; }
  .topo .sub { font-size: 9pt; color: #777; margin-top: 2px; }
  .topo .dir { text-align: right; font-size: 8pt; color: #888; line-height: 1.5; }
  .topo .dir b { display: block; color: #CC0000; font-size: 11pt; letter-spacing: .5px; }

  .resumo { margin: 11px 0 13px; }
  .pil { display: inline-block; border-radius: 4px; padding: 3px 8px; margin: 0 5px 4px 0;
         font-size: 8.5pt; background: #F3F3F3; color: #555; }
  .pil b { color: #0A0A0A; font-size: 10pt; }
  .pil-disponivel { background: #E9F7EE; color: #216B38; }
  .pil-em_evento  { background: #FFF6DC; color: #7A5B00; }
  .pil-locacao    { background: #F1EBFB; color: #5B3A9B; }
  .pil-sublocado  { background: #E6F5F4; color: #1F6B66; }
  .pil-manutencao { background: #FFF0E3; color: #8A4B10; }
  .pil-defeito    { background: #FDECEC; color: #A32020; }

  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  th { background: #0A0A0A; color: #fff; text-align: left; padding: 5px 7px;
       font-size: 7.5pt; text-transform: uppercase; letter-spacing: .5px; font-weight: 700; }
  td { padding: 4px 7px; border-bottom: 1px solid #EFEFEF; vertical-align: top; }
  tr:nth-child(even) td { background: #FAFAFA; }
  .cod { font-weight: 700; white-space: nowrap; }
  .num { text-align: right; white-space: nowrap; color: #555; }
  .prev { white-space: nowrap; color: #555; }
  .loc { color: #555; }
  .ev { color: #999; font-size: 8pt; }

  .st { display: inline-block; border-radius: 3px; padding: 1px 5px; font-size: 8pt;
        white-space: nowrap; }
  .st-disponivel { background: #E9F7EE; color: #216B38; }
  .st-em_evento  { background: #FFF6DC; color: #7A5B00; }
  .st-locacao    { background: #F1EBFB; color: #5B3A9B; }
  .st-sublocado  { background: #E6F5F4; color: #1F6B66; }
  .st-manutencao { background: #FFF0E3; color: #8A4B10; }
  .st-defeito    { background: #FDECEC; color: #A32020; }
  .def { display: inline-block; margin-left: 4px; font-size: 7.5pt; color: #A32020;
         font-style: italic; }
</style>
</head>
<body>
  <div class="topo">
    <div>
      <h1>Frota de Geradores</h1>
      <div class="sub">${r.total} ${r.total === 1 ? 'gerador' : 'geradores'}${
        recorte ? ` · recorte: ${esc(recorte)}` : ' · frota completa'} · posição de ${hoje}</div>
    </div>
    <div class="dir">
      <b>SOS ENERGIA</b>
      ${esc(EMPRESA.razaoSocial)}<br>
      CNPJ ${esc(EMPRESA.cnpj)}
    </div>
  </div>

  <div class="resumo">${pilulas}</div>

  <table>
    <thead>
      <tr>
        <th>Código</th><th>Potência</th><th>Marca / Modelo</th><th>Situação</th>
        <th>Onde está</th><th style="text-align:right">Horímetro</th><th>Próx. preventiva</th>
      </tr>
    </thead>
    <tbody>${linhas}</tbody>
  </table>
</body>
</html>`
}

/** Abre o diálogo de impressão com a lista. */
export function gerarListaFrota(geradores = [], recorte = '') {
  if (geradores.length === 0) {
    window.alert('Não há gerador nenhum na lista para imprimir.')
    return
  }
  const hoje = new Date().toLocaleDateString('pt-BR')
  const html = montarHtmlFrota(geradores, recorte, hoje)

  // Impressão por iframe oculto, como os outros relatórios: abrir aba nova
  // travava o sistema ao voltar.
  const anterior = document.getElementById('frota-print-frame')
  if (anterior) anterior.remove()

  const iframe = document.createElement('iframe')
  iframe.id = 'frota-print-frame'
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
  iframe.onload = () => {
    imprimirComNome(iframe.contentWindow, nomeArquivo('Frota de Geradores', recorte, hoje))
    setTimeout(() => iframe.remove(), 60000)
  }
  document.body.appendChild(iframe)
  iframe.srcdoc = html
}
