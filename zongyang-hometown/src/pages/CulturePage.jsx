import React, { useState } from 'react';
import { motion } from 'framer-motion';
import Modal from '../components/Modal';

export default function CulturePage() {
  const [selectedFigure, setSelectedFigure] = useState(null);

  const figures = [
    {
      name: '方苞',
      char: '方',
      years: '1668—1749',
      title: '桐城派创始人 · 清代散文大家',
      shortDesc: '提倡"义法"说，主张义理、考据、辞章合一，开创桐城派文学宗风。',
      portrait: null,
      accentColor: '#2d6a4f',
      details: [
        '方苞（1668年－1749年），字凤九，号灵皋，晚年号望溪，江南桐城人（今属枞阳县）。清代散文家，"桐城派"散文创始人，与刘大櫆、姚鼐并称"桐城三祖"。',
        '方苞自幼聪颖，深受程朱理学影响。康熙四十五年（1706年）中进士，但因其母病重未参加殿试。后因《南山集》案牵连入狱。在狱中，他将其所见所闻写成著名的《狱中杂记》，深刻揭露了当时监狱的黑暗。出狱后，他潜心学问，提出了"义法"说，主张文章必须"言之有物"（义理）且"言之有序"（考据、辞章），为桐城派的建立奠定了理论基础。',
        '他在散文创作上成就极高，其名篇《左忠毅公逸事》通过生动的细节描写，成功塑造了刚直不阿、忠心为国的左光斗形象，至今被选入中学语文课本，广为传诵。方苞不仅是文学宗师，更以其严谨的治学态度和高尚的品格，影响了后世无数文人。',
        '方苞晚年得乾隆帝器重，官至内阁学士兼礼部侍郎。他的"义法"论，后经刘大櫆、姚鼐的丰富完善，形成完整的桐城派文学理论体系，主导清代文坛长达两百余年，影响深远。',
      ],
    },
    {
      name: '刘大櫆',
      char: '刘',
      years: '1698—1779',
      title: '桐城派承前启后者',
      shortDesc: '在"义法"说基础上提出以"神气"为主的散文理论，文章雄浑豪放。',
      portrait: null,
      accentColor: '#7c3aed',
      details: [
        '刘大櫆（1698年－1779年），字才甫，一字海峰，安徽桐城（今属枞阳县汤沟镇）人。他是桐城派发展过程中的关键人物，承前启后，极大地丰富了桐城派的文学理论。',
        '刘大櫆一生才华横溢，但科场不顺，终生未曾中举。他游历四方，结交了许多名流学者，并以坐馆教授为业，门下弟子众多，姚鼐便是其中的佼佼者。在文学主张上，他在方苞的"义法"说基础上，进一步提出了"神气"说。他认为文章的精髓在于"神气"，而"神气"又必须通过具体的"音节"来体现，即"神气者，音节之所为也"。这一理论使得桐城派的散文不仅注重内容和章法，更加强调文章的内在气韵和声音美感。',
        '刘大櫆的散文雄浑豪放，气势磅礴，与方苞的严谨简练形成了互补。他的代表作如《论文偶记》等，是研究桐城派文学思想的重要文献。他一生清贫，却始终坚守文章气节，以"神气、音节、字句"三层论文的主张，为桐城派注入了更为鲜活的生命力。',
        '据传，方苞一见刘大櫆的文章，便惊叹曰："此子是相如、子云，不足方，直视相如、子云可也！"——可见其才华之高绝。',
      ],
    },
    {
      name: '姚鼐',
      char: '姚',
      years: '1731—1815',
      title: '桐城派集大成者',
      shortDesc: '编纂《古文辞类纂》，名篇《登泰山记》将山水文学推向顶峰。',
      portrait: null,
      accentColor: '#1d4ed8',
      details: [
        '姚鼐（1731年－1815年），字姬传，一字梦谷，晚号惜抱轩老人，安徽桐城（今属枞阳县义津镇）人。清代著名散文家，桐城派的集大成者。',
        '姚鼐出身于书香门第，乾隆二十八年（1763年）中进士。曾参与编修《四库全书》，后因不愿做官，辞职回乡，主讲于江南多所书院（如紫阳书院、钟山书院等）长达四十余年，门生故旧遍布天下，对桐城派的传播起到了决定性作用。',
        '他在理论上将"义理、考据、词章"三者统一起来，完美地总结和升华了方苞和刘大櫆的思想。他编纂的《古文辞类纂》是一部极具影响力的散文选集，成为后世学习古文的标准读本，历朝历代被反复刊刻，影响极其深远。',
        '他的散文代表作《登泰山记》语言精炼，写景如画，生动地记录了泰山冬日的壮丽景色："苍山负雪，明烛天南；望晚日照城郭，汶水、徂徕如画，而半山居雾若带然。"寥寥数字，意境雄阔，是中国古代山水散文的巅峰之作，至今仍是高中语文必学篇目。',
      ],
    },
    {
      name: '左光斗',
      char: '左',
      years: '1575—1625',
      title: '明代谏臣 · 铁骨御史',
      shortDesc: '东林党重要成员，刚正不阿，因弹劾魏忠贤被害，方苞《左忠毅公逸事》传其英名。',
      portrait: null,
      accentColor: '#b91c1c',
      details: [
        '左光斗（1575年－1625年），字遗直，号浮丘，明朝南直隶安庆府桐城县（今属枞阳县横埠镇左家岗）人。明朝著名政治家、东林党的重要成员，以刚正不阿、清廉耿直著称于世。',
        '左光斗万历三十五年（1607年）中进士。他为官清正，力主改革，尤其在水利和农业方面卓有建树，曾主持兴修京畿水利，推广屯田，颇有成效，深受百姓爱戴。天启年间，宦官魏忠贤专权，左光斗与杨涟等人联名上书弹劾魏忠贤的二十四大罪状，史称"杨左之变"。',
        '魏忠贤对此恨之入骨，遂矫旨将左光斗逮捕入狱，并施以酷刑。在狱中，左光斗宁死不屈，受尽折磨，最终惨死在诏狱之中，年仅五十岁。方苞的名篇《左忠毅公逸事》中生动记载了他即使在狱中面目全非、身受重刑，仍勉励学生史可法以国事为重、不要因私情顾念自己的感人场景：史公哭，公笑谓曰："哭声！死矣，何面目见地下之人乎！"其气节之凛然，令人动容。',
        '崇祯帝继位后，魏忠贤倒台，左光斗被平反昭雪，追赠右都御史，赐谥"忠毅"。他的学生史可法后来在扬州以身殉国，师生二人的忠烈气节，成为中国历史上的精神丰碑，千古传颂。',
      ],
    },
    {
      name: '方以智',
      char: '智',
      years: '1611—1671',
      title: '明末清初思想家 · 科学先驱',
      shortDesc: '学识渊博，著《物理小识》，晚年隐居浮山，是中国早期启蒙思想代表。',
      portrait: null,
      accentColor: '#0369a1',
      details: [
        '方以智（1611年－1671年），字密之，号曼公，又号鹿起，出家后法名弘智，安徽桐城（今属枞阳县）人。明末清初杰出的思想家、哲学家、科学家，被称为"明末四公子"之一（与陈贞慧、冒辟疆、侯方域并称）。',
        '方以智出身于典型的官宦世家（桐城方氏），家学渊博，外祖父吴应宾亦是大学者。他自幼博览群书，不仅精通经史子集，而且对天文、地理、物理、医学等自然科学也有极深的研究。他的著作《物理小识》包含了大量的自然科学知识，涉及光学（论光的直进性）、声学（论共鸣）、磁学、气象等领域，在17世纪的中国具有划时代的意义。',
        '面对明末的内忧外患，方以智主张"质测"（实证科学）与"通几"（哲学原理）相结合，反对空谈心性。明亡后，他被桂王任命为官，后又遭清军追捕。为了保持气节，他在梧州出家为僧，法名弘智，居无定所，流亡颠沛。',
        '晚年，方以智辗转回到故乡，隐居于枞阳浮山，在此讲学、著书。他在浮山留下的足迹和思想，与浮山的千年文脉融为一体，至今仍是枞阳文化宝库中最璀璨的明珠之一。康熙十年（1671年），他在押解途中，绝食殉道，卒于江西万安惶恐滩，以一生践行了他"死生一线，忠烈千秋"的誓言。',
      ],
    },
    {
      name: '吴汝纶',
      char: '吴',
      years: '1840—1903',
      title: '晚清文学家 · 教育先驱',
      shortDesc: '"曾门四大弟子"之一，致力于融合中西学问，创办桐城学堂（今桐城中学前身）。',
      portrait: null,
      accentColor: '#92400e',
      details: [
        '吴汝纶（1840年－1903年），字挚甫，安徽桐城（今属枞阳县汤沟镇吴家岗）人。晚清著名文学家、教育家，是曾国藩的得意门生，与张裕钊、薛福成、黎庶昌并称"曾门四大弟子"。',
        '吴汝纶的散文继承了桐城派的传统，但他并不墨守成规。面对晚清"数千年未有之大变局"，他深刻认识到西学的重要性，主张大力提倡学习西方先进的科学技术和教育理念。他不仅自己刻苦研习西方学问，更积极向国人推介西方著作。',
        '他为严复翻译的《天演论》（赫胥黎著）撰写序言，盛赞其"以实察切理，著述将来，与孟轲相若"；为林纾翻译的小说作序，大力推介西方文学。他的慧眼识珠，极大地推动了西学在中国的传播。',
        '1902年，吴汝纶以年迈之身亲赴日本考察教育，历时三月，行程数千里，将日本先进的教育模式详细记录下来。归国后，他呕心沥血，创办了桐城学堂（今安徽省桐城中学前身）。1903年，学堂刚开学，他便因积劳成疾，溘然长逝。一生未竟之志，由学堂的莘莘学子薪火相传。吴汝纶是连接古典文学与近代教育的一座重要桥梁。',
      ],
    },
    {
      name: '黄镇',
      char: '黄',
      years: '1909—1989',
      title: '开国将军 · 卓越外交家',
      shortDesc: '参加长征，创作《长征画集》，新中国第一批"将军大使"，主导中美建交联络。',
      portrait: null,
      accentColor: '#b45309',
      details: [
        '黄镇（1909年－1989年），原名黄士元，出生于安徽省桐城县（今属枞阳县枞阳镇）。中国无产阶级革命家、外交家、艺术家，中国人民解放军高级将领，1955年被授予中将军衔。',
        '黄镇早年就读于上海美术专科学校，展现出极高的艺术天赋。后投笔从戎，1931年参加宁都起义，加入中国共产党，并跟随中央红军参加了漫长而艰苦的两万五千里长征。在长征途中，他利用点滴休息时间，创作了大量的铅笔速写，这些画作生动记录了红军将士的英勇事迹与翻山越岭的艰辛历程，后来结集出版为著名的《长征画集》，是记录那段历史的珍贵视觉文献。',
        '新中国成立后，黄镇被调入外交部，成为新中国第一批"将军大使"。他先后担任中国驻匈牙利、印度尼西亚（历经九·三〇事件）、法国等国大使。1973年，他被任命为中国驻美国联络处首任主任，在中美尚未正式建立外交关系的敏感时期，以过人的智慧和胆略，精心维护和推进了两国关系的发展，为1979年中美正式建交奠定了重要基础。',
        '黄镇后来出任国家文化部部长，在任期间大力推动文化艺术事业的发展，对文化领域的拨乱反正起到了积极作用。他是革命者、将军、外交家、艺术家于一身的传奇人物，是枞阳近现代历史上最杰出的代表之一。',
      ],
    },
    {
      name: '朱光潜',
      char: '朱',
      years: '1897—1986',
      title: '现代美学宗师',
      shortDesc: '中国现代美学奠基人，著《西方美学史》《谈美》，译黑格尔《美学》与歌德《浮士德》。',
      portrait: null,
      accentColor: '#4f46e5',
      details: [
        '朱光潜（1897年－1986年），字孟实，安徽省桐城县（今枞阳县麒麟镇岱冲村）人。中国现代著名的美学家、文艺理论家、教育家、翻译家，是中国现代美学的开拓者和奠基者之一。',
        '朱光潜早年赴欧洲留学，先后在英国爱丁堡大学（获博士学位）、法国巴黎大学等世界顶尖学府深造，系统学习了西方哲学、心理学和美学。他将西方现代美学思潮与中国古典文论相融合，走出了一条独特的中国现代美学之路。',
        '他的著作《文艺心理学》、《悲剧心理学》、《谈美》、《诗论》、《西方美学史》等，不仅具有极高的学术价值，而且文笔优美，深入浅出，开创了"美育"写作的新风格，影响了几代中国人对美的认识。其中《谈美》是一部写给青年人看的美学入门书，以书信体娓娓道来，至今仍是最受欢迎的美学普及读物之一。',
        '他精通英语、法语、德语，翻译了黑格尔的巨著《美学》（与朱博基合译）、歌德的《浮士德》、维科的《新科学》等众多西方经典著作，为中西文化交流做出了卓越贡献。朱光潜的一生，是用学问和翻译将中西两种文明沟通融汇的一生，是枞阳人文传统在二十世纪绽放的又一璀璨之花。',
      ],
    },
    {
      name: '方观承',
      char: '观',
      years: '1698—1768',
      title: '清代名臣 · 直隶总督',
      shortDesc: '历任多省总督，在直隶推行农桑棉织，兴修水利，政绩卓著，乾隆赐诗褒奖。',
      portrait: null,
      accentColor: '#0f766e',
      details: [
        '方观承（1698年－1768年），字遐谷，号问亭，又号宜田，安徽桐城人（今属枞阳县）。清代乾隆朝著名政治家、诗人，是方苞族侄，自幼家贫，历经艰辛，终以才干超群闻名于朝野。',
        '方观承少年时代生活极为困苦，父亲和祖父因"南山集案"受株连被谪戍黑龙江，他随侍在旁，照料双亲，足迹遍及大漠荒野。成年后，他发奋苦读，以监生出仕，从基层小吏做起，以勤政廉洁、务实干练逐步升迁。',
        '乾隆年间，方观承先后出任浙江布政使、广东巡抚、直隶总督等要职。其中，他在直隶总督任上长达二十余年（1750—1768年），是清代历任直隶总督中任期最长者之一。任期内，他在直隶大力推广棉花种植和纺织业，编纂《棉花图》（绘制棉花种植、纺织全过程图册，乾隆亲自为每图题诗），对推动当地农业和手工业生产发挥了重要作用。',
        '他还主持修缮海河水利工程，兴办义仓，赈济灾民，政绩卓著，深受乾隆帝信任和赏识。乾隆帝多次南巡北行，方观承均亲自陪驾，两人君臣相得，赋诗唱和，留下许多佳话。方观承去世后，乾隆帝亲撰祭文，给予极高评价，追谥"恪敏"。他是枞阳历史上官职最高、政绩最为卓著的清代官员之一。',
      ],
    },
    {
      name: '马其昶',
      char: '马',
      years: '1855—1930',
      title: '桐城派殿军 · 经学大师',
      shortDesc: '桐城派最后一代大师，精通经学、文学，著《桐城耆旧传》，守护文脉于时代转型之际。',
      portrait: null,
      accentColor: '#6b7280',
      details: [
        '马其昶（1855年－1930年），字通伯，号抱润，安徽桐城人（今属枞阳县）。晚清民初著名学者、文学家，是桐城派在近代的最重要代表之一，被称为"桐城派殿军"。',
        '马其昶自幼受业于桐城派正宗，深得古文义法之精髓。他一生著述宏富，精通经学（尤其擅长《周易》与《毛诗》的笺注）、史学和文学，是一位真正意义上的旧学通儒。他参与编纂的《桐城耆旧传》，详细记录了桐城地区历代名人的生平事迹，是研究桐城文化史的重要文献。',
        '辛亥革命后，传统文化面临前所未有的冲击。马其昶没有随波逐流，而是坚守古文传统，以耄耋之年仍笔耕不辍，孜孜不倦地为桐城派文学的最后传承守望。他的文章典雅醇厚，深得桐城义法之精髓，是这一文学传统从传统走向近代过渡阶段的最重要见证者和记录者。',
        '1919年，马其昶在年逾六旬时，接受邀请进入北京大学中国文学系任教，与新文化运动的倡导者们共处一校，坚守古文学的阵地，成为一代学术守望者。他门下弟子甚众，通过坚持不懈的讲授与著述，将桐城文学的薪火延续到了二十世纪。',
      ],
    },
  ];

  return (
    <div className="pt-2 md:pt-20 min-h-screen bg-[#fdfbf7]">
      {/* 历史沿革 */}
      <section className="py-14 px-6 md:px-12 max-w-5xl mx-auto">
        <h2 className="text-2xl md:text-3xl font-heading font-bold text-ink mb-8 flex items-center gap-3">
          <span className="w-1.5 h-8 bg-[#c9a227] inline-block rounded-full" />
          历史沿革
        </h2>
        <div className="prose prose-lg text-ink-muted leading-loose font-body bg-white p-8 md:p-10 rounded-3xl shadow-sm border border-[#c9a227]/10">
          <p className="indent-8">
            枞阳历史悠久，自古为长江中下游的水陆要冲。西汉元封五年（前106年），汉武帝南巡至此，设枞阳县。这里是吴楚交界之地，素有"长江万里此咽喉，吴楚分疆第一州"之称。
          </p>
          <p className="indent-8">
            在漫长的历史长河中，枞阳长期隶属于安徽省安庆府桐城县，是老桐城南乡的核心区域。这里山水灵秀，人杰地灵，历朝历代皆出英才，学风浓厚，科第蝉联，"父子双进士、兄弟皆翰林"的佳话不绝于史册。2016年，枞阳县由安庆市划归铜陵市管辖，行政区划虽有更迭，但这里始终保留着极为深厚的文化底蕴。
          </p>
          <p className="indent-8">
            这里是著名文学流派"桐城派"的发源地与核心腹地。清代文坛巨匠方苞、刘大櫆、姚鼐（即"桐城三祖"）均出自枞阳，他们以雄健古雅的文章称雄清代文坛两百余年，留下了"天下文章其在桐城乎"的千古佳话。除三祖外，左光斗、方以智、方观承、黄镇、朱光潜等一大批枞阳儿女，在政治、科学、外交、美学领域各领风骚，星汉灿烂，照耀华夏。
          </p>
        </div>
      </section>

      {/* 著名人物 */}
      <section className="py-10 px-5 md:px-12 max-w-7xl mx-auto mb-24">
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-heading font-bold text-ink">
            星汉灿烂 · 枞阳名人
          </h2>
          <div className="mt-3 mx-auto w-12 h-1 bg-[#c9a227] rounded-full" />
          <p className="text-ink-muted mt-6 font-body text-sm">点击人物卡片，查看详细的生平与故事</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {figures.map((figure, index) => (
            <motion.div
              key={index}
              onClick={() => setSelectedFigure(figure)}
              className="bg-white rounded-2xl shadow-sm border border-gray-100 hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 cursor-pointer overflow-hidden group"
            >
              {/* Avatar area */}
              <div
                className="h-20 flex items-center justify-center relative overflow-hidden"
                style={{ backgroundColor: figure.accentColor + '15' }}
              >
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-md"
                  style={{
                    backgroundColor: figure.accentColor,
                    fontFamily: '"STXingkai", "KaiTi", "STKaiti", "华文行楷", serif',
                    fontSize: figure.name.length <= 2 ? '22px' : '16px',
                    fontWeight: 'bold',
                    letterSpacing: '2px',
                    textShadow: '0 1px 4px rgba(0,0,0,0.35)',
                    lineHeight: 1.1,
                    textAlign: 'center',
                  }}
                >
                  {figure.name}
                </div>
              </div>

              <div className="p-4 md:p-5">
                <div className="flex items-baseline gap-2 mb-1">
                  <h3 className="text-xl font-heading font-bold text-gray-900 group-hover:text-gray-700 transition-colors">
                    {figure.name}
                  </h3>
                  <span className="text-[11px] text-gray-400 font-mono">{figure.years}</span>
                </div>
                <p className="text-xs font-semibold mb-3 pb-2 border-b border-gray-100" style={{ color: figure.accentColor }}>
                  {figure.title}
                </p>
                <p className="text-gray-500 text-xs leading-relaxed line-clamp-3">{figure.shortDesc}</p>

                <div className="mt-4 flex items-center gap-1 text-xs font-semibold" style={{ color: figure.accentColor }}>
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity">阅读生平</span>
                  <svg className="h-3 w-3 ml-auto opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition-all" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 详情弹窗 */}
      <Modal isOpen={!!selectedFigure} onClose={() => setSelectedFigure(null)}>
        {selectedFigure && (
          <div>
            <div className="flex items-start gap-4 border-b border-gray-100 pb-5 mb-6 pr-8">
              <div
                className="w-16 h-16 shrink-0 rounded-2xl flex items-center justify-center text-white shadow-lg"
                style={{
                  backgroundColor: selectedFigure.accentColor,
                  fontFamily: '"STXingkai", "KaiTi", "STKaiti", "华文行楷", serif',
                  fontSize: selectedFigure.name.length <= 2 ? '22px' : '16px',
                  fontWeight: 'bold',
                  letterSpacing: '2px',
                  textShadow: '0 1px 4px rgba(0,0,0,0.35)',
                  lineHeight: 1.1,
                  textAlign: 'center',
                }}
              >
                {selectedFigure.name}
              </div>
              <div>
                <div className="flex items-baseline gap-3">
                  <h2 className="text-3xl font-heading font-bold text-gray-900">{selectedFigure.name}</h2>
                  <span className="text-sm text-gray-400 font-mono">{selectedFigure.years}</span>
                </div>
                <p className="text-base font-semibold mt-1" style={{ color: selectedFigure.accentColor }}>
                  {selectedFigure.title}
                </p>
              </div>
            </div>
            <div className="prose prose-base text-ink-muted font-body leading-loose max-w-none">
              {selectedFigure.details.map((paragraph, idx) => (
                <p key={idx} className="indent-8 text-justify mb-4">{paragraph}</p>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
