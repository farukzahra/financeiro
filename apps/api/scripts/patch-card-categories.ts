import "dotenv/config";
import { eq, ne } from "drizzle-orm";
import { db, sql } from "../src/db/client.js";
import {
  categories,
  categoryRules,
  creditCardTransactions,
} from "../src/db/schema.js";
import { categorizeOne, type CategoryRuleLite } from "../src/services/categorizer.js";
import { indexCategories } from "../src/services/category-lookup.js";

const ASSINATURAS = {
  code: "ASSINATURAS",
  descricao: "Assinaturas e recorrências",
};

/**
 * Reclassifica lancamentos de cartao que vieram de heuristica/fallback.
 * Linhas com regraAplicada = "manual" sao preservadas.
 */
async function main() {
  await db
    .insert(categories)
    .values({ ...ASSINATURAS, ativa: true })
    .onConflictDoUpdate({
      target: categories.code,
      set: { descricao: ASSINATURAS.descricao },
    });

  const allCategories = await db.select().from(categories);
  const catIndex = indexCategories(allCategories);
  const codes = catIndex.codes();

  const allRules = await db.select().from(categoryRules).where(eq(categoryRules.ativa, true));
  const rulesByUser = new Map<string, CategoryRuleLite[]>();
  for (const rule of allRules) {
    const list = rulesByUser.get(rule.userId) ?? [];
    list.push({
      id: rule.id,
      categoriaId: catIndex.codeOf(rule.categoriaId),
      tipoPadrao: rule.tipoPadrao as "substring" | "regex",
      padrao: rule.padrao,
      prioridade: rule.prioridade,
    });
    rulesByUser.set(rule.userId, list);
  }

  const rows = await db
    .select()
    .from(creditCardTransactions)
    .where(ne(creditCardTransactions.regraAplicada, "manual"));

  const porCategoria = new Map<string, number>();
  let updated = 0;

  for (const row of rows) {
    const rules = (rulesByUser.get(row.userId) ?? []).sort(
      (a, b) => a.prioridade - b.prioridade,
    );
    const result = categorizeOne(
      {
        identificador: row.id,
        data: row.data as unknown as string,
        valor: row.valor,
        descricaoRaw: row.titulo,
        tipo: row.tipo,
        detalhe: row.detalhe,
        chaveNormalizada: row.chaveNormalizada,
      },
      rules,
      codes,
    );
    const categoriaId = catIndex.resolveId(result.categoria);
    if (!categoriaId) continue;

    const code = catIndex.codeOf(categoriaId);
    porCategoria.set(code, (porCategoria.get(code) ?? 0) + 1);

    if (
      categoriaId === row.categoriaId &&
      result.regra === row.regraAplicada &&
      result.ruleId === row.categoryRuleId
    ) {
      continue;
    }

    await db
      .update(creditCardTransactions)
      .set({
        categoriaId,
        categoryRuleId: result.ruleId,
        regraAplicada: result.regra,
      })
      .where(eq(creditCardTransactions.id, row.id));
    updated += 1;
  }

  console.log(`Linhas analisadas: ${rows.length}`);
  console.log(`Linhas atualizadas: ${updated}`);
  for (const [code, qtd] of [...porCategoria.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${code}: ${qtd}`);
  }

  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
