import type { Page, Route } from "@playwright/test";

export const CAT_OUTROS = "00000000-0000-4000-8000-000000000001";
export const CAT_ALIMENTACAO = "00000000-0000-4000-8000-000000000002";
export const CAT_TRANSPORTE = "00000000-0000-4000-8000-000000000003";
export const CAT_DEBITO = "00000000-0000-4000-8000-000000000004";
export const CAT_CARTAO = "00000000-0000-4000-8000-000000000005";
export const CAT_SALARIO = "00000000-0000-4000-8000-000000000006";

export const mockUser = {
  id: "user-1",
  email: "teste@example.com",
  name: "Teste",
  avatarUrl: null,
  role: "user",
  settings: {} as Record<string, unknown>,
};

export const mockTransaction = {
  identificador: "tx-001",
  importId: "imp-1",
  data: "2026-06-01",
  valor: "-50.00",
  descricaoRaw: "Mercado",
  tipo: "Compra",
  detalhe: "Mercado Central",
  chaveNormalizada: "mercado central",
  categoriaId: CAT_OUTROS,
  categoryRuleId: null,
  regraAplicada: "heuristica",
  importadoEm: "2026-06-01T10:00:00.000Z",
  observacao: null,
};

export const mockPreviewItem = {
  identificador: "preview-tx-001",
  data: "2026-06-02",
  valor: "-25.50",
  descricaoRaw: "Compra no débito - PADARIA TESTE",
  tipo: "Compra no débito",
  detalhe: "PADARIA TESTE",
  chaveNormalizada: "padaria teste",
  categoriaSugerida: "ALIMENTAÇÃO",
  categoryRuleId: null,
  regraAplicada: "heuristica",
  jaExistente: false,
  sourceHashSha256: "mock-hash",
};

export const mockPreviewMetadata = {
  nomeArquivo: "NU_941505780_01JUN2026_07JUN2026.csv",
  hashSha256: "mock-hash",
  conta: "941505780",
  periodoInicio: "2026-06-01",
  periodoFim: "2026-06-07",
  totalLinhas: 1,
  jaImportadoEm: null as string | null,
};

export type MockCreditCardTransaction = {
  id: string;
  cardId: string;
  importId: string | null;
  data: string;
  valor: string;
  titulo: string;
  detalhe: string;
  parcela: string | null;
  tipo: string;
  chaveNormalizada: string;
  categoriaId: string;
  categoryRuleId: string | null;
  regraAplicada: string;
  importadoEm: string;
  observacao: string | null;
};

export const mockCreditCard = {
  id: "00000000-0000-4000-8000-0000000000c1",
  nome: "Nubank",
  fechamentoDia: null,
  vencimentoDia: null,
  limite: null,
  ativo: true,
};

export const mockCreditCardTransaction: MockCreditCardTransaction = {
  id: "00000000-0000-4000-8000-0000000000c2",
  cardId: mockCreditCard.id,
  importId: "imp-cc-1",
  data: "2026-12-09",
  valor: "-39.90",
  titulo: "Shopee *Agfarma",
  detalhe: "Shopee *Agfarma",
  parcela: null,
  tipo: "Compra",
  chaveNormalizada: "SHOPEE *AGFARMA",
  categoriaId: CAT_OUTROS,
  categoryRuleId: null,
  regraAplicada: "heuristica",
  importadoEm: "2026-12-09T10:00:00.000Z",
  observacao: null,
};

export const mockCreditCardPreviewItem = {
  chave: "cc-preview-001",
  data: "2026-12-09",
  valor: "-25.99",
  titulo: "Shopee *Shpstecnologia",
  detalhe: "Shopee *Shpstecnologia",
  parcela: null,
  tipo: "Compra",
  chaveNormalizada: "SHOPEE *SHPSTECNOLOGIA",
  categoriaSugerida: "OUTROS",
  categoryRuleId: null,
  regraAplicada: "fallback",
  jaExistente: false,
  sourceHashSha256: "mock-cc-hash",
};

export const mockCreditCardPreviewMetadata = {
  nomeArquivo: "Nubank_2026-12-17.csv",
  hashSha256: "mock-cc-hash",
  cartao: "Nubank",
  periodoInicio: "2026-12-01",
  periodoFim: "2026-12-09",
  totalLinhas: 1,
  jaImportadoEm: null as string | null,
};

type MockCategory = {
  id: string;
  code: string;
  descricao: string;
  ativa: boolean;
};

type MockRule = {
  id: string;
  categoriaId: string;
  tipoPadrao: "substring" | "regex";
  padrao: string;
  prioridade: number;
  ativa: boolean;
};

type MockBudgetItem = {
  id: string;
  descricao: string;
  categoriaId: string | null;
  diaVencimento: number | null;
  valorMensal: string;
  ativo: boolean;
  origem?: "assinaturas" | null;
  criadoEm: string;
};

type MockSubscription = {
  id: string;
  nome: string;
  valorMensal: string;
  criadoEm: string;
};

export type MockApiState = {
  authenticated: boolean;
  user: typeof mockUser;
  categories: MockCategory[];
  rules: MockRule[];
  budget: MockBudgetItem[];
  subscriptions: MockSubscription[];
  transactions: (typeof mockTransaction)[];
  creditCardTransactions: MockCreditCardTransaction[];
};

export function createMockApiState(): MockApiState {
  return {
    authenticated: true,
    user: structuredClone(mockUser),
    categories: [
      { id: CAT_OUTROS, code: "OUTROS", descricao: "Outros", ativa: true },
      { id: CAT_ALIMENTACAO, code: "ALIMENTAÇÃO", descricao: "Alimentação", ativa: true },
      { id: CAT_TRANSPORTE, code: "TRANSPORTE", descricao: "Transporte", ativa: true },
      { id: CAT_DEBITO, code: "DEBITO EM CONTA", descricao: "Débito automático", ativa: true },
      { id: CAT_CARTAO, code: "CARTAO DE CREDITO", descricao: "Cartão de Crédito", ativa: true },
      { id: CAT_SALARIO, code: "SALARIO", descricao: "Salário", ativa: true },
    ],
    rules: [],
    budget: [],
    subscriptions: [],
    transactions: [structuredClone(mockTransaction)],
    creditCardTransactions: [structuredClone(mockCreditCardTransaction)],
  };
}

function summarizePeriod(rows: (typeof mockTransaction)[]) {
  const totalEntradas = rows
    .filter((r) => Number(r.valor) > 0)
    .reduce((acc, r) => acc + Number(r.valor), 0);
  const totalSaidas = rows
    .filter((r) => Number(r.valor) < 0)
    .reduce((acc, r) => acc + Number(r.valor), 0);
  return {
    totalEntradas: totalEntradas.toFixed(2),
    totalSaidas: totalSaidas.toFixed(2),
    qtd: rows.length,
  };
}

function saldoAtual(rows: (typeof mockTransaction)[]) {
  return rows.reduce((acc, r) => acc + Number(r.valor), 0).toFixed(2);
}

function saldoVirtual(state: MockApiState) {
  const stored = (state.user.settings as { saldoBancoVirtual?: string })
    .saldoBancoVirtual;
  return stored != null ? Number(stored).toFixed(2) : saldoAtual(state.transactions);
}

function rebaseSaldoVirtual(state: MockApiState) {
  state.user.settings = {
    ...state.user.settings,
    saldoBancoVirtual: saldoAtual(state.transactions),
  };
}

function buildMockTransactionStats(state: MockApiState, year: number) {
  const countsByMonth: Partial<Record<number, number>> = {};
  for (const row of state.transactions) {
    const [rowYear, rowMonth] = row.data.split("-").map(Number);
    if (rowYear !== year) continue;
    countsByMonth[rowMonth] = (countsByMonth[rowMonth] ?? 0) + 1;
  }
  const months = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    return {
      month,
      mes: `${year}-${String(month).padStart(2, "0")}`,
      qtd: countsByMonth[month] ?? 0,
    };
  });
  const yearQtd = months.reduce((acc, row) => acc + row.qtd, 0);
  return {
    qtd: state.transactions.length,
    saldo: saldoAtual(state.transactions),
    year,
    months,
    yearQtd,
  };
}

function buildMockDashboard(state: MockApiState, year: number) {
  const toCents = (value: string | number) => Math.round(Number(value) * 100);
  const toMoney = (cents: number) => (cents / 100).toFixed(2);

  type CatAcc = {
    categoriaId: string;
    code: string;
    descricao: string;
    entradas: number;
    saidas: number;
    qtd: number;
  };

  const months = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    mes: `${year}-${String(index + 1).padStart(2, "0")}`,
    entradas: 0,
    saidas: 0,
    qtd: 0,
    cats: new Map<string, CatAcc>(),
  }));
  const yearCats = new Map<string, CatAcc>();

  function addCat(map: Map<string, CatAcc>, categoriaId: string, entradas: number, saidas: number) {
    const category = state.categories.find((cat) => cat.id === categoriaId);
    const current = map.get(categoriaId);
    if (current) {
      current.entradas += entradas;
      current.saidas += saidas;
      current.qtd += 1;
      return;
    }
    map.set(categoriaId, {
      categoriaId,
      code: category?.code ?? categoriaId,
      descricao: category?.descricao ?? categoriaId,
      entradas,
      saidas,
      qtd: 1,
    });
  }

  for (const row of state.transactions) {
    const [rowYear, rowMonth] = row.data.split("-").map(Number);
    if (rowYear !== year || !rowMonth) continue;
    const month = months[rowMonth - 1];
    if (!month) continue;
    const valor = toCents(row.valor);
    const entradas = valor > 0 ? valor : 0;
    const saidas = valor < 0 ? valor : 0;
    month.entradas += entradas;
    month.saidas += saidas;
    month.qtd += 1;
    addCat(month.cats, row.categoriaId, entradas, saidas);
    addCat(yearCats, row.categoriaId, entradas, saidas);
  }

  const sortCats = (map: Map<string, CatAcc>) =>
    [...map.values()]
      .sort(
        (a, b) =>
          Math.abs(b.saidas) - Math.abs(a.saidas) ||
          b.entradas - a.entradas ||
          a.descricao.localeCompare(b.descricao, "pt-BR"),
      )
      .map((cat) => ({
        categoriaId: cat.categoriaId,
        code: cat.code,
        descricao: cat.descricao,
        entradas: toMoney(cat.entradas),
        saidas: toMoney(cat.saidas),
        qtd: cat.qtd,
      }));

  const outMonths = months.map((month) => ({
    month: month.month,
    mes: month.mes,
    entradas: toMoney(month.entradas),
    saidas: toMoney(month.saidas),
    saldo: toMoney(month.entradas + month.saidas),
    qtd: month.qtd,
    categorias: sortCats(month.cats),
  }));

  const totals = outMonths.reduce(
    (acc, month) => ({
      entradas: acc.entradas + toCents(month.entradas),
      saidas: acc.saidas + toCents(month.saidas),
      qtd: acc.qtd + month.qtd,
      mesesComSaidas: acc.mesesComSaidas + (toCents(month.saidas) < 0 ? 1 : 0),
    }),
    { entradas: 0, saidas: 0, qtd: 0, mesesComSaidas: 0 },
  );

  const categorias = sortCats(yearCats);
  const maiorGastoMes =
    outMonths
      .filter((month) => toCents(month.saidas) < 0)
      .sort((a, b) => toCents(a.saidas) - toCents(b.saidas))[0] ?? null;

  const years = [
    ...new Set([
      ...state.transactions.map((row) => Number(row.data.slice(0, 4))),
      new Date().getFullYear(),
      year,
    ]),
  ].sort((a, b) => a - b);

  return {
    year,
    years,
    monthlySpendingLimit:
      (state.user.settings as { monthlySpendingLimit?: string }).monthlySpendingLimit ??
      "15000.00",
    months: outMonths,
    totals: {
      entradas: toMoney(totals.entradas),
      saidas: toMoney(totals.saidas),
      saldo: toMoney(totals.entradas + totals.saidas),
      qtd: totals.qtd,
      mesesComSaidas: totals.mesesComSaidas,
      mediaSaidas:
        totals.mesesComSaidas > 0 ? toMoney(totals.saidas / totals.mesesComSaidas) : "0.00",
    },
    categorias,
    maiorGastoMes: maiorGastoMes
      ? {
          month: maiorGastoMes.month,
          mes: maiorGastoMes.mes,
          saidas: maiorGastoMes.saidas,
        }
      : null,
    maiorCategoria: categorias.find((cat) => toCents(cat.saidas) < 0) ?? null,
  };
}

function filterTransactions(
  rows: (typeof mockTransaction)[],
  url: URL,
  state: MockApiState,
) {
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const q = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const categories = url.searchParams.getAll("category");

  return rows.filter((row) => {
    if (from && row.data < from) return false;
    if (to && row.data > to) return false;
    if (q) {
      const hay = `${row.descricaoRaw} ${row.detalhe}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (categories.length) {
      const resolved = categories
        .map((c) => resolveCategoryId(state, c))
        .filter((id): id is string => Boolean(id));
      if (resolved.length && !resolved.includes(row.categoriaId)) return false;
    }
    return true;
  });
}

function resolveCategoryId(state: MockApiState, idOrCode: string): string | null {
  const byId = state.categories.find((c) => c.id === idOrCode);
  if (byId) return byId.id;
  const byCode = state.categories.find((c) => c.code === idOrCode);
  return byCode?.id ?? null;
}

function uuid(): string {
  return crypto.randomUUID();
}

function syncCreditCardBudgetMock(state: MockApiState) {
  const sum = state.subscriptions
    .reduce((acc, s) => acc + Number(s.valorMensal), 0)
    .toFixed(2);
  const cartaoId =
    state.categories.find((c) => c.code === "CARTAO DE CREDITO")?.id ?? null;
  const existing = state.budget.find((b) => b.origem === "assinaturas");
  if (Number(sum) <= 0) {
    if (existing) {
      state.budget = state.budget.filter((b) => b.id !== existing.id);
    }
    return;
  }
  if (existing) {
    existing.descricao = "Cartão de Crédito";
    existing.valorMensal = sum;
    existing.ativo = true;
    existing.categoriaId = cartaoId;
    existing.diaVencimento = null;
    return;
  }
  state.budget.push({
    id: uuid(),
    descricao: "Cartão de Crédito",
    categoriaId: cartaoId,
    diaVencimento: null,
    valorMensal: sum,
    ativo: true,
    origem: "assinaturas",
    criadoEm: new Date().toISOString(),
  });
}

export type MockApiOptions = {
  statsDelayMs?: number;
};

export async function installMockApi(
  page: Page,
  state: MockApiState,
  options: MockApiOptions = {},
) {
  await page.route("**/api/**", async (route: Route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api/, "");
    const method = route.request().method();

    if (method === "GET" && path === "/auth/me") {
      if (!state.authenticated) {
        return route.fulfill({ status: 401, json: { error: "Nao autenticado" } });
      }
      return route.fulfill({ json: state.user });
    }

    if (method === "POST" && path === "/auth/login") {
      const body = route.request().postDataJSON() as { email?: string; password?: string };
      if (body.password === "__wrong__") {
        return route.fulfill({ status: 401, json: { error: "Email ou senha invalidos" } });
      }
      state.authenticated = true;
      return route.fulfill({ json: state.user });
    }

    if (method === "POST" && path === "/auth/register") {
      const body = route.request().postDataJSON() as { email?: string };
      if (body.email === "existente@example.com") {
        return route.fulfill({ status: 409, json: { error: "Email ja cadastrado" } });
      }
      state.authenticated = true;
      state.user.settings = {
        monthlySpendingLimit: "15000.00",
        ...state.user.settings,
      };
      return route.fulfill({ json: state.user });
    }

    if (method === "POST" && path === "/auth/logout") {
      state.authenticated = false;
      return route.fulfill({ json: { ok: true } });
    }

    if (method === "PATCH" && path === "/auth/settings") {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      state.user.settings = { ...state.user.settings, ...body };
      return route.fulfill({ json: state.user });
    }

    if (!state.authenticated) {
      return route.fulfill({ status: 401, json: { error: "Nao autenticado" } });
    }

    if (method === "GET" && path === "/dashboard") {
      const yearParam = url.searchParams.get("year");
      const year =
        yearParam != null && yearParam !== ""
          ? Number.parseInt(yearParam, 10)
          : new Date().getFullYear();
      if (!Number.isFinite(year) || year < 1970 || year > 2100) {
        return route.fulfill({ status: 400, json: { error: "Ano invalido" } });
      }
      return route.fulfill({ json: buildMockDashboard(state, year) });
    }

    if (method === "GET" && path === "/categories") {
      return route.fulfill({ json: state.categories });
    }

    if (method === "POST" && path === "/categories") {
      const body = route.request().postDataJSON() as {
        code: string;
        descricao: string;
        ativa?: boolean;
      };
      const code = body.code.trim().toUpperCase();
      if (state.categories.some((c) => c.code === code)) {
        return route.fulfill({ status: 409, json: { error: "Categoria ja existe" } });
      }
      const row = {
        id: uuid(),
        code,
        descricao: body.descricao,
        ativa: body.ativa ?? true,
      };
      state.categories.push(row);
      return route.fulfill({ json: row });
    }

    const categoryPatch = path.match(/^\/categories\/([^/]+)$/);
    if (method === "PATCH" && categoryPatch) {
      const body = route.request().postDataJSON() as Partial<MockCategory>;
      const row = state.categories.find((c) => c.id === categoryPatch[1]);
      if (!row) return route.fulfill({ status: 404, json: { error: "Nao encontrada" } });
      Object.assign(row, body);
      if (body.code) row.code = body.code.trim().toUpperCase();
      return route.fulfill({ json: row });
    }

    if (method === "GET" && path === "/rules") {
      return route.fulfill({ json: state.rules });
    }

    if (method === "POST" && path === "/rules") {
      const body = route.request().postDataJSON() as {
        categoriaId: string;
        tipoPadrao: "substring" | "regex";
        padrao: string;
        prioridade?: number;
        ativa?: boolean;
      };
      const categoriaId = resolveCategoryId(state, body.categoriaId);
      if (!categoriaId) return route.fulfill({ status: 400, json: { error: "Categoria invalida" } });
      const row: MockRule = {
        id: uuid(),
        categoriaId,
        tipoPadrao: body.tipoPadrao,
        padrao: body.padrao,
        prioridade: body.prioridade ?? 100,
        ativa: body.ativa ?? true,
      };
      state.rules.push(row);
      return route.fulfill({ json: row });
    }

    const ruleDelete = path.match(/^\/rules\/([^/]+)$/);
    if (method === "DELETE" && ruleDelete) {
      const before = state.rules.length;
      state.rules = state.rules.filter((r) => r.id !== ruleDelete[1]);
      if (state.rules.length === before) {
        return route.fulfill({ status: 404, json: { error: "Nao encontrada" } });
      }
      return route.fulfill({ json: { ok: true } });
    }

    if (method === "GET" && path === "/transactions/tipos") {
      return route.fulfill({ json: ["Compra", "Transferência"] });
    }

    if (method === "GET" && path === "/transactions/stats") {
      const yearParam = url.searchParams.get("year");
      const year =
        yearParam != null && yearParam !== ""
          ? Number.parseInt(yearParam, 10)
          : new Date().getFullYear();
      if (!Number.isFinite(year) || year < 1970 || year > 2100) {
        return route.fulfill({ status: 400, json: { error: "Ano invalido" } });
      }
      if (options.statsDelayMs) {
        await new Promise((resolve) => setTimeout(resolve, options.statsDelayMs));
      }
      return route.fulfill({ json: buildMockTransactionStats(state, year) });
    }

    if (method === "DELETE" && path === "/transactions/all") {
      const removed = state.transactions.length;
      state.transactions = [];
      rebaseSaldoVirtual(state);
      return route.fulfill({ json: { ok: true, removed } });
    }

    if (method === "GET" && path === "/transactions") {
      const filtered = filterTransactions(state.transactions, url, state);
      const period = summarizePeriod(filtered);
      const ultimaData =
        state.transactions.reduce<string | null>((max, row) => {
          if (!max || row.data > max) return row.data;
          return max;
        }, null);
      const saldo = saldoAtual(state.transactions);
      const saldoBancoVirtual = saldoVirtual(state);
      return route.fulfill({
        json: {
          itens: filtered,
          resumo: {
            ...period,
            saldo,
            saldoBancoVirtual,
            diferencaSaldo: (Number(saldoBancoVirtual) - Number(saldo)).toFixed(2),
            ultimaData,
          },
        },
      });
    }

    if (method === "POST" && path === "/transactions") {
      const body = route.request().postDataJSON() as {
        data: string;
        valor: string;
        tipo: string;
        detalhe: string;
        categoriaId: string;
        observacao?: string | null;
      };
      const categoriaId = resolveCategoryId(state, body.categoriaId);
      if (!categoriaId) return route.fulfill({ status: 400, json: { error: "Categoria invalida" } });
      const row = {
        identificador: uuid(),
        importId: "imp-manual",
        data: body.data,
        valor: body.valor,
        descricaoRaw: body.detalhe ? `${body.tipo} - ${body.detalhe}` : body.tipo,
        tipo: body.tipo,
        detalhe: body.detalhe,
        chaveNormalizada: body.detalhe.toLowerCase(),
        categoriaId,
        categoryRuleId: null,
        regraAplicada: "manual",
        importadoEm: new Date().toISOString(),
        observacao: body.observacao ?? null,
      };
      state.transactions.push(row);
      rebaseSaldoVirtual(state);
      return route.fulfill({ json: row });
    }

    if (method === "PATCH" && path === "/transactions/saldo-banco-virtual") {
      const body = route.request().postDataJSON() as { valor?: string };
      const valor = Number(body.valor);
      if (!Number.isFinite(valor)) {
        return route.fulfill({ status: 400, json: { error: "Saldo invalido" } });
      }
      const saldoBancoVirtual = valor.toFixed(2);
      state.user.settings = {
        ...state.user.settings,
        saldoBancoVirtual,
      };
      const saldoSistema = saldoAtual(state.transactions);
      return route.fulfill({
        json: {
          saldoBancoVirtual,
          saldoSistema,
          diferencaSaldo: (Number(saldoBancoVirtual) - Number(saldoSistema)).toFixed(2),
        },
      });
    }

    const txPatch = path.match(/^\/transactions\/([^/]+)$/);
    if (method === "PATCH" && txPatch) {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      const row = state.transactions.find((t) => t.identificador === txPatch[1]);
      if (!row) return route.fulfill({ status: 404, json: { error: "Nao encontrada" } });
      if (typeof body.categoriaId === "string") {
        const categoriaId = resolveCategoryId(state, body.categoriaId);
        if (!categoriaId) return route.fulfill({ status: 400, json: { error: "Categoria invalida" } });
        row.categoriaId = categoriaId;
        row.categoryRuleId = null;
        row.regraAplicada = "manual";
      }
      Object.assign(row, body, { categoriaId: row.categoriaId });
      return route.fulfill({ json: row });
    }

    if (method === "GET" && path === "/credit-card/transactions") {
      const from = url.searchParams.get("from");
      const to = url.searchParams.get("to");
      const q = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
      const cats = url.searchParams.getAll("category");
      const filtered = state.creditCardTransactions.filter((row) => {
        if (from && row.data < from) return false;
        if (to && row.data > to) return false;
        if (q && !`${row.titulo} ${row.detalhe}`.toLowerCase().includes(q)) return false;
        if (cats.length) {
          const resolved = cats
            .map((c) => resolveCategoryId(state, c))
            .filter((id): id is string => Boolean(id));
          if (resolved.length && !resolved.includes(row.categoriaId)) return false;
        }
        return true;
      });
      const compras = filtered
        .filter((r) => Number(r.valor) < 0)
        .reduce((acc, r) => acc + Math.abs(Number(r.valor)), 0);
      const pagamentos = filtered
        .filter((r) => Number(r.valor) > 0)
        .reduce((acc, r) => acc + Number(r.valor), 0);
      const saldo = state.creditCardTransactions.reduce(
        (acc, r) => acc + Number(r.valor),
        0,
      );
      const ultimaData = state.creditCardTransactions.reduce<string | null>(
        (max, row) => (!max || row.data > max ? row.data : max),
        null,
      );
      return route.fulfill({
        json: {
          cartao: mockCreditCard,
          itens: filtered,
          resumo: {
            faturaAtual: (-saldo).toFixed(2),
            totalCompras: compras.toFixed(2),
            totalPagamentos: pagamentos.toFixed(2),
            qtd: filtered.length,
            ultimaData,
          },
        },
      });
    }

    if (method === "POST" && path === "/credit-card/imports/preview") {
      return route.fulfill({
        json: {
          sources: [structuredClone(mockCreditCardPreviewMetadata)],
          itens: [structuredClone(mockCreditCardPreviewItem)],
        },
      });
    }

    if (method === "POST" && path === "/credit-card/imports/confirm") {
      const body = route.request().postDataJSON() as {
        metadata: typeof mockCreditCardPreviewMetadata;
        itens: Array<{
          chave: string;
          data: string;
          valor: string;
          titulo: string;
          detalhe: string;
          parcela: string | null;
          tipo: string;
          categoriaId: string;
          categoryRuleId: string | null;
          regraAplicada: string;
        }>;
      };
      let inseridas = 0;
      for (const it of body.itens) {
        const categoriaId = resolveCategoryId(state, it.categoriaId);
        if (!categoriaId) {
          return route.fulfill({
            status: 400,
            json: { error: `Categoria invalida: ${it.categoriaId}` },
          });
        }
        if (state.creditCardTransactions.some((t) => t.chave === it.chave)) continue;
        state.creditCardTransactions.push({
          id: uuid(),
          cardId: mockCreditCard.id,
          importId: "imp-cc-import",
          data: it.data,
          valor: it.valor,
          titulo: it.titulo,
          detalhe: it.detalhe,
          parcela: it.parcela,
          tipo: it.tipo,
          chaveNormalizada: it.detalhe.toLowerCase(),
          categoriaId,
          categoryRuleId: it.categoryRuleId,
          regraAplicada: it.regraAplicada,
          importadoEm: new Date().toISOString(),
          observacao: null,
        });
        inseridas++;
      }
      return route.fulfill({
        json: {
          importId: uuid(),
          totalLinhas: body.metadata.totalLinhas,
          totalNovas: body.itens.length,
          totalDuplicadas: 0,
          totalImportadas: inseridas,
        },
      });
    }

    if (method === "POST" && path === "/credit-card/transactions") {
      const body = route.request().postDataJSON() as {
        data: string;
        valor: string;
        detalhe: string;
        tipo?: string;
        parcela?: string | null;
        categoriaId: string;
        observacao?: string | null;
      };
      const categoriaId = resolveCategoryId(state, body.categoriaId);
      if (!categoriaId) {
        return route.fulfill({ status: 400, json: { error: "Categoria invalida" } });
      }
      const row = {
        id: uuid(),
        cardId: mockCreditCard.id,
        importId: "imp-cc-manual",
        data: body.data,
        valor: body.valor,
        titulo: body.detalhe,
        detalhe: body.detalhe,
        parcela: body.parcela ?? null,
        tipo: body.tipo ?? "Compra",
        chaveNormalizada: body.detalhe.toLowerCase(),
        categoriaId,
        categoryRuleId: null,
        regraAplicada: "manual",
        importadoEm: new Date().toISOString(),
        observacao: body.observacao ?? null,
      };
      state.creditCardTransactions.push(row);
      return route.fulfill({ json: row });
    }

    const ccTxMatch = path.match(/^\/credit-card\/transactions\/([^/]+)$/);
    if (method === "PATCH" && ccTxMatch) {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      const row = state.creditCardTransactions.find((t) => t.id === ccTxMatch[1]);
      if (!row) return route.fulfill({ status: 404, json: { error: "Nao encontrada" } });
      if (typeof body.categoriaId === "string") {
        const categoriaId = resolveCategoryId(state, body.categoriaId);
        if (!categoriaId) {
          return route.fulfill({ status: 400, json: { error: "Categoria invalida" } });
        }
        row.categoriaId = categoriaId;
        row.categoryRuleId = null;
        row.regraAplicada = "manual";
      }
      Object.assign(row, body, { categoriaId: row.categoriaId });
      if (typeof body.detalhe === "string") {
        row.chaveNormalizada = body.detalhe.toLowerCase();
      }
      return route.fulfill({ json: row });
    }

    if (method === "DELETE" && ccTxMatch) {
      const before = state.creditCardTransactions.length;
      state.creditCardTransactions = state.creditCardTransactions.filter(
        (t) => t.id !== ccTxMatch[1],
      );
      if (state.creditCardTransactions.length === before) {
        return route.fulfill({ status: 404, json: { error: "Nao encontrada" } });
      }
      return route.fulfill({ json: { ok: true } });
    }

    if (method === "GET" && path === "/budget") {
      return route.fulfill({ json: state.budget });
    }

    if (method === "POST" && path === "/budget") {
      const body = route.request().postDataJSON() as {
        descricao: string;
        categoriaId?: string | null;
        diaVencimento?: number | null;
        valorMensal: string;
        ativo?: boolean;
      };
      const categoriaId = body.categoriaId
        ? resolveCategoryId(state, body.categoriaId)
        : null;
      const row: MockBudgetItem = {
        id: uuid(),
        descricao: body.descricao,
        categoriaId,
        diaVencimento: body.diaVencimento ?? null,
        valorMensal: body.valorMensal,
        ativo: body.ativo ?? true,
        criadoEm: new Date().toISOString(),
      };
      state.budget.push(row);
      return route.fulfill({ json: row });
    }

    const budgetPatch = path.match(/^\/budget\/([^/]+)$/);
    if (method === "PATCH" && budgetPatch) {
      const body = route.request().postDataJSON() as Partial<MockBudgetItem>;
      const row = state.budget.find((b) => b.id === budgetPatch[1]);
      if (!row) return route.fulfill({ status: 404, json: { error: "Nao encontrado" } });
      if (row.origem === "assinaturas") {
        return route.fulfill({ status: 403, json: { error: "Item de sistema não pode ser editado" } });
      }
      if (body.categoriaId !== undefined) {
        row.categoriaId = body.categoriaId
          ? resolveCategoryId(state, body.categoriaId)
          : null;
      }
      Object.assign(row, body, { categoriaId: row.categoriaId });
      return route.fulfill({ json: row });
    }

    const budgetDelete = path.match(/^\/budget\/([^/]+)$/);
    if (method === "DELETE" && budgetDelete) {
      const row = state.budget.find((b) => b.id === budgetDelete[1]);
      if (!row) {
        return route.fulfill({ status: 404, json: { error: "Nao encontrado" } });
      }
      if (row.origem === "assinaturas") {
        return route.fulfill({ status: 403, json: { error: "Item de sistema não pode ser excluído" } });
      }
      state.budget = state.budget.filter((b) => b.id !== budgetDelete[1]);
      return route.fulfill({ json: { ok: true } });
    }

    if (method === "GET" && path === "/subscriptions") {
      return route.fulfill({
        json: [...state.subscriptions].sort((a, b) => a.nome.localeCompare(b.nome)),
      });
    }

    if (method === "POST" && path === "/subscriptions") {
      const body = route.request().postDataJSON() as { nome: string; valorMensal: string };
      if (state.subscriptions.some((s) => s.nome === body.nome)) {
        return route.fulfill({ status: 409, json: { error: "Já existe assinatura com esse nome" } });
      }
      const row: MockSubscription = {
        id: uuid(),
        nome: body.nome,
        valorMensal: body.valorMensal,
        criadoEm: new Date().toISOString(),
      };
      state.subscriptions.push(row);
      syncCreditCardBudgetMock(state);
      return route.fulfill({ json: row });
    }

    const subPatch = path.match(/^\/subscriptions\/([^/]+)$/);
    if (method === "PATCH" && subPatch) {
      const body = route.request().postDataJSON() as Partial<MockSubscription>;
      const row = state.subscriptions.find((s) => s.id === subPatch[1]);
      if (!row) return route.fulfill({ status: 404, json: { error: "Nao encontrado" } });
      if (body.nome !== undefined) row.nome = body.nome;
      if (body.valorMensal !== undefined) row.valorMensal = body.valorMensal;
      syncCreditCardBudgetMock(state);
      return route.fulfill({ json: row });
    }

    if (method === "DELETE" && subPatch) {
      const before = state.subscriptions.length;
      state.subscriptions = state.subscriptions.filter((s) => s.id !== subPatch[1]);
      if (state.subscriptions.length === before) {
        return route.fulfill({ status: 404, json: { error: "Nao encontrado" } });
      }
      syncCreditCardBudgetMock(state);
      return route.fulfill({ json: { ok: true } });
    }

    if (method === "POST" && path === "/imports/preview") {
      return route.fulfill({
        json: {
          sources: [mockPreviewMetadata],
          itens: [structuredClone(mockPreviewItem)],
        },
      });
    }

    if (method === "POST" && path === "/imports/confirm") {
      const body = route.request().postDataJSON() as {
        metadata: typeof mockPreviewMetadata;
        itens: Array<{
          identificador: string;
          data: string;
          valor: string;
          descricaoRaw: string;
          tipo: string;
          detalhe: string;
          chaveNormalizada: string;
          categoriaId: string;
          categoryRuleId: string | null;
          regraAplicada: string;
        }>;
      };
      let inseridas = 0;
      for (const it of body.itens) {
        const categoriaId = resolveCategoryId(state, it.categoriaId);
        if (!categoriaId) {
          return route.fulfill({ status: 400, json: { error: `Categoria invalida: ${it.categoriaId}` } });
        }
        if (state.transactions.some((t) => t.identificador === it.identificador)) continue;
        state.transactions.push({
          identificador: it.identificador,
          importId: uuid(),
          data: it.data,
          valor: it.valor,
          descricaoRaw: it.descricaoRaw,
          tipo: it.tipo,
          detalhe: it.detalhe,
          chaveNormalizada: it.detalhe.toLowerCase(),
          categoriaId,
          categoryRuleId: it.categoryRuleId,
          regraAplicada: it.regraAplicada,
          importadoEm: new Date().toISOString(),
          observacao: null,
        });
        inseridas++;
      }
      rebaseSaldoVirtual(state);
      return route.fulfill({
        json: {
          importId: uuid(),
          totalLinhas: body.metadata.totalLinhas,
          totalNovas: body.itens.length,
          totalDuplicadas: 0,
          totalImportadas: inseridas,
        },
      });
    }

    return route.fulfill({ status: 404, json: { error: `not mocked: ${method} ${path}` } });
  });
}

export async function mockAuthenticatedApp(
  page: Page,
  state = createMockApiState(),
  options: MockApiOptions = {},
) {
  await installMockApi(page, state, options);
  return state;
}

export async function mockLoginScreen(page: Page) {
  const state = createMockApiState();
  state.authenticated = false;
  await installMockApi(page, state);
  return state;
}
