<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { useSnackbar } from "../composables/useSnackbar";
import { useConfirm } from "../composables/useConfirm";
import { useReferenceStore } from "../stores/reference";
import {
  listCreditCardTransactions,
  patchCreditCardTransaction,
  deleteCreditCardTransaction,
  type CreditCard,
  type CreditCardTransaction,
} from "../lib/api";
import { fmtMoneyBR, fmtDateBR, classMoney } from "../lib/format";
import { categoryPillLabel, categoryCode, categoryPillColor } from "../lib/categories";
import CreditCardImportModal from "../components/CreditCardImportModal.vue";
import CreditCardTransactionModal from "../components/CreditCardTransactionModal.vue";

const ref_ = useReferenceStore();
const snackbar = useSnackbar();
const confirm = useConfirm();

type PeriodValue = Date[];
type Panel = "filters" | "cats" | null;

const rows = ref<CreditCardTransaction[]>([]);
const cartao = ref<CreditCard | null>(null);
const resumo = ref({
  faturaAtual: "0",
  totalCompras: "0",
  totalPagamentos: "0",
  qtd: 0,
  ultimaData: null as string | null,
});
const loading = ref(false);

const period = ref<PeriodValue>([]);
const periodMenu = ref(false);
const selectedCategories = ref<string[]>([]);
const search = ref("");
const activePanel = ref<Panel>("filters");
const categoryFilterOpen = ref(false);

const showImport = ref(false);
const showManual = ref(false);

let loadTimer: ReturnType<typeof setTimeout> | null = null;

function toIso(d: Date | null | undefined): string | undefined {
  if (!d) return undefined;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function periodBounds() {
  const start = period.value[0] ?? null;
  const end = period.value.length > 1 ? period.value[period.value.length - 1] : start;
  return { from: toIso(start), to: toIso(end) };
}

function periodLabel(): string {
  const { from, to } = periodBounds();
  if (!from) return "";
  if (!to || to === from) return fmtDateBR(from);
  return `${fmtDateBR(from)} – ${fmtDateBR(to)}`;
}

async function load() {
  loading.value = true;
  try {
    const { from, to } = periodBounds();
    const r = await listCreditCardTransactions({
      from,
      to,
      category: selectedCategories.value.length ? selectedCategories.value : undefined,
      q: search.value.trim() || undefined,
    });
    rows.value = r.itens;
    cartao.value = r.cartao;
    resumo.value = r.resumo;
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  if (!ref_.loaded) await ref_.load();
  load();
});

watch(search, (value) => {
  if (loadTimer) clearTimeout(loadTimer);
  const trimmed = value.trim();
  if (trimmed.length === 1) return;
  loadTimer = setTimeout(() => {
    loadTimer = null;
    load();
  }, 350);
});

function applyFilters() {
  if (loadTimer) {
    clearTimeout(loadTimer);
    loadTimer = null;
  }
  categoryFilterOpen.value = false;
  load();
}

function scheduleApplyFilters() {
  if (loadTimer) clearTimeout(loadTimer);
  loadTimer = setTimeout(() => {
    loadTimer = null;
    load();
  }, 250);
}

function togglePanel(p: Exclude<Panel, null>) {
  activePanel.value = activePanel.value === p ? null : p;
}

const hasFilter = computed(
  () =>
    period.value.length > 0 ||
    selectedCategories.value.length > 0 ||
    search.value.trim().length > 0,
);

function limparFiltros() {
  period.value = [];
  selectedCategories.value = [];
  search.value = "";
  applyFilters();
}

const categoryOptions = computed(() => ref_.categoryOptions);

const totalCompras = computed(() => Number(resumo.value.totalCompras));
const totalPagamentos = computed(() => Number(resumo.value.totalPagamentos));

const maiorCompra = computed<CreditCardTransaction | null>(() => {
  let maior: CreditCardTransaction | null = null;
  for (const row of rows.value) {
    if (Number(row.valor) >= 0) continue;
    if (!maior || Math.abs(Number(row.valor)) > Math.abs(Number(maior.valor))) maior = row;
  }
  return maior;
});

type CategoriaResumo = { id: string; qtd: number; total: number };
const categoriasResumo = computed<CategoriaResumo[]>(() => {
  const map = new Map<string, CategoriaResumo>();
  for (const r of rows.value) {
    const cur = map.get(r.categoriaId) ?? { id: r.categoriaId, qtd: 0, total: 0 };
    cur.qtd += 1;
    cur.total += Number(r.valor);
    map.set(r.categoriaId, cur);
  }
  return [...map.values()].sort((a, b) => a.total - b.total);
});

function filtrarPorCategoria(id: string) {
  selectedCategories.value = selectedCategories.value.includes(id) ? [] : [id];
  applyFilters();
}

function colorForCategoria(id: string): string {
  return categoryPillColor(id, ref_.categories);
}

// --- edicao inline ---------------------------------------------------------

const editingDetalheId = ref<string | null>(null);
const detalheDraft = ref("");

function startEditDetalhe(row: CreditCardTransaction) {
  editingDetalheId.value = row.id;
  detalheDraft.value = row.detalhe;
}

function cancelDetalhe() {
  editingDetalheId.value = null;
}

async function commitDetalhe(row: CreditCardTransaction) {
  if (editingDetalheId.value !== row.id) return;
  const value = detalheDraft.value.trim();
  editingDetalheId.value = null;
  if (!value || value === row.detalhe) return;
  try {
    const updated = await patchCreditCardTransaction(row.id, { detalhe: value });
    Object.assign(row, updated);
    snackbar.add({ severity: "success", summary: "Atualizado", life: 1500 });
  } catch (err) {
    snackbar.add({
      severity: "error",
      summary: "Erro ao salvar",
      detail: (err as Error).message,
      life: 3000,
    });
  }
}

const editingValorId = ref<string | null>(null);
const valorDraft = ref<number | null>(null);

function startEditValor(row: CreditCardTransaction) {
  editingValorId.value = row.id;
  valorDraft.value = Math.abs(Number(row.valor));
}

function cancelValor() {
  editingValorId.value = null;
}

async function commitValor(row: CreditCardTransaction) {
  if (editingValorId.value !== row.id) return;
  const raw = valorDraft.value;
  editingValorId.value = null;
  if (raw == null || !Number.isFinite(Number(raw))) return;
  const abs = Math.abs(Number(raw));
  const signed = (Number(row.valor) < 0 ? -abs : abs).toFixed(2);
  if (signed === Number(row.valor).toFixed(2)) return;
  try {
    const updated = await patchCreditCardTransaction(row.id, { valor: signed });
    Object.assign(row, updated);
    await load();
  } catch (err) {
    snackbar.add({
      severity: "error",
      summary: "Erro ao salvar valor",
      detail: (err as Error).message,
      life: 3000,
    });
  }
}

const editingCategoriaId = ref<string | null>(null);
const categoriaMenuOpen = ref(false);

async function startEditCategoria(row: CreditCardTransaction) {
  editingCategoriaId.value = row.id;
  void ref_.reloadCategories().catch(() => undefined);
}

function cancelCategoria() {
  editingCategoriaId.value = null;
}

async function commitCategoria(row: CreditCardTransaction, value: string | null) {
  if (!value) return;
  editingCategoriaId.value = null;
  if (value === row.categoriaId) return;
  try {
    const updated = await patchCreditCardTransaction(row.id, { categoriaId: value });
    Object.assign(row, updated);
    snackbar.add({ severity: "success", summary: "Categoria atualizada", life: 1500 });
  } catch (err) {
    snackbar.add({
      severity: "error",
      summary: "Erro ao salvar categoria",
      detail: (err as Error).message,
      life: 3000,
    });
  }
}

function onDelete(row: CreditCardTransaction) {
  confirm.require({
    message: `Excluir esta compra? (${row.detalhe})`,
    header: "Confirmar exclusão",
    acceptLabel: "Excluir",
    rejectLabel: "Cancelar",
    accept: async () => {
      try {
        await deleteCreditCardTransaction(row.id);
        await load();
        snackbar.add({ severity: "success", summary: "Excluída", life: 1500 });
      } catch (err) {
        snackbar.add({
          severity: "error",
          summary: "Erro ao excluir",
          detail: (err as Error).message,
          life: 3000,
        });
      }
    },
  });
}

async function onImportFinished(stats: {
  totalImportadas: number;
  totalDuplicadas: number;
}) {
  snackbar.add({
    severity: "success",
    summary: "Fatura importada",
    detail: `${stats.totalImportadas} novas, ${stats.totalDuplicadas} duplicadas`,
    life: 3000,
  });
  await load();
}

function onTransactionSaved() {
  load();
}

const tableHeaders = [
  { title: "Data", key: "data", width: 110 },
  { title: "Estabelecimento", key: "detalhe" },
  { title: "Parcela", key: "parcela", width: 120 },
  { title: "Categoria", key: "categoriaId", width: 230, sortable: false },
  { title: "Valor", key: "valor", width: 130 },
  { title: "Origem", key: "regraAplicada", width: 110 },
  { title: "", key: "actions", sortable: false, width: 60 },
];

const sortBy = ref([{ key: "data", order: "desc" as const }]);
</script>

<template>
  <section>
    <div class="tx-shell" :class="{ 'tx-shell--no-panel': activePanel === null }">
      <nav class="activity-bar" aria-label="Painéis">
        <button
          type="button"
          class="activity-item"
          :class="{ 'activity-item--active': activePanel === 'filters' }"
          :title="activePanel === 'filters' ? 'Ocultar filtros' : 'Mostrar filtros'"
          aria-label="Filtros"
          @click="togglePanel('filters')"
        >
          <v-icon icon="mdi-filter" />
        </button>
        <button
          type="button"
          class="activity-item"
          :class="{ 'activity-item--active': activePanel === 'cats' }"
          :title="activePanel === 'cats' ? 'Ocultar resumo por categoria' : 'Mostrar resumo por categoria'"
          aria-label="Resumo por categoria"
          @click="togglePanel('cats')"
        >
          <v-icon icon="mdi-tag-multiple" />
        </button>
      </nav>

      <aside v-if="activePanel === 'filters'" class="side-panel filters-card">
        <div class="filters-card-header">
          <span>Filtros</span>
        </div>
        <div class="filters-body">
          <div class="filter-group">
            <label class="filter-label">Período</label>
            <div class="filter-row">
              <v-menu v-model="periodMenu" :close-on-content-click="false">
                <template #activator="{ props: menuProps }">
                  <v-text-field
                    v-bind="menuProps"
                    :model-value="periodLabel()"
                    readonly
                    prepend-inner-icon="mdi-calendar"
                    placeholder="Selecione"
                    hide-details
                  />
                </template>
                <v-date-picker
                  v-model="period"
                  multiple="range"
                  @update:model-value="scheduleApplyFilters"
                />
              </v-menu>
              <v-btn
                v-if="period.length > 0"
                icon="mdi-close"
                variant="text"
                size="small"
                aria-label="Limpar período"
                @click="period = []; applyFilters()"
              />
            </div>
          </div>
          <div class="filter-group">
            <label class="filter-label">Categorias</label>
            <v-select
              v-model="selectedCategories"
              v-model:menu="categoryFilterOpen"
              :items="categoryOptions"
              item-title="label"
              item-value="value"
              placeholder="Todas"
              multiple
              chips
              closable-chips
              hide-details
              @update:menu="(open) => open && ref_.reloadCategories().catch(() => undefined)"
              @update:model-value="applyFilters"
            />
          </div>
          <div class="filter-group">
            <label class="filter-label">Buscar</label>
            <v-text-field
              v-model="search"
              placeholder="estabelecimento"
              hide-details
              @keydown.enter="applyFilters"
            />
          </div>
          <div class="filter-actions">
            <v-btn color="primary" prepend-icon="mdi-filter" :loading="loading" @click="applyFilters">
              Filtrar
            </v-btn>
            <v-btn
              variant="outlined"
              prepend-icon="mdi-eraser"
              :disabled="!hasFilter"
              @click="limparFiltros"
            >
              Limpar
            </v-btn>
          </div>
        </div>
      </aside>

      <aside v-else-if="activePanel === 'cats'" class="side-panel side-card">
        <div class="side-card-header">Por categoria</div>
        <div v-if="categoriasResumo.length === 0" class="side-empty">
          <p>Nenhuma compra no filtro atual.</p>
          <v-btn
            v-if="hasFilter"
            variant="text"
            size="small"
            color="primary"
            prepend-icon="mdi-eraser"
            @click="limparFiltros"
          >
            Limpar filtros
          </v-btn>
        </div>
        <ul v-else class="cat-list">
          <li
            v-for="c in categoriasResumo"
            :key="c.id"
            class="cat-item"
            :class="{ 'cat-item--active': selectedCategories.includes(c.id) }"
            :style="{ borderLeftColor: colorForCategoria(c.id) }"
            @click="filtrarPorCategoria(c.id)"
          >
            <div class="cat-id">
              <span class="cat-nome">{{ categoryPillLabel(c.id, ref_.categories) }}</span>
              <span class="cat-qtd">{{ c.qtd }}</span>
            </div>
            <div class="cat-valor" :class="classMoney(c.total)">
              {{ fmtMoneyBR(c.total) }}
            </div>
          </li>
        </ul>
      </aside>

      <div class="center-col">
        <div class="actions-bar">
          <v-btn color="success" prepend-icon="mdi-plus" @click="showManual = true">
            Nova transação
          </v-btn>
          <v-btn variant="outlined" prepend-icon="mdi-upload" @click="showImport = true">
            Importar CSV
          </v-btn>
          <v-chip
            v-if="cartao"
            color="primary"
            variant="tonal"
            size="small"
            prepend-icon="mdi-credit-card-outline"
          >
            {{ cartao.nome }}
          </v-chip>
        </div>

        <div class="summary-cards">
          <div class="summary-card">
            <div class="label">Fatura atual</div>
            <div class="value" :class="classMoney(resumo.faturaAtual)">
              {{ fmtMoneyBR(resumo.faturaAtual) }}
            </div>
            <div class="summary-balance-meta">
              <span>Compras</span>
              <strong class="money-neg">{{ fmtMoneyBR(-totalCompras) }}</strong>
            </div>
            <div class="summary-balance-meta summary-balance-meta--divider">
              <span>Pagamentos</span>
              <strong class="money-pos">{{ fmtMoneyBR(totalPagamentos) }}</strong>
            </div>
          </div>

          <div class="summary-card">
            <div class="summary-flow-grid">
              <div class="summary-flow-item">
                <span>Compras no período</span>
                <strong class="money-neg">{{ fmtMoneyBR(-totalCompras) }}</strong>
              </div>
              <div class="summary-flow-item">
                <span>Pagamentos</span>
                <strong class="money-pos">{{ fmtMoneyBR(totalPagamentos) }}</strong>
              </div>
            </div>
          </div>

          <div class="summary-card">
            <div class="label">Maior compra</div>
            <div class="value" :class="classMoney(maiorCompra?.valor ?? 0)">
              {{ fmtMoneyBR(maiorCompra?.valor ?? 0) }}
            </div>
            <div class="summary-balance-meta">
              <span class="summary-merchant">{{ maiorCompra?.detalhe ?? "Sem compras" }}</span>
              <strong>{{ maiorCompra ? fmtDateBR(maiorCompra.data) : "—" }}</strong>
            </div>
          </div>
        </div>

        <v-data-table
          class="tx-table"
          :headers="tableHeaders"
          :items="rows"
          :loading="loading"
          v-model:sort-by="sortBy"
          must-sort
          item-value="id"
          :items-per-page="-1"
          hide-default-footer
          hover
        >
          <template #no-data>
            <div class="tx-empty">
              <p v-if="hasFilter" class="tx-empty-text">Nenhuma compra neste filtro.</p>
              <p v-else class="tx-empty-text">Ainda sem compras no cartão.</p>
              <div class="tx-empty-actions">
                <v-btn
                  v-if="hasFilter"
                  variant="outlined"
                  size="small"
                  prepend-icon="mdi-eraser"
                  @click="limparFiltros"
                >
                  Limpar filtros
                </v-btn>
                <v-btn
                  v-else
                  color="primary"
                  size="small"
                  prepend-icon="mdi-upload"
                  @click="showImport = true"
                >
                  Importar CSV
                </v-btn>
              </div>
            </div>
          </template>
          <template #item.data="{ item }">{{ fmtDateBR(item.data) }}</template>
          <template #item.detalhe="{ item }">
            <v-text-field
              v-if="editingDetalheId === item.id"
              v-model="detalheDraft"
              density="compact"
              hide-details
              autofocus
              @blur="commitDetalhe(item)"
              @keydown.enter.prevent="commitDetalhe(item)"
              @keydown.esc.prevent="cancelDetalhe"
            />
            <span
              v-else
              class="editable-cell"
              role="button"
              tabindex="0"
              title="Clique para editar"
              @click="startEditDetalhe(item)"
              @keydown.enter.prevent="startEditDetalhe(item)"
            >
              {{ item.detalhe || item.titulo || "—" }}
            </span>
          </template>
          <template #item.parcela="{ item }">
            <span class="parcela-cell">{{ item.parcela || "—" }}</span>
          </template>
          <template #item.categoriaId="{ item }">
            <v-autocomplete
              v-if="editingCategoriaId === item.id"
              :model-value="item.categoriaId"
              v-model:menu="categoriaMenuOpen"
              :items="categoryOptions"
              item-title="label"
              item-value="value"
              density="compact"
              hide-details
              autofocus
              :menu-props="{ zIndex: 2500 }"
              @update:model-value="(v) => commitCategoria(item, v as string)"
              @keydown.esc.prevent="cancelCategoria"
            />
            <button
              v-else
              type="button"
              class="cat-pill"
              :style="{ '--cat-color': categoryPillColor(item.categoriaId, ref_.categories) }"
              :title="'Clique para trocar (' + categoryCode(item.categoriaId, ref_.categories) + ')'"
              @click="startEditCategoria(item)"
            >
              <span class="cat-pill-dot" aria-hidden="true" />
              <span class="cat-pill-nome">{{ categoryPillLabel(item.categoriaId, ref_.categories) }}</span>
            </button>
          </template>
          <template #item.valor="{ item }">
            <v-number-input
              v-if="editingValorId === item.id"
              v-model="valorDraft"
              :precision="2"
              control-variant="hidden"
              density="compact"
              hide-details
              class="value-editor"
              autofocus
              @blur="commitValor(item)"
              @keydown.enter.prevent="commitValor(item)"
              @keydown.esc.prevent="cancelValor"
            />
            <span
              v-else
              class="editable-cell money-cell"
              :class="classMoney(item.valor)"
              role="button"
              tabindex="0"
              title="Clique para editar"
              @click="startEditValor(item)"
              @keydown.enter.prevent="startEditValor(item)"
            >
              {{ fmtMoneyBR(item.valor) }}
            </span>
          </template>
          <template #item.actions="{ item }">
            <div class="row-actions">
              <v-btn
                icon="mdi-delete"
                variant="text"
                color="error"
                size="small"
                aria-label="Excluir"
                title="Excluir compra"
                @click="onDelete(item)"
              />
            </div>
          </template>
        </v-data-table>

        <div class="tx-footer">
          <span class="tx-count">
            {{ resumo.qtd }} {{ resumo.qtd === 1 ? "lançamento" : "lançamentos" }}
          </span>
        </div>
      </div>
    </div>

    <CreditCardImportModal v-model:visible="showImport" @imported="onImportFinished" />
    <CreditCardTransactionModal
      v-model:visible="showManual"
      @created="onTransactionSaved"
      @updated="onTransactionSaved"
    />
  </section>
</template>

<style scoped>
section {
  height: 100%;
}

.tx-shell {
  display: grid;
  grid-template-columns: 48px 280px minmax(0, 1fr);
  gap: 0;
  align-items: stretch;
  height: 100%;
}

.tx-shell--no-panel {
  grid-template-columns: 48px minmax(0, 1fr);
}

.activity-bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0;
  border-right: 1px solid var(--app-border);
  background: var(--app-surface);
}

.activity-item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--app-text-muted);
  cursor: pointer;
  position: relative;
  font-size: 1.1rem;
  transition: color 120ms, background 120ms;
}

.activity-item:hover {
  color: var(--app-text);
}

.activity-item--active {
  color: var(--app-primary);
}

.activity-item--active::before {
  content: "";
  position: absolute;
  left: 0;
  top: 4px;
  bottom: 4px;
  width: 2px;
  background: var(--app-primary);
  border-radius: 0 2px 2px 0;
}

.side-panel {
  border-right: 1px solid var(--app-border);
  background: var(--app-surface);
  overflow: hidden;
  min-height: 0;
}

.side-card {
  display: flex;
  flex-direction: column;
}

.side-card-header,
.filters-card-header {
  padding: 0.8rem 1rem;
  border-bottom: 1px solid var(--app-border);
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--app-text-muted);
}

.filters-body {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1rem;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.filter-label {
  font-size: 0.75rem;
  color: var(--app-text-muted);
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.filter-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.side-empty {
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: var(--app-text-muted);
}

.side-empty-link {
  color: var(--app-primary);
  font-size: 0.85rem;
}

.cat-list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow-y: auto;
}

.cat-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 1rem;
  border-left: 3px solid transparent;
  border-bottom: 1px solid var(--app-border);
  cursor: pointer;
  font-size: 0.85rem;
}

.cat-item:hover,
.cat-item--active {
  background: var(--app-highlight);
}

.cat-id {
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
  min-width: 0;
}

.cat-nome {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cat-qtd {
  font-size: 0.72rem;
  color: var(--app-text-muted);
}

.cat-valor {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.center-col {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
  min-height: 0;
  padding: 1rem 1.5rem;
  overflow-y: auto;
  height: 100%;
}

.actions-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.summary-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
}

.summary-card {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
  padding: 0.85rem 1rem;
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius-surface);
  background: var(--app-surface);
}

.summary-card .label {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--app-text-muted);
  text-align: right;
}

.summary-card .value {
  font-size: 1.25rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.summary-balance-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.76rem;
  color: var(--app-text-muted);
}

.summary-balance-meta strong {
  font-size: 0.8rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--app-text);
}

.summary-balance-meta strong.money-pos {
  color: #16a34a;
}

.summary-balance-meta strong.money-neg {
  color: #dc2626;
}

.summary-balance-meta--divider {
  padding-top: 0.25rem;
  border-top: 1px dashed var(--app-border);
}

.summary-merchant {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.summary-flow-grid {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.summary-flow-item {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.15rem;
  text-align: right;
}

.summary-flow-item span {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--app-text-muted);
}

.summary-flow-item strong {
  font-size: 1rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.tx-table {
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius-surface);
  overflow: hidden;
  background: var(--app-surface);
}

.tx-table :deep(thead th) {
  position: sticky;
  top: 0;
  z-index: 2;
  background: var(--app-surface) !important;
  border-bottom: 1px solid var(--app-border) !important;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--app-text-muted) !important;
  box-shadow: none !important;
}

.tx-table :deep(tbody tr:nth-child(even)) {
  background: rgba(28, 25, 23, 0.025);
}

.tx-table :deep(tbody tr:hover) {
  background: var(--app-highlight) !important;
}

.tx-table :deep(td) {
  border-bottom-color: rgba(28, 25, 23, 0.06) !important;
}

.tx-table :deep(.v-data-table__td) {
  font-size: 0.875rem;
}

.editable-cell {
  display: inline-block;
  width: 100%;
  padding: 0.25rem 0;
  border-radius: 0.25rem;
  cursor: text;
  transition: background 120ms;
}

.editable-cell:hover {
  background: var(--app-highlight);
  outline: 1px dashed var(--app-border);
  outline-offset: 2px;
}

.editable-cell:focus-visible {
  outline: 2px solid var(--app-primary);
  outline-offset: 2px;
}

.money-cell {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

:deep(.value-editor) {
  max-width: 140px;
  margin-left: auto;
}

.parcela-cell {
  font-size: 0.82rem;
  color: var(--app-text-muted);
  white-space: nowrap;
}

.row-actions {
  display: flex;
  gap: 0.15rem;
  align-items: center;
}

.cat-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--cat-color, #94a3b8) 30%, #e4e9f0);
  background: color-mix(in srgb, var(--cat-color, #94a3b8) 12%, #ffffff);
  color: #1f2937;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  max-width: none;
  white-space: nowrap;
  transition:
    background 120ms ease,
    border-color 120ms ease,
    box-shadow 120ms ease;
}

.cat-pill:hover {
  border-color: color-mix(in srgb, var(--cat-color, #94a3b8) 55%, #e4e9f0);
  background: color-mix(in srgb, var(--cat-color, #94a3b8) 18%, #ffffff);
}

.cat-pill:focus-visible {
  outline: none;
  border-color: var(--cat-color, var(--app-primary));
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--cat-color, #1e5aa8) 22%, transparent);
}

.cat-pill-dot {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--cat-color, #94a3b8);
}

.tx-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 2.5rem 1rem;
}

.tx-empty-text {
  margin: 0;
  color: var(--app-text-muted);
  font-size: 0.9rem;
}

.tx-empty-actions {
  display: flex;
  gap: 0.5rem;
}

.tx-footer {
  display: flex;
  justify-content: flex-end;
  padding: 0.35rem 0.75rem;
}

.tx-count {
  font-size: 0.75rem;
  color: var(--app-text-muted);
  font-style: italic;
}

@media (max-width: 900px) {
  .tx-shell {
    grid-template-columns: 48px minmax(0, 1fr);
  }

  .side-panel {
    display: none;
  }

  .summary-cards {
    grid-template-columns: 1fr;
  }

  .center-col {
    padding: 0.75rem;
  }
}
</style>
