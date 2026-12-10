import { describe, expect, it } from "vitest";
import {
  cartaoFromFilename,
  parseCreditCardAmount,
  parseCreditCardCsv,
  parseCreditCardDate,
  splitParcela,
} from "./credit-card-parser.js";

function csv(lines: string[]): Buffer {
  return Buffer.from(["date,title,amount", ...lines].join("\n"), "utf-8");
}

describe("credit card parser", () => {
  it("le valores no formato brasileiro inclusive negativos", () => {
    expect(parseCreditCardAmount("39,90")).toBe(39.9);
    expect(parseCreditCardAmount("- 1.178,23")).toBe(-1178.23);
    expect(parseCreditCardAmount("1.234,56")).toBe(1234.56);
  });

  it("aceita data ISO e dd/mm/aaaa", () => {
    expect(parseCreditCardDate("2026-12-09")).toBe("2026-12-09");
    expect(parseCreditCardDate("09/12/2026")).toBe("2026-12-09");
  });

  it("separa a parcela do nome do estabelecimento", () => {
    expect(splitParcela("Mercadolivre*Mercadol - Parcela 4/4")).toEqual({
      detalhe: "Mercadolivre*Mercadol",
      parcela: "Parcela 4/4",
    });
    expect(splitParcela("Shopee *Agfarma")).toEqual({
      detalhe: "Shopee *Agfarma",
      parcela: null,
    });
  });

  it("extrai o nome do cartao do arquivo", () => {
    expect(cartaoFromFilename("Nubank_2026-12-17.csv")).toBe("Nubank");
    expect(cartaoFromFilename("C:/tmp/Nubank (1).csv")).toBe("Nubank");
  });

  it("converte compras em negativas e pagamentos em positivas", () => {
    const parsed = parseCreditCardCsv(
      csv([
        '2026-12-09,Shopee *Agfarma,"39,90"',
        '2026-12-05,"IOF de ""Openai* Chatgpt Subscr""","3,63"',
        '2026-11-17,Pagamento recebido,"- 1.178,23"',
        '2026-11-10,Mercadolivre*Mercadol - Parcela 4/4,"164,90"',
      ]),
    );

    expect(parsed.periodoInicio).toBe("2026-11-10");
    expect(parsed.periodoFim).toBe("2026-12-09");
    expect(parsed.rows).toHaveLength(4);
    expect(parsed.rows[0]).toMatchObject({
      data: "2026-12-09",
      valor: "-39.90",
      tipo: "Compra",
      detalhe: "Shopee *Agfarma",
      parcela: null,
      chaveNormalizada: "SHOPEE *AGFARMA",
    });
    expect(parsed.rows[1].titulo).toBe('IOF de "Openai* Chatgpt Subscr"');
    expect(parsed.rows[2]).toMatchObject({ valor: "1178.23", tipo: "Pagamento" });
    expect(parsed.rows[3]).toMatchObject({
      detalhe: "Mercadolivre*Mercadol",
      parcela: "Parcela 4/4",
      valor: "-164.90",
    });
  });

  it("gera chaves distintas para linhas repetidas no mesmo arquivo", () => {
    const line = '2026-12-09,Shopee *Shpstecnologia,"25,99"';
    const parsed = parseCreditCardCsv(csv([line, line]));
    expect(parsed.rows[0].chave).not.toBe(parsed.rows[1].chave);
    expect(parsed.rows[0].chaveNormalizada).toBe("SHOPEE *SHPSTECNOLOGIA");
  });
});
