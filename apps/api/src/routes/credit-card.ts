import type { FastifyInstance } from "fastify";
import { createHash, randomUUID } from "node:crypto";
import { and, between, eq, gte, ilike, inArray, lte, or, sql as drizzleSql } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  categories,
  categoryRules,
  creditCardTransactions,
  creditCards,
  imports,
} from "../db/schema.js";
import {
  CreditCardConfirmRequestSchema,
  CreditCardTransactionCreateSchema,
  CreditCardTransactionUpdateSchema,
  type CreditCardPreviewResponse,
} from "@financeiro/shared";
import { categorizeAll, type CategoryRuleLite } from "../services/categorizer.js";
import { indexCategories } from "../services/category-lookup.js";
import { expandUploadsToCsv } from "../services/import-files.js";
import {
  cartaoFromFilename,
  parseCreditCardCsv,
} from "../services/credit-card-parser.js";
import { normalizarDetalhe } from "../services/normalize.js";
import { requireUser } from "../auth.js";

const MANUAL_IMPORT_HASH = "__manual_credit_card__";
const DEFAULT_CARD_NAME = "Nubank";

async function getOrCreateDefaultCard(userId: string) {
  const [existing] = await db
    .select()
    .from(creditCards)
    .where(and(eq(creditCards.userId, userId), eq(creditCards.ativo, true)))
    .orderBy(creditCards.criadoEm);
  if (existing) return existing;

  const [created] = await db
    .insert(creditCards)
    .values({ userId, nome: DEFAULT_CARD_NAME })
    .returning();
  return created;
}

async function getOrCreateManualImportId(userId: string): Promise<string> {
  const [existing] = await db
    .select({ id: imports.id })
    .from(imports)
    .where(
      and(
        eq(imports.userId, userId),
        eq(imports.kind, "credit_card"),
        eq(imports.hashSha256, MANUAL_IMPORT_HASH),
      ),
    );
  if (existing) return existing.id;

  const [created] = await db
    .insert(imports)
    .values({
      userId,
      kind: "credit_card",
      nomeArquivo: "__manual__",
      hashSha256: MANUAL_IMPORT_HASH,
      conta: "manual",
      periodoInicio: "1970-01-01",
      periodoFim: "1970-01-01",
      totalLinhas: 0,
    })
    .returning({ id: imports.id });
  return created.id;
}

async function loadCategoryContext(userId: string) {
  const allRules = await db.query.categoryRules.findMany({
    where: and(eq(categoryRules.userId, userId), eq(categoryRules.ativa, true)),
  });
  const allCategories = await db.query.categories.findMany();
  const catIndex = indexCategories(allCategories);
  const lite: CategoryRuleLite[] = allRules.map((r) => ({
    id: r.id,
    categoriaId: catIndex.codeOf(r.categoriaId),
    tipoPadrao: r.tipoPadrao as "substring" | "regex",
    padrao: r.padrao,
    prioridade: r.prioridade,
  }));
  return { catIndex, lite };
}

function hashBuffer(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

async function buildPreviewForCsv(
  userId: string,
  cardId: string,
  nomeArquivo: string,
  buffer: Buffer,
  ctx: Awaited<ReturnType<typeof loadCategoryContext>>,
) {
  const hashSha256 = hashBuffer(buffer);
  const parsed = parseCreditCardCsv(buffer);

  const [existingImport] = await db
    .select({ criadoEm: imports.criadoEm })
    .from(imports)
    .where(
      and(
        eq(imports.userId, userId),
        eq(imports.kind, "credit_card"),
        eq(imports.hashSha256, hashSha256),
      ),
    );

  const categorizados = categorizeAll(
    parsed.rows.map((row) => ({
      identificador: row.chave,
      data: row.data,
      valor: row.valor,
      descricaoRaw: row.titulo,
      tipo: row.tipo,
      detalhe: row.detalhe,
      chaveNormalizada: row.chaveNormalizada,
    })),
    ctx.lite,
    ctx.catIndex.codes(),
  );

  const chaves = parsed.rows.map((r) => r.chave);
  const existentes = chaves.length
    ? await db
        .select({ chave: creditCardTransactions.chave })
        .from(creditCardTransactions)
        .where(
          and(
            eq(creditCardTransactions.userId, userId),
            eq(creditCardTransactions.cardId, cardId),
            inArray(creditCardTransactions.chave, chaves),
          ),
        )
    : [];
  const existentesSet = new Set(existentes.map((e) => e.chave));

  return {
    metadata: {
      nomeArquivo,
      hashSha256,
      cartao: cartaoFromFilename(nomeArquivo),
      periodoInicio: parsed.periodoInicio,
      periodoFim: parsed.periodoFim,
      totalLinhas: parsed.rows.length,
      jaImportadoEm: existingImport ? existingImport.criadoEm.toISOString() : null,
    },
    itens: parsed.rows.map((row, index) => {
      const cat = categorizados[index];
      return {
        chave: row.chave,
        data: row.data,
        valor: row.valor,
        titulo: row.titulo,
        detalhe: row.detalhe,
        parcela: row.parcela,
        tipo: row.tipo,
        chaveNormalizada: row.chaveNormalizada,
        categoriaSugerida: cat.categoriaSugerida,
        categoryRuleId: cat.categoryRuleId,
        regraAplicada: cat.regraAplicada,
        jaExistente: existentesSet.has(row.chave),
        sourceHashSha256: hashSha256,
      };
    }),
  };
}

export async function registerCreditCardRoutes(app: FastifyInstance) {
  app.get<{
    Querystring: {
      from?: string;
      to?: string;
      category?: string | string[];
      q?: string;
    };
  }>("/credit-card/transactions", async (req, reply) => {
    const user = await requireUser(req, reply);
    const card = await getOrCreateDefaultCard(user.id);
    const { from, to, category, q } = req.query;
    const filters = [
      eq(creditCardTransactions.userId, user.id),
      eq(creditCardTransactions.cardId, card.id),
    ];

    if (from && to) filters.push(between(creditCardTransactions.data, from, to));
    else if (from) filters.push(gte(creditCardTransactions.data, from));
    else if (to) filters.push(lte(creditCardTransactions.data, to));

    const cats = Array.isArray(category) ? category : category ? [category] : [];
    if (cats.length) {
      const allCategories = await db.select().from(categories);
      const catIndex = indexCategories(allCategories);
      const resolved = cats
        .map((c) => catIndex.resolveId(c))
        .filter((c): c is string => Boolean(c));
      if (resolved.length) {
        filters.push(inArray(creditCardTransactions.categoriaId, resolved));
      }
    }

    if (q) {
      const like = `%${q}%`;
      filters.push(
        or(
          ilike(creditCardTransactions.titulo, like),
          ilike(creditCardTransactions.detalhe, like),
        )!,
      );
    }

    const rows = await db
      .select()
      .from(creditCardTransactions)
      .where(and(...filters))
      .orderBy(drizzleSql`${creditCardTransactions.data} desc`, creditCardTransactions.importadoEm);

    const [totalsRow] = await db
      .select({
        saldo: drizzleSql<string>`coalesce(sum(${creditCardTransactions.valor}), 0)`,
        ultimaData: drizzleSql<string | null>`max(${creditCardTransactions.data})::text`,
      })
      .from(creditCardTransactions)
      .where(
        and(
          eq(creditCardTransactions.userId, user.id),
          eq(creditCardTransactions.cardId, card.id),
        ),
      );

    let totalCompras = 0;
    let totalPagamentos = 0;
    for (const row of rows) {
      const v = Number(row.valor);
      if (v < 0) totalCompras += Math.abs(v);
      else if (v > 0) totalPagamentos += v;
    }

    return {
      cartao: {
        id: card.id,
        nome: card.nome,
        fechamentoDia: card.fechamentoDia,
        vencimentoDia: card.vencimentoDia,
        limite: card.limite,
        ativo: card.ativo,
      },
      itens: rows.map((r) => ({
        ...r,
        data: r.data as unknown as string,
        importadoEm: r.importadoEm.toISOString(),
      })),
      resumo: {
        faturaAtual: (-Number(totalsRow?.saldo ?? 0)).toFixed(2),
        totalCompras: totalCompras.toFixed(2),
        totalPagamentos: totalPagamentos.toFixed(2),
        qtd: rows.length,
        ultimaData: totalsRow?.ultimaData ?? null,
      },
    };
  });

  app.post("/credit-card/imports/preview", async (req, reply) => {
    const user = await requireUser(req, reply);
    const card = await getOrCreateDefaultCard(user.id);

    const uploads: Array<{ filename: string; buffer: Buffer }> = [];
    const parts = req.files();
    for await (const part of parts) {
      if (part.type !== "file") continue;
      uploads.push({ filename: part.filename, buffer: await part.toBuffer() });
    }
    if (!uploads.length) return reply.code(400).send({ error: "Arquivo obrigatorio" });

    let csvFiles;
    try {
      csvFiles = expandUploadsToCsv(uploads);
    } catch (err) {
      return reply.code(400).send({ error: (err as Error).message });
    }

    const ctx = await loadCategoryContext(user.id);
    const sources: CreditCardPreviewResponse["sources"] = [];
    const itens: CreditCardPreviewResponse["itens"] = [];
    const seen = new Set<string>();

    for (const csv of csvFiles) {
      let preview;
      try {
        preview = await buildPreviewForCsv(
          user.id,
          card.id,
          csv.nomeArquivo,
          csv.buffer,
          ctx,
        );
      } catch (err) {
        return reply.code(400).send({ error: (err as Error).message });
      }
      sources.push(preview.metadata);
      for (const item of preview.itens) {
        if (seen.has(item.chave)) continue;
        seen.add(item.chave);
        itens.push(item);
      }
    }

    return { sources, itens } satisfies CreditCardPreviewResponse;
  });

  app.post("/credit-card/imports/confirm", async (req, reply) => {
    const user = await requireUser(req, reply);
    const parsed = CreditCardConfirmRequestSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const card = await getOrCreateDefaultCard(user.id);
    const { metadata, itens } = parsed.data;
    const allCategories = await db.query.categories.findMany();
    const catIndex = indexCategories(allCategories);

    const result = await db.transaction(async (tx) => {
      const [imp] = await tx
        .insert(imports)
        .values({
          userId: user.id,
          kind: "credit_card",
          nomeArquivo: metadata.nomeArquivo,
          hashSha256: metadata.hashSha256,
          conta: metadata.cartao,
          periodoInicio: metadata.periodoInicio,
          periodoFim: metadata.periodoFim,
          totalLinhas: metadata.totalLinhas,
        })
        .returning();

      let inseridas = 0;
      let duplicadas = 0;
      for (const it of itens) {
        const categoriaId = catIndex.resolveId(it.categoriaId);
        if (!categoriaId) {
          throw new Error(`Categoria invalida: ${it.categoriaId}`);
        }
        const res = await tx
          .insert(creditCardTransactions)
          .values({
            userId: user.id,
            cardId: card.id,
            importId: imp.id,
            chave: it.chave,
            data: it.data,
            titulo: it.titulo,
            detalhe: it.detalhe,
            parcela: it.parcela,
            tipo: it.tipo,
            valor: it.valor,
            chaveNormalizada: normalizarDetalhe(it.detalhe),
            categoriaId,
            categoryRuleId: it.categoryRuleId,
            regraAplicada: it.regraAplicada,
          })
          .onConflictDoNothing({
            target: [
              creditCardTransactions.userId,
              creditCardTransactions.cardId,
              creditCardTransactions.chave,
            ],
          })
          .returning({ id: creditCardTransactions.id });
        if (res.length) inseridas++;
        else duplicadas++;
      }

      const totais = {
        totalLinhas: metadata.totalLinhas,
        totalNovas: itens.length,
        totalDuplicadas: duplicadas,
        totalImportadas: inseridas,
      };
      await tx.update(imports).set(totais).where(eq(imports.id, imp.id));
      return { importId: imp.id, ...totais };
    });

    return result;
  });

  app.post("/credit-card/transactions", async (req, reply) => {
    const user = await requireUser(req, reply);
    const parsed = CreditCardTransactionCreateSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const card = await getOrCreateDefaultCard(user.id);
    const importId = await getOrCreateManualImportId(user.id);
    const catIndex = indexCategories(await db.select().from(categories));
    const categoriaId = catIndex.resolveId(parsed.data.categoriaId);
    if (!categoriaId) return reply.code(400).send({ error: "Categoria invalida" });

    const d = parsed.data;
    const [created] = await db
      .insert(creditCardTransactions)
      .values({
        userId: user.id,
        cardId: card.id,
        importId,
        chave: randomUUID(),
        data: d.data,
        titulo: d.detalhe,
        detalhe: d.detalhe,
        parcela: d.parcela ?? null,
        tipo: d.tipo ?? "Compra",
        valor: d.valor,
        chaveNormalizada: normalizarDetalhe(d.detalhe),
        categoriaId,
        categoryRuleId: null,
        regraAplicada: "manual",
        observacao: d.observacao ?? null,
      })
      .returning();
    return created;
  });

  app.patch<{ Params: { id: string } }>(
    "/credit-card/transactions/:id",
    async (req, reply) => {
      const user = await requireUser(req, reply);
      const parsed = CreditCardTransactionUpdateSchema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

      const [current] = await db
        .select()
        .from(creditCardTransactions)
        .where(
          and(
            eq(creditCardTransactions.userId, user.id),
            eq(creditCardTransactions.id, req.params.id),
          ),
        );
      if (!current) return reply.code(404).send({ error: "Nao encontrada" });

      const updates: Record<string, unknown> = {};
      if (parsed.data.categoriaId !== undefined) {
        const catIndex = indexCategories(await db.select().from(categories));
        const resolved = catIndex.resolveId(parsed.data.categoriaId);
        if (!resolved) return reply.code(400).send({ error: "Categoria invalida" });
        updates.categoriaId = resolved;
        updates.categoryRuleId = null;
        updates.regraAplicada = "manual";
      }
      if (parsed.data.detalhe !== undefined) {
        updates.detalhe = parsed.data.detalhe;
        updates.chaveNormalizada = normalizarDetalhe(parsed.data.detalhe);
      }
      if (parsed.data.data !== undefined) updates.data = parsed.data.data;
      if (parsed.data.valor !== undefined) updates.valor = parsed.data.valor;
      if (parsed.data.tipo !== undefined) updates.tipo = parsed.data.tipo;
      if (parsed.data.parcela !== undefined) updates.parcela = parsed.data.parcela;
      if (parsed.data.observacao !== undefined) updates.observacao = parsed.data.observacao;
      if (!Object.keys(updates).length) return reply.code(400).send({ error: "Sem mudancas" });

      const [updated] = await db
        .update(creditCardTransactions)
        .set(updates)
        .where(
          and(
            eq(creditCardTransactions.userId, user.id),
            eq(creditCardTransactions.id, req.params.id),
          ),
        )
        .returning();
      return updated;
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/credit-card/transactions/:id",
    async (req, reply) => {
      const user = await requireUser(req, reply);
      const [removed] = await db
        .delete(creditCardTransactions)
        .where(
          and(
            eq(creditCardTransactions.userId, user.id),
            eq(creditCardTransactions.id, req.params.id),
          ),
        )
        .returning({ id: creditCardTransactions.id });
      if (!removed) return reply.code(404).send({ error: "Nao encontrada" });
      return { ok: true, id: removed.id };
    },
  );
}
