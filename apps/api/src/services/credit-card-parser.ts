import Papa from "papaparse";
import path from "node:path";
import { createHash } from "node:crypto";
import { normalizarDetalhe } from "./normalize.js";

/** Linha do CSV de fatura do cartão Nubank (date,title,amount). */
export type CreditCardRow = {
  /** Hash estavel da linha: data + titulo + valor + ocorrencia no arquivo. */
  chave: string;
  data: string; // yyyy-mm-dd
  /** Compra negativa, pagamento/estorno positivo (mesma convencao do extrato). */
  valor: string;
  titulo: string;
  detalhe: string;
  parcela: string | null;
  tipo: "Compra" | "Pagamento" | "Estorno";
  chaveNormalizada: string;
};

export type CreditCardFileData = {
  rows: CreditCardRow[];
  periodoInicio: string;
  periodoFim: string;
};

const PARCELA_RE = /\s*-\s*(Parcela\s+\d+\s*\/\s*\d+)\s*$/i;
const DATA_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATA_BR_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;

type RawRow = Record<string, string>;

function pick(row: RawRow, ...names: string[]): string {
  for (const name of names) {
    const direct = row[name];
    if (direct !== undefined && direct !== "") return direct;
    const key = Object.keys(row).find((k) => k.trim().toLowerCase() === name.toLowerCase());
    if (key && row[key] !== "") return row[key];
  }
  return "";
}

function normalizeHeaderKeys(row: RawRow): RawRow {
  const out: RawRow = {};
  for (const [key, value] of Object.entries(row)) {
    out[key.replace(/^\uFEFF/, "").trim()] = value;
  }
  return out;
}

export function parseCreditCardAmount(raw: string): number {
  const cleaned = raw
    .replace(/\s/g, "")
    .replace(/^\+/, "")
    .replace(/[^\d,.-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  const n = Number(cleaned);
  if (!Number.isFinite(n)) throw new Error(`Valor invalido na fatura: ${raw}`);
  return n;
}

export function parseCreditCardDate(raw: string): string {
  const value = raw.trim();
  if (DATA_ISO_RE.test(value)) return value;
  const br = DATA_BR_RE.exec(value);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  throw new Error(`Data invalida na fatura: ${raw}`);
}

export function splitParcela(titulo: string): { detalhe: string; parcela: string | null } {
  const match = PARCELA_RE.exec(titulo);
  if (!match) return { detalhe: titulo.trim(), parcela: null };
  const detalhe = titulo.slice(0, match.index).trim();
  return { detalhe: detalhe || titulo.trim(), parcela: match[1] };
}

function classify(titulo: string, amount: number): CreditCardRow["tipo"] {
  if (amount >= 0) return "Compra";
  return /pagamento/i.test(titulo) ? "Pagamento" : "Estorno";
}

function chaveLinha(data: string, titulo: string, amount: number, ocorrencia: number): string {
  return createHash("sha256")
    .update(`${data}|${titulo}|${amount.toFixed(2)}|${ocorrencia}`)
    .digest("hex");
}

/** Extrai a bandeira/nome do cartao do nome do arquivo (ex.: Nubank_2026-12-17.csv). */
export function cartaoFromFilename(nomeArquivo: string): string {
  const base = path.basename(nomeArquivo).replace(/\.csv$/i, "");
  const match = /^([A-Za-zÀ-ÿ]+)/.exec(base);
  if (!match) return "Cartão";
  const nome = match[1];
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

export function parseCreditCardCsv(buffer: Buffer): CreditCardFileData {
  const text = buffer.toString("utf-8").replace(/^\uFEFF/, "");
  const result = Papa.parse<RawRow>(text, {
    header: true,
    skipEmptyLines: true,
  });
  if (result.errors.length) {
    throw new Error(`Erro ao parsear CSV do cartão: ${result.errors[0].message}`);
  }

  const rows: CreditCardRow[] = [];
  const ocorrencias = new Map<string, number>();

  for (const rawRow of result.data) {
    const row = normalizeHeaderKeys(rawRow);
    const dataRaw = pick(row, "date", "data");
    const tituloRaw = pick(row, "title", "titulo", "título", "descrição", "descricao");
    const valorRaw = pick(row, "amount", "valor");
    if (!dataRaw && !tituloRaw && !valorRaw) continue;

    const data = parseCreditCardDate(dataRaw);
    const titulo = tituloRaw.trim();
    const amount = parseCreditCardAmount(valorRaw);
    if (!titulo) throw new Error(`Linha sem descricao na fatura: ${data}`);

    const ocorrenciaKey = `${data}|${titulo}|${amount.toFixed(2)}`;
    const ocorrencia = ocorrencias.get(ocorrenciaKey) ?? 0;
    ocorrencias.set(ocorrenciaKey, ocorrencia + 1);

    const { detalhe, parcela } = splitParcela(titulo);
    const tipo = classify(titulo, amount);

    rows.push({
      chave: chaveLinha(data, titulo, amount, ocorrencia),
      data,
      valor: (-amount).toFixed(2),
      titulo,
      detalhe,
      parcela,
      tipo,
      chaveNormalizada: normalizarDetalhe(detalhe),
    });
  }

  if (!rows.length) throw new Error("CSV do cartão sem lançamentos.");

  const datas = rows.map((r) => r.data).sort();
  return {
    rows,
    periodoInicio: datas[0],
    periodoFim: datas[datas.length - 1],
  };
}
