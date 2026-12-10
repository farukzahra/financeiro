import { test, expect } from "@playwright/test";
import path from "node:path";
import {
  CAT_OUTROS,
  createMockApiState,
  mockAuthenticatedApp,
  mockCreditCardPreviewItem,
} from "./fixtures/mock-api";

test.describe("Cartão de crédito", () => {
  test("aba do cartão lista os lançamentos e mostra a fatura", async ({ page }) => {
    const state = createMockApiState();
    await mockAuthenticatedApp(page, state);

    await page.goto("/");
    await page.getByRole("link", { name: "Cartão" }).click();

    await expect(page).toHaveURL(/\/cartao$/);
    await expect(page.getByText("Fatura atual")).toBeVisible();
    await expect(page.locator(".tx-table").getByText("Shopee *Agfarma")).toBeVisible();
    await expect(page.getByText("Nubank")).toBeVisible();
  });

  test("importa a fatura, permite editar o estabelecimento e salva o novo nome", async ({
    page,
  }) => {
    const state = createMockApiState();
    let confirmPayload: {
      itens: { chave: string; detalhe: string; categoriaId: string }[];
    } | null = null;

    await mockAuthenticatedApp(page, state);
    await page.route("**/api/credit-card/imports/confirm", async (route) => {
      confirmPayload = route.request().postDataJSON() as typeof confirmPayload;
      await route.fallback();
    });

    await page.goto("/");
    await page.getByRole("link", { name: "Cartão" }).click();
    await page.getByRole("button", { name: "Importar CSV" }).click();

    await expect(page.getByText("Importar fatura do cartão")).toBeVisible();
    const csvPath = path.resolve(
      process.cwd(),
      "../../exemplo_input/NU_941505780_01JUN2026_07JUN2026.csv",
    );
    await page.locator('input[type="file"]').setInputFiles(csvPath);

    await expect(page.getByText("Novas: 1")).toBeVisible();
    const detalhe = page.getByLabel("Estabelecimento da compra").first();
    await expect(detalhe).toHaveValue("Shopee *Shpstecnologia");
    await detalhe.fill("SHOPEE NOVA");

    await page.locator(".v-data-table thead .v-checkbox-btn").click();
    await page.getByRole("button", { name: /Confirmar \(1\)/ }).click();

    await expect.poll(() => confirmPayload?.itens[0]?.detalhe).toBe("SHOPEE NOVA");
    await expect.poll(() => confirmPayload?.itens[0]?.chave).toBe(
      mockCreditCardPreviewItem.chave,
    );
    await expect.poll(() =>
      state.creditCardTransactions.some((t) => t.detalhe === "SHOPEE NOVA"),
    ).toBe(true);
    await expect(page.getByText("SHOPEE NOVA")).toBeVisible();
  });

  test("cria lançamento manual pela aba do cartão", async ({ page }) => {
    const state = createMockApiState();
    await mockAuthenticatedApp(page, state);

    await page.goto("/cartao");
    await page.getByRole("button", { name: "Nova transação" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Nova transação do cartão")).toBeVisible();

    await dialog.locator(".v-number-input input").fill("150");
    await dialog.getByPlaceholder("Ex.: Mercado Central").fill("Mercado do Cartão");
    await dialog.locator(".v-autocomplete").click();
    await page
      .locator(".v-overlay__content .v-list-item")
      .filter({ hasText: "Outros" })
      .click();
    await dialog.getByRole("button", { name: "Salvar" }).click();

    await expect
      .poll(
        () =>
          state.creditCardTransactions.find(
            (t) => t.detalhe === "Mercado do Cartão",
          )?.valor,
      )
      .toBe("-150.00");
    expect(
      state.creditCardTransactions.find((t) => t.detalhe === "Mercado do Cartão")
        ?.categoriaId,
    ).toBe(CAT_OUTROS);
    await expect(page.locator(".tx-table").getByText("Mercado do Cartão")).toBeVisible();
  });
});
