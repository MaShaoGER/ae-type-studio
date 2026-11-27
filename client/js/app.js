/**
 * AE 2026 高清字体选择面板 · 主控制逻辑
 */
(function (global) {
  var STORAGE_KEY = 'ae_acid_font_panel_v1';
  var BATCH_SIZE = 40;

  var FontData = global.AEFontData;
  var GlyphChecker = global.AEGlyphChecker;
  var Bridge = global.AEBridge;

  // 默认持久化状态
  var state = {
    fonts: [],
    filteredFonts: [],
    renderedCount: 0,
    previewText: '艾司唑仑依赖症 / DARKDAIZE',
    searchQuery: '',
    activeFilter: 'all', // all | favorites | mru | cjk | vf | tag:<tagName>
    hideMissing: false,
    fontSize: 40,
    cardTheme: 'gray', // gray | black | light
    layout: 'single', // single | grid
    syncLayerText: true,
    hoverPreview: true,
    selectedFontId: 'pingfang-sc',
    selectedStyles: {}, // fontId -> styleIndex
    vfValues: {}, // fontId -> { wght, wdth, slnt }
    expandedVfId: null,
    favorites: ['syne-y2k', 'pingfang-sc', 'bodoni-72'],
    mru: ['pingfang-sc', 'chakra-petch', 'syne-y2k'],
    customTags: FontData.DEFAULT_TAGS.slice(),
    fontTagMap: {}, // fontId -> [tag1, tag2]
    popoverFontId: null
  };

  var els = {};
  var toastTimer = null;
  var hoverTimer = null;
  var observer = null;

  function loadPersistedState() {
    var hasExplicitHoverPref = false;
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        if (typeof saved.fontSize === 'number') state.fontSize = saved.fontSize;
        if (saved.cardTheme) state.cardTheme = saved.cardTheme;
        if (saved.layout) state.layout = saved.layout;
        if (typeof saved.syncLayerText === 'boolean') state.syncLayerText = saved.syncLayerText;
        if (typeof saved.hoverPreview === 'boolean') {
          state.hoverPreview = saved.hoverPreview;
          hasExplicitHoverPref = true;
        }
        if (typeof saved.hideMissing === 'boolean') state.hideMissing = saved.hideMissing;
        if (Array.isArray(saved.favorites)) state.favorites = saved.favorites;
        if (Array.isArray(saved.mru)) state.mru = saved.mru;
        if (Array.isArray(saved.customTags) && saved.customTags.length) state.customTags = saved.customTags;
        if (saved.fontTagMap && typeof saved.fontTagMap === 'object') state.fontTagMap = saved.fontTagMap;
        if (saved.selectedStyles && typeof saved.selectedStyles === 'object') state.selectedStyles = saved.selectedStyles;
      }
    } catch (e) {
      // 忽略存储解析异常
    }

    // CEP 真实宿主下首次默认关闭悬停上屏，保护 AE 合成渲染线程
    if (Bridge.isCEP() && !hasExplicitHoverPref) {
      state.hoverPreview = false;
    }
  }

  function saveState() {
    try {
      var payload = {
        fontSize: state.fontSize,
        cardTheme: state.cardTheme,
        layout: state.layout,
        syncLayerText: state.syncLayerText,
        hoverPreview: state.hoverPreview,
        hideMissing: state.hideMissing,
        favorites: state.favorites,
        mru: state.mru,
        customTags: state.customTags,
        fontTagMap: state.fontTagMap,
        selectedStyles: state.selectedStyles
      };
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      // 忽略配额限制
    }
  }

  function initInitialTags() {
    for (var i = 0; i < state.fonts.length; i++) {
      var f = state.fonts[i];
      if (!state.fontTagMap[f.id]) {
        state.fontTagMap[f.id] = (f.tags || []).slice();
      }
    }
  }

  function getFontTags(fontId) {
    return state.fontTagMap[fontId] || [];
  }

  function getFontById(fontId) {
    for (var i = 0; i < state.fonts.length; i++) {
      if (state.fonts[i].id === fontId) return state.fonts[i];
    }
    return null;
  }

  function findFontByPostScriptOrFamily(psName, familyName) {
    var i, j, f;
    if (psName) {
      for (i = 0; i < state.fonts.length; i++) {
        f = state.fonts[i];
        for (j = 0; j < f.styles.length; j++) {
          if (f.styles[j].postScriptName === psName) {
            return { font: f, styleIndex: j };
          }
        }
      }
    }
    if (familyName) {
      for (i = 0; i < state.fonts.length; i++) {
        if (state.fonts[i].familyName === familyName) {
          return { font: state.fonts[i], styleIndex: 0 };
        }
      }
    }
    return null;
  }

  function getActiveStyle(fontObj) {
    var idx = state.selectedStyles[fontObj.id] || 0;
    if (idx < 0 || idx >= fontObj.styles.length) idx = 0;
    return fontObj.styles[idx];
  }

  function getVariationCssString(fontObj) {
    if (!fontObj.isVariable || !fontObj.axes || !fontObj.axes.length) return '';
    var vals = state.vfValues[fontObj.id];
    if (!vals) return '';
    var parts = [];
    for (var i = 0; i < fontObj.axes.length; i++) {
      var ax = fontObj.axes[i];
      var v = typeof vals[ax.tag] === 'number' ? vals[ax.tag] : ax.default;
      parts.push('"' + ax.tag + '" ' + v);
    }
    return parts.join(', ');
  }

  function buildApplyPayload(fontObj) {
    var st = getActiveStyle(fontObj);
    var vf = state.vfValues[fontObj.id];
    var weight = vf && typeof vf.wght === 'number' ? vf.wght : st.weight;
    return {
      fontId: fontObj.id,
      familyName: fontObj.familyName,
      cssFamily: fontObj.cssFamily,
      styleName: st.styleName,
      weight: weight,
      italic: st.italic,
      postScriptName: st.postScriptName,
      variationSettings: getVariationCssString(fontObj),
      axesValues: vf || null
    };
  }

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.add('hidden');
    }, 2200);
  }

  function computeFilteredFonts() {
    var list = state.fonts;
    var out = [];

    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      var tags = getFontTags(f.id);

      // 1. 分类/标签过滤
      if (state.activeFilter === 'favorites') {
        if (state.favorites.indexOf(f.id) === -1) continue;
      } else if (state.activeFilter === 'mru') {
        if (state.mru.indexOf(f.id) === -1) continue;
      } else if (state.activeFilter === 'cjk') {
        if (!f.hasCJK) continue;
      } else if (state.activeFilter === 'vf') {
        if (!f.isVariable) continue;
      } else if (state.activeFilter.indexOf('tag:') === 0) {
        var targetTag = state.activeFilter.slice(4);
        if (tags.indexOf(targetTag) === -1) continue;
      }

      // 2. 关键词检索
      if (state.searchQuery && !GlyphChecker.matchesQuery(f, state.searchQuery, tags)) {
        continue;
      }

      // 3. 缺字实时检测与过滤
      var missing = GlyphChecker.getMissingChars(f, state.previewText);
      if (state.hideMissing && missing.length > 0) {
        continue;
      }

      out.push({
        font: f,
        missing: missing
      });
    }

    // MRU 视图按最近使用顺序排列
    if (state.activeFilter === 'mru') {
      out.sort(function (a, b) {
        return state.mru.indexOf(a.font.id) - state.mru.indexOf(b.font.id);
      });
    }

    state.filteredFonts = out;
    if (els.fontCountBadge) {
      els.fontCountBadge.textContent = out.length + ' / ' + state.fonts.length + ' 族';
    }
  }

  function renderTagPills() {
    var container = els.tagPillsContainer;
    container.innerHTML = '';
    for (var i = 0; i < state.customTags.length; i++) {
      var tag = state.customTags[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-pill' + (state.activeFilter === 'tag:' + tag ? ' is-active' : '');
      btn.textContent = tag;
      btn.setAttribute('data-filter', 'tag:' + tag);
      container.appendChild(btn);
    }
  }

  function renderFontCard(item) {
    var f = item.font;
    var missing = item.missing;
    var activeStyle = getActiveStyle(f);
    var isStarred = state.favorites.indexOf(f.id) !== -1;
    var isSelected = state.selectedFontId === f.id;
    var isVfOpen = state.expandedVfId === f.id;
    var tags = getFontTags(f.id);

    var card = document.createElement('div');
    card.className = 'font-card' + (isSelected ? ' is-selected' : '');
    card.setAttribute('data-font-id', f.id);
    card.setAttribute('role', 'option');
    card.setAttribute('aria-selected', isSelected ? 'true' : 'false');

    // 顶部信息栏
    var metaRow = document.createElement('div');
    metaRow.className = 'card-meta-row';

    var metaLeft = document.createElement('div');
    metaLeft.className = 'card-meta-left';

    var nameEl = document.createElement('span');
    nameEl.className = 'card-font-name';
    nameEl.textContent = f.displayNameCn && f.displayNameCn !== f.familyName
      ? f.familyName + ' · ' + f.displayNameCn
      : f.familyName;
    nameEl.title = f.familyName + ' (' + activeStyle.postScriptName + ')';

    var styleMuted = document.createElement('span');
    styleMuted.className = 'card-style-muted';
    styleMuted.textContent = '· ' + activeStyle.styleName;

    metaLeft.appendChild(nameEl);
    metaLeft.appendChild(styleMuted);

    if (f.isVariable) {
      var vfBadge = document.createElement('span');
      vfBadge.className = 'badge-vf';
      vfBadge.textContent = 'VF';
      metaLeft.appendChild(vfBadge);
    }

    if (missing.length > 0) {
      var missBadge = document.createElement('span');
      missBadge.className = 'badge-missing';
      missBadge.textContent = '缺' + missing.length + '字';
      missBadge.title = '当前文案缺失字符: ' + missing.join(' ');
      metaLeft.appendChild(missBadge);
    }

    var metaRight = document.createElement('div');
    metaRight.className = 'card-meta-right';

    // 次级操作（默认隐藏，悬停或选中浮现）
    var hoverActions = document.createElement('div');
    hoverActions.className = 'card-hover-actions';

    if (f.styles.length > 1) {
      var select = document.createElement('select');
      select.className = 'card-weight-select';
      select.title = '切换字重';
      for (var sIdx = 0; sIdx < f.styles.length; sIdx++) {
        var opt = document.createElement('option');
        opt.value = String(sIdx);
        opt.textContent = f.styles[sIdx].styleName;
        if (sIdx === (state.selectedStyles[f.id] || 0)) opt.selected = true;
        select.appendChild(opt);
      }
      select.addEventListener('click', function (e) {
        e.stopPropagation();
      });
      select.addEventListener('change', function (e) {
        e.stopPropagation();
        state.selectedStyles[f.id] = parseInt(e.target.value, 10) || 0;
        saveState();
        selectAndApplyFont(f.id, false, true);
        updateSingleCard(f.id);
      });
      hoverActions.appendChild(select);
    }

    if (f.isVariable) {
      var vfBtn = document.createElement('button');
      vfBtn.type = 'button';
      vfBtn.className = 'card-mini-btn' + (isVfOpen ? ' is-active' : '');
      vfBtn.textContent = 'VF';
      vfBtn.title = '展开 AE 26.0 可变字体轴滑块';
      vfBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        state.expandedVfId = state.expandedVfId === f.id ? null : f.id;
        renderFontList(true);
      });
      hoverActions.appendChild(vfBtn);
    }

    var tagBtn = document.createElement('button');
    tagBtn.type = 'button';
    tagBtn.className = 'card-mini-btn' + (tags.length ? ' is-active' : '');
    tagBtn.textContent = '🏷️';
    tagBtn.title = tags.length ? '标签: ' + tags.join(', ') : '添加标签';
    tagBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      openTagPopover(f.id, tagBtn);
    });
    hoverActions.appendChild(tagBtn);

    // 星标收藏常驻
    var starBtn = document.createElement('button');
    starBtn.type = 'button';
    starBtn.className = 'card-star-btn' + (isStarred ? ' is-starred' : '');
    starBtn.textContent = isStarred ? '★' : '☆';
    starBtn.title = isStarred ? '取消收藏' : '收藏此字体';
    starBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleFavorite(f.id);
    });

    metaRight.appendChild(hoverActions);
    metaRight.appendChild(starBtn);
    metaRow.appendChild(metaLeft);
    metaRow.appendChild(metaRight);
    card.appendChild(metaRow);

    // 严格等高单行横向微滑预览文字
    var previewEl = document.createElement('div');
    previewEl.className = 'card-preview-line';
    applyPreviewStyleToElement(previewEl, f, activeStyle);
    previewEl.textContent = state.previewText || 'AE 2026 Typography';
    card.appendChild(previewEl);

    // 可变字体折叠微抽屉（点击 VF 才展开）
    if (f.isVariable && isVfOpen) {
      card.appendChild(buildVfDrawer(f));
    }

    // 卡片交互：悬停上屏 & 点击选中应用
    card.addEventListener('mouseenter', function () {
      if (!state.hoverPreview) return;
      clearTimeout(hoverTimer);
      var delay = Bridge.isCEP() ? 150 : 45;
      hoverTimer = setTimeout(function () {
        Bridge.applyFontToActiveLayer(buildApplyPayload(f), true);
      }, delay);
    });

    card.addEventListener('click', function () {
      selectAndApplyFont(f.id, true, true);
    });

    return card;
  }

  function applyPreviewStyleToElement(el, fontObj, activeStyle) {
    el.style.fontFamily = fontObj.cssFamily;
    el.style.fontSize = state.fontSize + 'px';
    var vf = state.vfValues[fontObj.id];
    var weight = vf && typeof vf.wght === 'number' ? vf.wght : activeStyle.weight;
    el.style.fontWeight = String(weight);
    el.style.fontStyle = activeStyle.italic ? 'italic' : 'normal';
    var vfStr = getVariationCssString(fontObj);
    el.style.fontVariationSettings = vfStr || 'normal';
    if (vf && typeof vf.slnt === 'number' && vf.slnt !== 0) {
      el.style.transform = 'skewX(' + Math.abs(vf.slnt) + 'deg)';
    } else {
      el.style.transform = 'none';
    }
  }

  function buildVfDrawer(fontObj) {
    var drawer = document.createElement('div');
    drawer.className = 'card-vf-drawer';
    drawer.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    var header = document.createElement('div');
    header.className = 'vf-drawer-header';
    var title = document.createElement('span');
    title.textContent = 'AE 26.0 可变字体轴 (designAxes)';
    var resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'vf-reset-btn';
    resetBtn.textContent = '重置默认';
    resetBtn.addEventListener('click', function () {
      delete state.vfValues[fontObj.id];
      renderFontList(true);
      if (state.selectedFontId === fontObj.id) {
        Bridge.applyFontToActiveLayer(buildApplyPayload(fontObj), false);
      }
    });
    header.appendChild(title);
    header.appendChild(resetBtn);
    drawer.appendChild(header);

    var currentVals = state.vfValues[fontObj.id] || {};
    for (var i = 0; i < fontObj.axes.length; i++) {
      (function (ax) {
        var row = document.createElement('div');
        row.className = 'vf-axis-row';

        var lbl = document.createElement('span');
        lbl.className = 'vf-axis-label';
        lbl.textContent = ax.name;

        var valNum = typeof currentVals[ax.tag] === 'number' ? currentVals[ax.tag] : ax.default;

        var slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'linear-slider';
        slider.min = String(ax.min);
        slider.max = String(ax.max);
        slider.step = String(ax.step || 1);
        slider.value = String(valNum);

        var valOut = document.createElement('span');
        valOut.className = 'vf-axis-val';
        valOut.textContent = String(valNum);

        slider.addEventListener('input', function () {
          var v = parseFloat(slider.value);
          valOut.textContent = String(v);
          if (!state.vfValues[fontObj.id]) state.vfValues[fontObj.id] = {};
          state.vfValues[fontObj.id][ax.tag] = v;

          var card = els.fontList.querySelector('[data-font-id="' + fontObj.id + '"]');
          if (card) {
            var line = card.querySelector('.card-preview-line');
            if (line) applyPreviewStyleToElement(line, fontObj, getActiveStyle(fontObj));
          }
          state.selectedFontId = fontObj.id;
          Bridge.applyFontToActiveLayer(buildApplyPayload(fontObj), false);
        });

        row.appendChild(lbl);
        row.appendChild(slider);
        row.appendChild(valOut);
        drawer.appendChild(row);
      })(fontObj.axes[i]);
    }

    return drawer;
  }

  function updateSingleCard(fontId) {
    var idx = -1;
    for (var i = 0; i < state.filteredFonts.length; i++) {
      if (state.filteredFonts[i].font.id === fontId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return;
    var oldCard = els.fontList.querySelector('[data-font-id="' + fontId + '"]');
    if (!oldCard) return;
    var fresh = renderFontCard(state.filteredFonts[idx]);
    oldCard.parentNode.replaceChild(fresh, oldCard);
  }

  function appendNextBatch() {
    var list = state.filteredFonts;
    if (state.renderedCount >= list.length) return;
    var end = Math.min(state.renderedCount + BATCH_SIZE, list.length);
    var frag = document.createDocumentFragment();
    var isCep = Bridge.isCEP();

    for (var i = state.renderedCount; i < end; i++) {
      if (isCep) {
        Bridge.ensureFontFaceLoaded(list[i].font);
      }
      frag.appendChild(renderFontCard(list[i]));
    }
    els.fontList.appendChild(frag);
    state.renderedCount = end;
  }

  function renderFontList(preserveScroll) {
    var prevScroll = preserveScroll ? els.viewport.scrollTop : 0;
    computeFilteredFonts();
    els.fontList.innerHTML = '';
    state.renderedCount = 0;

    if (state.filteredFonts.length === 0) {
      els.emptyState.classList.remove('hidden');
    } else {
      els.emptyState.classList.add('hidden');
      appendNextBatch();
    }

    if (preserveScroll) {
      els.viewport.scrollTop = prevScroll;
    }
    updateFooterStatus();
  }

  function updateFooterStatus() {
    var f = getFontById(state.selectedFontId);
    if (!f) return;
    var st = getActiveStyle(f);
    els.activePsName.textContent = st.postScriptName || f.familyName;
  }

  function recordMru(fontId) {
    var next = [fontId];
    for (var i = 0; i < state.mru.length; i++) {
      if (state.mru[i] !== fontId) next.push(state.mru[i]);
      if (next.length >= 15) break;
    }
    state.mru = next;
  }

  function selectAndApplyFont(fontId, addToMru, notifyOnApply) {
    var prevId = state.selectedFontId;
    state.selectedFontId = fontId;
    var f = getFontById(fontId);
    if (!f) return;

    if (addToMru) {
      recordMru(fontId);
      saveState();
    }

    // 轻量刷新选中态类，避免重绘全部节点
    if (prevId && prevId !== fontId) {
      var prevEl = els.fontList.querySelector('[data-font-id="' + prevId + '"]');
      if (prevEl) {
        prevEl.classList.remove('is-selected');
        prevEl.setAttribute('aria-selected', 'false');
      }
    }
    var curEl = els.fontList.querySelector('[data-font-id="' + fontId + '"]');
    if (curEl) {
      curEl.classList.add('is-selected');
      curEl.setAttribute('aria-selected', 'true');
    }

    updateFooterStatus();
    var payload = buildApplyPayload(f);
    Bridge.applyFontToActiveLayer(payload, false).then(function (res) {
      if (!Bridge.isCEP() || !notifyOnApply || !res) return;
      if (res.ok) {
        var countText = res.appliedCount > 1 ? res.appliedCount + ' 个文字层' : (res.layerName || '当前图层');
        showToast('已应用至 ' + countText + ' · ' + (res.postScriptName || payload.postScriptName));
      } else if (res.error) {
        showToast(res.error);
      }
    });
  }

  function toggleFavorite(fontId) {
    var idx = state.favorites.indexOf(fontId);
    var shouldAdd = idx === -1;
    if (shouldAdd) {
      state.favorites.push(fontId);
      showToast('已加入星标收藏');
    } else {
      state.favorites.splice(idx, 1);
      showToast('已移出星标收藏');
    }
    saveState();

    var f = getFontById(fontId);
    if (f && Bridge.isCEP()) {
      Bridge.syncFavoriteFamily(f.familyName, shouldAdd);
    }

    if (state.activeFilter === 'favorites') {
      renderFontList(true);
    } else {
      updateSingleCard(fontId);
    }
  }

  // 更新 CEP 顶部图层关联状态条
  function updateCepLayerBar(info) {
    if (!els.cepLayerStatus || !els.cepLayerDot) return;
    if (!info || !info.ok) {
      els.cepLayerDot.classList.remove('is-connected');
      els.cepLayerStatus.textContent = (info && info.error) || '未连接到 AE 合成';
      return;
    }
    if (!info.hasComp) {
      els.cepLayerDot.classList.remove('is-connected');
      els.cepLayerStatus.textContent = '请先打开一个 AE 合成';
      return;
    }
    if (info.selectedCount === 0) {
      els.cepLayerDot.classList.remove('is-connected');
      els.cepLayerStatus.textContent = '合成「' + info.compName + '」· 未选中文字图层';
      return;
    }
    els.cepLayerDot.classList.add('is-connected');
    var suffix = info.selectedCount > 1 ? ' (共 ' + info.selectedCount + ' 层)' : '';
    els.cepLayerStatus.textContent = '已关联: ' + info.layerName + suffix;
  }

  function handleHostSelectionInfo(info) {
    updateCepLayerBar(info);
    if (!info || !info.ok || info.selectedCount === 0) return;

    // 同步匹配当前文字图层的字体高亮
    var matched = findFontByPostScriptOrFamily(info.postScriptName, info.familyName);
    if (matched) {
      state.selectedFontId = matched.font.id;
      state.selectedStyles[matched.font.id] = matched.styleIndex;
      updateFooterStatus();
    }

    // 用户未正在输入时同步图层文案到预览框
    var isEditingPreview = document.activeElement === els.previewInput;
    if (state.syncLayerText && info.text && !isEditingPreview && info.text !== state.previewText) {
      setPreviewText(info.text, false);
    } else if (matched) {
      var prevSel = els.fontList.querySelector('.font-card.is-selected');
      if (prevSel) prevSel.classList.remove('is-selected');
      var curSel = els.fontList.querySelector('[data-font-id="' + matched.font.id + '"]');
      if (curSel) curSel.classList.add('is-selected');
    }
  }

  function loadHostFontsIntoPanel(isManualRefresh) {
    if (els.btnRefreshFonts) {
      els.btnRefreshFonts.disabled = true;
      els.btnRefreshFonts.textContent = '↻ 扫描中...';
    }
    return Bridge.fetchHostFonts()
      .then(function (data) {
        state.fonts = data.fonts;
        // 将 AE 原生收藏与本地收藏合并
        if (data.favorites && data.favorites.length) {
          for (var i = 0; i < data.favorites.length; i++) {
            var matchFav = findFontByPostScriptOrFamily('', data.favorites[i]);
            if (matchFav && state.favorites.indexOf(matchFav.font.id) === -1) {
              state.favorites.push(matchFav.font.id);
            }
          }
        }
        // 将 AE 原生 MRU 合并
        if (data.mru && data.mru.length) {
          for (var m = data.mru.length - 1; m >= 0; m--) {
            var matchMru = findFontByPostScriptOrFamily('', data.mru[m]);
            if (matchMru) recordMru(matchMru.font.id);
          }
        }
        initInitialTags();
        if (state.fonts.length && !getFontById(state.selectedFontId)) {
          state.selectedFontId = state.fonts[0].id;
        }
        renderFontList(false);
        if (isManualRefresh) {
          showToast('已刷新 AE 字库 · 共 ' + state.fonts.length + ' 族');
        }
        return Bridge.getSelectedTextInfo().then(handleHostSelectionInfo);
      })
      .catch(function (err) {
        updateCepLayerBar({ ok: false, error: err.message || '读取 AE 字库失败' });
        showToast(err.message || '读取 AE 字库失败');
      })
      .finally(function () {
        if (els.btnRefreshFonts) {
          els.btnRefreshFonts.disabled = false;
          els.btnRefreshFonts.textContent = '↻ 刷新字库';
        }
      });
  }

  // 标签管理浮层
  function openTagPopover(fontId, anchorBtn) {
    var f = getFontById(fontId);
    if (!f) return;
    state.popoverFontId = fontId;
    els.popoverTitle.textContent = '标签 · ' + f.familyName;
    renderPopoverTags();

    var panelRect = els.cepPanel.getBoundingClientRect();
    var btnRect = anchorBtn.getBoundingClientRect();
    var top = btnRect.bottom - panelRect.top + 4;
    var left = Math.min(btnRect.right - panelRect.left - 224, panelRect.width - 234);
    if (left < 10) left = 10;
    if (top + 180 > panelRect.height) top = Math.max(10, btnRect.top - panelRect.top - 150);

    els.tagPopover.style.top = top + 'px';
    els.tagPopover.style.left = left + 'px';
    els.tagPopover.classList.remove('hidden');
  }

  function renderPopoverTags() {
    var fontId = state.popoverFontId;
    if (!fontId) return;
    var assigned = getFontTags(fontId);
    els.popoverTagList.innerHTML = '';

    for (var i = 0; i < state.customTags.length; i++) {
      (function (tag) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var has = assigned.indexOf(tag) !== -1;
        btn.className = 'popover-tag-item' + (has ? ' is-checked' : '');
        btn.textContent = (has ? '✓ ' : '') + tag;
        btn.addEventListener('click', function () {
          toggleFontTag(fontId, tag);
        });
        els.popoverTagList.appendChild(btn);
      })(state.customTags[i]);
    }
  }

  function toggleFontTag(fontId, tag) {
    if (!state.fontTagMap[fontId]) state.fontTagMap[fontId] = [];
    var arr = state.fontTagMap[fontId];
    var idx = arr.indexOf(tag);
    if (idx === -1) arr.push(tag);
    else arr.splice(idx, 1);
    saveState();
    renderPopoverTags();
    if (state.activeFilter === 'tag:' + tag) {
      renderFontList(true);
    } else {
      updateSingleCard(fontId);
    }
  }

  function createCustomTag(rawTag, bindToFontId) {
    var t = (rawTag || '').trim();
    if (!t) return;
    if (t.charAt(0) !== '#') t = '#' + t;
    if (state.customTags.indexOf(t) === -1) {
      state.customTags.push(t);
    }
    if (bindToFontId) {
      if (!state.fontTagMap[bindToFontId]) state.fontTagMap[bindToFontId] = [];
      if (state.fontTagMap[bindToFontId].indexOf(t) === -1) {
        state.fontTagMap[bindToFontId].push(t);
      }
    }
    saveState();
    renderTagPills();
    if (bindToFontId) {
      renderPopoverTags();
      updateSingleCard(bindToFontId);
    }
    showToast('已创建标签 ' + t);
  }

  // 渲染右侧模拟 AE 2026 合成舞台
  function renderMockStage(previewOverride) {
    if (Bridge.isCEP()) return;
    var layers = Bridge.getLayers();
    var selected = Bridge.getSelectedLayer();

    els.mockLayerStack.innerHTML = '';
    for (var i = 0; i < layers.length; i++) {
      (function (layer) {
        var isSel = layer.id === selected.id;
        var box = document.createElement('div');
        box.className = 'stage-text-layer' + (isSel ? ' is-selected' : '');

        var content = document.createElement('div');
        content.className = 'stage-text-content';
        var effective = isSel && previewOverride ? previewOverride : layer;
        content.textContent = layer.text;
        content.style.fontSize = layer.fontSizePx + 'px';
        content.style.fontFamily = effective.cssFamily;
        content.style.fontWeight = String(effective.weight || 400);
        content.style.fontStyle = effective.italic ? 'italic' : 'normal';
        content.style.fontVariationSettings = effective.variationSettings || 'normal';

        box.appendChild(content);
        box.addEventListener('click', function () {
          Bridge.selectMockLayer(layer.id);
        });
        els.mockLayerStack.appendChild(box);
      })(layers[i]);
    }

    els.mockLayerList.innerHTML = '';
    for (var j = 0; j < layers.length; j++) {
      (function (layer) {
        var isSel = layer.id === selected.id;
        var row = document.createElement('div');
        row.className = 'mock-layer-row' + (isSel ? ' is-selected' : '');

        var left = document.createElement('div');
        left.className = 'layer-row-left';
        var icon = document.createElement('span');
        icon.className = 'layer-t-icon';
        icon.textContent = 'T';
        var name = document.createElement('span');
        name.className = 'layer-row-name';
        name.textContent = layer.name;
        left.appendChild(icon);
        left.appendChild(name);

        var fontInfo = document.createElement('span');
        fontInfo.className = 'layer-row-font';
        var activeData = isSel && previewOverride ? previewOverride : layer;
        fontInfo.textContent = activeData.familyName + ' · ' + activeData.styleName;

        row.appendChild(left);
        row.appendChild(fontInfo);
        row.addEventListener('click', function () {
          Bridge.selectMockLayer(layer.id);
        });
        els.mockLayerList.appendChild(row);
      })(layers[j]);
    }

    if (previewOverride) {
      els.stagePreviewBadge.textContent = '实时预览: ' + previewOverride.familyName;
      els.stagePreviewBadge.classList.add('is-previewing');
    } else {
      els.stagePreviewBadge.textContent = '已锁定: ' + selected.postScriptName;
      els.stagePreviewBadge.classList.remove('is-previewing');
    }
  }

  function applyThemeAndLayoutUI() {
    els.viewport.classList.remove('theme-gray', 'theme-black', 'theme-light');
    els.viewport.classList.add('theme-' + state.cardTheme);

    var themeBtns = els.themeSwitcher.querySelectorAll('.seg-btn');
    for (var i = 0; i < themeBtns.length; i++) {
      themeBtns[i].classList.toggle('is-active', themeBtns[i].getAttribute('data-theme') === state.cardTheme);
    }

    els.fontList.classList.remove('layout-single', 'layout-grid');
    els.fontList.classList.add('layout-' + state.layout);
    els.layoutIcon.textContent = state.layout === 'single' ? '☰' : '⊞';
    els.btnLayoutToggle.classList.toggle('is-active', state.layout === 'grid');

    els.sizeSlider.value = String(state.fontSize);
    els.sizeReadout.textContent = state.fontSize + 'px';
    els.btnSyncLayer.classList.toggle('is-active', state.syncLayerText);
    els.btnHoverPreview.classList.toggle('is-active', state.hoverPreview);
    els.btnHideMissing.classList.toggle('is-active', state.hideMissing);
  }

  function setPreviewText(text, syncPhraseHighlight) {
    state.previewText = text;
    els.previewInput.value = text;
    if (syncPhraseHighlight) {
      var pills = els.quickPhrases.querySelectorAll('.phrase-pill');
      for (var i = 0; i < pills.length; i++) {
        pills[i].classList.toggle('is-active', pills[i].getAttribute('data-phrase') === text);
      }
    }
    renderFontList(false);
  }

  function handleKeyboardNavigation(e) {
    var activeTag = document.activeElement ? document.activeElement.tagName : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!state.filteredFonts.length) return;
      e.preventDefault();
      var curIdx = -1;
      for (var i = 0; i < state.filteredFonts.length; i++) {
        if (state.filteredFonts[i].font.id === state.selectedFontId) {
          curIdx = i;
          break;
        }
      }
      var nextIdx = e.key === 'ArrowDown' ? curIdx + 1 : curIdx - 1;
      if (nextIdx < 0) nextIdx = 0;
      if (nextIdx >= state.filteredFonts.length) nextIdx = state.filteredFonts.length - 1;

      while (nextIdx >= state.renderedCount && state.renderedCount < state.filteredFonts.length) {
        appendNextBatch();
      }

      var targetFont = state.filteredFonts[nextIdx].font;
      selectAndApplyFont(targetFont.id, false, false);
      var cardEl = els.fontList.querySelector('[data-font-id="' + targetFont.id + '"]');
      if (cardEl && cardEl.scrollIntoView) {
        cardEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    } else if (e.key === 'Enter') {
      if (state.selectedFontId) {
        selectAndApplyFont(state.selectedFontId, true, true);
      }
    }
  }

  function bindEvents() {
    // 顶部调试条：宽度切换
    var widthBtns = document.querySelectorAll('[data-width]');
    for (var i = 0; i < widthBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var w = btn.getAttribute('data-width');
          els.cepPanel.classList.remove('width-320', 'width-420', 'width-640');
          els.cepPanel.classList.add('width-' + w);
          for (var k = 0; k < widthBtns.length; k++) {
            widthBtns[k].classList.toggle('is-active', widthBtns[k] === btn);
          }
        });
      })(widthBtns[i]);
    }

    if (els.btnToggleStage) {
      els.btnToggleStage.addEventListener('click', function () {
        var hidden = els.mockStage.classList.toggle('hidden');
        els.btnToggleStage.classList.toggle('is-active', !hidden);
      });
    }

    if (els.btnRefreshFonts) {
      els.btnRefreshFonts.addEventListener('click', function () {
        loadHostFontsIntoPanel(true);
      });
    }

    // 读取本机真实字体（网页版）
    if (els.btnLoadLocalFonts) {
      els.btnLoadLocalFonts.addEventListener('click', function () {
        els.btnLoadLocalFonts.disabled = true;
        els.btnLoadLocalFonts.textContent = '⏳ 正在读取本机字体...';
        Bridge.loadLocalSystemFonts()
          .then(function (localFonts) {
            var existingMap = {};
            for (var i = 0; i < FontData.MOCK_FONTS.length; i++) {
              existingMap[FontData.MOCK_FONTS[i].familyName.toLowerCase()] = FontData.MOCK_FONTS[i];
            }
            var merged = FontData.MOCK_FONTS.slice();
            var seenNames = new Set(Object.keys(existingMap));

            for (var j = 0; j < localFonts.length; j++) {
              var lf = localFonts[j];
              var key = lf.familyName.toLowerCase();
              if (!seenNames.has(key)) {
                seenNames.add(key);
                merged.push(lf);
              }
            }
            state.fonts = merged;
            initInitialTags();
            renderFontList(false);
            showToast('成功载入 ' + localFonts.length + ' 组本机真实字体！');
          })
          .catch(function (err) {
            showToast(err.message || '读取本机字体失败');
          })
          .finally(function () {
            els.btnLoadLocalFonts.disabled = false;
            els.btnLoadLocalFonts.textContent = '⚡ 读取本机真实字体';
          });
      });
    }

    // 同步图层与悬停开关
    els.btnSyncLayer.addEventListener('click', function () {
      state.syncLayerText = !state.syncLayerText;
      saveState();
      applyThemeAndLayoutUI();
      if (state.syncLayerText) {
        if (Bridge.isCEP()) {
          Bridge.getSelectedTextInfo().then(handleHostSelectionInfo);
        } else {
          setPreviewText(Bridge.getSelectedLayer().text, true);
        }
      }
    });

    els.btnHoverPreview.addEventListener('click', function () {
      state.hoverPreview = !state.hoverPreview;
      saveState();
      applyThemeAndLayoutUI();
    });

    // 预览输入 & 快捷词
    els.previewInput.addEventListener('input', function () {
      setPreviewText(els.previewInput.value, true);
    });

    els.btnClearPreview.addEventListener('click', function () {
      if (Bridge.isCEP()) {
        Bridge.getSelectedTextInfo().then(function (info) {
          setPreviewText((info && info.text) || 'AE 2026 字体预览', true);
        });
      } else {
        setPreviewText(Bridge.getSelectedLayer().text, true);
      }
    });

    els.quickPhrases.addEventListener('click', function (e) {
      var pill = e.target.closest('.phrase-pill');
      if (!pill) return;
      setPreviewText(pill.getAttribute('data-phrase'), true);
    });

    // 搜索框
    els.searchInput.addEventListener('input', function () {
      state.searchQuery = els.searchInput.value;
      els.btnClearSearch.classList.toggle('hidden', !state.searchQuery);
      renderFontList(false);
    });

    els.btnClearSearch.addEventListener('click', function () {
      state.searchQuery = '';
      els.searchInput.value = '';
      els.btnClearSearch.classList.add('hidden');
      renderFontList(false);
    });

    // 字号滑块
    els.sizeSlider.addEventListener('input', function () {
      state.fontSize = parseInt(els.sizeSlider.value, 10) || 40;
      els.sizeReadout.textContent = state.fontSize + 'px';
      var lines = els.fontList.querySelectorAll('.card-preview-line');
      for (var i = 0; i < lines.length; i++) {
        lines[i].style.fontSize = state.fontSize + 'px';
      }
    });
    els.sizeSlider.addEventListener('change', saveState);

    // 三档对比度底色
    els.themeSwitcher.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-theme]');
      if (!btn) return;
      state.cardTheme = btn.getAttribute('data-theme');
      saveState();
      applyThemeAndLayoutUI();
    });

    // 单列/双列切换
    els.btnLayoutToggle.addEventListener('click', function () {
      state.layout = state.layout === 'single' ? 'grid' : 'single';
      saveState();
      applyThemeAndLayoutUI();
    });

    // 横向胶囊筛选栏
    els.filterPillStrip.addEventListener('click', function (e) {
      var pill = e.target.closest('.filter-pill');
      if (!pill) return;

      if (pill.id === 'btn-hide-missing') {
        state.hideMissing = !state.hideMissing;
        saveState();
        applyThemeAndLayoutUI();
        renderFontList(false);
        return;
      }

      if (pill.id === 'btn-add-tag-trigger') {
        els.btnAddTagTrigger.classList.add('hidden');
        els.newTagInput.classList.remove('hidden');
        els.newTagInput.focus();
        return;
      }

      var filterVal = pill.getAttribute('data-filter');
      if (!filterVal) return;
      state.activeFilter = filterVal;

      var allPills = els.filterPillStrip.querySelectorAll('[data-filter]');
      for (var i = 0; i < allPills.length; i++) {
        allPills[i].classList.toggle('is-active', allPills[i].getAttribute('data-filter') === filterVal);
      }
      renderFontList(false);
    });

    // 新建标签内联框
    els.newTagInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        createCustomTag(els.newTagInput.value, null);
        els.newTagInput.value = '';
        els.newTagInput.classList.add('hidden');
        els.btnAddTagTrigger.classList.remove('hidden');
      } else if (e.key === 'Escape') {
        els.newTagInput.value = '';
        els.newTagInput.classList.add('hidden');
        els.btnAddTagTrigger.classList.remove('hidden');
      }
    });
    els.newTagInput.addEventListener('blur', function () {
      els.newTagInput.classList.add('hidden');
      els.btnAddTagTrigger.classList.remove('hidden');
    });

    // 底部复制 PS 与应用按钮
    els.btnCopyPs.addEventListener('click', function () {
      var text = els.activePsName.textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          showToast('已复制 PostScript 名: ' + text);
        });
      } else {
        showToast('PostScript: ' + text);
      }
    });

    els.btnApplyFont.addEventListener('click', function () {
      if (state.selectedFontId) {
        selectAndApplyFont(state.selectedFontId, true, true);
      }
    });

    // 鼠标移出列表时恢复锁定状态
    els.viewport.addEventListener('mouseleave', function () {
      clearTimeout(hoverTimer);
      if (state.hoverPreview && !Bridge.isCEP()) {
        renderMockStage(null);
      }
    });

    // 滚动懒加载哨兵
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(function (entries) {
        if (entries[0] && entries[0].isIntersecting) {
          appendNextBatch();
        }
      }, { root: els.viewport, rootMargin: '120px' });
      observer.observe(els.loadSentinel);
    } else {
      els.viewport.addEventListener('scroll', function () {
        if (els.viewport.scrollTop + els.viewport.clientHeight >= els.viewport.scrollHeight - 160) {
          appendNextBatch();
        }
      });
    }

    // 标签弹窗控制
    els.btnClosePopover.addEventListener('click', function () {
      els.tagPopover.classList.add('hidden');
    });
    els.btnPopoverAddTag.addEventListener('click', function () {
      createCustomTag(els.popoverNewTag.value, state.popoverFontId);
      els.popoverNewTag.value = '';
    });
    els.popoverNewTag.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        createCustomTag(els.popoverNewTag.value, state.popoverFontId);
        els.popoverNewTag.value = '';
      }
    });

    document.addEventListener('click', function (e) {
      if (!els.tagPopover.classList.contains('hidden')) {
        if (!els.tagPopover.contains(e.target) && !e.target.closest('.card-mini-btn')) {
          els.tagPopover.classList.add('hidden');
        }
      }
    });

    document.addEventListener('keydown', handleKeyboardNavigation);

    // 响应模拟 AE 舞台与真实 AE 轮询变化
    Bridge.on(function (event, data) {
      if (event === 'layerSelected') {
        state.selectedFontId = data.fontId || state.selectedFontId;
        if (state.syncLayerText) {
          setPreviewText(data.text, true);
        } else {
          renderFontList(true);
        }
        renderMockStage(null);
      } else if (event === 'layerFontUpdated') {
        renderMockStage(data.isPreviewOnly ? data.applied : null);
      } else if (event === 'hostSelectionChanged') {
        handleHostSelectionInfo(data);
      }
    });

    if (Bridge.isCEP()) {
      global.addEventListener('focus', function () {
        Bridge.getSelectedTextInfo().then(handleHostSelectionInfo);
      });
    }
  }

  function cacheElements() {
    els.cepPanel = document.getElementById('cep-panel');
    els.cepLayerBar = document.getElementById('cep-layer-bar');
    els.cepLayerDot = document.getElementById('cep-layer-dot');
    els.cepLayerStatus = document.getElementById('cep-layer-status');
    els.btnRefreshFonts = document.getElementById('btn-refresh-fonts');

    els.mockStage = document.getElementById('mock-ae-stage');
    els.btnToggleStage = document.getElementById('btn-toggle-stage');
    els.btnLoadLocalFonts = document.getElementById('btn-load-local-fonts');

    els.fontCountBadge = document.getElementById('font-count-badge');
    els.btnSyncLayer = document.getElementById('btn-sync-layer');
    els.btnHoverPreview = document.getElementById('btn-hover-preview');
    els.previewInput = document.getElementById('preview-text-input');
    els.btnClearPreview = document.getElementById('btn-clear-preview');
    els.quickPhrases = document.getElementById('quick-phrases');

    els.searchInput = document.getElementById('search-input');
    els.btnClearSearch = document.getElementById('btn-clear-search');
    els.sizeSlider = document.getElementById('size-slider');
    els.sizeReadout = document.getElementById('size-readout');
    els.themeSwitcher = document.getElementById('theme-switcher');
    els.btnLayoutToggle = document.getElementById('btn-layout-toggle');
    els.layoutIcon = document.getElementById('layout-icon');

    els.filterPillStrip = document.getElementById('filter-pill-strip');
    els.tagPillsContainer = document.getElementById('tag-pills-container');
    els.btnHideMissing = document.getElementById('btn-hide-missing');
    els.btnAddTagTrigger = document.getElementById('btn-add-tag-trigger');
    els.newTagInput = document.getElementById('new-tag-input');

    els.viewport = document.getElementById('font-list-viewport');
    els.fontList = document.getElementById('font-list');
    els.emptyState = document.getElementById('font-empty-state');
    els.loadSentinel = document.getElementById('load-more-sentinel');

    els.activePsName = document.getElementById('active-ps-name');
    els.btnCopyPs = document.getElementById('btn-copy-ps');
    els.btnApplyFont = document.getElementById('btn-apply-font');

    els.tagPopover = document.getElementById('tag-popover');
    els.popoverTitle = document.getElementById('popover-font-title');
    els.btnClosePopover = document.getElementById('btn-close-popover');
    els.popoverTagList = document.getElementById('popover-tag-list');
    els.popoverNewTag = document.getElementById('popover-new-tag');
    els.btnPopoverAddTag = document.getElementById('btn-popover-add-tag');

    els.mockLayerStack = document.getElementById('mock-layer-stack');
    els.mockLayerList = document.getElementById('mock-layer-list');
    els.stagePreviewBadge = document.getElementById('stage-preview-badge');
    els.toast = document.getElementById('toast');
  }

  function bootstrap() {
    if (Bridge.isCEP()) {
      document.body.classList.remove('mode-web');
      document.body.classList.add('mode-cep');
    }

    cacheElements();
    loadPersistedState();

    if (Bridge.isCEP()) {
      applyThemeAndLayoutUI();
      renderTagPills();
      bindEvents();
      loadHostFontsIntoPanel(false).then(function () {
        Bridge.startLayerPolling(1500);
      });
      return;
    }

    state.fonts = FontData.MOCK_FONTS.slice();
    initInitialTags();

    var initialLayer = Bridge.getSelectedLayer();
    if (state.syncLayerText && initialLayer) {
      state.previewText = initialLayer.text;
      els.previewInput.value = initialLayer.text;
      state.selectedFontId = initialLayer.fontId || state.selectedFontId;
      var initFont = getFontById(state.selectedFontId);
      if (initFont && initialLayer.styleName && typeof state.selectedStyles[initFont.id] !== 'number') {
        for (var s = 0; s < initFont.styles.length; s++) {
          if (initFont.styles[s].styleName === initialLayer.styleName) {
            state.selectedStyles[initFont.id] = s;
            break;
          }
        }
      }
    }

    applyThemeAndLayoutUI();
    renderTagPills();
    renderFontList(false);
    renderMockStage(null);
    bindEvents();

    // 异步 Web 字体加载完成后刷新缺字检测缓存，避免首屏加载中误报缺字
    if (document.fonts) {
      if (typeof document.fonts.addEventListener === 'function') {
        document.fonts.addEventListener('loadingdone', function () {
          GlyphChecker.clearCache();
          renderFontList(true);
        });
      }
      if (document.fonts.ready && typeof document.fonts.ready.then === 'function') {
        document.fonts.ready.then(function () {
          GlyphChecker.clearCache();
          renderFontList(true);
        });
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
