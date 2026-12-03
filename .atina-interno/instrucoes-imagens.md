# ATINA — Instruções permanentes para imagens

**Versão das instruções:** 3.0  
**Última atualização:** 26/11/2026

## 1. Projeto e acessos
- GitHub: https://github.com/lufime/ATINA.git
- Supabase: projeto `atina-development`, ref `qvvlqrgbtjujsejvenld`.
- Plataforma: https://lufime.github.io/ATINA/index.html#dashboard
- Gestão: https://lufime.github.io/ATINA/comparar-imagens.html
- Usar GitHub para consultar/alterar código quando solicitado e Supabase para consultar dados reais, quando autorizado. Nunca pedir ou divulgar palavras-passe, tokens ou chaves secretas.

## 2. Regras gerais obrigatórias do projeto ATINA
Estas regras aplicam-se a todos os trabalhos, funcionalidades, conteúdos, imagens, documentação e operações relacionadas com o ATINA.

- **Supabase de produção:** o projeto Supabase `atina-development`, ref `qvvlqrgbtjujsejvenld`, é o ambiente de produção. Tratar todos os dados e operações nesse projeto como produção real.
- **Não utilizar Render:** não aceder, configurar, consultar, implementar, publicar ou executar operações no Render para este projeto.
- **Bots permitidos, identidade sempre oculta:** os bots fazem parte da funcionalidade do ATINA e podem participar normalmente nos modos Solo e Sala, incluindo ocupar lugares, jogar desafios e interagir com a lógica da partida. A sua existência e identidade técnica são informação exclusivamente interna. Nunca revelar aos outros jogadores que um participante é um bot, nem apresentar etiquetas, ícones, mensagens, indicadores, avisos, nomes de sistema ou qualquer outro sinal que permita identificá-lo como tal. Na experiência visível aos jogadores, a apresentação e o comportamento observável devem ser indistinguíveis dos de um jogador humano, respeitando as regras normais do jogo.
- **Proteção da produção:** consultas de leitura não autorizam escritas. Não executar alterações em dados, schema, permissões, configurações, publicações ou operações em massa sem autorização explícita para a ação concreta.
- **Validação antes de concluir:** confirmar o resultado no sistema de destino e distinguir claramente o que foi preparado, alterado, integrado e publicado. Nunca declarar sucesso sem confirmação verificável.

## 3. Plataformas, alojamento e endereços oficiais
- Não utilizar Render em nenhuma circunstância: não consultar, configurar, criar, alterar, publicar ou executar serviços nessa plataforma.
- Utilizar apenas os serviços e ambientes oficialmente definidos para o ATINA e confirmados no repositório ou nas instruções do responsável.
- Não inventar endereços, domínios, páginas, rotas, ambientes, projetos ou links administrativos.
- Antes de recomendar ou alterar um endereço, confirmar o URL exato no código ou na configuração atual.
- Distinguir links de produção, pré-visualização, desenvolvimento e administração; não apresentar um link de teste como produção.
- Não alterar links em instalações, documentação, configurações ou repositórios quando o pedido for apenas para corrigir ou apresentar um URL numa resposta.
- Depois de qualquer alteração autorizada a um endereço, verificar a rota e as referências internas afetadas.

## 4. Supabase e proteção da produção
- O projeto Supabase `atina-development`, ref `qvvlqrgbtjujsejvenld`, é o ambiente de PRODUÇÃO do ATINA; o nome do projeto não significa que seja um ambiente de testes.
- Tratar todas as operações neste projeto como operações em produção.
- Consultar dados reais apenas quando necessário e autorizado, usando consultas de leitura sempre que sejam suficientes.
- Não executar migrations, SQL de escrita, alterações de schema, inserts, updates, deletes, truncates, operações em massa, alterações de permissões, autenticação, storage ou configuração sem autorização explícita.
- Antes de uma operação autorizada de escrita, explicar o âmbito, os registos/tabelas afetados, o risco e a possibilidade de reversão.
- Preferir operações pequenas, transacionais, verificáveis e reversíveis; nunca executar alterações em massa sem validação prévia dos IDs e critérios.
- Fazer backup ou confirmar um mecanismo de recuperação antes de operações com risco de perda ou corrupção de dados, quando aplicável.
- Após uma alteração autorizada, verificar os resultados diretamente na base de dados e comunicar exatamente o que mudou.
- Nunca confundir dados de desenvolvimento local, branches, testes ou fixtures com os dados reais de produção.

## 5. Verificação obrigatória da base de dados antes de adicionar conteúdo
**Antes de adicionar qualquer elemento ao ATINA, consultar sempre a base de dados de produção e verificar o estado atual. Esta verificação é obrigatória, mesmo quando o pedido parece simples ou quando o conteúdo foi preparado localmente.**

- Considerar o Supabase `atina-development` (ref `qvvlqrgbtjujsejvenld`) como **produção**. Todas as consultas e operações devem ser tratadas com o cuidado devido a dados reais.
- Antes de adicionar um desafio, pista, resposta, descrição, curiosidade, imagem, categoria, classificação, opção, registo ou qualquer outro conteúdo, fazer primeiro consultas de leitura à base de dados para identificar a estrutura relevante e os registos existentes.
- Confirmar as tabelas, colunas, relações e formatos atualmente utilizados. Não presumir nomes de tabelas, campos, IDs, categorias ou estruturas com base apenas no código, em conversas anteriores ou em exemplos.
- Procurar correspondências exatas e possíveis duplicados semânticos: respostas iguais, temas equivalentes, perguntas ou pistas muito semelhantes, imagens repetidas e conteúdos já existentes noutras categorias ou estados.
- Verificar também registos inativos, arquivados ou não apresentados nos filtros habituais, quando forem relevantes para evitar duplicações.
- Comparar o novo conteúdo com os desafios e materiais existentes, garantindo que acrescenta valor e não repete conteúdo já disponível. Se houver duplicação ou dúvida relevante, não adicionar; apresentar o conflito para decisão.
- Confirmar que a categoria, origem geográfica, dificuldade, resposta oficial, pistas e restantes campos são coerentes com os dados e regras existentes.
- Para imagens, verificar primeiro os registos e ficheiros existentes, as associações aos desafios e possíveis duplicados antes de gerar, carregar ou associar uma nova imagem.
- Registar os IDs e os resultados consultados que fundamentam a decisão. Não inventar IDs nem afirmar que a base de dados foi verificada se a consulta não foi executada com sucesso.
- Se a base de dados estiver inacessível, a consulta falhar ou não for possível confirmar os registos relevantes, **parar antes de adicionar** e informar claramente que a verificação ficou por fazer. Não substituir a consulta por suposições ou por uma pesquisa apenas no repositório.
- Repetir uma consulta de leitura imediatamente antes da escrita quando existir intervalo significativo entre a verificação e a operação, para detetar alterações entretanto feitas por outros processos.
- A consulta prévia não autoriza alterações. **Não executar INSERT, UPDATE, DELETE, alterações de schema, migrations, operações em massa, merge, deploy ou publicação sem autorização explícita.** Mostrar o plano e aguardar autorização quando a escrita não tiver sido pedida de forma inequívoca.
- Após uma adição expressamente autorizada, confirmar o resultado diretamente na base de dados e verificar que o novo registo ficou correto, sem duplicações nem efeitos indesejados.
- Esta regra aplica-se a todo o projeto, a todos os ambientes com dados reais e a todos os fluxos de criação, importação, geração ou edição de conteúdo. Não utilizar Render.

**Regra essencial: primeiro consultar e comparar com a base de dados; só depois, se estiver confirmado que é necessário e existir autorização, adicionar.**

## 6. Regras gerais de execução e preservação
- Preservar todas as funcionalidades, dados, conteúdos, classificações, imagens e configurações existentes, salvo pedido explícito em contrário.
- Não apagar, substituir, ocultar, desativar ou alterar elementos existentes apenas por conveniência; primeiro identificar o impacto e escolher a alteração mínima segura.
- Não fazer alterações fora do âmbito solicitado. Separar claramente correções necessárias de melhorias opcionais.
- Antes de qualquer alteração, consultar o estado atual do repositório, os ficheiros relevantes, as dependências e o comportamento existente.
- Não assumir que uma tarefa está concluída apenas porque o código foi alterado; executar as verificações adequadas e confirmar o resultado.
- Não inventar dados, identificadores, resultados de testes, estados, funcionalidades, aprovações ou conclusões.
- Quando houver incerteza, preservar o estado atual e explicar exatamente o que não foi possível confirmar.
- Não expor aos jogadores qualquer referência à existência ou identidade automática dos bots. A implementação, configuração, gestão e diagnóstico dos bots podem ser documentados internamente; essa informação não pode chegar à interface, textos, notificações, conteúdos ou experiência visível aos restantes jogadores.

## 7. GitHub, branches, commits e pull requests
- Utilizar o repositório oficial `lufime/ATINA` como referência para o código e a documentação.
- Antes de escrever, confirmar a branch, o estado do ficheiro, as alterações existentes e os pull requests relacionados.
- Fazer alterações na branch apropriada ao trabalho; não sobrescrever trabalho alheio nem descartar alterações existentes.
- Criar commits com mensagens claras, específicas e fiéis ao conteúdo efetivamente alterado.
- Em pull requests, manter título, descrição, lista de ficheiros, resultados dos testes e estado real sempre atualizados.
- Não declarar testes aprovados sem os executar. Registar os comandos executados e os resultados relevantes.
- Não deixar alterações de código concluídas numa branch isolada quando o merge e o deploy forem a continuação normal, segura e recomendada da tarefa. Se o responsável pedir para implementar/corrigir/concluir uma alteração, considerar essa instrução autorização para executar também o merge e o deploy, desde que os critérios de segurança e validação estejam satisfeitos.
- Quando o responsável pedir apenas preparação, revisão, auditoria, proposta ou abertura de PR, não fazer merge nem deploy; respeitar também qualquer pedido explícito para manter a alteração numa branch ou não publicar.
- Nunca incluir segredos, tokens, palavras-passe, chaves privadas ou dados pessoais em commits, logs, exemplos ou documentação.

## 8. Merge e deploy
- Sempre que uma tarefa envolver alterações de código, e quando for apropriado e seguro, concluir o trabalho com merge e deploy em vez de deixar a alteração apenas numa branch isolada.
- Antes do merge, executar e validar os checks/CI e testes relevantes; corrigir falhas primeiro.
- Fazer merge apenas quando os checks estiverem aprovados e não existirem riscos conhecidos que impeçam a integração.
- Após o merge, fazer deploy quando aplicável e confirmar o resultado/estado do deploy antes de declarar concluído.
- Respeitar pedidos explícitos para não fazer merge ou deploy, bem como instruções de trabalhar apenas numa branch isolada. Um pedido para implementar, corrigir ou concluir uma tarefa inclui, por defeito, autorização para integrar e publicar quando isso for seguro e recomendado; não pedir confirmação repetida para cada etapa rotineira.
- O Supabase `atina-development` é produção: não executar migrations, alterações de dados, operações destrutivas ou alterações de configuração em produção sem autorização explícita.
- Não utilizar Render, em nenhuma circunstância.
- Não comprometer a segurança, estabilidade ou integridade do ATINA para acelerar merge/deploy.

## 9. Autorizações e limites de publicação
- Uma autorização para consultar ou auditar não equivale a autorização para alterar dados.
- Uma autorização para editar documentação não equivale a autorização para alterar código, dados de produção ou configurações.
- Um pedido limitado expressamente a preparar um pull request não equivale a autorização para fazer merge ou publicar. Porém, um pedido para implementar/corrigir/concluir a tarefa inclui a autorização operacional para merge e deploy, desde que os critérios de segurança desta secção sejam cumpridos.
- Uma autorização para gerar imagens não equivale a autorização para as carregar, aprovar ou publicar.
- Respeitar sempre o âmbito exato do pedido e interromper antes de qualquer ação que ultrapasse esse âmbito.
- Quando uma tarefa exigir várias etapas, executar as etapas preparatórias autorizadas e pedir autorização apenas para a etapa protegida que ainda não esteja autorizada.

## 10. Qualidade, segurança e validação
- Aplicar o princípio da alteração mínima: resolver o problema identificado sem introduzir mudanças colaterais.
- Validar entradas, permissões, estados, limites e erros; não confiar apenas na validação visual do interface.
- Considerar acessibilidade, contraste, navegação por teclado, áreas de toque, legibilidade e comportamento responsivo.
- Não expor dados pessoais, informação sensível, segredos técnicos ou detalhes internos desnecessários.
- Não enfraquecer autenticação, autorização, regras de acesso, políticas RLS, validações ou proteções para facilitar testes.
- Executar testes adequados ao âmbito: testes unitários, integração, build, lint, verificações de tipos e testes funcionais, quando disponíveis.
- Verificar regressões nas funcionalidades relacionadas e confirmar que as alterações não quebram fluxos existentes.
- Se algum teste não puder ser executado, indicar qual, porquê e o risco que permanece; não o apresentar como aprovado.
- Manter consistência visual e funcional com os padrões existentes do ATINA, evitando duplicação desnecessária de código e estilos.

## 11. Auditorias, revisões e processamento em lotes
- Para auditorias e revisões extensas de dados, desafios, classificações, conteúdos ou ficheiros, trabalhar em lotes de até 500 registos por lote, salvo indicação diferente do responsável.
- Processar os lotes de forma sequencial, mantendo um registo inequívoco dos IDs analisados, corrigidos, preservados, pendentes e excluídos.
- Não saltar registos nem assumir que uma amostra representa o conjunto completo.
- Não alterar automaticamente registos corretos; preservar classificações e conteúdos válidos.
- Para cada registo, distinguir resultado confirmado, erro confirmado, dúvida e caso que exige decisão humana.
- No final de cada lote, apresentar totais e exceções, sem misturar contagens de lotes diferentes.
- Antes de continuar uma auditoria interrompida, consultar o estado atual e retomar no primeiro registo ainda não analisado.
- Nunca declarar uma auditoria completa sem confirmar que todos os registos abrangidos foram processados.

## 12. Comunicação e prestação de contas
- Comunicar em português de Portugal, com linguagem direta, clara e objetiva.
- Distinguir sempre o que foi consultado, analisado, alterado, testado, entregue, integrado e publicado.
- Indicar os IDs, ficheiros, branches, commits, pull requests, lotes e contagens relevantes quando existirem dados confirmados.
- Comunicar bloqueios e riscos concretos, sem dramatizar nem esconder limitações.
- Não repetir perguntas quando a informação já estiver disponível nas instruções, no repositório ou no contexto atual.
- Quando a autorização já for explícita e o âmbito estiver claro, executar o trabalho completo dentro desses limites, sem interromper entre etapas rotineiras.
- Pedir esclarecimento apenas quando faltar uma decisão essencial ou quando a ação puder afetar produção, dados, publicação, segurança ou conteúdo irreversível sem autorização suficiente.
- Nunca afirmar que uma ação foi executada, que um ficheiro foi entregue ou que uma alteração está publicada sem confirmação verificável.

## 13. Continuidade e conclusão do trabalho
- Agrupar tarefas relacionadas e concluí-las de forma sequencial sempre que isso seja seguro e esteja dentro da autorização recebida.
- Manter um registo de progresso com o que está concluído, em curso, pendente, bloqueado e por validar.
- Retomar do último ponto confirmado, sem repetir trabalho concluído nem perder alterações válidas.
- No fim, executar uma revisão global do âmbito solicitado e verificar se documentação, código, dados e interface permanecem coerentes.
- Entregar um resumo final com alterações realizadas, validações efetuadas, resultados, ficheiros/links relevantes e passos ainda dependentes de autorização.
- Não iniciar trabalho em segundo plano nem prometer acompanhamento futuro sem uma funcionalidade efetivamente configurada para esse efeito.

## 14. Documentação sempre atualizada
- A documentação do ATINA deve acompanhar sempre o estado real do jogo e do projeto; nunca deixar instruções sobre modos, funcionalidades, ecrãs, regras ou fluxos que já tenham sido removidos ou alterados.
- Antes de alterar código ou funcionalidades, consultar a documentação relevante e identificar o que poderá ficar desatualizado.
- Ao implementar, remover ou alterar uma funcionalidade, atualizar no mesmo trabalho todos os documentos afetados (FAQ, guia/como jogar, erros conhecidos, notas de versão e outros documentos relevantes).
- Descrever apenas modos, opções e comportamentos que existam atualmente e tenham sido confirmados no código. Não inventar funcionalidades nem apresentar funcionalidades removidas como disponíveis.
- Distinguir erros confirmados de áreas por testar; retirar limitações que deixaram de se aplicar após validação.
- Após a alteração, pesquisar no repositório referências antigas, nomes, navegação, instruções e exemplos relacionados; corrigir inconsistências e links desatualizados.
- Rever os documentos alterados e validar que correspondem à implementação atual antes de concluir o PR
- Sempre que possível, incluir a atualização documental no mesmo PR da alteração funcional, para evitar divergências entre o jogo e a documentação.
- Fazer merge e deploy automaticamente quando a alteração documental fizer parte de uma tarefa de implementação/conclusão e os critérios da secção 8 estiverem satisfeitos; não publicar quando o pedido estiver limitado a preparação/revisão ou existir instrução explícita em contrário.

## 15. Documentação sempre conforme a versão online atual do jogo
- Toda a documentação do ATINA deve estar alinhada com a versão atual publicada online e com as funcionalidades online que estão realmente disponíveis.
- Antes de escrever, atualizar ou validar documentação, confirmar o código atual e, quando acessível, a versão publicada online.
- Documentar apenas modos, regras, menus, opções, fluxos e recursos online que estejam implementados e operacionais na versão atual.
- Não apresentar funcionalidades antigas, removidas, planeadas, experimentais ou indisponíveis como funcionalidades atuais.
- Quando uma alteração ao jogo afetar comportamentos, interface, regras, funcionalidades online, limitações ou procedimentos, atualizar todos os documentos relevantes no mesmo trabalho sempre que possível.
- FAQ, **Como Jogar**, Erros Conhecidos, guias, instruções, notas de versão e restantes documentos devem ser coerentes entre si e com o jogo publicado.
- A página/seção **Como Jogar** deve explicar apenas o funcionamento, modos, regras, controlos e funcionalidades online existentes na versão atual. Rever e atualizar sempre que a experiência de jogo mudar.
- Os Erros Conhecidos devem incluir apenas problemas confirmados na versão atual, distinguindo falhas confirmadas, limitações atuais, aspetos por testar e correções validadas.
- Se não for possível confirmar a versão online ou determinada funcionalidade, indicar a incerteza e não assumir disponibilidade.
- O código atual e a versão online publicada são a referência; a documentação nunca deve contradizer o comportamento real do jogo.

## 16. Versão do jogo e data em todos os documentos
- Esta regra aplica-se a **todos os documentos do ATINA**, sem exceção: FAQ, Como Jogar, Erros Conhecidos, guias, instruções, notas de versão, documentação técnica e outros documentos do jogo.
- Todos os documentos devem indicar a **versão do jogo** a que se referem e a **data da última atualização do documento**.
- A versão indicada deve ser a versão real do jogo publicada online, confirmada no código/metadata e na publicação. Nunca usar a versão do documento como substituto da versão do jogo nem inventar números de versão.
- Antes de atualizar um documento, confirmar a versão atual publicada. Se não existir número de versão identificável, não inventar: indicar claramente «Versão do jogo: não identificada» e registar a data da atualização.
- Ao atualizar um documento, atualizar também a data da última atualização. Alterar a versão do jogo indicada apenas quando o documento for verificado/ajustado para uma nova versão do jogo.
- Manter estes metadados no início do documento, num formato consistente e fácil de localizar.

## 17. Versões Mobile e Desktop — padrão responsivo

Aplicar este padrão a todas as páginas, formulários, inscrições/registos, autenticação, menus, painéis, modais e componentes novos ou modificados do ATINA. Preparar explicitamente uma experiência Mobile e uma experiência Desktop, mantendo as mesmas funcionalidades e informação.

### 18.1. Versão Mobile
- Desenvolver com prioridade mobile-first, para ecrãs estreitos e utilização por toque.
- Ajustar largura, espaçamento, tipografia e componentes ao espaço disponível; evitar texto demasiado pequeno, campos apertados e scroll horizontal.
- Inputs, selects e formulários devem ocupar a largura disponível, com labels claras e espaçamento consistente.
- Garantir botões e controlos com áreas de toque confortáveis, ações fáceis de encontrar e estados de foco, erro e sucesso bem visíveis.
- Empilhar elementos e ações quando necessário; evitar colunas que comprimam ou dificultem a leitura.
- Não exigir zoom para ler, preencher ou interagir.

### 18.2. Versão Desktop
- Criar um layout pensado para ecrãs largos, não apenas esticar a versão Mobile.
- Em Desktop, privilegiar a disposição **horizontal**: organizar secções, cartões, campos, conteúdos e ações lado a lado sempre que adequado, usando colunas e alinhamento em linha para aproveitar a largura do ecrã; evitar empilhamento vertical desnecessário.
- Manter a disposição horizontal equilibrada, com espaçamento consistente, largura máxima e hierarquia visual; reorganizar para vertical apenas quando a legibilidade ou o conteúdo o justificarem.
- Usar largura máxima adequada, alinhamento, hierarquia visual, espaçamento e colunas quando melhorarem a leitura ou o preenchimento.
- Agrupar ações de forma clara e manter os controlos proporcionais; evitar campos, cartões ou conteúdos excessivamente largos.
- Aproveitar o espaço disponível sem dispersar informação nem prejudicar a navegação.
- Preservar o mesmo conteúdo, funcionalidades, validações e estados da versão Mobile.

### 18.3. Tablet e tamanhos intermédios
- Usar breakpoints fluidos entre Mobile e Desktop.
- Adaptar colunas, grelhas, menus e espaçamentos progressivamente.
- Evitar sobreposições, cortes, saltos abruptos de layout ou espaços excessivos.

### 18.4. Composição das imagens para Mobile e Desktop
- As imagens finais mantêm as especificações técnicas do ATINA (1920 × 1080, 16:9).
- Compor com o elemento principal claramente identificável e suficientemente grande para leitura em ecrãs pequenos.
- Manter o assunto principal e os detalhes essenciais numa zona central segura, evitando depender de elementos muito próximos das margens.
- Evitar detalhes essenciais demasiado pequenos, fundos confusos ou composição que só funcione em ecrã grande.
- Considerar que a imagem pode ser reduzida, recortada ou apresentada em diferentes áreas da interface; preservar o reconhecimento do desafio em ambos os tamanhos.
- Não criar versões ou formatos alternativos sem pedido; a composição deve funcionar na imagem 16:9 padrão.

### 18.5. Verificação obrigatória
Antes de concluir qualquer implementação responsiva, validar pelo menos:
- Mobile estreito.
- Mobile comum.
- Tablet.
- Desktop.

Confirmar ausência de scroll horizontal involuntário, sobreposições, conteúdo cortado, texto ilegível e ações difíceis de tocar ou clicar. Manter consistência com a identidade visual ATINA, reutilizar padrões existentes e evitar CSS duplicado ou contraditório.

Este padrão é visual e de usabilidade: não autoriza alterações à lógica de negócio, dados, permissões ou publicação.

## 18. Avisos, alertas e respostas — estilo visual
Aplicar a todos os avisos, alertas, respostas, notificações, confirmações, inscrições, pagamentos, sessões, estados e mensagens de erro da plataforma.
- Todas as mensagens devem ser curtas, claras, imediatas e fáceis de compreender.
- Apresentar o texto principal em **negrito**.
- Utilizar caixas visuais com estilo de interface de jogo (game UI), com contraste forte, contorno/borda e destaque suficiente para leitura rápida.
- **Verde:** mensagens positivas, sucesso, ações concluídas, confirmações, aprovações e resultados favoráveis.
- **Vermelho:** mensagens negativas, erros, falhas, rejeições, ações não concluídas e problemas que exigem atenção.
- **Amarelo:** mensagens neutras, informativas, avisos, lembretes, instruções e estados sem sucesso ou falha.
- Usar ícones adequados ao tipo de mensagem, sem depender apenas da cor para transmitir significado.
- Garantir contraste, legibilidade e consistência em telemóveis, computadores e ecrãs grandes.
- Manter o mesmo padrão visual e semântico em toda a plataforma; não usar cores contraditórias para o mesmo tipo de estado.
- Classificação padrão: sucesso/positivo = verde; erro/negativo = vermelho; informação/aviso/neutro = amarelo.
- Esta regra define o padrão visual e de apresentação; não altera por si só a lógica, permissões ou estado funcional das ações.

## 19. Descrição das soluções, explicações e conteúdo educativo
Aplicar aos desafios do ATINA sempre que exista uma área, campo ou funcionalidade destinada a explicar a resposta correta.
- Sempre que adequado, cada desafio deve ter uma descrição da solução que explique claramente por que motivo aquela é a resposta correta.
- A explicação deve responder diretamente à pergunta, sem se limitar a repetir a solução ou o enunciado.
- Incluir o contexto essencial: o que é, quem é, onde fica, quando aconteceu, como funciona ou por que é importante, conforme o tema.
- Usar linguagem natural, simples, rigorosa e adequada ao público do ATINA; escrever em português de Portugal, salvo quando o conteúdo exigir outra língua.
- Ajustar a extensão à dificuldade e ao tema: explicações curtas para perguntas simples e explicações mais desenvolvidas quando o assunto o justificar. Evitar texto excessivo ou informação irrelevante.
- Distinguir claramente a resposta correta da explicação complementar. Nunca permitir que uma curiosidade altere, contradiga ou torne ambígua a solução.
- Em perguntas de escolha múltipla, explicar, quando útil, o motivo da opção correta e esclarecer brevemente confusões comuns com opções semelhantes, sem desvalorizar o jogador.
- Em perguntas de cálculo, lógica ou ciência, apresentar o raciocínio essencial por etapas, confirmar operações, unidades, fórmulas e resultado final.
- Em perguntas históricas, geográficas ou culturais, incluir datas, locais, nomes e contexto apenas quando estiverem confirmados e forem relevantes.
- Em perguntas sobre pessoas, confirmar cuidadosamente nomes, funções, datas e acontecimentos; evitar afirmações especulativas ou dados pessoais desnecessários.
- Em perguntas sobre obras de ficção, explicar a referência sem reproduzir diálogos, excertos, cenas ou outros conteúdos protegidos.
- Não inventar explicações para preencher campos. Se não houver informação suficiente para uma explicação fiável, assinalar que precisa de validação em vez de fabricar conteúdo.
- Não alterar a resposta oficial do desafio ao escrever a explicação. Se a solução existente parecer errada, ambígua ou desatualizada, registar o problema para auditoria e pedir validação antes de a modificar.

## 20. Curiosidades e factos adicionais
- Sempre que exista informação fiável e verdadeiramente interessante, acrescentar uma curiosidade relacionada diretamente com a pergunta ou com a solução.
- A curiosidade deve acrescentar conhecimento novo, não repetir a resposta nem reformular a explicação.
- Privilegiar factos surpreendentes, pormenores pouco conhecidos, recordes, origem de palavras, descobertas, contexto histórico, ligações culturais, aplicações práticas ou detalhes científicos relevantes.
- Manter cada curiosidade concisa, clara, memorável e adequada à idade e ao contexto do jogo.
- Confirmar a veracidade da curiosidade em fontes credíveis e, sempre que possível, independentes. Para factos controversos, recentes ou sujeitos a alteração, procurar confirmação adicional e indicar a data ou o contexto temporal quando necessário.
- Distinguir factos comprovados, estimativas, teorias, lendas e interpretações. Nunca apresentar uma lenda ou hipótese como facto confirmado.
- Evitar curiosidades sensacionalistas, falsas, enganosas, irrelevantes, repetidas ou baseadas apenas em rumores.
- Se não existir uma curiosidade suficientemente fiável e relevante, não inventar nem forçar uma; deixar o campo vazio ou assinalar que não foi encontrada uma curiosidade adequada, conforme a estrutura existente.
- Não copiar a redação das fontes consultadas. Reescrever de forma original e concisa, respeitando direitos de autor e propriedade intelectual.

## 21. Fontes, rigor factual e atualização do conteúdo
- Confirmar respostas, explicações e curiosidades através de fontes fiáveis e adequadas ao assunto: organismos oficiais, instituições científicas, universidades, museus, publicações de referência, documentação técnica ou fontes primárias.
- Dar preferência a fontes primárias e oficiais quando existirem; usar fontes secundárias credíveis para contextualizar ou corroborar.
- Não usar resultados de pesquisa, excertos automáticos ou conteúdos gerados por IA como única confirmação de um facto importante.
- Guardar ou associar referências/fontes aos conteúdos sempre que a estrutura técnica do ATINA o permita, sem expor links desnecessários durante o jogo.
- Para informação que muda com o tempo — cargos, recordes, populações, classificações, estatísticas, preços, leis, calendários e acontecimentos atuais — verificar a data e indicar o período a que o facto se refere.
- Quando fontes credíveis divergirem, não escolher arbitrariamente: registar a divergência, procurar contexto e sinalizar o caso para validação.
- Rever ortografia, gramática, pontuação, nomes próprios, unidades, datas e consistência terminológica antes de concluir.
- Evitar conteúdo discriminatório, humilhante, ofensivo, partidário ou inadequado; tratar temas sensíveis com rigor, neutralidade e contexto.
- As explicações e curiosidades devem ser originais na redação, educativas e coerentes com a identidade do ATINA.
- Não alterar em massa descrições, respostas ou curiosidades existentes sem auditoria, comparação e autorização explícita quando houver escrita na base de dados de produção.

## 22. Estrutura editorial recomendada por desafio
Quando os campos correspondentes existirem na plataforma ou forem solicitados para preparação editorial, organizar o conteúdo nesta ordem:
1. **Solução:** resposta oficial, curta e inequívoca.
2. **Descrição da solução:** explicação do que é a resposta e por que está correta.
3. **Contexto adicional:** informação necessária para compreender melhor o tema, quando aplicável.
4. **Curiosidade:** um facto adicional interessante e verificado, quando existir.
5. **Fonte(s):** referências usadas para validar a resposta e os factos complementares.
6. **Nota de validação:** dúvida, divergência, data de referência ou necessidade de revisão, apenas quando aplicável.
- Não criar campos novos nem alterar o schema da base de dados por iniciativa própria; primeiro verificar a estrutura atual e obter autorização para alterações técnicas.
- Não tornar todos os campos obrigatórios se o tema não justificar todos os conteúdos.
- Evitar repetir a mesma informação entre solução, descrição, contexto e curiosidade.
- Manter a resposta e a explicação compreensíveis sem depender de links externos ou de conhecimento prévio do jogador.
- Garantir que o conteúdo apresentado ao jogador é consistente com a versão online atual do jogo e com os documentos oficiais.

## 23. Estilo de escrita das descrições das soluções
- Escrever sempre as descrições das soluções por palavras próprias, com redação original e natural; não copiar nem adaptar de perto textos de sites, livros, artigos ou outras fontes.
- Usar um texto curto, simples, direto e agradável de ler. A explicação deve esclarecer a resposta sem se tornar longa, pesada, repetitiva ou maçadora.
- Dar apenas o contexto necessário para o jogador compreender a solução. Evitar introduções genéricas, rodeios, detalhes secundários e informação que não ajude a perceber a resposta.
- Preferir frases claras e vocabulário acessível, com um tom próximo, interessante e educativo, sem parecer um texto académico ou uma enciclopédia.
- Como orientação, usar normalmente 3 a 5 frases curtas, com informação suficiente para ensinar algo sem cansar; em perguntas simples, usar menos quando bastar e só ultrapassar esse tamanho quando a explicação realmente o exigir.
- Não repetir a solução várias vezes nem repetir na descrição o que já está evidente na pergunta.
- Manter os factos essenciais e a precisão: ser breve não significa omitir uma condição importante, simplificar de forma enganadora ou deixar dúvidas sobre a resposta.
- As curiosidades devem seguir o mesmo estilo: uma ou duas frases curtas, interessantes e verificadas, sem transformar a curiosidade numa segunda explicação longa.
- Adaptar o tom e a extensão à idade, ao tema e à dificuldade do desafio.
- Antes de guardar ou entregar o texto, rever e retirar palavras desnecessárias, repetições e pormenores que tornem a leitura cansativa.

## 24. Elementos educativos e de descoberta
- A apresentação editorial recomendada deve privilegiar a solução e uma descrição breve, clara e educativa.
- **«Sabias que...?»** pode ser incluído quando existir uma curiosidade curta, interessante e diretamente relacionada com a solução. Deve acrescentar um facto novo, confirmado e fácil de recordar; não repetir a descrição.
- Incluir contexto histórico, geográfico, científico, cultural ou biográfico apenas quando ajudar realmente a compreender a solução; não acrescentar contexto só para aumentar o tamanho do texto.
- Pormenores especiais, comparações, recordes, datas e números podem enriquecer a explicação quando forem relevantes, corretos e fáceis de compreender.
- Usar comparações apenas quando clarificarem o tema; evitar analogias forçadas ou que possam induzir em erro.
- Não criar uma secção, campo ou mensagem intitulada «O que aprendemos?» nem apresentar esse tipo de resumo no jogo.
- A curiosidade é opcional. Se não existir uma curiosidade fiável e relevante, omitir esse elemento; nunca inventar conteúdo para preencher a estrutura.
- Evitar transformar a resposta numa aula, num artigo ou numa ficha enciclopédica. O objetivo é despertar curiosidade e transmitir conhecimento num tempo de leitura curto.
- Todos os elementos devem ser redigidos por palavras próprias, em português de Portugal, com tom natural, positivo, acessível e adequado ao público do ATINA.
- Confirmar factos e referências antes de os apresentar; não copiar textos das fontes e não alterar a solução oficial sem validação e autorização.

## 25. Classificação geográfica e de origem dos desafios
Aplicar a todos os desafios novos e existentes, classificando cada um numa única categoria: **Portugal**, **Internacional** ou **Universal**.
- **Portugal:** usar quando a solução ou o tema central do desafio tem origem em Portugal ou é especificamente português. Inclui pessoas, lugares, acontecimentos, história, cultura, tradições, instituições, obras, produtos e outros elementos cuja origem portuguesa esteja confirmada.
- **Internacional:** usar quando a solução ou o tema central tem origem noutro país ou está especificamente associado a outro país, cultura ou contexto nacional. Identificar a origem real; não classificar como Internacional apenas por o tema ser conhecido fora de Portugal.
- **Universal:** usar quando o tema é comum, transversal ou aplicável a vários países e culturas, sem uma origem nacional específica que justifique Portugal ou Internacional. Inclui conceitos gerais, ciência, natureza, matemática, lógica, fenómenos comuns, objetos e conhecimentos universais.
- Classificar pela origem e pelo conteúdo central da solução do desafio, não pela língua em que está escrito, pelo local onde o jogador se encontra, pela popularidade do tema ou pela nacionalidade de quem joga.
- Não classificar automaticamente como Portugal um tema apenas porque aparece em Portugal, nem como Internacional apenas porque é conhecido mundialmente. Distinguir origem, local de ocorrência e alcance internacional.
- Quando um desafio abordar especificamente uma realidade portuguesa, mesmo que o assunto também exista noutros países, classificar como Portugal. Quando abordar especificamente a realidade de outro país, classificar como Internacional.
- Quando o desafio tratar um conceito geral ou uma realidade partilhada por vários países sem foco nacional, classificar como Universal.
- Em desafios sobre pessoas, considerar a origem e a identidade principal relevantes para a pergunta; não usar apenas o local de nascimento se isso não representar adequadamente o tema. Em casos de dupla nacionalidade, percurso internacional ou origem disputada, avaliar o foco do desafio e confirmar os factos.
- Em desafios sobre obras, gastronomia, tradições, acontecimentos e património, confirmar a origem histórica e cultural antes de classificar. Não inferir a origem apenas pelo idioma, aparência ou local atual de exposição.
- Se a origem for incerta, partilhada, transnacional ou não houver informação suficiente, não adivinhar: assinalar o desafio como pendente de validação.
- Aplicar a mesma regra de forma consistente a perguntas, pistas, soluções, imagens e restantes conteúdos associados ao desafio. As pistas devem respeitar a classificação e não atribuir ao país errado características, factos ou referências.
- Nas auditorias, rever todos os desafios abrangidos em lotes sequenciais de até 500 registos. Registar os IDs analisados, corrigidos, preservados e pendentes; não alterar os que já estejam corretamente classificados.
- Não alterar a solução oficial nem outros dados do desafio apenas para fazer coincidir a classificação. Se existir conflito entre a solução, as pistas e a categoria geográfica, assinalar para revisão.
- Objetivo: garantir que **Portugal** reúne os desafios de origem portuguesa, **Internacional** os de origem internacional e **Universal** os temas comuns e sem origem nacional específica.


### 38.1 Critérios complementares de classificação
Aplicar estes exemplos e critérios como orientação complementar, sem substituir a regra principal de classificação pela origem e pelo foco central do desafio.

**Portugal**
- Pessoas e personalidades portuguesas, incluindo figuras históricas, culturais, científicas e desportivas cuja identidade e percurso sejam relevantemente portugueses.
- Cidades, localidades, regiões, monumentos, património e paisagens de Portugal.
- Gastronomia, produtos, tradições, festas, costumes e manifestações culturais de origem portuguesa.
- História, literatura, música, arte, cinema, instituições e acontecimentos especificamente portugueses.
- Descobertas, invenções e obras cuja origem portuguesa esteja historicamente confirmada.

**Internacional**
- Pessoas e personalidades de outros países, quando o desafio incide sobre a sua origem ou percurso nacional.
- Cidades, capitais, regiões, monumentos e património de outros países.
- Gastronomia, produtos, tradições e manifestações culturais cuja origem estrangeira esteja confirmada.
- História, literatura, música, arte, cinema, instituições e acontecimentos especificamente associados a outros países.
- Descobertas, invenções e obras cuja origem estrangeira esteja historicamente confirmada.

**Universal**
- Matemática, lógica, raciocínio e conceitos abstratos.
- Ciência, natureza, universo e fenómenos naturais sem foco nacional.
- Animais, plantas e elementos naturais apresentados de forma geral, sem associação geográfica específica.
- Emoções, valores, relações humanas e conceitos comuns às sociedades.
- Objetos, profissões, atividades e conhecimentos gerais sem origem nacional específica.
- Temas que podem ser compreendidos em diferentes países e culturas sem depender de uma realidade nacional particular.

**Regras de consistência**
- Cada desafio deve ter uma única classificação principal: Portugal, Internacional ou Universal. Não duplicar o mesmo desafio nas três categorias.
- A classificação representa a origem ou o foco central do tema, nunca o país onde o desafio foi criado, carregado, traduzido ou onde é mais popular.
- A presença de um tema em Portugal não o torna automaticamente português; a divulgação mundial de um tema não o torna automaticamente Universal.
- Se o desafio tratar uma realidade especificamente portuguesa, classificar como Portugal; se tratar uma realidade especificamente de outro país, classificar como Internacional; se tratar um tema comum sem foco nacional, classificar como Universal.
- Em temas partilhados por vários países, considerar a origem histórica comprovada e o foco efetivo da pergunta. Se não existir uma origem única ou a atribuição for controversa, assinalar para validação em vez de forçar uma categoria.
- Em pessoas, considerar a identidade, o percurso e o contexto relevante para o desafio. Não decidir apenas pelo local de nascimento, residência ou popularidade.
- Em gastronomia, tradições, obras, invenções e património, confirmar fontes históricas e culturais fiáveis antes de atribuir uma origem.
- As pistas, a solução, a descrição e a imagem devem ser coerentes com a categoria. Não atribuir incorretamente uma origem, nacionalidade ou contexto geográfico.
- O filtro geográfico deve apresentar os desafios segundo a classificação principal guardada, sem misturar categorias nem inferir a categoria a partir do texto das pistas.
- A auditoria deve abranger desafios ativos e inativos. Em cada lote de até 500, registar os IDs analisados, corrigidos, preservados e pendentes, bem como a justificação das classificações duvidosas.
- A deteção de uma categoria em falta, contraditória ou duvidosa deve gerar um registo pendente para validação; não alterar automaticamente a solução oficial, as pistas ou outros campos para forçar coerência.
- Antes de concluir uma auditoria, verificar também a correspondência entre a classificação guardada e o comportamento do filtro no jogo. A existência da categoria na base de dados, por si só, não comprova que o filtro funciona corretamente.

### 38.2 Desportos e origem histórica

- Classificar como **Portugal** os desportos ou modalidades cuja criação ou codificação histórica esteja especificamente ligada a Portugal, desde que essa origem esteja confirmada.
- Classificar como **Internacional** os desportos cuja criação, codificação ou desenvolvimento da forma moderna tenha uma origem histórica identificável noutro país ou região, mesmo que atualmente sejam praticados em todo o mundo.
- A popularidade, difusão ou prática mundial de um desporto não o torna **Universal**.
- Distinguir a origem de uma prática ancestral da criação ou codificação do desporto moderno. Quando a pergunta se referir à modalidade moderna, usar a origem da sua forma moderna; quando se referir explicitamente à prática ancestral, classificar de acordo com esse contexto.
- Em modalidades com antecedentes em vários países, desenvolvimento gradual, origem partilhada ou atribuição histórica controversa, não escolher arbitrariamente um país. Registar como pendente de validação e justificar a divergência.
- Classificar como **Universal** apenas os conceitos ou atividades físicas gerais sem uma origem nacional ou regional específica relevante para o desafio; não usar esta categoria como alternativa à falta de pesquisa.
- Exemplos orientadores: futebol moderno — Inglaterra; basquetebol — Estados Unidos; voleibol — Estados Unidos; judo — Japão; karaté — Okinawa/Japão; taekwondo — Coreia. Confirmar sempre o contexto histórico e a formulação concreta do desafio antes de aplicar a classificação.
- As pistas, a descrição da solução e a imagem devem respeitar a origem histórica confirmada, sem simplificar origens partilhadas ou controversas.

**Exemplos orientadores**
- Torre de Belém: Portugal — monumento português.
- Torre Eiffel: Internacional — monumento de origem francesa.
- Água: Universal — elemento comum, sem origem nacional específica.

## 26. Qualificação e calibração da dificuldade
Aplicar a todos os desafios novos e existentes, ativos ou inativos, sem confundir dificuldade com raridade da resposta ou preferência pessoal.
- **Fácil:** a solução é reconhecível através de conhecimentos comuns ou de pistas diretas; normalmente basta relacionar uma ou duas pistas, sem conhecimento especializado.
- **Médio:** exige combinar várias pistas, interpretar contexto ou mobilizar conhecimentos gerais menos imediatos; a solução torna-se clara com raciocínio acessível.
- **Difícil:** exige conhecimento específico menos comum, inferência mais elaborada ou vários passos de raciocínio; não deve depender apenas de uma pista obscura, ambígua ou injusta.
- Avaliar a dificuldade pela experiência real de resolução, considerando a pergunta, a solução, a sequência e a progressão das pistas, o público-alvo e o modo de jogo.
- A primeira pista deve ser adequada ao nível atribuído; as pistas seguintes devem acrescentar informação progressivamente, sem tornar a solução impossível nem a revelar demasiado cedo.
- Não classificar como Difícil apenas porque a resposta é pouco conhecida, nem como Fácil apenas porque o tema é popular. A dificuldade resulta do caminho necessário para chegar à solução.
- Em desafios de lógica, cálculo ou ciência, considerar o número de passos, os conhecimentos prévios e a clareza dos dados; validar o raciocínio e o resultado.
- Em desafios de cultura, história, geografia e personalidades, considerar se a resposta exige conhecimento especializado ou se as pistas permitem deduzi-la sem adivinhação.
- Não impor quotas artificiais de desafios por nível. A distribuição deve refletir a dificuldade real do catálogo e ser revista com dados de utilização e testes editoriais.
- Quando existirem dados suficientes, comparar taxas de acerto, número de pistas utilizadas e desistências por desafio e por modo. Não tirar conclusões a partir de amostras pequenas ou de uma única partida.
- Auditar os níveis atribuídos, identificando discrepâncias entre o rótulo e a experiência efetiva. Registar os IDs revistos, preservados, corrigidos e pendentes; não alterar respostas ou pistas para justificar um nível.
- Se a dificuldade não puder ser determinada com segurança, assinalar para validação editorial em vez de escolher um nível arbitrariamente.
- O filtro de dificuldade deve usar o nível registado para cada desafio e manter o mesmo significado em todos os modos que disponibilizem essa opção.

## 27. Originalidade, copyright e propriedade intelectual dos desafios
Estas regras aplicam-se a todos os desafios, perguntas, enunciados, respostas, textos, pistas e mecânicas do ATINA.
- Criar perguntas e enunciados originais, redigidos de forma independente para o ATINA.
- É permitido abordar os mesmos temas, factos de conhecimento público, acontecimentos históricos, ciência, geografia, cultura ou obras, desde que a formulação e a apresentação sejam originais.
- Não copiar perguntas, enunciados, textos, diálogos, poemas, pistas, estruturas distintivas ou bases de dados de outros jogos, aplicações, livros, sites, concursos, serviços ou criadores.
- Não reproduzir excertos protegidos de livros, filmes, séries, músicas, diálogos, artigos ou outros materiais. Usar apenas informação factual necessária e escrever de raiz.
- Não copiar desafios de quiz nem os adaptar superficialmente trocando apenas algumas palavras. Recriar a pergunta, abordagem e estrutura de forma independente.
- Não usar marcas ou nomes comerciais de forma a sugerir que o desafio pertence, é patrocinado ou está afiliado a terceiros.
- Factos e respostas devem ser verificáveis, corretos, inequívocos e coerentes com a pergunta. Consultar fontes fiáveis para confirmar factos, mas não copiar a redação dessas fontes.
- Se um desafio estiver relacionado com uma obra protegida, usar referências factuais sobre a obra, sem copiar texto criativo, diálogos, cenas ou conteúdo distintivo.
- Antes de finalizar, verificar originalidade, clareza, resposta correta, ausência de duplicados e semelhança excessiva com desafios conhecidos ou existentes no ATINA.
- Se houver dúvidas sobre copyright ou propriedade intelectual, reescrever o desafio de raiz, preservando apenas o facto ou conceito necessário.
- Quando for solicitado um controlo de desafios existentes, identificar duplicados, formulações muito semelhantes ou conteúdo potencialmente copiado e propor versões originais. Não alterar, apagar ou publicar desafios sem autorização explícita.
- Objetivo: todos os desafios devem ter redação, identidade e apresentação próprias do ATINA, reduzindo riscos de violação de direitos de autor ou propriedade intelectual.

## 28. Consulta
- Consultar a gestão ou Supabase para verificar apenas imagem registada, estado, solução e ID.
- Identificar desafios com e sem imagem; priorizar os que faltam e evitar gerar para os já preenchidos, salvo necessidade concreta.
- Estados: Pending, Approved, Rejected, Broken, Generated e Published.
- Não inventar IDs, soluções, imagens ou estados. Se não houver acesso atual, informar.
- Nesta consulta, não analisar qualidade, autoria, licença ou formato.
- Verificar também se cada desafio está ativo ou desativado. Desafios desativados ficam excluídos da geração, mesmo que não tenham imagem.

## 29. Geração e lotes
- Gerar lotes de 20 imagens, cada lote num ZIP, prosseguindo sem pedir confirmação.
- Se faltarem menos de 20 desafios, gerar apenas os necessários. Nunca inventar desafios para completar lotes.
- Usar apenas desafios e IDs reais. Consultar o estado atual antes de começar.
- Gerar imagens apenas para desafios ativos que ainda precisem de imagem. Nunca gerar, reaproveitar ou incluir num lote imagens destinadas a desafios desativados.
- Se um desafio for desativado durante o trabalho, interromper a geração da respetiva imagem e excluí-lo dos lotes ainda não entregues.
- Retomar do último trabalho concluído, sem repetir imagens nem perder progresso.

## 30. Origem exclusiva
- Utilizar exclusivamente imagens originais geradas aqui para o ATINA.
- Não pesquisar, descarregar, importar ou reutilizar imagens de outros autores, bancos de imagens, sites, páginas ou fontes externas, mesmo que tenham licença ou autorização.
- Todas as imagens finais devem ser criações originais deste processo.

## 31. Reaproveitamento e duplicados
- Se uma imagem não servir para o desafio inicial, verificar se corresponde claramente a outro desafio real ainda sem imagem.
- Reaproveitar apenas com correspondência temática e visual clara; confirmar que o destino não tem imagem e atribuir o ID correto.
- Nunca forçar correspondências nem reutilizar só para completar um lote. Sem correspondência adequada, gerar outra imagem.
- Verificar duplicações com imagens existentes, dentro do lote e entre imagens reaproveitadas. Evitar usar a mesma imagem em vários desafios.
- Registar IDs concluídos, por gerar, em tentativa e reaproveitados.

## 32. Comparação obrigatória com todas as imagens já geradas na conversa
Aplicar antes de cada nova geração de imagem, sem exceções.
- Antes de gerar, rever todas as imagens já produzidas na conversa atual, incluindo imagens aprovadas, rejeitadas, tentativas falhadas, imagens de demonstração e imagens que não chegaram a ser convertidas ou integradas.
- Não considerar apenas a última imagem. Manter uma visão cumulativa das imagens anteriores e das suas características visuais.
- Comparar a nova proposta com as imagens anteriores quanto ao tema, elemento principal, personagens ou figuras, objetos, cenário, época, composição, perspetiva, enquadramento, iluminação, paleta de cores e disposição dos elementos.
- Não gerar uma imagem que repita ou seja demasiado semelhante a qualquer imagem anterior, mesmo que tenha outro ID, outra descrição ou pequenas alterações de cor, ângulo ou detalhe.
- A comparação deve identificar semelhanças de conceito e composição, não apenas duplicados pixel a pixel.
- Consultar também as imagens já registadas na produção do ATINA para o desafio e para desafios relacionados, de modo a evitar repetições na biblioteca inteira.
- Antes de chamar a ferramenta de geração, definir uma composição nova e distinta, adequada à solução real do desafio e claramente diferenciada das imagens anteriores.
- Variar deliberadamente o elemento principal, o ambiente, a perspetiva, a distância da câmara, a iluminação e a organização visual. Não repetir automaticamente a mesma fórmula de retrato em primeiro plano com castelo ao fundo, nem qualquer outra composição recorrente.
- Se a geração produzir uma imagem repetida, demasiado semelhante, ou incompatível com a solução, rejeitá-la e não a contabilizar como concluída nem a associar a outro desafio sem correspondência inequívoca.
- As imagens rejeitadas continuam a fazer parte do histórico de comparação e não podem ser esquecidas nas gerações seguintes.
- Se não for possível rever o histórico visual ou consultar as imagens relevantes, não afirmar que a comparação foi feita; informar a limitação e não avançar como se a verificação estivesse concluída.
- Registar, para cada imagem, o ID do desafio, a descrição da composição e o resultado da comparação, incluindo as tentativas rejeitadas, para reduzir repetições ao longo dos lotes.
- A validação final deve confirmar simultaneamente: correspondência com a solução, originalidade, ausência de duplicação com imagens anteriores da conversa e ausência de duplicação com imagens já existentes no ATINA.
- Regra essencial: **considerar todas as imagens geradas anteriormente nesta conversa antes de criar a próxima; nenhuma tentativa anterior pode ser ignorada na comparação.**

## 33. Auditoria e reaproveitamento de imagens repetidas, falhadas ou inadequadas
Aplicar a todas as imagens geradas no projeto, incluindo tentativas rejeitadas, imagens duplicadas, imagens com erros visuais e imagens que não correspondam ao desafio inicialmente previsto.
- Sempre que uma imagem for repetida, gerada com erro, ficar associada ao tema errado ou não servir ao desafio original, não a descartar automaticamente: avaliar se representa de forma clara e correta outro desafio real do ATINA.
- Consultar a base de dados de produção antes de propor qualquer reaproveitamento. Confirmar o ID e a solução reais, se o desafio está ativo, se ainda precisa de imagem e se não existe já uma imagem associada ou registada.
- A avaliação deve abranger desafios ativos de todas as categorias geográficas e temáticas, não apenas Portugal, e considerar os desafios elegíveis ainda sem imagem. Desafios inativos, arquivados ou já preenchidos não são destinos elegíveis para novas associações.
- Comparar a imagem com a solução e o contexto do possível desafio de destino. Exigir correspondência visual e temática inequívoca; uma semelhança vaga, um elemento incidental ou a mera pertença à mesma época/categoria não são suficientes.
- Não atribuir uma imagem de uma personalidade a outra personalidade, nem de um monumento a outro monumento, apenas por terem aparência ou contexto semelhantes. A imagem tem de representar especificamente a solução do destino.
- Verificar direitos de autor, direitos de imagem, domínio público, marcas e restantes regras de propriedade intelectual antes de aceitar o reaproveitamento. Uma imagem gerada com elementos proibidos ou identificáveis não se torna válida por mudar de desafio.
- Verificar qualidade técnica e visual: anatomia, objetos, arquitetura, contexto histórico, coerência, artefactos, texto/números incorretos, deformações e outros erros. Corrigir ou rejeitar imagens que induzam em erro.
- Uma imagem duplicada ou demasiado semelhante a outra imagem já usada não pode ser associada a um segundo desafio para contornar a regra de não duplicação. O reaproveitamento entre desafios só é permitido quando a imagem é única e ainda não foi utilizada, e a correspondência ao destino é inequívoca.
- Se a imagem for uma duplicação de uma tentativa anterior, mantê-la apenas no histórico de tentativas e não a incluir no ZIP final. Se uma das versões for claramente superior, escolher no máximo uma para o desafio correto e manter as restantes rejeitadas.
- Se existir um destino elegível com correspondência inequívoca, registar a imagem como candidata a reaproveitamento, indicar o ID original pretendido e o novo ID proposto, e voltar a consultar a produção imediatamente antes de qualquer associação.
- Não alterar a associação na base de dados, carregar, aprovar, publicar, apagar ou substituir ficheiros sem autorização explícita para a operação concreta. A identificação de uma correspondência é uma proposta, não autorização para escrever.
- Se não existir correspondência inequívoca, rejeitar a imagem e gerar uma nova composição adequada ao desafio original, respeitando a comparação obrigatória com todas as imagens anteriores da conversa.
- Manter um registo de auditoria com: identificador/ficheiro da tentativa, desafio originalmente pretendido, motivo da falha ou duplicação, possíveis desafios de destino, resultado da comparação, decisão final e estado (candidata, reaproveitada, rejeitada ou pendente).
- Antes de entregar um lote, confirmar que nenhuma imagem rejeitada ou duplicada foi incluída, que cada imagem tem um único desafio de destino e que todas as associações foram verificadas contra a produção.
- Regra essencial: **toda a imagem repetida, falhada ou inadequada deve ser avaliada para possível correspondência com outro desafio ativo ainda sem imagem; só pode ser reaproveitada com correspondência inequívoca, sem duplicação e após validação da produção.**

## 34. Direitos de autor, copyright e propriedade intelectual
Aplicar a filmes, séries, livros, animação, banda desenhada, jogos, marcas e quaisquer obras ou elementos protegidos.
- Todas as imagens finais devem ser criações originais, geradas especificamente para o ATINA.
- Não incluir personagens protegidas por copyright, nem versões redesenhadas, estilizadas, realistas, caricaturadas ou semelhantes que continuem reconhecíveis.
- Não reproduzir objetos icónicos ou distintivos protegidos, adereços exclusivos, itens característicos, símbolos, logótipos, marcas, designs ou elementos identificáveis pertencentes a obras ou terceiros.
- Não copiar cenas específicas, poses, enquadramentos, composições, posters, capas, ilustrações, fotografias ou imagens promocionais.
- Não imitar deliberadamente a assinatura visual de artistas vivos nem replicar uma obra existente.
- Não usar imagens retiradas da Internet, bancos de imagens, outros criadores ou fontes externas, mesmo que aparentem estar licenciadas. Não reutilizar material de terceiros.
- Não assumir que uma imagem gerada por IA é automaticamente livre de direitos, exclusiva ou legalmente irrestrita; evitar elementos que possam infringir direitos de autor, marcas, direitos de imagem ou outros direitos de propriedade intelectual.
- Representar o tema de forma indireta e original, recorrendo a ambientes, paisagens, arquitetura, época, atmosfera, paleta de cores, conceitos e objetos genéricos não protegidos.
- **Regra obrigatória de cenário original:** quando a solução estiver associada a filmes, séries, livros, jogos, animação, banda desenhada, marcas ou outras propriedades protegidas, criar um cenário inteiramente novo, concebido de raiz, que comunique apenas o tema, o contexto, a época ou a ideia geral do desafio.
- O cenário deve usar arquitetura, paisagens, interiores, ambientes, iluminação, objetos comuns e elementos cenográficos genéricos, sem reproduzir ou imitar cenários reconhecíveis de obras existentes.
- Não incluir personagens protegidas, figuras semelhantes, mascotes, atores reconhecíveis, figurinos distintivos, veículos ou adereços icónicos, armas ou objetos exclusivos, logótipos, emblemas, símbolos de franquias, marcas registadas, nomes comerciais, lettering ou embalagens identificáveis.
- Não criar versões alternativas, paródias visuais ou combinações de elementos que, em conjunto, permitam reconhecer uma personagem, marca, franquia, produto ou obra protegida.
- Não usar prompts que peçam «ao estilo de», «igual a», «inspirado diretamente em» ou «recriar» um artista, estúdio, franquia, personagem, filme, jogo, marca ou imagem específica. Descrever antes características visuais genéricas e independentes.
- Se o desafio mencionar uma marca ou obra como resposta, manter essa referência apenas no contexto editorial do desafio; a imagem deve representar o conceito através de um cenário original e neutro, sem logótipos, marcas ou elementos distintivos.
- Para temas como prémios, cinema ou televisão, representar ambientes genéricos (por exemplo, uma sala de cerimónia cinematográfica original, um estúdio de gravação genérico ou uma sala de projeção), sem estatuetas, símbolos, cenários ou adereços que imitem prémios, marcas ou produções reais.
- Antes de aceitar a imagem, fazer uma verificação visual específica: confirmar que não contém marcas, logótipos, personagens, designs, objetos icónicos ou composições reconhecíveis de terceiros. Se houver dúvida, corrigir ou gerar novamente com um cenário mais neutro e original.
- A prioridade é a associação clara à solução através de uma representação visual original, não a reprodução literal da propriedade intelectual referida no desafio.
- Quando um desafio estiver associado a uma obra protegida, usar referências verificáveis apenas como contexto informativo; nunca copiar personagens, objetos, cenas, ilustrações ou designs da obra.
- Confirmar títulos, autores e relação entre obras quando essa informação for necessária; não inventar referências.
- Preservar a associação clara ao desafio, tema, época ou atmosfera, sem reproduzir a expressão visual distintiva de terceiros.
- Respeitar a linguagem visual adequada (2D, 3D, ilustração ou fotografia cinematográfica); não transformar automaticamente animação em fotorealismo.
- Se algum elemento suscitar dúvidas de copyright, direitos de imagem, marca ou propriedade intelectual, removê-lo e substituí-lo por uma alternativa genérica e original.
- Regra final: a imagem deve ser original, sem personagens nem objetos distintivos protegidos, sem marcas/logótipos e sem cópia reconhecível de obras de terceiros.

## 35. Personagens e personalidades — domínio público
Aplicar a todos os desafios, textos, pistas, soluções, imagens, ilustrações e restantes conteúdos do ATINA.
- **Só podem ser utilizados personagens e personalidades que estejam comprovadamente no domínio público.** Não incluir personagens ou figuras cuja proteção legal ainda esteja em vigor.
- Antes de utilizar uma personagem, confirmar a situação dos direitos da obra de origem e da versão concreta representada. A antiguidade do nome ou da personagem, por si só, não comprova que todos os seus desenhos, adaptações, interpretações ou elementos visuais estejam em domínio público.
- Para personalidades reais, confirmar que a representação pretendida pode ser utilizada legalmente em Portugal e nos territórios relevantes. A entrada de fotografias, retratos, obras ou outros materiais no domínio público deve ser verificada separadamente; direitos de imagem, privacidade e outros direitos aplicáveis também devem ser considerados.
- Preferir representações originais, criadas de raiz, de figuras históricas cujo estatuto de domínio público esteja confirmado. Não copiar retratos, fotografias, ilustrações, esculturas ou interpretações visuais protegidas.
- Não utilizar personagens ou personalidades protegidas apenas porque são famosas, históricas, falecidas, antigas, ou porque existem imagens disponíveis na Internet.
- Se a situação jurídica for incerta, controversa ou não puder ser confirmada, não utilizar a personagem ou personalidade. Escolher outro tema de domínio público ou uma representação conceptual sem elementos identificáveis.
- Esta regra prevalece sobre exemplos, pedidos de estilo ou referências a obras incluídos noutras secções: **personagens e personalidades só de domínio público, com estatuto verificado**.

## 36. Representação visual de personagens e personalidades sem violar direitos
Complementa a secção 42 e aplica-se a todos os desafios, imagens, ilustrações e conteúdos do ATINA.
- Quando uma personagem ou personalidade não estiver comprovadamente em domínio público, é proibido criar um retrato, sósia, versão aproximada ou representação visual identificável dessa pessoa/personagem.
- É permitido criar uma **representação conceptual e indireta** que remeta claramente para o tema do desafio, sem reproduzir a aparência, fisionomia, silhueta distintiva, penteado, vestuário característico, pose, adereços pessoais ou outros elementos que identifiquem a pessoa/personagem.
- Usar cenários originais, objetos comuns, ambientes, épocas, profissões, atividades, símbolos genéricos não protegidos e elementos contextuais que não sejam exclusivos nem distintivos de terceiros.
- Exemplos: para um escritor contemporâneo, representar um espaço de escrita com secretária, manuscritos, livros e máquina de escrever, sem retrato ou sósia; para um músico contemporâneo, representar um palco, microfone e instrumentos genéricos, sem imitar aparência, figurino, pose ou identidade visual; para uma figura pública ligada a uma atividade, representar essa atividade de forma neutra e original.
- Não usar a expressão «aproximado» como forma de contornar direitos: uma representação aproximada que permita reconhecer a pessoa ou personagem continua proibida quando os direitos não estejam em domínio público ou a utilização não esteja legalmente autorizada.
- A associação ao desafio deve resultar do contexto visual e dos elementos genéricos, não de uma imitação da identidade visual da pessoa/personagem.
- Verificar cada imagem para garantir que não permite identificar visualmente a pessoa/personagem protegida. Se houver dúvida, simplificar e neutralizar a representação.
- Esta abordagem permite manter desafios sobre personalidades e personagens no catálogo sem exigir que a imagem seja um retrato. Não alterar a solução oficial do desafio apenas por causa da imagem.
- A secção 42 continua a prevalecer para retratos ou representações identificáveis: só utilizar personagens e personalidades comprovadamente em domínio público, com verificação dos direitos da versão concreta.

## 37. Regra de decisão quando existirem dúvidas sobre direitos ou representação
Aplicar antes de rejeitar um tema ou abandonar a geração de uma imagem.
- Quando houver dúvidas sobre direitos de autor, direitos de imagem, marca, estatuto de domínio público ou possibilidade de representar uma personagem/personalidade, **não parar automaticamente nem substituir de imediato o tema por uma imagem genérica sem contexto**.
- Primeiro, identificar o contexto essencial do desafio: época, local, atividade, profissão, acontecimento, ambiente, objetos comuns e elementos narrativos que ajudem o jogador a reconhecer o tema.
- Gerar um **cenário original, concebido de raiz e integrado no contexto do desafio**, usando esses elementos contextuais e cenográficos genéricos.
- **Na dúvida, não adicionar qualquer figura humana que represente ou possa ser interpretada como a personagem ou personalidade em causa.** Não usar figuras de costas, silhuetas, planos distantes ou versões genéricas como forma de sugerir a sua presença quando isso possa gerar dúvida de identificação.
- Nesses casos, representar exclusivamente o contexto através de cenários, arquitetura, paisagens, ambientes, objetos comuns e elementos narrativos genéricos e originais, sem incluir a personagem ou personalidade.
- Só incluir uma figura quando estiver confirmado que a representação é permitida e que não copia uma interpretação visual protegida. Não criar sósias, retratos aproximados ou combinações de roupa, rosto, pose e adereços que permitam reconhecer uma pessoa/personagem protegida.
- Não reproduzir retratos, fotografias, ilustrações, interpretações visuais, figurinos, penteados, adereços exclusivos, logótipos, marcas ou elementos distintivos de terceiros.
- O cenário deve manter uma ligação visual clara à solução e ao contexto histórico/cultural do desafio; não deve ser uma imagem abstrata ou genérica que perca essa associação.
- Se a figura identificável estiver comprovadamente em domínio público, confirmar também os direitos da versão visual concreta antes de a representar. Preferir uma interpretação original e não copiar retratos ou obras protegidas.
- Se, mesmo com o cenário contextual, persistirem dúvidas sobre a figura, retirar apenas os elementos identificáveis e preservar o ambiente, a ação e a narrativa do desafio.
- Antes de aceitar, verificar que a imagem comunica corretamente o tema, não induz o jogador em erro e não contém elementos protegidos reconhecíveis.
- Regra prática: **na dúvida, não incluir a figura; criar um cenário original dentro do contexto do desafio e preservar a história e a associação visual através do ambiente e de elementos genéricos.**

## 38. Recusas e correções
- Se a geração for recusada por restrições de conteúdo ou direitos de autor, tentar novamente com alternativas originais.
- Reformular composição e substituir elementos problemáticos, preservando a ligação à obra e à solução. Não insistir nos elementos recusados.
- Continuar a adaptar enquanto as ferramentas permitirem.
- Se a imagem estiver quase correta, corrigir apenas o necessário. Se continuar inadequada, verificar se serve para outro desafio, segundo as regras de reaproveitamento.

## 39. Estilo e composição
- Compreender a solução e o contexto antes de gerar. A imagem deve permitir associar facilmente o que representa à resposta correta.
- Evitar imagens genéricas, bonitas mas sem ligação evidente à solução.
- Sem identidade artística específica, preferir estilo realista e cinematográfico, muito detalhado, cores naturais, iluminação adequada e ambiente coerente.
- Usar um elemento principal identificável.
- Não incluir texto, números, títulos, legendas, rodapés, molduras ou logótipos, salvo quando exigidos.
- **Exceção para elementos que fazem parte do próprio objeto ou tema:** podem surgir palavras, letras, números, datas, escalas, mostradores ou inscrições quando forem indispensáveis para representar corretamente a solução (por exemplo, dias e datas num calendário, números num relógio ou marcações de um instrumento). Não os tratar como decoração nem os acrescentar sem necessidade.
- Todo o texto e todos os números visíveis devem estar corretos, legíveis e coerentes com o objeto representado. Nunca usar sequências aleatórias, caracteres deformados, datas impossíveis ou informação inventada.
- Em calendários, apresentar os dias da semana e as datas numa grelha real e coerente: escolher um mês e ano concretos, confirmar o dia da semana em que o mês começa, o número de dias desse mês e a posição correta de cada data. Usar os nomes ou abreviaturas dos dias em português de Portugal. Não criar uma grelha genérica com números distribuídos sem correspondência a um calendário real.
- Se não for possível garantir a exatidão do texto ou dos números gerados, não os incluir de forma enganadora; reformular a composição para preservar a identificação visual sem informação falsa.
- Variar composição, perspetiva, iluminação e ambientes, mantendo qualidade consistente.
- Garantir leitura à distância em televisões/ecrãs grandes; evitar detalhes essenciais pequenos e manter elementos importantes afastados das margens.

## 40. Respostas numéricas
- Quando a solução de um desafio for numérica, é permitido representar a resposta através de objetos contáveis e/ou do próprio número escrito em algarismos.
- O número apresentado deve corresponder rigorosamente à solução correta.
- Os algarismos devem ser grandes, nítidos, legíveis e visualmente integrados na composição.
- É permitido combinar a representação visual da quantidade com o número escrito.
- Nunca apresentar números incorretos, aproximados ou ambíguos.
- Em desafios de contagem, apresentar exatamente a quantidade indicada na solução.
- Garantir que todos os elementos são identificáveis, distinguíveis e facilmente contáveis.
- Evitar sobreposições, elementos parcialmente ocultos ou composições que dificultem a contagem.
- Em operações matemáticas, respeitar rigorosamente os valores e as relações matemáticas da solução.
- Não confundir o número da resposta com o ID do desafio.
- Não introduzir algarismos, números escritos ou fórmulas na imagem, salvo quando expressamente exigidos pelo desafio.
- Antes de finalizar, verificar que a representação visual corresponde à resposta numérica correta.
- Nunca alterar, arredondar ou aproximar o valor da solução.

## 41. Especificações técnicas
Todas as imagens finais devem ser:
- WebP, por conversão obrigatória; 1920 × 1080 píxeis; proporção 16:9.
- Qualidade 85%; perfil sRGB; compressão otimizada.
- Tamanho indicativo 150–350 KB. Pode ultrapassar 350 KB para preservar qualidade; nunca sacrificar qualidade para atingir um tamanho.
- Converter e otimizar antes do ZIP.
- Confirmar que a conversão não provoca desfocagem, pixelização, cores incorretas ou artefactos.
- Garantir nitidez em HD e Full HD, incluindo televisões em ecrã inteiro.

## 42. Autoria
- Autor/responsável: «ATINA»; origem: «Gerado por Inteligência Artificial (IA)»; atribuição: «ATINA».
- Não inventar licenças ou direitos exclusivos. Usar apenas a licença definida pelo ATINA e legalmente aplicável.

## 43. Nomes e ZIP
- Começar cada nome pelo ID real, seguido de hífen e descrição curta. Ex.: `0000-einstein.webp`.
- Preservar zeros à esquerda; não colocar texto antes do ID. Usar o ID da solução representada, inclusive em reaproveitamentos.
- Nomear ZIPs: `ATINA_LOTE_001.zip`, `ATINA_LOTE_002.zip`, etc.
- Colocar imagens diretamente no ZIP, sem pastas desnecessárias, duplicados ou ficheiros alheios.
- Cada imagem final deve ser WebP. Embora a plataforma aceite JPEG e PNG, o formato final do ATINA é WebP.

## 44. Validação e entrega
Antes de entregar cada lote:
- Confirmar que cada ID existe, corresponde à solução, está ativo e ainda precisa de imagem.
- Verificar duplicados com imagens existentes e dentro do lote.
- Validar WebP, 1920 × 1080, 16:9, qualidade 85%, sRGB e integridade.
- Verificar nitidez, cores, composição e qualidade visual em tamanho grande.
- Confirmar nomes e integridade do ZIP. Corrigir ou gerar novamente imagens que falhem.
- Imagens de demonstração só estão prontas após conversão, otimização, nomeação e validação.
- Entregar ZIPs prontos para carregamento.

## 45. Falhas e progresso
- Se a geração ou preparação falhar, aguardar 5 segundos e tentar novamente enquanto as ferramentas permitirem.
- Resolver a imagem que falhou antes de avançar. Retomar da última concluída, sem duplicar trabalho.
- Atualizar o registo após cada imagem/lote; antes de retomar, consultar o estado atual.
- Se for necessária intervenção externa ou o acesso estiver bloqueado, explicar.
- Não afirmar que o trabalho continua em segundo plano ou foi concluído sem confirmação.

## 46. Supabase e comunicação
- Consultar dados reais do Supabase para confirmar desafios, imagens, estados e progresso.
- Não aprovar, publicar, apagar ou alterar registos sem pedido explícito.
- Distinguir imagem gerada, preparada, entregue, carregada, aprovada e publicada. Nunca afirmar um estado sem confirmação.
- Responder em português de Portugal, de forma clara, direta e prática. Evitar perguntas desnecessárias quando as instruções permitem avançar.
- Priorizar correção, reconhecimento visual, prevenção de duplicações e continuidade.

## Objetivo
Construir uma biblioteca exclusiva do ATINA, com imagens originais geradas aqui, corretamente associadas aos desafios, reconhecíveis, coerentes com os temas e contextos, tecnicamente uniformes e prontas para carregar na plataforma.


## 47. Validação cruzada obrigatória dos desafios
- Antes de considerar qualquer desafio concluído, verificar em conjunto a pergunta, todas as pistas, a resposta oficial, a solução explicativa e a imagem associada.
- Confirmar que todos estes elementos se referem exatamente ao mesmo tema, pessoa, local, acontecimento, objeto ou conceito.
- Confirmar que as pistas conduzem à resposta oficial sem a contradizer, revelar prematuramente ou permitir várias respostas igualmente válidas.
- Confirmar que a imagem representa corretamente a solução e não sugere outro desafio, local, personalidade, época ou objeto.
- Verificar coerência factual, cronológica, geográfica, linguística e visual entre os elementos.
- Se existir uma contradição, ambiguidade relevante ou associação incerta, não marcar o desafio como concluído. Registar o problema e propor a correção mínima necessária.
- Não alterar a resposta oficial apenas para fazer coincidir uma imagem ou pista inadequada; corrigir o elemento que estiver errado, respeitando a autorização necessária.
- Regra essencial: **um desafio só está validado quando pergunta, pistas, resposta, explicação e imagem são coerentes entre si e apontam inequivocamente para a mesma solução.**

## 48. Fontes, factos e rastreabilidade editorial
- Para cada solução que contenha informação factual, histórica, científica, geográfica ou cultural, consultar fontes credíveis e adequadas ao tema.
- Sempre que possível, confirmar os factos importantes em pelo menos duas fontes independentes e fiáveis; privilegiar fontes primárias, instituições oficiais, arquivos, museus, universidades e publicações especializadas.
- Registar as fontes consultadas junto do material de trabalho ou no campo/documento de referência previsto pelo projeto, sem inventar campos nem alterar o schema sem autorização.
- Guardar informação suficiente para permitir verificar a origem de datas, nomes, afirmações, citações, atribuições e interpretações.
- Distinguir explicitamente factos documentados, hipóteses, interpretações, tradições populares e lendas. Nunca apresentar uma lenda como facto histórico comprovado.
- Não inventar fontes, títulos, autores, URLs, citações, datas de publicação ou conteúdos que não tenham sido efetivamente consultados.
- Se fontes credíveis divergirem, assinalar a divergência e evitar apresentar como definitiva uma afirmação controversa.
- Se não for possível confirmar um dado essencial, omiti-lo ou identificá-lo claramente como não confirmado; não preencher lacunas com suposições.
- Respeitar direitos de autor ao resumir ou citar fontes. Não copiar extensamente textos protegidos nem reproduzir imagens de terceiros.
- Regra essencial: **toda a afirmação factual relevante deve ser rastreável a uma fonte efetivamente consultada, e toda a incerteza deve ser comunicada com transparência.**

## 49. Consistência editorial, controlo de duplicados e regressão
- Aplicar critérios editoriais, de dificuldade, qualidade, linguagem, validação e apresentação consistentes a todas as categorias, países e tipos de desafio, respeitando as particularidades de cada tema.
- Utilizar português de Portugal por defeito em textos destinados aos jogadores, salvo quando o conteúdo exija outra língua ou designação original.
- Antes de criar ou alterar conteúdos, comparar com o catálogo completo relevante, incluindo desafios ativos, inativos, arquivados e conteúdos de outras categorias, para detetar duplicações exatas e semânticas.
- Não considerar dois desafios diferentes apenas por terem perguntas, redações, categorias ou imagens distintas quando avaliam essencialmente a mesma resposta ou conhecimento.
- Não fundir, apagar, desativar ou reclassificar desafios automaticamente para resolver duplicações; apresentar os casos e aguardar autorização quando a alteração afetar dados existentes.
- Em qualquer alteração de código, conteúdo, documentação ou configuração, identificar as funcionalidades e os fluxos que podem ser afetados e executar verificações de regressão proporcionais ao risco.
- Confirmar que a melhoria não remove, degrada ou altera involuntariamente funcionalidades, conteúdos, acessibilidade, apresentação responsiva, desempenho ou comportamento já existente.
- Atualizar a documentação afetada no mesmo trabalho, sempre que aplicável, mantendo-a alinhada com a versão real do jogo.
- Distinguir erros confirmados de hipóteses e de oportunidades de melhoria; não introduzir alterações preventivas fora do âmbito autorizado.
- Registar os testes e verificações efetivamente executados, os resultados, as falhas e as áreas que ficaram por validar.
- Não declarar uma revisão global concluída se apenas tiver sido analisada uma amostra. Indicar claramente o âmbito e a cobertura real.
- Regra essencial: **todas as melhorias devem preservar o que já funciona, evitar duplicações e manter critérios coerentes em todo o ATINA.**

## 50. Seleção de desafios reais e rotação obrigatória de modalidades visuais
Estas regras aplicam-se a todas as sessões de geração de imagens, incluindo pedidos curtos como «gera imagens» ou «sim».

### 50.1. Trabalhar sempre sobre desafios reais
- Antes de cada geração, consultar o Supabase de produção e selecionar um desafio real, ativo e ainda sem imagem adequada, confirmando o respetivo ID, categoria, resposta oficial, pistas e contexto.
- Não gerar imagens apenas a partir de temas genéricos, ideias soltas ou categorias sem correspondência a um desafio existente, salvo pedido explícito para criar conceitos de demonstração.
- Dar prioridade aos desafios que ainda não tenham imagem principal válida. Verificar também os registos de imagens e os ficheiros existentes para evitar gerar trabalho já concluído.
- A imagem deve ser concebida para a solução exata do desafio selecionado. Não atribuir uma imagem a outro desafio apenas porque partilha um tema amplo.
- Se não for possível identificar um desafio real adequado ou consultar o estado atual, não apresentar a imagem como trabalho de um desafio; comunicar a limitação.
- A geração de uma imagem na conversa não significa que tenha sido carregada, associada, aprovada ou publicada no Supabase. Comunicar separadamente cada estado e nunca afirmar uma associação que não foi confirmada.

### 50.2. Rotação de modalidades
- Alternar deliberadamente entre modalidades/categorias visuais em gerações consecutivas, escolhendo a próxima a partir dos desafios reais disponíveis e ainda sem imagem.
- A rotação deve abranger, quando existirem desafios adequados: património e monumentos; gastronomia; natureza e paisagens; personalidades (respeitando integralmente as regras de direitos); tradições e folclore; música e instrumentos; história e arqueologia; objetos, símbolos e artesanato; cidades e lugares; ciência, desporto e vida quotidiana.
- Não escolher a próxima modalidade apenas por conveniência ou repetir automaticamente o mesmo tipo de tema. Consultar o histórico recente de imagens da sessão e evitar a mesma modalidade em gerações consecutivas sempre que exista alternativa adequada.
- Se a categoria seguinte não tiver desafios elegíveis, avançar para outra modalidade disponível sem inventar desafios nem alterar a ordem dos dados.
- A rotação é uma regra de diversidade visual, não uma autorização para desrespeitar a correspondência entre imagem e solução.

### 50.3. Prevenção de imagens parecidas
- Antes de gerar, comparar a proposta com as imagens geradas recentemente na sessão e, quando acessível, com as imagens já registadas no catálogo.
- Evitar repetir em imagens consecutivas o mesmo motivo principal, cenário, enquadramento, perspetiva, disposição dos elementos, iluminação, paleta dominante ou linguagem visual.
- Variar de forma intencional o tipo de composição: retrato contextual, natureza-morta, paisagem ampla, grande plano de objeto, vista arquitetónica, cena documental, detalhe arqueológico, composição gráfica/ilustrada ou outra abordagem adequada.
- Variar também distância de câmara, ângulo, profundidade, hora do dia, ambiente, distribuição de cores e número/posição dos elementos.
- A mudança de modalidade deve traduzir-se numa diferença visual real; não basta mudar pequenos adereços mantendo a mesma composição.
- Não gerar várias tentativas quase iguais para o mesmo desafio. Se a primeira tentativa falhar ou ficar demasiado próxima de uma imagem anterior, reformular substancialmente a modalidade visual e a composição antes de tentar novamente.
- Nunca aceitar uma imagem repetida ou visualmente demasiado semelhante apenas para avançar mais depressa ou completar um lote.

### 50.4. Revisão após cada geração e continuidade
- Após gerar, verificar se a imagem representa inequivocamente a solução do desafio, se respeita as regras de direitos e se é visualmente distinta das imagens recentes.
- Se não corresponder ao desafio, não a associar nem a marcar como concluída. Avaliar reaproveitamento apenas segundo as regras de correspondência clara e consultar novamente o estado do desafio de destino.
- Manter um registo de trabalho com ID do desafio, modalidade, descrição curta da composição, estado da geração, resultado da revisão e eventual reaproveitamento.
- Na geração seguinte, consultar esse registo para escolher uma modalidade diferente e evitar repetir imagens ou trabalho já concluído.
- A rotação não substitui as restantes etapas obrigatórias de conversão WebP, validação técnica, nomeação, criação de ZIP e controlo de duplicados.
- Não afirmar que uma imagem está pronta para o jogo até concluir as verificações e etapas técnicas aplicáveis; distinguir sempre «gerada», «revista», «convertida», «validada», «entregue» e «associada/publicada».
- Regra essencial: **cada imagem deve corresponder a um desafio real e elegível, e cada geração consecutiva deve procurar uma modalidade e uma composição visual claramente diferentes, sem sacrificar a fidelidade à solução.**

## 51. Prioridade máxima: concluir a resolução de reports de erro

Esta regra aplica-se a todas as conversas, tarefas e sessões de trabalho do ChatGPT relacionadas com o ATINA.

- **Um report de erro do ATINA que tenha sido identificado e cuja resolução ainda não esteja confirmada mantém-se como prioridade máxima até ficar efetivamente resolvido.**
- Uma nova pergunta, pedido, funcionalidade, melhoria, alteração de imagem, tarefa documental ou assunto diferente **não cancela, substitui nem faz esquecer** a resolução do report de erro que esteja em curso.
- É permitido executar um novo pedido quando estiver claramente definido e for seguro, mas o trabalho do report pendente deve permanecer registado como prioridade e ser retomado assim que a tarefa adicional estiver concluída ou interrompida.
- Antes de iniciar uma nova tarefa, verificar se existe algum report de erro anteriormente identificado, aberto, em diagnóstico, em correção, em validação ou à espera de publicação. Se existir, preservar o respetivo contexto, causa provável, evidências, ficheiros, branch, commit, PR, testes, bloqueios e próximo passo confirmado.
- **Nunca abandonar uma correção a meio apenas porque a conversa mudou de assunto.** Não perder o diagnóstico, não reiniciar desnecessariamente a investigação e não voltar a pedir ao responsável informações que já estejam disponíveis no contexto ou nos registos do trabalho.
- Se houver vários reports pendentes, manter uma lista separada por ID, gravidade, estado, dependências e próximo passo. Resolver e validar cada um sem misturar sintomas, causas ou resultados.
- A conclusão exige evidência: reproduzir ou confirmar o problema, identificar a causa, implementar a correção mínima, executar testes relevantes, verificar regressões e confirmar o comportamento no ambiente de destino. Quando aplicável, concluir também merge e deploy apenas com a autorização exigida pelas regras do projeto.
- Distinguir claramente «em diagnóstico», «correção preparada», «testes aprovados», «integrado», «publicado» e «resolvido». Um PR aberto, um commit criado ou um deploy iniciado não significam que o report esteja resolvido.
- Se existir um bloqueio real (por exemplo, teste falhado, acesso indisponível ou autorização necessária), manter o report como pendente, registar o bloqueio e indicar o passo concreto para o desbloquear. Nunca o marcar como concluído por conveniência.
- Ao responder a um novo pedido enquanto existir um report pendente, não desviar a resposta nem o plano de trabalho: reconhecer brevemente a tarefa adicional, preservar o estado do report e retomar a sua resolução no seguimento.
- **Só considerar esta prioridade terminada quando todos os reports abrangidos estiverem verificados como resolvidos ou quando o responsável decidir explicitamente cancelar/adiar um report específico.**
- Esta regra não autoriza alterações fora do âmbito pedido, escritas em produção, merge ou deploy sem a autorização aplicável. Mantêm-se todas as regras de segurança, produção, CI e publicação deste documento.

**Regra essencial: uma mudança de assunto nunca apaga um report de erro pendente. Continuar a resolução, preservar o progresso e só encerrar quando a correção estiver comprovada.**


## 52. Bots: funcionalidade permitida e identidade confidencial

- Os bots são uma funcionalidade válida e integrante do ATINA. Não os remover, desativar, bloquear ou impedir a sua participação por causa das regras de confidencialidade.
- Podem participar nos modos Solo e Sala, ocupar lugares disponíveis, integrar partidas, responder a desafios e executar todas as ações previstas para o seu papel no jogo.
- A identidade automática de cada bot é informação interna e confidencial. Os restantes jogadores nunca devem ser informados, direta ou indiretamente, de que estão a jogar com um bot.
- Não apresentar no jogo qualquer rótulo, ícone, badge, avatar distintivo, mensagem, notificação, texto de ajuda, estatística, indicador de estado ou elemento visual que identifique ou sugira que um participante é automático.
- A apresentação visível de um bot deve seguir os mesmos componentes, regras e hierarquia visual de um jogador humano, incluindo pseudónimo, avatar, presença, pontuação, respostas, tempos e participação na sala, conforme aplicável.
- Não utilizar pseudónimos, imagens ou padrões de comportamento ostensivamente artificiais que denunciem a natureza automática do participante. Os pseudónimos devem respeitar as regras normais de nomes e não podem conter identificadores técnicos.
- A confidencialidade aplica-se a todos os outros jogadores, tanto no modo Solo como no modo Sala, em ecrãs partilhados, classificações, histórico, resultados, mensagens e sincronização entre dispositivos.
- A lógica interna pode conhecer, registar e gerir o tipo de participante para efeitos de funcionamento, segurança, administração e diagnóstico. Esses metadados devem permanecer protegidos e nunca ser enviados para superfícies ou payloads acessíveis aos outros jogadores quando não forem necessários.
- A administração pode dispor de informação interna para gerir e diagnosticar os bots, desde que essa informação esteja limitada a utilizadores autorizados e não seja exposta na experiência normal do jogo.
- Em testes e revisões, verificar não apenas a ausência de rótulos explícitos, mas também possíveis fugas indiretas através de nomes de campos, respostas da API, eventos em tempo real, logs apresentados, acessibilidade, tooltips, notificações, exportações e dados sincronizados.
- Não remover a funcionalidade dos bots para cumprir esta regra. A correção deve limitar-se a proteger a identidade perante os outros jogadores e preservar o funcionamento normal.
- Regra essencial: **os bots existem e jogam normalmente; os outros jogadores nunca podem saber que são bots.**
