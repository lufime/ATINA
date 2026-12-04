# Triagem dos avisos de segurança do Supabase

**Data da observação:** 2026-12-03  
**Projeto observado:** `atina-development` (produção)  
**Âmbito desta PR:** documentação e consulta SQL de auditoria, sem alterações à base de dados.

## Resultado observado

A análise de segurança do Supabase reportou três grupos relevantes:

1. Funções `SECURITY DEFINER` executáveis por `anon` e/ou `authenticated`.
2. Proteção de palavras-passe comprometidas desativada no Supabase Auth.
3. Extensão `pg_net` instalada no schema `public`.

Foi feita uma consulta de leitura ao catálogo PostgreSQL. Resultado para as funções `SECURITY DEFINER` do schema `public`:

| Indicador | Resultado |
| --- | ---: |
| Funções encontradas | 137 |
| Com `search_path` explicitamente configurado | 137 |
| Sem configuração explícita de `search_path` | 0 |
| Executáveis por `anon` | 123 |
| Executáveis por `authenticated` | 125 |
| Definições que mencionam `session_token_hash` ou `token_hash` | 94 |
| Definições que mencionam `auth.uid()` | 3 |

A configuração observada é `SET search_path TO ''`, que evita a resolução de objetos através de schemas implícitos. As funções qualificam os objetos usados com o respetivo schema.

## Interpretação e limites

- O aviso do linter sobre execução por `anon`/`authenticated` não prova, por si só, uma vulnerabilidade. O ATINA usa RPCs públicas com validação própria de sessão/token, pelo que retirar EXECUTE em massa pode interromper autenticação, progressão, salas, convites e partidas.
- Os indicadores de texto no corpo das funções são apenas pistas de triagem. Não provam autorização correta nem substituem a revisão individual de cada função.
- A existência de `search_path` fixo é um bom sinal, mas não prova que todas as funções validam corretamente a identidade, o âmbito da operação, os parâmetros ou a propriedade dos recursos.
- Não se deve mover `pg_net` sem verificar primeiro as dependências, jobs e referências qualificadas.
- A proteção de palavras-passe comprometidas é uma configuração do Supabase Auth. Deve ser ativada e testada através das definições Auth do projeto, não simulada com uma migração SQL.

## Plano seguro de correção

1. Rever individualmente as funções executáveis por `anon` que não usam os padrões de sessão identificados, começando pelas operações que leem ou alteram dados privados.
2. Confirmar para cada RPC a validação de token, pertença à sala/conta, limites de parâmetros, rate limiting e dados devolvidos.
3. Restringir EXECUTE apenas quando estiver demonstrado que a função não é chamada pelo cliente público e que os fluxos alternativos estão cobertos por testes.
4. Avaliar separadamente a migração de `pg_net`, incluindo dependências e tarefas agendadas.
5. Ativar a proteção de palavras-passe comprometidas nas definições Auth e testar registo, início de sessão e recuperação.
6. Reexecutar os advisors e os testes de integração após cada conjunto pequeno de alterações.

## Segurança desta PR

- Não contém migrações.
- Não altera grants, políticas RLS, funções, extensões ou configurações Auth.
- Não altera dados nem esquema do projeto de produção.
- O ficheiro SQL associado é exclusivamente de leitura e não apresenta corpos de funções nem segredos.
- Esta PR deve permanecer aberta para revisão. Qualquer alteração efetiva à produção requer autorização explícita.
