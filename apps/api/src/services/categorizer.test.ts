import { describe, expect, it } from "vitest";
import { categorizeOne, categorizeAll } from "./categorizer.js";
import type { ParsedRow } from "./parser.js";

const baseRow: ParsedRow = {
  identificador: "id-1",
  data: "2026-06-01",
  valor: "-10.00",
  descricaoRaw: "Compra - PADARIA TESTE",
  tipo: "Compra no débito",
  detalhe: "PADARIA TESTE",
  chaveNormalizada: "PADARIA TESTE",
};

const categoryCodes = new Set(["OUTROS", "ALIMENTAÇÃO", "PIX"]);

describe("categorizeOne", () => {
  it("aplica regra de substring com maior prioridade (menor numero)", () => {
    const rules = [
      {
        id: "rule-2",
        categoriaId: "OUTROS",
        tipoPadrao: "substring" as const,
        padrao: "PADARIA",
        prioridade: 200,
      },
      {
        id: "rule-1",
        categoriaId: "ALIMENTAÇÃO",
        tipoPadrao: "substring" as const,
        padrao: "PADARIA",
        prioridade: 10,
      },
    ].sort((a, b) => a.prioridade - b.prioridade);
    const result = categorizeOne(baseRow, rules, categoryCodes);
    expect(result).toEqual({
      categoria: "ALIMENTAÇÃO",
      ruleId: "rule-1",
      regra: "dicionario",
    });
  });

  it("usa heuristica quando nao ha regra e code existe no banco", () => {
    const result = categorizeOne(baseRow, [], categoryCodes);
    expect(result.categoria).toBe("ALIMENTAÇÃO");
    expect(result.regra).toBe("heuristica");
  });

  it("cai em OUTROS quando heuristica nao encontra match", () => {
    const row = { ...baseRow, chaveNormalizada: "SERVICO DESCONHECIDO XYZ" };
    const result = categorizeOne(row, [], categoryCodes);
    expect(result).toEqual({
      categoria: "OUTROS",
      ruleId: null,
      regra: "fallback",
    });
  });

  it("mapeia tipo Pix automatico para code PIX", () => {
    const row: ParsedRow = {
      ...baseRow,
      tipo: "Transferência enviada pelo Pix",
      detalhe: "João Silva",
      chaveNormalizada: "JOAO SILVA",
    };
    const result = categorizeOne(row, [], categoryCodes);
    expect(result.categoria).toBe("PIX");
    expect(result.regra).toBe("tipo_automatico");
  });
});

describe("categorizeAll", () => {
  it("retorna categoriaSugerida como code para cada linha", () => {
    const items = categorizeAll([baseRow], [], categoryCodes);
    expect(items).toHaveLength(1);
    expect(items[0].categoriaSugerida).toBe("ALIMENTAÇÃO");
    expect(items[0].regraAplicada).toBe("heuristica");
  });
});

describe("pistas de estabelecimento do cartão", () => {
  const codes = new Set([
    "OUTROS",
    "ALIMENTAÇÃO",
    "FARMACIA",
    "COMPRAS",
    "ASSINATURAS",
    "TRANSPORTE",
  ]);

  function cat(chave: string, tipo = "Compra") {
    return categorizeOne(
      { ...baseRow, tipo, chaveNormalizada: chave },
      [],
      codes,
    );
  }

  it("categoriza Shopee e Mercado Livre como compras, sem herdar mercado/farmácia", () => {
    expect(cat("SHOPEE *AGFARMA")).toMatchObject({ categoria: "COMPRAS", regra: "heuristica" });
    expect(cat("SHOPEE *SHPSTECNOLOGIA")).toMatchObject({ categoria: "COMPRAS" });
    expect(cat("MERCADOLIVRE*MERCADOL")).toMatchObject({ categoria: "COMPRAS" });
    expect(cat("MERCADO*MERCADOLIVRE")).toMatchObject({ categoria: "COMPRAS" });
  });

  it("categoriza jogos e Steam como compras", () => {
    expect(cat("EBN *PLAYSTATION")).toMatchObject({ categoria: "COMPRAS" });
    expect(cat("PAYPAL *STEAM GAMES")).toMatchObject({ categoria: "COMPRAS" });
    expect(cat("GOOGLE PLAY")).toMatchObject({ categoria: "COMPRAS" });
  });

  it("categoriza serviços recorrentes como assinaturas", () => {
    expect(cat("OPENAI* CHATGPT SUBSCR")).toMatchObject({ categoria: "ASSINATURAS" });
    expect(cat("OLLAMA")).toMatchObject({ categoria: "ASSINATURAS" });
    expect(cat("GOOGLE GOOGLE*ONE 14M")).toMatchObject({ categoria: "ASSINATURAS" });
    expect(cat("GOOGLE YOUTUBEPREMIUM")).toMatchObject({ categoria: "ASSINATURAS" });
    expect(cat("GOOGLE DUOLINGO LEARN")).toMatchObject({ categoria: "ASSINATURAS" });
    expect(cat("PLANO NUCEL")).toMatchObject({ categoria: "ASSINATURAS" });
    expect(cat("MP *MELIMAIS")).toMatchObject({ categoria: "ASSINATURAS" });
    expect(cat("CONTABILIZEI TECNOLOGI")).toMatchObject({ categoria: "ASSINATURAS" });
  });

  it("IOF herda a categoria da compra original", () => {
    expect(cat('IOF DE "OLLAMA"')).toMatchObject({ categoria: "ASSINATURAS" });
    expect(cat('IOF DE "PAYPAL *STEAM GAMES"')).toMatchObject({ categoria: "COMPRAS" });
    expect(cat('IOF DE "SHOPEE *X"')).toMatchObject({ categoria: "COMPRAS" });
    expect(cat("IOF DE COMPRA INTERNACIONAL")).toMatchObject({ categoria: "COMPRAS" });
  });

  it("mantém a heurística de mercado quando não há pista específica", () => {
    expect(cat("SUPERMERCADO CRUZ")).toMatchObject({ categoria: "ALIMENTAÇÃO" });
    expect(cat("PADARIA TESTE")).toMatchObject({ categoria: "ALIMENTAÇÃO" });
  });

  it("regra do usuário continua vencendo as pistas", () => {
    const result = categorizeOne(
      { ...baseRow, chaveNormalizada: "SHOPEE *AGFARMA" },
      [
        {
          id: "rule-shopee",
          categoriaId: "ALIMENTAÇÃO",
          tipoPadrao: "substring",
          padrao: "SHOPEE",
          prioridade: 10,
        },
      ],
      codes,
    );
    expect(result).toEqual({
      categoria: "ALIMENTAÇÃO",
      ruleId: "rule-shopee",
      regra: "dicionario",
    });
  });
});
