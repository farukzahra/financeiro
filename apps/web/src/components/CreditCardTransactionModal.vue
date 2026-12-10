<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { useSnackbar } from "../composables/useSnackbar";
import { useReferenceStore } from "../stores/reference";
import {
  createCreditCardTransaction,
  patchCreditCardTransaction,
  type CreditCardTransaction,
} from "../lib/api";

const props = defineProps<{
  visible: boolean;
  editing?: CreditCardTransaction | null;
}>();
const emit = defineEmits<{
  (e: "update:visible", v: boolean): void;
  (e: "created", t: CreditCardTransaction): void;
  (e: "updated", t: CreditCardTransaction): void;
}>();

const ref_ = useReferenceStore();
const snackbar = useSnackbar();

const data = ref<Date | null>(new Date());
const tipo = ref<"Compra" | "Pagamento">("Compra");
const valor = ref<number | null>(null);
const detalhe = ref("");
const parcela = ref("");
const categoriaId = ref<string | null>(null);
const observacao = ref("");
const saving = ref(false);

const isEdit = computed(() => !!props.editing);
const dialogHeader = computed(() =>
  isEdit.value ? "Editar compra do cartão" : "Nova transação do cartão",
);

const tipoOptions = [
  { title: "Compra (-)", value: "Compra" },
  { title: "Pagamento / estorno (+)", value: "Pagamento" },
];

function parseIso(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

watch(
  () => props.visible,
  (v) => {
    if (!v) return;
    if (props.editing) {
      const e = props.editing;
      data.value = parseIso(e.data);
      valor.value = Math.abs(Number(e.valor));
      tipo.value = Number(e.valor) < 0 ? "Compra" : "Pagamento";
      detalhe.value = e.detalhe;
      parcela.value = e.parcela ?? "";
      categoriaId.value = e.categoriaId;
      observacao.value = e.observacao ?? "";
    } else {
      data.value = new Date();
      tipo.value = "Compra";
      valor.value = null;
      detalhe.value = "";
      parcela.value = "";
      categoriaId.value = null;
      observacao.value = "";
    }
  },
);

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

async function save() {
  if (!data.value || valor.value == null || !detalhe.value.trim() || !categoriaId.value) {
    snackbar.add({
      severity: "warn",
      summary: "Campos obrigatórios",
      detail: "Data, valor, estabelecimento e categoria são obrigatórios.",
      life: 3000,
    });
    return;
  }
  saving.value = true;
  try {
    const abs = Math.abs(valor.value);
    const signed = tipo.value === "Compra" ? -abs : abs;
    const body = {
      data: toIso(data.value),
      valor: signed.toFixed(2),
      detalhe: detalhe.value.trim(),
      tipo: tipo.value,
      parcela: parcela.value.trim() || null,
      categoriaId: categoriaId.value,
      observacao: observacao.value.trim() || null,
    };
    if (isEdit.value && props.editing) {
      const t = await patchCreditCardTransaction(props.editing.id, body);
      snackbar.add({ severity: "success", summary: "Atualizada", life: 1500 });
      emit("updated", t);
    } else {
      const t = await createCreditCardTransaction(body);
      snackbar.add({ severity: "success", summary: "Criada", life: 1500 });
      emit("created", t);
    }
    emit("update:visible", false);
  } catch (err) {
    snackbar.add({
      severity: "error",
      summary: "Erro ao salvar",
      detail: (err as Error).message,
      life: 3000,
    });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <v-dialog
    :model-value="visible"
    max-width="480"
    @update:model-value="emit('update:visible', $event)"
  >
    <v-card>
      <v-card-title>{{ dialogHeader }}</v-card-title>
      <v-card-text>
        <div class="form-grid">
          <div class="field">
            <label>Data *</label>
            <v-menu :close-on-content-click="false">
              <template #activator="{ props: menuProps }">
                <v-text-field
                  v-bind="menuProps"
                  :model-value="data ? data.toLocaleDateString('pt-BR') : ''"
                  readonly
                  prepend-inner-icon="mdi-calendar"
                />
              </template>
              <v-date-picker v-model="data" />
            </v-menu>
          </div>
          <div class="field">
            <label>Tipo</label>
            <v-select v-model="tipo" :items="tipoOptions" item-title="title" item-value="value" />
          </div>
          <div class="field full">
            <label>Estabelecimento *</label>
            <v-text-field v-model="detalhe" placeholder="Ex.: Mercado Central" />
          </div>
          <div class="field">
            <label>Valor (R$) *</label>
            <v-number-input
              v-model="valor"
              :min="0"
              :precision="2"
              control-variant="hidden"
              placeholder="0,00"
            />
          </div>
          <div class="field">
            <label>Parcela</label>
            <v-text-field v-model="parcela" placeholder="Ex.: 4/10" />
          </div>
          <div class="field full">
            <label>Categoria *</label>
            <v-autocomplete
              v-model="categoriaId"
              :items="ref_.categoryOptions"
              item-title="label"
              item-value="value"
              placeholder="Selecione"
            />
          </div>
          <div class="field full">
            <label>Observação</label>
            <v-textarea v-model="observacao" rows="2" auto-grow />
          </div>
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="emit('update:visible', false)">Cancelar</v-btn>
        <v-btn color="primary" prepend-icon="mdi-check" :loading="saving" @click="save">
          Salvar
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.field.full {
  grid-column: 1 / -1;
}
.field label {
  font-size: 0.75rem;
  opacity: 0.75;
}
</style>
