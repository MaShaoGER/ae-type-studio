/*
 * Type Studio · AE 2026 (v26.0 / 24.0+) ExtendScript 宿主脚本
 * 严格遵循 ES3 语法，Mac + Windows 双端兼容
 */

var AEFontHost = (function () {
  function pad4Hex(num) {
    var s = num.toString(16);
    while (s.length < 4) {
      s = "0" + s;
    }
    return s;
  }

  function escapeJsonString(str) {
    var out = '"';
    var i, ch, code;
    for (i = 0; i < str.length; i++) {
      ch = str.charAt(i);
      code = str.charCodeAt(i);
      if (ch === '"') {
        out += '\\"';
      } else if (ch === "\\") {
        out += "\\\\";
      } else if (ch === "\b") {
        out += "\\b";
      } else if (ch === "\f") {
        out += "\\f";
      } else if (ch === "\n") {
        out += "\\n";
      } else if (ch === "\r") {
        out += "\\r";
      } else if (ch === "\t") {
        out += "\\t";
      } else if (code < 32) {
        out += "\\u" + pad4Hex(code);
      } else {
        out += ch;
      }
    }
    return out + '"';
  }

  function jsonStringify(val) {
    var t, i, parts, k;
    if (val === null || val === undefined) {
      return "null";
    }
    t = typeof val;
    if (t === "number") {
      return isFinite(val) ? String(val) : "null";
    }
    if (t === "boolean") {
      return val ? "true" : "false";
    }
    if (t === "string") {
      return escapeJsonString(val);
    }
    if (val instanceof Array) {
      parts = [];
      for (i = 0; i < val.length; i++) {
        parts.push(jsonStringify(val[i]));
      }
      return "[" + parts.join(",") + "]";
    }
    if (t === "object") {
      parts = [];
      for (k in val) {
        if (val.hasOwnProperty(k) && typeof val[k] !== "function" && val[k] !== undefined) {
          parts.push(escapeJsonString(String(k)) + ":" + jsonStringify(val[k]));
        }
      }
      return "{" + parts.join(",") + "}";
    }
    return "null";
  }

  function safeProp(obj, key, fallback) {
    try {
      var v = obj[key];
      if (v === undefined || v === null) {
        return fallback;
      }
      return v;
    } catch (e) {
      return fallback;
    }
  }

  function arrayIndexOf(arr, item) {
    var i;
    if (!arr) return -1;
    for (i = 0; i < arr.length; i++) {
      if (arr[i] === item) return i;
    }
    return -1;
  }

  function toStringArray(listObj) {
    var out = [];
    var i;
    if (!listObj) return out;
    try {
      for (i = 0; i < listObj.length; i++) {
        if (listObj[i] !== undefined && listObj[i] !== null) {
          out.push(String(listObj[i]));
        }
      }
    } catch (e) {}
    return out;
  }

  function isCjkScriptValue(val) {
    var num;
    if (typeof val === "number") {
      if (typeof CTScript !== "undefined") {
        if (val === CTScript.CT_SIMPLIFIEDCHINESE_SCRIPT ||
            val === CTScript.CT_TRADITIONALCHINESE_SCRIPT ||
            val === CTScript.CT_JAPANESE_SCRIPT ||
            val === CTScript.CT_KOREAN_SCRIPT ||
            val === CTScript.CT_OLDHANGUL_SCRIPT) {
          return true;
        }
      }
      // AE 24+/26.0 CTScript numeric enum fallback (SC=12237, TC=12214, JP=12213, KR=12215, OldHangul=12284)
      if (val === 12237 || val === 12214 || val === 12213 || val === 12215 || val === 12284) {
        return true;
      }
      return false;
    }
    num = Number(val);
    if (!isNaN(num) && (num === 12237 || num === 12214 || num === 12213 || num === 12215 || num === 12284)) {
      return true;
    }
    return /CJK|Han|Hant|Hans|Chinese|Japanese|Korean|Kana|Hangul|CT_SIMPLIFIEDCHINESE|CT_TRADITIONALCHINESE|CT_CHINESE|CT_JAPANESE|CT_KOREAN/i.test(String(val));
  }

  function detectCjkFont(fo, familyName, fullName, postScriptName) {
    var scripts, i, combo;
    scripts = safeProp(fo, "writingScripts", null);
    if (scripts) {
      try {
        if (scripts instanceof Array || typeof scripts.length === "number") {
          for (i = 0; i < scripts.length; i++) {
            if (isCjkScriptValue(scripts[i])) {
              return true;
            }
          }
        } else if (isCjkScriptValue(scripts)) {
          return true;
        }
      } catch (e) {}
    }
    combo = String(familyName || "") + " " + String(fullName || "") + " " + String(postScriptName || "");
    if (/[\u4e00-\u9fff]|SC|TC|GB|Hei|Song|Kai|Fang|Yuan|Ming|YaHei|SimSun|SimHei|PingFang|SourceHan|Source Han|Noto.*CJK|Hiragino|Meiryo|YuGothic|Malgun/i.test(combo)) {
      return true;
    }
    return false;
  }

  function extractLocationPath(fo) {
    var loc = safeProp(fo, "location", null);
    if (!loc) return "";
    try {
      if (typeof loc === "object" && loc.fsName) {
        return String(loc.fsName);
      }
      return String(loc);
    } catch (e) {
      return "";
    }
  }

  function extractDesignAxes(fo) {
    var raw = safeProp(fo, "designAxesData", null);
    var out = [];
    var i, ax, minV, maxV, defV, nameV, tagV;
    if (!raw || !raw.length) return out;
    try {
      for (i = 0; i < raw.length; i++) {
        ax = raw[i];
        if (!ax) continue;
        tagV = String(safeProp(ax, "tag", ""));
        if (!tagV) continue;
        nameV = String(safeProp(ax, "name", tagV));
        minV = safeProp(ax, "minValue", safeProp(ax, "min", 0));
        maxV = safeProp(ax, "maxValue", safeProp(ax, "max", 1000));
        defV = safeProp(ax, "defaultValue", safeProp(ax, "default", minV));
        out.push({
          tag: tagV,
          name: nameV,
          min: Number(minV),
          max: Number(maxV),
          def: Number(defV)
        });
      }
    } catch (e) {}
    return out;
  }

  function inferWeightFromStyle(styleName) {
    var s = String(styleName || "").toLowerCase();
    if (s.indexOf("thin") !== -1 || s.indexOf("hairline") !== -1) return 100;
    if (s.indexOf("extralight") !== -1 || s.indexOf("ultralight") !== -1) return 200;
    if (s.indexOf("light") !== -1) return 300;
    if (s.indexOf("medium") !== -1) return 500;
    if (s.indexOf("semibold") !== -1 || s.indexOf("demibold") !== -1) return 600;
    if (s.indexOf("extrabold") !== -1 || s.indexOf("ultrabold") !== -1) return 800;
    if (s.indexOf("black") !== -1 || s.indexOf("heavy") !== -1) return 900;
    if (s.indexOf("bold") !== -1) return 700;
    return 400;
  }

  function isItalicStyle(styleName) {
    return /italic|oblique/i.test(String(styleName || ""));
  }

  function getSelectedTextLayers(comp) {
    var layers = [];
    var i, lyr;
    if (!comp || !(comp instanceof CompItem)) return layers;
    for (i = 0; i < comp.selectedLayers.length; i++) {
      lyr = comp.selectedLayers[i];
      try {
        if (lyr && lyr.property("ADBE Text Properties")) {
          layers.push(lyr);
        }
      } catch (e) {}
    }
    return layers;
  }

  function cleanSingleLineText(str) {
    var s = String(str || "");
    s = s.replace(/\r\n|\r|\n|\u0003/g, " ");
    s = s.replace(/^\s+|\s+$/g, "");
    if (s.length > 120) {
      s = s.substring(0, 120);
    }
    return s;
  }

  function getAllFonts() {
    var allFonts, favs, mru, familiesOut, i, j, group, fo;
    var famName, styleName, psName, fullName, locPath, isAdobe, isCjk, axes;
    var famMap = {};
    var famOrder = [];
    var entry, styleExists, k;

    if (typeof app === "undefined" || !app.fonts || !app.fonts.allFonts) {
      return jsonStringify({
        ok: false,
        error: "需要 After Effects 24.0 / 2026 (26.0) 及以上版本"
      });
    }

    try {
      allFonts = app.fonts.allFonts;
      favs = toStringArray(safeProp(app.fonts, "favoriteFontFamilyList", []));
      mru = toStringArray(safeProp(app.fonts, "mruFontFamilyList", []));

      for (i = 0; i < allFonts.length; i++) {
        group = allFonts[i];
        if (!group) continue;
        if (!(group instanceof Array)) {
          group = [group];
        }
        for (j = 0; j < group.length; j++) {
          fo = group[j];
          if (!fo) continue;
          if (safeProp(fo, "isSubstitute", false) === true) continue;

          famName = String(safeProp(fo, "familyName", ""));
          psName = String(safeProp(fo, "postScriptName", ""));
          styleName = String(safeProp(fo, "styleName", "Regular")) || "Regular";
          fullName = String(safeProp(fo, "fullName", famName));
          if (!famName && !psName) continue;
          if (!famName) famName = psName;
          if (!psName) psName = famName;

          locPath = extractLocationPath(fo);
          isAdobe = safeProp(fo, "isFromAdobeFonts", false) === true;
          isCjk = detectCjkFont(fo, famName, fullName, psName);
          axes = extractDesignAxes(fo);

          if (!famMap.hasOwnProperty(famName)) {
            famMap[famName] = {
              familyName: famName,
              hasCJK: isCjk,
              isVariable: axes.length > 0,
              axes: axes,
              isFromAdobeFonts: isAdobe,
              styles: []
            };
            famOrder.push(famName);
          }

          entry = famMap[famName];
          if (isCjk) entry.hasCJK = true;
          if (axes.length > 0 && entry.axes.length === 0) {
            entry.isVariable = true;
            entry.axes = axes;
          }

          styleExists = false;
          for (k = 0; k < entry.styles.length; k++) {
            if (entry.styles[k].postScriptName === psName) {
              styleExists = true;
              break;
            }
          }
          if (!styleExists) {
            entry.styles.push({
              styleName: styleName,
              postScriptName: psName,
              fullName: fullName,
              weight: inferWeightFromStyle(styleName),
              italic: isItalicStyle(styleName),
              location: locPath
            });
          }
        }
      }

      familiesOut = [];
      for (i = 0; i < famOrder.length; i++) {
        familiesOut.push(famMap[famOrder[i]]);
      }

      return jsonStringify({
        ok: true,
        aeVersion: String(app.version),
        os: String($.os),
        families: familiesOut,
        favorites: favs,
        mru: mru
      });
    } catch (e) {
      return jsonStringify({
        ok: false,
        error: "读取 AE 字体失败: " + String(e)
      });
    }
  }

  function getSelectedTextInfo() {
    var comp, textLayers, firstLayer, textProps, docProp, textDoc;
    var fontObj, psName, famName, styleName, previewStr;
    try {
      comp = app.project ? app.project.activeItem : null;
      if (!comp || !(comp instanceof CompItem)) {
        return jsonStringify({
          ok: true,
          hasComp: false,
          compName: "",
          selectedCount: 0,
          layerName: "",
          text: "",
          postScriptName: "",
          familyName: "",
          styleName: ""
        });
      }

      textLayers = getSelectedTextLayers(comp);
      if (textLayers.length === 0) {
        return jsonStringify({
          ok: true,
          hasComp: true,
          compName: String(comp.name),
          selectedCount: 0,
          layerName: "",
          text: "",
          postScriptName: "",
          familyName: "",
          styleName: ""
        });
      }

      firstLayer = textLayers[0];
      textProps = firstLayer.property("ADBE Text Properties");
      docProp = textProps.property("ADBE Text Document");
      textDoc = docProp.value;

      previewStr = cleanSingleLineText(safeProp(textDoc, "text", ""));
      psName = String(safeProp(textDoc, "font", ""));
      fontObj = safeProp(textDoc, "fontObject", null);
      famName = fontObj ? String(safeProp(fontObj, "familyName", "")) : "";
      styleName = fontObj ? String(safeProp(fontObj, "styleName", "")) : "";

      return jsonStringify({
        ok: true,
        hasComp: true,
        compName: String(comp.name),
        selectedCount: textLayers.length,
        layerName: String(firstLayer.name),
        text: previewStr,
        postScriptName: psName,
        familyName: famName,
        styleName: styleName
      });
    } catch (e) {
      return jsonStringify({
        ok: false,
        error: "获取选中文字图层失败: " + String(e)
      });
    }
  }

  function findOrCreateVfAnimator(textProps) {
    var animators = textProps.property("ADBE Text Animators");
    var i, anim;
    if (!animators) return null;
    for (i = 1; i <= animators.numProperties; i++) {
      anim = animators.property(i);
      if (anim && anim.name === "TypeStudio VF Axes") {
        return anim;
      }
    }
    anim = animators.addProperty("ADBE Text Animator");
    anim.name = "TypeStudio VF Axes";
    return anim;
  }

  function findAxisPropInAnimator(animProps, tag) {
    var i, p, matchName, pName, lowerName;
    var axisHints = {
      wght: "weight",
      wdth: "width",
      slnt: "slant",
      ital: "italic",
      opsz: "optical"
    };
    var hint = axisHints[tag] || "";
    for (i = 1; i <= animProps.numProperties; i++) {
      p = animProps.property(i);
      if (!p) continue;
      matchName = String(safeProp(p, "matchName", ""));
      pName = String(safeProp(p, "name", ""));
      if (!pName) continue;
      if (matchName.indexOf(tag) !== -1 || pName === tag) {
        return p;
      }
      if (hint && matchName.indexOf("ADBE Text VF Axis") === 0) {
        lowerName = pName.toLowerCase();
        if (lowerName.indexOf(hint) !== -1) {
          return p;
        }
      }
    }
    return null;
  }

  function applyAxesSpecToLayer(textProps, comp, axesSpec) {
    var pairs, i, colonIdx, tag, valNum, anim, animProps, axisProp;
    if (!axesSpec) return;
    pairs = axesSpec.split(",");
    if (!pairs || !pairs.length) return;

    anim = findOrCreateVfAnimator(textProps);
    if (!anim) return;
    animProps = anim.property("ADBE Text Animator Properties");
    if (!animProps) return;

    for (i = 0; i < pairs.length; i++) {
      if (!pairs[i]) continue;
      colonIdx = pairs[i].indexOf(":");
      if (colonIdx <= 0) continue;
      tag = pairs[i].substring(0, colonIdx);
      valNum = parseFloat(pairs[i].substring(colonIdx + 1));
      if (isNaN(valNum)) continue;

      axisProp = findAxisPropInAnimator(animProps, tag);
      if (!axisProp) {
        try {
          axisProp = animProps.addVariableFontAxis(tag);
        } catch (e) {
          axisProp = null;
        }
      }
      if (axisProp) {
        try {
          if (axisProp.numKeys > 0) {
            axisProp.setValueAtTime(comp.time, valNum);
          } else {
            axisProp.setValue(valNum);
          }
        } catch (e2) {}
      }
    }
  }

  function applyFont(encodedPayload) {
    var raw, lines, psName, isPreviewOnly, axesSpec;
    var comp, textLayers, i, lyr, textProps, docProp, textDoc, appliedCount;

    try {
      raw = decodeURIComponent(encodedPayload || "");
      lines = raw.split("\n");
      psName = lines.length > 0 ? lines[0] : "";
      isPreviewOnly = lines.length > 1 && lines[1] === "1";
      axesSpec = lines.length > 2 ? lines[2] : "";

      if (!psName) {
        return jsonStringify({
          ok: false,
          error: "缺少目标字体的 PostScript 名称"
        });
      }

      comp = app.project ? app.project.activeItem : null;
      textLayers = getSelectedTextLayers(comp);
      if (!comp || !(comp instanceof CompItem) || textLayers.length === 0) {
        return jsonStringify({
          ok: false,
          code: "NO_SELECTION",
          error: "请先在 AE 合成中选中至少一个文字图层"
        });
      }

      appliedCount = 0;
      if (!isPreviewOnly) {
        app.beginUndoGroup("Type Studio 应用字体: " + psName);
      }
      try {
        for (i = 0; i < textLayers.length; i++) {
          lyr = textLayers[i];
          textProps = lyr.property("ADBE Text Properties");
          docProp = textProps.property("ADBE Text Document");
          textDoc = docProp.value;
          textDoc.font = psName;
          if (docProp.numKeys > 0) {
            docProp.setValueAtTime(comp.time, textDoc);
          } else {
            docProp.setValue(textDoc);
          }
          if (axesSpec) {
            applyAxesSpecToLayer(textProps, comp, axesSpec);
          }
          appliedCount++;
        }
      } finally {
        if (!isPreviewOnly) {
          app.endUndoGroup();
        }
      }

      return jsonStringify({
        ok: true,
        appliedCount: appliedCount,
        postScriptName: psName,
        layerName: String(textLayers[0].name),
        isPreviewOnly: isPreviewOnly
      });
    } catch (e) {
      return jsonStringify({
        ok: false,
        error: "应用字体失败: " + String(e)
      });
    }
  }

  function syncFavoriteFamily(encodedArgs) {
    var raw, lines, famName, shouldAdd, curList, nextList, i, idx;
    try {
      raw = decodeURIComponent(encodedArgs || "");
      lines = raw.split("\n");
      famName = lines.length > 0 ? lines[0] : "";
      shouldAdd = lines.length > 1 && lines[1] === "1";

      if (!famName || !app.fonts) {
        return jsonStringify({ ok: false, error: "参数无效" });
      }

      curList = toStringArray(safeProp(app.fonts, "favoriteFontFamilyList", []));
      idx = arrayIndexOf(curList, famName);

      if (shouldAdd && idx === -1) {
        curList.push(famName);
        app.fonts.favoriteFontFamilyList = curList;
      } else if (!shouldAdd && idx !== -1) {
        nextList = [];
        for (i = 0; i < curList.length; i++) {
          if (curList[i] !== famName) {
            nextList.push(curList[i]);
          }
        }
        app.fonts.favoriteFontFamilyList = nextList;
      }

      return jsonStringify({
        ok: true,
        familyName: famName,
        isFavorite: shouldAdd
      });
    } catch (e) {
      return jsonStringify({
        ok: false,
        error: "同步 AE 收藏失败: " + String(e)
      });
    }
  }

  return {
    getAllFonts: getAllFonts,
    getSelectedTextInfo: getSelectedTextInfo,
    applyFont: applyFont,
    syncFavoriteFamily: syncFavoriteFamily
  };
})();
