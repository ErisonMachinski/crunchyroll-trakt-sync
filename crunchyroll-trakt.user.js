// ==UserScript==
// @name         Crunchyroll → Trakt
// @name:pt-BR   Crunchyroll → Trakt
// @namespace    cr2trakt
// @version      1.7.0
// @description  Sync your Crunchyroll watch history to Trakt, with a preview before sending.
// @description:pt-BR  Envia seu histórico da Crunchyroll para o Trakt, com prévia antes de enviar.
// @author       ErisonMachinski
// @license      MIT
// @homepageURL  https://github.com/ErisonMachinski/crunchyroll-trakt-sync
// @supportURL   https://github.com/ErisonMachinski/crunchyroll-trakt-sync/issues
// @updateURL    https://raw.githubusercontent.com/ErisonMachinski/crunchyroll-trakt-sync/main/crunchyroll-trakt.user.js
// @downloadURL  https://raw.githubusercontent.com/ErisonMachinski/crunchyroll-trakt-sync/main/crunchyroll-trakt.user.js
// @match        https://www.crunchyroll.com/*
// @match        https://static.crunchyroll.com/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        unsafeWindow
// @grant        GM_setClipboard
// @connect      api.trakt.tv
// ==/UserScript==

(function () {
  'use strict';

  const W = unsafeWindow;

  /* ---------- Dentro do player (iframe): só repassa os eventos do vídeo para a página ---------- */
  if (window.top !== window.self) {
    const seen = new WeakSet();
    const post = (type, v) => window.parent.postMessage({ cr2trakt: 1, type, cur: v.currentTime, dur: v.duration }, '*');
    setInterval(() => {
      document.querySelectorAll('video').forEach((v) => {
        if (seen.has(v)) return;
        seen.add(v);
        ['play', 'pause', 'ended', 'timeupdate'].forEach((ev) => v.addEventListener(ev, () => post(ev, v)));
      });
    }, 1500);
    return;
  }
  if (location.hostname !== 'www.crunchyroll.com') return;
  const TRAKT = 'https://api.trakt.tv';
  const CR = 'https://www.crunchyroll.com';
  const CR_WEB_CLIENT = 'noaihdevm_6iyg0a8l0q'; // client público do site (usado só se não der pra capturar o token da página)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const store = {
    get: (k, d) => GM_getValue(k, d),
    set: (k, v) => GM_setValue(k, v),
    del: (k) => GM_deleteValue(k),
  };
  // log no console + últimas linhas guardadas em memória (para o botão "Copiar informações de erro")
  const LOGS = [];
  const log = (...a) => {
    console.log('[CR→Trakt]', ...a);
    const line = a.map((x) => (x instanceof Error ? `${x.name}: ${x.message}` : typeof x === 'object' ? (() => { try { return JSON.stringify(x); } catch (_) { return String(x); } })() : String(x))).join(' ');
    LOGS.push(`${new Date().toISOString().slice(11, 19)} ${line}`);
    if (LOGS.length > 80) LOGS.shift();
  };

  /* =========================================================
   * 0. Idioma / Language (pt-BR or English, from the browser)
   * ========================================================= */
  const LANG = (navigator.language || 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en';
  const I18N = {
    pt: {
      locale: 'pt-BR', se: (s, e) => `T${s}E${e}`,
      crRefused: 'A Crunchyroll recusou o acesso ({status}). Você está logado no site? Recarregue a página e tente de novo.',
      crAuthFail: 'Não consegui autenticar na Crunchyroll. Recarregue a página (logado) e tente de novo.',
      net: 'Falha de rede ao falar com o Trakt.',
      connectFirst: 'Conecte o Trakt primeiro.',
      expired: 'A sessão do Trakt expirou. Conecte de novo.',
      rejected: 'O Trakt recusou o login. Conecte de novo.',
      rate: 'Trakt: limite de requisições atingido. Tente daqui a pouco.',
      needId: 'Cole o Client ID primeiro.',
      loginExpired: 'O login expirou. Clique em conectar de novo.',
      tokenFail: 'O Trakt recusou o login ({status}). Confira o Client ID e se o Redirect URI do seu app é exatamente {uri}',
      abs: 'nº absoluto {n}', pos: 'posição {n}',
      finishing: 'Finalizando login no Trakt…',
      connectedMsg: 'Conectado! Agora clique em "Buscar histórico e comparar".',
      connectTitle: 'Conectar ao Trakt',
      redirectLabel: 'Redirect URI (igual ao cadastrado no seu app do Trakt)',
      connectBtn: 'Salvar e entrar no Trakt',
      connectHint: 'Você vai para o Trakt, autoriza e volta para a Crunchyroll já conectado.',
      howTo: 'Como criar o app no Trakt',
      connected: '✅ Trakt conectado · {n} episódio(s) enviados por este script',
      disconnect: 'Desconectar', forget: 'Esquecer enviados',
      onlyWatched: 'Só o que foi assistido até o fim (≥{pct}%)',
      limit: 'Limite de itens (vazio = tudo)',
      load: 'Buscar histórico e comparar',
      tabPending: 'Para enviar ({n})', tabSent: 'Já enviados ({n})',
      clickLoad: 'Clique em "Buscar histórico e comparar" para ver o que falta enviar.',
      nothing: 'Nada novo para enviar. 🎉',
      send: 'Enviar {n} para o Trakt', selSure: 'Marcar só os confiáveis', selNone: 'Desmarcar todos',
      noMatch: 'sem par', sure: 'confiável', check: 'conferir ({how})',
      showNotFound: 'série não encontrada', fix: 'trocar série',
      noneSent: 'Nenhum episódio enviado ainda.',
      unsendHint: 'Clique em ↺ para tirar um item daqui; ele volta para "Para enviar" na próxima busca.',
      noDetails: '(sem detalhes)', wasInTrakt: 'já estava no Trakt', sentOn: 'enviado {d}', unsendTitle: 'Tirar da lista',
      disconnected: 'Desconectado.',
      forgetConfirm: 'Esquecer a lista de episódios já enviados? (Não apaga nada do Trakt.)',
      forgotten: 'Lista de enviados apagada.',
      fixPrompt: 'Cole o link da série no Trakt (ex.: https://trakt.tv/shows/frieren-beyond-journey-s-end):',
      reading: 'Lendo seu histórico da Crunchyroll…', readingN: 'Lendo seu histórico da Crunchyroll… {n} itens',
      checkingTrakt: 'Conferindo o que já está no seu Trakt…',
      searching: 'Procurando no Trakt: {title} ({i}/{n})',
      summary: '{pending} episódio(s) novos para enviar ({done} já enviados ficam na aba "Já enviados").\n✅ {sure} confiáveis já marcados · ⚠️ {check} para conferir · ❌ {none} sem par.',
      sending: 'Enviando para o Trakt… {i}/{n}',
      done: 'Pronto! {n} episódio(s) adicionados ao seu histórico do Trakt.',
      close: 'Fechar (Esc)',
      filterName: 'Filtrar por nome…', since: 'desde', showing: 'Mostrando {n} de {total}', clearFilter: 'limpar filtro',
      undo: '↶ Desfazer último envio ({n})',
      undoConfirm: 'Remover do seu histórico do Trakt os {n} item(ns) enviados em {when}?\n\nEles voltam para "Para enviar".',
      undone: 'Desfeito: {n} item(ns) removidos do seu histórico do Trakt.',
      settings: 'Ajustes', thrLabel: 'Contar como assistido a partir de (%)',
      thrHint: 'vale para o histórico e para o scrobble (no scrobble, o mínimo é 80%, exigência do Trakt)',
      autoIntLabel: 'Intervalo mínimo do modo automático', minutes: '{n} min', hours: '{n} h',
      tools: 'Ferramentas', exportFix: 'Exportar correções', importFix: 'Importar correções', copyDiag: 'Copiar informações de erro',
      toolsHint: 'Para levar suas correções (séries/filmes trocados e regras de episódio) para outro computador: exporte aqui e importe lá.',
      exported: 'Correções copiadas! No outro computador, use "Importar correções" e cole.',
      importPrompt: 'Cole aqui as correções exportadas do outro computador:',
      imported: '{n} correção(ões) importadas.', importBad: 'Não reconheci esse texto. Use o que foi copiado em "Exportar correções".',
      diagCopied: 'Informações copiadas. Cole na issue do GitHub (não contém senhas nem tokens).',
      scrLabel: 'Scrobble em tempo real (experimental)',
      scrHint: 'enquanto você assiste aqui, o Trakt mostra "assistindo agora" e marca o episódio ao chegar em {pct}%',
      scrWatching: 'Trakt: assistindo agora · {label}', scrDone: 'Trakt: {label} marcado como assistido ✓',
      scrSkip: 'Trakt: não identifiquei este episódio com segurança; ele vai pelo histórico depois.',
      tabWl: 'Watchlist', wlLoad: 'Comparar watchlist',
      wlHint: 'Envia os animes e filmes da sua lista da Crunchyroll para a watchlist do Trakt.',
      wlSend: 'Adicionar {n} à watchlist do Trakt', wlIn: 'já na watchlist', wlReading: 'Lendo sua watchlist da Crunchyroll…',
      wlSummary: '{total} item(ns) na sua lista da Crunchyroll · {pending} ainda não estão na watchlist do Trakt.',
      wlDone: 'Pronto! {n} item(ns) adicionados à watchlist do Trakt.', wlEmpty: 'Sua watchlist da Crunchyroll está vazia.',
      wlFail: 'Não consegui ler sua watchlist da Crunchyroll ({status}).',
      movie: 'Filme', movieNotFound: 'filme não encontrado', fixMovie: 'trocar filme', byGuess: 'busca',
      fixMoviePrompt: 'Cole o link do filme no Trakt (ex.: https://trakt.tv/movies/suzume-2022):',
      autoLabel: 'Modo automático', autoHint: 'ao abrir a Crunchyroll, envia sozinho os episódios confiáveis (no máximo a cada {min})',
      autoSent: '{n} enviado(s)', autoReview: '{n} para conferir',
      autoError: '⚠️ Trakt: a sincronização automática falhou. Clique para ver.',
      byDate: 'data', byTitle: 'título', byRule: 'sua regra', byManual: 'sua correção',
      fixEp: 'corrigir episódio',
      fixEpPrompt: 'Qual é o episódio certo no Trakt? Digite temporada e episódio (ex.: T2E1).\nNa Crunchyroll este é: {cur}',
      badEp: 'Não entendi. Use o formato T2E1.',
      epNotFound: 'O Trakt não tem {se} nessa série.',
      applyRule: 'Aplicar a mesma correção para toda a temporada "{season}"?\n\nOK = toda a temporada ({from} → {to}, e assim por diante)\nCancelar = só este episódio',
      needShow: 'Escolha a série primeiro (link "trocar série").',
    },
    en: {
      locale: 'en-US', se: (s, e) => `S${s}E${e}`,
      crRefused: 'Crunchyroll refused access ({status}). Are you logged in? Reload the page and try again.',
      crAuthFail: "Couldn't authenticate with Crunchyroll. Reload the page (logged in) and try again.",
      net: 'Network error while talking to Trakt.',
      connectFirst: 'Connect Trakt first.',
      expired: 'Your Trakt session expired. Please connect again.',
      rejected: 'Trakt rejected the login. Please connect again.',
      rate: 'Trakt rate limit reached. Try again in a moment.',
      needId: 'Paste your Client ID first.',
      loginExpired: 'Login expired. Click connect again.',
      tokenFail: "Trakt rejected the login ({status}). Check your Client ID and that your app's Redirect URI is exactly {uri}",
      abs: 'absolute #{n}', pos: 'position {n}',
      finishing: 'Finishing Trakt login…',
      connectedMsg: 'Connected! Now click "Load history and compare".',
      connectTitle: 'Connect to Trakt',
      redirectLabel: 'Redirect URI (same as in your Trakt app)',
      connectBtn: 'Save and sign in to Trakt',
      connectHint: "You'll go to Trakt, approve, and come back to Crunchyroll already connected.",
      howTo: 'How to create the Trakt app',
      connected: '✅ Trakt connected · {n} episode(s) sent by this script',
      disconnect: 'Disconnect', forget: 'Forget sent items',
      onlyWatched: 'Only fully watched items (≥{pct}%)',
      limit: 'Item limit (empty = all)',
      load: 'Load history and compare',
      tabPending: 'To send ({n})', tabSent: 'Already sent ({n})',
      clickLoad: 'Click "Load history and compare" to see what is left to send.',
      nothing: 'Nothing new to send. 🎉',
      send: 'Send {n} to Trakt', selSure: 'Select confident only', selNone: 'Unselect all',
      noMatch: 'no match', sure: 'confident', check: 'review ({how})',
      showNotFound: 'show not found', fix: 'change show',
      noneSent: 'No episodes sent yet.',
      unsendHint: 'Click ↺ to remove an item from here; it goes back to "To send" on the next load.',
      noDetails: '(no details)', wasInTrakt: 'already on Trakt', sentOn: 'sent {d}', unsendTitle: 'Remove from list',
      disconnected: 'Disconnected.',
      forgetConfirm: 'Forget the list of sent episodes? (Nothing is deleted from Trakt.)',
      forgotten: 'Sent list cleared.',
      fixPrompt: 'Paste the show link on Trakt (e.g. https://trakt.tv/shows/frieren-beyond-journey-s-end):',
      reading: 'Reading your Crunchyroll history…', readingN: 'Reading your Crunchyroll history… {n} items',
      checkingTrakt: 'Checking what is already on your Trakt…',
      searching: 'Searching Trakt: {title} ({i}/{n})',
      summary: '{pending} new episode(s) to send ({done} already sent are in the "Already sent" tab).\n✅ {sure} confident pre-selected · ⚠️ {check} to review · ❌ {none} with no match.',
      sending: 'Sending to Trakt… {i}/{n}',
      done: 'Done! {n} episode(s) added to your Trakt history.',
      close: 'Close (Esc)',
      filterName: 'Filter by name…', since: 'since', showing: 'Showing {n} of {total}', clearFilter: 'clear filter',
      undo: '↶ Undo last send ({n})',
      undoConfirm: 'Remove from your Trakt history the {n} item(s) sent on {when}?\n\nThey go back to "To send".',
      undone: 'Undone: {n} item(s) removed from your Trakt history.',
      settings: 'Settings', thrLabel: 'Count as watched from (%)',
      thrHint: 'applies to history and scrobble (scrobble needs at least 80%, a Trakt requirement)',
      autoIntLabel: 'Auto mode minimum interval', minutes: '{n} min', hours: '{n} h',
      tools: 'Tools', exportFix: 'Export fixes', importFix: 'Import fixes', copyDiag: 'Copy debug info',
      toolsHint: 'To take your fixes (changed shows/movies and episode rules) to another computer: export here and import there.',
      exported: 'Fixes copied! On the other computer, use "Import fixes" and paste.',
      importPrompt: 'Paste the fixes exported from the other computer:',
      imported: '{n} fix(es) imported.', importBad: "Didn't recognize that text. Use what \"Export fixes\" copied.",
      diagCopied: 'Info copied. Paste it in the GitHub issue (no passwords or tokens included).',
      scrLabel: 'Real-time scrobble (experimental)',
      scrHint: 'while you watch here, Trakt shows "watching now" and marks the episode at {pct}%',
      scrWatching: 'Trakt: watching now · {label}', scrDone: 'Trakt: {label} marked as watched ✓',
      scrSkip: "Trakt: couldn't identify this episode reliably; it will go through the history sync later.",
      tabWl: 'Watchlist', wlLoad: 'Compare watchlist',
      wlHint: 'Adds the anime and movies from your Crunchyroll watchlist to your Trakt watchlist.',
      wlSend: 'Add {n} to Trakt watchlist', wlIn: 'already in watchlist', wlReading: 'Reading your Crunchyroll watchlist…',
      wlSummary: '{total} item(s) in your Crunchyroll watchlist · {pending} not yet in your Trakt watchlist.',
      wlDone: 'Done! {n} item(s) added to your Trakt watchlist.', wlEmpty: 'Your Crunchyroll watchlist is empty.',
      wlFail: "Couldn't read your Crunchyroll watchlist ({status}).",
      movie: 'Movie', movieNotFound: 'movie not found', fixMovie: 'change movie', byGuess: 'search',
      fixMoviePrompt: 'Paste the movie link on Trakt (e.g. https://trakt.tv/movies/suzume-2022):',
      autoLabel: 'Auto mode', autoHint: 'when you open Crunchyroll, confident episodes are sent automatically (at most every {min})',
      autoSent: '{n} sent', autoReview: '{n} to review',
      autoError: '⚠️ Trakt: auto sync failed. Click to see why.',
      byDate: 'air date', byTitle: 'title', byRule: 'your rule', byManual: 'your fix',
      fixEp: 'fix episode',
      fixEpPrompt: 'Which is the right episode on Trakt? Type season and episode (e.g. S2E1).\nOn Crunchyroll this is: {cur}',
      badEp: "Didn't get that. Use the format S2E1.",
      epNotFound: "Trakt doesn't have {se} for this show.",
      applyRule: 'Apply the same fix to the whole season "{season}"?\n\nOK = whole season ({from} → {to}, and so on)\nCancel = only this episode',
      needShow: 'Pick the show first ("change show" link).',
    },
  };
  const L = I18N[LANG];
  const t = (k, v = {}) => String(L[k]).replace(/\{(\w+)\}/g, (_, x) => (x in v ? v[x] : `{${x}}`));
  const SE = (s, e) => L.se(s, e);
  const HELP_URL = 'https://github.com/ErisonMachinski/crunchyroll-trakt-sync#setup';


  /* =========================================================
   * 1. Captura o token que o próprio site da Crunchyroll usa
   * ========================================================= */
  let crToken = null;
  let crAccount = null;
  let pageFetch;
  try { pageFetch = W.fetch.bind(W); } catch (_) { pageFetch = window.fetch.bind(window); }

  function grab(h) {
    if (typeof h === 'string' && /^Bearer\s+/i.test(h)) crToken = h.replace(/^Bearer\s+/i, '');
  }
  try {
    W.fetch = function (input, init) {
      try {
        const h = (init && init.headers) || (input && input.headers);
        if (h) grab(typeof h.get === 'function' ? h.get('Authorization') : h.Authorization || h.authorization);
      } catch (_) { /* ignora */ }
      return pageFetch(input, init);
    };
    const origSet = W.XMLHttpRequest.prototype.setRequestHeader;
    W.XMLHttpRequest.prototype.setRequestHeader = function (k, v) {
      if (String(k).toLowerCase() === 'authorization') grab(v);
      return origSet.apply(this, arguments);
    };
  } catch (e) {
    log('could not hook page requests', e);
  }

  /* =========================================================
   * 2. Crunchyroll
   * ========================================================= */
  function deviceId() {
    let id = store.get('deviceId');
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); });
      store.set('deviceId', id);
    }
    return id;
  }

  async function crFetchToken() {
    const body = new URLSearchParams({
      grant_type: 'etp_rt_cookie',
      device_id: deviceId(),
      device_type: 'Chrome on Windows',
    });
    const r = await pageFetch(CR + '/auth/v1/token', {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: 'Basic ' + btoa(CR_WEB_CLIENT + ':'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    if (!r.ok) throw new Error(t('crRefused', { status: r.status }));
    const j = await r.json();
    crToken = j.access_token;
    if (j.account_id) crAccount = j.account_id;
  }

  async function crGet(path) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!crToken || attempt === 1) await crFetchToken();
      const r = await pageFetch(CR + path, { credentials: 'include', headers: { Authorization: 'Bearer ' + crToken } });
      if (r.status === 401 || r.status === 403) continue;
      if (!r.ok) throw new Error(`Crunchyroll ${path} → ${r.status}`);
      return r.json();
    }
    throw new Error(t('crAuthFail'));
  }

  async function crAccountId() {
    if (crAccount) return crAccount;
    const j = await crGet('/accounts/v1/me');
    crAccount = j.account_id;
    return crAccount;
  }

  async function crHistory(onProgress, maxItems) {
    const id = await crAccountId();
    const base = `/content/v2/${id}/watch-history?page_size=100&locale=en-US`;
    const items = [];
    let next = base;
    let page = 1;
    let loops = 0;
    while (next && ++loops <= 300) {
      const j = await crGet(next);
      const data = j.data || [];
      items.push(...data);
      onProgress(items.length);
      if (!data.length || (maxItems && items.length >= maxItems)) break;
      const np = j.next_page || (j.meta && j.meta.next_page);
      if (np) next = np.replace(/^https?:\/\/[^/]+/, '');
      else if (data.length < 100) next = null;
      else { page++; next = `${base}&page=${page}`; }
      await sleep(300);
    }
    return maxItems ? items.slice(0, maxItems) : items;
  }

  function normalize(it) {
    const p = it.panel || {};
    const ph = (it.playhead || 0) * 1000;
    if (p.type === 'movie' || p.movie_metadata) {
      const mm = p.movie_metadata || {};
      const mdur = mm.duration_ms || 0;
      return {
        kind: 'movie',
        crId: p.id || it.id,
        seriesId: 'movie:' + (mm.movie_listing_id || p.id || it.id),
        series: mm.movie_listing_title || p.title,
        epTitle: p.title,
        year: mm.movie_release_year || null,
        watchedAt: it.date_played,
        watched: !!it.fully_watched || (mdur > 0 && ph / mdur >= threshold() / 100),
      };
    }
    const m = p.episode_metadata;
    if (!m) return null; // outros tipos: ignorados
    const dur = m.duration_ms || 0;
    return {
      kind: 'episode',
      crId: p.id || it.id,
      seriesId: m.series_id,
      series: m.series_title,
      seasonTitle: m.season_title,
      seasonId: m.season_id,
      airDate: m.episode_air_date || m.premium_available_date || null,
      season: m.season_number,
      ep: m.episode_number,
      seq: m.sequence_number,
      epTitle: p.title,
      watchedAt: it.date_played,
      watched: !!it.fully_watched || (dur > 0 && ph / dur >= threshold() / 100),
    };
  }

  /* =========================================================
   * 3. Trakt
   * ========================================================= */
  const cfg = () => store.get('cfg', {});
  const threshold = () => Math.min(100, Math.max(50, +store.get('threshold', 90) || 90));
  const autoMinutes = () => +store.get('autoMinutes', 15) || 15;
  const fmtMinutes = (m) => (m >= 60 ? t('hours', { n: m / 60 }) : t('minutes', { n: m }));

  function traktReq(method, path, body, auth = true) {
    return new Promise((resolve, reject) => {
      const headers = {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': cfg().clientId || '',
      };
      const tok = store.get('traktToken');
      if (auth && tok) headers.Authorization = 'Bearer ' + tok.access_token;
      GM_xmlhttpRequest({
        method,
        url: TRAKT + path,
        headers,
        data: body ? JSON.stringify(body) : undefined,
        onload: (r) => {
          let j = null;
          try { j = r.responseText ? JSON.parse(r.responseText) : null; } catch (_) { /* não-JSON */ }
          resolve({ status: r.status, json: j, headers: r.responseHeaders || '' });
        },
        onerror: () => reject(new Error(t('net'))),
      });
    });
  }

  function saveToken(j) {
    store.set('traktToken', { ...j, expires_at: (j.created_at + j.expires_in) * 1000 });
  }

  async function ensureFreshToken() {
    const tok = store.get('traktToken');
    if (!tok) throw new Error(t('connectFirst'));
    if (Date.now() < tok.expires_at - 10 * 60 * 1000) return;
    const c = cfg();
    const r = await traktReq('POST', '/oauth/token', {
      refresh_token: tok.refresh_token,
      client_id: c.clientId,
      redirect_uri: redirectUri(),
      grant_type: 'refresh_token',
    }, false);
    if (r.status === 200) saveToken(r.json);
    else { store.del('traktToken'); throw new Error(t('expired')); }
  }

  async function trakt(method, path, body) {
    await ensureFreshToken();
    for (let i = 0; i < 5; i++) {
      const r = await traktReq(method, path, body);
      if (r.status === 429) {
        const m = /retry-after:\s*(\d+)/i.exec(r.headers);
        await sleep(((m ? +m[1] : 2) + 1) * 1000);
        continue;
      }
      if (r.status >= 200 && r.status < 300) return r.json;
      if (r.status === 401) { store.del('traktToken'); throw new Error(t('rejected')); }
      throw new Error(`Trakt ${method} ${path} → ${r.status}`);
    }
    throw new Error(t('rate'));
  }

  /* ---------- login PKCE (apps novos do Trakt não têm Client Secret) ---------- */
  const redirectUri = () => cfg().redirectUri || 'https://www.crunchyroll.com/';
  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  async function startAuth() {
    const c = cfg();
    if (!c.clientId) throw new Error(t('needId'));
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const st = b64url(crypto.getRandomValues(new Uint8Array(16)));
    store.set('pkce', { verifier, state: st, t: Date.now() });
    const q = new URLSearchParams({
      response_type: 'code', client_id: c.clientId, redirect_uri: redirectUri(),
      state: st, code_challenge: challenge, code_challenge_method: 'S256',
    });
    location.href = 'https://trakt.tv/oauth/authorize?' + q.toString();
  }

  async function exchangeCode(code) {
    const c = cfg();
    const pk = store.get('pkce');
    if (!pk) throw new Error(t('loginExpired'));
    const r = await traktReq('POST', '/oauth/token', {
      code, client_id: c.clientId, redirect_uri: redirectUri(),
      grant_type: 'authorization_code', code_verifier: pk.verifier,
    }, false);
    store.del('pkce');
    if (r.status !== 200) throw new Error(t('tokenFail', { status: r.status, uri: redirectUri() }));
    saveToken(r.json);
  }

  // Ao voltar do Trakt, a URL da Crunchyroll vem com ?code=...&state=...
  let pendingCode = null;
  try {
    const u = new URL(location.href);
    const code = u.searchParams.get('code');
    const st = u.searchParams.get('state');
    const pk = store.get('pkce');
    if (code && pk && st === pk.state) {
      pendingCode = code;
      u.searchParams.delete('code'); u.searchParams.delete('state');
      history.replaceState(null, '', u.toString());
    }
  } catch (_) { /* ignora */ }

  /* ---------- correspondência de séries e episódios ---------- */
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  async function findShow(seriesId, title) {
    const map = store.get('showMap', {});
    if (map[seriesId]) return map[seriesId];
    const res = await trakt('GET', `/search/show?query=${encodeURIComponent(title)}&limit=5`);
    if (!res || !res.length) return null;
    const t = norm(title);
    const best = res.find((r) => norm(r.show.title) === t) || res[0];
    const s = { trakt: best.show.ids.trakt, slug: best.show.ids.slug, title: best.show.title, year: best.show.year, auto: true };
    map[seriesId] = s;
    store.set('showMap', map);
    return s;
  }

  async function overrideShow(seriesId, input) {
    const slug = String(input).trim().replace(/^https?:\/\/[^/]+\/shows\//, '').split(/[/?#]/)[0];
    const sh = await trakt('GET', `/shows/${encodeURIComponent(slug)}`);
    const map = store.get('showMap', {});
    map[seriesId] = { trakt: sh.ids.trakt, slug: sh.ids.slug, title: sh.title, year: sh.year, auto: false };
    store.set('showMap', map);
  }

  async function findMovie(key, title, year) {
    const map = store.get('movieMap', {});
    if (map[key]) return map[key];
    const res = await trakt('GET', `/search/movie?query=${encodeURIComponent(title)}&limit=5`);
    if (!res || !res.length) return null;
    const tk = norm(title);
    const best = res.find((r) => norm(r.movie.title) === tk && (!year || r.movie.year === year))
      || res.find((r) => norm(r.movie.title) === tk) || res[0];
    const mv = { movie: true, trakt: best.movie.ids.trakt, slug: best.movie.ids.slug, title: best.movie.title, year: best.movie.year,
      exact: norm(best.movie.title) === tk, auto: true };
    map[key] = mv;
    store.set('movieMap', map);
    return mv;
  }

  async function overrideMovie(key, input) {
    const slug = String(input).trim().replace(/^https?:\/\/[^/]+\/movies\//, '').split(/[/?#]/)[0];
    const mv = await trakt('GET', `/movies/${encodeURIComponent(slug)}`);
    const map = store.get('movieMap', {});
    map[key] = { movie: true, trakt: mv.ids.trakt, slug: mv.ids.slug, title: mv.title, year: mv.year, exact: true, auto: false };
    store.set('movieMap', map);
  }

  async function traktWatchedMovies(set) {
    try {
      const list = await trakt('GET', '/sync/watched/movies');
      (Array.isArray(list) ? list : []).forEach((w) => set.add('movie:' + w.movie.ids.trakt));
      log(`Trakt watched movies: ${Array.isArray(list) ? list.length : 0}`);
    } catch (e) { log('sync/watched/movies failed', e); }
  }

  // helpers que tratam episódio e filme do mesmo jeito
  const isMovie = (r) => r.kind === 'movie';
  const traktKey = (r) => (isMovie(r) ? 'm' + r.m.movie.trakt : 'e' + r.m.ep.ids.trakt);
  const inTrakt = (r, watched) => (isMovie(r) ? watched.has('movie:' + r.m.movie.trakt)
    : !!r.show && watched.has(`${r.show.trakt}:${r.m.ep.season}:${r.m.ep.number}`));
  const traktLabel = (r, withShow) => (isMovie(r) ? `${r.m.movie.title}${r.m.movie.year ? ` (${r.m.movie.year})` : ''}`
    : `${withShow && r.show ? r.show.title + ' ' : ''}${SE(r.m.ep.season, r.m.ep.number)}`);

  const seasonsCache = {};
  async function getSeasons(traktId) {
    if (!seasonsCache[traktId]) seasonsCache[traktId] = await trakt('GET', `/shows/${traktId}/seasons?extended=full,episodes`);
    return seasonsCache[traktId];
  }

  /* ---------- correspondência de episódios ----------
   * Ordem: sua correção > sua regra de temporada > temporada/episódio exatos (conferidos pela data)
   *        > data de exibição > título > número absoluto (chute, "conferir")
   */
  const DAY = 86400000;
  const dayDiff = (a, b) => (a && b ? Math.abs(new Date(a) - new Date(b)) / DAY : Infinity);
  const titleKey = (x) => { const k = norm(x); return k.length >= 4 && !/^(episode|episodio|ep)\s*\d+$/.test(k) ? k : ''; };
  const seasonKey = (r) => `${r.seriesId}|${r.seasonId || r.season}`;
  const findEp = (seasons, s, e) => { const se = seasons.find((x) => x.number === s); return se ? (se.episodes || []).find((x) => x.number === e) : undefined; };

  // Retorna { ep, how, sure, n? } ou null
  function matchEpisode(seasons, r, rules = store.get('rules', {}), fixes = store.get('epFix', {})) {
    const fix = fixes[r.crId];
    if (fix) { const ep = findEp(seasons, fix.s, fix.e); if (ep) return { ep, how: 'manual', sure: true }; }
    const rule = rules[seasonKey(r)];
    if (rule && r.ep != null) { const ep = findEp(seasons, rule.s, r.ep + rule.offset); if (ep) return { ep, how: 'rule', sure: true }; }
    if (r.ep == null && r.seq == null) return null;

    const all = seasons.flatMap((x) => x.episodes || []);
    const byDate = r.airDate ? all.filter((x) => dayDiff(x.first_aired, r.airDate) <= 2) : [];
    const tk = titleKey(r.epTitle);
    const byTitle = tk ? all.filter((x) => titleKey(x.title) === tk) : [];
    const exact = r.ep != null ? findEp(seasons, r.season, r.ep) : undefined;

    if (exact) {
      // data ou título só derrubam o par exato quando apontam claramente para outro episódio
      const dateConflict = byDate.length && !byDate.includes(exact) && dayDiff(exact.first_aired, r.airDate) > 7;
      const titleConflict = !byDate.includes(exact) && byTitle.length === 1 && byTitle[0] !== exact;
      if (!dateConflict && !titleConflict) return { ep: exact, how: 'se', sure: true };
    }
    if (byDate.length === 1) return { ep: byDate[0], how: 'date', sure: true };
    if (byDate.length > 1) {
      const both = byDate.filter((x) => byTitle.includes(x));
      if (both.length === 1) return { ep: both[0], how: 'date', sure: true };
    }
    if (byTitle.length === 1) return { ep: byTitle[0], how: 'title', sure: true };

    const flat = seasons.filter((x) => x.number > 0).sort((a, b) => a.number - b.number).flatMap((x) => x.episodes || []);
    const abs = r.ep != null ? r.ep : r.seq;
    const byAbs = flat.find((x) => x.number_abs === abs);
    if (byAbs) return { ep: byAbs, how: 'abs', sure: false, n: abs };
    if (abs >= 1 && abs <= flat.length) return { ep: flat[abs - 1], how: 'pos', sure: false, n: abs };
    if (byDate.length) return { ep: byDate[0], how: 'date', sure: false };
    return null;
  }

  function howLabel(m) {
    return { se: m.ep ? SE(m.ep.season, m.ep.number) : '', date: t('byDate'), title: t('byTitle'), rule: t('byRule'), manual: t('byManual'), guess: t('byGuess'),
      abs: t('abs', { n: m.n }), pos: t('pos', { n: m.n }) }[m.how] || m.how;
  }

  // O que você já assistiu no Trakt (visão geral da conta)
  async function traktWatchedSet() {
    const set = new Set();
    try {
      const full = await trakt('GET', '/sync/watched/shows');
      const list = Array.isArray(full) ? full : [];
      list.forEach((w) => (w.seasons || []).forEach((s) => (s.episodes || []).forEach((e) => set.add(`${w.show.ids.trakt}:${s.number}:${e.number}`))));
      log(`Trakt watched (sync): ${list.length} shows, ${set.size} episodes`);
    } catch (e) { log('sync/watched failed', e); }
    return set;
  }

  // Confere série por série (mais confiável que a visão geral, que pode vir incompleta ou atrasada)
  async function addShowProgress(traktId, set) {
    try {
      const p = await trakt('GET', `/shows/${traktId}/progress/watched?hidden=true&specials=true&count_specials=true`);
      let n = 0;
      ((p && p.seasons) || []).forEach((s) => (s.episodes || []).forEach((e) => {
        if (e.completed) { set.add(`${traktId}:${s.number}:${e.number}`); n++; }
      }));
      log(`Trakt progress show ${traktId}: ${n} watched episodes`);
    } catch (e) { log('progress failed', traktId, e); }
  }

  /* =========================================================
   * 4. Interface
   * ========================================================= */
  const state = { rows: [], wl: null, busy: false, msg: '', onlyWatched: true, limit: '', tab: 'pending', fq: '', fsince: '', focus: null };
  // filtro por nome e data (vale para "Para enviar" e "Já enviados")
  const filterOn = () => !!(state.fq || state.fsince);
  const visible = (x) => (!state.fq || norm(`${x.series || ''} ${x.epTitle || ''}`).includes(norm(state.fq)))
    && (!state.fsince || (x.watchedAt && new Date(x.watchedAt) >= new Date(state.fsince + 'T00:00:00')));
  function filtersHtml(shown, total) {
    return `<div class="filters"><input type="search" id="fq" placeholder="${esc(t('filterName'))}" value="${esc(state.fq)}">
      <label>${t('since')} <input type="date" id="fsince" value="${esc(state.fsince)}"></label>
      ${filterOn() ? `<span class="muted">${t('showing', { n: shown, total })} · <a href="#" id="fclear">${t('clearFilter')}</a></span>` : ''}</div>`;
  }

  // Lista da aba "Já enviados": o que este script enviou + o que já estava no Trakt (da última busca)
  function sentEntries() {
    const sent = store.get('sent', {});
    const list = Object.entries(sent).map(([crId, v]) => (typeof v === 'number' ? { crId, t: v } : { crId, ...v }));
    state.rows.filter((r) => r.done === 'inTrakt').forEach((r) => list.push({
      kind: r.kind, series: r.series, season: r.season, ep: r.ep, epTitle: r.epTitle, watchedAt: r.watchedAt,
      trakt: r.m ? (isMovie(r) ? traktLabel(r) : `${SE(r.m.ep.season, r.m.ep.number)} · ${r.m.ep.title || ''}`) : '', inTrakt: true,
    }));
    return list.sort((a, b) => new Date(b.watchedAt || b.t || 0) - new Date(a.watchedAt || a.t || 0));
  }
  let root;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(L.locale) : '');

  const CSS = `
    :host{all:initial}
    *{box-sizing:border-box;font-family:system-ui,Segoe UI,Roboto,sans-serif}
    .fab{position:fixed;right:18px;bottom:18px;z-index:2147483646;background:#ed1c24;color:#fff;border:0;border-radius:24px;padding:10px 16px;font-weight:600;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)}
    .panel{position:fixed;right:18px;bottom:70px;z-index:2147483647;width:min(760px,calc(100vw - 36px));max-height:80vh;overflow:auto;background:#16171c;color:#eee;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.6);padding:16px;font-size:13px}
    h2{margin:0 0 10px;font-size:16px} h3{margin:14px 0 6px;font-size:14px}
    .head{display:flex;justify-content:space-between;align-items:center;position:sticky;top:-16px;margin:-16px -16px 6px;padding:12px 16px 4px;background:#16171c;z-index:1}
    .head h2{margin:0}
    .close{background:transparent;color:#aaa;font-size:20px;line-height:1;padding:2px 8px;margin:0;border-radius:6px}
    .close:hover{background:#2a2c34;color:#fff}
    .badge{background:#fff;color:#ed1c24;border-radius:10px;padding:0 7px;margin-left:6px;font-size:12px;font-weight:700}
    .toast{position:fixed;right:18px;bottom:66px;z-index:2147483646;background:#16171c;color:#eee;padding:9px 13px;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:13px;cursor:pointer;max-width:340px}
    .auto{display:flex;gap:8px;align-items:flex-start;margin:10px 0 0;padding:8px;background:#1e2027;border-radius:8px;color:#ccc;cursor:pointer}
    .auto input{margin-top:2px}
    details.tools{margin-top:10px;padding:6px 8px;background:#1e2027;border-radius:8px;color:#ccc}
    details.tools summary{cursor:pointer;color:#aaa}
    .filters{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}
    .filters input[type=search]{flex:1;min-width:160px;background:#24262e;border:1px solid #3a3d48;color:#eee;border-radius:6px;padding:6px 8px}
    .filters input[type=date]{background:#24262e;border:1px solid #3a3d48;color:#eee;border-radius:6px;padding:5px 6px;color-scheme:dark}
    .filters label{display:inline;margin:0}
    .set{display:flex;gap:8px;align-items:center;margin:6px 0} .set input,.set select{width:auto;background:#24262e;border:1px solid #3a3d48;color:#eee;border-radius:6px;padding:4px 6px}
    input[type=text],input[type=password],input[type=number]{background:#24262e;border:1px solid #3a3d48;color:#eee;border-radius:6px;padding:6px 8px;width:100%}
    label{display:block;margin:6px 0 2px;color:#aaa}
    button{background:#2d6cdf;color:#fff;border:0;border-radius:6px;padding:7px 12px;cursor:pointer;margin:6px 6px 0 0;font-size:13px}
    button.sec{background:#3a3d48} button.red{background:#b3261e} button:disabled{opacity:.5;cursor:default}
    .msg{margin:10px 0;padding:8px;border-radius:6px;background:#24262e;white-space:pre-wrap}
    table{width:100%;border-collapse:collapse;margin-top:4px;color:inherit;font-size:inherit;font-family:inherit} td{padding:3px 4px;border-top:1px solid #2a2c34;vertical-align:top}
    .tag{font-size:11px;padding:1px 6px;border-radius:10px;white-space:nowrap}
    .ok{background:#1f5f3a} .warn{background:#7a5a12} .bad{background:#6b1f1f} .done{background:#3a3d48}
    .muted{color:#888} a{color:#7fb0ff}
    .row{display:flex;gap:8px;align-items:end} .row>div{flex:1}
    .tabs{display:flex;gap:4px;margin:12px 0 6px;border-bottom:1px solid #2a2c34}
    .tab{background:transparent;color:#aaa;border-radius:6px 6px 0 0;margin:0}
    .tab.on{background:#24262e;color:#fff;font-weight:600}
    .nowrap{white-space:nowrap} .small{font-size:11px} .mini{padding:2px 8px;margin:0}
  `;

  let host;
  function mount() {
    log('loaded');
    host = document.createElement('div');
    host.id = 'cr2trakt-host';
    (document.body || document.documentElement).appendChild(host);
    // o site se redesenha sozinho; se o botão sumir, coloca de volta
    setInterval(() => {
      if (!document.getElementById('cr2trakt-host')) (document.body || document.documentElement).appendChild(host);
    }, 1500);
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style><div class="toast" hidden></div><button class="fab">Trakt ⇄</button><div class="panel" hidden></div>`;
    root.querySelector('.toast').onclick = () => { root.querySelector('.toast').hidden = true; root.querySelector('.panel').hidden = false; render(); };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !root.querySelector('.panel').hidden) closePanel();
    });
    root.querySelector('.fab').onclick = () => {
      const p = root.querySelector('.panel');
      p.hidden = !p.hidden;
      if (!p.hidden) render();
    };
    if (pendingCode) {
      root.querySelector('.panel').hidden = false;
      run(async () => {
        setMsg(t('finishing'));
        await exchangeCode(pendingCode);
        pendingCode = null;
        state.msg = t('connectedMsg');
      });
    } else {
      setTimeout(autoSync, 4000);
    }
    startScrobbleWatcher();
  }

  // contador no botão: itens esperando você (para conferir ou sem par)
  function updateBadge() {
    const fab = root && root.querySelector('.fab');
    if (!fab) return;
    const n = state.rows.filter((r) => !r.done).length;
    fab.innerHTML = 'Trakt ⇄' + (n ? `<span class="badge">${n}</span>` : '');
  }

  let toastTimer;
  function toast(msg) {
    const el = root.querySelector('.toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 12000);
  }

  // Modo automático: envia sozinho só os confiáveis, olhando o histórico recente
  async function autoSync() {
    if (!store.get('auto', false) || !store.get('traktToken') || state.busy) return;
    if (Date.now() - store.get('lastAuto', 0) < autoMinutes() * 60 * 1000) return;
    store.set('lastAuto', Date.now());
    let sentN = 0;
    let failed = false;
    await run(async () => {
      try {
        await loadAndMatch(100);
        if (state.rows.some((r) => r.checked)) sentN = await sendSelected();
      } catch (e) { failed = true; throw e; }
    });
    const review = state.rows.filter((r) => !r.done).length;
    log(`auto sync: ${sentN} sent, ${review} to review${failed ? ' (failed)' : ''}`);
    if (failed) { toast(t('autoError')); return; }
    const parts = [];
    if (sentN) parts.push(t('autoSent', { n: sentN }));
    if (review) parts.push(t('autoReview', { n: review }));
    if (parts.length) toast('Trakt: ' + parts.join(' · '));
  }

  function closePanel() { root.querySelector('.panel').hidden = true; }
  function setMsg(m) { state.msg = m; render(); }

  async function run(fn) {
    if (state.busy) return;
    state.busy = true; render();
    try { await fn(); } catch (e) { log(e); state.msg = '⚠️ ' + e.message; }
    state.busy = false; render();
  }

  function render() {
    updateBadge();
    const p = root && root.querySelector('.panel');
    if (!p || p.hidden) return;
    const c = cfg();
    const connected = !!store.get('traktToken');
    const sentCount = Object.keys(store.get('sent', {})).length;
    let h = `<div class="head"><h2>Crunchyroll → Trakt</h2><button class="close" id="close" title="${esc(t('close'))}" aria-label="${esc(t('close'))}">✕</button></div>`;

    if (!connected) {
      h += `<h3>${t('connectTitle')}</h3>
        <label>Client ID</label><input type="text" id="cid" value="${esc(c.clientId)}">
        <label>${t('redirectLabel')}</label>
        <input type="text" id="ruri" value="${esc(redirectUri())}">
        <button id="connect" ${state.busy ? 'disabled' : ''}>${t('connectBtn')}</button>
        <div class="muted">${t('connectHint')} <a href="${HELP_URL}" target="_blank">${t('howTo')}</a></div>`;
    } else {
      h += `<div class="muted">${t('connected', { n: sentCount })}
        <button class="sec" id="disconnect">${t('disconnect')}</button><button class="sec" id="forget">${t('forget')}</button></div>
        <div class="row">
          <div><label><input type="checkbox" id="onlyw" ${state.onlyWatched ? 'checked' : ''}> ${t('onlyWatched', { pct: threshold() })}</label></div>
          <div><label>${t('limit')}</label><input type="number" id="limit" min="1" value="${esc(state.limit)}"></div>
        </div>
        <button id="load" ${state.busy ? 'disabled' : ''}>${t('load')}</button>
        <label class="auto"><input type="checkbox" id="auto" ${store.get('auto', false) ? 'checked' : ''}><span><b>${t('autoLabel')}</b>: ${t('autoHint', { min: fmtMinutes(autoMinutes()) })}</span></label>
        <label class="auto"><input type="checkbox" id="scr" ${store.get('scrobble', false) ? 'checked' : ''}><span><b>${t('scrLabel')}</b>: ${t('scrHint', { pct: Math.max(80, threshold()) })}</span></label>
        <details class="tools"><summary>${t('tools')}</summary>
          <div class="muted">${t('toolsHint')}</div>
          <button class="sec" id="exportfix">${t('exportFix')}</button><button class="sec" id="importfix">${t('importFix')}</button>
          <button class="sec" id="diag">${t('copyDiag')}</button></details>
        <details class="tools"><summary>${t('settings')}</summary>
          <div class="set"><label for="thr">${t('thrLabel')}</label><input type="number" id="thr" min="50" max="100" step="5" value="${threshold()}"></div>
          <div class="muted">${t('thrHint')}</div>
          <div class="set"><label for="autoint">${t('autoIntLabel')}</label><select id="autoint">${[5, 15, 30, 60, 180].map((m) => `<option value="${m}" ${m === autoMinutes() ? 'selected' : ''}>${fmtMinutes(m)}</option>`).join('')}</select></div>
        </details>
        ${store.get('lastBatch') ? `<button class="sec" id="undo" ${state.busy ? 'disabled' : ''}>${t('undo', { n: store.get('lastBatch').items.length })}</button>` : ''}`;
    }

    if (state.msg) h += `<div class="msg">${esc(state.msg)}</div>`;

    if (connected) {
      const pending = state.rows.filter((r) => !r.done);
      const sentAll = sentEntries();
      h += `<div class="tabs">
        <button class="tab ${state.tab === 'pending' ? 'on' : ''}" data-tab="pending">${t('tabPending', { n: pending.length })}</button>
        <button class="tab ${state.tab === 'sent' ? 'on' : ''}" data-tab="sent">${t('tabSent', { n: sentAll.length })}</button>
        <button class="tab ${state.tab === 'wl' ? 'on' : ''}" data-tab="wl">${t('tabWl')}${state.wl ? ` (${state.wl.filter((w) => !w.done).length})` : ''}</button></div>`;

      if (state.tab === 'pending') {
        if (!state.rows.length) {
          h += `<div class="muted">${t('clickLoad')}</div>`;
        } else if (!pending.length) {
          h += `<div class="muted">${t('nothing')}</div>`;
        } else {
          const shown = pending.filter(visible);
          const sel = shown.filter((r) => r.checked).length;
          h += filtersHtml(shown.length, pending.length);
          h += `<button id="send" ${state.busy || !sel ? 'disabled' : ''}>${t('send', { n: sel })}</button>
            <button class="sec" id="selsure">${t('selSure')}</button>
            <button class="sec" id="selnone">${t('selNone')}</button><table>`;
          state.rows.forEach((r, i) => {
            if (r.done || !visible(r)) return;
            let tag;
            if (!r.m) tag = `<span class="tag bad">${t('noMatch')}</span>`;
            else if (r.m.sure) tag = `<span class="tag ok">${t('sure')}${r.m.how !== 'se' ? ' · ' + esc(howLabel(r.m)) : ''}</span>`;
            else tag = `<span class="tag warn">${esc(t('check', { how: howLabel(r.m) }))}</span>`;
            const sh = r.show;
            h += `<tr>
              <td><input type="checkbox" data-i="${i}" ${r.checked ? 'checked' : ''} ${r.m ? '' : 'disabled'}></td>
              <td class="muted nowrap">${fmtDate(r.watchedAt)}</td>
              <td>${isMovie(r) ? `<b>🎬 ${esc(r.series)}</b><br>${t('movie')}` : `<b>${esc(r.series)}</b><br>${esc(SE(r.season, r.ep))} · ${esc(r.epTitle)}`}</td>
              <td>${isMovie(r)
                ? `${sh ? `<a href="https://trakt.tv/movies/${esc(sh.slug)}" target="_blank">${esc(traktLabel(r))}</a>` : `<span class="muted">${t('movieNotFound')}</span>`}
                   <br><a href="#" class="small" data-fixmovie="${esc(r.seriesId)}">${t('fixMovie')}</a>`
                : `${sh ? `<a href="https://trakt.tv/shows/${esc(sh.slug)}" target="_blank">${esc(sh.title)}</a>` : `<span class="muted">${t('showNotFound')}</span>`}
                   ${r.m ? `<br>${esc(SE(r.m.ep.season, r.m.ep.number))} · ${esc(r.m.ep.title)}` : ''}
                   <br><a href="#" class="small" data-fix="${esc(r.seriesId)}">${t('fix')}</a> · <a href="#" class="small" data-fixep="${i}">${t('fixEp')}</a>`}</td>
              <td>${tag}</td></tr>`;
          });
          h += `</table>`;
        }
      } else if (state.tab === 'wl') {
        h += `<div class="muted">${t('wlHint')}</div><button id="wlload" ${state.busy ? 'disabled' : ''}>${t('wlLoad')}</button>`;
        if (state.wl && !state.wl.length) h += `<div class="muted">${t('wlEmpty')}</div>`;
        else if (state.wl) {
          const sel = state.wl.filter((w) => w.checked).length;
          h += ` <button id="wlsend" ${state.busy || !sel ? 'disabled' : ''}>${t('wlSend', { n: sel })}</button><table>`;
          state.wl.forEach((w, i) => {
            const tag = w.done ? `<span class="tag done">${t('wlIn')}</span>`
              : !w.m ? `<span class="tag bad">${t('noMatch')}</span>`
              : w.sure ? `<span class="tag ok">${t('sure')}</span>` : `<span class="tag warn">${esc(t('check', { how: t('byGuess') }))}</span>`;
            const link = w.m ? `<a href="https://trakt.tv/${w.kind === 'movie' ? 'movies' : 'shows'}/${esc(w.m.slug)}" target="_blank">${esc(w.m.title)}${w.m.year ? ` (${esc(w.m.year)})` : ''}</a>`
              : `<span class="muted">${w.kind === 'movie' ? t('movieNotFound') : t('showNotFound')}</span>`;
            h += `<tr>
              <td><input type="checkbox" data-wl="${i}" ${w.checked ? 'checked' : ''} ${w.m && !w.done ? '' : 'disabled'}></td>
              <td><b>${w.kind === 'movie' ? '🎬 ' : ''}${esc(w.title)}</b></td>
              <td>${link}<br><a href="#" class="small" data-wlfix="${i}">${w.kind === 'movie' ? t('fixMovie') : t('fix')}</a></td>
              <td>${tag}</td></tr>`;
          });
          h += `</table>`;
        }
      } else {
        if (!sentAll.length) h += `<div class="muted">${t('noneSent')}</div>`;
        else {
          const shownSent = sentAll.filter(visible);
          h += filtersHtml(shownSent.length, sentAll.length);
          h += `<div class="muted">${t('unsendHint')}</div><table>`;
          for (const e of shownSent) {
            h += `<tr>
              <td class="muted nowrap">${fmtDate(e.watchedAt)}</td>
              <td><b>${e.kind === 'movie' ? '🎬 ' : ''}${esc(e.series || t('noDetails'))}</b><br>${e.season != null ? `${esc(SE(e.season, e.ep))} · ` : ''}${esc(e.epTitle || '')}</td>
              <td>${e.trakt ? `→ ${esc(e.trakt)}` : ''}</td>
              <td><span class="tag done">${e.inTrakt ? t('wasInTrakt') : esc(t('sentOn', { d: fmtDate(e.t) }))}</span></td>
              <td>${e.crId && !e.inTrakt ? `<button class="sec mini" data-unsend="${esc(e.crId)}" title="${esc(t('unsendTitle'))}">↺</button>` : ''}</td></tr>`;
          }
          h += `</table>`;
        }
      }
    }
    p.innerHTML = h;
    bind(p);
    if (state.focus) {
      const el = p.querySelector('#' + state.focus.id);
      if (el) { el.focus(); try { el.setSelectionRange(state.focus.pos, state.focus.pos); } catch (_) { /* date */ } }
      state.focus = null;
    }
  }

  function bind(p) {
    const $ = (s) => p.querySelector(s);
    if ($('#close')) $('#close').onclick = closePanel;
    if ($('#exportfix')) $('#exportfix').onclick = () => { copyText(exportFixes()); setMsg(t('exported')); };
    if ($('#importfix')) $('#importfix').onclick = () => {
      const v = prompt(t('importPrompt'));
      if (!v) return;
      const n = importFixes(v);
      setMsg(n < 0 ? t('importBad') : t('imported', { n }));
    };
    if ($('#diag')) $('#diag').onclick = () => { copyText(diagnostics()); setMsg(t('diagCopied')); };
    if ($('#scr')) $('#scr').onchange = (e) => { store.set('scrobble', e.target.checked); };
    if ($('#auto')) $('#auto').onchange = (e) => { store.set('auto', e.target.checked); if (e.target.checked) store.del('lastAuto'); };
    if ($('#connect')) $('#connect').onclick = () => {
      store.set('cfg', { clientId: $('#cid').value.trim(), redirectUri: $('#ruri').value.trim() || 'https://www.crunchyroll.com/' });
      run(startAuth);
    };
    if ($('#disconnect')) $('#disconnect').onclick = () => { store.del('traktToken'); state.rows = []; setMsg(t('disconnected')); };
    if ($('#forget')) $('#forget').onclick = () => {
      if (confirm(t('forgetConfirm'))) { store.del('sent'); setMsg(t('forgotten')); }
    };
    if ($('#onlyw')) $('#onlyw').onchange = (e) => { state.onlyWatched = e.target.checked; };
    if ($('#limit')) $('#limit').onchange = (e) => { state.limit = e.target.value; };
    if ($('#load')) $('#load').onclick = () => run(loadAndMatch);
    if ($('#send')) $('#send').onclick = () => run(() => sendSelected(true));
    if ($('#selsure')) $('#selsure').onclick = () => { state.rows.forEach((r) => { if (visible(r)) r.checked = !!(r.m && r.m.sure && !r.done); }); render(); };
    if ($('#selnone')) $('#selnone').onclick = () => { state.rows.forEach((r) => { if (visible(r)) r.checked = false; }); render(); };
    if ($('#fq')) $('#fq').oninput = (e) => { state.fq = e.target.value; state.focus = { id: 'fq', pos: e.target.selectionStart }; render(); };
    if ($('#fsince')) $('#fsince').onchange = (e) => { state.fsince = e.target.value; render(); };
    if ($('#fclear')) $('#fclear').onclick = (e) => { e.preventDefault(); state.fq = ''; state.fsince = ''; render(); };
    if ($('#thr')) $('#thr').onchange = (e) => { store.set('threshold', Math.min(100, Math.max(50, +e.target.value || 90))); render(); };
    if ($('#autoint')) $('#autoint').onchange = (e) => { store.set('autoMinutes', +e.target.value); render(); };
    if ($('#undo')) $('#undo').onclick = () => {
      const lb = store.get('lastBatch');
      if (lb && confirm(t('undoConfirm', { n: lb.items.length, when: new Date(lb.t).toLocaleString(L.locale) }))) run(undoLastBatch);
    };
    p.querySelectorAll('input[data-i]').forEach((cb) => { cb.onchange = () => { state.rows[+cb.dataset.i].checked = cb.checked; render(); }; });
    p.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { state.tab = b.dataset.tab; render(); }; });
    if ($('#wlload')) $('#wlload').onclick = () => run(loadWatchlist);
    if ($('#wlsend')) $('#wlsend').onclick = () => run(sendWatchlist);
    p.querySelectorAll('input[data-wl]').forEach((cb) => { cb.onchange = () => { state.wl[+cb.dataset.wl].checked = cb.checked; render(); }; });
    p.querySelectorAll('[data-wlfix]').forEach((b) => {
      b.onclick = (ev) => {
        ev.preventDefault();
        const w = state.wl[+b.dataset.wlfix];
        const v = prompt(w.kind === 'movie' ? t('fixMoviePrompt') : t('fixPrompt'));
        if (!v) return;
        run(async () => {
          if (w.kind === 'movie') await overrideMovie(w.key, v); else await overrideShow(w.key, v);
          await matchWatchItem(w);
          markWatchlist();
        });
      };
    });
    p.querySelectorAll('[data-unsend]').forEach((b) => {
      b.onclick = () => {
        const sent = store.get('sent', {});
        delete sent[b.dataset.unsend];
        store.set('sent', sent);
        const r = state.rows.find((x) => x.crId === b.dataset.unsend);
        if (r) { r.done = ''; r.checked = false; }
        render();
      };
    });
    p.querySelectorAll('[data-fix]').forEach((b) => {
      b.onclick = (ev) => {
        ev.preventDefault();
        const v = prompt(t('fixPrompt'));
        if (!v) return;
        run(async () => {
          const sid = b.dataset.fix;
          await overrideShow(sid, v);
          clearFixes(sid);
          await matchSeries(state.rows, sid);
          finalize(sid);
          summarize();
        });
      };
    });
    p.querySelectorAll('[data-fixmovie]').forEach((b) => {
      b.onclick = (ev) => {
        ev.preventDefault();
        const v = prompt(t('fixMoviePrompt'));
        if (!v) return;
        run(async () => {
          const key = b.dataset.fixmovie;
          await overrideMovie(key, v);
          await matchSeries(state.rows, key);
          finalize(key);
          summarize();
        });
      };
    });
    p.querySelectorAll('[data-fixep]').forEach((b) => {
      b.onclick = (ev) => {
        ev.preventDefault();
        const r = state.rows[+b.dataset.fixep];
        if (!r.show) { alert(t('needShow')); return; }
        const v = prompt(t('fixEpPrompt', { cur: SE(r.season, r.ep) }), r.m ? SE(r.m.ep.season, r.m.ep.number) : '');
        if (!v) return;
        const mm = /(\d+)\D+(\d+)/.exec(v);
        if (!mm) { alert(t('badEp')); return; }
        const fs = +mm[1], fe = +mm[2];
        run(async () => {
          const seasons = await getSeasons(r.show.trakt);
          if (!findEp(seasons, fs, fe)) throw new Error(t('epNotFound', { se: SE(fs, fe) }));
          const whole = r.ep != null && confirm(t('applyRule', {
            season: r.seasonTitle || SE(r.season, '…'), from: SE(r.season, r.ep), to: SE(fs, fe),
          }));
          if (whole) {
            const rules = store.get('rules', {});
            rules[seasonKey(r)] = { s: fs, offset: fe - r.ep };
            store.set('rules', rules);
          } else {
            const fixes = store.get('epFix', {});
            fixes[r.crId] = { s: fs, e: fe };
            store.set('epFix', fixes);
          }
          await matchSeries(state.rows, r.seriesId);
          finalize(r.seriesId);
          summarize();
        });
      };
    });
  }

  /* =========================================================
   * 5. Fluxo principal
   * ========================================================= */
  async function matchSeries(rows, sid) {
    const group = rows.filter((r) => r.seriesId === sid);
    if (isMovie(group[0])) {
      let mv = null;
      try { mv = await findMovie(sid, group[0].series, group[0].year); } catch (e) { log(e); }
      for (const r of group) { r.show = mv; r.m = mv ? { movie: mv, how: mv.exact ? 'title' : 'guess', sure: !!mv.exact } : null; }
      return null; // filmes não têm progresso por série
    }
    let show = null;
    try { show = await findShow(sid, group[0].series); } catch (e) { log(e); }
    let seasons = [];
    if (show) { try { seasons = await getSeasons(show.trakt); } catch (e) { log(e); } }
    const rules = store.get('rules', {});
    const fixes = store.get('epFix', {});
    for (const r of group) { r.show = show; r.m = show ? matchEpisode(seasons, r, rules, fixes) : null; }
    if (show && state.watched !== undefined && rows === state.rows) await addShowProgress(show.trakt, state.watched);
    return show;
  }

  // esquece as correções de episódio de uma série (usado quando você troca a série)
  function clearFixes(sid) {
    const rules = store.get('rules', {});
    Object.keys(rules).forEach((k) => { if (k.startsWith(sid + '|')) delete rules[k]; });
    store.set('rules', rules);
    const fixes = store.get('epFix', {});
    state.rows.filter((r) => r.seriesId === sid).forEach((r) => { delete fixes[r.crId]; });
    store.set('epFix', fixes);
  }

  // marca enviados/já no Trakt, junta versões dublada/legendada e decide o que vem marcado
  function finalize(onlySid) {
    const sent = store.get('sent', {});
    const watched = state.watched || new Set();
    const rows = state.rows;
    for (const r of rows) {
      r.done = sent[r.crId] ? 'sent' : r.m && inTrakt(r, watched) ? 'inTrakt' : '';
    }
    // dublado e legendado do mesmo episódio = um item só (fica o assistido mais recentemente)
    const seen = new Set(rows.filter((r) => r.done && r.m).map(traktKey));
    for (const r of rows) {
      if (r.done || !r.m) continue;
      if (seen.has(traktKey(r))) r.done = 'dup';
      else seen.add(traktKey(r));
    }
    for (const r of rows) {
      if (r.done) r.checked = false;
      else if (!onlySid || r.seriesId === onlySid || r.checked === undefined) r.checked = !!(r.m && r.m.sure);
    }
  }

  function summarize() {
    const rows = state.rows;
    const pending = rows.filter((r) => !r.done);
    const done = rows.filter((r) => r.done === 'sent' || r.done === 'inTrakt').length;
    state.msg = t('summary', {
      pending: pending.length, done,
      sure: pending.filter((r) => r.m && r.m.sure).length,
      check: pending.filter((r) => r.m && !r.m.sure).length,
      none: pending.filter((r) => !r.m).length,
    });
  }

  async function loadAndMatch(limitOverride) {
    setMsg(t('reading'));
    const raw = await crHistory((n) => setMsg(t('readingN', { n })), limitOverride || +state.limit || 0);

    // normaliza, filtra e remove repetidos (fica a data mais recente)
    const byId = new Map();
    raw.map(normalize).filter(Boolean).filter((r) => !state.onlyWatched || r.watched).forEach((r) => {
      const prev = byId.get(r.crId);
      if (!prev || new Date(r.watchedAt) > new Date(prev.watchedAt)) byId.set(r.crId, r);
    });
    const rows = [...byId.values()].sort((a, b) => new Date(b.watchedAt) - new Date(a.watchedAt)); // mais recente primeiro

    setMsg(t('checkingTrakt'));
    const watched = await traktWatchedSet();
    if (rows.some(isMovie)) await traktWatchedMovies(watched);

    const seriesIds = [...new Set(rows.map((r) => r.seriesId))];
    let n = 0;
    for (const sid of seriesIds) {
      n++;
      setMsg(t('searching', { title: rows.find((r) => r.seriesId === sid).series, i: n, n: seriesIds.length }));
      const show = await matchSeries(rows, sid);
      if (show) await addShowProgress(show.trakt, watched);
      await sleep(250);
    }

    // completa os registros antigos (de versões anteriores) com nome/episódio, para a aba "Já enviados"
    const sent = store.get('sent', {});
    let upgraded = false;
    for (const r of rows) {
      if (typeof sent[r.crId] === 'number') {
        sent[r.crId] = {
          t: sent[r.crId], kind: r.kind, series: r.series, season: r.season, ep: r.ep, epTitle: r.epTitle, watchedAt: r.watchedAt,
          trakt: r.m ? traktLabel(r, true) : '',
        };
        upgraded = true;
      }
    }
    if (upgraded) store.set('sent', sent);

    state.rows = rows;
    state.watched = watched;
    finalize();
    state.tab = 'pending';
    summarize();
  }

  /* ---------- Ferramentas: exportar/importar correções, diagnóstico ---------- */
  function copyText(text) {
    try { if (typeof GM_setClipboard === 'function') { GM_setClipboard(text, 'text'); return; } } catch (_) { /* tenta o outro */ }
    try { navigator.clipboard.writeText(text); } catch (e) { prompt('Ctrl+C:', text); }
  }

  function exportFixes() {
    const manual = (m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v && v.auto === false));
    return 'CR2TRAKT-FIXES:' + JSON.stringify({
      v: 1, showMap: manual(store.get('showMap', {})), movieMap: manual(store.get('movieMap', {})),
      rules: store.get('rules', {}), epFix: store.get('epFix', {}),
    });
  }

  function importFixes(text) {
    let data;
    try { data = JSON.parse(String(text).trim().replace(/^CR2TRAKT-FIXES:/, '')); } catch (_) { return -1; }
    if (!data || data.v !== 1) return -1;
    let n = 0;
    for (const k of ['showMap', 'movieMap', 'rules', 'epFix']) {
      const incoming = data[k] || {};
      const cur = store.get(k, {});
      Object.entries(incoming).forEach(([key, val]) => { cur[key] = val; n++; });
      store.set(k, cur);
    }
    return n;
  }

  function diagnostics() {
    const ver = (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version) || '?';
    const sent = store.get('sent', {});
    return [
      '### Crunchyroll → Trakt debug info',
      `- script: ${ver} · manager: ${(typeof GM_info !== 'undefined' && GM_info.scriptHandler) || '?'} ${(typeof GM_info !== 'undefined' && GM_info.version) || ''}`,
      `- browser: ${navigator.userAgent}`,
      `- language: ${navigator.language} · page: ${location.pathname}`,
      `- trakt connected: ${!!store.get('traktToken')} · auto: ${store.get('auto', false)} · scrobble: ${store.get('scrobble', false)}`,
      `- loaded rows: ${state.rows.length} · sent: ${Object.keys(sent).length} · rules: ${Object.keys(store.get('rules', {})).length} · fixes: ${Object.keys(store.get('epFix', {})).length}`,
      `- last message: ${state.msg.replace(/\n/g, ' | ')}`,
      '', '```', ...LOGS, '```',
    ].join('\n');
  }

  /* ---------- Scrobble em tempo real (experimental) ---------- */
  const scr = { crId: null, target: null, resolving: false, state: 'idle', prog: 0 };
  const watchId = () => { const m = /\/watch\/([A-Z0-9]+)/i.exec(location.pathname); return m ? m[1] : null; };

  async function resolveScrobbleTarget(crId) {
    const j = await crGet(`/content/v2/cms/objects/${crId}?locale=en-US`);
    const obj = (j.data || [])[0];
    const r = obj && normalize({ panel: obj, date_played: new Date().toISOString() });
    if (!r) return null;
    if (isMovie(r)) {
      const mv = await findMovie(r.seriesId, r.series, r.year);
      return mv && mv.exact ? { r, body: { movie: { ids: { trakt: mv.trakt } } }, label: mv.title, trakt: mv } : null;
    }
    const show = await findShow(r.seriesId, r.series);
    if (!show) return null;
    const m = matchEpisode(await getSeasons(show.trakt), r);
    if (!m || !m.sure) return null;
    r.show = show; r.m = m;
    return { r, body: { episode: { ids: { trakt: m.ep.ids.trakt } } }, label: `${show.title} ${SE(m.ep.season, m.ep.number)}` };
  }

  async function scrobble(action, progress) {
    const target = scr.target;
    if (!target) return;
    const p = Math.max(0, Math.min(100, Math.round(progress * 100) / 100));
    try {
      await trakt('POST', `/scrobble/${action}`, { ...target.body, progress: p });
      log(`scrobble ${action} ${p}% · ${target.label}`);
      if (action === 'start' && !target.toasted) { target.toasted = true; toast(t('scrWatching', { label: target.label })); }
      if (action === 'stop' && p >= 80) {
        const sent = store.get('sent', {});
        const r = target.r;
        sent[r.crId] = { t: Date.now(), kind: r.kind, series: r.series, season: r.season, ep: r.ep, epTitle: r.epTitle,
          watchedAt: new Date().toISOString(), trakt: target.label };
        store.set('sent', sent);
        toast(t('scrDone', { label: target.label }));
      }
    } catch (e) { log(`scrobble ${action} failed`, e); }
  }

  // eventos do vídeo (da própria página ou repassados pelo iframe do player)
  function onVideoEvent(type, cur, dur) {
    if (!store.get('scrobble', false) || !scr.target || !dur || !isFinite(dur)) return;
    const prog = (cur / dur) * 100;
    scr.prog = prog;
    if (scr.state === 'stopped') return;
    if (type === 'play' && scr.state !== 'playing') { scr.state = 'playing'; scrobble('start', prog); }
    else if (type === 'pause' && scr.state === 'playing') { scr.state = 'paused'; scrobble('pause', prog); }
    else {
      const thr = Math.max(80, threshold());
      if (type === 'ended' || (type === 'timeupdate' && prog >= thr)) { scr.state = 'stopped'; scrobble('stop', Math.max(prog, thr)); }
    }
  }

  function startScrobbleWatcher() {
    window.addEventListener('message', (e) => {
      if (e.data && e.data.cr2trakt === 1 && /(^|\.)crunchyroll\.com$/.test(new URL(e.origin).hostname)) onVideoEvent(e.data.type, e.data.cur, e.data.dur);
    });
    const seen = new WeakSet();
    setInterval(async () => {
      if (!store.get('scrobble', false) || !store.get('traktToken')) return;
      const id = watchId();
      if (id !== scr.crId) {
        // saiu do episódio anterior: se estava assistindo, avisa o Trakt
        if (scr.target && scr.state === 'playing') scrobble('pause', scr.prog);
        Object.assign(scr, { crId: id, target: null, state: 'idle', prog: 0 });
        if (id && !scr.resolving) {
          scr.resolving = true;
          try {
            scr.target = await resolveScrobbleTarget(id);
            if (!scr.target) toast(t('scrSkip'));
            else log('scrobble target', scr.target.label);
          } catch (e) { log('scrobble resolve failed', e); }
          scr.resolving = false;
          const v = document.querySelector('video');
          if (v && scr.target && !v.paused) onVideoEvent('play', v.currentTime, v.duration);
        }
      }
      document.querySelectorAll('video').forEach((v) => {
        if (seen.has(v)) return;
        seen.add(v);
        ['play', 'pause', 'ended', 'timeupdate'].forEach((ev) => v.addEventListener(ev, () => onVideoEvent(ev, v.currentTime, v.duration)));
      });
    }, 2000);
  }

  /* ---------- Watchlist: Crunchyroll → Trakt ---------- */
  async function crWatchlist() {
    const id = await crAccountId();
    const items = [];
    for (let start = 0, loops = 0; loops < 20; loops++, start += 100) {
      const j = await crGet(`/content/v2/discover/${id}/watchlist?order=desc&n=100&start=${start}&locale=en-US`);
      const data = j.data || [];
      items.push(...data);
      if (data.length < 100) break;
      await sleep(300);
    }
    return items.map((it) => {
      const p = it.panel || it;
      const isMv = p.type === 'movie_listing' || p.type === 'movie';
      return { crId: p.id, kind: isMv ? 'movie' : 'show', title: p.title, key: isMv ? 'movie:' + p.id : p.id, year: (p.movie_listing_metadata || {}).movie_release_year || null };
    }).filter((w) => w.crId && w.title);
  }

  async function matchWatchItem(w) {
    try {
      if (w.kind === 'movie') {
        const mv = await findMovie(w.key, w.title, w.year);
        w.m = mv; w.sure = !!(mv && mv.exact);
      } else {
        const sh = await findShow(w.key, w.title);
        w.m = sh; w.sure = !!(sh && (!sh.auto || norm(sh.title) === norm(w.title)));
      }
    } catch (e) { log(e); w.m = null; w.sure = false; }
  }

  function markWatchlist() {
    const inWl = state.wlTrakt || new Set();
    const seen = new Set();
    for (const w of state.wl) {
      const k = w.m ? w.kind + ':' + w.m.trakt : null;
      w.done = !!(k && (inWl.has(k) || seen.has(k)));
      if (k) seen.add(k);
      w.checked = !!(w.m && w.sure && !w.done);
    }
    state.msg = t('wlSummary', { total: state.wl.length, pending: state.wl.filter((w) => !w.done).length });
  }

  async function loadWatchlist() {
    setMsg(t('wlReading'));
    const list = await crWatchlist();
    setMsg(t('checkingTrakt'));
    const inWl = new Set();
    const [shows, movies] = [await trakt('GET', '/sync/watchlist/shows'), await trakt('GET', '/sync/watchlist/movies')];
    (Array.isArray(shows) ? shows : []).forEach((x) => x.show && inWl.add('show:' + x.show.ids.trakt));
    (Array.isArray(movies) ? movies : []).forEach((x) => x.movie && inWl.add('movie:' + x.movie.ids.trakt));
    let n = 0;
    for (const w of list) {
      n++;
      setMsg(t('searching', { title: w.title, i: n, n: list.length }));
      await matchWatchItem(w);
      await sleep(150);
    }
    state.wl = list;
    state.wlTrakt = inWl;
    markWatchlist();
  }

  async function sendWatchlist() {
    const chosen = state.wl.filter((w) => w.checked && w.m);
    const body = {};
    const shows = chosen.filter((w) => w.kind !== 'movie');
    const movies = chosen.filter((w) => w.kind === 'movie');
    if (shows.length) body.shows = shows.map((w) => ({ ids: { trakt: w.m.trakt } }));
    if (movies.length) body.movies = movies.map((w) => ({ ids: { trakt: w.m.trakt } }));
    const res = await trakt('POST', '/sync/watchlist', body);
    const added = ((res && res.added && res.added.shows) || 0) + ((res && res.added && res.added.movies) || 0);
    chosen.forEach((w) => { state.wlTrakt.add(w.kind + ':' + w.m.trakt); });
    markWatchlist();
    state.msg = t('wlDone', { n: added });
  }

  // desfaz o último lote enviado (manual, automático ou de scrobble não entra)
  async function undoLastBatch() {
    const lb = store.get('lastBatch');
    if (!lb) return;
    const body = {};
    const eps = lb.items.filter((x) => x.kind !== 'movie');
    const mvs = lb.items.filter((x) => x.kind === 'movie');
    if (eps.length) body.episodes = eps.map((x) => ({ ids: { trakt: x.trakt } }));
    if (mvs.length) body.movies = mvs.map((x) => ({ ids: { trakt: x.trakt } }));
    const res = await trakt('POST', '/sync/history/remove', body);
    const n = ((res && res.deleted && res.deleted.episodes) || 0) + ((res && res.deleted && res.deleted.movies) || 0);
    const sent = store.get('sent', {});
    lb.items.forEach((x) => {
      delete sent[x.crId];
      const r = state.rows.find((y) => y.crId === x.crId);
      if (r) { r.done = ''; r.checked = false; }
    });
    store.set('sent', sent);
    store.del('lastBatch');
    state.tab = 'pending';
    state.msg = t('undone', { n });
  }

  async function sendSelected(useFilter = false) {
    const chosen = state.rows.filter((r) => r.checked && r.m && !r.done && (!useFilter || visible(r)));
    const sent = store.get('sent', {});
    const batch = { t: Date.now(), items: [] };
    let added = 0;
    for (let i = 0; i < chosen.length; i += 50) {
      const chunk = chosen.slice(i, i + 50);
      setMsg(t('sending', { i, n: chosen.length }));
      const body = {};
      const eps = chunk.filter((r) => !isMovie(r));
      const mvs = chunk.filter(isMovie);
      if (eps.length) body.episodes = eps.map((r) => ({ ids: { trakt: r.m.ep.ids.trakt }, watched_at: r.watchedAt }));
      if (mvs.length) body.movies = mvs.map((r) => ({ ids: { trakt: r.m.movie.trakt }, watched_at: r.watchedAt }));
      const res = await trakt('POST', '/sync/history', body);
      added += ((res && res.added && res.added.episodes) || 0) + ((res && res.added && res.added.movies) || 0);
      chunk.forEach((r) => {
        sent[r.crId] = {
          t: Date.now(), kind: r.kind, series: r.series, season: r.season, ep: r.ep, epTitle: r.epTitle, watchedAt: r.watchedAt,
          trakt: traktLabel(r, true),
        };
        batch.items.push({ crId: r.crId, kind: r.kind, trakt: isMovie(r) ? r.m.movie.trakt : r.m.ep.ids.trakt });
        r.done = 'sent'; r.checked = false;
      });
      store.set('sent', sent);
      store.set('lastBatch', batch);
      await sleep(1200);
    }
    state.msg = t('done', { n: added });
    return added;
  }

  /* ---------- inicia quando a página estiver pronta ---------- */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
