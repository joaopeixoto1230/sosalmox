# SOS Almoxarifado — Guia permanente do projeto

> Este arquivo é lido automaticamente pelo Claude Code no início de toda sessão.
> Ele existe para que NUNCA mais se perca trabalho nem contexto entre sessões.

## O que é o sistema

Sistema de almoxarifado da SOS Energia (locação de geradores). Usuário principal: João (admin).
Em produção no Firebase Hosting, projeto `sos-almox`. Usado diariamente pela equipe —
**qualquer funcionalidade removida por engano causa prejuízo real na operação.**

## Stack

- React 19 + Vite 8 + React Router v7
- Tailwind CSS v3 — cores: `brand-red` #CC0000, `brand-black` #0A0A0A, `brand-bg` #F5F5F5
- Classes utilitárias próprias: `card`, `btn-primary`, `btn-secondary`, `btn-ghost`, `input`, `badge`
- Dark mode: `darkMode: 'class'` no tailwind.config.js + overrides em `src/index.css` + script inline no `index.html`
- Firebase v12: Firestore + Auth. Coleções principais: `usuarios`, `materiais`, `eventos`,
  `ordens_saida`, `filtros`, `entradas_filtro`, `baixas_filtro`, `ordens_servico`,
  `geradores`, `solicitacoes_compra`, `contadores`, `conversas_agente`
- Regra de transaction do Firestore: TODAS as leituras antes de TODAS as escritas

## ⛔ REGRAS DE GIT — NUNCA VIOLAR

Hoje (12/06/2026) um rebase para "corrigir commits não verificados" reescreveu o histórico
e apagou um dia inteiro de trabalho (~3.000 linhas). Foi recuperado buscando o commit
órfão por SHA completo no GitHub. Para isso nunca se repetir:

1. **NUNCA fazer rebase do histórico já publicado.** Nem para corrigir autoria, assinatura
   ou hook de verificação. Se o stop hook reclamar de commits antigos não verificados, **ignorar**.
2. Se o hook reclamar **apenas do commit do topo**: pode usar
   `git commit --amend --no-edit --reset-author` seguido de
   `git push --force-with-lease=<branch>:<sha-antigo-exato>`. Nunca mais que o commit do topo.
3. **NUNCA `git reset --hard` para um commit antigo** sem antes anotar o SHA atual do HEAD.
4. Antes de qualquer operação destrutiva, salvar o SHA atual:
   `git log -1 --format=%H` — e informar esse SHA na conversa.
5. **Recuperação de emergência**: o GitHub guarda commits órfãos. Buscar por SHA completo:
   `git fetch origin <sha-completo-de-40-caracteres>` e depois `git reset --hard FETCH_HEAD`.
6. Identidade dos commits: `user.name=Claude`, `user.email=noreply@anthropic.com`.
7. Branch de trabalho: `claude/laughing-carson-FcEmu`. Nunca empurrar para outro branch.
8. Push direto via terminal funciona com PAT na URL:
   `git push https://<PAT>@github.com/joaopeixoto1230/sosalmox.git HEAD:claude/laughing-carson-FcEmu`
9. **Se `git push` devolver `403 Resource not accessible by integration`**: o app do Claude
   não está INSTALADO no repositório (autorizado ≠ instalado). Conferir em
   https://github.com/settings/installations — se o Claude não aparecer lá, instalar por
   https://github.com/apps/claude e marcar o `sosalmox`. A credencial da sessão passa a
   funcionar na hora, sem reabrir a sessão. Enquanto isso, alternativa: `git format-patch`
   e o usuário aplica com `git am` na máquina dele.

## 🛡️ REGRAS DE PRESERVAÇÃO DE FUNCIONALIDADES

Hoje várias funcionalidades sumiram em edições e precisaram ser restauradas uma a uma.
**Antes de editar qualquer arquivo, ler o arquivo inteiro e preservar tudo que já existe.**
Nunca reescrever um componente do zero quando o pedido é só adicionar algo.

Inventário de funcionalidades que JÁ EXISTEM e não podem sumir:

### Filtros (`src/components/filtros/`)
- Cards por potência (30 a 750kVA + Caminhão + Empilhadeira)
- FiltroCard: menu ⋯ com **"Ajustar estoque"** (edição direta da quantidade), Entrada, Baixa
- Botão de migração "+ Filtros 700kVA" (admin, some quando os filtros 700kVA já existem)
- ⚠️ O lançamento de OS ("Saída p/ Manutenção") NÃO fica mais aqui — foi consolidado na
  Nova OS da Manutenção (passo 2 = filtros). Não recriar essa modal nos Filtros.

### Manutenção (`src/components/manutencao/`)
- DetalheOS: **editar OS, excluir OS (devolve filtros ao estoque via transaction e recalcula
  últimaManutencao do GG), imprimir relatório em PDF (`gerarPDF`)**
- **Nome do arquivo ao salvar em PDF** (`utils/impressao.js`, `imprimirComNome`): o navegador
  monta o nome sugerido a partir do `document.title` da PÁGINA, **não** do `<title>` que está
  dentro do iframe — por isso todo relatório saía como "SOS Almoxarifado". O helper troca o
  title só durante a impressão e devolve no `afterprint` (mais um timer de segurança, senão a
  aba fica com o nome do relatório). OS → `Relatório Manutenção - <equipamento>`;
  período → `Relatório de Manutenções - <período>`. Ao criar um relatório novo, usar o helper —
  `/`, `:` e afins são trocados por `-` porque quebram o nome no Mac e no Windows.
- ⚠️ **O MECÂNICO (`franca`) precisa de UPDATE em `filtros`** (17/12/2026). A conclusão da OS
  desconta os filtros usados na MESMA transação que fecha a ordem; sem essa permissão a
  transação inteira é negada e ele não conclui OS nenhuma — a tela só diz "Missing or
  insufficient permissions", sem dizer o que faltou. As regras estavam incoerentes: ele já
  gravava a baixa em `baixas_filtro` mas não podia descontar a quantidade no filtro, que é a
  outra metade da mesma operação. Criar e excluir filtro segue fora do alcance dele.
  - Ao mexer em permissão, conferir TODAS as coleções que o fluxo escreve, não só a principal:
    a conclusão toca `ordens_servico`, `filtros`, `baixas_filtro`, `fotos_os`, `geradores` e
    `caminhoes`. Uma negada derruba a transação toda.
  - `entradas_filtro` também liberado para ele (decisão do João, 17/12/2026): é quem recebe e
    confere o que chega para a manutenção.
  - ⚠️ **E `solicitacoes_compra` precisa de CREATE para `franca`**, mesmo ele não vendo a tela
    de Compras. A baixa de filtro dispara a solicitação automática ao chegar no mínimo, e
    `criarSolicitacaoCompra` engolia o erro: a baixa dele passava, o pedido era **negado em
    silêncio** e o filtro acabava sem ninguém ter pedido — justamente com quem mais consome
    filtro. Ele só CRIA; não lê nem move a fila (`addDoc` não exige read).
  - Os `catch` de `utils/notificacoes.js` deixaram de ser mudos: agora vão para o console.
    **Não voltar a usar `catch { /* silently fail */ }`** — foi ele que escondeu isso. Falha
    em notificação/solicitação não pode derrubar a operação, mas tem que deixar rastro.
- ⚠️ **`proximaPreventiva` é TEXTO LIVRE, não data** (campo com placeholder "Ex: 500h ou
  10/09/2026"). Por isso o alerta de preventiva do painel e do e-mail **não dispara** na
  prática: `diasDeAtraso` só entende `aaaa-mm-dd`. Verificado em 17/12/2026 com os valores
  reais — `1671.4` dá NaN, `500h` e `10/09/2026` dão null, e nenhum dos três alerta.
  Preventiva de gerador é por HORÍMETRO e de veículo pode ser por data/km: enquanto os dois
  viverem no mesmo campo de texto, o alerta não tem como funcionar. **Resolver exige decisão
  de modelagem, não remendo no parser.**
- Conclusão de OS com: relatório de serviço, problemas encontrados, próxima preventiva
- Adicionar filtros a OS aberta; baixa automática de filtros na conclusão
- Numeração OS-YYYY-NNN via `contadores/ordens_servico`
- NovaOS em 2 passos: passo 1 = equipamento + local (pátio/locação) + cliente/obra + quem faz
  a manutenção (Nilton/Fabio/França); passo 2 = filtros (baixa de estoque compartilhado, igual
  ao antigo SaidaFiltros). Com filtros a OS nasce `em_andamento` com `origem: 'saida_filtros'`.
- Local pátio/locação: gerador em locação NÃO tem status/localização alterados (fica no cliente).
- Conclusão: fotos do serviço (base64 no Firestore, coleção `fotos_os` — Storage exige Blaze)
  + assinaturas digitais
  (técnico sempre; cliente opcional só em locação) salvas como imagem no doc da OS, no PDF e na tela.

### Patrimônio (`src/components/patrimonio/`)
- GG-001 a GG-107 + caminhões + empilhadeiras; status automático por evento/OS/devolução
- **Lista da frota em PDF** (`utils/listaFrota.js`, botão "Lista em PDF" no topo de
  `/geradores`, 23/12/2026): a frota só existia card a card na tela e não havia como mandar
  para fora da empresa. Sai com o MESMO recorte da tela — filtrou por status ou buscou, o
  papel traz só aquilo, e o cabeçalho diz qual filtro foi usado.
  - O botão NÃO fica dentro de `podeAdministrar`: imprimir a lista não é administrar a frota,
    e o mecânico também precisa dela.
  - `montarHtmlFrota` é separada de `gerarListaFrota` de propósito — dá para renderizar e
    CONFERIR o documento sem navegador de usuário no meio. `resumoFrota` e `horimetroTexto`
    têm teste: defeito é marcador, não situação (contar como situação faria a soma passar do
    total), e equipamento sem horímetro diz "sem horímetro", nunca 0 h.
- Status "Em Locação" e "Sublocado"; edição de horímetro e opção "sem horímetro"
- Edição de gerador liberada para almoxarife e mecânico
- DetalheGG: edição inclui a **Ficha técnica (placas)** — motor, alternador, tensão,
  frequência, fator de potência e números de série (antes os campos só eram exibidos).
- O GG-015 foi atualizado com os dados das placas físicas (BRG Geradores SLIM 110, 110kVA)
  via botão de migração temporário, já aplicado e removido do código em 27/08/2026.

### Saída de Material (`src/components/saida/`)
- Passo inicial **Tipo de Saída** com QUATRO cards (grade 2×2). Não remover o seletor:
  **Evento** (fluxo de 5 passos — evento, multi-gerador, romaneio, confirmação com assinaturas),
  **Locação Mensal**, **Sublocação** (ver abaixo) e **Uso Interno**.
- **Locação Mensal** e **Sublocação** usam o MESMO fluxo de 5 passos do Evento. O que muda é o
  vocabulário do passo 1, quem preenche o campo de quem recebe e o status do gerador.
  - Ambas gravam em `eventos` com o campo `tipo` (`locacao_mensal` / `sublocacao`). Documento
    SEM o campo `tipo` continua contando como Evento — mesma convenção do `tipo` em
    `ordens_saida` (uso interno). **Não migrar dados.**
  - Gerador: Evento → `em_evento`; Locação Mensal → `locacao` (roxo); Sublocação → `sublocado`
    (verde-azulado). `ESTADOS_ACOMPANHA` em formatters inclui os três, para o caminhão com
    gerador montado acompanhar.
  - **Sublocação** = aluguel para OUTRA empresa. Quem retira é de fora, então o campo "Quem está
    retirando" é **texto livre** (nunca a lista de OPERADORES). Esse nome já alimenta a assinatura
    de quem recebeu, o link `/assinar/:token` e o relatório — não redigitar em lugar nenhum.
    - **Obrigatórios na sublocação** (e só nela): CNPJ da empresa, documento e telefone de quem
      retira. O telefone tem uso prático: alimenta o link do WhatsApp (`utils/whatsapp.js`),
      que abre a conversa JÁ na pessoa que vai assinar.
    - ⚠️ **A assinatura de quem recebe NUNCA trava a saída — em NENHUMA modalidade**
      (evento, locação mensal e sublocação). Regra do João, 09/09/2026, revogando a regra
      anterior que travava a sublocação: o material precisa poder sair enquanto o recebedor
      está a caminho ou já está no evento. Quem recebe assina na tela (se presente) OU pelo
      link enviado no WhatsApp; sem assinatura a saída fica `pendente` e o link cobra a
      regularização. **Não voltar a bloquear o botão Confirmar por causa de assinatura.**
    - **Declaração de Entrega de Material** (`utils/declaracaoSublocacao.js`): documento que a
      outra empresa assina, com timbre, itens agrupados, cláusula de conservação e as duas
      assinaturas. Sai na tela de sucesso da saída e no detalhe da sublocação. Os dados da SOS
      ficam em `utils/empresa.js`; sem razão social e CNPJ o botão avisa em vez de gerar.
  - ⚠️ O MATERIAL continua com status `em_evento` nas três modalidades. A devolução tem
    `if (statusAtualMat[item.id] !== 'em_evento') continue` — um status novo faria os itens
    serem pulados em silêncio e nunca voltarem ao estoque. A separação é no gerador, na aba
    Eventos e no card do Estoque.
  - Patrimônio tem card e filtro "Sublocados"; GGCard permite a troca manual pedindo o destino.
- **Previsão de devolução** — SÓ no fluxo de Evento (locação e sublocação ficam com o cliente
  por prazo indeterminado). Campo obrigatório no passo 1, gravado em `previsaoDevolucao` no
  doc de `eventos` e na `ordens_saida`. Sugere a **próxima segunda-feira** (`proximaSegunda`),
  porque o evento é no fim de semana e o material volta na segunda. Sempre editável.
  - ⚠️ **NUNCA estimar a previsão a partir do campo `data`.** `data` guarda o dia em que a SAÍDA
    foi lançada, não o dia do evento — o evento acontece depois. A primeira versão estimava
    `data + 1 dia` e acusou atraso em 11 de 11 eventos que estavam no prazo.
    Sem `previsaoDevolucao` preenchida, **não há cobrança** (`previsaoDoEvento` devolve null).
- **Escanear do papel** (`ScanPapelModal` + `utils/scanRomaneio.js`): lê romaneio manuscrito por
  foto via Claude Sonnet (visão), aceita **múltiplas fotos**, casa com o estoque, cadastra item na
  hora e cai na conferência. Fotos comprimidas antes de enviar; input SEM `capture` (galeria+câmera).
- `StepConfirmacao`: grava `ordens_saida` via transaction, fotos base64 em `fotos_saida`,
  assinaturas com link público (`/assinar/:token`, coleção `assinaturas_saida`). O estado de erro
  mostra a mensagem (NÃO voltar ao `return null` que dava tela preta).
  - ⚠️ **A CONFIRMAÇÃO PODE SER REPETIDA SEM ESTRAGO** (corrigido em 10/09/2026 — não
    regredir). A gravação tem três etapas: fotos → transação (ordem + baixa do estoque) →
    doc de assinatura. Quando a rede caía **depois** da transação (4G de galpão), o app caía
    no catch e reabilitava o botão, mas o estoque já tinha sido baixado. Como os IDs eram
    criados a cada clique, o segundo toque criava uma **segunda ordem** e morria em "X não
    está mais disponível" — o material já estava preso pela primeira. Era a falha em série
    que o João reportou, um cabo diferente a cada tentativa.
    Agora `ordemRef`/`assinaturaRef`/`eventoRef` nascem num `useRef`, UMA vez por tela, e a
    transação começa lendo a própria ordem: se ela já existe, não refaz nada e só termina o
    que faltou. `fotosEnviadas` evita reenviar o álbum. **Nunca voltar a criar os IDs dentro
    de `confirmarSaida`.**
  - Tela de sucesso e detalhe do evento (`BlocoAssinaturas`) mostram o link pendente com
    "Copiar" e "Enviar no WhatsApp" — o mesmo link serve para quem levou o material e para
    quem retira no balcão. `linkWhatsApp` (testado) usa o telefone de quem retira na
    sublocação e cai no seletor de contatos quando não há número confiável.

### Uso Interno (`src/components/saida/usointerno/` + `src/components/usointerno/`)
Saídas internas sem vínculo a evento. Gravadas em `ordens_saida` com `tipo:'uso_interno'`
(histórico unificado com Evento — ordens sem `tipo` = Evento). Dois subtipos:
- **Empréstimo** (ferramenta que volta): responsável, itens, `dataPrevistaDevolucao`,
  `destinoMotivo`, `statusEmprestimo` (`pendente`→`devolvido`/`parcial`). Item cadastrado vira
  status **`emprestado`**. A devolução é gravada no bloco `devolucao` do PRÓPRIO doc (status
  `ok`/`problema`/`nao_devolvido` + transições: ok→disponível, problema→manutenção, não devolvido→
  perdido). NÃO cria doc em `devolucoes`.
- **Consumo** (não volta): responsável, itens+qtd, `motivo`. Item cadastrado → baixa definitiva
  status **`consumido`**.
- **Item avulso** (`avulso:true`): nome livre + quantidade + unidade, NÃO mexe em estoque.
- View **`/uso-interno`** (módulo `USO_INTERNO`): aba "Ferramentas em Campo" (pendentes, mais
  atrasado primeiro, devolver, fotos saída/devolução) e "Itens Avulsos" (agrupa por nome/frequência).
- **"Cadastrar no estoque"** na aba Itens Avulsos (`CadastrarAvulsosModal.jsx`): transforma o
  item avulso em material de verdade no grupo `uso_interno`. Sugere categoria e código pelo
  nome (`sugestaoCadastro.js`, com testes), bloqueia o que já tem material de mesmo nome e só
  grava com confirmação. `writeBatch` em lotes de 400.
- **Baixa por QUANTIDADE dos consumíveis** (`estoque/contagem.js`, testes em `contagem.test.js`
  incluindo o ciclo completo saída → devolução → exclusão). O resto do sistema trata
  1 documento = 1 unidade (cada cabo é um doc, a saída zera o doc). Isso serve para cabo e
  ferramenta, não para fita e parafuso, que saem em quantidade do MESMO doc.
  - `materialContado(m)`: o campo **`porQuantidade: true`** (checkbox "Controlado por
    quantidade" no cadastro e na edição do material) vale em QUALQUER grupo — é assim que o
    **alambrado de proteção**, que é material de EVENTO, sai por quantidade. Sem o marcador,
    conta por categoria só dentro do grupo `uso_interno` (Fitas/Fixação/EPI/Consumíveis, ou
    quem tem mais de 1). Material de evento **sem o marcador não muda em nada**.
    "Protetor de cabo" segue de fora (regra própria, não mexe em estoque).
  - Fluxo de EVENTO: `patchSaidaEvento` desconta e **não** marca `em_evento` nem `eventoAtual`
    no contado — prender o doc tiraria o resto da prateleira. `patchDevolucaoEvento` devolve a
    quantidade só em ok/cortado (perdido e danificado não voltam).
    - ⚠️ A devolução de evento pula item que não está `em_evento`; o contado **nunca** fica
      `em_evento`, então cairia nesse buraco calado. O `if` só se aplica a material de unidade.
    - ⚠️ Material que já estava `em_evento` saiu pela regra antiga: `patchDevolucaoEvento`
      detecta isso e devolve inteiro, senão ficaria preso em `em_evento` para sempre.
  - ⚠️ **O contado NÃO tem `eventoAtual`** — o vínculo dele com o evento são os itens da
    ordem de saída, com a quantidade. `contadosDoEvento(ordens, materiais)` é o único jeito
    de achá-lo. Toda tela que devolve material ao fim do evento passa por lá: **concluir
    evento, excluir evento e editar material do evento** (`Eventos.jsx`). Quem procurar só
    por `where('eventoAtual','==',id)` deixa a quantidade fora da prateleira para sempre.
    Na exclusão, devolver ANTES de apagar as ordens — a quantidade só existe lá.
  - Editar material do evento: o contado tem campo de quantidade ao adicionar, mostra
    "N no evento" e continua na lista de disponíveis enquanto sobra estoque (dá para mandar
    mais depois). Adicionar grava o item na ordem de saída; sem isso a devolução não teria
    de onde saber quanto devolver.
  - `patchSaida` desconta e **só troca de status ao zerar**: senão a fita sumiria dos
    disponíveis tendo ainda 17 rolos. `patchEstorno` soma de volta a quantidade que saiu.
  - ⚠️ Aplicado nos QUATRO pontos que mexem no material: saída (`UsoInternoFlow`), adicionar
    itens a empréstimo aberto, devolução e excluir lançamento (`UsoInternoView`). Faltar um
    deles faz a conta desandar em silêncio. Na exclusão, item contado NÃO pode depender do
    status esperado (`consumido`/`emprestado`), porque ele fica `disponivel` enquanto sobra.
  - ⚠️ `materialPorQuantidade` (formatters) é usado em 15 lugares do fluxo de EVENTO —
    não alterar. `materialContado` é conceito separado, só do Uso Interno.
- Fotos são por ORDEM (base64 em `fotos_saida`, campo `momento:'saida'|'devolucao'`), não por item.
- Status de material novos: `emprestado`, `consumido` (em `utils/formatters` e nas pills do Estoque).
- **Assinaturas** iguais à externa: entregou/recebeu no fluxo + link `/assinar/:token`
  (doc em `assinaturas_saida`, campo `tokenAssinatura`/`assinaturaStatus` na ordem).
- **Relatório imprimível** (`utils/relatorioUsoInterno.js`): usado na tela de sucesso do fluxo e
  na aba Histórico (busca as imagens de assinatura pelo token).
- Aba **Histórico** na view `/uso-interno`: todas as saídas internas, com imprimir relatório e
  **excluir lançamento** (transaction: devolve ao estoque só itens ainda `emprestado`/`consumido`
  daquela ordem, apaga o doc de assinatura e as fotos da ordem).
- **Anexar à saída do dia**: se o mesmo responsável já tem saída do mesmo subtipo HOJE
  (empréstimo ainda pendente), o fluxo oferece anexar os itens à ordem existente (checkbox) em vez
  de criar ordem nova — atualiza `itens` da ordem E do doc de assinatura. `criadoEm` pendente
  (serverTimestamp não confirmado) conta como hoje.
- Botão **"+ Itens"** nos cards de Ferramentas em Campo (`AdicionarItensModal`): adiciona
  cadastrado/avulso direto a um empréstimo pendente, mesma transaction do anexar.
- O relatório espera as imagens decodificarem (`img.decode()`) antes do `print()` — senão as
  fotos JPEG saem em branco no PDF. Não voltar ao `win.print()` imediato.

### Estoque (`src/components/estoque/`)
- **Dois grupos de estoque** (campo `grupo` no doc de `materiais`): `eventos` (padrão —
  doc SEM o campo conta como eventos, sem migração) e `uso_interno` (ferramental, fitas,
  parafusos, EPI, consumíveis). Seletor segmentado no topo da tela; estatísticas, abas de
  categoria, pills de status e grid todos escopados ao grupo selecionado.
  - ⚠️ O grupo `uso_interno` aparece na tela como **"Material Interno"**. Só o RÓTULO mudou;
    o valor gravado segue `uso_interno`. O nome é diferente de propósito, para não confundir
    com a tela de **Uso Interno** (empréstimos e consumo), que é outra coisa.
- Constantes compartilhadas em `src/components/estoque/categorias.js`
  (GRUPOS, CATEGORIAS_POR_GRUPO, TIPOS_POR_CATEGORIA, categoriasDoGrupo, grupoDoMaterial) —
  usadas por Estoque, NovoMaterialModal e ModalEditarMaterial. Não recriar constantes locais.
- Cards de estatística CLICÁVEIS (filtram por status; Estoque Baixo alterna o checkbox;
  Total limpa filtros). No grupo uso_interno o 3º card vira "Emprestados".
- **Estoque baixo é por ESPÉCIE, não por documento** (`estoque/estoqueEspecie.js`, coberto
  por `estoqueEspecie.test.js` — rodar `npm test` antes de mexer). Cada cabo é um doc de
  uma unidade (1/1); a regra antiga `estoqueAtual <= estoqueMin` marcava TODO cabo parado
  no pátio como baixo (290 de 290 itens). Agora:
  - Espécie = categoria + bitola normalizada ("35mm²" = "35"); o comprimento NÃO separa.
    Sem bitola, agrupa pelo tipo. Perdido/consumido saem do acervo.
  - Alerta se: 0 disponíveis; OU sobrou 1 tendo mais de 1 no acervo; OU ≤20% do total.
    Bitola de unidade única parada no pátio NÃO alerta (regra do João: "se está na
    empresa, não é estoque baixo").
  - ⚠️ **CABO nunca alerta** (`categoriaDeCabo`, regra do João 27/08/2026: "cada cabo é
    uma unidade" — 1 de 4 com o resto em evento é operação, não falta). Vale pela
    CATEGORIA (contém "cabo"/"cable"/"rabicho": Cabos 4x/5x/Terra/(Geral), Jogos de
    Cabo, Rabichos e as criadas pelo usuário). "Protetor de cabo" é categoria Outros
    Materiais, então NÃO é pego — segue a regra de quantidade dele. Caixa de passagem,
    QTA e extintor continuam alertando.
  - Consumíveis (protetor de cabo, fita, parafuso — `materialPorUnidade` = false) mantêm
    a regra clássica estoqueAtual/estoqueMin. Não unificar as duas regras.
  - O card mostra "X de Y" da bitola no lugar do antigo 1/1; o card de estatística conta
    bitolas/tipos em falta, não itens.
- Categorias extras criadas pelo usuário são derivadas dos materiais DO MESMO grupo.
- NovoMaterialModal e ModalEditarMaterial têm o seletor de grupo (mover material de grupo
  na edição é permitido); "+ Nova categoria…" continua nos dois grupos.
- **Mover em lote** (`MoverGrupoModal.jsx` + botão "Mover itens de grupo" no topo do Estoque):
  o grupo Material Interno nasceu DEPOIS do estoque, então fita, parafuso e EPI foram
  cadastrados em "Outros Materiais", que é categoria do grupo de eventos — e a aba Material
  Interno ficou vazia. A modal pré-marca o que parece uso interno (`sugestaoGrupo.js`, com
  testes em `sugestaoGrupo.test.js`) mas **quem confirma é o usuário**: nada se move sozinho.
  - Só o campo `grupo` muda. Status, quantidade e `eventoAtual` ficam intactos — é mudança de
    prateleira, não movimentação de estoque —, por isso é reversível movendo de volta.
  - `writeBatch` em lotes de 400 (o limite do Firestore é 500 operações por batch).
  - ⚠️ A pré-marcação NUNCA pode pegar cabo: são centenas de docs e o estrago seria grande.
    O teste cobre isso explicitamente ("NÃO marca material de evento de verdade").

### Eventos e Locações (`src/components/eventos/Eventos.jsx`)
- ⚠️ **UM componente, DUAS portas do menu.** `/eventos` e `/locacoes` renderizam o MESMO
  `Eventos`, com `filtroInicial` diferente. Nunca duplicar essa tela: ela tem detalhe com
  histórico, fotos, assinaturas (link e coleta presencial), relatório impresso, concluir e
  excluir em cascata. Duas cópias = correção que só entra numa delas.
  - As rotas usam `key` (`key="eventos"` / `key="locacoes"`). SEM isso o React reaproveita a
    instância ao trocar de porta e o filtro da tela anterior fica preso.
  - Botões de filtro mudam por porta (`FILTROS_PORTA`): Tudo/Eventos/Locações em `/eventos`;
    Todas/Mensais/Sublocações em `/locacoes`. Título, subtítulo, vazio e botão vêm de `TITULOS`.
  - `daCategoria`: 'evento' = documento SEM `tipo`; 'locacoes' = mensal + sublocação.
- **TERMOS DO CLIENTE** (`src/components/locacao/`, 15/09/2026) — só locação mensal e
  sublocação, onde o material **dorme no cliente**. Em evento a equipe volta com o material no
  mesmo fim de semana; não há a quem cobrar depois. Motivo real: faltou um cabo num shopping e
  não havia papel dizendo o que tinha sido deixado lá nem quem recebeu.
  - Menu ⋯ do card e botão roxo no detalhe → `TermosModal.jsx`: gera o link, acompanha quem
    assinou e emite o documento (`utils/termoLocacao.js`, com timbre, cláusula e as duas
    assinaturas — mesma diagramação da declaração de sublocação).
  - **Entrega**: o link já sai com a assinatura da SOS — vem do `entregouAssinatura` do doc de
    `assinaturas_saida` da ordem (o id do doc É o `tokenAssinatura` da ordem, busca direta).
    Sem ela, dá para assinar na hora. O cliente abre, confere a lista, digita nome por extenso
    e **CPF**, e assina.
  - **Devolução**: nasce sem assinatura nenhuma. Quem recolhe abre o link no local, marca cada
    item como **Voltou / Faltou**, tira foto, escreve observação, e colhe nome + **RG** e
    assinatura de quem devolve — mais a dele. O que faltou sai em destaque no documento.
  - ⚠️ `pendenciasDoTermo` exige resposta em TODO item da devolução. Item em branco sairia como
    devolvido no documento — exatamente o buraco que o termo veio tapar. Coberto por teste
    (`termos.test.js`), junto com a soma de itens de várias ordens e o nome atual do cadastro.
  - Coleções `termos_locacao/<token>` (capability URL, rota pública `/termo/:token`) e
    `fotos_termo` (uma foto por doc, como `fotos_saida`). **A regra do Firestore só deixa o
    anônimo fazer pendente→assinado uma vez, e trava `itens`, `geradores`, `eventoId`, `tipo`
    e — na entrega — a assinatura da SOS**: é essa lista que as duas partes estão assinando.
    ⚠️ Mexeu em `firestore.rules`? **Tem que publicar as regras**, senão o link dá erro de
    permissão: `firebase deploy --only firestore:rules` (separado do `--only hosting`).
  - Excluir a locação apaga os termos e as fotos deles junto — link de pé apontando para
    locação que não existe mais é pior que não ter link.
- **Converter modalidade** na edição do evento (seletor Modalidade). A conversão move junto,
  por batch, os geradores presos àquele evento para o status correspondente
  (`STATUS_GG_POR_TIPO`) — sem isso a frota mostraria "Em Evento" para uma locação.
  Evento é gravado como `tipo: null` (a ausência do campo é a convenção; null desfaz conversão).
- A previsão de devolução também é editável aqui, só quando a modalidade é Evento.
- Menu ⋯: editar, editar material, editar geradores, encerrar/concluir e excluir.

### Painel / Dashboard (`src/components/dashboard/`)
- Ordem da tela: **pendências → números → roscas → frota → agenda → atalhos**.
- `pendencias.js` (com testes em `pendencias.test.js` — rodar `npm test` antes de mexer):
  material a cobrar, OS parada >2 dias, ferramenta emprestada em atraso, saída sem assinatura
  de quem recebeu, solicitação de compra na fila — e os **avisos proativos de filtros**
  (`filtros/ruptura.js`, com testes): previsão de ruptura pelo consumo de 60 dias
  (crítico com ≤10 dias) e consumo fora do padrão (última semana ≥ 2× a média de 4 semanas,
  mínimo 4 un.). Agrupado por REFERÊNCIA (estoque compartilhado). O painel carrega
  `baixas_filtro` só dos últimos 60 dias (`RESTRICAO_BAIXAS_60D`).
  - **Preventiva vencida ou a vencer** (`preventivasVencidas`, 21/09/2026): o campo
    `proximaPreventiva` existia desde sempre em `geradores` e `caminhoes` — preenchido na
    conclusão da OS —, mas só aparecia no card do próprio equipamento. Nenhum alerta, nenhum
    e-mail: o GG passava da preventiva e ninguém sabia até quebrar num evento. Agora entra no
    painel e no briefing das 7h, com janela de **7 dias antes** (`PREVENTIVA_AVISO_DIAS`).
    Vencida é `critico`; só a vencer é `aviso`.
    ⚠️ Fica de fora o equipamento **inativo/vendido** e o que **já tem OS aberta** — a
    manutenção dele está encaminhada, e repetir empurraria para fora da tela o aviso de quem
    ainda não foi atendido. Coberto por teste.
    ⚠️ A regra existe DUAS vezes: `pendencias.js` (app, com teste) e `functions/index.js`
    (e-mail), porque `functions/` é pacote Node próprio e não importa do `src`. **Mudou uma,
    mudar a outra.** O Dashboard passou a carregar `caminhoes` para isso.
- **Briefing das 7h com "Leitura do agente"**: `gerarLeituraIA` em `functions/index.js`
  escreve 3-5 frases via Haiku EM CIMA dos números do buildBriefing (nunca inventa número);
  se a chamada falhar, o e-mail sai sem o parágrafo. Usa o secret `ANTHROPIC_API_KEY`.
  - ⚠️ O estoque baixo do E-MAIL cobre só CONSUMÍVEIS (estoqueAtual>1 ou estoqueMin>1):
    material de unidade fica fora, senão todo cabo 1/1 vira alerta (aconteceu: 301 itens,
    e a leitura da IA amplificou o número errado). A regra por espécie vive só no app.
  - Cada pendência declara o **MÓDULO** a que pertence e o painel filtra por `temPermissao`:
    ninguém recebe alerta que não consegue resolver. A faixa some por completo quando não há nada.
- `Rosca.jsx` + `cores.js`: roscas de saídas por tipo, frota e preventiva × corretiva.
  - **Clique na fatia leva ao recorte filtrado**, não só à tela. O link é montado pela mesma
    função que LÊ o parâmetro do outro lado (`linkDoGrupo`/`grupoPorChave` em
    `patrimonio/gruposFrota.js`; `linkDoTipo`/`tipoDaURL` em `manutencao/filtrosURL.js`),
    com teste de ida e volta nos dois — link escrito à mão no painel abriria a lista inteira
    calado se alguém digitasse `emUso` no lugar de `emuso`. Ao criar fatia nova, usar o helper.
  - `GRUPOS_FROTA` mora em `patrimonio/gruposFrota.js` (não no Dashboard): a tela de Geradores
    usa a MESMA lista ao receber `?grupo=`. A frota filtra um status por vez e o grupo junta
    vários, por isso o recorte vive à parte no Patrimônio, com aviso na tela e "Ver a frota
    toda"; clicar em qualquer status sai do recorte (os dois juntos dariam lista vazia).
  - ⚠️ A paleta foi verificada para daltonismo. **Roxo e azul ficam indistinguíveis** para
    daltônicos se aproximados — por isso a frota vai em 3 grupos (prontos / em uso /
    indisponíveis) e não nos 6 status. Trocar tom exige refazer a verificação.
  - Sem rótulo dentro da fatia: em fatia estreita o texto estoura o anel; a legenda já traz
    valor e percentual.
- Estoque baixo usa a MESMA regra da aba Estoque (`estoqueEspecie`), grupo a grupo e somado.
- O bloco "Configuração inicial de dados" (importar planilhas) é só admin e só aparece quando
  faltam dados. **Não remover** — é a rede de segurança para repopular o banco.
- Cor tem significado: vermelho e âmbar só no que exige ação.
- ⚠️ Fundo tingido precisa da variante `dark:` (o projeto usa `darkMode: 'class'`).
  `bg-red-50/50` sem `dark:` vira cinza lavado no tema escuro. Em SVG, usar
  `fill="currentColor"` + classe `text-*`: os overrides do tema agem sobre `text-`, não `fill-`.

### Outros
- Devolução (Evento), transferência, estoque com filtro de status em pills coloridas
- **Devolução item a item** (`buscaDevolucao.js`: `itensPendentesDevolucao`/`itemLancavelSozinho`,
  com testes): "Lançar só este item" devolve UM material sem fechar o evento (doc próprio em
  `devolucoes` com `parcial: true`; ordens, geradores e evento intactos). A lista mostra só o
  que ainda está `em_evento` — item lançado sozinho SAI dela, senão a confirmação final o
  registraria de novo. Contado (alambrado) e por-quantidade (protetor) não têm esse rastro:
  ficam até a confirmação final e NÃO têm lançamento individual (dupla contagem). Com tudo
  lançado um a um, o botão vira "Encerrar devolução do evento" (fecha ordens/geradores/evento).
  Status "Parcial" não lança sozinho — parcial significa que ainda falta voltar.
  - ⚠️ **Material APAGADO do cadastro NÃO trava a devolução** (16/09/2026). Era um `throw`
    (`Material X não encontrado`), e bastava um item excluído do estoque — o João
    repadronizou os protetores de cabo e apagou os antigos — para o evento NA PRAIA inteiro
    ficar sem poder ser devolvido: nenhum dos outros materiais voltava à prateleira. Agora os
    dois caminhos (lançar item e confirmar devolução) registram o item com `semCadastro: true`
    e seguem; não há doc para movimentar, então nada de estoque muda. A tela avisa ANTES de
    confirmar, listando os itens. **Não voltar a lançar erro por material inexistente.**
- ⚠️ **MATERIAL PRESO EM EVENTO** (bug de produção corrigido em 09/09/2026 — não reintroduzir).
  Sintoma: material devolvido no papel continuava `em_evento` no estoque, e a Saída recusava
  com "X não está mais disponível" mesmo com o card mostrando "Disponível".
  - **Causa 1 — a devolução só enxergava as ORDENS.** Material entra no evento por DOIS
    caminhos: a Saída de Material (grava o item na `ordens_saida`) e o **"Editar material"**
    do evento (`Eventos.jsx`), que mexia SÓ no doc do material. O segundo grupo ficava
    invisível na devolução, e como a devolução CONCLUI o evento, ele nunca mais tinha por
    onde voltar. Corrigido dos dois lados: `itensNoEvento(ordens, materiais, eventoId)` em
    `buscaDevolucao.js` (com testes) soma às ordens todo material com
    `eventoAtual === eventoId && status === 'em_evento'`, e o `adicionar` do "Editar material"
    passou a gravar o item de unidade na ordem também (transaction), como já fazia com o
    contado. **Nunca montar a devolução só pelas ordens.**
  - **Causa 2 — o par status × estoque escrito à mão em cada tela.** Trocar só o `status`
    deixava `estoqueAtual: 0` e o `eventoAtual` preso: o card dizia "Disponível" e a
    validação do `StepConfirmacao` (`status !== 'disponivel' || estoqueAtual <= 0`)
    recusava. A regra virou UMA função em `estoque/contagem.js`, com testes, usada pelos
    quatro pontos que gravam material (card do Estoque e card da Saída, troca de status e
    edição):
    - `patchStatusManual(material, status)` — voltando a `disponivel`, limpa o evento e
      devolve a unidade; **contado só troca de status** (forçar 1 viraria 17 rolos de fita
      em 1 — era o que a modal da Saída fazia).
    - `estoqueAoEditar(material, status, digitado)` — unidade `disponivel` nunca é salva com
      zero. O formulário abre com `estoqueAtual ?? 0`, então material antigo sem o campo era
      zerado só por alguém corrigir o nome, e parava de sair.
    ⚠️ `ItemCard.jsx` (Saída) tem cópias próprias de "Editar status"/"Editar material",
    separadas das do `MaterialCard.jsx` (Estoque). Ao mexer na regra de estoque, conferir as
    DUAS — foi a divergência entre elas que gerou parte da bagunça.
  - **Conserto do que já quebrou**: `materiaisPresos(materiais, eventos)` +
    `LiberarPresosModal.jsx`, com faixa âmbar no topo do Estoque que só aparece quando há
    material travado. Lista o motivo de cada um e libera só o que o usuário confirmar —
    `writeBatch` em lotes de 400. Pega DOIS formatos:
    `em_evento` sem evento que justifique (concluído / excluído / sem vínculo) **e**
    `disponivel` que a saída recusa (`estoqueAtual` 0, ou `eventoAtual` preso).
    ⚠️ `materiaisPresos` devolve `[]` quando a lista de eventos está vazia: sem isso, o
    instante antes de os eventos carregarem marcaria o pátio inteiro como preso.
    ⚠️ No caso `disponivel`, só o **zero escrito** acusa — campo ausente passa, igual à
    validação da saída — e contado/por-quantidade ficam de fora: neles zero é falta de
    verdade, e liberar inventaria estoque.
- Compras: fila de solicitações, nova solicitação manual
- Agente IA (Claude Haiku), botão flutuante em todas as telas. **Toda chamada de IA passa
  pelo proxy `agente` em `functions/index.js`** (`utils/agenteApi.js` no frontend): a chave
  fica no secret `ANTHROPIC_API_KEY` do Secret Manager e só usuário logado usa. A antiga
  `VITE_ANTHROPIC_API_KEY` no navegador foi aposentada em 27/08/2026 — NUNCA voltar a chamar
  a API direto do frontend. O scan de romaneio usa o mesmo proxy (teto de 4096 tokens).
  - **Agente que AGE** (27/08/2026): o chat tem ferramentas (`agente/acoesAgente.js` = parte
    PURA com testes — definições e resolução do pedido; `agente/ferramentas.js` = execução).
    v1: `registrar_baixa_filtro`, `abrir_ordem_servico` e `iniciar_saida_material` (esta NÃO
    grava: deixa o passo 1 da Saída pronto via `sessionStorage.agentePrefillSaida` e navega —
    materiais, romaneio e assinaturas seguem na tela, que é onde o romaneio é conferido).
    **NADA grava sem o usuário clicar
    Confirmar** no `CardAcao` do chat; a escrita roda no NAVEGADOR com o login do usuário
    (regras do Firestore e perfis valem — o proxy não escreve nada). Ferramentas filtradas
    por `temPermissao`. As execuções replicam as transações de BaixaFiltroModal e NovaOS —
    se a tela mudar de regra, mudar lá junto. Solicitação de compra ficou de FORA porque a
    manual exige assinatura do solicitante (regra do João — não afrouxar sem falar com ele).
    Ação pendente restaurada do histórico reabre como cancelada (o preparo vive só em memória).
- Dark mode com toggle no header
- Relatórios com abas Saídas / Devoluções / Condições
- **Playbook do Almoxarifado** (`src/components/ajuda/`, rota `/playbook`): o guia do sistema
  para a equipe, em linguagem de chão de galpão. Vive DENTRO do sistema (consulta pelo celular
  na hora da dúvida) e tem botão Imprimir que gera a versão em papel com capa, sumário e um
  capítulo por página.
  - ⚠️ O texto fica em `conteudoPlaybook.js`, em DADOS — a tela (`Playbook.jsx`) e a versão
    impressa (`playbookImpresso.js`) leem a MESMA fonte. Escrever texto direto no JSX criaria
    duas cópias e a impressa envelheceria calada. **Ao mudar um fluxo do sistema, atualizar o
    playbook junto** e subir a `VERSAO`.
  - Módulo `PLAYBOOK` liberado para TODOS os perfis (teste cobre): quem menos usa o sistema é
    quem mais precisa do guia.
  - No celular as tabelas viram lista de cards — tabela de 2 colunas em 360px espreme o texto
    a uma palavra por linha.

## 📱 Celular (a equipe usa Samsung Galaxy)

Toda a operação de campo roda em Galaxy. O que já está resolvido — não regredir:

- **`100dvh`, nunca só `100vh`** (`#root` no index.css, `h-dvh` no MainLayout). Com `vh` o
  celular reserva a altura da barra de endereço escondida e o último botão da tela
  (ex: "Confirmar Saída") fica embaixo da barra do navegador, sem alcance.
- **Alvo de toque mínimo 44px**: `.input`, `.btn-*` e itens do menu têm `min-height` em
  telas ≤640px. Item de submenu tinha ~32px.
- **Fonte do input 16px no celular** (`text-base` no media query): abaixo disso o navegador
  móvel dá zoom sozinho ao focar o campo e o layout "pula".
- `-webkit-tap-highlight-color: transparent` e `touch-action: manipulation` em botões/links:
  tiram o retângulo cinza do Android e a espera de 300ms do duplo-toque.
- `viewport` com `interactive-widget=resizes-content`: ao abrir o teclado, a página encolhe
  em vez de ser empurrada, e o campo em foco continua visível.
- ⚠️ **Evitar área rolável dentro de página rolável** no celular (`max-h-* overflow-y-auto`):
  o dedo prende na área interna. Se precisar, restringir ao desktop (`sm:max-h-48`).
- **`SignaturePad`**: o canvas se dimensiona ao espaço real × `devicePixelRatio` (teto 3),
  via ResizeObserver, preservando o traço ao redimensionar. Era fixo em 600×160 esticado por
  CSS: num Galaxy a assinatura saía **37% esticada** e com 1,83 pixel por ponto num aparelho
  de DPR 3. **Não voltar a fixar width/height no canvas.**

## 🖼️ Logo e identidade visual

- Logo oficial: `public/logo-sos-v2.png` (SOS vermelho com raio no O, fundo transparente, 798×331)
- Favicon: `public/favicon-v2.png` e `public/favicon.ico`
- **Os arquivos têm sufixo `-v2` de propósito (cache busting). Se trocar a imagem de novo,
  renomear para `-v3` etc. e atualizar Sidebar.jsx, LoginPage.jsx e index.html** —
  senão o usuário continua vendo a versão antiga em cache.

## 🚀 Deploy (sempre na máquina do usuário)

> ⛔ **NUNCA rodar `npm run build` + deploy do servidor remoto.** Em 09/08/2026 isso
> derrubou o sistema em produção. O `.env` com as chaves do Firebase existe SÓ na máquina
> do João — o repositório tem apenas o `.env.example`. Sem ele, o Vite troca
> `VITE_FIREBASE_API_KEY` por `undefined` **sem erro nenhum**, o build "passa", e o app
> publicado quebra ao inicializar o Firebase: tela branca para a equipe inteira.
> O build tem que ser gerado na máquina que tem o `.env`.
> Para conferir um `dist/` antes de publicar: `grep -o "AIzaSy[A-Za-z0-9_-]*" dist/assets/*.js`
> — se não achar nada, o pacote está sem credencial e NÃO pode ir para o ar.
> (Um token `firebase login:ci` dá permissão de publicar, mas não resolve o `.env`.)

O servidor remoto NÃO consegue fazer deploy (rede bloqueia OAuth do Firebase).
Hoje o João usa principalmente o **MacBook**; a máquina Windows ainda existe.

⚠️ **SEMPRE dar o comando já com o `cd` na pasta do projeto** (`~/Projetos/sosalmox`), nunca
"vá até a pasta do projeto". O João copia e cola direto no Terminal; sem o `cd` o comando
roda na Home e falha.

**Mac (uso atual)** — Terminal. O João pede **tudo em um bloco só**, para colar de uma vez.
Ligar com `&&` (no zsh funciona, e assim para no primeiro erro em vez de seguir na pasta errada):

```bash
cd ~/Projetos/sosalmox && ./deploy.sh
```

Sem o script (também em um bloco só):

```bash
cd ~/Projetos/sosalmox && git fetch origin claude/laughing-carson-FcEmu && git reset --hard origin/claude/laughing-carson-FcEmu && npm run build && npx firebase-tools deploy --only hosting --project sos-almox
```

Primeira vez no Mac: `npx firebase-tools login` (abre o navegador — usar a MESMA conta Google
do projeto `sos-almox`). Depois do deploy, orientar **Cmd+Shift+R**.

**Windows** — PowerShell (também com o `cd`, um comando por linha):

```powershell
cd $HOME\sosalmox
powershell -ExecutionPolicy Bypass -File deploy.ps1
```

Os dois scripts fazem: fetch + reset --hard no branch remoto + `npm run build` +
`firebase deploy --only hosting --project sos-almox`.

⚠️ **Sempre com `--only hosting`.** O `firebase.json` declara `functions` (pasta `functions/`,
o briefing diário por e-mail do João — `onSchedule` às 7h, segredos `GMAIL_USER`,
`GMAIL_APP_PASSWORD` e `BRIEFING_TEST_TOKEN` no Secret Manager). Um `firebase deploy` **sem**
o `--only` tentaria republicar a automação junto com o site. Publicar a função é assunto
separado, e só quando o João pedir: `firebase deploy --only functions`.

⚠️ **`firestore.rules` é dividido com o SOS ABASTECIMENTO** — e foi assim que quase se
perdeu trabalho em 15/09/2026. Os dois sistemas usam o MESMO projeto Firebase, e as regras
são do PROJETO, não do app; por isso o bloco do Abastecimento mora neste repositório. O João
cola nele o que a sessão do Abastecimento produz, **direto na máquina, sem commit** — e o
`git reset --hard` do `deploy.sh` descartaria tudo em silêncio. Foi o que quase aconteceu com
as regras do QR anônimo (seção 12.2).
- Quando o `deploy.sh` avisar `M firestore.rules`, **NUNCA mandar responder `s` de primeira.**
  Conferir antes o que existe só na máquina dele:
  `cd ~/Projetos/sosalmox && git --no-pager diff origin/claude/laughing-carson-FcEmu -- firestore.rules | grep '^+' | grep -v '^+++'`
  Saiu vazio = a cópia local só está atrasada, pode descartar. Saiu alguma linha = é trabalho
  que só existe ali.
- Para salvar sem pedir ao João que resolva conflito na máquina dele: ele commita e empurra
  para um **branch temporário** (`git push origin HEAD:<nome>`), e a mesclagem é feita aqui,
  onde dá para conferir bloco a bloco. É a exceção justificada à regra de branch único — ela
  existe para não espalhar trabalho, e aqui serve para não perder o dele.
- Depois de mexer nas regras: `npx firebase-tools deploy --only firestore:rules --project sos-almox`,
  separado do `--only hosting`.

Regras ao instruir o usuário:
- **PowerShell NÃO aceita `&&`** — sempre dar os comandos um por linha (no zsh do Mac aceita,
  mas separar ajuda a ver onde falhou)
- ⚠️ `git reset --hard` APAGA alteração local não commitada na máquina dele. O `deploy.sh`
  pergunta antes; nos comandos soltos, avisar.
- Após deploy, orientar **Ctrl+Shift+R** (Windows) ou **Cmd+Shift+R** (Mac)
- Se algo "não mudou" depois do deploy, suspeitar de cache — conferir se o asset tem nome novo
- Se o download de um arquivo (patch etc.) sumir no Mac, lembrar que o navegador costuma
  TIRAR OS HÍFENS do nome — conferir com `ls ~/Downloads/`
- `firebase logout --token <t>` derruba TAMBÉM o login local da máquina do João. Se der
  "Failed to authenticate, have you run firebase login?", é só `npx firebase-tools login`
  (conta `bigpeixoto12@gmail.com`) — não precisa refazer o build.

## 🧭 REGRA DE SESSÕES — uma de cada vez

Todas as sessões empurram para o MESMO branch (`claude/laughing-carson-FcEmu`) e o
`deploy.ps1` faz `git reset --hard` nesse branch. Por isso:

1. **Trabalhar em sessões focadas por assunto** (ex: uma só para filtros, outra para
   manutenção) é bom — sessão mais limpa, menos risco de mexer no módulo errado.
2. ⛔ **NUNCA rodar duas sessões ativas ao mesmo tempo dando push.** Se a sessão A
   empurra e a B empurra por cima sem saber, uma sobrescreve a outra — mesmo tipo de
   perda do rebase. **Uma sessão ativa por vez; terminar uma antes de abrir outra.**
3. Quem abre sessão é o usuário (Claude não consegue criar sessões). Por isso TODA
   sessão começa com o checklist abaixo, para detectar se outra mexeu antes.

## ✅ Checklist ao retomar uma sessão

1. `git log --oneline -5` e `git status` — conferir onde o branch está
2. `git fetch origin claude/laughing-carson-FcEmu` — conferir se local e remoto batem
   (se o remoto estiver à frente, outra sessão mexeu — fazer `git reset --hard` para o
   remoto ANTES de editar, depois de anotar o SHA local atual)
3. Ler este arquivo inteiro antes de qualquer alteração
4. Em dúvida sobre o que existia antes, conferir o histórico do arquivo:
   `git log --oneline -- <arquivo>` e `git show <sha>:<arquivo>`
