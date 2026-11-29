# Retomada do desenvolvimento — 21/11/2026

## Escopo e evidências

Revisão do histórico disponível nesta conversa, commits, árvore remota e CI. Não representa acesso a todas as conversas de outras sessões. O terminal do ambiente falhou ao iniciar nesta retomada; não foi possível verificar checkout/alterações locais nem executar testes locais. As alterações deste lote partem exclusivamente do HEAD remoto da PR #12, sem substituir arquivos de outro checkout.

- Main: `6f42a06`, merge da PR #10; PR #9 melhorou a home.
- PR #8 integrada em `0ff86bc`; CI `43225538727` aprovada.
- PR #12: branch `feat/task-04c-provisioning`, draft; HEAD revisado `df00a1a9eaf370cb01b9ab0a70984affe545e187`.
- CI desse HEAD: [44911997216](https://github.com/thiagocanali/pagino/actions/runs/44911997216), completed/success. Não comprova entrega completa nem homologação remota.

## Estado efetivo

A main contém documentação, Nuxt/Nitro, persistência/RLS, autenticação e recuperação/verificação local de e-mail. A arquitetura mantém Better Auth como única identidade; a branch 04-C documenta a direção posterior para Neon PostgreSQL, sem substituir a identidade por Neon Auth. A escolha de armazenamento de mídias exige confirmação própria; não inferir que PostgreSQL também entrega object storage.

Na PR #12, o serviço offline provisiona instituição/site/convite/auditoria com idempotência e entrega serializada. Roles LOGIN NOINHERIT delegam às roles restritas e verificam grants. As migrations 0007/0008 estão no journal: executor dedicado valida sessão no PostgreSQL e a função de elegibilidade permite cadastro apenas para convite enviado, ativo, não usado e não expirado.

`registerInvitedOwner` cria credenciais com hash Better Auth e usuário não verificado, sem membership. Integração existente em `tests/integration/auth.test.ts` exercita cadastro concorrente, verificação, login e aceite interno com cookie real. Isso é teste de serviço com PostgreSQL real, não jornada de navegador para onboarding.

**O endpoint POST /api/invitations/accept continua 503**, e não há endpoint/página de cadastro por convite. Portanto 04-C permanece incompleta e a PR continua draft. A descrição histórica da PR e trechos anteriores do roadmap que dizem que o executor interno ainda não existe foram superados pelos commits 6b46137, 9e43fb7 e df00a1a; o bloqueio HTTP continua correto.

## Continuação deste lote

1. Cobrir rejeição do cadastro para entrega pending/failed.
2. Cobrir expiração e consumo anterior sem criação de identidade ou membership.
3. Cobrir instituição suspensa e token incorreto.
4. Provar que lookup de elegibilidade não expõe usuários/convites nem concede EXECUTE aos runtimes.
5. Cobrir payloads de promoção, entrada inválida e ausência de transporte de verificação.
6. Consolidar evidências e próximos passos na mesma PR; validar CI no novo HEAD.

Nenhum endpoint foi habilitado, segredo configurado, migration remota aplicada ou deploy solicitado neste lote. Resultados novos só são aprovados após CI do SHA correspondente.

## Próximo incremento funcional

Conectar a jornada pública exclusivamente por convite: endpoint de cadastro e página para token em fragmento; origem/CSRF, limite de corpo, rate limit persistente, respostas sem enumeração e logs sem segredo; envio de verificação pelo transporte existente; retorno ao login/aceite com sessão real; habilitação do aceite somente após matriz negativa e E2E desktop/mobile. Completar CLI operacional e snapshots Drizzle sem drift. Revisar privilégios explicitamente antes de remover draft.

Depois: 04-D equipe/permissões; 05 configurações; 06 institutional-classic; 07 CMS/eventos/mídias/publicação; 08 auditoria operacional e piloto. Não refazer login, recuperação ou provisionamento já existentes.

## Lote HTTP preparatório — 26/11/2026

Configuração privada do executor, tratamento fail-closed de AccessError 503, buckets persistentes reservados para convites e parser HTTP com origem exata, método, MIME e limite de bytes durante leitura. Oito testes unitários novos. O parser ainda não está conectado a endpoints; mapear seus status HTTP explicitamente no próximo incremento. Aceite público permanece 503. CI do novo HEAD necessária; sem migration, credenciais ou deploy.

## Lote HTTP — 29/11/2026

CI 45756384925 aprovada no HEAD f35d1be; CI estratégica 45756338141 aprovada em a8223a8. Cadastro e aceite agora possuem adaptadores HTTP, schemas estritos, rate limit persistente e mapeamento de erros sem detalhes internos. Ambos fechados por padrão, exigem flag booleana privada e URL dedicada. Cadastro não envia e-mail automaticamente: a jornada deve usar o endpoint existente de verificação. Ainda faltam testes HTTP com configuração real, UI, E2E, revisão de segurança e homologação; manter draft e flag desabilitada em produção.

## Validação do controlador HTTP — 29/11/2026

CI 46301672070 aprovada no HEAD a75d043. Ampliação da integração PostgreSQL existente para exercitar o controlador HTTP com Request, cookie real, rejeição de origem e campos extras, ausência de sessão, limite persistente e separação de buckets, aceite e replay. A validação deste novo lote depende da CI; não equivale a teste do servidor Nitro com flag habilitada. Próximo: jornada E2E do servidor e interface. Sem deploy ou migration remota.
