import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * 自然风景
 * 图片来源以枞阳县人民政府门户网站、维基共享资源及公开报道为主，
 * 每张图下均标注来源；若涉及版权问题，请联系站主删除（见页脚说明）。
 */

const GOV = '枞阳县人民政府门户网站';
const COMMONS = '维基共享资源（CC BY-SA 3.0）';

const sceneries = [
  {
    id: 'fushan',
    name: '浮山风景区',
    location: '浮山镇',
    kind: 'mountain',
    badges: ['国家4A级景区', '国家地质公园', '国家森林公园'],
    shortDesc:
      '一亿多年前的白垩纪古火山，三十六岩、七十二洞与数百块摩崖石刻并存，素有"中国第一文山"之誉。',
    images: [
      { src: '/scenery/fushan-01.jpg', caption: '山浮水面水浮山——隔水远望浮山', credit: GOV },
      { src: '/scenery/fushan-02.jpg', caption: '枕流岩摩崖石刻："枕流巖""九带遗踪"', credit: GOV },
      { src: '/scenery/fushan-06.jpg', caption: '"一线天"崖壁与明代摩崖题刻', credit: COMMONS },
      { src: '/scenery/fushan-03.jpg', caption: '"浮山胜境"石坊', credit: GOV },
      { src: '/scenery/fushan-04.jpg', caption: '景区内的九曲桥', credit: GOV },
      { src: '/scenery/fushan-05.jpg', caption: '雪中文昌阁', credit: GOV },
    ],
    details: [
      '浮山又名浮渡山，位于枞阳县浮山镇，坐落在白荡湖之滨。它是一座白垩纪早期喷发的古火山，现今的形态是原始火山锥解体塌陷后的结果。浮山火山岩已被《中国地层典》确定为"浮山旋回"火山岩的典型代表，在中国地质学上具有立典意义。今日的浮山风景区囊括浮山、白荡湖、白云岩三大片区，总面积约 76.7 平方公里，其中主景区浮山约 19.1 平方公里，现为国家 AAAA 级旅游景区、国家地质公园、国家森林公园与安徽省风景名胜区。',
      '亿万年的火山活动与后期风化侵蚀，在浮山留下了"三十六岩、七十二洞"的奇观。垂直柱状节理、龟裂纹、碎屑流、气孔、火山弹、火山碴等火山遗迹在此成群出现，保存之完整、类型之齐备，在国内十分罕见。张公岩、会圣岩、枕流岩、金谷岩等岩洞层层相叠，洞中有洞，岩上有岩，行走其间，几步一景。',
      '浮山最耀眼的名片，是崖壁上层层叠叠的摩崖石刻。自唐宋以降，历代文人在此题刻不辍，孟郊、白居易、王安石、欧阳修、黄庭坚、王阳明、方苞、姚鼐等名家皆留有墨迹，篆、隶、楷、行、草诸体俱备，现存石刻数以百计，上起唐宋，下至民国，宛如一座露天的书法博物馆，浮山因此被誉为"中国第一文山"。',
      '浮山也是一座佛教名山。北宋时，远录禅师住持浮山，欧阳修慕名来访，二人以棋局论佛法，留下了"因棋说法"的著名公案，会圣岩前的"因棋说法"遗迹至今尚在。山中会圣寺、金谷寺香火不绝，文昌阁临崖而立，冬日大雪覆檐，别有一番清寂气象。',
      '明末清初的思想家、科学家方以智是枞阳人。明亡之后他削发为僧，法名弘智，晚年归隐浮山，讲学著书，终老于此。浮山之于枞阳，既是地质的奇观，也是这片土地精神世界的一处高地。',
    ],
  },
  {
    id: 'baiyunya',
    name: '白云崖（七家山）',
    location: '白梅乡',
    kind: 'mountain',
    badges: ['浮山风景区三大片区之一', '"小黄山"'],
    shortDesc:
      '距浮山十公里的七家山，八岩三洞十一峰，白云岩内"一滴泉"终年不竭，古称"小黄山""亚浮山"。',
    images: [
      { src: '/scenery/baiyunya-01.jpg', caption: '白云崖崖壁与山下水库', credit: GOV },
      { src: '/scenery/baiyunya-02.jpg', caption: '夕照下的白云崖石壁', credit: GOV },
      { src: '/scenery/baiyunya-03.jpg', caption: '依岩而建的白云岩寺', credit: GOV },
    ],
    details: [
      '七家山又名白云崖，位于枞阳县城东北约 46 公里的白梅乡境内，西距浮山风景名胜区约 10 公里，是浮山风景区三大片区之一。全山周长约 15 公里，有八岩、三洞、十一奇峰、八怪石、二泉、二池等著名景观，一步一景，景随步移，堪与浮山相媲美，故自古便有"小黄山""亚浮山"之称。',
      '白云岩为七家山岩洞之首，岩高约 33.3 米、宽约 50 米、深约 16.3 米，形如巨口张开。细看岩内石纹，西部如片片龙鳞，东部则似虎毛斑斑，天工之妙令人称奇。洞壁隙缝间涌出一泉，泉眼细小，流水如丝，涓涓不断，清冽异常，据载每日流量可供百人饮用。泉源处的石壁上，阴刻着"一滴泉"三个篆体大字。',
      '据《传灯录》记载，宋代高僧守端曾住山白云寺，以七家山西岩为内院，为白云寺所有，"白云"之名由此而来。今日岩下的白云岩寺依崖而建，与天然石壁浑然一体，殿宇临空，香烟袅袅，是枞阳境内颇具规模的佛教遗存。',
      '白云崖还有一件稀世难见的胜景——青鸟。"白云青鸟"曾被列为古桐城八景之一。1963 年，枞阳县人民委员会将白云岩公布为县级重点文物保护单位。',
      '崖下的水库碧波如镜，与赭色的崖壁、苍翠的山林构成极强的色彩对比。清晨或雨后初霁时，白云自谷底冉冉升起，缕缕缠绕于绝壁古树之间，"白云崖"之名，此刻方觉贴切。',
    ],
  },
  {
    id: 'daiao',
    name: '岱鳌山',
    location: '麒麟镇（枞阳、桐城、庐江交界）',
    kind: 'mountain',
    badges: ['"皖中小桂林"', '喀斯特石林'],
    shortDesc:
      '九峰对峙形如巨鳌，石林嶙峋、溶洞遍布，"三鞭子赶不动岱鳌山"的传说流传至今。',
    images: [
      { src: '/scenery/daiao-01.jpg', caption: '夕照中的"石小姐"石林', credit: COMMONS },
      { src: '/scenery/daiao-02.jpg', caption: '主峰龙王顶与顶上的龙王殿', credit: COMMONS },
      { src: '/scenery/daiao-03.jpg', caption: '自庐江乐桥方向远望岱鳌山九峰', credit: COMMONS },
      { src: '/scenery/daiao-04.jpg', caption: '枞阳境内看马鞍寨，俗称"情人峰"', credit: COMMONS },
      { src: '/scenery/daiao-05.jpg', caption: '山上的三贞庵', credit: COMMONS },
    ],
    details: [
      '岱鳌山位于枞阳、桐城、庐江三县交界处，主体属枞阳县麒麟镇，主峰龙王顶海拔约 270 米。山体呈东南走向，九峰前后相连、对峙大凹口，远望轮廓宛如一只俯伏在江淮平原上的巨鳌，"岱鳌"之名由此而来。',
      '在地质上，岱鳌山系白垩纪中晚期郯庐断裂带火山活动所塑造，岩壁陡峭，其间分布着天然溶洞、瀑布与形态各异的石林，石柱成群拔地而起，故有"皖中小桂林"之誉。晨昏光线低斜时，石林被镀上一层暖金色，是摄影者最爱守候的时刻。',
      '山中怪石多有其名，最著名的当属"石小姐"与"双狮峰"。传说龙王十小姐钟爱凡人石巴，龙王震怒，将石巴化为石块，十小姐便领着随从永驻人间，化作今日山脊上那一列石柱。民间传说这位十小姐心地良善，穷人家嫁女娶媳可向她借衣，有求必应。',
      '另一则更广为流传的传说，说的是秦始皇以"神鞭"赶山填海，赶到岱鳌山时连抽三鞭，岱鳌山却岿然不动，于是留下了"三鞭子赶不动岱鳌山"的说法。山中至今保留着龙王殿、三贞庵等古建，三贞庵相传由清朝宰相张廷玉参与捐资兴建。',
      '岱鳌山今已开辟多条徒步线路，登临主峰龙王顶，枞阳平野尽收眼底，晴日可远眺桐城、庐江方向的山影水光。因地处"鸡鸣三县"之处，这里也是三地乡民世代往来、共享的一方山水。',
    ],
  },
  {
    id: 'sangong',
    name: '三公山',
    location: '钱铺镇鹿狮村一带',
    kind: 'mountain',
    badges: ['国家3A级景区', '铜陵最高峰'],
    shortDesc:
      '大别山余脉，主峰龙王尖海拔 674.9 米，为枞阳县暨铜陵市最高峰，万亩竹海与云海日出俱佳。',
    images: [
      { src: '/scenery/sangong-01.jpg', caption: '三公山云海（航拍）', credit: GOV },
      { src: '/scenery/sangong-02.jpg', caption: '登山道上的日出', credit: GOV },
      { src: '/scenery/sangong-03.jpg', caption: '春日山脊上的杜鹃花', credit: GOV },
      { src: '/scenery/sangong-04.jpg', caption: '"万亩竹海"', credit: GOV },
    ],
    details: [
      '三公山属大别山余脉，地跨枞阳、庐江、无为三县之境，为三县公有，"三公山"之名即由此而来。景区总面积约 133 平方公里，现为国家 AAA 级旅游景区。主峰龙王尖位于钱铺镇鹿狮村境内，海拔 674.9 米，是枞阳县的最高峰，也是整个铜陵市的最高峰。',
      '三公山共有北峰、中峰、南峰三座主要山峰。南峰即龙王尖，险峰伫立，怪石嶙峋，危不可攀；中峰造型独特，从不同角度眺望呈现出全然不同的面貌；北峰形如一只骆驼，面向东方昂首而立。因海拔较高，山间常起云雾，清晨云海翻涌，群峰如岛屿浮沉，是皖中难得的观云海之地。',
      '山上竹林绵延不绝，苍翠幽深，故有"万亩竹海"之称。向阳的山坡上是成片的茶园，盛产三公山云雾茶，清香四溢，回味悠长。竹海与茶园之间，点缀着数十座大大小小的水库，其中立新水库水质清冽，水平如镜，尤为动人。',
      '每年春季，山脊上的野生杜鹃次第绽放，将嶙峋的山石染成一片红紫，是当地人踏青赏花的首选。秋日则层林尽染，山风穿林，竹涛阵阵。',
      '三公山亦是灵山圣地，数千年香火不绝。北峰有一座天然的龙王洞，供奉龙王菩萨；半山腰有藏王殿，供奉地藏王菩萨；山中还散布着多处山神庙。其余脉香炉尖被称为"龙母宝地"，是远近闻名的民间祈愿之所。',
    ],
  },
  {
    id: 'hanwu',
    name: '汉武文化生态园（旗山 · 莲花湖）',
    location: '枞阳镇',
    kind: 'culture',
    badges: ['国家4A级景区', '"一城山色半城湖"'],
    shortDesc:
      '由旗山、莲花湖两大景区组成，汉武帝射蛟之地与"小西湖"相望，是枞阳县城中的诗意栖居地。',
    images: [
      { src: '/scenery/hanwu-01.jpg', caption: '航拍旗山，山下即枞阳县城与长江', credit: GOV },
      { src: '/scenery/hanwu-02.jpg', caption: '"旗山汉武文化生态园"入口', credit: GOV },
    ],
    details: [
      '枞阳汉武文化生态园位于长江北岸的枞阳县城，由旗山景区、莲花湖景区以及黄镇图书馆、烈士陵园等景点组成，现为国家 AAAA 级旅游景区。其中旗山景区面积约 82 公顷，以体验汉武文化与生态游赏为主题；莲花湖景区则以"莲和文化"为主题。',
      '公元前 106 年（汉武帝元封五年），汉武帝刘彻南巡至此。《汉书·武帝纪》载："行南巡狩……自寻阳浮江，亲射蛟江中，获之。"这段"射蛟"的记载，成为枞阳最古老、也最为人津津乐道的历史片段。今日旗山之上建有仿汉风格的亭阁楼台，拾级而上，近观山色苍翠，远眺长江奔流，江天一色。',
      '莲花湖面积约 332 公顷，如一块碧玉镶嵌在枞阳县城中央。湖周环绕白鹤、幕旗、凤凰诸山，群山逶迤，诸矶星罗，碧水涟漪，林木葱茏，素有"小西湖"之美誉，是老桐城八景之一。枞阳县城因此形成了"一城山色半城湖"的格局。',
      '盛夏时节，莲花湖上荷叶田田，荷花次第绽放，正应了"接天莲叶无穷碧，映日荷花别样红"的诗句。环湖步道两侧遍植香樟、垂柳、桂花，四季各有花木轮番开放；入夜灯影入水，波光粼粼，是县城居民散步纳凉最热闹的去处。',
      '园区内的黄镇图书馆与烈士陵园，把这片山水与近现代枞阳的人物、记忆连在一起。自然的美与人文的重量在此叠合，这也是汉武文化生态园区别于寻常城市公园之处。',
    ],
  },
  {
    id: 'caizi',
    name: '菜子湖湿地',
    location: '横跨枞阳与桐城、宜秀',
    kind: 'lake',
    badges: ['国家湿地公园', '候鸟越冬地'],
    shortDesc:
      '长江中下游重要的通江湖泊型湿地，白头鹤、东方白鹳等珍稀候鸟在此越冬，冬日万鸟齐飞。',
    images: [
      { src: '/scenery/caizi-01.jpg', caption: '越冬候鸟成群栖息于菜子湖湿地', credit: '公开报道图片' },
      { src: '/scenery/caizi-02.jpg', caption: '国家一级保护动物东方白鹳在湖中觅食', credit: '公开报道图片' },
      { src: '/scenery/caizi-03.jpg', caption: '湖畔草滩上的豆雁与白额雁', credit: '公开报道图片' },
    ],
    details: [
      '菜子湖横跨枞阳县与桐城市、安庆市宜秀区，是长江中下游地区重要的通江湖泊型湿地。沿湖发育了大片芦苇滩涂、沉水植物床与季节性浅水草甸，形成了类型多样、结构复杂的湿地生态系统，为水鸟提供了理想的栖息与觅食环境。',
      '菜子湖最令人瞩目的，是每年冬季那震撼人心的候鸟奇景。每年 10 月至次年 3 月，随着北方寒流南下，数以万计的候鸟从西伯利亚、蒙古高原和东北平原长途迁徙而来，把菜子湖选作越冬家园。这里是东亚—澳大利西亚候鸟迁飞路线上重要的越冬地与停歇地。',
      '在这里越冬的鸟类中，包括国家一级重点保护动物白头鹤、东方白鹳、白枕鹤，以及国家二级重点保护动物小天鹅、白额雁、鸿雁等。据研究，菜子湖的白头鹤越冬种群约占全球种群的百分之三；东方白鹳全球仅约三千只，为 IUCN 濒危物种，而在菜子湖越冬的数量约占全球种群的百分之五——这个数字，足以说明这片湿地在全球生物多样性版图上的分量。',
      '为了守护这些远方的客人，当地在候鸟越冬期实行湖区禁航，为候鸟"让道"，并在湖边设置投食区，满足多种类候鸟的觅食需求。冬日清晨，第一缕阳光斜射在白茫茫的芦苇荡上，数以万计的候鸟忽然振翅腾空，鸣声如浪，那般壮阔的景象，令每一位亲历者毕生难忘。',
      '夏季的菜子湖别有风情：芦苇节节拔高，菱角、莲蓬随波荡漾，沿湖乡镇的农民驾着小舟穿行其间，宛如一幅古朴的田园长卷。',
    ],
  },
  {
    id: 'baidang',
    name: '白荡湖',
    location: '横埠、会宫、钱桥等沿湖乡镇',
    kind: 'lake',
    badges: ['国家地理标志产品产地', '浮山风景区三大片区之一'],
    shortDesc:
      '枞阳最大的淡水湖之一，滨临长江，水质清冽，"白荡湖大闸蟹"为国家地理标志保护产品。',
    images: [
      { src: '/scenery/baidang-00.jpg', caption: '白荡湖航拍：湖面开阔，沿岸密布蟹塘圩田', credit: '公开视频素材截帧' },
      { src: '/scenery/baidang-01.jpg', caption: '沿江圩区春色，湖汊与油菜花田交错', credit: '公开报道图片' },
      { src: '/scenery/baidang-02.jpg', caption: '湖区俯瞰：水网、圩田与跨湖通道', credit: '公开报道图片' },
    ],
    details: [
      '白荡湖地处枞阳县境内，滨临长江，是枞阳最大的淡水湖之一，也是长江中下游重要的通江湖泊，同时是浮山风景名胜区三大片区之一。湖区横跨横埠、会宫、钱桥等乡镇，水面开阔，碧波荡漾，沿岸圩田、蟹塘、村落相间，是典型的皖江水乡图景。历史上白荡湖与长江自然贯通，汛期江水倒灌入湖，水退鱼聚，渔获极丰，自古便是枞阳渔业的核心地带。老桐城八景中"眼前尽是潇湘景"一景，说的就是这里。',
      '白荡湖最负盛名的物产，是驰誉省内外的"白荡湖大闸蟹"。湖水来自天然山溪，水质常年保持地表水 II 类标准，溶氧量高，湖底为肥沃的腐殖质沙泥，水草茂盛，底栖生物丰富，为螃蟹提供了得天独厚的生长环境。',
      '当地依托约五万亩增殖型渔业基地，采取"人工放养、自然生长"的生态健康养殖方式。白荡湖大闸蟹以个大、膏红、肉鲜、味美著称，青壳白肚，金爪黄毛，是国家地理标志保护产品。每年九月金秋开捕，当地都会举办白荡湖大闸蟹文化节，蟹市热闹非凡，远近食客纷至沓来。',
      '除大闸蟹外，白荡湖还盛产鲢、鳙、草鱼、鲫鱼、鳜鱼、黄鳝、青虾等各类淡水鱼虾。湖区周边渔民世代以湖为生，木质渔船、竹编蟹笼、传统挂网……这些古老的渔具与渔法在白荡湖畔仍可见到，是一幅活生生的水乡民俗画卷。',
      '夏日湖岸芦苇丛生，白鹭悠闲觅食；秋日湖面开阔，水天一色，晚霞倒映水中，渔舟纷纷归来，橹声欸乃，烟波浩渺。近年来湖区推进退渔还湖与科学放流，水质稳步提升，候鸟种群也逐年增多。',
    ],
  },
  {
    id: 'fengsha',
    name: '枫沙湖 · 大山生态旅游区',
    location: '周潭镇',
    kind: 'lake',
    badges: ['"老枫沙湖八景"', '省级传统村落'],
    shortDesc:
      '东西长约二十公里的枫沙湖依偎大山，湖畔排楼人家白墙黛瓦，"老枫沙湖八景"流传至今。',
    images: [
      { src: '/scenery/fengsha-01.jpg', caption: '枫沙湖与湖对岸的大山、村落', credit: '公开报道图片' },
      { src: '/scenery/fengsha-02.jpg', caption: '航拍枫沙湖畔的排楼村', credit: '公开报道图片' },
      { src: '/scenery/fengsha-03.jpg', caption: '排楼人家：粉墙黛瓦的村巷', credit: '公开报道图片' },
    ],
    details: [
      '枞阳大山生态旅游区位于枞阳县周潭镇境内，距安庆约 30 公里。区内山清水秀，溪水潺潺，四季常青，是枞阳东部最具代表性的山水田园地带。作为核心水体的枫沙湖东西长约 20 公里，湖水清澈，湖底水草摆动、鱼儿游弋清晰可见。荡舟湖上远眺，无数美景尽收眼底。',
      '生态区内流传着著名的"老枫沙湖八景"——牛山牧笛、月山扬帆、枫湖夜渡、枕流晓钟、蛟塘垂钓、枫林夕照、平湖落雁、回顾渔灯。八个名字，八幅画面，把这片湖山在一天与一年中的不同时辰都写尽了。',
      '除八景之外，区内还有望华庵、庙潭、桃花岭、龙头、戴帽石、独脚鹰、仙人插掌等自然景观，以及"小鬼下油锅""仙女散花""乌龟撵鳖"等三十余处民间传说，几乎每一处奇石怪岭背后都有一段故事。',
      '这里也是一片有历史分量的土地：汤家墩遗址、八角亭等文物保护单位散布其间；抗日爱国名将戴安澜将军的读书处、周大璋墓等人文遗迹亦在此地。山水与家国记忆在周潭交叠。',
      '湖畔的排楼村（属枫林村一带）是这片区域最动人的注脚：白墙黛瓦的院落沿湖铺展，庭中盆景错落，屋后即是青山，门前便是碧水。近年村庄经过整治，粉墙黛瓦、石板小巷，成为枞阳乡村振兴中最上镜的一处。',
    ],
  },
  {
    id: 'chenyao',
    name: '陈瑶湖',
    location: '陈瑶湖镇、横埠镇一带',
    kind: 'lake',
    badges: ['生态湿地', '沿江圩区'],
    shortDesc:
      '枞阳东部的通江湖泊，以生态湿地见长，圩田连片、渔舟晚归，是最见皖江水乡本色的一片水域。',
    images: [
      { src: '/scenery/chenyao-01.jpg', caption: '陈瑶湖畔的渔舟晚照', credit: '公开报道图片' },
      { src: '/scenery/chenyao-02.jpg', caption: '航拍湖区：村庄、圩田与开阔湖面', credit: '公开报道图片' },
    ],
    details: [
      '陈瑶湖位于枞阳县东部，是境内重要的通江湖泊之一，湖区涉及陈瑶湖镇、横埠镇一带。在枞阳诸湖之中，菜子湖以渔村风情见长，白荡湖以水产著称，枫沙湖以天鹅栖息闻名，而陈瑶湖最鲜明的标签，是它成片的生态湿地。',
      '湖区地势低平，湖汊、沟渠、圩田与村落彼此交织，构成典型的沿江圩区景观。从空中俯瞰，翠绿的稻田、镜面般的水塘与开阔的湖面被一道道圩埂分割成大大小小的几何块面，色彩层次极为丰富——这是长江北岸人与水共处千百年后写下的地图。',
      '陈瑶湖水域宽阔，水草丰茂，渔业资源丰富。湖畔村落多以渔为业，傍晚时分，霞光铺满湖面，渔人摇橹归来，剪影落在金红色的水波上，是这一带最常见、也最动人的日常景象。',
      '在方言分区上，老洲、陈瑶湖、周潭、横埠一带属枞阳"东部口音"区——无舌尖后声母而保留 -ŋ 韵尾。走在陈瑶湖畔的村庄里，听到的乡音与县城已略有不同，这也是这片水土另一种意义上的风景。',
      '近年来湖区持续推进退渔还湖与水环境治理，湿地生态逐步修复，水鸟种群明显增多。骑行环湖圩埂，一侧是稻浪，一侧是烟波，是认识枞阳沿江圩区最直接的方式。',
    ],
  },
];

const KIND_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'mountain', label: '山岳岩洞' },
  { id: 'lake', label: '湖泊湿地' },
  { id: 'culture', label: '人文园林' },
];

/* 尚无合适实景照片、但值得一去的去处，以文字形式补录 */
const MORE_PLACES = [
  { name: '白鹤峰', where: '枞阳镇', desc: '莲花湖畔诸山之一，登临可俯瞰长江，历史上曾建白鹤峰书院，清末吴汝纶与此地渊源颇深。' },
  { name: '幕旗山', where: '枞阳镇', desc: '与白鹤峰、凤凰山同环莲花湖，是县城"一城山色半城湖"格局中的重要一笔。' },
  { name: '铁铜洲', where: '铁铜乡', desc: '长江中的江心洲，四面环江，洲上圩田连片，渡船往来，是枞阳唯一的江心岛乡。' },
  { name: '望龙湖', where: '枞阳镇近郊', desc: '县城近郊湖泊，已建成旅游娱乐项目，是本地人周末休闲的去处。' },
  { name: '连城湖', where: '枞阳镇、雨坛一带', desc: '沿江通江湖泊，圩堤环绕，秋冬水落滩出，亦有水鸟聚集。' },
  { name: '龙王尖', where: '钱铺镇鹿狮村', desc: '三公山南峰，海拔 674.9 米，枞阳与铜陵全市的最高点，山顶视野极开阔。' },
];

export default function SceneryPage() {
  const [selected, setSelected] = useState(null);
  const [imageIndex, setImageIndex] = useState(0);
  const [kind, setKind] = useState('all');

  const visible = useMemo(
    () => (kind === 'all' ? sceneries : sceneries.filter((s) => s.kind === kind)),
    [kind],
  );

  const open = (item) => {
    setSelected(item);
    setImageIndex(0);
    window.scrollTo({ top: 0 });
  };

  const close = () => setSelected(null);

  const nextImage = () => {
    if (!selected) return;
    setImageIndex((p) => (p + 1) % selected.images.length);
  };

  const prevImage = () => {
    if (!selected) return;
    setImageIndex((p) => (p - 1 + selected.images.length) % selected.images.length);
  };

  // 详情页打开时：锁定背景滚动，支持键盘 Esc 返回、左右方向键切换图片
  useEffect(() => {
    if (!selected) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') setSelected(null);
      else if (e.key === 'ArrowRight') nextImage();
      else if (e.key === 'ArrowLeft') prevImage();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const current = selected ? selected.images[imageIndex] : null;

  return (
    <div className="min-h-screen bg-[#fdfbf7] pt-2 md:pt-20">
      {/* 景点列表 */}
      <section className="mx-auto max-w-7xl px-4 py-14 md:px-8">
        <div className="mb-8 text-center">
          <p className="font-body text-ink-muted">
            共收录 {sceneries.length} 处主要景区，另附 {MORE_PLACES.length} 处山水去处 · 点击卡片查看更多实景与背后的故事
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {KIND_FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setKind(f.id)}
                className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                  kind === f.id
                    ? 'border-jade bg-jade text-cream'
                    : 'border-jade/25 bg-white text-ink-muted hover:border-jade/60 hover:text-jade'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((item, index) => (
            <motion.div
              key={item.id}
              onClick={() => open(item)}
              className="group cursor-pointer overflow-hidden rounded-3xl border border-jade/10 bg-white shadow-sm transition-all hover:-translate-y-2 hover:shadow-2xl"
            >
              <div className="relative h-56 overflow-hidden">
                <img
                  src={item.images[0].src}
                  alt={item.name}
                  loading="lazy"
                  className="h-full w-full transform object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute right-4 top-4 rounded-full bg-black/50 px-3 py-1.5 text-xs font-bold tracking-wider text-cream backdrop-blur-sm">
                  {item.location}
                </div>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/65 to-transparent px-4 pb-2 pt-8">
                  <p className="text-[10px] leading-tight text-white/70">
                    {item.images[0].caption} · 图源 {item.images[0].credit}
                  </p>
                </div>
              </div>

              <div className="p-6">
                <h3 className="mb-2 font-heading text-2xl font-bold text-jade-dark transition-colors group-hover:text-gold-dark">
                  {item.name}
                </h3>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {item.badges.map((b) => (
                    <span
                      key={b}
                      className="rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[11px] font-semibold text-gold-dark"
                    >
                      {b}
                    </span>
                  ))}
                </div>
                <p className="font-body text-sm leading-relaxed text-ink-muted">{item.shortDesc}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-ink-muted/60">
                    {item.images.length} 张实景
                  </span>
                  <span className="flex items-center gap-1 text-xs font-semibold text-jade/70 transition-colors group-hover:text-jade">
                    探索风景
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* 更多山水 */}
        <div className="mt-16">
          <div className="mb-6 flex items-center gap-3">
            <div className="h-7 w-1 rounded-full bg-gradient-to-b from-jade to-jade-dark" />
            <h2 className="font-heading text-2xl font-bold text-jade-dark">更多山水去处</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MORE_PLACES.map((p) => (
              <div
                key={p.name}
                className="rounded-2xl border border-jade/10 bg-white p-5 transition-shadow hover:shadow-md"
              >
                <div className="flex items-baseline gap-2">
                  <h3 className="font-heading text-lg font-bold text-jade-dark">{p.name}</h3>
                  <span className="text-[11px] text-ink-muted/70">{p.where}</span>
                </div>
                <p className="mt-2 font-body text-sm leading-relaxed text-ink-muted">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 版权说明 */}
        <div className="mt-14 rounded-2xl border border-jade/10 bg-white/70 p-6">
          <h3 className="mb-2 text-sm font-bold text-jade-dark">图片来源与版权说明</h3>
          <p className="font-body text-xs leading-relaxed text-ink-muted">
            本页实景照片主要采自{GOV}、维基共享资源（Wikimedia Commons）及公开新闻报道，
            每张图片下方均已标注来源，仅用于家乡风物的非商业性介绍与展示。
            景区资料参考枞阳县人民政府门户网站、铜陵市人民政府门户网站及公开地方志资料整理。
            <strong className="text-jade-dark">
              若您是某张图片的版权所有者，认为本站使用不当，请联系站主，我们将第一时间删除或补充署名。
            </strong>
          </p>
        </div>
      </section>

      {/* 详情页 —— 铺满整屏，左图右文 */}
      <AnimatePresence>
        {selected && current && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[9990] overflow-y-auto bg-[#fdfbf7]"
          >
            <div className="lg:grid lg:min-h-screen lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
              {/* 左：图片区（桌面端固定占满整屏高度） */}
              <div className="relative h-[46vh] bg-black sm:h-[56vh] lg:sticky lg:top-0 lg:h-screen">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={imageIndex}
                    src={current.src}
                    alt={`${selected.name} - ${current.caption}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                </AnimatePresence>

                {/* 返回按钮 */}
                <button
                  onClick={close}
                  className="absolute left-4 top-4 z-20 flex items-center gap-1.5 rounded-full bg-black/45 px-4 py-2 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/65"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                  </svg>
                  返回
                </button>

                {selected.images.length > 1 && (
                  <>
                    <button
                      onClick={prevImage}
                      aria-label="上一张"
                      className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm transition-colors hover:bg-black/55"
                    >
                      <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    <button
                      onClick={nextImage}
                      aria-label="下一张"
                      className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm transition-colors hover:bg-black/55"
                    >
                      <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                    <div className="absolute bottom-16 left-1/2 flex -translate-x-1/2 gap-2">
                      {selected.images.map((_, idx) => (
                        <button
                          key={idx}
                          onClick={() => setImageIndex(idx)}
                          aria-label={`第 ${idx + 1} 张`}
                          className={`h-2 rounded-full transition-all ${
                            idx === imageIndex ? 'w-6 bg-white' : 'w-2 bg-white/45 hover:bg-white/70'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}

                {/* 图注 + 出处：每张图都标 */}
                <div className="absolute bottom-0 left-0 right-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-gradient-to-t from-black/85 to-transparent px-4 pb-3 pt-10">
                  <p className="font-body text-xs text-cream/95">{current.caption}</p>
                  <p className="text-[10px] text-cream/60">
                    图源：{current.credit}　·　如涉版权请联系站主删除
                  </p>
                </div>
              </div>

              {/* 右：文字介绍区（可滚动） */}
              <div className="px-6 py-10 sm:px-10 lg:py-14 lg:px-14">
                <div className="mx-auto max-w-2xl">
                  <button
                    onClick={close}
                    className="mb-5 flex items-center gap-1 text-sm font-semibold text-jade transition-colors hover:text-gold-dark"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                    </svg>
                    自然风景
                  </button>

                  <div className="mb-6 border-b border-jade/20 pb-5">
                    <h2 className="mb-2 font-heading text-3xl font-bold text-jade-dark md:text-4xl">
                      {selected.name}
                    </h2>
                    <p className="flex items-center gap-1 text-sm font-semibold text-gold-dark">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                        />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      {selected.location}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {selected.badges.map((b) => (
                        <span
                          key={b}
                          className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-[11px] font-semibold text-gold-dark"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="prose prose-lg max-w-none font-body leading-loose text-ink-muted">
                    {selected.details.map((paragraph, idx) => (
                      <p key={idx} className="mb-4 indent-8 text-justify">
                        {paragraph}
                      </p>
                    ))}
                  </div>

                  {/* 缩略图：快速切换 */}
                  {selected.images.length > 1 && (
                    <div className="mt-8 border-t border-jade/15 pt-6">
                      <p className="mb-3 text-xs font-semibold tracking-wider text-ink-muted/70">
                        实景相册（{selected.images.length} 张）
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {selected.images.map((img, idx) => (
                          <button
                            key={img.src}
                            onClick={() => setImageIndex(idx)}
                            aria-label={img.caption}
                            className={`h-16 w-24 overflow-hidden rounded-lg border-2 transition-all ${
                              idx === imageIndex
                                ? 'border-jade ring-2 ring-jade/30'
                                : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                          >
                            <img src={img.src} alt={img.caption} loading="lazy" className="h-full w-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
