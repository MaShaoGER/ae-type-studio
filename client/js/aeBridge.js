/**
 * AE 2026 宿主通信适配层 (Bridge)
 * 同时支持：
 * 1) 真实 Adobe CEP 环境（__adobe_cep__ -> host/index.jsx AEFontHost）
 * 2) CEP 联调模拟模式（?mock_cep=1）
 * 3) 独立网页预览模式（右侧模拟 AE 2026 合成舞台 + Local Font Access API）
 */
(function (global) {
  var mockLayers = [
    {
      id: 'layer-title',
      name: '标题层 · 主视觉',
      text: '艾司唑仑依赖症 / DARKDAIZE',
      fontSizePx: 42,
      fontId: 'pingfang-sc',
      familyName: 'PingFang SC',
      cssFamily: "'PingFang SC', 'Microsoft YaHei', sans-serif",
      styleName: 'Semibold',
      weight: 600,
      italic: false,
      postScriptName: 'PingFangSC-Semibold',
      variationSettings: ''
    },
    {
      id: 'layer-sub',
      name: '副标层 · 展览信息',
      text: '中继站 CHECK POINT · 01-04',
      fontSizePx: 24,
      fontId: 'chakra-petch',
      familyName: 'Chakra Petch',
      cssFamily: "'Chakra Petch', 'DIN Alternate', sans-serif",
      styleName: 'Bold',
      weight: 700,
      italic: false,
      postScriptName: 'ChakraPetch-Bold',
      variationSettings: ''
    },
    {
      id: 'layer-eng',
      name: '英文层 · 装饰字',
      text: 'HYPE 2026 ACID GRAPHICS',
      fontSizePx: 28,
      fontId: 'syne-y2k',
      familyName: 'Syne',
      cssFamily: "'Syne', 'Arial Black', sans-serif",
      styleName: 'ExtraBold',
      weight: 800,
      italic: false,
      postScriptName: 'Syne-ExtraBold',
      variationSettings: ''
    }
  ];

  var activeLayerId = 'layer-title';
  var listeners = [];
  var injectedFontFamilies = new Set();
  var dynamicStyleEl = null;
  var pollTimer = null;
  var lastLayerSignature = '';

  function isRealCEP() {
    return typeof global.__adobe_cep__ !== 'undefined';
  }

  function isMockCEP() {
    try {
      return !!(global.location && /[?&]mock_cep=1(?:&|$)/.test(global.location.search));
    } catch (e) {
      return false;
    }
  }

  function isCEP() {
    return isRealCEP() || isMockCEP();
  }

  function getLayers() {
    return mockLayers;
  }

  function getSelectedLayer() {
    for (var i = 0; i < mockLayers.length; i++) {
      if (mockLayers[i].id === activeLayerId) return mockLayers[i];
    }
    return mockLayers[0];
  }

  function selectMockLayer(layerId) {
    for (var i = 0; i < mockLayers.length; i++) {
      if (mockLayers[i].id === layerId) {
        activeLayerId = layerId;
        notify('layerSelected', mockLayers[i]);
        return mockLayers[i];
      }
    }
    return null;
  }

  function on(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function notify(event, data) {
    for (var i = 0; i < listeners.length; i++) {
      listeners[i](event, data);
    }
  }

  /**
   * 跨平台磁盘路径转为 file:// URL（兼容 Windows 盘符 C:\... 与 macOS /Users/...）
   */
  function locationToFileUrl(fsPath) {
    if (!fsPath) return '';
    var normalized = String(fsPath).replace(/\\/g, '/');
    var segments = normalized.split('/');
    var encoded = [];
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      if (i === 0 && /^[A-Za-z]:$/.test(seg)) {
        // Windows 盘符保留冒号，不可编码为 %3A
        encoded.push(seg);
      } else {
        encoded.push(encodeURIComponent(seg));
      }
    }
    var joined = encoded.join('/');
    if (joined.charAt(0) === '/') {
      return 'file://' + joined;
    }
    return 'file:///' + joined;
  }

  function inferFontFormat(locationPath) {
    var lower = String(locationPath || '').toLowerCase();
    if (/\.otf$/.test(lower)) return 'opentype';
    if (/\.woff2$/.test(lower)) return 'woff2';
    if (/\.woff$/.test(lower)) return 'woff';
    if (/\.ttf$/.test(lower)) return 'truetype';
    return '';
  }

  function ensureDynamicStyleTag() {
    if (dynamicStyleEl) return dynamicStyleEl;
    dynamicStyleEl = document.getElementById('ae-dynamic-fontfaces');
    if (!dynamicStyleEl) {
      dynamicStyleEl = document.createElement('style');
      dynamicStyleEl.id = 'ae-dynamic-fontfaces';
      document.head.appendChild(dynamicStyleEl);
    }
    return dynamicStyleEl;
  }

  /**
   * 按需向浏览器/CEF 注入单个字族的 @font-face 规则
   * 对超大 .ttc 字体集合跳过 url() 直接走 local()，避免 CEF 内存飙升
   */
  function ensureFontFaceLoaded(fontObj) {
    if (!fontObj || !fontObj.familyName || !fontObj.styles || !fontObj.styles.length) return;
    var key = fontObj.familyName.toLowerCase();
    if (injectedFontFamilies.has(key)) return;
    injectedFontFamilies.add(key);

    var cssRules = [];
    var escapedFam = fontObj.familyName.replace(/'/g, "\\'");

    for (var i = 0; i < fontObj.styles.length; i++) {
      var st = fontObj.styles[i];
      var srcParts = [];
      if (st.postScriptName) {
        srcParts.push("local('" + String(st.postScriptName).replace(/'/g, "\\'") + "')");
      }
      if (st.fullName && st.fullName !== st.postScriptName) {
        srcParts.push("local('" + String(st.fullName).replace(/'/g, "\\'") + "')");
      }
      if (st.location && !/\.ttc$/i.test(st.location)) {
        var fmt = inferFontFormat(st.location);
        if (fmt) {
          srcParts.push("url('" + locationToFileUrl(st.location) + "') format('" + fmt + "')");
        }
      }
      if (!srcParts.length) continue;

      cssRules.push(
        "@font-face {" +
          "font-family: '" + escapedFam + "';" +
          "src: " + srcParts.join(', ') + ";" +
          "font-weight: " + (st.weight || 400) + ";" +
          "font-style: " + (st.italic ? 'italic' : 'normal') + ";" +
          "font-display: swap;" +
        "}"
      );
    }

    if (cssRules.length) {
      var styleEl = ensureDynamicStyleTag();
      styleEl.appendChild(document.createTextNode(cssRules.join('\n') + '\n'));
    }
  }

  // ?mock_cep=1 模式下的模拟宿主桩数据，便于脱离 AE 独立验证 CEP 协议逻辑
  function runMockCEPScript(script) {
    var mockData = global.AEFontData ? global.AEFontData.MOCK_FONTS : [];
    if (script.indexOf('AEFontHost.getAllFonts') !== -1) {
      var fams = [];
      for (var i = 0; i < mockData.length; i++) {
        var f = mockData[i];
        var styles = [];
        for (var j = 0; j < f.styles.length; j++) {
          styles.push({
            styleName: f.styles[j].styleName,
            postScriptName: f.styles[j].postScriptName,
            fullName: f.familyName + ' ' + f.styles[j].styleName,
            weight: f.styles[j].weight,
            italic: f.styles[j].italic,
            location: ''
          });
        }
        var axes = [];
        if (f.axes && f.axes.length) {
          for (var a = 0; a < f.axes.length; a++) {
            axes.push({
              tag: f.axes[a].tag,
              name: f.axes[a].name,
              min: f.axes[a].min,
              max: f.axes[a].max,
              def: f.axes[a].default
            });
          }
        }
        fams.push({
          familyName: f.familyName,
          displayNameCn: f.displayNameCn,
          pinyinInitials: f.pinyinInitials,
          cssFamily: f.cssFamily,
          tags: f.tags,
          hasCJK: f.hasCJK,
          isVariable: f.isVariable,
          axes: axes,
          isFromAdobeFonts: false,
          styles: styles
        });
      }
      return JSON.stringify({
        ok: true,
        aeVersion: '26.0.0x0 (Mock CEP)',
        os: 'Mac OS 15.0',
        families: fams,
        favorites: ['Syne', 'PingFang SC'],
        mru: ['PingFang SC', 'Chakra Petch']
      });
    }

    if (script.indexOf('AEFontHost.getSelectedTextInfo') !== -1) {
      var lyr = getSelectedLayer();
      return JSON.stringify({
        ok: true,
        hasComp: true,
        compName: 'Acid_Title_Main_2026',
        selectedCount: 1,
        layerName: lyr.name,
        text: lyr.text,
        postScriptName: lyr.postScriptName,
        familyName: lyr.familyName,
        styleName: lyr.styleName
      });
    }

    if (script.indexOf('AEFontHost.applyFont') !== -1) {
      var m = script.match(/AEFontHost\.applyFont\("([^"]*)"\)/);
      var decoded = m ? decodeURIComponent(m[1]) : '';
      var lines = decoded.split('\n');
      var ps = lines[0] || '';
      var isPrev = lines[1] === '1';
      var activeLyr = getSelectedLayer();
      if (!isPrev && activeLyr) {
        activeLyr.postScriptName = ps;
      }
      return JSON.stringify({
        ok: true,
        appliedCount: 1,
        postScriptName: ps,
        layerName: activeLyr ? activeLyr.name : '标题层',
        isPreviewOnly: isPrev
      });
    }

    if (script.indexOf('AEFontHost.syncFavoriteFamily') !== -1) {
      return JSON.stringify({ ok: true });
    }

    return JSON.stringify({ ok: false, error: 'Unknown mock script' });
  }

  function evalExtendScript(script) {
    if (isRealCEP()) {
      return new Promise(function (resolve) {
        try {
          global.__adobe_cep__.evalScript(script, function (res) {
            resolve(res);
          });
        } catch (e) {
          resolve(JSON.stringify({ ok: false, error: String(e) }));
        }
      });
    }
    if (isMockCEP()) {
      return Promise.resolve(runMockCEPScript(script));
    }
    return Promise.resolve(JSON.stringify({ ok: false, error: 'Not in CEP environment' }));
  }

  function safeParseJson(raw, fallback) {
    try {
      if (!raw || raw === 'EvalScript error.') return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function mapAxisStep(tag) {
    if (tag === 'wght') return 10;
    if (tag === 'wdth') return 1;
    if (tag === 'slnt') return 1;
    return 1;
  }

  /**
   * 从 AE 26.0 宿主拉取全部可用字体家族
   */
  function fetchHostFonts() {
    return evalExtendScript('AEFontHost.getAllFonts()').then(function (raw) {
      var res = safeParseJson(raw, null);
      if (!res || !res.ok) {
        throw new Error((res && res.error) || '无法读取 After Effects 字体列表，请确认 host/index.jsx 已加载');
      }

      var checker = global.AEGlyphChecker;
      var fonts = [];
      var list = res.families || [];

      for (var i = 0; i < list.length; i++) {
        var item = list[i];
        var fam = item.familyName || 'Unknown';
        var axes = [];
        if (item.axes && item.axes.length) {
          for (var a = 0; a < item.axes.length; a++) {
            var ax = item.axes[a];
            axes.push({
              tag: ax.tag,
              name: ax.name || ax.tag,
              min: ax.min,
              max: ax.max,
              default: ax.def,
              step: mapAxisStep(ax.tag)
            });
          }
        }
        fonts.push({
          id: 'ae-' + fam.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-') + '-' + i,
          familyName: fam,
          cssFamily: item.cssFamily || ("'" + fam.replace(/'/g, "\\'") + "', 'PingFang SC', 'Microsoft YaHei', sans-serif"),
          displayNameCn: item.displayNameCn || fam,
          pinyinInitials: item.pinyinInitials || (checker ? checker.extractPinyinInitials(fam) : ''),
          hasCJK: !!item.hasCJK,
          isVariable: axes.length > 0,
          axes: axes,
          tags: item.tags || [],
          styles: item.styles || [],
          isFromAdobeFonts: !!item.isFromAdobeFonts,
          isHostFont: true
        });
      }

      return {
        ok: true,
        aeVersion: res.aeVersion || '',
        os: res.os || '',
        fonts: fonts,
        favorites: res.favorites || [],
        mru: res.mru || []
      };
    });
  }

  function getSelectedTextInfo() {
    if (!isCEP()) {
      var lyr = getSelectedLayer();
      return Promise.resolve({
        ok: true,
        hasComp: true,
        compName: 'Acid_Title_Main_2026',
        selectedCount: 1,
        layerName: lyr.name,
        text: lyr.text,
        postScriptName: lyr.postScriptName,
        familyName: lyr.familyName,
        styleName: lyr.styleName
      });
    }
    return evalExtendScript('AEFontHost.getSelectedTextInfo()').then(function (raw) {
      return safeParseJson(raw, { ok: false, error: '解析图层信息失败' });
    });
  }

  function startLayerPolling(intervalMs) {
    stopLayerPolling();
    if (!isCEP()) return;

    var pollFn = function () {
      if (document.visibilityState !== 'visible') return;
      getSelectedTextInfo().then(function (info) {
        if (!info || !info.ok) return;
        var sig = [info.hasComp, info.compName, info.selectedCount, info.layerName, info.text, info.postScriptName].join('|');
        if (sig !== lastLayerSignature) {
          lastLayerSignature = sig;
          notify('hostSelectionChanged', info);
        }
      });
    };

    pollFn();
    pollTimer = global.setInterval(pollFn, intervalMs || 1500);
  }

  function stopLayerPolling() {
    if (pollTimer) {
      global.clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function formatAxesSpec(axesObj) {
    if (!axesObj) return '';
    var parts = [];
    for (var tag in axesObj) {
      if (axesObj.hasOwnProperty(tag) && typeof axesObj[tag] === 'number') {
        parts.push(tag + ':' + axesObj[tag]);
      }
    }
    return parts.join(',');
  }

  /**
   * 应用字体到当前激活文字图层
   */
  function applyFontToActiveLayer(payload, isPreviewOnly) {
    if (!payload) return Promise.resolve({ ok: false });

    if (isCEP()) {
      var psName = payload.postScriptName || payload.familyName || '';
      var axesSpec = formatAxesSpec(payload.axesValues);
      var rawArg = psName + '\n' + (isPreviewOnly ? '1' : '0') + '\n' + axesSpec;
      var encoded = encodeURIComponent(rawArg);
      return evalExtendScript('AEFontHost.applyFont("' + encoded + '")').then(function (raw) {
        var res = safeParseJson(raw, { ok: false, error: '应用字体返回异常' });
        if (res && res.ok && !isPreviewOnly) {
          lastLayerSignature = '';
        }
        return res;
      });
    }

    var layer = getSelectedLayer();
    if (!layer) return Promise.resolve({ ok: false });

    if (!isPreviewOnly) {
      layer.fontId = payload.fontId;
      layer.familyName = payload.familyName;
      layer.cssFamily = payload.cssFamily;
      layer.styleName = payload.styleName;
      layer.weight = payload.weight || 400;
      layer.italic = !!payload.italic;
      layer.postScriptName = payload.postScriptName || payload.familyName;
      layer.variationSettings = payload.variationSettings || '';
    }

    notify('layerFontUpdated', {
      layer: layer,
      applied: payload,
      isPreviewOnly: !!isPreviewOnly
    });

    return Promise.resolve({
      ok: true,
      appliedCount: 1,
      postScriptName: payload.postScriptName || payload.familyName,
      layerName: layer.name,
      isPreviewOnly: !!isPreviewOnly
    });
  }

  function syncFavoriteFamily(familyName, shouldAdd) {
    if (!isCEP() || !familyName) return Promise.resolve({ ok: true });
    var encoded = encodeURIComponent(familyName + '\n' + (shouldAdd ? '1' : '0'));
    return evalExtendScript('AEFontHost.syncFavoriteFamily("' + encoded + '")').then(function (raw) {
      return safeParseJson(raw, { ok: false });
    });
  }

  function inferWeightFromStyle(styleStr) {
    var s = (styleStr || '').toLowerCase();
    if (s.indexOf('thin') !== -1 || s.indexOf('hairline') !== -1) return 100;
    if (s.indexOf('extralight') !== -1 || s.indexOf('ultralight') !== -1) return 200;
    if (s.indexOf('light') !== -1) return 300;
    if (s.indexOf('medium') !== -1) return 500;
    if (s.indexOf('semibold') !== -1 || s.indexOf('demibold') !== -1) return 600;
    if (s.indexOf('extrabold') !== -1 || s.indexOf('ultrabold') !== -1) return 800;
    if (s.indexOf('black') !== -1 || s.indexOf('heavy') !== -1) return 900;
    if (s.indexOf('bold') !== -1) return 700;
    return 400;
  }

  function loadLocalSystemFonts() {
    if (typeof global.queryLocalFonts !== 'function') {
      return Promise.reject(
        new Error('当前浏览器或 file:// 协议暂不支持 queryLocalFonts()，请使用 Chrome/Edge 访问 http://127.0.0.1 本地服务后再试。')
      );
    }

    return global.queryLocalFonts().then(function (fontDataList) {
      if (!fontDataList || !fontDataList.length) {
        throw new Error('未获取到本机字体（可能尚未授予浏览器读取字体权限）。');
      }

      var familyMap = new Map();
      var checker = global.AEGlyphChecker;

      for (var i = 0; i < fontDataList.length; i++) {
        var fd = fontDataList[i];
        var fam = fd.family || fd.fullName || 'Unknown';
        var styleName = fd.style || 'Regular';
        var psName = fd.postscriptName || fam.replace(/\s+/g, '') + '-' + styleName.replace(/\s+/g, '');

        if (!familyMap.has(fam)) {
          var hasCjkName = /[\u4e00-\u9fff]/.test(fam) || /SC|TC|JP|KR|Song|Hei|Kai|Fang|Yuan|Ming|Gothic|YaHei|SimSun|SimHei|Noto|PingFang|Source Han/i.test(fam);
          familyMap.set(fam, {
            id: 'local-' + fam.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-'),
            familyName: fam,
            cssFamily: "'" + fam.replace(/'/g, "\\'") + "', sans-serif",
            displayNameCn: fam,
            pinyinInitials: checker ? checker.extractPinyinInitials(fam) : '',
            hasCJK: hasCjkName,
            isVariable: false,
            axes: [],
            tags: [],
            styles: [],
            isLocalReal: true
          });
        }

        var entry = familyMap.get(fam);
        var styleExists = false;
        for (var j = 0; j < entry.styles.length; j++) {
          if (entry.styles[j].postScriptName === psName) {
            styleExists = true;
            break;
          }
        }
        if (!styleExists) {
          entry.styles.push({
            styleName: styleName,
            weight: inferWeightFromStyle(styleName),
            italic: /italic|oblique/i.test(styleName),
            postScriptName: psName
          });
        }
      }

      var result = [];
      familyMap.forEach(function (item) {
        item.styles.sort(function (a, b) {
          return a.weight - b.weight;
        });
        if (!item.hasCJK && checker) {
          var testProbe = checker.getMissingChars(item, '永');
          if (testProbe.length === 0) {
            item.hasCJK = true;
          }
        }
        result.push(item);
      });

      return result;
    });
  }

  global.AEBridge = {
    isCEP: isCEP,
    isRealCEP: isRealCEP,
    isMockCEP: isMockCEP,
    getLayers: getLayers,
    getSelectedLayer: getSelectedLayer,
    selectMockLayer: selectMockLayer,
    applyFontToActiveLayer: applyFontToActiveLayer,
    fetchHostFonts: fetchHostFonts,
    getSelectedTextInfo: getSelectedTextInfo,
    startLayerPolling: startLayerPolling,
    stopLayerPolling: stopLayerPolling,
    syncFavoriteFamily: syncFavoriteFamily,
    ensureFontFaceLoaded: ensureFontFaceLoaded,
    locationToFileUrl: locationToFileUrl,
    loadLocalSystemFonts: loadLocalSystemFonts,
    on: on
  };
})(window);
