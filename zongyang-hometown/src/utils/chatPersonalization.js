export const DEFAULT_CHAT_STYLE = {
  bubbleColor: '#2d6a4f',
  textColor: '#ffffff',
  borderColor: '#2d6a4f',
  fontFamily: 'system',
  backgroundId: 'river',
};

// 字体分组，方便在个性页里按类别浏览。
export const CHAT_FONT_GROUPS = ['中文', '手写 / 艺术', '西文', '等宽'];

export const CHAT_FONT_OPTIONS = [
  { value: 'system', label: '默认字体', group: '中文', family: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { value: 'microsoft-yahei', label: '微软雅黑', group: '中文', family: '"Microsoft YaHei", "PingFang SC", sans-serif' },
  { value: 'microsoft-yahei-light', label: '微软雅黑 Light', group: '中文', family: '"Microsoft YaHei UI Light", "Microsoft YaHei", sans-serif' },
  { value: 'microsoft-jhenghei', label: '微软正黑体', group: '中文', family: '"Microsoft JhengHei", "Microsoft YaHei", sans-serif' },
  { value: 'pingfang', label: '苹方', group: '中文', family: '"PingFang SC", "PingFang TC", sans-serif' },
  { value: 'hiragino-gb', label: '冬青黑体', group: '中文', family: '"Hiragino Sans GB", "PingFang SC", sans-serif' },
  { value: 'noto-sans-sc', label: '思源黑体', group: '中文', family: '"Noto Sans SC", "Source Han Sans SC", "Source Han Sans CN", sans-serif' },
  { value: 'noto-serif-sc', label: '思源宋体', group: '中文', family: '"Noto Serif SC", "Source Han Serif SC", "Source Han Serif CN", serif' },
  { value: 'sarasa-gothic', label: '更纱黑体', group: '中文', family: '"Sarasa Gothic SC", "Sarasa UI SC", sans-serif' },
  { value: 'simsun', label: '宋体', group: '中文', family: '"SimSun", "Songti SC", serif' },
  { value: 'nsimsum', label: '新宋体', group: '中文', family: '"NSimSun", "SimSun", serif' },
  { value: 'mingliu', label: '细明体', group: '中文', family: '"MingLiU", "PMingLiU", serif' },
  { value: 'simhei', label: '黑体', group: '中文', family: '"SimHei", "Heiti SC", sans-serif' },
  { value: 'kaiti', label: '楷体', group: '中文', family: '"KaiTi", "STKaiti", serif' },
  { value: 'fangsong', label: '仿宋', group: '中文', family: '"FangSong", "STFangsong", serif' },
  { value: 'dengxian', label: '等线', group: '中文', family: '"DengXian", "Microsoft YaHei", sans-serif' },
  { value: 'youyuan', label: '幼圆', group: '中文', family: '"YouYuan", "Microsoft YaHei", sans-serif' },
  { value: 'lisu', label: '隶书', group: '中文', family: '"LiSu", "SimSun", serif' },
  { value: 'stkaiti', label: '华文楷体', group: '中文', family: '"STKaiti", "KaiTi", serif' },
  { value: 'stsong', label: '华文宋体', group: '中文', family: '"STSong", "SimSun", serif' },
  { value: 'stfangsong', label: '华文仿宋', group: '中文', family: '"STFangsong", "FangSong", serif' },
  { value: 'stzhongsong', label: '华文中宋', group: '中文', family: '"STZhongsong", "SimSun", serif' },
  { value: 'stxihei', label: '华文细黑', group: '中文', family: '"STXihei", "Microsoft YaHei", sans-serif' },
  { value: 'stliti', label: '华文隶书', group: '中文', family: '"STLiti", "LiSu", serif' },
  { value: 'dfkai', label: '标楷体', group: '中文', family: '"DFKai-SB", "KaiTi", serif' },
  { value: 'fzkai', label: '方正楷体', group: '中文', family: '"FZKai-Z03", "KaiTi", serif' },
  { value: 'fzhei', label: '方正黑体', group: '中文', family: '"FZHei-B01", "SimHei", sans-serif' },
  { value: 'fzyaoti', label: '方正姚体', group: '中文', family: '"FZYaoti", "Microsoft YaHei", sans-serif' },

  { value: 'stxingkai', label: '华文行楷', group: '手写 / 艺术', family: '"STXingkai", "KaiTi", serif' },
  { value: 'stxinwei', label: '华文新魏', group: '手写 / 艺术', family: '"STXinwei", "STXingkai", cursive' },
  { value: 'stcaiyun', label: '华文彩云', group: '手写 / 艺术', family: '"STCaiyun", "Microsoft YaHei", sans-serif' },
  { value: 'sthupo', label: '华文琥珀', group: '手写 / 艺术', family: '"STHupo", "Microsoft YaHei", sans-serif' },
  { value: 'fzshuti', label: '方正舒体', group: '手写 / 艺术', family: '"FZShuTi", "SimSun", serif' },
  { value: 'lxgw-wenkai', label: '霞鹜文楷', group: '手写 / 艺术', family: '"LXGW WenKai", "LXGW WenKai GB", "KaiTi", serif' },
  { value: 'segoe-script', label: 'Segoe Script', group: '手写 / 艺术', family: '"Segoe Script", "STXingkai", cursive' },
  { value: 'brush-script', label: 'Brush Script MT', group: '手写 / 艺术', family: '"Brush Script MT", "Segoe Script", cursive' },
  { value: 'gabriola', label: 'Gabriola', group: '手写 / 艺术', family: 'Gabriola, "Segoe Script", cursive' },
  { value: 'ink-free', label: 'Ink Free', group: '手写 / 艺术', family: '"Ink Free", "Segoe Script", cursive' },
  { value: 'comic-sans', label: 'Comic Sans MS', group: '手写 / 艺术', family: '"Comic Sans MS", "Microsoft YaHei", cursive' },
  { value: 'papyrus', label: 'Papyrus', group: '手写 / 艺术', family: 'Papyrus, fantasy' },
  { value: 'impact', label: 'Impact', group: '手写 / 艺术', family: 'Impact, Haettenschweiler, sans-serif' },
  { value: 'copperplate', label: 'Copperplate Gothic', group: '手写 / 艺术', family: '"Copperplate Gothic Light", Copperplate, fantasy' },

  { value: 'segoe-ui', label: 'Segoe UI', group: '西文', family: '"Segoe UI", "Microsoft YaHei", sans-serif' },
  { value: 'calibri', label: 'Calibri', group: '西文', family: 'Calibri, "Microsoft YaHei", sans-serif' },
  { value: 'candara', label: 'Candara', group: '西文', family: 'Candara, Calibri, sans-serif' },
  { value: 'corbel', label: 'Corbel', group: '西文', family: 'Corbel, Calibri, sans-serif' },
  { value: 'cambria', label: 'Cambria', group: '西文', family: 'Cambria, Georgia, serif' },
  { value: 'constantia', label: 'Constantia', group: '西文', family: 'Constantia, Georgia, serif' },
  { value: 'arial', label: 'Arial', group: '西文', family: 'Arial, Helvetica, sans-serif' },
  { value: 'helvetica', label: 'Helvetica', group: '西文', family: 'Helvetica, Arial, sans-serif' },
  { value: 'roboto', label: 'Roboto', group: '西文', family: 'Roboto, "Noto Sans SC", sans-serif' },
  { value: 'times-new-roman', label: 'Times New Roman', group: '西文', family: '"Times New Roman", Times, serif' },
  { value: 'georgia', label: 'Georgia', group: '西文', family: 'Georgia, "Times New Roman", serif' },
  { value: 'garamond', label: 'Garamond', group: '西文', family: 'Garamond, Georgia, serif' },
  { value: 'baskerville', label: 'Baskerville', group: '西文', family: 'Baskerville, "Baskerville Old Face", Georgia, serif' },
  { value: 'perpetua', label: 'Perpetua', group: '西文', family: 'Perpetua, Georgia, serif' },
  { value: 'palatino', label: 'Palatino', group: '西文', family: '"Palatino Linotype", Palatino, Georgia, serif' },
  { value: 'book-antiqua', label: 'Book Antiqua', group: '西文', family: '"Book Antiqua", Palatino, serif' },
  { value: 'bookman', label: 'Bookman Old Style', group: '西文', family: '"Bookman Old Style", Georgia, serif' },
  { value: 'rockwell', label: 'Rockwell', group: '西文', family: 'Rockwell, "Courier New", serif' },
  { value: 'verdana', label: 'Verdana', group: '西文', family: 'Verdana, Geneva, sans-serif' },
  { value: 'tahoma', label: 'Tahoma', group: '西文', family: 'Tahoma, Geneva, sans-serif' },
  { value: 'trebuchet', label: 'Trebuchet MS', group: '西文', family: '"Trebuchet MS", Arial, sans-serif' },
  { value: 'lucida-sans', label: 'Lucida Sans', group: '西文', family: '"Lucida Sans Unicode", "Lucida Grande", sans-serif' },
  { value: 'century-gothic', label: 'Century Gothic', group: '西文', family: '"Century Gothic", "Apple Gothic", sans-serif' },
  { value: 'franklin-gothic', label: 'Franklin Gothic', group: '西文', family: '"Franklin Gothic Medium", "Arial Narrow", sans-serif' },
  { value: 'futura', label: 'Futura', group: '西文', family: 'Futura, "Century Gothic", sans-serif' },
  { value: 'optima', label: 'Optima', group: '西文', family: 'Optima, Candara, sans-serif' },

  { value: 'consolas', label: 'Consolas', group: '等宽', family: 'Consolas, "Courier New", monospace' },
  { value: 'cascadia', label: 'Cascadia Code', group: '等宽', family: '"Cascadia Code", "Cascadia Mono", Consolas, monospace' },
  { value: 'jetbrains-mono', label: 'JetBrains Mono', group: '等宽', family: '"JetBrains Mono", Consolas, monospace' },
  { value: 'courier-new', label: 'Courier New', group: '等宽', family: '"Courier New", Courier, monospace' },
  { value: 'menlo', label: 'Menlo', group: '等宽', family: 'Menlo, Monaco, Consolas, monospace' },
  { value: 'monaco', label: 'Monaco', group: '等宽', family: 'Monaco, Menlo, Consolas, monospace' },
];

const GOV = '枞阳县人民政府门户网站';
const COMMONS = '维基共享资源（CC BY-SA 3.0）';
const PRESS = '公开报道图片';
const VIDEO = '公开视频素材截帧';

// 背景板分组：枞阳实景放在最前，是从「自然风景」里挑出来的真实照片。
export const CHAT_BACKGROUND_GROUPS = ['枞阳实景', '水墨底纹', '徽风皖韵'];

export const CHAT_BACKGROUND_OPTIONS = [
  // —— 枞阳实景（图片与「自然风景」页同源，均标注出处）——
  { value: 'zy-fushan-01', label: '浮山远眺', group: '枞阳实景', spot: '浮山风景区', src: '/scenery/fushan-01.jpg', credit: GOV },
  { value: 'zy-fushan-06', label: '浮山一线天', group: '枞阳实景', spot: '浮山风景区', src: '/scenery/fushan-06.jpg', credit: COMMONS },
  { value: 'zy-fushan-05', label: '雪中文昌阁', group: '枞阳实景', spot: '浮山风景区', src: '/scenery/fushan-05.jpg', credit: GOV },
  { value: 'zy-baiyunya-01', label: '白云崖', group: '枞阳实景', spot: '白云崖（七家山）', src: '/scenery/baiyunya-01.jpg', credit: GOV },
  { value: 'zy-baiyunya-02', label: '白云夕照', group: '枞阳实景', spot: '白云崖（七家山）', src: '/scenery/baiyunya-02.jpg', credit: GOV },
  { value: 'zy-daiao-01', label: '岱鳌石林', group: '枞阳实景', spot: '岱鳌山', src: '/scenery/daiao-01.jpg', credit: COMMONS },
  { value: 'zy-daiao-03', label: '岱鳌九峰', group: '枞阳实景', spot: '岱鳌山', src: '/scenery/daiao-03.jpg', credit: COMMONS },
  { value: 'zy-daiao-04', label: '马鞍寨情人峰', group: '枞阳实景', spot: '岱鳌山', src: '/scenery/daiao-04.jpg', credit: COMMONS },
  { value: 'zy-sangong-01', label: '三公山云海', group: '枞阳实景', spot: '三公山', src: '/scenery/sangong-01.jpg', credit: GOV },
  { value: 'zy-sangong-02', label: '三公山日出', group: '枞阳实景', spot: '三公山', src: '/scenery/sangong-02.jpg', credit: GOV },
  { value: 'zy-sangong-03', label: '山脊杜鹃', group: '枞阳实景', spot: '三公山', src: '/scenery/sangong-03.jpg', credit: GOV },
  { value: 'zy-sangong-04', label: '万亩竹海', group: '枞阳实景', spot: '三公山', src: '/scenery/sangong-04.jpg', credit: GOV },
  { value: 'zy-hanwu-01', label: '旗山临江', group: '枞阳实景', spot: '旗山汉武文化生态园', src: '/scenery/hanwu-01.jpg', credit: GOV },
  { value: 'zy-caizi-01', label: '菜子湖候鸟', group: '枞阳实景', spot: '菜子湖湿地', src: '/scenery/caizi-01.jpg', credit: PRESS },
  { value: 'zy-caizi-03', label: '湖畔雁阵', group: '枞阳实景', spot: '菜子湖湿地', src: '/scenery/caizi-03.jpg', credit: PRESS },
  { value: 'zy-baidang-00', label: '白荡湖航拍', group: '枞阳实景', spot: '白荡湖', src: '/scenery/baidang-00.jpg', credit: VIDEO },
  { value: 'zy-baidang-01', label: '白荡春色', group: '枞阳实景', spot: '白荡湖', src: '/scenery/baidang-01.jpg', credit: PRESS },
  { value: 'zy-fengsha-01', label: '枫沙湖', group: '枞阳实景', spot: '枫沙湖', src: '/scenery/fengsha-01.jpg', credit: PRESS },
  { value: 'zy-fengsha-02', label: '枫沙湖排楼村', group: '枞阳实景', spot: '枫沙湖', src: '/scenery/fengsha-02.jpg', credit: PRESS },
  { value: 'zy-chenyao-01', label: '陈瑶渔舟晚照', group: '枞阳实景', spot: '陈瑶湖', src: '/scenery/chenyao-01.jpg', credit: PRESS },
  { value: 'zy-chenyao-02', label: '陈瑶湖圩田', group: '枞阳实景', spot: '陈瑶湖', src: '/scenery/chenyao-02.jpg', credit: PRESS },

  // —— 水墨底纹（站内手绘 SVG）——
  { value: 'river', label: '江水', group: '水墨底纹', src: '/chat-backgrounds/river.svg' },
  { value: 'huizhou', label: '徽派', group: '水墨底纹', src: '/chat-backgrounds/huizhou.svg' },
  { value: 'bamboo', label: '竹影', group: '水墨底纹', src: '/chat-backgrounds/bamboo.svg' },
  { value: 'ink-mountain', label: '水墨山', group: '水墨底纹', src: '/chat-backgrounds/ink-mountain.svg' },
  { value: 'night-lantern', label: '夜灯', group: '水墨底纹', src: '/chat-backgrounds/night-lantern.svg' },
  { value: 'gold-cloud', label: '金云', group: '水墨底纹', src: '/chat-backgrounds/gold-cloud.svg' },
  { value: 'rural-village', label: '田园村落', group: '水墨底纹', src: '/chat-backgrounds/rural-village.svg' },
  { value: 'jiangnan-canal', label: '江南水巷', group: '水墨底纹', src: '/chat-backgrounds/jiangnan-canal.svg' },
  { value: 'lotus-pond', label: '荷塘月色', group: '水墨底纹', src: '/chat-backgrounds/lotus-pond.svg' },
  { value: 'wheat-harvest', label: '秋收麦田', group: '水墨底纹', src: '/chat-backgrounds/wheat-harvest.svg' },
  { value: 'misty-lake', label: '烟雨江湖', group: '水墨底纹', src: '/chat-backgrounds/misty-lake.svg' },
  { value: 'plum-blossom', label: '寒梅傲雪', group: '水墨底纹', src: '/chat-backgrounds/plum-blossom.svg' },

  // —— 徽风皖韵（皖南开放授权照片，非枞阳境内；保留是为了不影响已经选过的用户）——
  { value: 'photo-xidi-05', label: '西递古巷', group: '徽风皖韵', src: '/chat-backgrounds/open/photo-xidi-05.jpg', author: 'Anna Frodesiak', license: 'Public domain', source: 'https://commons.wikimedia.org/wiki/File:Xidi_-_05.JPG' },
  { value: 'photo-hongcun-yuezhao', label: '宏村月沼', group: '徽风皖韵', src: '/chat-backgrounds/open/photo-hongcun-yuezhao.jpg', author: 'HCCB3947', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Yuezhao_Lake,_Hongcun,_Anhui,_China.jpg' },
  { value: 'photo-hongcun-south-lake', label: '宏村南湖', group: '徽风皖韵', src: '/chat-backgrounds/open/photo-hongcun-south-lake.jpg', author: 'EditQ', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:%E5%AE%89%E5%BE%BD%E5%AE%8F%E6%9D%91%E5%8D%97%E6%B9%96.jpg' },
  { value: 'photo-xidi-17', label: '西递粉墙', group: '徽风皖韵', src: '/chat-backgrounds/open/photo-xidi-17.jpg', author: 'EditQ', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Xidi,_Anhui_17.jpg' },
  { value: 'photo-huizhou-vernacular', label: '徽州院落', group: '徽风皖韵', src: '/chat-backgrounds/open/photo-huizhou-vernacular.jpg', author: 'Gary Todd', license: 'CC0', source: 'https://commons.wikimedia.org/wiki/File:Conclusion_to_Huizhou_Vernacular_Architecture_(9979418446).jpg' },
  { value: 'photo-huangling', label: '篁岭徽建', group: '徽风皖韵', src: '/chat-backgrounds/open/photo-huangling.jpg', author: '江上清风1961', license: 'CC BY 3.0', source: 'https://commons.wikimedia.org/wiki/File:%E7%AF%81%E5%B2%AD%E5%BE%BD%E6%B4%BE%E5%BB%BA%E7%AD%91%E9%A3%8E%E5%85%89_-_panoramio_(20).jpg' },
];

export function normalizeChatStyleDraft(style) {
  return {
    ...DEFAULT_CHAT_STYLE,
    ...(style || {}),
  };
}

export function chatFontFamily(fontFamily) {
  return CHAT_FONT_OPTIONS.find((item) => item.value === fontFamily)?.family || CHAT_FONT_OPTIONS[0].family;
}

export function chatBackgroundSrc(backgroundId) {
  return CHAT_BACKGROUND_OPTIONS.find((item) => item.value === backgroundId)?.src || CHAT_BACKGROUND_OPTIONS[0].src;
}

export function chatBackgroundMeta(backgroundId) {
  return CHAT_BACKGROUND_OPTIONS.find((item) => item.value === backgroundId) || CHAT_BACKGROUND_OPTIONS[0];
}

/** 背景板的出处文字：枞阳实景用 credit，开放授权照片用「作者 · 许可」。 */
export function chatBackgroundCredit(background) {
  if (!background) return '';
  if (background.credit) return background.credit;
  if (background.author) return `${background.author} · ${background.license || ''}`.trim();
  return '';
}

// 字体列表里绝大多数是系统字体，装没装因人而异。用 canvas 量一下宽度，
// 就能知道当前设备到底有没有这个字体，避免用户选了一个看不出变化的字。
const GENERIC_FALLBACKS = ['monospace', 'sans-serif', 'serif'];
const FONT_PROBE_TEXT = '枞阳山水人文ABCabc0123';
const fontAvailabilityCache = new Map();
let probeContext = null;

function primaryFontName(family) {
  return String(family || '').split(',')[0].trim().replace(/^["']|["']$/g, '');
}

function probeWidth(fontStack) {
  if (!probeContext) probeContext = document.createElement('canvas').getContext('2d');
  probeContext.font = `48px ${fontStack}`;
  return probeContext.measureText(FONT_PROBE_TEXT).width;
}

export function isFontAvailable(family) {
  if (typeof document === 'undefined') return true;

  const name = primaryFontName(family);
  // 通用族名永远可用，没必要探测。
  if (!name || /^(system-ui|-apple-system|sans-serif|serif|monospace|cursive|fantasy)$/i.test(name)) return true;
  if (fontAvailabilityCache.has(name)) return fontAvailabilityCache.get(name);

  let available = false;
  try {
    available = GENERIC_FALLBACKS.some(
      (fallback) => Math.abs(probeWidth(`"${name}", ${fallback}`) - probeWidth(fallback)) > 0.5
    );
  } catch {
    // 取不到 canvas 上下文时就当作可用，不要因此挡住选择。
    available = true;
  }

  fontAvailabilityCache.set(name, available);
  return available;
}
