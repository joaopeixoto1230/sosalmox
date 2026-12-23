// Gera o PDF da tabela de referências de filtro por gerador.
//
// Uso:  npx playwright install chromium   (só na primeira vez)
//       node scripts/gerar-pdf-filtros.mjs [caminho/do/arquivo.pdf]
//
// Fonte: src/firebase/seed.js — a planilha de referências que o João importou
// quando o sistema nasceu. São as REFERÊNCIAS (que filtro cada GG usa), não o
// estoque: no seed toda quantidade é 0, porque o estoque real vive no Firestore.
//
// Organizado por POTÊNCIA, que é como o almoxarifado guarda os filtros na
// prateleira, com um índice por GG na frente para achar o gerador rápido.

import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

// Caminho do projeto a partir deste arquivo, para rodar de qualquer pasta.
const RAIZ = new URL('..', import.meta.url).pathname.replace(/\/$/, '')
const SAIDA = process.argv[2] || `${RAIZ}/filtros-por-gerador.pdf`

const EMPRESA = {
  razaoSocial: 'SOS MOVEL TRES R LTDA',
  nomeFantasia: 'SOS Energia',
  cnpj: '72.642.655/0001-74',
  endereco: 'SMSE Quadra 17, Lote 01, Samambaia/DF',
}

const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))

// Ordem fixa dos tipos: é a sequência em que o mecânico troca na preventiva.
const ORDEM_TIPO = [
  'Filtro de Combustível 1',
  'Filtro de Combustível 2',
  'Filtro Separador de Água',
  'Filtro de Óleo',
  'Filtro de Ar',
]
const CURTO = {
  'Filtro de Combustível 1': 'Combustível 1',
  'Filtro de Combustível 2': 'Combustível 2',
  'Filtro Separador de Água': 'Separador de Água',
  'Filtro de Óleo': 'Óleo',
  'Filtro de Ar': 'Ar',
}

const bruto = readFileSync(`${RAIZ}/src/firebase/seed.js`, 'utf8')
const filtros = [...bruto.matchAll(/\{"id": "flt_[^}]+\}/g)].map(m => JSON.parse(m[0]))

// kVA como número, para ordenar 50 antes de 500 (texto ordenaria errado)
const kva = p => Number(String(p).replace(/[^\d]/g, '')) || 0
const rotuloPot = p => `${kva(p)} kVA`

const porPotencia = new Map()
for (const f of filtros) {
  if (!porPotencia.has(f.potenciaGG)) porPotencia.set(f.potenciaGG, new Map())
  const ggs = porPotencia.get(f.potenciaGG)
  if (!ggs.has(f.ggId)) ggs.set(f.ggId, [])
  ggs.get(f.ggId).push(f)
}

const potenciasOrdenadas = [...porPotencia.keys()].sort((a, b) => kva(a) - kva(b))

// Índice GG -> potência, para achar o gerador sem varrer o documento
const indice = [...new Set(filtros.map(f => f.ggId))]
  .sort()
  .map(gg => ({ gg, pot: filtros.find(f => f.ggId === gg).potenciaGG }))

const linhasIndice = indice.map(i =>
  `<span class="chip"><b>${esc(i.gg)}</b> ${esc(rotuloPot(i.pot))}</span>`).join('')

const secoes = potenciasOrdenadas.map(pot => {
  const ggs = porPotencia.get(pot)
  const blocos = [...ggs.keys()].sort().map(gg => {
    const itens = ggs.get(gg).sort(
      (a, b) => ORDEM_TIPO.indexOf(a.tipo) - ORDEM_TIPO.indexOf(b.tipo))
    const linhas = itens.map(f => `
      <tr>
        <td class="tipo">${esc(CURTO[f.tipo] || f.tipo)}</td>
        <td class="ref"><b>${esc(f.referencia)}</b>${
          f.referenciaCompleta && f.referenciaCompleta !== f.referencia
            ? `<div class="alt">ou ${esc(f.referenciaCompleta.replace(f.referencia, '').replace(/^\s*(ou|e)\s*/i, '').trim())}</div>`
            : ''}</td>
        <td class="forn">${f.fornecedor === 'N/I' ? '<span class="ni">não informado</span>' : esc(f.fornecedor)}</td>
      </tr>`).join('')
    return `
      <div class="gg">
        <div class="gg-cab"><span class="gg-cod">${esc(gg)}</span><span class="gg-qtd">${itens.length} ${itens.length === 1 ? 'filtro' : 'filtros'}</span></div>
        <table>
          <thead><tr><th>Tipo</th><th>Referência</th><th>Fornecedor</th></tr></thead>
          <tbody>${linhas}</tbody>
        </table>
      </div>`
  }).join('')

  return `
    <section class="pot">
      <h2>${esc(rotuloPot(pot))} <span class="pot-ggs">${ggs.size} ${ggs.size === 1 ? 'gerador' : 'geradores'}</span></h2>
      <div class="grade">${blocos}</div>
    </section>`
}).join('')

const hoje = new Date().toLocaleDateString('pt-BR')

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Filtros por Gerador — SOS Energia</title>
<style>
  @page { size: A4; margin: 14mm 12mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', Arial, sans-serif; color: #1a1a1a;
         margin: 0; font-size: 9.5pt; line-height: 1.4; }

  .topo { display: flex; justify-content: space-between; align-items: flex-end;
          border-bottom: 3px solid #CC0000; padding-bottom: 10px; margin-bottom: 4px; }
  .topo h1 { font-size: 19pt; margin: 0; color: #0A0A0A; letter-spacing: -.3px; }
  .topo .sub { font-size: 9pt; color: #777; margin-top: 3px; }
  .topo .dir { text-align: right; font-size: 8pt; color: #888; line-height: 1.5; }
  .topo .dir b { display: block; color: #CC0000; font-size: 11pt; letter-spacing: .5px; }

  .nota { background: #FFF8F0; border-left: 3px solid #CC0000; padding: 7px 11px;
          margin: 12px 0 14px; font-size: 8.5pt; color: #444; }

  .indice { margin-bottom: 16px; }
  .indice h3, .pot h2 { font-size: 8pt; text-transform: uppercase; letter-spacing: 1px;
                        color: #999; font-weight: 700; margin: 0 0 7px; }
  .chip { display: inline-block; border: 1px solid #E2E2E2; border-radius: 4px;
          padding: 2px 6px; margin: 0 3px 3px 0; font-size: 8pt; color: #666;
          white-space: nowrap; }
  .chip b { color: #0A0A0A; }

  .corpo { column-count: 2; column-gap: 14px; }
  .pot { margin: 0 0 11px; break-inside: avoid; }
  .pot h2 { color: #CC0000; font-size: 11pt; letter-spacing: 0; text-transform: none;
            border-bottom: 1px solid #EEE; padding-bottom: 4px; margin-bottom: 9px; }
  .pot-ggs { color: #AAA; font-size: 8pt; font-weight: 400; margin-left: 6px; }

  .grade { display: block; }
  .gg { border: 1px solid #E8E8E8; border-radius: 5px; overflow: hidden;
        break-inside: avoid; page-break-inside: avoid; margin-bottom: 7px; }
  .gg-cab { background: #0A0A0A; color: #fff; padding: 4px 9px; display: flex;
            justify-content: space-between; align-items: center; }
  .gg-cod { font-weight: 700; font-size: 10pt; letter-spacing: .3px; }
  .gg-qtd { font-size: 7.5pt; color: #BBB; }

  table { width: 100%; border-collapse: collapse; }
  th { background: #FAFAFA; color: #999; font-size: 7pt; text-transform: uppercase;
       letter-spacing: .5px; text-align: left; padding: 3px 9px; font-weight: 600;
       border-bottom: 1px solid #EEE; }
  td { padding: 4px 9px; border-bottom: 1px solid #F3F3F3; vertical-align: top; }
  tr:last-child td { border-bottom: none; }
  .tipo { color: #666; width: 31%; }
  .ref { width: 44%; }
  .ref b { color: #0A0A0A; }
  .alt { color: #999; font-size: 7.5pt; margin-top: 1px; }
  .forn { color: #777; width: 25%; font-size: 8.5pt; }
  .ni { color: #C08000; font-style: italic; }

</style>
</head>
<body>
  <div class="topo">
    <div>
      <h1>Filtros por Gerador</h1>
      <div class="sub">${indice.length} geradores · ${filtros.length} referências · organizado por potência</div>
    </div>
    <div class="dir">
      <b>SOS ENERGIA</b>
      ${esc(EMPRESA.razaoSocial)}<br>
      CNPJ ${esc(EMPRESA.cnpj)}
    </div>
  </div>

  <div class="nota">
    <b>São as referências de filtro de cada gerador</b> — qual filtro comprar e trocar em cada GG.
    Não é posição de estoque: a quantidade disponível fica no sistema, na tela de Filtros.
    Geradores de mesma potência costumam usar a mesma referência, mas <b>nem sempre</b> — confira
    sempre pelo código do GG.
  </div>

  <div class="indice">
    <h3>Índice rápido — gerador e potência</h3>
    ${linhasIndice}
  </div>

  <div class="corpo">${secoes}</div>

</body>
</html>`

const htmlPath = SAIDA.replace(/\.pdf$/, '.html')
writeFileSync(htmlPath, html)

const navegador = await chromium.launch()
const pagina = await navegador.newPage()
await pagina.setContent(html, { waitUntil: 'networkidle' })
await pagina.pdf({
  path: SAIDA,
  format: 'A4',
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: '<div></div>',
  footerTemplate: `<div style="width:100%;font-size:7pt;color:#BBB;padding:0 12mm;font-family:Arial;display:flex;justify-content:space-between">
    <span>SOS Energia — ${EMPRESA.endereco} · emitido em ${hoje}</span>
    <span>Filtros por Gerador · página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`,
  margin: { top: '14mm', bottom: '16mm', left: '12mm', right: '12mm' },
})
await navegador.close()

console.log('PDF:', SAIDA)
console.log('geradores:', indice.length, '| referências:', filtros.length)
