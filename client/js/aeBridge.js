/**
 * AE 2026 宿主通信适配层 (Bridge)
 * 第一阶段在浏览器中维护 3 个模拟 AE 2026 文字图层，并支持通过 Local Font Access API 读取本机真实字体；
 * 第二阶段接入 Adobe CEP 后，仅需在此文件内对接 CSInterface.evalScript('app.fonts...')，前端 UI 无需改动。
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

  function isCEP() {
    return typeof global.__adobe_cep__ !== 'undefined';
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

  /**
   * 将字体应用到当前模拟 AE 文字图层（isPreviewOnly 为 true 时仅悬停上屏，不写入历史）
   */
  function applyFontToActiveLayer(payload, isPreviewOnly) {
    var layer = getSelectedLayer();
    if (!layer || !payload) return;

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
  }

  function on(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function notify(event, data) {
    for (var i = 0; i < listeners.length; i++) {
      listeners[i](event, data);
    }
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

  /**
   * 尝试通过浏览器 Local Font Access API 读取电脑已安装的真实字体
   */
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
        // 运行时再做一次真实 Canvas 汉字样本探测，精确补全 hasCJK 标记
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
    getLayers: getLayers,
    getSelectedLayer: getSelectedLayer,
    selectMockLayer: selectMockLayer,
    applyFontToActiveLayer: applyFontToActiveLayer,
    loadLocalSystemFonts: loadLocalSystemFonts,
    on: on
  };
})(window);
