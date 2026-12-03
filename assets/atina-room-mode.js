/* ATINA — entrada e lobby do Modo Sala.
 * A partida reutiliza o ecrã, os componentes e as regras visuais do Solo.
 */
(function installAtinaRoomMode() {
  'use strict';
  const $ = id => document.getElementById(id);
  function mount() {
    const play = document.querySelector('.play-block');
    if (!play || $('networkMode')) return;
    const roomButton = document.createElement('button');
    roomButton.type = 'button'; roomButton.className = 'btn secondary full';
    roomButton.id = 'networkMode'; roomButton.textContent = '👥 Jogar em sala';
    roomButton.addEventListener('click', () => {
      $('networkEntry').classList.remove('hidden');
      atinaFillNetworkNickname();
    });
    play.querySelector('.actions')?.appendChild(roomButton);
    const quickPlay = document.querySelector('.atina-fast-play-grid');
    if (quickPlay) {
      const quickRoomButton = roomButton.cloneNode(true);
      quickRoomButton.id = 'networkModeQuick';
      quickRoomButton.addEventListener('click', () => {
        $('networkEntry').classList.remove('hidden');
        atinaFillNetworkNickname(); $('networkNickname').focus();
      });
      quickPlay.appendChild(quickRoomButton);
    }

    const entry = document.createElement('section');
    entry.id = 'networkEntry'; entry.className = 'card hidden'; entry.style.margin = '14px 0';
    entry.innerHTML = '<div class="row"><h2 style="margin:0">Modo Sala</h2><button type="button" class="btn secondary" id="networkEntryBack">Voltar</button></div>' +
      '<p class="muted small">Cria uma sala e partilha o código, ou entra numa sala existente.</p>' +
      '<div class="section" style="margin-bottom:7px">O TEU PSEUDÓNIMO</div><div class="card" style="margin:0 0 14px;padding:14px 16px;border:2px solid #eac05d;background:linear-gradient(135deg,#243f5b,#142b43);text-align:center;box-shadow:0 0 0 2px #eac05d22"><div id="networkNickname" aria-live="polite" style="font-size:clamp(22px,5vw,28px);line-height:1.2;font-weight:900;letter-spacing:.02em;color:#ffdc82;overflow-wrap:anywhere">A carregar…</div></div>' +
      '<label class="section" for="networkMaxPlayers">Máximo de jogadores</label><select id="networkMaxPlayers" class="answer">' +
      '<option value="2">2 jogadores</option><option value="4" selected>4 jogadores</option><option value="6">6 jogadores</option><option value="8">8 jogadores</option><option value="10">10 jogadores</option><option value="12">12 jogadores</option></select>' +
      '<button type="button" class="btn full" id="networkCreateRoom">Criar sala</button><div style="height:1px;background:var(--line);margin:16px 0"></div>' +
      '<label class="section" for="networkRoomCode">Código da sala</label><input id="networkRoomCode" class="answer" maxlength="10" autocapitalize="characters" autocomplete="off" placeholder="Código de 10 caracteres">' +
      '<button type="button" class="btn secondary full" id="networkJoinRoom">Entrar na sala</button><p id="networkStatus" class="feedback" role="status" aria-live="polite"></p>';
    play.parentElement.insertBefore(entry, play.nextSibling);

    const lobby = document.createElement('section');
    lobby.id = 'networkLobby'; lobby.className = 'hidden';
    lobby.innerHTML = '<div class="card"><div class="row"><h2 style="margin:0">Sala de jogo</h2><button type="button" class="btn secondary" id="leaveNetworkRoom">Sair da sala</button></div>' +
      '<div class="card" style="margin:12px 0;text-align:center"><div class="muted small">Código para partilhar</div>' +
      '<div id="networkLobbyCode" style="font-size:clamp(28px,8vw,40px);font-weight:950;letter-spacing:.14em;color:var(--gold);overflow-wrap:anywhere"></div><p id="networkLobbyInfo" class="muted small"></p></div>' +
      '<h3>Jogadores</h3><ul id="networkPlayers" style="padding-left:22px;line-height:1.8"></ul>' +
      '<button type="button" class="btn secondary full" id="networkReady">Confirmar a minha entrada no jogo</button>' +
      '<p id="networkLobbyStatus" class="feedback" role="status" aria-live="polite"></p>' +
      '<div id="networkHostTools" class="card hidden" style="margin-top:12px"><h3>Configuração da partida</h3>' +
      '<label class="section" for="networkDifficultyMode">Dificuldade</label><select id="networkDifficultyMode" class="answer"><option value="easy">Fácil</option><option value="medium">Normal</option><option value="hard">Difícil</option><option value="mixed">Aleatória</option></select>' +
      '<label class="section" for="networkTimerMode">Tempo por desafio</label><select id="networkTimerMode" class="answer"><option value="60">60 segundos</option><option value="90">90 segundos</option><option value="0">Sem limite de tempo</option></select>' +
      '<label class="section" for="networkChallengeCount">Número de desafios</label><input id="networkChallengeCount" class="answer" type="number" min="1" max="1000" step="1" value="10">' +
      '<label class="section" for="networkChallengeCategory">Categoria</label><select id="networkChallengeCategory" class="answer"><option value="">Todas as categorias</option></select>' +
      '<label class="section" for="networkGeographicScope">Âmbito geográfico</label><select id="networkGeographicScope" class="answer"><option value="Todos">Todos</option><option value="Portugal">Portugal</option><option value="Internacional">Internacional</option><option value="Universal">Universal</option></select>' +
      '<label class="atina-room-image-filter" for="networkOnlyWithImages" style="display:flex;align-items:center;gap:10px;margin:12px 0;padding:11px 12px;border:1px solid #38536e;border-radius:12px;background:#1a2b40"><input id="networkOnlyWithImages" type="checkbox" style="width:20px;height:20px;accent-color:#45c9c1"> Só desafios com imagens</label>' +
      '<button type="button" class="btn secondary full" id="networkAutoTeams">Distribuir jogadores pelas equipas</button><button type="button" class="btn full" id="networkStartGame">Iniciar partida</button></div></div>';
    const gameScreen = $('game');
    gameScreen.parentElement.insertBefore(lobby, gameScreen);

    $('networkEntryBack').addEventListener('click', () => entry.classList.add('hidden'));
    $('networkCreateRoom').addEventListener('click', networkCreateRoom);
    $('networkJoinRoom').addEventListener('click', networkJoinRoom);
    $('networkReady').addEventListener('click', () => networkSetReady(!networkLobbyData?.ready));
    $('networkAutoTeams').addEventListener('click', networkAutoTeams);
    $('networkStartGame').addEventListener('click', networkStartGame);
    $('leaveNetworkRoom').addEventListener('click', networkLeaveRoom);
    $('resultHome')?.addEventListener('click', () => {
      if (localStorage.getItem('atinaNetworkRoom')) void networkLeaveRoom();
    });

    $('networkDifficultyMode').value = $('difficultyMode')?.value || 'medium';
    $('networkTimerMode').value = $('timerMode')?.value || '60';
    $('networkChallengeCount').value = $('challengeCount')?.value || '10';
    const imageFilter = $('networkOnlyWithImages');
    try { if (imageFilter) imageFilter.checked = localStorage.getItem('atinaOnlyWithImages') === '1'; } catch (_) {}
    imageFilter?.addEventListener('change', () => { try { localStorage.setItem('atinaOnlyWithImages', imageFilter.checked ? '1' : '0'); } catch (_) {} });
    $('networkDifficultyMode').addEventListener('change', e => { if ($('difficultyMode')) $('difficultyMode').value = e.target.value; });
    $('networkTimerMode').addEventListener('change', e => { if ($('timerMode')) $('timerMode').value = e.target.value; });
    $('networkChallengeCount').addEventListener('change', e => { if ($('challengeCount')) $('challengeCount').value = e.target.value; });
    $('networkRoomCode').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10); });
    if (typeof networkInitChallengeSettings === 'function') networkInitChallengeSettings();
    if (typeof networkRestoreSession === 'function') void networkRestoreSession();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();