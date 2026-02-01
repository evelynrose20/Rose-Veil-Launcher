// renderer.js
(function(){
  const $ = (q) => document.querySelector(q);
  const escapeHtml = (s) => String(s)
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;');

  const state = { games: [], activeId: null, wired: false, setupWired: false };

  function renderNews(items){
    const wrap = $('#newsList');
    if (!wrap) return;
    wrap.innerHTML = '';
    items.forEach(it => {
      const card = document.createElement('div');
      card.className = 'news-card';
      card.innerHTML = `
        <div class="news-title">${escapeHtml(it.title || 'Update')}</div>
        <div class="news-date">${escapeHtml(it.date || '')}</div>
        <div class="news-body">${escapeHtml(it.body || '')}</div>`;
      wrap.appendChild(card);
    });
  }

  async function refreshPatchBadge(){
    const badge = $('#patchBadge');
    if (!badge || !window.api?.patchVersions) return;
    const overlay = document.getElementById('patchOverlay');
    if (overlay) overlay.style.display = 'flex';
    let res;
    try {
      res = await window.api.patchVersions();
    } finally {
      if (overlay) overlay.style.display = 'none';
    }
    const nsfwToggle = document.getElementById('btnNsfwToggle');
    let text = 'Patch: unavailable';
    badge.classList.remove('ok');
    if (res.ok) {
      const m = res.manifestVersion || '?';
      if (res.installedVersion && res.installedVersion === m) {
        text = `Patch v${m} ✓ installed`;
        badge.classList.add('ok');
      } else if (res.installedVersion) {
        text = `Patch v${res.installedVersion} • latest v${m}`;
      } else {
        text = `Patch v${m} • not installed`;
      }
    } else if (res.installedVersion) {
      text = `Patch v${res.installedVersion} (offline)`;
    } else if (res.error) {
      text = 'Patch: not configured';
    }
    badge.textContent = text;
    if (nsfwToggle) {
      const hasPatch = !!res.installedVersion;
      const enabled = hasPatch && res.enabled !== false;
      nsfwToggle.dataset.state = enabled ? 'enabled' : 'disabled';
      nsfwToggle.textContent = enabled ? 'Disable NSFW' : 'Enable NSFW';
    }
  }

  function setSetupVisible(visible){
    const setup = document.getElementById('setupCard');
    if (setup) setup.style.display = visible ? 'flex' : 'none';
    document.body.classList.toggle('setup-active', !!visible);
  }

  function wireSetupCard(){
    if (state.setupWired) return;
    state.setupWired = true;
    const btn = document.getElementById('btnChooseExe');
    const status = document.getElementById('setupStatus');
    if (!btn) return;
    btn.onclick = async () => {
      btn.disabled = true;
      if (status) status.textContent = 'Waiting for selection...';
      const res = await window.api.exeChoose();
      btn.disabled = false;
      if (res?.ok) {
        setSetupVisible(false);
        if (status) status.textContent = '';
      } else if (status) {
        status.textContent = res?.error || 'No file chosen / invalid.';
      }
    };
  }

  async function showFirstRunIfNeeded(){
    const st = await window.api.exeStatus();
    const setup = document.getElementById('setupCard');
    if (!setup) return;

    if (!st.ok) {
      setSetupVisible(true);
      wireSetupCard();
      return false;
    }

    setSetupVisible(false);
    return true;
  }

  async function requireGameExe(){
    const st = await window.api.exeStatus();
    if (st?.ok) return true;
    setSetupVisible(true);
    wireSetupCard();
    return false;
  }

  async function checkLauncherUpdate(){
    const banner = document.getElementById('updateBanner');
    const text = document.getElementById('updateText');
    const btn = document.getElementById('btnUpdate');
    if (!banner || !text || !btn) return;

    const res = await window.api.updateCheck();
    if (res?.ok && res.newer) {
      text.textContent = `Launcher update: v${res.latest} available (you have v${res.current})`;
      banner.style.display = 'flex';
      btn.onclick = async () => {
        btn.disabled = true;
        btn.textContent = 'Downloading...';
        const r = await window.api.updateStart();
        if (!r?.ok) {
          alert(r?.error || 'Update failed');
          btn.disabled = false;
          btn.textContent = 'Update';
        }
      };
      window.api.onUpdateDownloaded?.(() => {
        btn.disabled = false;
        btn.textContent = 'Restart to update';
        btn.onclick = async () => {
          await window.api.updateInstall();
        };
      });
    } else {
      banner.style.display = 'none';
    }
  }

  async function renderTabs(){
    const tabsWrap = document.getElementById('gameTabs');
    if (!tabsWrap) return;

    state.games = await window.api.gamesList();
    const active = await window.api.gamesActive();
    state.activeId = active?.id || state.games[0]?.id;

    tabsWrap.innerHTML = '';
    tabsWrap.style.display = state.games.length > 1 ? 'flex' : 'none';
    state.games.forEach(g => {
      const btn = document.createElement('button');
      btn.className = 'tab-btn' + (g.id === state.activeId ? ' active' : '');
      btn.textContent = g.name;
      btn.dataset.gameId = g.id;
      btn.onclick = async () => {
        if (g.id === state.activeId) return;
        await window.api.gamesSet(g.id);
        state.activeId = g.id;
        await loadGame();
      };
      tabsWrap.appendChild(btn);
    });
  }

  function resetPatchUi(){
    const bar = document.getElementById('patchBar');
    const phase = document.getElementById('patchPhase');
    const info = document.getElementById('patchInfo');
    const verify = document.getElementById('verifyStatus');
    if (bar) bar.style.width = '0%';
    if (phase) phase.textContent = '';
    if (info) info.textContent = '';
    if (verify) verify.textContent = '';
  }

  function wireButtonsOnce(){
    if (state.wired) return;
    state.wired = true;

    const btnMin = document.getElementById('btnMin');
    if (btnMin) btnMin.onclick = () => window.api.winMinimize();

    const btnClose = document.getElementById('btnClose');
    if (btnClose) btnClose.onclick = () => window.api.winClose();

    const btnLaunch = document.getElementById('btnLaunch');
    if (btnLaunch) btnLaunch.onclick = async () => {
      if (!(await requireGameExe())) return;
      btnLaunch.disabled = true;
      const r = await window.api.launchGame();
      if (!r?.ok) { alert(r?.error || 'Launch failed'); btnLaunch.disabled = false; }
    };

    const btnPatch = document.getElementById('btnPatch');
    if (btnPatch) {
      btnPatch.onclick = () => {
        requireGameExe().then((ok) => {
          if (!ok) return;
          btnPatch.disabled = true;
          resetPatchUi();
          const phase = document.getElementById('patchPhase');
          if (phase) phase.textContent = 'Starting...';
          window.api.startPatch?.();
        });
      };
      window.api.onPatchStatus?.((d) => {
        const e = document.getElementById('patchPhase');
        if (e) e.textContent = d.message || d.phase || '';
      });
      window.api.onPatchProgress?.((p) => {
        const pct = Math.max(0, Math.min(100, p.percent || 0)).toFixed(1);
        const bar = document.getElementById('patchBar');
        const info = document.getElementById('patchInfo');
        if (bar) bar.style.width = `${pct}%`;
        if (info) info.textContent = `${pct}%`;
      });
      window.api.onPatchDone?.(async (d) => {
        const phase = document.getElementById('patchPhase');
        if (d.ok) phase && (phase.textContent = d.message || 'Done');
        else {
          phase && (phase.textContent = 'Patch failed');
          alert(d.error || 'Patch failed');
        }
        btnPatch.disabled = false;
        if (!d.ok) resetPatchUi();
        await refreshPatchBadge();
      });
    }

    const btnVerify = document.getElementById('btnVerify');
    if (btnVerify && window.api.startVerify) {
      btnVerify.onclick = () => {
        requireGameExe().then((ok) => {
          if (!ok) return;
          btnVerify.disabled = true;
          const s = document.getElementById('verifyStatus');
          if (s) s.textContent = 'Verifying...';
          window.api.startVerify();
        });
      };
      window.api.onVerifyDone?.((d) => {
        const s = document.getElementById('verifyStatus');
        if (d.ok && d.repaired) s && (s.textContent = 'Verified & repaired');
        else if (d.ok) s && (s.textContent = 'All files OK');
        else { s && (s.textContent = 'Verify failed'); alert(d.error || 'Verify failed'); }
        btnVerify.disabled = false;
      });
    }

    const btnNsfwToggle = document.getElementById('btnNsfwToggle');
    if (btnNsfwToggle && window.api.nsfwToggle) {
      btnNsfwToggle.onclick = async () => {
        if (!(await requireGameExe())) return;
        const enable = btnNsfwToggle.dataset.state !== 'enabled';
        btnNsfwToggle.disabled = true;
        const r = await window.api.nsfwToggle(enable);
        if (!r?.ok) alert(r?.error || 'Toggle failed');
        btnNsfwToggle.disabled = false;
        btnNsfwToggle.dataset.state = enable ? 'enabled' : 'disabled';
        btnNsfwToggle.textContent = enable ? 'Disable NSFW' : 'Enable NSFW';
        await refreshPatchBadge();
      };
    }

    const btnNsfwUninstall = document.getElementById('btnNsfwUninstall');
    if (btnNsfwUninstall && window.api.nsfwUninstall) {
      btnNsfwUninstall.onclick = async () => {
        if (!(await requireGameExe())) return;
        if (!confirm('Remove NSFW patch files?')) return;
        btnNsfwUninstall.disabled = true;
        const r = await window.api.nsfwUninstall();
        if (!r?.ok) alert(r?.error || 'Uninstall failed');
        btnNsfwUninstall.disabled = false;
        if (btnNsfwToggle) {
          btnNsfwToggle.dataset.state = 'disabled';
          btnNsfwToggle.textContent = 'Enable NSFW';
        }
        await refreshPatchBadge();
      };
    }

    const btnOpenMods = document.getElementById('btnOpenMods');
    if (btnOpenMods && window.api.modsOpen) {
      btnOpenMods.onclick = async () => {
        if (!(await requireGameExe())) return;
        const r = await window.api.modsOpen();
        if (!r?.ok) alert(r?.error || 'Mods folder unavailable');
      };
    }
  }

  async function loadGame(){
    const title = document.getElementById('titleText');
    const appTitle = await window.api.appTitle();
    const active = await window.api.gamesActive();
    const logoPath = await window.api.logoPath();
    const logo = document.getElementById('logoImg');
    if (logo) logo.src = `file://${logoPath.replace(/\\/g,'/')}`;

    if (title) {
      title.textContent = active?.name ? `${appTitle} — ${active.name}` : appTitle;
    }

    await renderTabs();
    resetPatchUi();
    setSetupVisible(false);
    refreshNews().catch(() => {});
    refreshPatchBadge().catch(() => {});
  }

  async function refreshNews(){
    if (!window.api?.fetchNews) return;
    const banner = document.getElementById('offlineBanner');
    const news = await window.api.fetchNews();

    if (news?.ok) {
      const list = Array.isArray(news.items) ? news.items : [];
      renderNews(list.length ? list : [{ title: 'No news yet', body: 'Your news.json is empty.' }]);
      if (banner) banner.style.display = 'none';
    } else {
      renderNews([{ title: 'News unavailable', body: String(news?.error || 'Unknown error') }]);
      if (banner) banner.style.display = 'block';
    }
  }

  async function init(){
    if (!window.api) throw new Error('preload did not expose window.api');

    document.getElementById('appVersion').textContent = 'v' + await window.api.appVersion();

    wireButtonsOnce();
    wireSetupCard();
    checkLauncherUpdate().catch(() => {});
    await loadGame();
  }

  window.addEventListener('DOMContentLoaded', () => {
    init().catch(e => {
      console.error('[boot] init crash:', e);
      alert('Launcher init failed: ' + e.message);
    });
  });
})();
