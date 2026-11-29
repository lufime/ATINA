# ATINA — Pensa. Descobre. Atina.

Jogo de desafios em português europeu (pt-PT), com modalidades de conhecimento geral e desafios identificados por IDs estáveis.

## Modos de jogo disponíveis na interface

- **Individual (Solo)** — uma pessoa, com pontuação e sequência geridas pelo servidor.
- **Mix** — desafios de várias modalidades numa única sequência.

A interface do jogo não disponibiliza atualmente partidas online, criação/entrada em salas ou procura automática de adversários.

## Ligação e validação

O carregamento dos desafios e a validação das respostas dependem do Supabase. Não existe modo offline nem fallback de validação no browser.

O cliente envia a resposta e o servidor valida-a e calcula pontuação, penalizações, bónus, prazos, pistas reveladas e transições.

## Segurança e testes

- Dados privados de desafios não são disponibilizados como catálogo de respostas no cliente.
- As sessões de conta usam mecanismos de autenticação e validação server-side.
- Rate limiting está implementado no acesso RPC do ATINA.
- A validação automática verifica o catálogo público, a sintaxe JavaScript e a ausência de respostas e pistas não reveladas no cliente.
- O workflow de replay aplica as migrations numa instância Supabase local descartável e executa testes pgTAP.

A validação automática não substitui testes funcionais completos em browser real. Continuam relevantes testes em telemóveis, carregamento de desafios, validação, sincronização de progresso e recuperação após falhas de ligação.

Ver [SECURITY-DESIGN.md](SECURITY-DESIGN.md) para a arquitetura, decisões e limitações conhecidas.

## Versionamento e atualização visível

A página principal apresenta no rodapé a versão e a data/hora da última atualização, em hora de Portugal continental. O número segue `vMAJOR.MINOR.PATCH`: alteração pequena incrementa `PATCH`, alteração média incrementa `MINOR` e repõe `PATCH` a zero, e alteração grande incrementa `MAJOR` e repõe os restantes números a zero. A versão também é publicada em `atina-release.json` e no metadado HTML. A página consulta os metadados sem cache e verifica periodicamente se existe uma publicação nova.

## Estado e publicação

A publicação é feita através do GitHub Pages. As alterações à base de dados devem seguir migrations versionadas.

Não assumir que uma alteração está em produção apenas por existir numa branch ou em `main`: confirmar sempre o resultado do workflow de deploy e, para alterações de base de dados, o estado das migrations no projeto Supabase.

## Avisos automáticos de atualização

O workflow `.github/workflows/atina-update-notice.yml` ativa um aviso global no início de alterações publicadas na branch `main` que afetem o jogo, os recursos, as migrations ou os próprios workflows. Aguarda 180 segundos para a publicação do GitHub Pages e desativa o aviso se os passos terminarem com sucesso. Se o workflow falhar antes da desativação, o aviso poderá permanecer ativo e deverá ser verificado.

### Configuração obrigatória (uma vez)

No GitHub, abre **Settings → Secrets and variables → Actions → New repository secret** e cria:

- Nome: `ATINA_SUPABASE_SERVICE_ROLE_KEY`
- Valor: a chave **service_role** do projeto Supabase usado pelo ATINA.

Esta chave é confidencial: guarda-a apenas como GitHub Actions secret. Nunca a coloques no HTML, JavaScript ou neste repositório.

O workflow cobre commits na branch `main`, incluindo alterações em `supabase/migrations/**`. Alterações feitas manualmente no Dashboard do Supabase, fora de um workflow/migration commit, não geram um evento GitHub e não são detetadas por este mecanismo.

## Auditoria obrigatória de documentação em todos os PRs

Em cada pull request, confirmar se a alteração modifica ou afeta o comportamento real do jogo, regras, condições, mecânicas, pontuação, XP, rankings, resultados de ronda, perfil do jogador, funcionalidades, permissões ou experiência visível ao jogador. Esta revisão é obrigatória mesmo para alterações indiretas ou pequenas melhorias de interface.

Quando houver impacto, atualizar **no mesmo PR** todas as secções de documentação afetadas, incluindo:

- **Termos:** refletir o estado real e atual das regras, condições e funcionalidades.
- **Como Jogar:** descrever o funcionamento real, os fluxos, as mecânicas e os sistemas de jogo atuais.
- **FAQ:** rever perguntas e respostas para corresponder às funcionalidades e ao comportamento atualmente existentes.

### Checklist de revisão

- [ ] Comportamento real confirmado no código e validado quando necessário.
- [ ] Termos revistos e atualizados se afetados.
- [ ] Como Jogar revisto e atualizado se afetados.
- [ ] FAQ revisto e atualizado se afetados.
- [ ] Pontuação, XP, rankings, resultados e perfil coerentes com o funcionamento real, quando afetados.
- [ ] Sem contradições entre código, interface e documentação.
- [ ] Testes e CI executados e resultados verificados.

Um PR **não está pronto para merge** enquanto existirem discrepâncias relevantes entre o funcionamento real do ATINA e a documentação aplicável, ou documentação afetada por atualizar. Não alterar documentação para afirmar funcionalidades que ainda não existem ou que não tenham sido confirmadas.
