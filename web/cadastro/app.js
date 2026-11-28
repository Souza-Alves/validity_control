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

// ===================== Abas =====================
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.panel').forEach((p) =>
      p.classList.toggle('active', p.id === 'panel-' + btn.dataset.tab)
    );
    if (btn.dataset.tab === 'lista') carregarLista();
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
let catalogo = []; // nomes
let catalogoOk = false; // true quando a tabela tb_catalog existe

async function carregarCatalogo() {
  try {
    const rows = await fetchAll(() => supabase.from(TB_CATALOG).select('name').order('name'));
    catalogo = rows.map((r) => r.name).filter(Boolean);
    catalogoOk = true;
    catalogHint.textContent = `${catalogo.length} produto(s) no catálogo.`;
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
      catalogo = [...vistos.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
      catalogHint.textContent =
        'Catálogo não criado: sugestões vêm dos produtos já cadastrados (rode sql/catalogo.sql).';
    } catch (e) {
      catalogo = [];
    }
  }
}

let sugestoes = [];
let sugIdx = -1;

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

function renderSugestoes() {
  const termo = norm(produtoInput.value);
  sugestoes = [];
  sugIdx = -1;
  if (termo) {
    const comeca = [];
    const contem = [];
    for (const n of catalogo) {
      const p = norm(n).indexOf(termo);
      if (p === 0) comeca.push(n);
      else if (p > 0) contem.push(n);
    }
    sugestoes = [...comeca, ...contem].slice(0, 8);
  }
  sugestoesEl.innerHTML = '';
  sugestoes.forEach((nome, i) => {
    const li = document.createElement('li');
    li.appendChild(destacar(nome, termo));
    li.addEventListener('mousedown', (e) => {
      e.preventDefault();
      escolherSugestao(i);
    });
    sugestoesEl.appendChild(li);
  });
  sugestoesEl.style.display = sugestoes.length ? 'block' : 'none';
}

function marcarAtiva() {
  [...sugestoesEl.children].forEach((li, i) => li.classList.toggle('active', i === sugIdx));
  const ativo = sugestoesEl.children[sugIdx];
  if (ativo) ativo.scrollIntoView({ block: 'nearest' });
}

function escolherSugestao(i) {
  produtoInput.value = sugestoes[i];
  sugestoesEl.style.display = 'none';
  $('quantidade').focus();
}

produtoInput.addEventListener('input', renderSugestoes);
produtoInput.addEventListener('focus', renderSugestoes);
produtoInput.addEventListener('blur', () => setTimeout(() => (sugestoesEl.style.display = 'none'), 120));
produtoInput.addEventListener('keydown', (e) => {
  if (!sugestoes.length || sugestoesEl.style.display === 'none') return;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    sugIdx = (sugIdx + 1) % sugestoes.length;
    marcarAtiva();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    sugIdx = (sugIdx - 1 + sugestoes.length) % sugestoes.length;
    marcarAtiva();
  } else if (e.key === 'Enter' && sugIdx >= 0) {
    e.preventDefault();
    escolherSugestao(sugIdx);
  } else if (e.key === 'Escape') {
    sugestoesEl.style.display = 'none';
  }
});

async function registrarNoCatalogo(nome) {
  if (!catalogoOk) return;
  if (catalogo.some((n) => norm(n) === norm(nome))) return;
  const { error } = await supabase.from(TB_CATALOG).insert([{ id: gerarId(), name: nome }]);
  if (error) {
    console.warn('Nao foi possivel registrar no catalogo:', error.message);
    return;
  }
  catalogo.push(nome);
  catalogo.sort((a, b) => a.localeCompare(b, 'pt-BR'));
  catalogHint.textContent = `${catalogo.length} produto(s) no catálogo.`;
}

// Registra varios nomes de uma vez (ignora os que ja existem no catalogo).
async function registrarVariosNoCatalogo(nomes) {
  if (!catalogoOk) return;
  const conhecidos = new Set(catalogo.map(norm));
  const novos = [];
  for (const n of nomes) {
    const k = norm(n);
    if (k && !conhecidos.has(k)) {
      conhecidos.add(k);
      novos.push(n);
    }
  }
  if (!novos.length) return;
  try {
    await gravarEmLotes(TB_CATALOG, novos.map((name) => ({ id: gerarId(), name })), 'insert');
    catalogo.push(...novos);
    catalogo.sort((a, b) => a.localeCompare(b, 'pt-BR'));
    catalogHint.textContent = `${catalogo.length} produto(s) no catálogo.`;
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

    await registrarNoCatalogo(nome);
    showMessage(`Produto "${nome}" cadastrado com sucesso em ${localNome}.`, 'success');
    const manterLocal = localSelect.value;
    $('productForm').reset();
    localSelect.value = manterLocal;
    produtoInput.focus();
    listaCarregada = false;
  } catch (err) {
    console.error(err);
    showMessage('Erro ao cadastrar produto: ' + err.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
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
  for (const p of lista) {
    const tr = document.createElement('tr');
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

  document.querySelectorAll('thead th').forEach((th) => {
    const base = th.textContent.replace(/ [▲▼]$/, '');
    th.textContent = base + (th.dataset.sort === sortField ? (sortAsc ? ' ▲' : ' ▼') : '');
  });
}

document.querySelectorAll('thead th').forEach((th) =>
  th.addEventListener('click', () => {
    if (sortField === th.dataset.sort) sortAsc = !sortAsc;
    else {
      sortField = th.dataset.sort;
      sortAsc = true;
    }
    renderLista();
  })
);
['fLocal', 'fBusca', 'fDe', 'fAte'].forEach((id) => {
  $(id).addEventListener('input', renderLista);
  $(id).addEventListener('change', renderLista);
});
$('fLimpar').addEventListener('click', () => {
  ['fLocal', 'fBusca', 'fDe', 'fAte'].forEach((id) => ($(id).value = ''));
  renderLista();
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
