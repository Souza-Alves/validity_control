// Logica pura da importacao de planilha (sem DOM), espelhando
// lib/controllers/importar_controller.dart do app.
(function (root) {
  const pad2 = (n) => String(n).padStart(2, '0');

  const norm = (s) =>
    (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  function normalizeYear(y) {
    if (y.length <= 2) {
      const n = parseInt(y, 10) || 0;
      return String(n <= 30 ? 2000 + n : 1900 + n);
    }
    return y;
  }

  // Serial do Excel (dias desde 1899-12-30) -> DD/MM/AAAA.
  function serialParaData(n) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000);
    return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
  }

  // Converte o valor da celula de vencimento para DD/MM/AAAA.
  function parseDataExcel(cell) {
    if (cell === null || cell === undefined) return '';
    if (cell instanceof Date) {
      return `${pad2(cell.getDate())}/${pad2(cell.getMonth() + 1)}/${cell.getFullYear()}`;
    }
    if (typeof cell === 'number') return serialParaData(cell);
    const s = String(cell).trim();
    if (!s) return '';
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return serialParaData(Number(s));
    if (s.includes('/')) {
      const p = s.split('/');
      if (p.length === 3) return `${p[0].padStart(2, '0')}/${p[1].padStart(2, '0')}/${normalizeYear(p[2])}`;
    }
    if (s.includes('-')) {
      const p = s.split('-');
      if (p.length === 3) return `${p[2].padStart(2, '0')}/${p[1].padStart(2, '0')}/${normalizeYear(p[0])}`;
    }
    return s;
  }

  function parseQuantidade(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : 0;
    const n = parseInt(String(v == null ? '' : v).trim(), 10);
    return Number.isNaN(n) ? 0 : n;
  }

  const texto = (v) => (v === null || v === undefined ? '' : String(v)).trim();

  // Le o arquivo e devolve { erro, rows }. Colunas: predio, quantidade, produto, vencimento.
  function parsePlanilha(XLSX, arrayBuffer) {
    const wb = XLSX.read(arrayBuffer, { type: 'array' });
    if (!wb.SheetNames.length) return { erro: 'Nenhuma planilha encontrada no arquivo.', rows: [] };
    const ws = wb.Sheets[wb.SheetNames[0]];
    const linhas = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
    if (!linhas.length) return { erro: null, rows: [] };

    const header = linhas[0].map((c) => texto(c).toLowerCase());
    const iPredio = header.indexOf('predio');
    const iQtd = header.indexOf('quantidade');
    const iProd = header.indexOf('produto');
    const iVenc = header.indexOf('vencimento');
    if (iPredio < 0 || iQtd < 0 || iProd < 0 || iVenc < 0) {
      return { erro: 'Colunas obrigatorias nao encontradas.', rows: [] };
    }

    const rows = [];
    for (let i = 1; i < linhas.length; i++) {
      const r = linhas[i];
      const predio = texto(r[iPredio]);
      const produto = texto(r[iProd]);
      if (!predio || !produto) continue;
      rows.push({
        linha: i + 1,
        predio,
        quantidade: parseQuantidade(r[iQtd]),
        produto,
        vencimento: parseDataExcel(r[iVenc]),
      });
    }
    return { erro: null, rows };
  }

  // DD/MM/AAAA valido no calendario -> AAAA-MM-DD; senao null.
  function dataParaIso(d) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d || '');
    if (!m) return null;
    const dia = +m[1], mes = +m[2], ano = +m[3];
    const dt = new Date(Date.UTC(ano, mes - 1, dia));
    if (dt.getUTCFullYear() !== ano || dt.getUTCMonth() !== mes - 1 || dt.getUTCDate() !== dia) return null;
    return `${m[3]}-${m[2]}-${m[1]}`;
  }

  // Linhas com vencimento preenchido mas invalido (barra a importacao antes de gravar).
  function validarDatas(rows) {
    return rows.filter((r) => r.vencimento && !dataParaIso(r.vencimento));
  }

  // Monta o plano de gravacao SEM apagar nada: cria locais novos, soma quantidade
  // quando local + produto + validade ja existem e insere o restante.
  function planejar(rows, locais, produtos, gerarId) {
    const localMap = new Map();
    for (const l of locais) localMap.set(norm(l.name), l);

    const novosLocais = [];
    const chave = (localId, nome, iso) => `${localId}|${nome.toLowerCase().trim()}|${iso || ''}`;
    const porChave = new Map();
    const idsExistentes = new Set();
    for (const p of produtos) {
      idsExistentes.add(p.id);
      const iso = p.exp_date ? String(p.exp_date).split('T')[0] : '';
      porChave.set(chave(p.id_location, p.name || '', iso), p);
    }

    const atualizados = new Map();
    const novosProdutos = [];
    let somados = 0;

    for (const r of rows) {
      let local = localMap.get(norm(r.predio));
      if (!local) {
        local = { id: gerarId(), name: r.predio, status: true };
        novosLocais.push(local);
        localMap.set(norm(r.predio), local);
      }
      const iso = dataParaIso(r.vencimento);
      const k = chave(local.id, r.produto, iso);
      const achado = porChave.get(k);
      if (achado) {
        achado.amount = (Number(achado.amount) || 0) + r.quantidade;
        if (idsExistentes.has(achado.id)) atualizados.set(achado.id, achado);
        somados++;
      } else {
        const novo = {
          id: gerarId(),
          id_location: local.id,
          name: r.produto,
          amount: r.quantidade,
          exp_date: iso,
          situation: '',
          status: '',
        };
        porChave.set(k, novo);
        novosProdutos.push(novo);
      }
    }
    return { novosLocais, atualizados: [...atualizados.values()], novosProdutos, somados };
  }

  const api = { norm, parseDataExcel, parseQuantidade, parsePlanilha, dataParaIso, validarDatas, planejar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ImportCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
