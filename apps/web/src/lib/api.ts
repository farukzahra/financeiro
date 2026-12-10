import axios from "axios";
import { formatApiError } from "./api-error";

export const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(new Error(formatApiError(error))),
);

export type UserSettings = {
  monthlySpendingLimit?: string;
  saldoBancoVirtual?: string;
  salaryCycle?: {
    paymentDay?: {
      mode?: "dayOfMonth" | "businessDayOfMonth" | null;
      dayOfMonth?: number | null;
      businessDayOrdinal?: number | null;
    };
  };
  transactionsFilters?: {
    from?: string | null;
    to?: string | null;
    categories?: string[];
    search?: string;
    activePanel?: "filters" | "cats" | "budget" | null;
    sortField?: "data" | "tipo" | "detalhe" | "categoriaId" | "valor" | null;
    sortOrder?: 1 | -1;
  };
  budgetOrder?: string[];
};

export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  role: string;
  settings: UserSettings;
};

export async function getMe(): Promise<AuthUser> {
  const { data } = await api.get<AuthUser>("/auth/me");
  return data;
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const { data } = await api.post<AuthUser>("/auth/login", { email, password });
  return data;
}

export async function register(body: {
  name?: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const { data } = await api.post<AuthUser>("/auth/register", body);
  return data;
}

export async function logout(): Promise<void> {
  await api.post("/auth/logout");
}

export async function updateUserSettings(settings: UserSettings): Promise<AuthUser> {
  const { data } = await api.patch<AuthUser>("/auth/settings", settings);
  return data;
}

export type Category = {
  id: string;
  code: string;
  descricao: string;
  ativa: boolean;
};

export type CategoryRule = {
  id: string;
  categoriaId: string;
  tipoPadrao: "substring" | "regex";
  padrao: string;
  prioridade: number;
  ativa: boolean;
};

export type PreviewItem = {
  identificador: string;
  data: string;
  valor: string;
  descricaoRaw: string;
  tipo: string;
  detalhe: string;
  chaveNormalizada: string;
  categoriaSugerida: string;
  categoryRuleId: string | null;
  regraAplicada: string;
  jaExistente: boolean;
  sourceHashSha256: string;
};

export type ImportMetadata = {
  nomeArquivo: string;
  hashSha256: string;
  conta: string;
  periodoInicio: string;
  periodoFim: string;
  totalLinhas: number;
  jaImportadoEm: string | null;
};

export type PreviewBatchResponse = {
  sources: ImportMetadata[];
  itens: PreviewItem[];
};

export type Transaction = {
  identificador: string;
  importId: string;
  data: string;
  valor: string;
  descricaoRaw: string;
  tipo: string;
  detalhe: string;
  chaveNormalizada: string;
  categoriaId: string;
  categoryRuleId: string | null;
  regraAplicada: string;
  importadoEm: string;
  observacao: string | null;
};

export type TransactionsResponse = {
  itens: Transaction[];
  resumo: {
    totalEntradas: string;
    totalSaidas: string;
    saldo: string;
    saldoBancoVirtual: string;
    diferencaSaldo: string;
    qtd: number;
    ultimaData: string | null;
  };
};

export async function preview(files: File | File[]): Promise<PreviewBatchResponse> {
  const list = Array.isArray(files) ? files : [files];
  const form = new FormData();
  for (const file of list) form.append("file", file);
  const { data } = await api.post<PreviewBatchResponse>("/imports/preview", form);
  return data;
}

export async function confirmImport(payload: {
  metadata: ImportMetadata;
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
}) {
  const { data } = await api.post("/imports/confirm", payload);
  return data as {
    importId: string;
    totalLinhas: number;
    totalNovas: number;
    totalDuplicadas: number;
    totalImportadas: number;
  };
}

// ---------------------------------------------------------------------------
// Cartao de credito
// ---------------------------------------------------------------------------

export type CreditCard = {
  id: string;
  nome: string;
  fechamentoDia: number | null;
  vencimentoDia: number | null;
  limite: string | null;
  ativo: boolean;
};

export type CreditCardImportMetadata = {
  nomeArquivo: string;
  hashSha256: string;
  cartao: string;
  periodoInicio: string;
  periodoFim: string;
  totalLinhas: number;
  jaImportadoEm: string | null;
};

export type CreditCardPreviewItem = {
  chave: string;
  data: string;
  valor: string;
  titulo: string;
  detalhe: string;
  parcela: string | null;
  tipo: string;
  chaveNormalizada: string;
  categoriaSugerida: string;
  categoryRuleId: string | null;
  regraAplicada: string;
  jaExistente: boolean;
  sourceHashSha256: string;
};

export type CreditCardPreviewResponse = {
  sources: CreditCardImportMetadata[];
  itens: CreditCardPreviewItem[];
};

export type CreditCardTransaction = {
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

export type CreditCardTransactionsResponse = {
  cartao: CreditCard;
  itens: CreditCardTransaction[];
  resumo: {
    faturaAtual: string;
    totalCompras: string;
    totalPagamentos: string;
    qtd: number;
    ultimaData: string | null;
  };
};

export async function previewCreditCard(
  files: File | File[],
): Promise<CreditCardPreviewResponse> {
  const list = Array.isArray(files) ? files : [files];
  const form = new FormData();
  for (const file of list) form.append("file", file);
  const { data } = await api.post<CreditCardPreviewResponse>(
    "/credit-card/imports/preview",
    form,
  );
  return data;
}

export async function confirmCreditCardImport(payload: {
  metadata: CreditCardImportMetadata;
  itens: Array<{
    chave: string;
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
  }>;
}): Promise<{
  importId: string;
  totalLinhas: number;
  totalNovas: number;
  totalDuplicadas: number;
  totalImportadas: number;
}> {
  const { data } = await api.post("/credit-card/imports/confirm", payload);
  return data;
}

export async function listCreditCardTransactions(params: {
  from?: string;
  to?: string;
  category?: string[];
  q?: string;
}): Promise<CreditCardTransactionsResponse> {
  const { data } = await api.get<CreditCardTransactionsResponse>(
    "/credit-card/transactions",
    {
      params,
      paramsSerializer: (rawParams) => {
        const search = new URLSearchParams();
        Object.entries(rawParams).forEach(([key, value]) => {
          if (value === undefined || value === null || value === "") return;
          if (Array.isArray(value)) {
            value.forEach((item) => search.append(key, String(item)));
          } else {
            search.append(key, String(value));
          }
        });
        return search.toString();
      },
    },
  );
  return data;
}

export async function createCreditCardTransaction(body: {
  data: string;
  valor: string;
  detalhe: string;
  tipo?: string;
  parcela?: string | null;
  categoriaId: string;
  observacao?: string | null;
}): Promise<CreditCardTransaction> {
  const { data } = await api.post<CreditCardTransaction>(
    "/credit-card/transactions",
    body,
  );
  return data;
}

export async function patchCreditCardTransaction(
  id: string,
  body: Partial<{
    categoriaId: string;
    observacao: string | null;
    detalhe: string;
    data: string;
    valor: string;
    tipo: string;
    parcela: string | null;
  }>,
): Promise<CreditCardTransaction> {
  const { data } = await api.patch<CreditCardTransaction>(
    `/credit-card/transactions/${id}`,
    body,
  );
  return data;
}

export async function deleteCreditCardTransaction(id: string): Promise<void> {
  await api.delete(`/credit-card/transactions/${id}`);
}

export async function listCategories(): Promise<Category[]> {
  const { data } = await api.get<Category[]>("/categories");
  return data;
}

export async function createCategory(body: {
  code: string;
  descricao: string;
  ativa?: boolean;
}): Promise<Category> {
  const { data } = await api.post<Category>("/categories", body);
  return data;
}

export async function patchCategory(
  id: string,
  body: Partial<{
    code: string;
    descricao: string;
    ativa: boolean;
  }>,
): Promise<Category> {
  const { data } = await api.patch<Category>(`/categories/${id}`, body);
  return data;
}

export async function listRules(): Promise<CategoryRule[]> {
  const { data } = await api.get<CategoryRule[]>("/rules");
  return data;
}

export async function listTransactions(params: {
  from?: string;
  to?: string;
  category?: string[];
  q?: string;
}): Promise<TransactionsResponse> {
  const { data } = await api.get<TransactionsResponse>("/transactions", {
    params,
    paramsSerializer: (rawParams) => {
      const search = new URLSearchParams();
      Object.entries(rawParams).forEach(([key, value]) => {
        if (value === undefined || value === null || value === "") return;
        if (Array.isArray(value)) {
          value.forEach((item) => search.append(key, String(item)));
        } else {
          search.append(key, String(value));
        }
      });
      return search.toString();
    },
  });
  return data;
}

export async function patchTransaction(
  id: string,
  body: {
    categoriaId?: string;
    observacao?: string | null;
    detalhe?: string;
    data?: string;
    valor?: string;
    tipo?: string;
  },
): Promise<Transaction> {
  const { data } = await api.patch<Transaction>(`/transactions/${id}`, body);
  return data;
}

export type SaldoBancoVirtualResponse = {
  saldoBancoVirtual: string;
  saldoSistema: string;
  diferencaSaldo: string;
};

export async function patchSaldoBancoVirtual(
  valor: string,
): Promise<SaldoBancoVirtualResponse> {
  const { data } = await api.patch<SaldoBancoVirtualResponse>(
    "/transactions/saldo-banco-virtual",
    { valor },
  );
  return data;
}

export async function deleteTransaction(id: string): Promise<void> {
  await api.delete(`/transactions/${id}`);
}

export async function createTransaction(body: {
  data: string;
  valor: string;
  tipo: string;
  detalhe: string;
  categoriaId: string;
  observacao?: string | null;
}): Promise<Transaction> {
  const { data } = await api.post<Transaction>("/transactions", body);
  return data;
}

export async function listTipos(): Promise<string[]> {
  const { data } = await api.get<string[]>("/transactions/tipos");
  return data;
}

export type TransactionStats = {
  qtd: number;
  saldo: string;
  year: number;
  months: { month: number; mes: string; qtd: number }[];
  yearQtd: number;
};

export async function getTransactionStats(year?: number): Promise<TransactionStats> {
  const { data } = await api.get<TransactionStats>("/transactions/stats", {
    params: year != null ? { year } : undefined,
  });
  return data;
}

export async function clearAllTransactions(): Promise<{ ok: true; removed: number }> {
  const { data } = await api.delete<{ ok: true; removed: number }>("/transactions/all");
  return data;
}

// ---------------------------------------------------------------------------
// Dashboard anual
// ---------------------------------------------------------------------------

export type DashboardCategory = {
  categoriaId: string;
  code: string;
  descricao: string;
  entradas: string;
  saidas: string;
  qtd: number;
};

export type DashboardMonth = {
  month: number;
  mes: string;
  entradas: string;
  saidas: string;
  saldo: string;
  qtd: number;
  categorias: DashboardCategory[];
};

export type Dashboard = {
  year: number;
  years: number[];
  monthlySpendingLimit: string;
  months: DashboardMonth[];
  totals: {
    entradas: string;
    saidas: string;
    saldo: string;
    qtd: number;
    mesesComSaidas: number;
    mediaSaidas: string;
  };
  categorias: DashboardCategory[];
  maiorGastoMes: {
    month: number;
    mes: string;
    saidas: string;
  } | null;
  maiorCategoria: DashboardCategory | null;
};

export async function getDashboard(year?: number): Promise<Dashboard> {
  const { data } = await api.get<Dashboard>("/dashboard", {
    params: year != null ? { year } : undefined,
  });
  return data;
}

export async function createRule(body: {
  categoriaId: string;
  tipoPadrao: "substring" | "regex";
  padrao: string;
  prioridade?: number;
  ativa?: boolean;
}) {
  const { data } = await api.post<CategoryRule>("/rules", body);
  return data;
}

export async function deleteRule(id: string): Promise<void> {
  await api.delete(`/rules/${id}`);
}

export async function previewRule(padrao: string, tipo: "substring" | "regex") {
  const { data } = await api.get<{ chaves: { chave: string; qtd: number }[] }>(
    "/rules/preview",
    { params: { padrao, tipo } },
  );
  return data;
}

// ---------------------------------------------------------------------------
// Orcamento previsto
// ---------------------------------------------------------------------------

export type BudgetItem = {
  id: string;
  descricao: string;
  categoriaId: string | null;
  diaVencimento: number | null;
  valorMensal: string;
  ativo: boolean;
  origem?: "assinaturas" | null;
  criadoEm: string;
};

export async function listBudget(): Promise<BudgetItem[]> {
  const { data } = await api.get<BudgetItem[]>("/budget");
  return data;
}

export async function createBudgetItem(body: {
  descricao: string;
  categoriaId?: string | null;
  diaVencimento?: number | null;
  valorMensal: string;
  ativo?: boolean;
}): Promise<BudgetItem> {
  const { data } = await api.post<BudgetItem>("/budget", body);
  return data;
}

export async function patchBudgetItem(
  id: string,
  body: Partial<{
    descricao: string;
    categoriaId: string | null;
    diaVencimento: number | null;
    valorMensal: string;
    ativo: boolean;
  }>,
): Promise<BudgetItem> {
  const { data } = await api.patch<BudgetItem>(`/budget/${id}`, body);
  return data;
}

export async function deleteBudgetItem(id: string): Promise<void> {
  await api.delete(`/budget/${id}`);
}

// ---------------------------------------------------------------------------
// Assinaturas
// ---------------------------------------------------------------------------

export type Subscription = {
  id: string;
  nome: string;
  valorMensal: string;
  criadoEm: string;
};

export async function listSubscriptions(): Promise<Subscription[]> {
  const { data } = await api.get<Subscription[]>("/subscriptions");
  return data;
}

export async function createSubscription(body: {
  nome: string;
  valorMensal: string;
}): Promise<Subscription> {
  const { data } = await api.post<Subscription>("/subscriptions", body);
  return data;
}

export async function patchSubscription(
  id: string,
  body: Partial<{ nome: string; valorMensal: string }>,
): Promise<Subscription> {
  const { data } = await api.patch<Subscription>(`/subscriptions/${id}`, body);
  return data;
}

export async function deleteSubscription(id: string): Promise<void> {
  await api.delete(`/subscriptions/${id}`);
}
