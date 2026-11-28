// Configuracao do Supabase - use as credenciais do projeto.
const SUPABASE_URL = 'https://snmbifulthaouoywugrb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubWJpZnVsdGhhb3VveXd1Z3JiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA2MTE4NTksImV4cCI6MjA5NjE4Nzg1OX0.2IRdjrtx_GKBgEgmOfeGXwgAdBXUJ1bmhIJQj_Fsir0';

// Tabelas (producao). Altere para *_dev se quiser testar em desenvolvimento.
const TB_LOCATION = 'tb_location';
const TB_PRODUCTS = 'tb_products';

const createClient = window.supabase?.createClient;
if (!createClient) {
  localSelect.innerHTML = '';
  const opt = document.createElement('option');
  opt.value = '';
  opt.textContent = 'Erro: biblioteca Supabase nao carregou';
  localSelect.appendChild(opt);
  throw new Error('window.supabase nao encontrado. Verifique a conexao com a internet ou o CDN.');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const localSelect = document.getElementById('local');
const productForm = document.getElementById('productForm');
const validadeInput = document.getElementById('validade');
const submitBtn = document.getElementById('submitBtn');
const messageEl = document.getElementById('message');

let locais = [];

function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = 'message ' + (type === 'success' ? 'success' : 'error');
}

function clearMessage() {
  messageEl.textContent = '';
  messageEl.className = 'message';
}

async function carregarLocais() {
  try {
    const { data, error } = await supabase
      .from(TB_LOCATION)
      .select('*')
      .eq('status', true)
      .order('name', { ascending: true });

    if (error) throw error;

    locais = data || [];
    localSelect.innerHTML = '';

    const defaultOpt = document.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'Selecione o local';
    localSelect.appendChild(defaultOpt);

    if (locais.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Nenhum local ativo encontrado';
      localSelect.appendChild(opt);
      return;
    }

    for (const l of locais) {
      const opt = document.createElement('option');
      opt.value = String(l.id);
      opt.textContent = l.name || `Local ${l.id}`;
      opt.dataset.nome = l.name || '';
      localSelect.appendChild(opt);
    }
  } catch (err) {
    console.error(err);
    localSelect.innerHTML = '';
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Erro ao carregar locais';
    localSelect.appendChild(opt);
    showMessage('Erro ao carregar locais: ' + err.message, 'error');
  }
}

function aplicarMascaraData(input) {
  input.addEventListener('input', (e) => {
    let valor = input.value.replace(/\D/g, '');
    if (valor.length > 8) valor = valor.slice(0, 8);
    let formatado = '';
    if (valor.length > 4) {
      formatado = `${valor.slice(0, 2)}/${valor.slice(2, 4)}/${valor.slice(4)}`;
    } else if (valor.length > 2) {
      formatado = `${valor.slice(0, 2)}/${valor.slice(2)}`;
    } else {
      formatado = valor;
    }
    input.value = formatado;
  });
}

function validarData(d) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(d)) return false;
  const [dia, mes, ano] = d.split('/').map(Number);
  const data = new Date(ano, mes - 1, dia);
  return (
    data.getFullYear() === ano &&
    data.getMonth() === mes - 1 &&
    data.getDate() === dia
  );
}

function dataParaSupabase(d) {
  const [dia, mes, ano] = d.split('/');
  return `${ano}-${mes}-${dia}`;
}

function gerarId() {
  return Date.now() * 1000 + Math.floor(Math.random() * 1000);
}

productForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessage();

  const localId = localSelect.value;
  const localNome = localSelect.options[localSelect.selectedIndex].dataset.nome || '';
  const nome = document.getElementById('produto').value.trim();
  const quantidade = parseInt(document.getElementById('quantidade').value, 10);
  const validade = validadeInput.value;

  if (!localId) {
    showMessage('Selecione um local.', 'error');
    return;
  }
  if (!nome) {
    showMessage('Informe o nome do produto.', 'error');
    return;
  }
  if (isNaN(quantidade) || quantidade < 0) {
    showMessage('Informe uma quantidade valida.', 'error');
    return;
  }
  if (!validarData(validade)) {
    showMessage('Data de validade invalida. Use DD/MM/AAAA.', 'error');
    return;
  }

  submitBtn.disabled = true;
  const originalText = submitBtn.textContent;
  submitBtn.innerHTML = '<span class="loading"></span> Salvando...';

  try {
    const registro = {
      id: gerarId(),
      id_location: parseInt(localId, 10),
      name: nome,
      amount: quantidade,
      exp_date: dataParaSupabase(validade),
      situation: '',
      status: '',
    };

    const { error } = await supabase.from(TB_PRODUCTS).insert([registro]);

    if (error) throw error;

    showMessage(
      `Produto "${nome}" cadastrado com sucesso em ${localNome}.`,
      'success'
    );
    productForm.reset();
    await carregarLocais();
  } catch (err) {
    console.error(err);
    showMessage('Erro ao cadastrar produto: ' + err.message, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
});

aplicarMascaraData(validadeInput);
carregarLocais();
