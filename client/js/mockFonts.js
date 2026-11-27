/**
 * 跨 Mac / Windows 双端兼容的代表性演示字体库（26 组字体家族）
 * 同时覆盖中文标题、衬线、粗黑、等宽、像素、哥特/酸性风格及 AE 26.0 可变字体示例
 */
(function (global) {
  var DEFAULT_TAGS = ['#酸性Y2K', '#粗黑标题', '#赛博像素', '#衬线优雅', '#免费商用'];

  var MOCK_FONTS = [
    {
      id: 'pingfang-sc',
      familyName: 'PingFang SC',
      cssFamily: "'PingFang SC', 'Microsoft YaHei', 'Hiragino Sans GB', sans-serif",
      displayNameCn: '苹方-简 / 微软雅黑',
      pinyinInitials: 'pf pfj wryh',
      hasCJK: true,
      isVariable: false,
      axes: [],
      tags: ['#粗黑标题'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'PingFangSC-Regular' },
        { styleName: 'Medium', weight: 500, italic: false, postScriptName: 'PingFangSC-Medium' },
        { styleName: 'Semibold', weight: 600, italic: false, postScriptName: 'PingFangSC-Semibold' },
        { styleName: 'Light', weight: 300, italic: false, postScriptName: 'PingFangSC-Light' }
      ]
    },
    {
      id: 'syne-y2k',
      familyName: 'Syne',
      cssFamily: "'Syne', 'Arial Black', 'PingFang SC', sans-serif",
      displayNameCn: 'Syne 前卫几何',
      pinyinInitials: 'syne qwjhs',
      hasCJK: false,
      isVariable: true,
      axes: [
        { tag: 'wght', name: 'Weight', min: 400, max: 800, default: 700, step: 10 }
      ],
      tags: ['#酸性Y2K', '#粗黑标题', '#免费商用'],
      styles: [
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'Syne-Bold' },
        { styleName: 'ExtraBold', weight: 800, italic: false, postScriptName: 'Syne-ExtraBold' },
        { styleName: 'SemiBold', weight: 600, italic: false, postScriptName: 'Syne-SemiBold' },
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'Syne-Regular' }
      ]
    },
    {
      id: 'zcool-qingke',
      familyName: 'ZCOOL QingKe HuangYou',
      cssFamily: "'ZCOOL QingKe HuangYou', 'Heiti SC', 'SimHei', sans-serif",
      displayNameCn: '站酷庆科黄油体',
      pinyinInitials: 'zkqkhy zkqkhyt',
      hasCJK: true,
      isVariable: false,
      axes: [],
      tags: ['#酸性Y2K', '#免费商用'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'ZCOOLQingKeHuangYou-Regular' }
      ]
    },
    {
      id: 'chakra-petch',
      familyName: 'Chakra Petch',
      cssFamily: "'Chakra Petch', 'DIN Alternate', 'Arial', sans-serif",
      displayNameCn: 'Chakra 机能切角',
      pinyinInitials: 'cp jnqj',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#酸性Y2K', '#免费商用'],
      styles: [
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'ChakraPetch-Bold' },
        { styleName: 'Bold Italic', weight: 700, italic: true, postScriptName: 'ChakraPetch-BoldItalic' },
        { styleName: 'SemiBold', weight: 600, italic: false, postScriptName: 'ChakraPetch-SemiBold' },
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'ChakraPetch-Regular' }
      ]
    },
    {
      id: 'silkscreen-pixel',
      familyName: 'Silkscreen',
      cssFamily: "'Silkscreen', 'Courier New', monospace",
      displayNameCn: 'Silkscreen 像素点阵',
      pinyinInitials: 'ss xsdz',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#赛博像素', '#酸性Y2K', '#免费商用'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'Silkscreen-Regular' },
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'Silkscreen-Bold' }
      ]
    },
    {
      id: 'unifraktur-gothic',
      familyName: 'UnifrakturMaguntia',
      cssFamily: "'UnifrakturMaguntia', 'Old English Text MT', serif",
      displayNameCn: '暗黑哥特黑体',
      pinyinInitials: 'ahgt gt',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#酸性Y2K', '#衬线优雅', '#免费商用'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'UnifrakturMaguntia-Regular' }
      ]
    },
    {
      id: 'heiti-sc',
      familyName: 'Heiti SC',
      cssFamily: "'Heiti SC', 'SimHei', 'Microsoft YaHei', sans-serif",
      displayNameCn: '黑体-简 / SimHei',
      pinyinInitials: 'ht htj',
      hasCJK: true,
      isVariable: false,
      axes: [],
      tags: ['#粗黑标题'],
      styles: [
        { styleName: 'Medium', weight: 600, italic: false, postScriptName: 'STHeitiSC-Medium' },
        { styleName: 'Light', weight: 300, italic: false, postScriptName: 'STHeitiSC-Light' }
      ]
    },
    {
      id: 'songti-sc',
      familyName: 'Songti SC',
      cssFamily: "'Songti SC', 'SimSun', 'NSimSun', serif",
      displayNameCn: '宋体-简 / SimSun',
      pinyinInitials: 'st stj',
      hasCJK: true,
      isVariable: false,
      axes: [],
      tags: ['#衬线优雅'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'STSongti-SC-Regular' },
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'STSongti-SC-Bold' },
        { styleName: 'Black', weight: 900, italic: false, postScriptName: 'STSongti-SC-Black' },
        { styleName: 'Light', weight: 300, italic: false, postScriptName: 'STSongti-SC-Light' }
      ]
    },
    {
      id: 'kaiti-sc',
      familyName: 'Kaiti SC',
      cssFamily: "'Kaiti SC', 'KaiTi', 'STKaiti', serif",
      displayNameCn: '楷体-简 / KaiTi',
      pinyinInitials: 'kt ktj',
      hasCJK: true,
      isVariable: false,
      axes: [],
      tags: ['#衬线优雅'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'STKaitiSC-Regular' },
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'STKaitiSC-Bold' },
        { styleName: 'Black', weight: 900, italic: false, postScriptName: 'STKaitiSC-Black' }
      ]
    },
    {
      id: 'yuanti-sc',
      familyName: 'Yuanti SC',
      cssFamily: "'Yuanti SC', 'YouYuan', 'Arial Rounded MT Bold', sans-serif",
      displayNameCn: '圆体-简 / 幼圆',
      pinyinInitials: 'yt ytj yy',
      hasCJK: true,
      isVariable: false,
      axes: [],
      tags: [],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'STYuanti-SC-Regular' },
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'STYuanti-SC-Bold' },
        { styleName: 'Light', weight: 300, italic: false, postScriptName: 'STYuanti-SC-Light' }
      ]
    },
    {
      id: 'xingkai-sc',
      familyName: 'Xingkai SC',
      cssFamily: "'Xingkai SC', 'STXingkai', 'Kaiti SC', serif",
      displayNameCn: '行楷-简 / 华文行楷',
      pinyinInitials: 'xk xkj hwxk',
      hasCJK: true,
      isVariable: false,
      axes: [],
      tags: ['#酸性Y2K'],
      styles: [
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'STXingkaiSC-Bold' },
        { styleName: 'Light', weight: 300, italic: false, postScriptName: 'STXingkaiSC-Light' }
      ]
    },
    {
      id: 'baoli-sc',
      familyName: 'Baoli SC',
      cssFamily: "'Baoli SC', 'LiSu', 'Songti SC', serif",
      displayNameCn: '报隶-简 / 隶书',
      pinyinInitials: 'bl blj ls',
      hasCJK: true,
      isVariable: false,
      axes: [],
      tags: ['#衬线优雅'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'STBaoliSC-Regular' }
      ]
    },
    {
      id: 'lantinghei-sc',
      familyName: 'Lantinghei SC',
      cssFamily: "'Lantinghei SC', 'Microsoft YaHei', sans-serif",
      displayNameCn: '兰亭黑-简',
      pinyinInitials: 'lth lthj',
      hasCJK: true,
      isVariable: false,
      axes: [],
      tags: ['#粗黑标题'],
      styles: [
        { styleName: 'Extralight', weight: 200, italic: false, postScriptName: 'FZLTXHK--GBK1-0' },
        { styleName: 'Demibold', weight: 600, italic: false, postScriptName: 'FZLTZHK--GBK1-0' },
        { styleName: 'Heavy', weight: 900, italic: false, postScriptName: 'FZLTTHK--GBK1-0' }
      ]
    },
    {
      id: 'din-condensed',
      familyName: 'DIN Condensed',
      cssFamily: "'DIN Condensed', 'Bahnschrift', 'Arial Narrow', sans-serif",
      displayNameCn: 'DIN 窄高机能体',
      pinyinInitials: 'din zgjn',
      hasCJK: false,
      isVariable: true,
      axes: [
        { tag: 'wght', name: 'Weight', min: 300, max: 900, default: 700, step: 25 },
        { tag: 'wdth', name: 'Width', min: 75, max: 125, default: 85, step: 5 }
      ],
      tags: ['#粗黑标题', '#酸性Y2K'],
      styles: [
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'DINCondensed-Bold' }
      ]
    },
    {
      id: 'din-alternate',
      familyName: 'DIN Alternate',
      cssFamily: "'DIN Alternate', 'Bahnschrift', 'Helvetica Neue', sans-serif",
      displayNameCn: 'DIN 工业无衬线',
      pinyinInitials: 'din gy',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#粗黑标题'],
      styles: [
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'DINAlternate-Bold' }
      ]
    },
    {
      id: 'impact',
      familyName: 'Impact',
      cssFamily: "'Impact', 'Arial Black', sans-serif",
      displayNameCn: 'Impact 压缩重黑',
      pinyinInitials: 'imp yszh',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#粗黑标题', '#酸性Y2K'],
      styles: [
        { styleName: 'Regular', weight: 700, italic: false, postScriptName: 'Impact' }
      ]
    },
    {
      id: 'arial-black',
      familyName: 'Arial Black',
      cssFamily: "'Arial Black', 'Impact', sans-serif",
      displayNameCn: 'Arial 重黑',
      pinyinInitials: 'ab zh',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#粗黑标题'],
      styles: [
        { styleName: 'Regular', weight: 900, italic: false, postScriptName: 'Arial-Black' }
      ]
    },
    {
      id: 'bodoni-72',
      familyName: 'Bodoni 72',
      cssFamily: "'Bodoni 72', 'Bodoni MT', 'Didot', serif",
      displayNameCn: 'Bodoni 72 锐利衬线',
      pinyinInitials: 'bdn rlcx',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#衬线优雅', '#酸性Y2K'],
      styles: [
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'BodoniSvtyTwoITCTT-Bold' },
        { styleName: 'Book', weight: 400, italic: false, postScriptName: 'BodoniSvtyTwoITCTT-Book' },
        { styleName: 'Book Italic', weight: 400, italic: true, postScriptName: 'BodoniSvtyTwoITCTT-BookIta' }
      ]
    },
    {
      id: 'didot',
      familyName: 'Didot',
      cssFamily: "'Didot', 'Bodoni MT', 'Times New Roman', serif",
      displayNameCn: 'Didot 时尚高对比衬线',
      pinyinInitials: 'dd ssgdb',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#衬线优雅'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'Didot' },
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'Didot-Bold' },
        { styleName: 'Italic', weight: 400, italic: true, postScriptName: 'Didot-Italic' }
      ]
    },
    {
      id: 'copperplate',
      familyName: 'Copperplate',
      cssFamily: "'Copperplate', 'Copperplate Gothic Bold', serif",
      displayNameCn: 'Copperplate 金属铭牌',
      pinyinInitials: 'cp jsmp',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#酸性Y2K', '#衬线优雅'],
      styles: [
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'Copperplate-Bold' },
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'Copperplate' },
        { styleName: 'Light', weight: 300, italic: false, postScriptName: 'Copperplate-Light' }
      ]
    },
    {
      id: 'futura',
      familyName: 'Futura',
      cssFamily: "'Futura', 'Century Gothic', 'Trebuchet MS', sans-serif",
      displayNameCn: 'Futura 现代几何',
      pinyinInitials: 'ft xdjh',
      hasCJK: false,
      isVariable: true,
      axes: [
        { tag: 'wght', name: 'Weight', min: 300, max: 800, default: 500, step: 50 },
        { tag: 'slnt', name: 'Slant', min: -12, max: 0, default: 0, step: 1 }
      ],
      tags: ['#粗黑标题'],
      styles: [
        { styleName: 'Medium', weight: 500, italic: false, postScriptName: 'Futura-Medium' },
        { styleName: 'Condensed ExtraBold', weight: 800, italic: false, postScriptName: 'Futura-CondensedExtraBold' },
        { styleName: 'Medium Italic', weight: 500, italic: true, postScriptName: 'Futura-MediumItalic' }
      ]
    },
    {
      id: 'helvetica-neue',
      familyName: 'Helvetica Neue',
      cssFamily: "'Helvetica Neue', 'Arial', 'PingFang SC', sans-serif",
      displayNameCn: 'Helvetica Neue 瑞士经典',
      pinyinInitials: 'hn rsjd',
      hasCJK: false,
      isVariable: true,
      axes: [
        { tag: 'wght', name: 'Weight', min: 100, max: 900, default: 500, step: 50 },
        { tag: 'wdth', name: 'Width', min: 75, max: 115, default: 100, step: 5 }
      ],
      tags: ['#粗黑标题'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'HelveticaNeue' },
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'HelveticaNeue-Bold' },
        { styleName: 'Condensed Black', weight: 900, italic: false, postScriptName: 'HelveticaNeue-CondensedBlack' },
        { styleName: 'Thin', weight: 200, italic: false, postScriptName: 'HelveticaNeue-Thin' }
      ]
    },
    {
      id: 'american-typewriter',
      familyName: 'American Typewriter',
      cssFamily: "'American Typewriter', 'Courier New', monospace",
      displayNameCn: '美式复古打字机',
      pinyinInitials: 'msfgdzj dzj',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#赛博像素'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'AmericanTypewriter' },
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'AmericanTypewriter-Bold' },
        { styleName: 'Condensed', weight: 400, italic: false, postScriptName: 'AmericanTypewriter-Condensed' }
      ]
    },
    {
      id: 'courier-new',
      familyName: 'Courier New',
      cssFamily: "'Courier New', 'Consolas', monospace",
      displayNameCn: 'Courier 机能等宽',
      pinyinInitials: 'cn jndk dk',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#赛博像素', '#免费商用'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'CourierNewPSMT' },
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'CourierNewPS-BoldMT' },
        { styleName: 'Italic', weight: 400, italic: true, postScriptName: 'CourierNewPS-ItalicMT' }
      ]
    },
    {
      id: 'brush-script',
      familyName: 'Brush Script MT',
      cssFamily: "'Brush Script MT', 'Snell Roundhand', cursive",
      displayNameCn: '手写刷笔斜体',
      pinyinInitials: 'sxsbxt sb',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#酸性Y2K'],
      styles: [
        { styleName: 'Italic', weight: 400, italic: true, postScriptName: 'BrushScriptMT' }
      ]
    },
    {
      id: 'georgia',
      familyName: 'Georgia',
      cssFamily: "'Georgia', 'Times New Roman', serif",
      displayNameCn: 'Georgia 经典衬线',
      pinyinInitials: 'gg jdcx',
      hasCJK: false,
      isVariable: false,
      axes: [],
      tags: ['#衬线优雅', '#免费商用'],
      styles: [
        { styleName: 'Regular', weight: 400, italic: false, postScriptName: 'Georgia' },
        { styleName: 'Bold', weight: 700, italic: false, postScriptName: 'Georgia-Bold' },
        { styleName: 'Italic', weight: 400, italic: true, postScriptName: 'Georgia-Italic' }
      ]
    }
  ];

  global.AEFontData = {
    DEFAULT_TAGS: DEFAULT_TAGS,
    MOCK_FONTS: MOCK_FONTS
  };
})(window);
