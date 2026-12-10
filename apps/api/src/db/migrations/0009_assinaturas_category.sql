INSERT INTO "category" ("code", "descricao", "ativa")
VALUES ('ASSINATURAS', 'Assinaturas e recorrências', true)
ON CONFLICT ("code") DO UPDATE SET "descricao" = EXCLUDED."descricao";
