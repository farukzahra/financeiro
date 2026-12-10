import type { ParsedRow } from "./parser.js";
import { TIPOS_AUTOMATICOS } from "./normalize.js";
import { resolveCategoryCodeAlias } from "./category-lookup.js";

export type RegraAplicada =
  | "dicionario"
  | "tipo_automatico"
  | "heuristica"
  | "fallback"
  | "manual";

export type CategoryRuleLite = {
  id: string;
  categoriaId: string;
  tipoPadrao: "substring" | "regex";
  padrao: string;
  prioridade: number;
};

export type CategorizedItem = ParsedRow & {
  categoriaSugerida: string;
  categoryRuleId: string | null;
  regraAplicada: RegraAplicada;
};

// Heuristicas leves (porte do autofill_categorias.REGRAS).
const HEURISTICS: Array<[string, string[]]> = [
  [
    "FARMACIA",
    [
      "FARMA",
      "DROGA",
      "DROGASIL",
      "PANVEL",
      "NISSEI",
      "HIPERFARMA",
      "PRONTOFARMA",
      "CALLFARMA",
      "RAIA",
    ],
  ],
  ["GASOLINA", ["AUTO POSTO", "POSTO ", "POSTO", "MALCA COMERCIO DE COMB"]],
  [
    "ALIMENTAÇÃO",
    [
      "RESTAURANTE",
      "LANCHES",
      "LANCHONETE",
      "PIZZA",
      "BURGER",
      "CHURRAS",
      "CAFETERIA",
      "CAFE ",
      "BAR E GRILL",
      "GRILL",
      "YAKISSOBA",
      "CHINA WOK",
      "POPEYES",
      "EMPORIO",
      "DOCERIA",
      "CONFEITARIA",
      "HORTIFRUTRI",
      "SACOLAO",
      "MERCADO",
      "MERCEARIA",
      "FESTVAL",
      "ATACADAO",
      "SUPERMERCADO",
      "ARMAZEM",
      "PADARIA",
      "BIG REAL",
    ],
  ],
  ["TRANSPORTE", ["ESTACIONAMENTO", "PARK PLATZ", "NIL PARK", "VALET"]],
  ["VIAGEM", ["HOTEL", "AIRBNB"]],
  [
    "COMPRAS",
    [
      "MATERIAIS DE CONST",
      "PAPELARIA",
      "TECIDOS",
      "MODAS",
      "BRINDES",
      "CYBERNET",
      "UNIFORMES",
      "TABACARIA",
      "CENTER PANOS",
      "CASA CHINA",
      "MP *",
      "JIM.COM",
    ],
  ],
  ["AGRO", ["AGRO", "AVIPEC"]],
];

function categorizarHeuristica(chave: string): string | null {
  const alvo = chave.toUpperCase();
  for (const [cat, keywords] of HEURISTICS) {
    for (const kw of keywords) {
      if (alvo.includes(kw)) return cat;
    }
  }
  return null;
}

/**
 * Pistas por estabelecimento, checadas antes das heuristicas genericas.
 * A ordem importa: assinaturas primeiro para "AMAZON PRIME" vencer "AMAZON",
 * e "MELIMAIS" vencer o heuristico generico "MP *".
 */
const MERCHANT_HINTS: Array<[string, string[]]> = [
  [
    "ASSINATURAS",
    [
      "OPENAI",
      "CHATGPT",
      "ANTHROPIC",
      "CLAUDE",
      "OLLAMA",
      "YOUTUBE",
      "GOOGLE*ONE",
      "GOOGLE ONE",
      "GOOGLE STORAGE",
      "DUOLINGO",
      "NETFLIX",
      "SPOTIFY",
      "DISNEY",
      "PRIME VIDEO",
      "AMAZON PRIME",
      "APPLE.COM",
      "ICLOUD",
      "PLANO NUCEL",
      "NUCEL",
      "MELIMAIS",
      "MELI+",
      "CONTABILIZEI",
      "DIRECT WIFI",
    ],
  ],
  [
    "COMPRAS",
    [
      "SHOPEE",
      "MERCADO LIVRE",
      "MERCADOLIVRE",
      "PLAYSTATION",
      "XBOX",
      "NINTENDO",
      "STEAM",
      "EPIC GAMES",
      "ALIEXPRESS",
      "AMAZON",
      "AMERICANAS",
      "MAGALU",
      "GOOGLE PLAY",
    ],
  ],
  ["TRANSPORTE", ["UBER", "99APP", "CABIFY"]],
  ["ALIMENTAÇÃO", ["IFOOD", "RAPPI", "UBER EATS"]],
];

function categorizarPistaDireta(chave: string): string | null {
  const alvo = chave.toUpperCase();
  for (const [cat, keywords] of MERCHANT_HINTS) {
    for (const kw of keywords) {
      if (alvo.includes(kw)) return cat;
    }
  }
  return null;
}

/**
 * IOF de compra internacional herda a categoria da compra original:
 * IOF de "Ollama" -> assinatura; IOF de "Steam" -> compras.
 */
function categorizarPistas(chave: string): string | null {
  if (chave.toUpperCase().startsWith("IOF")) {
    const quoted = /"([^"]+)"/.exec(chave);
    const alvo = quoted ? quoted[1] : chave.replace(/^IOF\s*(DE\s*)?/i, "").trim();
    if (alvo) return categorizarPistaDireta(alvo) ?? "COMPRAS";
  }
  return categorizarPistaDireta(chave);
}

export function categorizeOne(
  row: ParsedRow,
  rules: CategoryRuleLite[],
  existingCategoryIds: Set<string>,
): { categoria: string; ruleId: string | null; regra: RegraAplicada } {
  for (const r of rules) {
    if (r.tipoPadrao === "regex") {
      try {
        if (new RegExp(r.padrao, "i").test(row.chaveNormalizada)) {
          return { categoria: r.categoriaId, ruleId: r.id, regra: "dicionario" };
        }
      } catch {
        // regex invalido, ignora
      }
    } else if (row.chaveNormalizada.includes(r.padrao)) {
      return { categoria: r.categoriaId, ruleId: r.id, regra: "dicionario" };
    }
  }

  const hint = categorizarPistas(row.chaveNormalizada);
  const hintResolved = hint ? resolveCategoryCodeAlias(hint, existingCategoryIds) : null;
  if (hintResolved) {
    return { categoria: hintResolved, ruleId: null, regra: "heuristica" };
  }

  const auto = TIPOS_AUTOMATICOS[row.tipo];
  const autoResolved = auto ? resolveCategoryCodeAlias(auto, existingCategoryIds) : null;
  if (autoResolved) {
    return { categoria: autoResolved, ruleId: null, regra: "tipo_automatico" };
  }

  const heur = categorizarHeuristica(row.chaveNormalizada);
  const heurResolved = heur ? resolveCategoryCodeAlias(heur, existingCategoryIds) : null;
  if (heurResolved) {
    return { categoria: heurResolved, ruleId: null, regra: "heuristica" };
  }

  return { categoria: "OUTROS", ruleId: null, regra: "fallback" };
}

export function categorizeAll(
  rows: ParsedRow[],
  rules: CategoryRuleLite[],
  existingCategoryIds: Set<string>,
): CategorizedItem[] {
  const sorted = [...rules].sort((a, b) => a.prioridade - b.prioridade);
  return rows.map((row) => {
    const { categoria, ruleId, regra } = categorizeOne(row, sorted, existingCategoryIds);
    return {
      ...row,
      categoriaSugerida: categoria,
      categoryRuleId: ruleId,
      regraAplicada: regra,
    };
  });
}
