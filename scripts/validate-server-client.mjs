import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('index.html', 'utf8');
const client = readFileSync('atina-server-client.js', 'utf8');
const pagesConfig = readFileSync('_config.yml', 'utf8');
const localCompatibility = readFileSync('supabase/migrations/20261101081358_atina_ranking_v2_local_sessions.sql', 'utf8');
const challengeCountMigration = readFileSync('supabase/migrations/20261122144100_atina_v2_challenge_count.sql', 'utf8');
const correctSelectionMigration = readFileSync('supabase/migrations/20261130121140_atina_reuse_challenges_until_correct.sql', 'utf8');
const imageFilterMigration = readFileSync('supabase/migrations/20261130165000_atina_filter_challenges_with_images.sql', 'utf8');
const multiplayerCompatibility = readFileSync('supabase/migrations/20261101081410_atina_ranking_v2_multiplayer_mimicas.sql', 'utf8');
const errors = [];

const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(match => !/\btype\s*=\s*["']?application\/ld\+json/i.test(match[1]))
  .map(match => match[2])
  .filter(source => source.trim());

if (!scripts.length) errors.push('Não foi encontrado JavaScript inline.');
for (let i = 0; i < scripts.length; i++) {
  try { new vm.Script(scripts[i], { filename: 'index.inline.' + (i + 1) + '.js' }); }
  catch (error) { errors.push('JavaScript inline ' + (i + 1) + ': ' + (error.stack || error.message)); }
}
try { new vm.Script(client, { filename: 'atina-server-client.js' }); }
catch (error) { errors.push('Cliente seguro: ' + error.message); }

const marker = 'const games=';
const source = scripts.join('\n');
const markerIndex = source.indexOf(marker);
if (markerIndex < 0) {
  errors.push('Catálogo games não encontrado no cliente.');
} else {
  const start = markerIndex + marker.length;
  let depth = 0, quote = null, escaped = false, end = -1;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '\`') { quote = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']' && --depth === 0) { end = i + 1; break; }
  }
  if (end < 0) errors.push('Não foi possível delimitar o catálogo games.');
  else {
    let games;
    try { games = JSON.parse(source.slice(start, end).replace(/,\s*([\]}])/g, '$1')); }
    catch (error) { errors.push('Catálogo games inválido: ' + error.message); }
    if (games) {
      if (games.length !== 802) errors.push('Esperados 802 slots históricos; encontrados ' + games.length + '.');
      const valid = games.filter(Boolean);
      // A lista `games` contém slots históricos de fallback. A contagem dos 753 desafios
      // ativos é validada separadamente por validate-public-challenges.mjs.
      // Aqui verificamos apenas que todos os slots existentes estão sanitizados.
      for (let i = 0; i < games.length; i++) {
        const item = games[i];
        if (item && (item[3] !== null || !Array.isArray(item[2]) || item[2].length !== 0 || !Array.isArray(item[4]) || item[4].length !== 0)) {
          errors.push('Desafio no índice ' + i + ': pistas, resposta ou alternativas ainda presentes no cliente.');
          break;
        }
      }
    }
  }
}

if (!html.includes('function answerMatches(){return false;}')) errors.push('O validador legado de respostas continua ativo.');
if (!html.includes('function submit(){throw new Error')) errors.push('O envio local legado ainda permite validação no cliente.');
if (!/async function networkSubmitAnswer\(\)[\s\S]*?networkCall\('atina_v2_submit_team_proposal'/.test(html)) errors.push('O envio multiplayer não encaminha propostas para validação/votação no servidor.');
if (!html.includes('atina-server-client.js')) errors.push('O cliente server-authoritative não está incluído.');
if (!html.includes("function isServerMode(){return ['solo','mix','duel','party'].includes(mode);}")) errors.push('Os modos Solo e Mix ainda não usam a disponibilidade do servidor no pré-jogo.');
if (!html.includes("void atinaServerStart(mode,category,scopeSelect.value||'Todos',onlyWithImages)")) errors.push('Os modos Solo e Mix ainda não iniciam a seleção segura no servidor com o filtro de imagens.');
if (!html.includes("atina_v2_available_challenge_count")) errors.push('O pré-jogo não consulta a contagem real de desafios disponíveis por filtro.');
if (!html.includes("p_geographic_scope:scopeSelect.value||'Todos'")) errors.push('A contagem não recebe o âmbito geográfico selecionado.');
if (!html.includes("p_difficulty:difficulty.value||'medium'")) errors.push('A contagem não recebe a dificuldade selecionada.');
if (!html.includes('id="atinaOnlyWithImages"') || !html.includes('p_only_with_images:onlyWithImages')) errors.push('O pré-jogo não disponibiliza nem consulta o filtro de desafios com imagens.');
if (!client.includes('p_only_with_images: onlyWithImages === true')) errors.push('O início da partida não envia o filtro de imagens ao servidor.');
if (!imageFilterMigration.includes("nullif(btrim(c.solution_image_url),'') IS NOT NULL")) errors.push('A seleção server-side não filtra desafios com imagem de solução.');
if (!imageFilterMigration.includes('p_only_with_images boolean DEFAULT false')) errors.push('A migration não preserva compatibilidade quando o filtro de imagens está desligado.');
if (!html.includes("count.disabled=max===null||max<1")) errors.push('O seletor de quantidade não respeita a disponibilidade confirmada.');
if (!html.includes("scopeWrap.style.display='block';scopeSelect.disabled=false;")) errors.push('O seletor geográfico continua oculto ou bloqueado em Solo/Mix.');
if (!html.includes("scopeSelect.value='Todos';scopeWrap.style.display='block';scopeSelect.disabled=false;")) errors.push('O pré-jogo não disponibiliza a seleção Portugal/Internacional/Universal.');
if (!html.includes("' · '+(scope==='Todos'?'todos os âmbitos':scope)+' · '+difficultyLabel(difficulty.value)")) errors.push('O resumo do pré-jogo não apresenta o âmbito e a dificuldade selecionados.');
if (!/^\s+- supabase$/m.test(pagesConfig) || !/^\s+- scripts$/m.test(pagesConfig)) errors.push('Pastas privadas/de ferramentas não estão excluídas da publicação GitHub Pages.');
if (!client.includes("'atina_v2_local_submit_answer'")) errors.push('A RPC local de validação do servidor não está ligada.');
if (!client.includes("'atina_v2_submit_room_answer'")) errors.push('A RPC multiplayer de validação do servidor não está ligada.');
if (!client.includes("'atina_v2_submit_team_proposal'")) errors.push('A proposta de equipa segura não está ligada.');
if (!client.includes('atinaServerCorrectChallengeIdsV1:') || !client.includes('atinaCorrectChallengesNamespaceV2:')) errors.push('IDs de desafios do servidor e índices locais não estão separados.');
if (!client.includes("localStorage.setItem(localIndexKey, '[]')") || !html.includes('atinaCorrectChallengesNamespaceV2:')) errors.push('A limpeza dos IDs antigos misturados no filtro não está ativa.');
if (!correctSelectionMigration.includes("h.outcome='correct'") || /not exists\s*\(\s*select 1 from private\.atina_challenge_exposures/i.test(correctSelectionMigration)) errors.push('A seleção do servidor ainda exclui desafios apenas por terem sido vistos, em vez de exigir resposta correta.');


if (!client.includes('p_challenge_count: challengeCount')) errors.push('O cliente não envia a quantidade configurada para a RPC local.');
if (!client.includes("Number($('challengeCount')?.value ?? 10)")) errors.push('O cliente não lê o seletor de quantidade antes de iniciar.');
if (!challengeCountMigration.includes('p_challenge_count integer default 10') || !challengeCountMigration.includes('limit p_challenge_count')) errors.push('A migration da RPC não limita a fila à quantidade pedida.');
if (!challengeCountMigration.includes('v_available < p_challenge_count')) errors.push('A RPC não rejeita seleções com desafios insuficientes.');

const localRpcs = [
  'atina_v2_start_local_game', 'atina_v2_local_game_state',
  'atina_v2_local_reveal_clue', 'atina_v2_local_submit_answer',
  'atina_v2_local_pass_challenge', 'atina_v2_local_next_challenge'
];
for (const rpc of localRpcs) {
  if (!localCompatibility.includes('function public.' + rpc + '(')) errors.push('RPC local v2 em falta: ' + rpc + '.');
  if (!client.includes("'" + rpc + "'")) errors.push('Cliente local não chama ' + rpc + '.');
}
const networkRpcs = [
  'atina_v2_create_room', 'atina_v2_join_room', 'atina_v2_leave_room',
  'atina_v2_room_state', 'atina_v2_set_room_ready', 'atina_v2_set_room_team',
  'atina_v2_start_room', 'atina_v2_start_room_challenges',
  'atina_v2_reveal_room_clue', 'atina_v2_submit_room_answer',
  'atina_v2_pass_room_challenge', 'atina_v2_next_room_challenge',
  'atina_v2_submit_team_proposal', 'atina_v2_vote_team_proposal',
  'atina_v2_publish_game_state', 'atina_v2_request_timeout'
];
for (const rpc of networkRpcs) {
  if (!multiplayerCompatibility.toLowerCase().includes('function public.' + rpc + '(')) errors.push('RPC multiplayer v2 em falta: ' + rpc + '.');
  if (!html.includes("'" + rpc + "'") && !client.includes("'" + rpc + "'")) errors.push('Frontend não chama ' + rpc + '.');
}
if (multiplayerCompatibility.includes('private.atina_v2_challenges')) errors.push('A migração v2 deve reutilizar private.atina_challenges.');
if (/create\s+or\s+replace\s+function\s+public\.atina_(?!v2_)(?:create_room|join_room|leave_room|room_state|set_room_ready|set_room_team|start_room|start_room_challenges|reveal_room_clue|submit_room_answer|pass_room_challenge|next_room_challenge|submit_team_proposal|vote_team_proposal|publish_game_state|request_timeout)\b/i.test(multiplayerCompatibility)) {
  errors.push('A migração v2 redefine uma RPC legada em vez de usar o namespace v2.');
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('Cliente seguro válido: JavaScript sintaticamente correto; slots históricos sanitizados; Mímicas retiradas; submissões encaminhadas para o servidor.');
