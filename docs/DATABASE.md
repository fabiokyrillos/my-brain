# Database Design

## Convenções

Todas as entidades do usuário carregam `user_id uuid not null`; horários usam `timestamptz`; conteúdo original é imutável por trigger; relações relevantes são normalizadas. RLS é habilitada e forçada. Cada tabela expõe somente as operações necessárias: registros append-only, de auditoria e controlados por workers usam RPCs validadas ou service role.

## Tabelas implementadas

- Identidade: `profiles`, `agent_preferences`.
- Conhecimento: `contexts`, `organizations`, `projects`, `people`, `person_relationships`, `person_contexts`, `person_projects`, `tags`, `entity_tags`. Desde `202611040104` (LB-M1, ADR-148), `contexts.kind` admite oito **áreas da vida** (`health`, `family`, `home`, `finance`, `travel`, `study`, `leisure`, `ideas`) além de `work`, `personal` e `custom`, com um contexto por área por dono (`contexts_user_life_area_idx`). O worker liga registros às áreas por `link_entry_life_area` (só `service_role`) e o dono ajusta a sensibilidade de um registro por `set_entry_sensitivity` (só `authenticated`); as duas auditam. Desde `202611160110` (LB-M5, ADR-191), `link_entry_life_area` não altera mais a sensibilidade (saúde e finanças não viram `private`) e `set_entry_sensitivity` foi removida; nada no banco escreve `entries.sensitivity`, e os valores existentes ficam como estão.
- Recuperação do chat: desde `202611040105` (LB-M3, ADR-150), `match_internal_knowledge` tem uma assinatura de quatro argumentos com `p_since`/`p_until` (inclusivo/exclusivo sobre `occurred_at`, aplicados em cada ramo antes do limite); a de dois argumentos delega a ela.
- Eventos: desde `202611040106` (LB-M2, ADR-152), `events` guarda o que acontece de X a Y (título, `starts_at`, `ends_at`, `all_day`, local, área, registro de origem, `status` confirmed/cancelled). Só leitura para o dono; escrita por `confirm_entry_event_candidates` (dos `eventCandidates` da leitura) e `cancel_event`; undo registrado no roteador.
- Envio de push de lembretes: desde `202612040111` (ADR-206), `private.dispatch_reminder_pushes()` roda a cada cinco minutos por `pg_cron` e pede ao `send-push`, uma vez por notificação de lembrete, a entrega correspondente. A memória de "já pedido" é o próprio `notification_deliveries`: o remetente grava uma linha para todo pedido que recebe, permitido ou recusado. Não cria tabela nem coluna.
- Aniversários: desde `202611050107` (LB-M4, ADR-156), `people` tem `birthday_month`, `birthday_day` e `birthday_year` (opcional), escritos só por `set_person_birthday`; `reminder_series.person_id` liga a série anual à pessoa (uma ativa por pessoa); apagar a pessoa encerra a série.
- Telemetria das sugestões: desde `202611060108` (B.7, ADR-161), `conversation_suggestion_shown.category` admite as oito categorias da derivação (`overdue_task`, `due_today`, `reminder_soon`, `birthday_soon`, `open_question`, `unreviewed_entry`, `person`, `project`) em vez de só `person`/`project`; a whitelist de chaves continua admitindo `category` e mais nada. **Aplicada no hospedado em 2026-11-06** (paridade 108 = 108).
- Sugestões escolhidas pelo modelo: desde `202611090109` (B.8, ADR-163), `public.conversation_suggestion_picks` guarda **uma linha por pessoa** (`user_id` PK), sobrescrita quando o dia muda: `local_day`, `picks` (jsonb, no máximo três pares `{category, id}` — sem texto, por CHECK e pela validação do escritor), `model` e `prompt_version`. RLS habilitada e forçada, leitura só do dono, nenhuma escrita direta; o único escritor é `public.record_conversation_suggestion_picks(date, jsonb, text, text)`, `security definer`, `search_path` vazio, que tira o dono de `auth.uid()`. Apagada em cascata com a conta. `conversation_suggestion_shown` ganha a chave opcional `source` (`derived` | `model`).
- Captura: `entries`, `entry_interpretations`, `entry_entities`.
- Trabalho: `tasks`, `task_dependencies`, `task_people`, `task_projects`, `task_contexts`, `reminders`, `pending_questions`.
- Inteligência: `memories`, `entry_embeddings`, `conversations`, `conversation_messages`.
- Conteúdo: `summaries`, `attachments`, `attachment_interpretations`, `entity_attachments`.
- Controle: `notifications`, `audit_logs`, `undo_operations`, `heartbeat_runs`, `jobs`.
- Custos de IA: `ai_model_pricing`, `ai_usage_events`.
- Comportamento de produto: `product_events`.
- Notificações push (Fase 2M fatia 2M.4b): `notification_consents`, `push_subscriptions`, `notification_deliveries`.

## Regras importantes

- `created_at` é ingestão; `occurred_at` é o momento do fato.
- Capturas retroativas marcam revisões sobrepostas como `outdated`.
- Pessoas, projetos e contextos que aparecem juntos criam associações temporais atuais.
- Tarefas confirmadas preservam `candidate_index`, hierarquia e vínculos normalizados.
- Undo cancela somente entidades criadas pela operação armazenada.
- Notificações usam `dedupe_key`; heartbeat registra inclusive execuções silenciosas, respeita o limite diário e permite exceção apenas para lembretes importantes.
- Relacionamentos concretos usam FKs compostas para impedir referências a entidades de outro usuário; `entry_entities`, `entity_attachments` e `entity_tags` validam ownership polimórfico por trigger.
- `ai_usage_events` é append-only, isolada por usuário e idempotente por request id; cada evento congela preços e custo ou permanece explicitamente `unpriced`.
- `product_events` é um ledger privado de comportamento do funil, separado de auditoria, jobs e custos de IA. Aceita apenas os **39 eventos** e propriedades versionadas em allowlist e nada mais. A contagem cresceu em quatro etapas e cada uma está na cadeia: os **17** originais (`202607170024`); **+2** na migration `202607210034` (`candidate_edit_started`/`candidate_edit_reset`, mais as contagens opcionais `editedCandidateCount`/`editedFieldCount` de `task_candidates_confirmed`, com bound cruzado validado em `private.require_task_candidates_confirmed_edit_counts`); **+3** na Fase 2D (`question_resolved`, `question_effect_previewed`, `question_reinterpret_applied`, migrations `202607230048`/`202607230049`/`202607230050`); **+4** na Fase 2E Slice 2E.7 (`task_command_previewed`, `task_command_disambiguated`, `task_command_applied`, `task_command_undone`, migration `202607280061`); e **+1** na Fase 2H fatia 2H.3 (`rate_limit_refused`, migration `202608070081` — evento próprio e não um `failureKind` dobrado sobre um evento existente, porque nenhum evento existente cobre "uma operação foi recusada antes de começar": `capture_save_failed` fala de um salvamento **tentado**, e uma recusa por ritmo significa que nada foi tentado. O literal `rate_limited` é deliberadamente distinto de `quota` (SH.6), do throttle de auth (SH.5), do ciclo de vida, do CAPTCHA e das falhas de provedor — quem lê o funil precisa poder dizer **qual** controle recusou); **+3** na Fase 2J fatia 2J.7 (`capture_mode_selected`, `voice_transcription_finished`, `attention_item_resolved`, migration `202608080086`); e **+3** na Fase 2K fatia 2K.8 (`conversation_answer_shown`, `conversation_memory_resolved`, `conversation_suggestion_shown`, migration `202608090088` — a **única** migration que a Fase 2K estava autorizada a gastar, destinada exatamente a isto por OD-2K-C. Toda propriedade é enum fechado ou booleano: não existe chave capaz de guardar uma pergunta, uma resposta, um trecho de fonte, ou o nome de uma pessoa ou de um projeto); e **+6** na Fase 2M fatia 2M.1 (`calendar_viewed`, `day_planned`, `day_review_opened`, `day_review_action_applied`, `notification_consent_changed`, `notification_suppressed`, migration `202608110090` — a **primeira** das **duas** migrations que ADR-105 alocou, **não transferíveis**, gasta **antes de qualquer producer existir** por `2M-METRICS-001`. A mesma migration amplia `product_events_surface_check` para admitir a superfície `calendar` que OD-2M-2 assinou. Seis nomes respondem quatro perguntas declaradas antes deles, e um único leitor as faz: `scripts/phase-2m-daily-cycle-funnel.mjs`. Toda propriedade é enum fechado ou uma contagem limitada, e **não existe chave capaz de guardar uma data ou um horário escolhido pelo usuário** — que é exatamente a forma que uma fase de calendário buscaria primeiro e a que `2M-METRICS-004` nomeia explicitamente). Usa `user_id` + `idempotency_key` para deduplicação e não admite captura original, resumo, títulos, respostas, evidências, prompts, conteúdo de arquivos ou erros brutos. *(A contagem dizia "19" até o encerramento da Fase 2F — correta antes da Fase 2D e obsoleta desde então; `src/lib/closeout/phase-2f-documentation.test.ts` agora extrai a lista do CHECK da cadeia e compara, para que a próxima ampliação reprove o build em vez de envelhecer o texto.)*
- A escrita em `product_events` ocorre somente por `record_product_event` (usuário autenticado) ou `record_product_event_for_user` (somente service role/worker). A leitura é RLS do próprio usuário; não há mutação direta para `authenticated` nem `service_role`.
- Eventos sintéticos de desenvolvimento/teste devem usar `is_synthetic = true` e ser removidos pelo cleanup descartável. A finalidade é observar a experiência, não criar histórico de domínio; a retenção máxima é 180 dias e o purge operacional deve existir antes do piloto.
- A migration `025` adiciona o tipo de job `interpret_entry` sem mudar o contrato de `process_attachment`. O payload é validado no banco: captura inicial contém apenas `entry_id` e `mode: initial`; reprocessamento adiciona somente `operation_key` validada. Conteúdo original, output de IA e detalhes internos não entram em `jobs.payload`.
- `capture_entry_async` grava `entries` e o job inicial na mesma transação e usa chave de idempotência por usuário. `enqueue_entry_reprocessing` exige ownership, é idempotente pela operation key e não altera a interpretação/revisão corrente. Ambas retornam somente recibos sanitizados.
- Claims de entrada são exclusivos de `service_role`: `claim_entry_interpretation_job` e `claim_next_entry_interpretation_job` aceitam somente jobs elegíveis e owned, validam tipo/payload, usam lease, attempts e `FOR UPDATE SKIP LOCKED`. A migration `025` não criou worker, dispatch ou uma nova tabela.
- A migration `026` (Slice 2X.4) estende `begin_entry_interpretation`, `fail_entry_interpretation`, `persist_entry_interpretation`, `begin_entry_reprocessing`, `persist_reprocessed_entry_interpretation` e `fail_entry_reprocessing` com um parâmetro opcional `p_service_user_id`, honrado somente quando o chamador é `service_role`; o caminho `auth.uid()` do fluxo síncrono não muda. Cada função foi recriada com `drop function` seguido de `create or replace function` sob o mesmo nome (mesmo padrão de `claim_attachment_job` na migration `019`), preservando exatamente um overload e nenhuma ambiguidade de assinatura para os chamadores existentes. A migration também habilita `pg_net` e agenda `my-brain-entry-dispatch` (`pg_cron`, a cada minuto) chamando a Edge Function `process-jobs` em modo `dispatch` via `net.http_post`, com URL e segredo lidos do Supabase Vault por nome — nenhum valor fica na migration ou no repositório; a consulta é guardada por `where exists`, portanto um tick de cron antes da configuração dos segredos é um no-op seguro.
- A migration `027` corrige uma regressão introduzida pela `025`: a constraint `jobs_interpret_entry_payload_check` referenciava `private.is_valid_entry_interpretation_job_payload`, cujo `execute` havia sido revogado de todos os papéis. O PostgreSQL verifica a ACL de uma função referenciada em uma CHECK constraint na inicialização do plano, não apenas quando o ramo é avaliado — então mesmo um insert de `process_attachment` (que deveria fazer o `OR` de tipo curto-circuitar em valor) falhava com `permission denied`, quebrando todo upload de arquivo desde a `025`. A correção substitui a CHECK constraint por um trigger `BEFORE INSERT OR UPDATE` com `WHEN (new.type = 'interpret_entry')`, cuja função é `SECURITY DEFINER`; disparo de trigger não exige que o papel que grava na tabela tenha `EXECUTE` na função disparada, então o validador privado permanece com seu `revoke all` original — nenhum privilégio foi ampliado.
- Slice 2X.5 não adiciona migration. `captureEntry` e `reprocessEntry` passam a chamar `capture_entry_async`/`enqueue_entry_reprocessing` como o único caminho de produção; os contratos, grants e comportamento dessas RPCs (e das seis estendidas por `p_service_user_id` na migration `026`) permanecem exatamente os já documentados e verificados nas migrations `025`/`026`/`027`.
- A migration `028` (Slice 2X.7) liga a confirmação de candidato à interpretação atual. `entry_interpretations.is_record_only` passa a ser persistido (falso em `persist_entry_interpretation`/`persist_reprocessed_entry_interpretation`, igual ao patch em `correct_entry_interpretation`, copiado do snapshot em `undo_operation`); antes disso `record-only` só existia como efeito transitório sobre o `status` calculado, nunca como coluna consultável. `tasks` ganha `source_interpretation_id` (FK composta `(user_id, id)` para `entry_interpretations`) e `operation_key`; o backfill é conservador — só preenche `source_interpretation_id` para tarefas de entradas com exatamente uma interpretação já criada, deixando `null` (proveniência não inventada) quando há histórico de correção/reprocessamento. A constraint única antiga `(source_entry_id, candidate_index)` é substituída por dois índices únicos parciais: um preservando o comportamento legado quando `source_interpretation_id is null`, outro autoritativo por `(source_interpretation_id, candidate_index)` — sem essa mudança, um candidato legítimo no mesmo índice de uma versão mais nova nunca conseguia materializar, pois colidia silenciosamente com a linha da versão antiga via `ON CONFLICT DO NOTHING`. A nova RPC `confirm_entry_task_candidates` exige o `id` da interpretação que a UI declara como atual, recusa interpretações `record-only`, e é idempotente por `operation_key`; `confirm_entry_tasks` permanece como RPC de compatibilidade (sem novo consumidor), apenas com o alvo do `ON CONFLICT` ajustado ao novo índice parcial legado.
- Exercitar `confirm_entry_tasks`/`confirm_entry_task_candidates` como papel `authenticated` real (não apenas via `service_role` ou pgTAP) contra o projeto linkado revelou que a RPC pré-existente `confirm_entry_tasks` nunca havia funcionado para um usuário autenticado real: era `SECURITY INVOKER` mas fazia `SELECT ... FOR UPDATE` em `entry_interpretations` (sem `UPDATE` grant para `authenticated`, propositalmente, pois interpretações são imutáveis) e inseria em `undo_operations`/`audit_logs` (sem `INSERT` grant para `authenticated`, pois são tabelas append-only escritas normalmente só através de RPCs `SECURITY DEFINER`). Ambas as funções passam a ser `SECURITY DEFINER` — o mesmo padrão já usado por `persist_entry_interpretation`, `correct_entry_interpretation` e `undo_operation` — preservando a filtragem manual por `current_user_id := auth.uid()` e `where user_id = current_user_id` já presente nelas. `confirm_entry_tasks` também ganhou o par explícito `grant ... to authenticated` / `revoke ... from public, anon` que as demais RPCs já têm (antes era executável por `anon`, inofensivo apenas porque a função também recusa `auth.uid()` nulo).
- O mesmo exercício ao vivo revelou que qualquer RPC que levanta SQLSTATE `40001` (`serialization_failure`) — incluindo a já publicada `correct_entry_interpretation` — trava a requisição até o timeout do gateway do projeto linkado, um comportamento de plataforma/pooler, não deste código. `confirm_entry_task_candidates` sinaliza "interpretação não é mais a atual" com `55P03` (já comprovado rápido em produção por `begin_entry_reprocessing`) em vez de `40001`. O caminho equivalente de `correct_entry_interpretation` (usado desde a Fase 2B) não foi alterado nesta slice — estava fora do escopo da 2X.7 — e ficou registrado como pendência urgente em `DECISIONS.md` e `TODO.md`.
- A migration `029` (hotfix, 2026-07-18, fora da sequência de slices) fecha essa pendência: `correct_entry_interpretation` é recriada (`create or replace`, mesma assinatura `(uuid, integer, jsonb, text, text)`) com a única mudança sendo o SQLSTATE do conflito de versão, agora `55P03` em vez de `40001`. Toda checagem de ownership, o replay idempotente, validação de patch/entity-links e a persistência (interpretação, entidades, undo, auditoria, `is_record_only` da migration `028`) permanecem byte-a-byte idênticas. A migration inclui sua própria verificação pós-deploy, que inspeciona a atribuição literal `errcode = '40001'`/`errcode = '55P03'` no corpo publicado da função (não uma busca por substring numérica arbitrária) para provar que o SQLSTATE antigo não sobrevive e o novo está presente. Ver ADR-026.
- A migration `030` (Slice 2X.10) adiciona a fila "Precisa de você" como projeção derivada, não nova fonte de verdade (NY-001). O índice parcial `jobs_interpret_entry_status_idx (user_id, status) where type = 'interpret_entry'` e a nova RPC `list_needs_attention(p_limit, p_cursor_occurred_at, p_cursor_entry_id)` (`SECURITY DEFINER`, `set search_path = ''`, owner-scoped por `auth.uid()`) reproduzem em SQL a mesma precedência de cinco motivos já codificada em `src/features/daily-cycle/lifecycle.ts`, porque a paginação sem varredura ilimitada por usuário (XG-025) exige que o filtro rode no banco — a camada TypeScript (`attention-projection.ts`) consome o motivo já decidido pela RPC, sem recalcular lifecycle. O conjunto candidato (`candidate_entries`) é restrito a: entradas cujo status já implica possível atenção (`awaiting_review`, `partially_processed`, `recoverable_error`, `terminal_error`); entradas `completed` cuja interpretação atual tem candidatos não vazios e não é `record-only`; entradas `completed` com pergunta pendente aberta; e o caso estreito `saved` com job `completed` ou com status de job não reconhecido (mesmo fallback `resolve_consistency` de `resolveDailyCycleLifecycle`). Limitação documentada: uma entrada em `interpreting`/`reprocessing` cujo job se torna `exhausted`/status desconhecido antes do próprio status da entrada refletir isso (uma corrida transitória e autocorrigível, já que `fail_entry_interpretation`/`reap_expired_jobs` atualizam os dois juntos em toda rota existente) não aparece na fila até esse status se assentar — mesma filosofia fail-closed do restante da Fase 2X, sem exigir varredura ilimitada para capturar uma corrida que já se autocorrige.
- A migration `031` (hotfix, 2026-07-18, mesma sessão da Slice 2X.10, antes de qualquer commit) corrige uma colisão de nomes encontrada pelo smoke remoto real: o cálculo de `has_unconfirmed_candidate` usava `generate_series(...) as candidate_index`, mesmo nome da coluna `tasks.candidate_index`; dentro da subconsulta correlacionada `from public.tasks t`, a referência não qualificada `candidate_index` do lado direito de `t.candidate_index = candidate_index` resolvia para a própria tabela `tasks` (escopo mais interno primeiro), tornando a comparação `t.candidate_index = t.candidate_index` (sempre verdadeira) em vez de comparar com o valor externo do laço. Efeito observado ao vivo: confirmar apenas um de dois candidatos removia a entrada inteira da fila, mesmo com o segundo candidato ainda genuinamente não confirmado. A correção usa `create or replace function` com assinatura, grants, índice e todo o resto do corpo idênticos — apenas o alias passa a ser `candidate_slot(idx)`, referenciado explicitamente como `candidate_slot.idx`. Ver ADR-027.

## Busca vetorial

`entry_embeddings` e `memories.embedding` usam `extensions.vector(1536)`. Existem índices HNSW de cosseno em ambas as colunas (`202607160006`), mas **`match_internal_knowledge` não os usa**: ela calcula `1 - (embedding <=> p_query_embedding) as similarity` dentro de um `UNION ALL` e ordena pelo alias externo (`202607160006:104,114,119`), forma que impede o planejador de usar o índice ANN e resulta em varredura exata por usuário. Isso é correto e suficiente no volume atual; a decisão explícita entre manter a varredura exata (e remover os índices, que hoje só custam escrita) ou reestruturar para `ORDER BY embedding <=> $q LIMIT k` por tabela está aberta em `TODO.md`. `match_internal_knowledge` executa com a identidade do usuário e retorna somente fontes permitidas pela RLS.

## Storage

O bucket `user-files` é privado, limitado a 25 MB e a MIME types permitidos. O primeiro segmento do path é o UUID autenticado. A aplicação gera URLs assinadas de dez minutos.

## Automação

`pg_cron` chama `run_all_heartbeats()` a cada hora. `run_user_heartbeat` usa data/fuso/locale do usuário, lock por usuário, quiet hours, limite diário e cooldown rolante. Itens acima do limite permanecem pendentes; falhas ficam isoladas e registradas sem abortar os demais usuários.

## Ainda planejado

Provider configs/BYOK, integrações, eventos de webhook, tópicos dedicados e reconciliação com a fatura do provedor permanecem planejados para depois do pré-MVP.

## Encerramento da Phase 2X

O gate final confirmou migrations locais/remotas sincronizadas até `202607180031` e saída de `supabase gen types typescript --linked` idêntica ao arquivo versionado. Nenhuma migration foi aplicada no Slice 2X.18. O lint linked encerrou com somente os dois avisos preexistentes SQLSTATE `42804` de inicialização texto→`time` em `run_user_heartbeat`; não há finding novo. `test:remote:2x:cleanup` encontrou zero usuários descartáveis e zero órfãos acessíveis em `entries`, `jobs`, `attachments`, `pending_questions` e `tasks`; `product_events`, corretamente ilegível por service role, prova o cascade com o JWT owner após a exclusão Auth. As tabelas mantêm `on delete cascade` para `auth.users`.

## Phase 2C — confirmação editável de candidatos

- Migrations `202607190032`/`202607190033` (Slice 2C.1) adicionam `confirm_entry_task_candidates_v2` (título/descrição/prazo editáveis, fingerprint canônico de replay em `undo_operations.request_fingerprint`) e o trigger de corrida correção-vs-confirmação `guard_v2_confirmed_interpretation_correction`. A RPC legada `confirm_entry_task_candidates` permanece inalterada.
- Migration `202607210036` (Slice 2C.2) adiciona `confirm_entry_task_candidates_v3` — mesmo contrato de v2 mais `plannedAt`, `manualPriority`, `intentionalNoDue` e `noDueReason` editáveis por candidato, reutilizando `tasks.planned_at`/`manual_priority`/`intentional_no_due`/`no_due_reason` (colunas existentes desde as migrations `202607160003`/`202607160009`, nunca antes lidas/escritas pela aplicação). Nenhum candidato da IA sugere esses quatro campos — a base imutável de "sugestão" para eles é sempre o estado neutro (`null`/`null`/`false`/`null`), então "restaurar sugestão" para eles significa "limpar". A migration também estende `guard_v2_confirmed_interpretation_correction` para reconhecer os namespaces `confirm-v2:` e `confirm-v3:`, e adiciona a constraint `tasks_no_due_consistency_check` (`intentional_no_due` verdadeiro exige `due_at` nulo; `no_due_reason` não nulo exige `intentional_no_due` verdadeiro) como defesa em profundidade independente da RPC. `confirm_entry_task_candidates_v2` permanece inalterada e chamável.
- Migration `202607210037` corrige um bug pré-existente descoberto ao rodar a jornada Playwright online do Slice 2C.2 de verdade: `private.require_task_candidates_confirmed_edit_counts` (migration `202607210034`, Issue #3) limitava `editedFieldCount` a `editedCandidateCount * 3`, um número correto apenas para os 3 campos editáveis da Slice 2C.1 — com os 4 campos novos da Slice 2C.2 (7 no total), uma edição legítima passou a ser rejeitada pelo próprio allowlist de analytics do banco. O limite agora é `editedCandidateCount * 7`.

## Pre-Phase-2E — arquitetura de undo por handlers registrados

- A migration `202607250052` transforma `public.undo_operation(uuid)` em um **roteador fino**. A assinatura, o `security definer`, o `set search_path = ''`, os grants (`authenticated` sim, `public`/`anon` não), o preâmbulo compartilhado (autenticação `42501` → lock do dono em `undo_operations` → curto-circuito de replay quando `status = 'undone'` → validação de status → expiração), a ordem de locks, todos os SQLSTATE e o formato de retorno por operação permanecem byte-compatíveis com a definição anterior (`202607230050:593-1006`).
- A compensação de cada família vive agora em um handler privado: `private.undo_resolve_pending_question_v1`, `private.undo_resolve_pending_question_v2_v3`, `private.undo_confirm_entry_tasks` e `private.undo_correct_entry_interpretation`, todos com assinatura `(p_user_id uuid, p_undo_id uuid) returns jsonb`.
- Os handlers são **`security invoker` de propósito**. Alcançados apenas pelo roteador `security definer`, executam com os privilégios dele, então o comportamento é idêntico; mas como recebem o dono como parâmetro explícito, um grant acidental futuro não viraria escrita cross-tenant — o chamador continuaria barrado pelos grants de tabela que não tem (`audit_logs`/`undo_operations` são append-only e `entry_interpretations` é imutável para `authenticated`, ver ADR-025). `execute` é revogado de `public`, `anon`, `authenticated` e `service_role`. Cada handler também recusa um `action_type` que não é seu, então um erro de registro não faz uma operação compensar outra.
- `private.undo_operation_handlers (action_type, handler_function, description)` é o registro, e o trigger `undo_operations_registered_handler` (`before insert or update of action_type`) recusa gravar uma operação cujo `action_type` não está registrado (`P0001`, detail `UNDO_HANDLER_NOT_REGISTERED`): **nenhuma operação pode ser gravada sem um handler que a reverta**. É trigger e não FK por dois motivos: uma FK de tabela exposta para tabela do schema `private` é metadado que o gerador de tipos do Supabase lê, e poderia alterar `src/lib/supabase/database.types.ts` de um jeito que este repositório não consegue verificar sem antes aplicar a migration (metadado de `pg_trigger` nunca aparece nos tipos gerados); e é o mesmo precedente da migration `202607170027`, onde um trigger substituiu uma constraint pela mesma classe de motivo. A tabela do registro não tem RLS de propósito — não é tabela do usuário, não tem `user_id` nem conteúdo, e forçar RLS faria a consulta do próprio roteador retornar zero linhas; a proteção é o schema `private` (usage revogado desde `202607170024`) mais `revoke all` na tabela.
- Adicionar uma operação undoable na Phase 2E é **um handler mais uma linha no registro**. O roteador nunca é recolado — o padrão de autoria que já produziu duas vezes o mesmo defeito (`pg_catalog.greatest(`, irresolúvel sob `search_path` vazio, corrigido em `202607220042` e reintroduzido em `202607220044`) está encerrado.
- `private.undo_operation_definition_bundle()` concatena o corpo do roteador com o de cada handler registrado. As asserções fail-closed que antes inspecionavam o monolito (ausência de `errcode = '40001'`, presença de `55P03`, ausência de `pg_catalog.greatest(`) passaram a inspecionar esse bundle em `supabase/tests/resolve_pending_question_v3.sql`, `interpretation_revisions.sql` e `phase_2c_slice_4_candidate_dispositions.sql` — sem isso elas passariam vaziamente após o split. `supabase/tests/undo_operation_routing.sql` cobre a postura do roteador, a integridade do registro, a postura dos handlers e a garantia estrutural.
- Rollback: recriar `public.undo_operation` com o corpo de `202607230050` em uma nova migration e remover o guard (`drop trigger undo_operations_registered_handler on public.undo_operations`). Nenhum dado é migrado.

## Pre-Phase-2E — limites de banco para interpretações produzidas por IA

- A migration `202607250053` instala `entry_interpretations_ai_bounds`, um trigger `before insert ... when (new.origin in ('ai_generated', 'ai_reprocessed'))` que executa `private.enforce_ai_interpretation_bounds()` (`security definer`, `search_path` vazio, `execute` revogado de todos os papéis — mesmo padrão da migration `027`: trigger em vez de CHECK, para que nenhum papel precise de `EXECUTE` no validador).
- **Escopo deliberado: limites, não um terceiro schema.** O banco não aprende quais campos são obrigatórios nem quais conceitos existem — isso pertence ao validador do worker (`supabase/functions/_shared/extraction-validation.ts`) e ao response schema do provedor. O trigger limita apenas valores que um objeto de domínio a jusante já restringe, e apenas para os campos presentes: `summary` não vazio e ≤ 2000; título de candidato não vazio e ≤ 240 (exatamente `tasks_title_check`, aplicado antes de a materialização poder falhar); `dueAt` convertível para `timestamptz`; `confidence` numérico em 0..1; `parentIndex` inteiro não negativo; e os comprimentos de `description`/`waitingOn`/nome/evidência/pergunta/motivo.
- Cada checagem é, por construção, **no mínimo tão permissiva quanto o validador do worker** (`char_length` conta caracteres onde `.length` em JS conta unidades UTF-16; `trim` do SQL remove menos que `.trim()` do JS; `::timestamptz` aceita mais formas que um instante ISO estrito), então nada que o worker aceita pode ser recusado aqui — não existe divergência capaz de deixar entradas reais em `failed`.
- Escopado às duas origens de IA e somente a `INSERT`: `user_corrected` (correção e compensação de undo) fica fora porque `correct_entry_interpretation` já valida a si mesma e porque o undo precisa restaurar um snapshot histórico verbatim, inclusive um gravado antes de esses limites existirem (ADR-018). Nenhuma linha existente é revalidada.
- **Ordem de deploy:** o worker primeiro, a migration depois. Invertido, um worker em voo com o código antigo gastaria as tentativas em um `P0001` que não consegue corrigir.
- Rollback: `drop trigger entry_interpretations_ai_bounds on public.entry_interpretations;`.

## Vocabulário de `ai_usage_events.operation`

Oito literais, fixados em dois lugares que precisam concordar: o CHECK da tabela (`202607160015:58-61`, reescrito por `202607250055`) e a lista de guarda dentro de `record_ai_usage` (`202607170018:55`, reescrita pela mesma migration). São `capture_extraction`, `semantic_search`, `chat`, `review`, `file_analysis`, `advanced_reasoning`, `background` e — desde a Fase 2E, Slice 2E.1 — `task_command`.

- **Por que um literal novo, e não um emprestado.** Registrar a análise de comando como `chat` ou `background` tornaria o gasto da Fase 2E inatribuível no painel de custos. O ledger é append-only e o rótulo é permanente, então tomar emprestado é uma mentira que não dá para desfazer.
- **Ampliar exige as duas pontas na mesma migration.** CHECK e guarda discordando é uma falha que só aparece em produção: a guarda recusa antes de a tabela ver o valor, ou a tabela recusa um valor que a guarda aprovou. `supabase/tests/phase_2e_task_command_ai_usage.sql` exercita as duas de forma independente, e confirma que os sete literais anteriores sobreviveram a ambas as reescritas.
- **`create or replace`, não uma nova versão `_vN`.** A política abaixo vale para famílias de RPC de *mutação* versionadas. `record_ai_usage` não é uma: ampliar o conjunto de valores aceitos não quebra chamador algum nem muda a semântica de nenhuma escrita (DATABASE.md §1), então não há geração nova a criar nem inventário ADR-037 a estender. O que a reescrita *pode* perder silenciosamente é a postura de segurança, então o pgTAP afirma `prosecdef` e `search_path` explicitamente depois dela.
- **`source_type` continua com cinco valores** (`entry`, `memory`, `conversation`, `summary`, `attachment`). Na hora da análise nenhuma tarefa foi selecionada — por construção — então `null` é a classificação verdadeira. `'task'` é decisão da Fase 2F, junto com os embeddings de tarefa (PRD da Fase 2E §22), e continua recusado com `22023`.

## Política de aposentadoria de versões de RPC

Vale para toda família de RPC de mutação versionada (`*_vN`). Ver ADR-037; primeira aplicação na migration `202607250054`.

1. **Quando criar uma nova versão.** Só quando o *shape de entrada fechado* precisa mudar de forma incompatível, ou quando a semântica de uma escrita muda. Estender comportamento com um parâmetro opcional cujo default preserva o contrato anterior não é uma nova versão. Um nome novo (nunca um overload) evita ambiguidade no PostgREST e no cliente gerado.
2. **Janela de compatibilidade.** A versão superseded continua chamável enquanto qualquer uma destas for verdade: existe consumidor de aplicação; o rollback do deploy anterior a invocaria; a matriz de rastreabilidade ou um ADR da fase declara que ela permanece chamável; ou a aposentadoria não foi separadamente autorizada.
3. **Evidência exigida antes de aposentar.** Busca no repositório inteiro por `.rpc("<nome>"` em `src/`, `supabase/functions/`, `scripts/` e `e2e/`; busca por chamadas SQL de outras funções; busca em pgTAP, Vitest e smokes remotos; leitura das notas de rollback das migrations que a criaram e a superseded; verificação de que nenhum caminho de undo/replay depende dela; e prova de que as versões atuais são suficientes. A ausência de consumidor fica registrada no corpo da migration.
4. **Revogar execute, não derrubar corpo.** A aposentadoria padrão é `revoke execute ... from authenticated`. O corpo é preservado porque linhas de `undo_operations` ainda nomeiam a operação que ela gravou e a trilha de auditoria precisa continuar legível. `drop function` exige autorização própria e a prova adicional de que nenhuma evidência histórica a referencia.
5. **Undo e replay.** `undo_operation` despacha pelo `action_type` gravado, nunca chamando a RPC que o produziu, então revogar grant não afeta compensação. A migration ainda assim assevera que o handler daquele `action_type` continua registrado.
6. **Tipos gerados.** `supabase gen types typescript` inclui funções independentemente de ACL (`run_all_heartbeats` e `claim_attachment_job` estão no arquivo versionado com `execute` revogado), então revogar grant é diff zero em `src/lib/supabase/database.types.ts`. Isso é uma consequência, não uma permissão: significa que a mudança é invisível para o gerador e por isso precisa de teste explícito.
7. **Segurança.** Toda versão retida continua `security definer` com `search_path` explícito, `authenticated` concedido e `public`/`anon` revogados. `supabase/tests/rpc_version_retirement.sql` verifica isso para o inventário inteiro, transformando "todas as versões anteriores continuam chamáveis" de alegação em contrato executável.
8. **Documentação.** Toda aposentadoria registra evidência e comando de rollback no corpo da migration, um `comment on function` marcando `RETIRED` com data e sucessora, e entradas em `DECISIONS.md`/`CHANGELOG.md`.

### Inventário (2026-07-25)

| Família / versão | Grant `authenticated` | Chamador de aplicação | Classificação |
|---|---|---|---|
| `confirm_entry_tasks(uuid, integer[])` | **revogado (`202607250054`)** | nenhum, nunca teve | **RETIRED** — corpo preservado, `action_type` ainda roteado |
| `confirm_entry_task_candidates(uuid, uuid, integer[], text)` | sim | nenhum | ROLLBACK-COMPATIBILITY (GATE-03) |
| `confirm_entry_task_candidates_v2` | sim | nenhum | ROLLBACK-COMPATIBILITY (GATE-03) |
| `confirm_entry_task_candidates_v3` | sim | nenhum | ROLLBACK-COMPATIBILITY (GATE-03) |
| `confirm_entry_task_candidates_v4` | sim | `src/features/tasks/actions.ts` | ACTIVE |
| `confirm_entry_task_candidates_v5` | sim | nenhum | UNDO/REPLAY DEPENDENCY + ROLLBACK |
| `confirm_entry_task_candidates_v6` | sim | `src/features/tasks/actions.ts` | ACTIVE |
| `resolve_pending_question_v1` | sim | nenhum | DEFERRED — aposentadoria não autorizada (PRD §21.7, ADR-034) |
| `resolve_pending_question_v2` | sim | nenhum | DEFERRED — aposentadoria não autorizada (PRD §21.7, ADR-034) |
| `resolve_pending_question_v3` | sim | `src/features/agent/actions.ts` | ACTIVE |

**Funções Phase 2E deliberadamente fora deste inventário.** `list_task_command_candidates`, `task_command_fingerprint` e `apply_task_command` não carregam sufixo `_vN` e por isso não pertencem a nenhuma família versionada — o inventário rastreia famílias que **já se ramificaram**, e ADR-037 §1 só justifica uma nova versão quando um formato de entrada fechado muda de forma incompatível. Nenhuma delas tem antecessora. Ver **ADR-044**, que registra a decisão para `apply_task_command` (Slice 2E.4) e explica por que a versão do contrato vive em `TASK_COMMAND_POLICY_VERSION` — um dos sete insumos do `request_fingerprint` — e no prefixo `'taskcmd-v1:'` de `undo_operations.operation_key`, e não no identificador. As três **estão** cobertas por `supabase/tests/rpc_version_retirement.sql`: `apply_task_command` foi adicionada ao array literal que exige `prosecdef` e `search_path=""`, porque esse array é fixo e de outro modo nunca notaria uma nova função `security definer`. A primeira mudança incompatível de assinatura cria a família que o inventário espera e passa a exigir a linha.

## Mutação de tarefas (Phase 2E Slice 2E.4)

`public.apply_task_command(p_task_id uuid, p_action text, p_patch jsonb, p_pre_state jsonb, p_observed_before text, p_policy_version text, p_operation_key text) returns jsonb` é a **primeira RPC deste repositório que muta uma tarefa existente**. `security definer`, `set search_path = ''`, `grant execute` só para `authenticated`, nenhum argumento com `default` — um `p_pre_state` opcional tornaria o portão de obsolescência satisfazível por omissão, e um `p_operation_key` opcional tornaria a reserva de idempotência opcional.

Treze das quinze ações da PRD §11.2 estão habilitadas; `cancel_task` e `restore_task` são recusadas com o código declarado `2E_ACTION_NOT_ENABLED` até a Slice 2E.5, que as habilita por `create or replace` na **mesma** função — não por um segundo caminho de escrita.

Ordem de escrita, herdada de `confirm_entry_task_candidates_v6` e não negociável: toda validação pura e as duas sondagens de propriedade primeiro; depois a reserva em `undo_operations` como **primeira** escrita; depois o ramo de replay, que retorna **antes** de qualquer trava na tarefa; depois `select … for update`, o portão de obsolescência tipado de doze colunas (`55P03`, deliberadamente **sem** `detail`), o portão de elegibilidade, a escrita de domínio, a reconciliação de lembretes, o `update` obrigatório que preenche `before_state`/`after_state`, e a linha de auditoria por último. `no_change` é decidido **antes** da reserva e não escreve nada (ADR-045).

Lembretes são reconciliados por **fechar-e-inserir**, nunca por atualizar no lugar: `run_all_heartbeats` marca um lembrete como `sent` quando *existe* uma notificação com `dedupe_key = 'reminder:' || reminder.id`, então um id que já notificou nunca notifica de novo. O mesmo mecanismo vale no undo.

Dois `action_type` distintos, uma RPC: `'apply_task_command'` para as nove ações de coluna e `'apply_task_command_relation'` para as quatro de relação, de modo que `private.undo_operation_handlers` roteie para o handler correto sem um `if` dentro de um handler. Ambos os handlers são `(uuid, uuid) returns jsonb`, `set search_path = ''` e **`security invoker`** — `undo_operation_routing.sql` afirma `prosecdef = false`.

`public.audit_task_change` passou a derivar o ator de um ajuste local de transação, `app.audit_actor` (ADR-046), lido com `missing_ok` e com padrão `'user'` para que `persistTaskStatus` continue byte-idêntico, e gravado com `is_local => true` para não vazar em conexão de pool. O caminho de aplicação define `'user'`; os handlers de undo definem `'system'`. As colunas observadas passaram a incluir `title` e `description`, que o gatilho ignorava por completo — fechando o ponto cego que 2E-MATCH-006 declarava, **de agora em diante e não retroativamente**. O ramo de INSERT não foi tocado. **Esta é a primeira migration da Phase 2E que altera um objeto que o produto já usa**, então o rollback é re-colar o corpo de `202607160014` em uma migration adiante, nunca dropar.

Duas armadilhas de SQL que custaram duas idas ao CI e valem registro: `coalesce`, `nullif`, `greatest` e `least` são **formas especiais da gramática**, sem entrada em `pg_proc`, então `pg_catalog.coalesce(...)` não resolve sob `search_path = ''` (`42883`) — escreva sem qualificar; e um `case … when … then … end` sem parênteses **não pode** aparecer na condição de um `if` em plpgsql, porque o leitor da condição para no primeiro `then` em profundidade zero de parênteses e a função falha ao ser criada com `42601`. O primeiro caso é vigiado por um bloco `DO` pós-deploy que faz grep em `pg_get_functiondef`; o segundo, por ora, apenas por comentário.

## pgTAP local e em CI

`supabase/seed.sql` roda somente no `supabase db reset` local/CI (nunca em `db push`) e existe por um motivo: instalar `pgtap` no schema `extensions` e colocar `extensions` no `search_path` do banco, porque as 24 suítes chamam as asserções sem qualificar (`plan`, `has_function`, `policies_are`). pgTAP **não** é criada por migration de propósito: é ferramenta de teste, não parte do schema do produto, e o projeto linkado não deve carregá-la. O arquivo não contém fixture de domínio — cada suíte constrói e desfaz seus próprios dados dentro de `begin; … rollback;`, e `supabase db reset` precisa continuar sendo prova honesta de que a cadeia de migrations aplica em banco vazio.

## Phase 2F — Slice 2F.3: origem de criação e o status `snoozed` dormente

**`public.create_task_command` ganhou um parâmetro final de origem.** `p_created_by text default 'agent'`, limitado ao domínio fechado da própria coluna (`tasks_created_by_check`, `202607160003:117`). A função foi **dropada e recriada com o mesmo nome** dentro de uma transação, não versionada: um parâmetro final com default é uma extensão compatível, toda chamada existente — nomeada ou posicional — resolve, e um par versionado deixaria dois caminhos de escrita de criação vivos, que é o oposto do invariante da fase. O drop precede o create obrigatoriamente; duas sobrecargas cujas chamadas diferem só por um argumento com default levantam `42725` em toda chamada (ADR-053). `private.undo_create_task_command` teve **apenas o corpo** substituído para aceitar as duas origens.

A mesma migration admite **uma** ação de criação sem qualificador, `create_title_only`, cujo conjunto esperado de chaves de patch é **vazio** — o formulário manual expressa um título e nada mais, e as sete ações qualificadoras exigem cada uma a sua chave exata. Duas armadilhas valem registro: `array_agg` sobre zero linhas devolve **NULL**, não array vazio, então a comparação de chaves precisa de `coalesce(actual_patch_keys, array[]::text[])` ou a única ação cujo patch deve ser vazio seria a única impossível de chamar; e `create_task` **não** podia ser o nome — já é o *tipo de confirmação* em `task_command_confirmations.action` (`202607270060:20`), membro do vocabulário de consequência de perguntas pendentes, e prefixo do `action_type` de undo `create_task_command`.

**`reminders.status = 'snoozed'` é vocabulário morto em produção (2F-REMINDER-004).** O literal está declarado no CHECK da coluna, mas **nada em produção o escreve** e **nada dispara a partir dele**: o heartbeat não adia lembretes, não existe superfície de adiamento, e o worker não o produz. Ele é **diferido, não aposentado** nesta fase — remover um membro de CHECK exige migration e prova de que nenhuma linha o carrega, e a fase não tem essa evidência. Os ramos `snoozed` dos handlers de undo permanecem cobertos pelas montagens pgTAP de `phase_2e_task_command_creation.sql` justamente para que continuem falsificáveis enquanto o literal existir; sem essa cobertura, o código que trata um estado inalcançável deixaria de ser testado e passaria a ser adivinhação. *(A Slice 2F.4 moveu a montagem de `snoozed` para contexto privilegiado junto com a revogação do UPDATE de lembretes; o ramo continua exercitado e a dormência do literal segue registrada aqui, sem mudança.)*

## Phase 2F — Slice 2F.4: grants finais de `tasks` e `reminders`

**Migration `202607300063`.** `revoke insert, update, delete on public.tasks from authenticated` e `revoke update, delete on public.reminders from authenticated`. Nenhuma política, nenhum gatilho, nenhuma assinatura de função e nenhum dado foram tocados; nenhum grant foi alargado.

### Postura vigente

| Objeto | `anon` | `authenticated` | `service_role` |
|---|---|---|---|
| `public.tasks` | nada | `select` | default de plataforma |
| `public.reminders` | nada | `select`, `insert` | default de plataforma |
| `public.task_command_confirmations` | nada | `select` | **nada** (revogado explicitamente) |
| `public.product_events` | nada | `select` | **nada** (revogado explicitamente) |
| `public.undo_operations` | nada | `select` | default de plataforma |
| `public.audit_logs` | nada | `select`, **`insert`** | default de plataforma |

**Proveniência.** Os privilégios de `authenticated` em `tasks` e `reminders` **não** vêm de defaults de plataforma: `202607160003:195` e `202607160007:162` os concedem dentro de laços `DO` com `execute format(...)`, o que os torna invisíveis a uma busca literal por `grant … on public.tasks` — foi exatamente assim que a PRD Revisão 4 os deu como inexistentes, e a Revisão 4.2 corrige o registro. Para `service_role` a leitura original vale: não há grant de tabela algum para ele em toda a cadeia. Nenhuma sequência participa — as duas tabelas usam `uuid default gen_random_uuid()`, então não há privilégio de sequência em jogo. Nenhum `grant usage on schema` existe na cadeia, e é por isso que `private` é alcançável apenas pelo dono.

### Políticas mantidas porém inalcançáveis

As quatro políticas por dono continuam em cada tabela e RLS segue `enable` **e** `force`. Cinco delas deixaram de ser alcançáveis por DML direto de cliente, porque a checagem de grant precede a consulta à política:

| Política | Estado |
|---|---|
| `tasks_select_own` | alcançável — é o caminho de leitura de todas as projeções |
| `tasks_insert_own`, `tasks_update_own`, `tasks_delete_own` | **presentes e inalcançáveis** |
| `reminders_select_own` | alcançável |
| `reminders_insert_own` | alcançável — é a exceção Opção C (`createReminder`) |
| `reminders_update_own`, `reminders_delete_own` | **presentes e inalcançáveis** |

Mantê-las é decisão registrada (decisão do dono A5), não descuido: a fase declara que políticas não mudam, descartá-las seria uma segunda alteração com rollback próprio, e o script de re-grant precisa restaurar a postura anterior por inteiro. A migration verifica que as oito continuam existindo.

### Escritores que sobrevivem

Toda escrita em `public.tasks` passa agora por um destes: a família `security definer` da Phase 2E (`apply_task_command`, `create_task_command`), a família de materialização de candidatos da Phase 2C (`confirm_entry_task_candidates*`), os handlers `private.undo_*` alcançados pelo roteador `definer` `undo_operation`, os gatilhos que disparam dentro desses contextos, ou uma migration. Em `public.reminders` acrescenta-se `run_user_heartbeat` (marcação de envio, `service_role`) e o INSERT de cliente da exceção Opção C.

`public.create_due_task_reminder` permanece `security invoker` — a migration assere isso. Como nenhum INSERT de tarefa pode mais originar-se em contexto de cliente, o gatilho passa a executar sempre como o dono da função que o disparou.

### Correção de prosa (2F-TESTMIG-007)

O comentário de `202607170028:33` afirma que `authenticated` não tem INSERT em `public.audit_logs`. É falso: `202607170016:196` revogou apenas `update, delete`. A migration **não foi editada** (cadeia append-only) e o grant **não foi alterado** — narrar a postura correta é função desta tabela, e a linha de `audit_logs` acima é a versão vigente.

## Phase 2F — Slice 2F.6: encerramento do banco

**Nenhuma migration nesta slice.** A cadeia termina em `202607300063` e a paridade local/remota foi verificada antes e depois do encerramento (2026-07-30, `npx supabase migration list --linked`, sem drift). A Fase 2F aplicou **exatamente duas** migrations, que é o que a PRD §7 declarou desde a Revisão 4: `202607290062` (contrato de criação, Slice 2F.3) e `202607300063` (revogação de grants, Slice 2F.4). O gerador de rastreabilidade lê o diretório de migrations e reprova se aparecer uma terceira, então a contagem deixou de ser uma frase.

### A única SQL adicionada, e por que ela existe

`supabase/tests/phase_2f_task_write_grants.sql` ganhou asserções **somente de leitura** provando que cada tabela varrida pelo verificador de limpeza ainda declara `user_id … references auth.users(id) on delete cascade`. Elas existem porque o verificador afirma que uma linha órfã é *estruturalmente impossível* — e essa afirmação, sem um guarda, é prosa. Com elas, derrubar ou invalidar uma dessas chaves reprova o CI em vez de tornar silenciosamente falsa a base do relatório de resíduo. Nenhum arquivo pgTAP novo foi criado, nenhum objeto de schema foi tocado, e a adição está registrada no relatório de aceitação ao lado do achado da auditoria que a motivou.

### O que o encerramento observou sobre objetos que **não** devem existir

Provar que um adiamento se manteve é parte do encerramento, não uma cortesia. Pela definição OpenAPI que o próprio PostgREST publica — um GET, que não alcança função alguma e não escreve nada — o encerramento asseriu que **`create_reminder` não existe** (a Opção C não introduziu RPC de autoria), que **`create_task_command_v2` não existe** (o contrato de criação foi estendido por drop-and-recreate sob o mesmo nome; um par versionado deixaria dois caminhos de escrita de criação vivos), e que **`ai_usage_events` não carrega coluna de proveniência** — verificado sobre o conjunto real de colunas publicado, não sobre um nome adivinhado, porque nome nenhum de coluna de proveniência jamais foi declarado (ADR-053, ADR-057). `source_type` continua com cinco valores.

### O status `snoozed` continua dormente, e continua exercitado

Sem mudança: o literal está no CHECK, nada em produção o escreve, nada dispara a partir dele, e os ramos `snoozed` dos handlers de undo seguem cobertos pelas montagens pgTAP para que permaneçam falsificáveis. O censo de encerramento mediu **0 linhas `snoozed`** (bucket 5) contra o projeto implantado. A aposentadoria do literal continua diferida por `2F-REMINDER-004`.

## Slice G5 — o limite de comando de lembretes (UX-12, DEC-6 opção A, DEC-7 opção a)

**Migration `202607310064`.** Duas funções novas e uma linha de registro. Nenhum objeto existente foi alterado, nenhum grant se moveu, nenhuma política nasceu ou morreu.

### O que existe agora

`public.apply_reminder_command_v1(p_reminder_id uuid, p_command jsonb, p_expected_state jsonb, p_operation_key text) returns jsonb` — `security definer`, `search_path = ''`, `revoke all from public, anon`, `grant execute to authenticated`. E `private.undo_apply_reminder_command_v1(uuid, uuid)`, sem grant algum, alcançável só pelo roteador `public.undo_operation`.

### Por que a slice tem handler de undo

Não por escolha de produto: desde `202607250052:764` o gatilho `undo_operations_registered_handler` recusa qualquer linha cujo `action_type` não esteja em `private.undo_operation_handlers`. Usar o ledger de chave de operação — que é a disciplina de idempotência deste repositório — **exige** publicar o handler. Os dois não são separáveis, e isso é uma virtude: a slice não consegue registrar uma operação que não saberia reverter. O roteador **não** foi substituído; desde a `202607250052` acrescentar uma operação é um handler mais uma linha de registro.

### A tabela de transições

| Comando | Campos próprios | De | Para | Colunas escritas |
|---|---|---|---|---|
| `snooze` | `snoozeMinutes` ∈ {15, 60, 180, 1440, 10080} | `scheduled` | `scheduled` | `remind_at := now() + intervalo` |
| `reschedule` | `remindAt` (instante com offset explícito, futuro, ≤ 366 dias) | `scheduled` | `scheduled` | `remind_at` |
| `cancel` | — | `scheduled` | `cancelled` | `status` |
| `restore` | — | `cancelled` | `scheduled` | `status` (o `remind_at` gravado é mantido literalmente) |
| `edit` | `title` (1..500), `important` | `scheduled`, e só com `task_id is null` | inalterado | `title`, `important` |

Igualdade **exata** de conjunto de chaves nas duas direções por comando: campo faltante e campo estranho são a mesma recusa `22023`. Não existe patch JSON genérico (DEC-6).

### `sent` é terminal, e isso é uma propriedade do banco e não uma decisão de produto

`run_user_heartbeat` insere a notificação com `on conflict (user_id, dedupe_key) do nothing` sobre `'reminder:' || reminder.id`, e depois marca `sent` justamente as linhas para as quais uma notificação existe. Uma vez entregue, aquela chave está gasta **para aquele id, para sempre**. Devolver a linha a `scheduled` produziria algo que o heartbeat seleciona, não notifica, e re-carimba `sent` no mesmo tique — um lembrete mudo. É a mesma razão pela qual o undo de `apply_task_command` restaura lembretes por fechar-e-inserir em vez de descancelar (`202607260058:141-150`). Rearmar lembrete entregue é lembrete novo, não transição.

### `edit` só alcança lembrete avulso

O meio de inserção de `apply_task_command` copia o **título efetivo da tarefa** para o lembrete que arma (`202607270060:1595-1596`), exatamente para o lembrete não contradizer a tarefa. Editar o título de um lembrete vinculado seria descartado em silêncio pelo próximo comando naquela tarefa — então é recusado com token próprio (`G5_REMINDER_EDIT_TASK_LINKED`), porque "a tarefa é dona deste título" e "estado errado" levam o dono a coisas diferentes. Reagendar um lembrete vinculado continua permitido: só o *título* é derivado.

### Estado obsoleto antes de legalidade, sobre os quatro escalares

O pré-estado esperado é parâmetro e não campo por comando — descreve a linha que o chamador estava vendo, não a operação. Os quatro escalares que a superfície renderiza (`status`, `remind_at`, `title`, `important`) são comparados, não só `status`: guardar uma coluna enquanto uma irmã se moveu é exatamente o buraco que 2E-UNDO-004 documenta (`202607260058:152-163`). Divergência levanta **`55P03`**, nunca `40001` (2C-UNDO-004, migration 050 — `40001` trava o gateway).

### O literal `snoozed` continua dormente (DEC-7)

O adiamento visível ao dono **move `remind_at` e mantém a linha `scheduled`**. Não escreve `status = 'snoozed'` e não escreve `snoozed_until`. A razão é estrutural, não estética: nada lê `reminders.snoozed_until`, `run_user_heartbeat` não tem ramo de reativação, e as duas metades do contrato 2E/2F **discordam** sobre `snoozed` ser vivo — o meio de fechamento de `apply_task_command` (`202607270060:1570`) e `list_task_command_candidates` veem só `scheduled`, enquanto `private.undo_apply_task_command` (`202607270060:2047`) e `private.undo_create_task_command` (`202607290062:753,767,780`) tratam `status in ('scheduled','snoozed')` como o conjunto vivo. A discordância é inerte só porque nenhuma linha `snoozed` pode existir. Criar a primeira faria concluir uma tarefa deixar de cancelar o lembrete adiado dela enquanto os handlers de undo continuariam contando-o — mudança de comportamento em quatro corpos que esta slice não está autorizada a tocar. O bloco pós-deploy faz grep no corpo da função e reprova se o literal reaparecer; a suíte pgTAP assere zero linhas `snoozed`; 2F-REMINDER-004 segue diferido e o bucket 5 do censo segue medindo zero.

### Auditoria e vocabulário

`entity_type = 'reminder'` — `public.audit_logs.entity_type` **não tem CHECK** (`202607160003:132`), então nada no banco gatilhava isso; o que faltava era a superfície de Histórico conhecer o valor. `action_type` nomeia o comando: `reminder_snoozed`, `reminder_rescheduled`, `reminder_cancelled`, `reminder_restored`, `reminder_edited`, e `reminder_command_undone` para a compensação. `actor = 'user'` no caminho direto, `'system'` na compensação.

### Nove asserções pós-deploy

Fail-closed, no idioma da Fase 2F: a revogação de `update`/`delete` da `202607300063` **reasserida** (se uma migration futura reconceder, esta reprova ao aplicar); `select`/`insert` retidos; `anon` sem nada; RLS `enable` **e** `force`; as quatro políticas por dono presentes; a função `security definer` com `search_path` vazio, executável por `authenticated` e não por `anon`; ausência do literal `'snoozed'` no corpo; handler registrado e resolvível na assinatura roteada; e os dois guardas de fonte de longa data (`40001`, formas especiais qualificadas) sobre o *bundle* de undo, que agora inclui o handler novo automaticamente.

## Signup Hardening — ciclo de vida da conta, exclusão e fronteira administrativa (migrations `202608040070`–`202608040073`)

Registrado no encerramento da SH.3, cobrindo as três slices juntas: a SH.1 e a SH.2 entregaram schema sem atualizar este documento, e a lacuna é fechada aqui em vez de crescer.

### `public.account_lifecycle` (`202608040070`, SH.1)

Uma linha por conta — `user_id` PK referenciando `auth.users on delete cascade` — com `status` num conjunto fechado (`active`, `suspended`, `deleting`), `reason_code` num vocabulário fechado, `changed_by` num conjunto fechado de atores (`system`, `user`, `operator`), `changed_at` e `created_at`. RLS `enable` **e** `force`; `authenticated` tem apenas `select` da própria linha; `anon` não tem nada; **nenhum papel cliente tem INSERT, UPDATE ou DELETE**. Duas triggers em `before`/`after update`: a primeira recusa qualquer transição fora da máquina declarada (`active↔suspended`, `active→deleting`, `suspended→deleting`, `deleting→active`) com SQLSTATE `P0001` e detail `ACCOUNT_LIFECYCLE_ILLEGAL_TRANSITION`, incluindo auto-transições; a segunda grava a linha de `audit_logs` **incondicionalmente**, na mesma instrução, de modo que uma transição sem auditoria é estruturalmente impossível. `handle_new_user` passa a semear a linha junto de `profiles` e `agent_preferences`, um backfill cobre todo usuário existente, e a migration **falha** se sobrar qualquer `auth.users` sem estado.

### O predicado de ciclo de vida, ligado (`202608040071`, SH.1)

Seis funções existentes são substituídas para carregar o mesmo predicado: `capture_entry_async` e `enqueue_entry_reprocessing` recusam uma conta não-`active` com `P0001` / `ACCOUNT_LIFECYCLE_NOT_ACTIVE` **antes de qualquer escrita**; os três caminhos de claim (`claim_entry_interpretation_job`, `claim_next_entry_interpretation_job`, `claim_attachment_job`) pulam jobs cujo dono não está `active` — texto de predicado byte-idêntico nos três, afirmado por teste de repositório, para que o claim direto e o drain agendado não possam divergir; e `run_user_heartbeat` pula antes de qualquer leitura dos dados do usuário, devolvendo `skipped/account-not-active` em vez de erro, para que a suspensão de um usuário nunca quebre o lote.

### `public.account_deletion_log` e a exclusão (`202608040072`, SH.2)

Ledger **desidentificado por construção**: as colunas `user_id`, e-mail e nome não existem. Guarda um id de evento opaco, timestamps por etapa, contagens, um conjunto fechado de desfechos (`completed`/`stopped`/`failed`), um vocabulário fechado de motivos de parada e o hash de 64 hex da sessão solicitante sob o mesmo contrato do `ip_hash` do BYOK. RLS `enable` e `force` **sem nenhuma política** e sem grants de tabela — nem para `service_role` — então a RPC `SECURITY DEFINER` é a única escritora. `request_account_deletion()` não recebe parâmetro (o dono é `auth.uid()`), transiciona pela máquina da SH.1 e é idempotente enquanto já `deleting`. `account_owned_row_counts(uuid)` enumera as tabelas com `user_id` **do catálogo em tempo de execução** e devolve `-1` para uma tabela que não conseguiu varrer, de modo que uma tabela criada por uma slice futura entra no detector de resíduo desconhecido sem ser convidada.

### A fronteira administrativa (`202608040073`, SH.3)

`suspend_account`, `reactivate_account` e `begin_account_deletion_admin` — `SECURITY DEFINER`, `search_path` vazio, `execute` concedido só a `service_role` e revogado de todo papel cliente, cada uma validando o motivo contra um conjunto fechado **por verbo** e escrevendo pela máquina da SH.1 (logo, auditoria incondicional). `reactivate_account` valida o motivo **contra o status atual**: `operator_reactivation` a partir de `suspended`, `deletion_reverted` a partir de `deleting` — reverter uma exclusão e levantar uma suspensão não são a mesma palavra. `admin_account_lifecycle_status(uuid, text)` é o readback do operador: resolve a conta por id ou e-mail (a resolução precisa de `auth.users`, que o PostgREST não expõe) e devolve status, motivo, ator e timestamp — sem e-mail, sem nome, sem dado de produto.

`defer_job_for_inactive_owner(uuid, text)` devolve à fila um job cujo dono deixou de estar `active` depois do claim: volta para `pending` com lease limpo, **não** escreve `jobs.error`, **não** marca `failed`, não queima tentativa além da do próprio claim, grava sua própria linha de auditoria (`job_deferred_inactive_owner`) e **recusa quando o dono está ativo**, para que não vire uma primitiva genérica de devolução. Devolve `null` quando o lease não é mais do chamador — o mesmo sinal de `fail_job`.

O vocabulário de motivos cresce em dois (`operator_suspension_abuse`, `operator_suspension_security`) porque a superfície de conta suspensa mostra o rótulo público do motivo; e `run_user_heartbeat` é substituída de novo para que lembretes vencidos durante a suspensão **não** sejam entregues retroativamente — as linhas de `reminders` ficam intactas e continuam `scheduled`; o que se retém é a notificação. O predicado é condicionado ao `reason_code` de reativação, então é inócuo para toda conta que nunca foi suspensa, inclusive as semeadas pelo backfill da SH.1. `ADR-078`.

### Postconditions

Cada uma das quatro migrations termina com um bloco `do $$` que reafirma, no catálogo: RLS habilitada **e** forçada nas tabelas novas; toda função criada ou substituída `security definer` com `search_path` vazio; e o conjunto exato de grants — nenhum papel cliente alcança as funções administrativas, `service_role` alcança todas elas, e nenhum papel cliente escreve `account_lifecycle` diretamente.

### `public.policy_acceptances` e o consentimento versionado (`202608040074`, SH.4)

Uma linha por conta, documento e versão aceita, com a superfície de aceite num conjunto fechado (`signup`, `interposition`) e a versão em formato de data imposta por CHECK. RLS `enable` **e** `force`, com **exatamente duas políticas**: `select` da própria linha e `insert` da própria linha. **Não existe política de `update` nem de `delete`** — a postura append-only é a *ausência* de política, e não uma revogação que uma migration futura possa desfazer sem que se perceba; uma postcondition de catálogo afirma que nenhuma política fora de `SELECT`/`INSERT` existe.

O INSERT direto por `authenticated` é exigido pelo `SH-LEGAL-005` e, portanto, o PostgREST é uma porta real. É por isso que a versão corrente é declarada **também em SQL**: `private.current_policy_version(text)`, executável por nenhum papel, e um trigger `before insert` que recusa qualquer versão que não seja a corrente com `22023` / `POLICY_VERSION_NOT_CURRENT`. Sem isso, um cliente poderia gravar `version = '9999-12-31'` e pré-aceitar toda política futura que nunca viu — e nenhuma validação de Server Action fecharia isso, porque a Server Action não é a única porta. A paridade entre os literais em SQL e a constante `src/features/legal/versions.ts` é fixada nos dois sentidos por `version-parity.test.ts`, no padrão de `extraction-parity.test.ts`. **Consequência declarada (ADR-079): mudar a versão de um documento é uma migration mais a constante no mesmo commit.**

`public.record_policy_acceptance(p_document, p_surface)` é `SECURITY DEFINER` com `search_path` vazio, executável apenas por `authenticated`, e **não recebe versão**: quem não pode nomear uma versão não pode nomear a errada. É idempotente por `on conflict (user_id, document, version) do nothing`.

A tabela entra automaticamente no drill de cascade da SH.0 e no censo de grants — o braço do populador lê a versão corrente pela própria função em vez de fixar um literal, para que um bump de versão não faça o drill falhar por um motivo que nada tem a ver com cascata.

### `public.auth_event_attempts` e os tetos anteriores à sessão (`202608040075`, SH.5)

O ledger de abuso de autenticação: uma linha por tentativa de `signup`, `signin_failure`, `recovery` ou `resend`, com o vocabulário fechado por CHECK. **Só hashes.** Nenhuma coluna de endereço, de IP ou de texto livre existe — e o pgTAP afirma a *ausência* de `email`, `identifier`, `ip_address` e `user_agent` por nome, porque `SH-THROTTLE-007` é a regra que impede o ledger de virar um diretório de endereços que alguém chutou. `identifier_hash` e `ip_hash` são `HMAC-SHA256` sob o pepper da aplicação, com uma etiqueta de domínio (`auth:`) que os separa dos hashes do ledger do BYOK: sem ela, quem lesse as duas tabelas correlacionaria um usuário nomeado do BYOK com uma tentativa anônima — exatamente a junção que o pepper deveria impedir, reintroduzida por reutilizá-lo.

RLS `enable` **e** `force`, com uma política de negação **explícita** (`using (false) with check (false)`) em vez de nenhuma política. Nenhum papel-cliente tem privilégio de tabela algum, então a porta já estaria fechada; escrevê-la torna a intenção legível e faz um `grant` acrescentado depois falhar contra uma regra em vez de contra o vazio.

`claim_auth_event_slot(kind, identifier_hash, ip_hash, identifier_ceiling, ip_ceiling, window)` reserva um slot **inserindo**, dentro da mesma transação que contou, sob dois `pg_advisory_xact_lock` tomados sempre na mesma ordem (identificador, depois endereço) — ordem fixa é o que torna o deadlock impossível. `kind` entra na chave do lock, para que o teto de `recovery` e o de `signup` do mesmo identificador não serializem um contra o outro. O `outcome` provisório é `unknown` e **continua contando**: uma reserva que ninguém finalizou porque o processo morreu não pode virar tentativa grátis.

Duas coisas nesta migration são diferentes do padrão do BYOK e a ADR-080 registra por quê:

1. **`anon` tem `execute`.** É a primeira concessão de `execute` a `anon` neste banco. Todo evento aqui acontece antes de existir sessão, então `auth.uid()` não está disponível e o grant de `authenticated` não alcança o caso real. A alternativa — um cliente `service_role` no runtime do Next.js — trocaria um INSERT anônimo, cego por hash e de forma única, por uma credencial que ignora RLS em todas as tabelas do banco, no processo mais exposto. O que limita o caminho anônimo é o pepper *não estar aqui*: quem chama direto não calcula o hash do endereço que quer atacar. Residual declarado: buckets distintos de lixo em quantidade ilimitada, varridos em 30 dias, que não concedem nada.
2. **Os tetos são parâmetros obrigatórios, sem default**, limitados por `private.auth_event_ceiling_cap()` (executável por ninguém). `rate_limit_email_sent = 2/hora` é artefato do SMTP padrão e muda quando o Resend entrar; um default na assinatura congelaria em DDL um valor do provedor. A lista de argumentos foi fixada de primeira de propósito: `create or replace` não estende parâmetros (ADR-057).

`prune_auth_event_attempts()` varre 30 dias, é `SECURITY DEFINER` com `search_path` vazio e **não é executável por papel algum** — apagar linhas aqui zera tetos, então um grant seria uma alavanca de negação de serviço.

## Phase 2M — Slice 2M.4b: consentimento, subscription e a auditoria sem conteúdo

Migration `202608120092`, a **terceira e última** alocada pela fase. Três tabelas,
seis funções, RLS habilitada **e forçada** nas três.

### O que a migration deliberadamente NÃO cria

**Nenhuma coluna de quiet hours e nenhuma coluna de teto diário.** Essa ausência é
a decisão, não um esquecimento: `agent_preferences.quiet_start`, `.quiet_end` e
`.max_followups_per_day` já detêm essa autoridade e são lidas pelo heartbeat desde
`202607160007`. Uma segunda cópia seria uma segunda fonte de verdade para a mesma
promessa ao usuário, e o modo de falha é concreto — alguém configura silêncio uma
vez e mesmo assim é notificado às 03:00, porque a outra cópia nunca foi escrita.
`update_notification_preferences` escreve nas colunas que já existem, e o faz por
**upsert**: um `update` puro que não casasse nenhuma linha teria sucesso em
silêncio e a função devolveria `{"updated": true}` tendo descartado exatamente o
horário que o usuário acabou de configurar.

O timezone é `profiles.timezone`, já a entrada de todo limite de dia local do
produto. E a entrega **não precisa de schema algum**: `public.jobs.type` não tem
CHECK, mas nem isso foi usado — o índice único parcial sobre linhas `pending` de
`notification_deliveries` **já é** o lease, então uma linha de job seria um segundo
lease sobre o primeiro.

### A proibição de conteúdo é estrutural

A única coluna de valor escolhido pelo chamador em toda a migration é
`notification_deliveries.dedupe_hash`, e um CHECK a restringe a exatamente 64
caracteres hexadecimais minúsculos. **Uma coluna que só pode guardar um digest
SHA-256 não pode guardar um título.** `public.notifications` não serviria: ela
carrega `title` e `body`, que é precisamente o conteúdo que `2M-NOTIFY-009` proíbe
registrar, e é a superfície in-app que `2M-NOTIFY-008` exige intocada.

Um bloco `do $$` no fim da migration afirma isso contra o catálogo — nenhuma das
três tabelas pode ganhar uma coluna `title`, `body`, `payload`, `metadata`,
`data`… — junto com RLS forçada nas três e a ausência de política de escrita.

### Quem escreve

`authenticated` tem **SELECT e nada mais** nas três tabelas, e **nenhuma política
de INSERT, UPDATE ou DELETE**. Toda escrita passa por uma das seis funções:

| função | papel | o que garante |
|---|---|---|
| `register_push_subscription` | `authenticated` | o único caminho até `granted`; valida todo argumento **antes** da primeira escrita, então uma recusa não deixa estado parcial |
| `revoke_push_consent` | `authenticated` | consentimento **e** toda subscription na mesma transação — marcar só o consentimento deixaria uma subscription contra a qual o sender ainda entregaria (T-09) |
| `record_push_consent_state` | `authenticated` | os três estados que só o navegador observa; **recusa `granted`**, porque consentimento é concluído de uma subscription real e nunca afirmado por um cliente |
| `update_notification_preferences` | `authenticated` | tipo e frequência no consentimento; quiet hours e teto em `agent_preferences` |
| `begin_push_delivery` | `service_role` | os **seis** controles, no servidor, antes de enviar |
| `finish_push_delivery` | `service_role` | retentativa limitada, aposentadoria e idempotência contra worker atrasado |

Nenhuma das quatro primeiras recebe um id de usuário: o dono vem de `auth.uid()`,
então não existe argumento onde um chamador pudesse pôr o id de outra pessoa.

### O endpoint é validado porque é uma URL para a qual o servidor vai fazer POST

`https` obrigatório, e além disso são recusadas as formas que nunca são legítimas:
loopback, faixas privadas, link-local, host sem ponto, e um prefixo `user:pass@`
que esconderia um loopback atrás de um host de aparência legítima. É uma
**blocklist de formas**, não uma allowlist de fornecedores — uma allowlist de
vendors precisaria de uma migration a cada vez que um navegador mudasse de host,
e uma quarta migration é condição de parada. A allowlist **positiva** de serviços
de push vive no sender, onde custa um redeploy.

### Retentativa é limitada duas vezes, e por motivos diferentes

- **Por entrega**, com `notification_deliveries.attempts` sob CHECK ≤ 3: a
  terceira falha aposenta a entrega.
- **Por dispositivo**, com `push_subscriptions.failure_count` sob CHECK ≤ 3: a
  terceira falha aposenta o aparelho.

A segunda existe porque "indefinidamente" se mede por aparelho e não por mensagem.
Uma subscription que falha sempre sem nunca devolver 410 seria retentada para
sempre — uma entrega nova de três tentativas por vez. Uma subscription **ida**
(404/410) é aposentada de imediato, sem strikes, porque retentar algo que o
navegador descartou não pode dar certo. Quando o último aparelho sai, o
consentimento passa a `expired`, que é um estado que a superfície sabe renderizar.

### `duplicate` e `cooldown` são coisas diferentes

`duplicate` é "já está **em voo**" e é imposto pelo índice único parcial sobre
`outcome = 'pending'` — dois workers competindo pelo mesmo item não podem ambos
inserir, então a dedupe sobrevive à concorrência em vez de perder uma corrida
read-then-write. `cooldown` é "**entregue** a este item há menos de 24 horas".
Um rascunho anterior deixava uma linha entregue contar como duplicata, o que
tornava o cooldown **inalcançável**; escrever a suíte pgTAP encontrou isso.

O índice é escopado a `pending` **sozinho**, e esse escopo é o argumento de
correção: uma linha `delivered` não pode segurar a vaga para sempre, ou o cooldown
de 24 horas viraria um banimento permanente.

### Retenção

`private.retention_windows` ganha a linha `notification_deliveries` com **90 dias**
— o valor **assinado** pela PRD §14.1 e pela ADR-082, lido do registro em vez de
escrito como número na varredura. `private.prune_notification_deliveries` é
`SECURITY DEFINER` com `search_path` vazio e **não é executável por papel algum**,
nem `service_role`, e **não é agendada por ninguém**: agendar **é** autorizar, e
armá-la é ato de operador.

### A armadilha de gramática que quase foi implantada

O primeiro rascunho escrevia `pg_catalog.coalesce(...)`, `pg_catalog.least(...)` e
`pg_catalog.greatest(...)`. **Esses lookups não resolvem**: `coalesce`, `nullif`,
`greatest` e `least` são gramática SQL e não têm entrada em `pg_proc`, e sob
`search_path = ''` não existe fallback. plpgsql só faz a análise da expressão na
**primeira execução**, então a migration teria sido aplicada em silêncio e falhado
no primeiro envio real. Quem pegou foi `src/lib/supabase/sql-grammar-guard.test.ts`
— a guarda existe exatamente para isso, e a allowlist histórica dela **não** foi
ampliada.
