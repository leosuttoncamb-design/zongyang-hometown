/**
 * 枞阳物产与美食
 * ============================================
 * 乡镇风物直接取自 townData 的 deepInfo.food，此处只补充"县域名产"与分类索引。
 * 资料来源：枞阳县人民政府门户网站、博雅地名网《枞阳县特产与美食》。
 */

import { towns, oldEastThreeTowns } from './townData';

/** 县域名产 —— 跨乡镇、代表枞阳的物产 */
export const countySpecialties = [
  {
    id: 'meiya',
    name: '枞阳媒鸭',
    emoji: 'duck',
    tag: '禽畜',
    desc: '枞阳最具标志性的特产之一。体型健壮，肉质紧实鲜美，无论红烧还是炖汤都醇香浓郁；姚岗一带所产的姚岗媒鸭尤为知名。',
  },
  {
    id: 'dazhaxie',
    name: '枞阳大闸蟹',
    emoji: 'crab',
    tag: '水产',
    desc: '菜子湖、白荡湖、陈瑶湖水域广阔水质清澈，所产大闸蟹青背白肚、膏满肉肥。枞阳水域也是"长江三鲜"（鲥鱼、刀鱼、螃蟹）的产地之一。',
  },
  {
    id: 'heizhu',
    name: '枞阳黑猪',
    emoji: 'pork',
    tag: '禽畜',
    desc: '地方优良品种，散养为主，肉质细密、脂香明显，是当地红烧肉与年节腊味的首选。',
  },
  {
    id: 'fenzhengrou',
    name: '枞阳粉蒸肉',
    emoji: 'steamed-pork-rice',
    tag: '菜肴',
    desc: '以本地黑猪五花肉裹上炒香磨碎的米粉上笼慢蒸，米粉吸足肉汁，是枞阳人宴席上的当家菜。',
  },
  {
    id: 'jinzhencai',
    name: '枞阳金针菜',
    emoji: 'daylily',
    tag: '土产',
    desc: '义津、浮山一带的传统产区。采摘后干制，色泽金黄，久煮不烂，炖汤炒食皆宜。',
  },
  {
    id: 'kuqiaomaihu',
    name: '云泉苦荞麦糊',
    emoji: 'buckwheat-porridge',
    tag: '土产',
    desc: '以本地苦荞磨粉冲调，微苦回甘，是丘陵山区流传下来的粗粮吃法。',
  },
  {
    id: 'madajiao',
    name: '会宫马大脚炒饭',
    emoji: 'ma-dajiao-fried-rice',
    tag: '菜肴',
    desc: '相传元末朱元璋兵败浮山退至会宫，夫人马大脚以乡亲们送来的枞阳粳米、咸肉、鸡蛋炒成一大锅，又让士兵到白荡湖砍荷叶当碗盛饭，将士们士气大振——"马大脚炒饭"由此成为会宫的一道名食。',
  },
  {
    id: 'shengfu',
    name: '生腐',
    emoji: 'shengfu-tofu',
    tag: '豆制品',
    heritageId: 'xiangpu-shengfu',
    desc: '"汤沟的豆干，项铺的生腐"。谐音"升""富"，逢年过节、办喜事餐桌上必不可少；可烧可蒸可炖可煎可熏可凉拌，最见枞阳味道。',
  },
];

/** 从 townData 汇总各乡镇风物 */
export function getTownFoods() {
  const all = [...towns, ...oldEastThreeTowns];
  return all
    .map((town) => {
      const items = (town.deepInfo?.food || []).map((entry) => {
        const match = entry.match(/^【(.*?)】(.*)$/s);
        return match
          ? { name: match[1], desc: match[2].trim() }
          : { name: '', desc: entry };
      });
      return {
        townId: town.id,
        townName: town.name,
        currentBelong: town.currentBelong || null,
        items,
      };
    })
    .filter((group) => group.items.length > 0);
}

export const FOOD_STATS = {
  townCount: getTownFoods().length,
  itemCount: getTownFoods().reduce((sum, g) => sum + g.items.length, 0),
  specialtyCount: countySpecialties.length,
};
