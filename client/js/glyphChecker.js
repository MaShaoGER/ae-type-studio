/**
 * 缺字（豆腐块）实时检测器 & 中文拼音首字母多维搜索引擎
 * 纯原生脚本，不依赖外部库，带内存级 Map 缓存
 */
(function (global) {
  var canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  var ctx = canvas.getContext('2d', { willReadFrequently: true });

  var glyphCache = new Map();
  var baselineCache = new Map();

  // 常见字体名汉字拼音首字母字典，支持如搜 `pf`/`sy`/`ht`/`kt` 快速命中中文字体
  var HANZI_PINYIN_INITIALS = {
    '思': 's', '源': 'y', '黑': 'h', '体': 't', '宋': 's', '楷': 'k', '仿': 'f',
    '苹': 'p', '方': 'f', '微': 'w', '软': 'r', '雅': 'y', '简': 'j', '繁': 'f',
    '圆': 'y', '幼': 'y', '行': 'x', '隶': 'l', '书': 's', '华': 'h', '文': 'w',
    '站': 'z', '酷': 'k', '庆': 'q', '科': 'k', '黄': 'h', '油': 'y', '兰': 'l',
    '亭': 't', '报': 'b', '粗': 'c', '细': 'x', '等': 'd', '宽': 'k', '机': 'j',
    '能': 'n', '酸': 's', '性': 'x', '哥': 'g', '特': 't', '暗': 'a', '像': 'x',
    '素': 's', '点': 'd', '阵': 'z', '衬': 'c', '线': 'x', '重': 'z', '金': 'j',
    '属': 's', '铭': 'm', '牌': 'p', '现': 'x', '代': 'd', '几': 'j', '何': 'h',
    '美': 'm', '式': 's', '复': 'f', '古': 'g', '打': 'd', '字': 'z', '手': 's',
    '写': 'x', '刷': 's', '笔': 'b', '斜': 'x', '高': 'g', '对': 'd', '比': 'b',
    '窄': 'z', '压': 'y', '缩': 's', '前': 'q', '卫': 'w', '切': 'q', '角': 'j',
    '冬': 'd', '青': 'q', '新': 'x', '细': 'x', '明': 'm', '朝': 'c', '标': 'b',
    '准': 'z', '中': 'z', '文': 'w', '英': 'y', '汉': 'h', '仪': 'y', '方': 'f',
    '正': 'z', '锐': 'r', '利': 'l', '经': 'j', '典': 'd', '瑞': 'r', '士': 's'
  };

  function getCharSignature(ch, fontCss) {
    if (!ctx) return null;
    ctx.clearRect(0, 0, 48, 48);
    ctx.font = '32px ' + fontCss;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ch, 6, 24);
    var width = ctx.measureText(ch).width;
    var sum = 0;
    var nonZero = 0;
    try {
      var data = ctx.getImageData(0, 0, 48, 48).data;
      for (var i = 3; i < data.length; i += 8) {
        var alpha = data[i];
        if (alpha > 16) {
          nonZero++;
          sum = (sum + alpha * ((i >> 2) % 31)) | 0;
        }
      }
    } catch (e) {
      // CEF 严格策略受限时降级为纯宽度比对
      nonZero = -1;
      sum = -1;
    }
    return {
      width: Math.round(width * 100),
      nonZero: nonZero,
      sum: sum
    };
  }

  function isSameSignature(a, b) {
    if (!a || !b) return false;
    return a.width === b.width && a.nonZero === b.nonZero && a.sum === b.sum;
  }

  function isCJKChar(ch) {
    var code = ch.charCodeAt(0);
    return (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef)
    );
  }

  function isLatinFallbackTestNeeded(ch) {
    var code = ch.charCodeAt(0);
    return code > 127;
  }

  /**
   * 检测某个字体渲染 previewText 时缺失的字符数组（已去重）
   */
  function getMissingChars(fontObj, previewText) {
    if (!previewText || !fontObj) return [];

    var missing = [];
    var seen = new Set();

    for (var i = 0; i < previewText.length; i++) {
      var ch = previewText[i];
      if (ch === ' ' || ch === '\t' || ch === '\n' || seen.has(ch)) continue;
      seen.add(ch);

      // 快速通道：已知不含 CJK 的纯西文字体，遇到中日韩汉字直接判定缺字
      if (fontObj.hasCJK === false && isCJKChar(ch)) {
        missing.push(ch);
        continue;
      }

      if (!isLatinFallbackTestNeeded(ch)) continue;

      var cacheKey = fontObj.id + '|' + ch;
      if (glyphCache.has(cacheKey)) {
        if (glyphCache.get(cacheKey)) {
          missing.push(ch);
        }
        continue;
      }

      // 通过对比「目标字体 + monospace」与「纯 monospace / sans-serif」渲染特征判断是否发生了系统回退
      var baseMono = baselineCache.get('mono|' + ch);
      if (!baseMono) {
        baseMono = getCharSignature(ch, 'monospace');
        baselineCache.set('mono|' + ch, baseMono);
      }
      var baseSans = baselineCache.get('sans|' + ch);
      if (!baseSans) {
        baseSans = getCharSignature(ch, 'sans-serif');
        baselineCache.set('sans|' + ch, baseSans);
      }

      var primaryName = "'" + fontObj.familyName.replace(/'/g, "\\'") + "'";
      var testMono = getCharSignature(ch, primaryName + ', monospace');
      var testSans = getCharSignature(ch, primaryName + ', sans-serif');

      // 如果分别回退到 monospace 和 sans-serif 都与纯回退完全一致，说明该字体本身不含该字形
      var isMissing = isSameSignature(testMono, baseMono) && isSameSignature(testSans, baseSans);
      glyphCache.set(cacheKey, isMissing);
      if (isMissing) {
        missing.push(ch);
      }
    }

    return missing;
  }

  // 常见英文/PostScript 字族名到中文别称与拼音首字母映射（适配 AE 宿主仅返回英文 familyName 的场景）
  var FAMILY_ALIAS_MAP = [
    ['pingfang', '苹方 pf pfg'],
    ['songti', '宋体 st'],
    ['heiti', '黑体 ht'],
    ['kaiti', '楷体 kt'],
    ['yuanti', '圆体 yt'],
    ['fangsong', '仿宋 fs'],
    ['baoli', '报隶 bl'],
    ['hannotate', '手札体 szt'],
    ['hanzi', '翩翩体 ppt'],
    ['lantinghei', '兰亭黑 lth'],
    ['weibei', '魏碑 wb'],
    ['xingkai', '行楷 xk'],
    ['yuppy', '雅痞 yp'],
    ['hiragino', '冬青黑体 dqht'],
    ['source han sans', '思源黑体 syht sy'],
    ['source han serif', '思源宋体 syst sy'],
    ['noto sans cjk', '思源黑体 syht sy'],
    ['noto serif cjk', '思源宋体 syst sy'],
    ['microsoft yahei', '微软雅黑 wryh yh'],
    ['microsoft jhenghei', '微软正黑 wrzh'],
    ['simsun', '宋体 st'],
    ['simhei', '黑体 ht'],
    ['smiley sans', '得意黑 dyh'],
    ['lxgw', '霞鹜 xw'],
    ['yozai', '悠哉体 yzt yz'],
    ['zcool', '站酷 zk'],
    ['sarasa', '更纱黑体 gsht gs'],
    ['alibaba', '阿里巴巴普惠体 albb pht']
  ];

  /**
   * 提取驼峰或空格分词首字母（如 "PingFang SC" -> "pfsc", "Noto Sans" -> "ns"）
   */
  function extractCamelAndWordInitials(str) {
    if (!str) return '';
    var tokens = String(str).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s\-_]+/);
    var initials = '';
    for (var i = 0; i < tokens.length; i++) {
      if (tokens[i]) initials += tokens[i].charAt(0).toLowerCase();
    }
    return initials;
  }

  function getFamilyAliasTokens(familyName) {
    var lower = String(familyName || '').toLowerCase();
    var extra = extractCamelAndWordInitials(familyName);
    for (var i = 0; i < FAMILY_ALIAS_MAP.length; i++) {
      if (lower.indexOf(FAMILY_ALIAS_MAP[i][0]) !== -1) {
        extra += ' ' + FAMILY_ALIAS_MAP[i][1];
      }
    }
    return extra;
  }

  /**
   * 提取字符串中汉字对应的拼音首字母串
   */
  function extractPinyinInitials(str) {
    if (!str) return '';
    var out = '';
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (HANZI_PINYIN_INITIALS[ch]) {
        out += HANZI_PINYIN_INITIALS[ch];
      } else if (/[a-zA-Z0-9]/.test(ch)) {
        out += ch.toLowerCase();
      }
    }
    return out;
  }

  /**
   * 多维检索匹配：家族名、中文名、PS 名、标签、拼音首字母、英文名驼峰缩写与中文别名
   */
  function matchesQuery(fontObj, query, userTags) {
    if (!query) return true;
    var q = query.trim().toLowerCase();
    if (!q) return true;

    if (fontObj.familyName && fontObj.familyName.toLowerCase().indexOf(q) !== -1) return true;
    if (fontObj.displayNameCn && fontObj.displayNameCn.toLowerCase().indexOf(q) !== -1) return true;
    if (fontObj.pinyinInitials && fontObj.pinyinInitials.toLowerCase().indexOf(q) !== -1) return true;

    // 检索 PostScript 名称
    if (fontObj.styles) {
      for (var i = 0; i < fontObj.styles.length; i++) {
        var ps = fontObj.styles[i].postScriptName || '';
        if (ps.toLowerCase().indexOf(q) !== -1) return true;
      }
    }

    // 检索关联标签
    var tags = userTags && userTags.length ? userTags : (fontObj.tags || []);
    for (var j = 0; j < tags.length; j++) {
      if (tags[j].toLowerCase().indexOf(q) !== -1) return true;
    }

    // 汉字转首字母动态匹配（适用于读取进来的本机中文字体）
    var dynamicInitials = extractPinyinInitials(fontObj.familyName + ' ' + (fontObj.displayNameCn || ''));
    if (dynamicInitials.indexOf(q) !== -1) return true;

    // 英文家族名驼峰首字母与常见中文字体别名匹配（如 pf -> PingFang SC, st -> Songti SC）
    var aliasTokens = fontObj._aliasTokens;
    if (aliasTokens === undefined) {
      aliasTokens = getFamilyAliasTokens(fontObj.familyName);
      fontObj._aliasTokens = aliasTokens;
    }
    if (aliasTokens && aliasTokens.indexOf(q) !== -1) return true;

    return false;
  }

  function clearCache() {
    glyphCache.clear();
  }

  global.AEGlyphChecker = {
    getMissingChars: getMissingChars,
    matchesQuery: matchesQuery,
    extractPinyinInitials: extractPinyinInitials,
    isCJKChar: isCJKChar,
    clearCache: clearCache
  };
})(window);
