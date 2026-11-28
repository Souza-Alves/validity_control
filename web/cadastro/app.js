// ===================== Configuracao =====================
const SUPABASE_URL = 'https://snmbifulthaouoywugrb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubWJpZnVsdGhhb3VveXd1Z3JiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA2MTE4NTksImV4cCI6MjA5NjE4Nzg1OX0.2IRdjrtx_GKBgEgmOfeGXwgAdBXUJ1bmhIJQj_Fsir0';

// Use ?dev=1 na URL para apontar para as tabelas de desenvolvimento.
const DEV = new URLSearchParams(location.search).get('dev') === '1';
const SUF = DEV ? '_dev' : '';
const TB_LOCATION = 'tb_location' + SUF;
const TB_PRODUCTS = 'tb_products' + SUF;
const TB_CATALOG = 'tb_catalog' + SUF;

const $ = (id) => document.getElementById(id);
const localSelect = $('local');
const produtoInput = $('produto');
const validadeInput = $('validade');
const submitBtn = $('submitBtn');
const messageEl = $('message');
const sugestoesEl = $('suggestions');
const catalogHint = $('catalogHint');

if (DEV) $('devbar').style.display = 'block';

const createClient = window.supabase && window.supabase.createClient;
if (!createClient) {
  localSelect.innerHTML = '<option value="">Erro: biblioteca Supabase nao carregou</option>';
  throw new Error('window.supabase nao encontrado. Verifique a conexao com a internet ou o CDN.');
}
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===================== Utilitarios =====================
function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = 'message ' + (type === 'success' ? 'success' : 'error');
}
function clearMessage() {
  messageEl.textContent = '';
  messageEl.className = 'message';
}
const norm = (s) =>
  (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// IDs numericos monotonicos (timestamp * 1000), compativeis com int8 e com o app.
let ultimoId = 0;
function gerarId() {
  let id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  if (id <= ultimoId) id = ultimoId + 1;
  ultimoId = id;
  return id;
}

// Busca todas as linhas (o Supabase limita 1000 por requisicao).
async function fetchAll(buildQuery) {
  const pageSize = 1000;
  let from = 0;
  const all = [];
  for (;;) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    all.push(...(data || []));
    if (!data || data.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

function validarData(d) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(d)) return false;
  const [dia, mes, ano] = d.split('/').map(Number);
  const data = new Date(ano, mes - 1, dia);
  return data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia;
}
const dataParaSupabase = (d) => d.split('/').reverse().join('-');
const dataParaTela = (iso) => (iso ? iso.split('T')[0].split('-').reverse().join('/') : '');

function aplicarMascaraData(input) {
  input.addEventListener('input', () => {
    const v = input.value.replace(/\D/g, '').slice(0, 8);
    input.value =
      v.length > 4 ? `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}`
      : v.length > 2 ? `${v.slice(0, 2)}/${v.slice(2)}`
      : v;
  });
}

// ===================== Paginacao =====================
const TAMANHOS_PAGINA = [20, 40, 60, 80, 100, 'todos'];

function novoPaginador(containerId, aoMudar) {
  return { tam: 20, pag: 0, el: $(containerId), aoMudar };
}

// Devolve so os itens da pagina atual e redesenha os controles do rodape.
function paginar(lista, pg) {
  const total = lista.length;
  const todos = pg.tam === 'todos';
  const paginas = todos ? 1 : Math.max(1, Math.ceil(total / pg.tam));
  pg.pag = Math.min(Math.max(pg.pag, 0), paginas - 1);
  const ini = todos ? 0 : pg.pag * pg.tam;
  const fim = todos ? total : Math.min(total, ini + pg.tam);
  renderPaginador(pg, total, ini, fim, paginas);
  return lista.slice(ini, fim);
}

function renderPaginador(pg, total, ini, fim, paginas) {
  const lbl = document.createElement('label');
  lbl.className = 'pager-size';
  lbl.textContent = 'Itens por página: ';
  const sel = document.createElement('select');
  for (const t of TAMANHOS_PAGINA) sel.appendChild(new Option(t === 'todos' ? 'Todos' : String(t), String(t)));
  sel.value = String(pg.tam);
  sel.addEventListener('change', () => {
    pg.tam = sel.value === 'todos' ? 'todos' : Number(sel.value);
    pg.pag = 0;
    pg.aoMudar();
  });
  lbl.appendChild(sel);

  const info = document.createElement('span');
  info.className = 'pager-info';
  info.textContent = total ? `${ini + 1}–${fim} de ${total}` : '0 de 0';

  const botao = (txt, titulo, alvo, desabilitado) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = txt;
    b.title = titulo;
    b.disabled = desabilitado;
    b.addEventListener('click', () => {
      pg.pag = alvo;
      pg.aoMudar();
    });
    return b;
  };
  const indicador = document.createElement('span');
  indicador.className = 'pager-page';
  indicador.textContent = `Página ${pg.pag + 1} de ${paginas}`;
  const nav = document.createElement('div');
  nav.className = 'pager-nav';
  nav.append(
    botao('«', 'Primeira', 0, pg.pag === 0),
    botao('‹', 'Anterior', pg.pag - 1, pg.pag === 0),
    indicador,
    botao('›', 'Próxima', pg.pag + 1, pg.pag >= paginas - 1),
    botao('»', 'Última', paginas - 1, pg.pag >= paginas - 1)
  );

  pg.el.innerHTML = '';
  pg.el.append(lbl, info, nav);
}

// ===================== Abas =====================
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.panel').forEach((p) =>
      p.classList.toggle('active', p.id === 'panel-' + btn.dataset.tab)
    );
    if (btn.dataset.tab === 'lista') carregarLista();
    if (btn.dataset.tab === 'catalogo') abrirCatalogo();
  });
});

// ===================== Locais =====================
let todosLocais = []; // ativos e inativos (aba Locais)
let locais = []; // somente ativos (combos e lista)

async function carregarLocais() {
  try {
    const { data, error } = await supabase
      .from(TB_LOCATION)
      .select('*')
      .order('name', { ascending: true });
    if (error) throw error;
    todosLocais = data || [];
    locais = todosLocais.filter((l) => l.status === true);

    const selecionado = localSelect.value;
    const filtroSel = $('fLocal').value;
    localSelect.innerHTML = '<option value="">Selecione o local</option>';
    $('fLocal').innerHTML = '<option value="">Todos</option>';
    for (const l of locais) {
      const nome = l.name || `Local ${l.id}`;
      const opt = new Option(nome, String(l.id));
      opt.dataset.nome = nome;
      localSelect.appendChild(opt);
      $('fLocal').appendChild(new Option(nome, String(l.id)));
    }
    if (locais.length === 0) localSelect.options[0].textContent = 'Nenhum local ativo encontrado';
    localSelect.value = selecionado;
    $('fLocal').value = filtroSel;
    renderLocais();
  } catch (err) {
    console.error(err);
    localSelect.innerHTML = '<option value="">Erro ao carregar locais</option>';
    showMessage('Erro ao carregar locais: ' + err.message, 'error');
  }
}

// ===================== Manutencao de locais =====================
let editandoLocalId = null;
const localNomeInput = $('localNome');
const localAtivoInput = $('localAtivo');
const localMsg = $('localMessage');

function localMessage(text, type) {
  localMsg.textContent = text;
  localMsg.className = 'message ' + (type === 'success' ? 'success' : 'error');
}

function atualizarRotuloAtivo() {
  const l = $('localAtivoLabel');
  l.textContent = localAtivoInput.checked ? 'Ativo' : 'Inativo';
  l.className = localAtivoInput.checked ? 'status-on' : 'status-off';
}
localAtivoInput.addEventListener('change', atualizarRotuloAtivo);

function resetarFormLocal() {
  editandoLocalId = null;
  localNomeInput.value = '';
  localAtivoInput.checked = true;
  atualizarRotuloAtivo();
  $('localFormTitle').textContent = 'Novo Local';
  $('localSalvar').textContent = 'Salvar';
  $('localCancelar').style.display = 'none';
  renderLocais();
}

function editarLocal(l) {
  editandoLocalId = l.id;
  localNomeInput.value = l.name || '';
  localAtivoInput.checked = l.status === true;
  atualizarRotuloAtivo();
  $('localFormTitle').textContent = 'Editar Local';
  $('localSalvar').textContent = 'Atualizar';
  $('localCancelar').style.display = '';
  localMsg.className = 'message';
  renderLocais();
  localNomeInput.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderLocais() {
  const box = $('locaisList');
  box.innerHTML = '';
  if (todosLocais.length === 0) {
    box.innerHTML = '<div class="empty" style="grid-column:1/-1">Nenhum local cadastrado</div>';
    return;
  }
  for (const l of todosLocais) {
    const card = document.createElement('div');
    card.className = 'local-card' + (l.id === editandoLocalId ? ' editing' : '');

    const info = document.createElement('div');
    info.className = 'local-info';
    const nome = document.createElement('div');
    nome.className = 'local-nome';
    nome.textContent = l.name || `Local ${l.id}`;
    const st = document.createElement('div');
    st.className = 'local-status ' + (l.status ? 'status-on' : 'status-off');
    st.textContent = l.status ? 'Ativo' : 'Inativo';
    info.append(nome, st);

    const ed = document.createElement('button');
    ed.type = 'button';
    ed.className = 'btn-edit';
    ed.textContent = 'Editar';
    ed.addEventListener('click', () => editarLocal(l));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn-del';
    del.textContent = 'Excluir';
    del.addEventListener('click', () => excluirLocal(l));

    card.append(info, ed, del);
    box.appendChild(card);
  }
}

$('localCancelar').addEventListener('click', () => {
  localMsg.className = 'message';
  resetarFormLocal();
});

$('localForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  localMsg.className = 'message';
  const nome = localNomeInput.value.trim();
  const ativo = localAtivoInput.checked;
  if (!nome) return localMessage('Informe o nome do local.', 'error');
  const duplicado = todosLocais.some((l) => norm(l.name) === norm(nome) && l.id !== editandoLocalId);
  if (duplicado) return localMessage(`Já existe um local chamado "${nome}".`, 'error');

  const btn = $('localSalvar');
  btn.disabled = true;
  try {
    if (editandoLocalId !== null) {
      const { error } = await supabase
        .from(TB_LOCATION)
        .update({ name: nome, status: ativo })
        .eq('id', editandoLocalId);
      if (error) throw error;
      localMessage(`Local "${nome}" atualizado.`, 'success');
    } else {
      const { error } = await supabase
        .from(TB_LOCATION)
        .insert([{ id: gerarId(), name: nome, status: ativo }]);
      if (error) throw error;
      localMessage(`Local "${nome}" cadastrado.`, 'success');
    }
    resetarFormLocal();
    listaCarregada = false;
    await carregarLocais();
  } catch (err) {
    console.error(err);
    localMessage('Erro ao salvar local: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

async function excluirLocal(l) {
  localMsg.className = 'message';
  try {
    const { count, error: cErr } = await supabase
      .from(TB_PRODUCTS)
      .select('id', { count: 'exact', head: true })
      .eq('id_location', l.id);
    if (cErr) throw cErr;
    if (count > 0) {
      return localMessage(
        `"${l.name}" possui ${count} produto(s) vinculado(s) e não pode ser excluído. Inative o local ou remova os produtos antes.`,
        'error'
      );
    }
    if (!confirm('Deseja excluir este local?')) return;
    const { error } = await supabase.from(TB_LOCATION).delete().eq('id', l.id);
    if (error) throw error;
    if (editandoLocalId === l.id) resetarFormLocal();
    localMessage(`Local "${l.name}" excluído.`, 'success');
    listaCarregada = false;
    await carregarLocais();
  } catch (err) {
    console.error(err);
    localMessage('Erro ao excluir local: ' + err.message, 'error');
  }
}

// ===================== Catalogo + autocomplete =====================
let catTodos = []; // {id, name, status} - ativos e inativos
let catalogo = []; // nomes ATIVOS (autocomplete)
let catalogoOk = false; // true quando a tabela tb_catalog existe
let catalogoTemStatus = true; // false quando a coluna status ainda nao foi criada

const ordenarNomes = (a, b) => a.localeCompare(b, 'pt-BR');

function atualizarCatalogoAtivos() {
  catalogo = catTodos.filter((c) => c.status).map((c) => c.name).sort(ordenarNomes);
  const inativos = catTodos.length - catalogo.length;
  catalogHint.textContent =
    `${catalogo.length} produto(s) ativo(s) no catálogo` + (inativos ? ` (${inativos} inativo(s))` : '') + '.';
}

async function carregarCatalogo() {
  try {
    let rows;
    try {
      rows = await fetchAll(() => supabase.from(TB_CATALOG).select('id,name,status').order('name'));
      catalogoTemStatus = true;
    } catch (e1) {
      // Coluna status ainda nao criada: le sem ela (lanca erro se a tabela nao existir).
      rows = await fetchAll(() => supabase.from(TB_CATALOG).select('id,name').order('name'));
      catalogoTemStatus = false;
    }
    catTodos = rows
      .filter((r) => r.name)
      .map((r) => ({ id: r.id, name: r.name, status: r.status !== false }));
    catalogoOk = true;
    atualizarCatalogoAtivos();
  } catch (err) {
    // Tabela de catalogo ainda nao criada: usa os nomes ja cadastrados em tb_products.
    console.warn('Catalogo indisponivel, usando nomes de tb_products:', err.message);
    catalogoOk = false;
    try {
      const rows = await fetchAll(() => supabase.from(TB_PRODUCTS).select('name').order('name'));
      const vistos = new Map();
      for (const r of rows) {
        const n = (r.name || '').trim();
        if (n && !vistos.has(norm(n))) vistos.set(norm(n), n);
      }
      catalogo = [...vistos.values()].sort(ordenarNomes);
      catalogHint.textContent =
        'Catálogo não criado: sugestões vêm dos produtos já cadastrados (rode sql/catalogo.sql).';
    } catch (e) {
      catalogo = [];
    }
    catTodos = [];
  }
  renderCatalogo();
}

function destacar(nome, termo) {
  const i = norm(nome).indexOf(termo);
  if (i < 0 || !termo) return document.createTextNode(nome);
  const frag = document.createDocumentFragment();
  frag.append(nome.slice(0, i));
  const m = document.createElement('mark');
  m.textContent = nome.slice(i, i + termo.length);
  frag.append(m, nome.slice(i + termo.length));
  return frag;
}

// Itens sugeridos: TODOS do catalogo (ativos e inativos, com id). Sem catalogo, cai para nomes soltos (sem id).
function itensSugestao() {
  if (catalogoOk) return catTodos;
  return catalogo.map((name) => ({ id: null, name, status: true }));
}

// Autocomplete (Cadastro e modal de edicao). Ao escolher, devolve o ITEM (id + nome) para quem chamou.
function criarAutocomplete(input, ul, aoEscolher) {
  let itens = [];
  let idx = -1;
  const fechar = () => (ul.style.display = 'none');

  function render() {
    const termo = norm(input.value);
    itens = [];
    idx = -1;
    if (termo) {
      const comeca = [];
      const contem = [];
      for (const it of itensSugestao()) {
        const p = norm(it.name).indexOf(termo);
        if (p === 0) comeca.push(it);
        else if (p > 0) contem.push(it);
      }
      const ordem = (x, y) => ordenarNomes(x.name, y.name);
      itens = [...comeca.sort(ordem), ...contem.sort(ordem)].slice(0, 8);
    }
    ul.innerHTML = '';
    itens.forEach((it, i) => {
      const li = document.createElement('li');
      li.className = it.status === false ? 'inativo' : 'ativo';
      li.appendChild(destacar(it.name, termo));
      if (it.status === false) {
        const tag = document.createElement('small');
        tag.textContent = ' (inativo)';
        li.appendChild(tag);
      }
      li.addEventListener('mousedown', (e) => {
        e.preventDefault();
        escolher(i);
      });
      ul.appendChild(li);
    });
    ul.style.display = itens.length ? 'block' : 'none';
  }

  function marcar() {
    [...ul.children].forEach((li, i) => li.classList.toggle('active', i === idx));
    const ativo = ul.children[idx];
    if (ativo) ativo.scrollIntoView({ block: 'nearest' });
  }

  function escolher(i) {
    input.value = itens[i].name;
    fechar();
    if (aoEscolher) aoEscolher(itens[i]);
  }

  let timerFechar = null;
  const reabrir = () => {
    clearTimeout(timerFechar);
    render();
  };
  input.addEventListener('input', reabrir);
  input.addEventListener('focus', reabrir);
  input.addEventListener('blur', () => {
    clearTimeout(timerFechar);
    timerFechar = setTimeout(fechar, 120);
  });
  input.addEventListener('keydown', (e) => {
    if (!itens.length || ul.style.display === 'none') return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      idx = (idx + 1) % itens.length;
      marcar();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      idx = (idx - 1 + itens.length) % itens.length;
      marcar();
    } else if (e.key === 'Enter' && idx >= 0) {
      e.preventDefault();
      escolher(idx);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      fechar();
    }
  });
  return { fechar };
}

criarAutocomplete(produtoInput, sugestoesEl, () => $('quantidade').focus());

// Registra nomes no catalogo (ignora os que ja existem, ativos ou inativos).
// A coluna status nao e enviada: o padrao do banco e ativo.
async function registrarVariosNoCatalogo(nomes) {
  if (!catalogoOk) return;
  const conhecidos = new Set(catTodos.map((c) => norm(c.name)));
  const novos = [];
  for (const n of nomes) {
    const k = norm(n);
    if (k && !conhecidos.has(k)) {
      conhecidos.add(k);
      novos.push({ id: gerarId(), name: n.trim() });
    }
  }
  if (!novos.length) return;
  try {
    await gravarEmLotes(TB_CATALOG, novos, 'insert');
    catTodos.push(...novos.map((x) => ({ ...x, status: true })));
    atualizarCatalogoAtivos();
    renderCatalogo();
  } catch (err) {
    console.warn('Nao foi possivel registrar no catalogo:', err.message);
  }
}

// ===================== Cadastro =====================
$('productForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessage();

  const localId = localSelect.value;
  const localNome = localSelect.options[localSelect.selectedIndex].dataset.nome || '';
  const nome = produtoInput.value.trim();
  const quantidade = parseInt($('quantidade').value, 10);
  const validade = validadeInput.value;

  if (!localId) return showMessage('Selecione um local.', 'error');
  if (!nome) return showMessage('Informe o nome do produto.', 'error');
  if (isNaN(quantidade) || quantidade < 0) return showMessage('Informe uma quantidade valida.', 'error');
  if (!validarData(validade)) return showMessage('Data de validade invalida. Use DD/MM/AAAA.', 'error');

  submitBtn.disabled = true;
  const originalText = submitBtn.textContent;
  submitBtn.innerHTML = '<span class="loading"></span> Salvando...';

  try {
    const { error } = await supabase.from(TB_PRODUCTS).insert([
      {
        id: gerarId(),
        id_location: parseInt(localId, 10),
        name: nome,
        amount: quantidade,
        exp_date: dataParaSupabase(validade),
        situation: '',
        status: '',
      },
    ]);
    if (error) throw error;

    const cat = await garantirNoCatalogo(nome);
    showMessage(`Produto "${nome}" cadastrado com sucesso em ${localNome}.` + textoCatalogo(cat), 'success');
    const manterLocal = localSelect.value;
    $('productForm').reset();
    localSelect.value = manterLocal;
    produtoInput.focus();
    listaCarregada = false;
    catUsoCarregado = false;
  } catch (err) {
    console.error(err);
    showMessage('Erro ao cadastrar produto: ' + err.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
});

// ===================== Manutencao do catalogo =====================
let catEditandoId = null;
let catUso = new Map(); // chave do nome -> qtd de registros em tb_products
let catUsoCarregado = false;
const catNomeInput = $('catNome');
const catAtivoInput = $('catAtivo');
const catMsg = $('catMessage');
const pgCat = novoPaginador('catPager', () => renderCatalogo());

// Mesma chave usada no SQL de carga do catalogo: minusculas e sem espacos nas pontas.
const chaveNome = (s) => (s || '').toString().trim().toLowerCase();

function catMessage(text, type) {
  catMsg.textContent = text;
  catMsg.className = text ? 'message ' + (type === 'success' ? 'success' : 'error') : 'message';
}

function atualizarRotuloCatAtivo() {
  const l = $('catAtivoLabel');
  l.textContent = catAtivoInput.checked ? 'Ativo' : 'Inativo';
  l.className = catAtivoInput.checked ? 'status-on' : 'status-off';
}
catAtivoInput.addEventListener('change', atualizarRotuloCatAtivo);

function avisoCatalogo() {
  let txt = '';
  if (!catalogoOk) {
    txt = 'O catálogo ainda não existe no Supabase. Rode o script web/cadastro/sql/catalogo.sql para usar esta aba.';
  } else if (!catalogoTemStatus) {
    txt =
      'A coluna "status" ainda não existe em tb_catalog (ativar/inativar desabilitado) e a edição precisa da política de UPDATE. ' +
      'Rode novamente o script web/cadastro/sql/catalogo.sql no SQL Editor do Supabase.';
  }
  const el = $('catAviso');
  el.textContent = txt;
  el.style.display = txt ? 'block' : 'none';
  catNomeInput.disabled = !catalogoOk;
  $('catSalvar').disabled = !catalogoOk;
  catAtivoInput.disabled = !catalogoOk || !catalogoTemStatus;
}

async function carregarUsoCatalogo() {
  try {
    const rows = await fetchAll(() => supabase.from(TB_PRODUCTS).select('id,name').order('id'));
    catUso = new Map();
    for (const r of rows) {
      const k = chaveNome(r.name);
      if (k) catUso.set(k, (catUso.get(k) || 0) + 1);
    }
    catUsoCarregado = true;
  } catch (err) {
    console.warn('Nao foi possivel contar o uso dos produtos:', err.message);
  }
}

async function abrirCatalogo() {
  avisoCatalogo();
  renderCatalogo();
  if (!catUsoCarregado) {
    await carregarUsoCatalogo();
    renderCatalogo();
  }
}

const catSelecionados = new Set(); // ids marcados para acao em lote
let catFiltradosAtuais = []; // itens do filtro atual (todas as paginas)

function catFiltrados() {
  const termo = norm($('catBusca').value);
  const filtro = $('catFiltro').value;
  const uso = $('catUsoFiltro').value;
  return catTodos
    .filter((c) => {
      if (termo && !norm(c.name).includes(termo)) return false;
      if (filtro && (filtro === 'ativo') !== c.status) return false;
      if (uso && catUsoCarregado) {
        const emUso = (catUso.get(chaveNome(c.name)) || 0) > 0;
        if ((uso === 'uso') !== emUso) return false;
      }
      return true;
    })
    .sort(catComparador());
}

// Ordenacao escolhida no seletor "Ordenar por": nome (A-Z / Z-A) ou quantidade em uso (menor / maior).
function catComparador() {
  const [campo, dir] = $('catOrdem').value.split('-');
  const f = dir === 'desc' ? -1 : 1;
  return (a, b) => {
    if (campo === 'uso') {
      const d = (catUso.get(chaveNome(a.name)) || 0) - (catUso.get(chaveNome(b.name)) || 0);
      if (d) return d * f;
      return ordenarNomes(a.name, b.name); // desempate sempre A-Z
    }
    return ordenarNomes(a.name, b.name) * f;
  };
}

function atualizarSetasCatalogo() {
  const [campo, dir] = $('catOrdem').value.split('-');
  document.querySelectorAll('#panel-catalogo thead th[data-csort]').forEach((th) => {
    th.textContent = th.dataset.base + (th.dataset.csort === campo ? (dir === 'asc' ? ' ▲' : ' ▼') : '');
  });
}

function atualizarBarraLote() {
  const n = catSelecionados.size;
  const total = catFiltradosAtuais.length;
  $('catLoteInfo').textContent = n ? `${n} selecionado(s) de ${total} filtrado(s)` : 'Nenhum selecionado';
  const pode = n > 0 && catalogoTemStatus;
  $('catLoteInativar').disabled = !pode;
  $('catLoteAtivar').disabled = !pode;
  $('catLoteExcluir').disabled = !pode;
  $('catLoteLimpar').disabled = n === 0;
  const todos = $('catSelTodos');
  todos.checked = total > 0 && n === total;
  todos.indeterminate = n > 0 && n < total;
  todos.disabled = total === 0;
}

function renderCatalogo() {
  const body = $('catBody');
  const termo = norm($('catBusca').value);
  const lista = catFiltrados();
  catFiltradosAtuais = lista;

  // A selecao so vale para o que esta no filtro atual.
  const idsFiltrados = new Set(lista.map((c) => c.id));
  for (const id of [...catSelecionados]) if (!idsFiltrados.has(id)) catSelecionados.delete(id);

  body.innerHTML = '';
  if (!lista.length) {
    body.innerHTML = `<tr><td colspan="5" class="empty">${
      catalogoOk ? 'Nenhum produto encontrado.' : 'Catálogo indisponível.'
    }</td></tr>`;
  }
  for (const c of paginar(lista, pgCat)) {
    const tr = document.createElement('tr');
    if (c.id === catEditandoId) tr.className = 'editing';

    const tdSel = document.createElement('td');
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.className = 'chk';
    chk.checked = catSelecionados.has(c.id);
    chk.title = 'Selecionar para ação em lote';
    chk.addEventListener('change', () => {
      if (chk.checked) catSelecionados.add(c.id);
      else catSelecionados.delete(c.id);
      atualizarBarraLote();
    });
    tdSel.appendChild(chk);

    const tdNome = document.createElement('td');
    tdNome.className = 'nome';
    tdNome.appendChild(destacar(c.name, termo));

    const tdSt = document.createElement('td');
    tdSt.className = c.status ? 'status-on' : 'status-off';
    tdSt.textContent = c.status ? 'Ativo' : 'Inativo';

    const tdUso = document.createElement('td');
    tdUso.className = 'num';
    tdUso.title = 'Registros na lista de produtos com este nome';
    tdUso.textContent = catUsoCarregado ? String(catUso.get(chaveNome(c.name)) || 0) : '…';

    const tdAcoes = document.createElement('td');
    const box = document.createElement('div');
    box.className = 'row-actions';
    const ed = document.createElement('button');
    ed.type = 'button';
    ed.className = 'btn-edit';
    ed.textContent = 'Editar';
    ed.addEventListener('click', () => editarCatalogo(c));
    const tg = document.createElement('button');
    tg.type = 'button';
    tg.className = c.status ? 'btn-toggle-off' : 'btn-toggle-on';
    tg.textContent = c.status ? 'Inativar' : 'Ativar';
    tg.disabled = !catalogoTemStatus;
    tg.addEventListener('click', () => alternarStatusCatalogo(c));
    box.append(ed, tg);
    tdAcoes.appendChild(box);

    tr.append(tdSel, tdNome, tdSt, tdUso, tdAcoes);
    body.appendChild(tr);
  }
  atualizarSetasCatalogo();
  const usoIndisp =
    ($('catUsoFiltro').value || $('catOrdem').value.startsWith('uso')) && !catUsoCarregado
      ? ' (contagem de uso indisponível)'
      : '';
  $('catCount').textContent = `${lista.length} de ${catTodos.length} produto(s)${usoIndisp}`;
  atualizarBarraLote();
}

// Ativa/inativa varios itens do catalogo de uma vez (com confirmacao).
async function alterarStatusEmLote(ativo) {
  if (!catalogoTemStatus) return;
  catMessage('', '');
  const verbo = ativo ? 'Ativar' : 'Inativar';
  const alvos = catTodos.filter((c) => catSelecionados.has(c.id) && c.status !== ativo);
  if (!alvos.length) {
    return catMessage(`Nenhum dos itens selecionados precisa ser ${ativo ? 'ativado' : 'inativado'}.`, 'error');
  }
  const emUso = catUsoCarregado ? alvos.filter((c) => (catUso.get(chaveNome(c.name)) || 0) > 0).length : 0;
  const aviso = emUso ? `\n\n${emUso} deles estão em uso por produtos (os produtos não são alterados).` : '';
  if (!confirm(`${verbo} ${alvos.length} item(ns) do catálogo?${aviso}`)) return;

  const botoes = ['catLoteInativar', 'catLoteAtivar', 'catLoteExcluir', 'catLoteLimpar'].map($);
  botoes.forEach((b) => (b.disabled = true));
  try {
    const ids = alvos.map((c) => c.id);
    for (let i = 0; i < ids.length; i += 100) {
      const parte = ids.slice(i, i + 100);
      const { data, error } = await supabase.from(TB_CATALOG).update({ status: ativo }).in('id', parte).select('id');
      if (error) throw error;
      if (!data || data.length !== parte.length) {
        throw new Error('o Supabase não aplicou a alteração em todos os itens (falta a política de UPDATE; rode sql/catalogo.sql)');
      }
    }
    alvos.forEach((c) => (c.status = ativo));
    catSelecionados.clear();
    atualizarCatalogoAtivos();
    renderCatalogo();
    catMessage(`${alvos.length} item(ns) ${ativo ? 'ativado(s)' : 'inativado(s)'}.`, 'success');
  } catch (err) {
    console.error(err);
    await carregarCatalogo(); // ressincroniza: parte do lote pode ter sido aplicada
    catMessage(`Erro no lote: ${err.message}. A lista foi recarregada; confira o status dos itens.`, 'error');
  }
}

// Exclui do catalogo os itens INATIVOS selecionados (com confirmacao). Os produtos nao sao alterados.
async function excluirEmLote() {
  catMessage('', '');
  const marcados = catTodos.filter((c) => catSelecionados.has(c.id));
  const alvos = marcados.filter((c) => !c.status);
  const ignorados = marcados.length - alvos.length;
  if (!alvos.length) {
    return catMessage('Só itens inativos podem ser excluídos. Inative os itens antes de excluí-los.', 'error');
  }
  const emUso = catUsoCarregado ? alvos.filter((c) => (catUso.get(chaveNome(c.name)) || 0) > 0).length : 0;
  const avisos =
    (ignorados ? `\n\n${ignorados} item(ns) ativo(s) selecionado(s) serão ignorados.` : '') +
    (emUso
      ? `\n\n${emUso} deles ainda estão em uso por produtos (os produtos não são apagados nem alterados).`
      : '') +
    '\n\nEsta ação não pode ser desfeita.';
  if (!confirm(`Excluir ${alvos.length} item(ns) inativo(s) do catálogo?${avisos}`)) return;

  const botoes = ['catLoteInativar', 'catLoteAtivar', 'catLoteExcluir', 'catLoteLimpar'].map($);
  botoes.forEach((b) => (b.disabled = true));
  try {
    const ids = alvos.map((c) => c.id);
    for (let i = 0; i < ids.length; i += 100) {
      const parte = ids.slice(i, i + 100);
      const { data, error } = await supabase.from(TB_CATALOG).delete().in('id', parte).select('id');
      if (error) throw error;
      if (!data || data.length !== parte.length) {
        throw new Error('o Supabase não excluiu todos os itens (falta a política de DELETE; rode sql/catalogo.sql)');
      }
    }
    const excluidos = new Set(ids);
    catTodos = catTodos.filter((c) => !excluidos.has(c.id));
    catSelecionados.clear();
    if (excluidos.has(catEditandoId)) resetarFormCatalogo();
    atualizarCatalogoAtivos();
    renderCatalogo();
    catMessage(`${alvos.length} item(ns) excluído(s) do catálogo.`, 'success');
  } catch (err) {
    console.error(err);
    await carregarCatalogo(); // ressincroniza: parte do lote pode ter sido excluida
    catMessage(`Erro ao excluir: ${err.message}. A lista foi recarregada; confira os itens.`, 'error');
  }
}

function resetarFormCatalogo() {
  catEditandoId = null;
  catNomeInput.value = '';
  catAtivoInput.checked = true;
  atualizarRotuloCatAtivo();
  $('catFormTitle').textContent = 'Novo Produto';
  $('catSalvar').textContent = 'Salvar';
  $('catCancelar').style.display = 'none';
  renderCatalogo();
}

function editarCatalogo(c) {
  catEditandoId = c.id;
  catNomeInput.value = c.name;
  catAtivoInput.checked = c.status;
  atualizarRotuloCatAtivo();
  $('catFormTitle').textContent = 'Editar Produto';
  $('catSalvar').textContent = 'Atualizar';
  $('catCancelar').style.display = '';
  catMessage('', '');
  renderCatalogo();
  catNomeInput.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function atualizarItemCatalogo(id, campos) {
  const { data, error } = await supabase.from(TB_CATALOG).update(campos).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length !== 1) {
    throw new Error('o Supabase não aplicou a alteração (falta a política de UPDATE; rode sql/catalogo.sql)');
  }
}

// Renomeia, em tb_products, todos os registros com o nome antigo. Retorna quantos foram alterados.
async function renomearProdutos(antigo, novo) {
  const rows = await fetchAll(() => supabase.from(TB_PRODUCTS).select('id,name').order('id'));
  const ids = rows.filter((r) => chaveNome(r.name) === chaveNome(antigo)).map((r) => r.id);
  for (let i = 0; i < ids.length; i += 100) {
    const parte = ids.slice(i, i + 100);
    const { data, error } = await supabase.from(TB_PRODUCTS).update({ name: novo }).in('id', parte).select('id');
    if (error) throw error;
    if (!data || data.length !== parte.length) {
      throw new Error('nem todos os produtos puderam ser atualizados (verifique as permissões da tabela)');
    }
  }
  return ids.length;
}

function moverUso(antigo, novo, qtd) {
  const ka = chaveNome(antigo);
  const kn = chaveNome(novo);
  if (ka === kn) return;
  catUso.delete(ka);
  catUso.set(kn, (catUso.get(kn) || 0) + qtd);
}

$('catCancelar').addEventListener('click', () => {
  catMessage('', '');
  resetarFormCatalogo();
});

$('catForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  catMessage('', '');
  if (!catalogoOk) return catMessage('O catálogo ainda não existe no Supabase (rode sql/catalogo.sql).', 'error');

  const nome = catNomeInput.value.trim();
  const ativo = catAtivoInput.checked;
  const atual = catEditandoId !== null ? catTodos.find((c) => c.id === catEditandoId) : null;
  if (!nome) return catMessage('Informe o nome do produto.', 'error');
  if (!catalogoTemStatus && !ativo) {
    return catMessage('Para inativar é preciso criar a coluna status (rode sql/catalogo.sql).', 'error');
  }
  const mudouNome = !atual || norm(nome) !== norm(atual.name);
  if (mudouNome && catTodos.some((c) => norm(c.name) === norm(nome) && c.id !== catEditandoId)) {
    return catMessage(`Já existe "${nome}" no catálogo.`, 'error');
  }

  const btn = $('catSalvar');
  btn.disabled = true;
  try {
    if (atual) {
      let renomeados = 0;
      if (atual.name !== nome) {
        // Produtos primeiro: se falhar no meio, repetir a edicao completa o restante.
        renomeados = await renomearProdutos(atual.name, nome);
        moverUso(atual.name, nome, renomeados);
        listaCarregada = false;
      }
      await atualizarItemCatalogo(atual.id, { name: nome, ...(catalogoTemStatus ? { status: ativo } : {}) });
      atual.name = nome;
      atual.status = ativo;
      catMessage(
        `"${nome}" atualizado.` + (renomeados ? ` ${renomeados} registro(s) renomeado(s) na lista de produtos.` : ''),
        'success'
      );
    } else {
      const novo = { id: gerarId(), name: nome, ...(catalogoTemStatus ? { status: ativo } : {}) };
      const { error } = await supabase.from(TB_CATALOG).insert([novo]);
      if (error) throw error;
      catTodos.push({ id: novo.id, name: nome, status: ativo });
      catMessage(`"${nome}" adicionado ao catálogo.`, 'success');
    }
    atualizarCatalogoAtivos();
    const msg = catMsg.textContent;
    resetarFormCatalogo();
    catMessage(msg, 'success');
  } catch (err) {
    console.error(err);
    catMessage('Erro ao salvar: ' + err.message, 'error');
  } finally {
    btn.disabled = !catalogoOk;
  }
});

async function alternarStatusCatalogo(c) {
  if (!catalogoTemStatus) return;
  catMessage('', '');
  try {
    await atualizarItemCatalogo(c.id, { status: !c.status });
    c.status = !c.status;
    atualizarCatalogoAtivos();
    renderCatalogo();
    catMessage(`"${c.name}" ${c.status ? 'ativado' : 'inativado'}.`, 'success');
  } catch (err) {
    console.error(err);
    catMessage('Erro ao alterar status: ' + err.message, 'error');
  }
}

const refiltrarCatalogo = () => {
  pgCat.pag = 0;
  renderCatalogo();
};
$('catBusca').addEventListener('input', refiltrarCatalogo);
$('catFiltro').addEventListener('change', refiltrarCatalogo);
$('catUsoFiltro').addEventListener('change', refiltrarCatalogo);
$('catOrdem').addEventListener('change', refiltrarCatalogo);
// Clicar no cabecalho alterna a direcao (ou escolhe o campo, comecando do menor/A-Z).
document.querySelectorAll('#panel-catalogo thead th[data-csort]').forEach((th) =>
  th.addEventListener('click', () => {
    const [campo, dir] = $('catOrdem').value.split('-');
    $('catOrdem').value = th.dataset.csort + '-' + (campo === th.dataset.csort && dir === 'asc' ? 'desc' : 'asc');
    refiltrarCatalogo();
  })
);
$('catSelTodos').addEventListener('change', () => {
  if ($('catSelTodos').checked) catFiltradosAtuais.forEach((c) => catSelecionados.add(c.id));
  else catFiltradosAtuais.forEach((c) => catSelecionados.delete(c.id));
  renderCatalogo();
});
$('catLoteInativar').addEventListener('click', () => alterarStatusEmLote(false));
$('catLoteAtivar').addEventListener('click', () => alterarStatusEmLote(true));
$('catLoteExcluir').addEventListener('click', excluirEmLote);
$('catLoteLimpar').addEventListener('click', () => {
  catSelecionados.clear();
  renderCatalogo();
});

// ===================== Lista =====================
let produtos = [];
let listaCarregada = false;
let sortField = 'validade';
let sortAsc = true;

async function carregarLista() {
  if (listaCarregada) return renderLista();
  $('listBody').innerHTML = '<tr><td colspan="4" class="empty">Carregando...</td></tr>';
  try {
    const ativos = new Set(locais.map((l) => String(l.id)));
    const rows = await fetchAll(() =>
      supabase.from(TB_PRODUCTS).select(`*, ${TB_LOCATION}(name)`).order('id')
    );
    // Mesma regra da tela Produtos do app: so ativos, de locais ativos.
    produtos = rows
      .filter((r) => ativos.has(String(r.id_location)))
      .filter((r) => r.situation !== 'Vendido' && r.situation !== 'Vencido')
      .map((r) => ({
        id: r.id,
        localId: String(r.id_location),
        local: (r[TB_LOCATION] && r[TB_LOCATION].name) || '',
        qtd: Number(r.amount) || 0,
        produto: r.name || '',
        validade: r.exp_date ? r.exp_date.split('T')[0] : '',
      }));
    listaCarregada = true;
    renderLista();
  } catch (err) {
    console.error(err);
    $('listBody').innerHTML = '';
    const td = document.createElement('td');
    td.colSpan = 4;
    td.className = 'empty';
    td.textContent = 'Erro ao carregar produtos: ' + err.message;
    const tr = document.createElement('tr');
    tr.appendChild(td);
    $('listBody').appendChild(tr);
  }
}

function filtrarLista() {
  const loc = $('fLocal').value;
  const busca = norm($('fBusca').value);
  const de = $('fDe').value;
  const ate = $('fAte').value;
  return produtos.filter((p) => {
    if (loc && p.localId !== loc) return false;
    if (busca && !norm(p.produto).includes(busca)) return false;
    if (de && (!p.validade || p.validade < de)) return false;
    if (ate && (!p.validade || p.validade > ate)) return false;
    return true;
  });
}

function renderLista() {
  const lista = filtrarLista().sort((a, b) => {
    const va = a[sortField];
    const vb = b[sortField];
    const c = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR');
    return sortAsc ? c : -c;
  });

  const body = $('listBody');
  body.innerHTML = '';
  if (lista.length === 0) {
    body.innerHTML = '<tr><td colspan="4" class="empty">Nenhum produto encontrado.</td></tr>';
  }
  for (const p of paginar(lista, pgLista)) {
    const tr = document.createElement('tr');
    tr.className = 'clickable';
    tr.title = 'Clique para editar';
    tr.addEventListener('click', () => abrirEdicao(p));
    const cols = [p.local, String(p.qtd), p.produto, dataParaTela(p.validade)];
    cols.forEach((txt, i) => {
      const td = document.createElement('td');
      td.textContent = txt;
      if (i === 1) td.className = 'num';
      tr.appendChild(td);
    });
    body.appendChild(tr);
  }
  $('listCount').textContent = `${lista.length} item(ns)`;
  $('listTotal').textContent = lista.reduce((s, p) => s + p.qtd, 0);

  document.querySelectorAll('#panel-lista thead th[data-sort]').forEach((th) => {
    const base = th.textContent.replace(/ [▲▼]$/, '');
    th.textContent = base + (th.dataset.sort === sortField ? (sortAsc ? ' ▲' : ' ▼') : '');
  });
}

const pgLista = novoPaginador('listPager', () => renderLista());

document.querySelectorAll('#panel-lista thead th[data-sort]').forEach((th) =>
  th.addEventListener('click', () => {
    if (sortField === th.dataset.sort) sortAsc = !sortAsc;
    else {
      sortField = th.dataset.sort;
      sortAsc = true;
    }
    pgLista.pag = 0;
    renderLista();
  })
);
['fLocal', 'fBusca', 'fDe', 'fAte'].forEach((id) => {
  const refiltrar = () => {
    pgLista.pag = 0;
    renderLista();
  };
  $(id).addEventListener('input', refiltrar);
  $(id).addEventListener('change', refiltrar);
});
$('fLimpar').addEventListener('click', () => {
  ['fLocal', 'fBusca', 'fDe', 'fAte'].forEach((id) => ($(id).value = ''));
  pgLista.pag = 0;
  renderLista();
});

// ===================== Edicao de produto (modal) =====================
let editando = null; // item de `produtos` em edicao
const modalEl = $('editModal');
const edNome = $('edNome');
const edValidade = $('edValidade');
const edQtd = $('edQtd');
const edMsg = $('edMessage');
let edItem = null; // item do catalogo escolhido na busca (guarda o id)
const edAuto = criarAutocomplete(edNome, $('edSugestoes'), (item) => {
  edItem = item;
  edValidade.focus();
});
// Se o texto deixar de ser o do item escolhido, a escolha e descartada.
edNome.addEventListener('input', () => {
  if (edItem && edNome.value !== edItem.name) edItem = null;
});
aplicarMascaraData(edValidade);

function edMessage(text) {
  edMsg.textContent = text;
  edMsg.className = text ? 'message error' : 'message';
}

function listMessage(text) {
  const el = $('listMessage');
  el.textContent = text;
  el.className = text ? 'message success' : 'message';
}

function abrirEdicao(p) {
  editando = p;
  edItem = null;
  edMessage('');
  $('edLocal').textContent = `Local: ${p.local}`;
  edNome.value = p.produto;
  edValidade.value = dataParaTela(p.validade);
  edQtd.value = String(p.qtd);
  $('edHint').textContent = catalogoOk
    ? 'Verde = ativo, vermelho = inativo (é reativado ao salvar). Escolher uma sugestão usa a grafia do catálogo; digitar outra grafia do mesmo nome troca o catálogo (com confirmação); nome novo é adicionado.'
    : 'Catálogo indisponível: o nome pode ser digitado livremente.';
  modalEl.style.display = 'flex';
  edNome.focus();
  edNome.select();
}

function fecharEdicao() {
  edAuto.fechar();
  modalEl.style.display = 'none';
  editando = null;
  edItem = null;
}

$('edCancelar').addEventListener('click', fecharEdicao);
modalEl.addEventListener('mousedown', (e) => {
  if (e.target === modalEl) fecharEdicao();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalEl.style.display !== 'none') fecharEdicao();
});

// Item do catalogo que o texto digitado representa (ignora caixa, acento e espacos):
// 1) o escolhido na busca (por id); 2) grafia identica; 3) mesmo texto ignorando caixa; 4) unico equivalente.
function acharAlvoCatalogo(nome) {
  if (!catalogoOk) return null;
  if (edItem && edItem.id != null && edItem.name === nome) {
    const escolhido = catTodos.find((c) => c.id === edItem.id);
    if (escolhido) return escolhido;
  }
  const iguais = catTodos.filter((c) => norm(c.name) === norm(nome));
  return (
    iguais.find((c) => c.name === nome) ||
    iguais.find((c) => chaveNome(c.name) === chaveNome(nome)) ||
    (iguais.length === 1 ? iguais[0] : null)
  );
}

// Troca a grafia de um item do catalogo e de todos os produtos que usam o nome antigo.
// Nunca lanca erro (o produto editado ja foi salvo antes).
async function corrigirNomeNoCatalogo(item, novo) {
  const antigo = item.name;
  const eraInativo = !item.status;
  try {
    const renomeados = await renomearProdutos(antigo, novo);
    await atualizarItemCatalogo(item.id, { name: novo, ...(catalogoTemStatus ? { status: true } : {}) });
    item.name = novo;
    item.status = true;
    for (const x of produtos) if (chaveNome(x.produto) === chaveNome(antigo)) x.produto = novo;
    catUsoCarregado = false;
    atualizarCatalogoAtivos();
    renderCatalogo();
    return { antigo, renomeados, reativado: eraInativo && catalogoTemStatus };
  } catch (err) {
    console.warn('Nao foi possivel corrigir o catalogo:', err.message);
    return { erro: err.message };
  }
}

// Garante que o nome exista e esteja ATIVO no catalogo: cria se faltar e, com {reativar:true},
// reativa um item inativo. Nunca lanca erro (o produto ja foi salvo antes).
async function garantirNoCatalogo(nome, { reativar = true } = {}) {
  if (!catalogoOk) return { criado: false, reativado: false };
  const alvo = acharAlvoCatalogo(nome);
  if (alvo) {
    if (alvo.status || !reativar || !catalogoTemStatus) return { criado: false, reativado: false };
    try {
      await atualizarItemCatalogo(alvo.id, { status: true });
      alvo.status = true;
      atualizarCatalogoAtivos();
      renderCatalogo();
      return { criado: false, reativado: true };
    } catch (err) {
      console.warn('Nao foi possivel reativar no catalogo:', err.message);
      return { criado: false, reativado: false, erro: err.message };
    }
  }
  try {
    const novo = { id: gerarId(), name: nome };
    await gravarEmLotes(TB_CATALOG, [novo], 'insert');
    catTodos.push({ ...novo, status: true });
    atualizarCatalogoAtivos();
    renderCatalogo();
    return { criado: true, reativado: false };
  } catch (err) {
    console.warn('Nao foi possivel adicionar ao catalogo:', err.message);
    return { criado: false, reativado: false, erro: err.message };
  }
}

// Texto da mensagem de sucesso conforme o que aconteceu no catalogo.
function textoCatalogo(r) {
  return (
    (r.criado ? ' Adicionado ao catálogo.' : '') +
    (r.reativado ? ' Item reativado no catálogo.' : '') +
    (r.erro ? ` Aviso: não foi possível atualizar o catálogo (${r.erro}).` : '')
  );
}

$('editForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!editando) return;
  edMessage('');
  const p = editando;
  const digitado = edNome.value.trim();
  const validade = edValidade.value.trim();
  const qtd = Number(edQtd.value);

  if (!digitado) return edMessage('Nome do produto é obrigatório.');
  if (!validade) return edMessage('Data de validade é obrigatória.');
  if (!validarData(validade)) return edMessage('Data de validade inválida. Use DD/MM/AAAA.');
  if (edQtd.value.trim() === '' || !Number.isInteger(qtd) || qtd < 0) return edMessage('Quantidade inválida.');

  // Qual item do catalogo o texto representa? (o escolhido na busca, por id, ou o equivalente)
  const alvo = acharAlvoCatalogo(digitado);
  const inalterado = digitado === p.produto;
  let nomeFinal = digitado;
  let corrigir = null; // item do catalogo cuja grafia sera sobrescrita
  const escolhido = !!(alvo && edItem && edItem.id === alvo.id);
  if (alvo) {
    if (alvo.name === digitado || escolhido) nomeFinal = alvo.name;
    else if (!inalterado) corrigir = alvo;
  }
  if (
    corrigir &&
    !confirm(
      `O catálogo já tem "${corrigir.name}".\n\n` +
        `Trocar a grafia para "${digitado}" no catálogo e em todos os produtos com esse nome?\n\n` +
        'OK = trocar   |   Cancelar = voltar (escolha a sugestão para usar a grafia do catálogo)'
    )
  ) {
    return;
  }

  const btn = $('edSalvar');
  btn.disabled = true;
  try {
    const { data, error } = await supabase
      .from(TB_PRODUCTS)
      .update({ name: nomeFinal, amount: qtd, exp_date: dataParaSupabase(validade) })
      .eq('id', p.id)
      .select('id');
    if (error) throw error;
    if (!data || data.length !== 1) {
      throw new Error('o Supabase não aplicou a alteração (verifique as permissões da tabela)');
    }
    if (nomeFinal !== p.produto) catUsoCarregado = false;
    p.produto = nomeFinal;
    p.qtd = qtd;
    p.validade = dataParaSupabase(validade);

    // Depois de salvar o produto, acerta o catalogo (falha aqui nao desfaz o produto).
    let extra = '';
    if (corrigir) {
      const c = await corrigirNomeNoCatalogo(corrigir, nomeFinal);
      extra = c.erro
        ? ` Aviso: não foi possível corrigir o catálogo (${c.erro}).`
        : ` Catálogo corrigido: "${c.antigo}" → "${nomeFinal}"` +
          (c.renomeados ? ` (${c.renomeados} outro(s) produto(s) renomeado(s))` : '') +
          '.' +
          (c.reativado ? ' Item reativado no catálogo.' : '');
    } else {
      // Reativa um item inativo quando o usuario o escolheu ou alterou o nome (nao ao editar so qtd/validade).
      extra = textoCatalogo(await garantirNoCatalogo(nomeFinal, { reativar: !inalterado || escolhido }));
    }
    fecharEdicao();
    renderLista();
    listMessage(`"${nomeFinal}" atualizado.` + extra);
  } catch (err) {
    console.error(err);
    edMessage('Erro ao salvar: ' + err.message);
  } finally {
    btn.disabled = false;
  }
});

// ===================== Importacao de planilha =====================
let impRows = [];
let impImportado = false;
const impMsg = $('impMessage');

function impMessage(text, type) {
  impMsg.textContent = text;
  impMsg.className = text ? 'message ' + (type === 'success' ? 'success' : 'error') : 'message';
}

function renderPreviewImportacao() {
  $('impPreview').style.display = impRows.length ? 'block' : 'none';
  $('impTitulo').textContent = `Pré-visualização (${impRows.length} itens)`;
  $('impConfirmar').style.display = impImportado ? 'none' : '';
  $('impNova').style.display = impImportado ? '' : 'none';
  const body = $('impBody');
  body.innerHTML = '';
  impRows.forEach((r, i) => {
    const tr = document.createElement('tr');
    [String(i + 1), r.predio, String(r.quantidade), r.produto, r.vencimento].forEach((txt, c) => {
      const td = document.createElement('td');
      td.textContent = txt;
      if (c === 2) td.className = 'num';
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });
}

function resetarImportacao() {
  impRows = [];
  impImportado = false;
  $('impArquivo').value = '';
  impMessage('', '');
  renderPreviewImportacao();
}

$('impEscolher').addEventListener('click', () => $('impArquivo').click());
$('impNova').addEventListener('click', resetarImportacao);

$('impArquivo').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  impMessage('', '');
  impImportado = false;
  try {
    if (!window.XLSX) throw new Error('biblioteca de leitura de Excel nao carregou (verifique a internet)');
    const buf = await file.arrayBuffer();
    const { erro, rows } = ImportCore.parsePlanilha(window.XLSX, buf);
    if (erro) {
      impRows = [];
      renderPreviewImportacao();
      return impMessage(erro, 'error');
    }
    impRows = rows;
    renderPreviewImportacao();
    if (!rows.length) impMessage('Nenhuma linha válida encontrada na planilha.', 'error');
  } catch (err) {
    console.error(err);
    impRows = [];
    renderPreviewImportacao();
    impMessage('Erro ao ler o arquivo: ' + err.message, 'error');
  }
});

async function gravarEmLotes(tabela, linhas, modo) {
  const tam = 500;
  for (let i = 0; i < linhas.length; i += tam) {
    const parte = linhas.slice(i, i + tam);
    const q = modo === 'upsert' ? supabase.from(tabela).upsert(parte) : supabase.from(tabela).insert(parte);
    const { error } = await q;
    if (error) throw error;
  }
}

$('impConfirmar').addEventListener('click', async () => {
  if (!impRows.length) return impMessage('Nenhum dado para importar.', 'error');

  const invalidas = ImportCore.validarDatas(impRows);
  if (invalidas.length) {
    const ex = invalidas.slice(0, 5).map((r) => `linha ${r.linha}: "${r.vencimento}"`).join('; ');
    return impMessage(
      `${invalidas.length} linha(s) com vencimento inválido, nada foi importado. Corrija a planilha e tente de novo (${ex}${invalidas.length > 5 ? '; ...' : ''}).`,
      'error'
    );
  }

  const btn = $('impConfirmar');
  btn.disabled = true;
  btn.textContent = 'Importando...';
  impMessage('', '');
  let etapa = 'lendo dados existentes';
  try {
    const { data: locs, error: lErr } = await supabase.from(TB_LOCATION).select('*');
    if (lErr) throw lErr;
    const existentes = await fetchAll(() =>
      supabase.from(TB_PRODUCTS).select('id,name,amount,exp_date,situation,status,id_location').order('id')
    );

    const plano = ImportCore.planejar(impRows, locs || [], existentes, gerarId);

    etapa = 'criando locais';
    if (plano.novosLocais.length) await gravarEmLotes(TB_LOCATION, plano.novosLocais, 'insert');
    etapa = 'inserindo produtos novos';
    if (plano.novosProdutos.length) await gravarEmLotes(TB_PRODUCTS, plano.novosProdutos, 'insert');
    etapa = 'somando quantidades de produtos existentes';
    if (plano.atualizados.length) await gravarEmLotes(TB_PRODUCTS, plano.atualizados, 'upsert');

    await registrarVariosNoCatalogo(plano.novosProdutos.map((p) => p.name));

    impImportado = true;
    renderPreviewImportacao();
    impMessage(
      `${impRows.length} produto(s) importado(s) com sucesso! ` +
        `(${plano.novosProdutos.length} novo(s), ${plano.somados} somado(s) a existentes, ` +
        `${plano.novosLocais.length} local(is) criado(s))`,
      'success'
    );
    listaCarregada = false;
    catUsoCarregado = false;
    await carregarLocais();
  } catch (err) {
    console.error(err);
    impMessage(
      `Erro ao importar (${etapa}): ${err.message}. A importação pode ter sido gravada parcialmente; ` +
        'confira a Lista de produtos antes de importar de novo para não somar em duplicidade.',
      'error'
    );
  } finally {
    btn.disabled = false;
    btn.textContent = 'Confirmar Importação';
  }
});

// ===================== Inicializacao =====================
aplicarMascaraData(validadeInput);
carregarLocais();
carregarCatalogo();
