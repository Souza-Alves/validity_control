# Controle de Validades

Aplicativo Flutter para **controle de validade de produtos** distribuídos por locais
(prédios/setores). Permite cadastrar locais e produtos, importar planilhas Excel,
acompanhar o que está vendido/vencido, exportar e enviar relatórios por e-mail, e
visualizar um relatório consolidado por local.

Funciona em **modo offline-first**: os dados ficam em cache local e são sincronizados
com o **Supabase** assim que há conexão (ao abrir telas e ao reconectar). Quando está
sem internet, um aviso é exibido e as alterações são enfileiradas para subir depois.

## Stack

- **Flutter** (Android, iOS e Web)
- **Supabase** (backend online) com sincronização offline (`connectivity_plus`)
- Tabelas: `tb_location` e `tb_products` (IDs `int8`)

## Arquitetura (MVC)

- **Model / Dados**: `lib/models/`, `lib/storage/`, `lib/supabase/`
- **Controller**: `lib/controllers/` (lógica das telas via `ChangeNotifier`)
- **View**: `lib/screens/`, `lib/widgets/`, `lib/theme/`

## Conceitos

- **Local**: área de armazenamento (ex.: prédio/loja). Pode estar ativo ou inativo.
- **Produto**: item com quantidade, validade (DD/MM/AAAA), situação e status.
- **Situação**: `Vendido` ou `Vencido`.
- **Status** (apenas para `Vencido`): `Baixado` ou `Pendente`.

## Navegação (menu inferior)

`Produtos` · `Cadastro` · `Dados` · `Relatórios` · `Config`

Os itens **Cadastro**, **Dados** e **Relatórios** abrem um submenu (bottom sheet) com as
respectivas telas.

## Funcionalidades por tela

### Produtos
Lista principal de produtos.
- Filtros por **local** (campo que ocupa toda a largura) e por **dias / período**
  (data inicial e final).
- O filtro de local exibe **apenas locais ativos que possuem produtos** vinculados.
- Tabela com colunas **Local · Qtd · Produto · Data (dd/mm)**, com ordenação.
- **Exibe apenas** produtos cuja situação **não** seja `Vendido` nem `Vencido`.
- Tocar em uma linha abre o **modal de edição** (alterar local, produto, validade,
  quantidade, situação/status) com confirmação antes de **remover**.
- **Total** no rodapé somando as **quantidades** dos produtos visíveis.
- **Gestos de swipe** na lista: arrastar para a direita marca como `Vendido`, arrastar
  para a esquerda marca como `Vencido - Pendente`.
- Indicador **"Carregando..."** enquanto os dados são carregados.

### Cadastro → Produtos
Formulário para **cadastrar um novo produto**: local, nome, quantidade, validade,
situação e status (status habilitado somente quando a situação é `Vencido`).
- Campos de data usam o **seletor nativo de data** (`showDatePicker`).
- Indicador **"Carregando..."** enquanto os dados são carregados.

### Cadastro → Locais
Cadastro e gestão de **locais**: criar, editar nome e ativar/inativar.
- Renomear um local **propaga** o novo nome para os produtos vinculados.
- Produtos de locais **inativos** não aparecem nas listas e nos combos de filtro.

### Dados → Importação
Importa produtos a partir de uma **planilha Excel**.
- O arquivo deve conter as colunas: `predio`, `quantidade`, `produto`, `vencimento`.
- Converte a data serial do Excel para `DD/MM/AAAA`.
- Remove **espaços em branco no início e no fim** dos valores de todas as colunas,
  evitando duplicação de locais por causa de espaços extras.
- **Pré-visualização** dos itens antes de confirmar; importação em **lote** (uma
  gravação + uma sincronização ao final).
- Cria automaticamente os locais únicos a partir da coluna `predio`.

### Dados → Exportar
Lista completa para exportação/relatório.
- **Exibe tudo** (inclusive `Vendido` e `Vencido`), com filtros de local e período.
- Tabela com fonte reduzida: **Local · Qtd · Produto · Data (dd/mm) · Situação · Status**.
- Tocar em uma linha abre o **mesmo modal de edição** da tela de Produtos.
- **Enviar por e-mail**: abre o app de e-mail (com seletor quando há mais de um app no
  Android) com o corpo em **tabela HTML** no mesmo estilo/colunas da tela.
- **Total** no rodapé somando as quantidades.

### Relatórios → Geral
Visão consolidada por local, com o **mês atual** em destaque.
- **Caixa "Geral (todos os locais)"** logo abaixo do mês: **Total Geral**,
  **Vendidos**, **Pendentes** e **Baixados**, somando todos os locais.
- Um **card por local** com **Total Geral de Produtos** e a quebra em
  **Vendidos · Pendentes · Baixados**.
- Todas as contagens são por **quantidade** e **clicáveis**: ao tocar em um número,
  abre um modal com a **lista dos produtos** daquela contagem, ordenada por quantidade
  (na caixa Geral o local é exibido em cada item).

### Relatórios → Top Vencidos
Ranking dos produtos vencidos (status `Pendente` ou `Baixado`), com o **mês atual** em
destaque.
- **Caixa "Geral (todos os locais)"** logo abaixo do mês: **top 10** produtos mais
  vencidos de todos os locais, ordenados por quantidade, mostrando posição (1º, 2º, 3º…),
  produto, **prédio** e quantidade.
- Um **card por local** com o **top 5** produtos vencidos daquele local, mostrando
  posição, produto e quantidade.

### Relatórios → Comparativo
Comparação de produtos entre meses.
- Seletor de **até 3 meses/anos** via filtro tipo "combo".
- Filtro por tipo: **Geral**, **Vendidos** e **Vencidos**.
- Tabela por **local** mostrando os valores de cada mês, com linha de total.
- **Gráfico de barras geral**: total de registros por mês, independente do local.
- **Gráficos por local**: barras comparando os locais para `Geral`, `Vendidos` e
  `Vencidos`.
- Cards dos gráficos são **recolhíveis**; iniciam recolhidos.

### Relatórios → Geral
Visão consolidada por local, com o **mês atual** em destaque.
- **Caixa "Geral (todos os locais)"** recolhível: **Total Geral**,
  **Vendidos**, **Pendentes** e **Baixados**, somando todos os locais.
- Um **card por local** (recolhível) com **Total Geral de Produtos** e a quebra em
  **Vendidos · Pendentes · Baixados**.
- Todas as contagens são por **quantidade** e **clicáveis**: ao tocar em um número,
  abre um modal com a **lista dos produtos** daquela contagem, ordenada por quantidade
  (na caixa Geral o local é exibido em cada item).

### Relatórios → Top Vencidos
Ranking dos produtos vencidos (status `Pendente` ou `Baixado`), com o **mês atual** em
-destaque.
+- **Caixa "Geral (todos os locais)"** recolhível: **top 10** produtos mais
   vencidos de todos os locais, ordenados por quantidade, mostrando posição (1º, 2º, 3º…),
   produto, **prédio** e quantidade.
- Um **card por local** (recolhível) com o **top 5** produtos vencidos daquele local,
   mostrando posição, produto e quantidade.

### Config
Configurações do aplicativo.
- **Apagar Toda a Base**: remove todos os locais e produtos (com confirmação).
- **Apagar por mês/ano**: permite selecionar um ou mais meses/anos para remover
  todos os produtos daqueles períodos (com confirmação).

## Como rodar

```bash
flutter pub get
flutter run            # device/emulador
flutter run -d chrome  # web
```

### Build do APK

O app tem dois modos de compilação, controlados pela flag `--dart-define=DEV_MODE`:

- **Produção** (padrão): usa as tabelas `tb_location` / `tb_products` do Supabase e o
  cache local padrão. Nome do app: **Controle de Validades**
  (`com.controlevalidades.controle_validades`).
- **Desenvolvimento** (`DEV_MODE=true`): usa as tabelas `tb_location_dev` /
  `tb_products_dev` e um cache local separado, sem afetar os dados de produção. Mostra
  um banner **MODO DESENVOLVEDOR** e instala como um app distinto — nome **Validades DEV**
  (`com.controlevalidades.controle_validades.dev`) — permitindo ter os dois apps no
  mesmo device.

**APK de PRODUÇÃO** (padrão, sem `DEV_MODE`, com ofuscação do Dart + R8/ProGuard):

```bash
flutter build apk --release --obfuscate --split-debug-info=build/debug-info
```
Saída: `build/app/outputs/flutter-apk/app-release.apk`.
(Guarde a pasta `build/debug-info/` para conseguir ler stack traces de produção depois.)

> Importante: não use a flag `--dart-define=DEV_MODE=true` para gerar o APK que será
> enviado aos usuários. O modo desenvolvedor muda as tabelas/cache e exibe o banner
> `MODO DESENVOLVEDOR`.

**APK de DESENVOLVIMENTO**:

```bash
flutter build apk --release --dart-define=DEV_MODE=true
```
Para rodar direto no device/emulador em modo dev:
```bash
flutter run --dart-define=DEV_MODE=true
```

**Web**:

```bash
flutter build web --release
```

### Cadastro Web (standalone)

Existe uma página HTML simples em `web/cadastro/` para cadastrar produtos direto no
Supabase, sem precisar compilar o app Flutter. Útil para usar no computador enquanto
os operadores preenchem os dados.

A página tem duas abas:

**Cadastro**
- Combo de **locais ativos** carregados do Supabase.
- Campo **Produto** pesquisável com **autocomplete** (filtra enquanto digita, ignora
  acentos/maiúsculas, navegação por setas + Enter). Lista **todos** os itens do catálogo:
  **verde = ativo**, **vermelho = inativo**; cadastrar um produto com nome de item inativo
  **reativa** o item.
- Campos **Quantidade** e **Validade** (máscara `DD/MM/AAAA`).
- Inserção direta na tabela `tb_products`; o nome do produto é registrado
  automaticamente no catálogo (`tb_catalog`) se ainda não existir.

**Lista de produtos**
- Mesma regra da tela Produtos do app: só produtos **ativos** (sem `Vendido`/`Vencido`)
  de locais **ativos**.
- Filtros por **local**, **produto** (pesquisa) e **período de validade**; ordenação ao
  clicar no cabeçalho; total de quantidade no rodapé (considera todos os itens filtrados).
- **Editar ao clicar na linha** (modal, como no app): altera **Produto**, **Validade**
  (máscara `DD/MM/AAAA`) e **Quantidade**. O campo Produto é uma busca no **catálogo**: ao
  digitar aparecem **todos** os itens, em **verde (ativo)** e **vermelho (inativo)**. Ao
  **escolher uma sugestão**, o item fica identificado pelo **id** e o produto usa a grafia do
  catálogo (sem confirmação). Se você **digitar outra grafia do mesmo nome** (outra caixa ou
  acentuação, ex.: `avelã` → `Avelã`, `Rose` → `Rosê`), a página pede **confirmação** e
  **sobrescreve** o item do catálogo (pelo id) e todos os produtos com o nome antigo, sem criar
  duplicata. Nome novo é **adicionado ao catálogo** (ativo). Se o item usado estiver
  **inativo**, ele é **reativado ao salvar** (editar só quantidade/validade, sem mexer no nome,
  não reativa nem altera o catálogo). Se houver mais de um item equivalente, nada é
  sobrescrito. Valida data do calendário e quantidade inteira ≥ 0. `Esc` ou **Cancelar**
  fecham sem gravar.
- **Paginação** no rodapé: **20, 40, 60, 80, 100 ou Todos** itens por página (padrão 20),
  com Primeira/Anterior/Próxima/Última e indicador "1–20 de N". Filtrar, buscar ou
  ordenar volta para a página 1. A mesma paginação vale para a tabela do **Catálogo**.

**Locais** (manutenção, igual à tela Locais do app)
- Formulário **Novo Local / Editar Local** com nome e chave **Ativo/Inativo**.
- Lista com **todos** os locais (ativos e inativos), com botões **Editar** e **Excluir**.
- Renomear um local reflete automaticamente nos produtos (o nome vem do vínculo).
- Bloqueia **nomes duplicados** (ignora acentos/maiúsculas/espaços nas pontas).
- **Excluir** é bloqueado quando o local tem produtos vinculados (mostra quantos); nesse
  caso inative o local ou remova os produtos antes.

**Catálogo** (gestão dos produtos usados no autocomplete)
- Formulário **Novo Produto / Editar Produto** com nome e chave **Ativo/Inativo**.
- **Busca por digitação** (ignora acentos/maiúsculas) e filtros de **Status** (ativos/inativos) e
  **Em uso** (em uso / sem uso). A coluna **Em uso** mostra quantos registros da lista de
  produtos usam o nome.
- **Ordenar por**: Nome (A → Z / Z → A) ou Em uso (menor → maior / maior → menor); também dá
  para clicar nos cabeçalhos **Produto** e **Em uso** para alternar a direção.
- **Ações em lote**: checkbox por linha e no cabeçalho (seleciona **todos os itens do filtro**,
  em todas as páginas; a seleção só vale para o que está no filtro atual). Botões
  **Inativar selecionados**, **Ativar selecionados** e **Excluir selecionados** (com
  confirmação que informa quantos itens e quantos estão em uso).
- **Excluir** remove do catálogo **apenas itens inativos** (ativos selecionados são ignorados) e
  **não altera nem apaga produtos**; a ação não pode ser desfeita.
- Botões **Editar** e **Ativar/Inativar** em cada linha. Itens **inativos** aparecem em vermelho
  nas sugestões do autocomplete e são reativados ao serem usados.
- **Renomear propaga**: ao mudar o nome de um item, todos os registros de `tb_products` com o
  nome antigo (inclusive vendidos/vencidos) passam a ter o novo nome, o que também vale para
  a tela **Produtos** do app (depois de sincronizar).
- Bloqueia nomes duplicados no catálogo.
- Produtos cadastrados ou importados entram automaticamente no catálogo (como ativos).

**Importar** (mesmas regras da importação do app)
- Aceita `.xlsx` e `.xls` com as colunas `predio`, `quantidade`, `produto`, `vencimento`.
- Remove espaços nas pontas de todos os textos e converte a data (serial do Excel,
  `D/M/AA`, `DD/MM/AAAA` ou `AAAA-MM-DD`) para `DD/MM/AAAA`.
- **Pré-visualização** antes de confirmar; nada é apagado.
- Locais que não existem são criados (ativos); itens com mesmo **local + produto +
  validade** têm a **quantidade somada** em vez de duplicar.
- Se alguma linha tiver vencimento inválido (ex.: `31/02/2026`), a importação é
  barrada antes de gravar, indicando as linhas.
- Os nomes de produto novos entram no catálogo do autocomplete.
- Leitura do Excel via biblioteca SheetJS (carregada por CDN; requer internet).

**Catálogo de produtos (uma vez)**: rode `web/cadastro/sql/catalogo.sql` no
*SQL Editor* do Supabase. Ele cria `tb_catalog` e `tb_catalog_dev` (com RLS para a
chave anon, incluindo UPDATE e DELETE) e já popula com os nomes existentes. O script é
idempotente: se você já o rodou antes, rode de novo para criar a coluna `status` e as
políticas de UPDATE e DELETE usadas pela aba **Catálogo**. Enquanto o script não for rodado, o
autocomplete funciona usando os nomes já cadastrados em `tb_products`.

Para rodar localmente, abra um terminal na pasta do projeto e execute:

```bash
cd web
python3 -m http.server 8080
```

Depois acesse no navegador:

```text
http://localhost:8080/cadastro
```

> Para usar as tabelas de desenvolvimento (`tb_location_dev` / `tb_products_dev` /
> `tb_catalog_dev`), acesse `http://localhost:8080/cadastro?dev=1`. Um banner laranja
> **MODO DESENVOLVEDOR** é exibido nesse caso.

### Qualidade

```bash
flutter analyze
```
