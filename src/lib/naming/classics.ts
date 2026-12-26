// 精选古典文献出处库（轻量 RAG 检索底座）：仅收录耳熟能详、出处明确的原文原句，禁止杜撰。

export type ClassicVerse = {
  id: string;
  source: string;
  chapter: string;
  quote: string;
  meaning: string;
  tags: string[];
};

export type ClassicCitation = {
  source: string;
  chapter: string;
  quote: string;
  meaning: string;
  matchedChars: string[];
};

export const CLASSICS_CORPUS: ClassicVerse[] = [
  // ---- 诗经 ----
  { id: "sj-1", source: "诗经", chapter: "郑风·野有蔓草", quote: "有美一人，清扬婉兮。", meaning: "赞眉目清澈明朗、神态温婉动人。", tags: ["清雅", "温润"] },
  { id: "sj-2", source: "诗经", chapter: "小雅·鹤鸣", quote: "鹤鸣于九皋，声闻于天。", meaning: "志向高远，声名自然远扬。", tags: ["大气", "明朗"] },
  { id: "sj-3", source: "诗经", chapter: "小雅·天保", quote: "如月之恒，如日之升。", meaning: "如上弦月渐盈，如朝日渐升，生机稳健。", tags: ["大气", "明朗"] },
  { id: "sj-4", source: "诗经", chapter: "小雅·天保", quote: "如松柏之茂，无不尔或承。", meaning: "像松柏常青茂盛，绵延承续。", tags: ["坚毅", "古意"] },
  { id: "sj-5", source: "诗经", chapter: "小雅·斯干", quote: "如竹苞矣，如松茂矣。", meaning: "根基稳固如竹丛，蓬勃茂盛如松林。", tags: ["坚毅", "大气"] },
  { id: "sj-6", source: "诗经", chapter: "小雅·鹿鸣", quote: "我有嘉宾，鼓瑟吹笙。", meaning: "待人以礼，和乐融洽，有君子风度。", tags: ["温润", "大气"] },
  { id: "sj-7", source: "诗经", chapter: "小雅·蓼萧", quote: "既见君子，其乐如何。", meaning: "见贤思齐，心境舒朗愉悦。", tags: ["温润", "明朗"] },
  { id: "sj-8", source: "诗经", chapter: "小雅·采薇", quote: "昔我往矣，杨柳依依。", meaning: "意境清隽含蓄，富有诗意画面感。", tags: ["清雅", "古意"] },
  { id: "sj-9", source: "诗经", chapter: "周南·关雎", quote: "窈窕淑女，君子好逑。", meaning: "气质端庄柔和，品行美好。", tags: ["温润", "清雅"] },
  { id: "sj-10", source: "诗经", chapter: "周南·桃夭", quote: "桃之夭夭，灼灼其华。", meaning: "明艳生机，如春日桃花初绽。", tags: ["明朗", "清雅"] },
  { id: "sj-11", source: "诗经", chapter: "卫风·淇奥", quote: "有匪君子，如切如磋，如琢如磨。", meaning: "君子自我修养，如切磋玉石般精进。", tags: ["书卷", "温润"] },
  { id: "sj-12", source: "诗经", chapter: "卫风·淇奥", quote: "瞻彼淇奥，绿竹猗猗。", meaning: "如淇水边修竹苍翠柔韧，气质清朗。", tags: ["清雅", "书卷"] },
  { id: "sj-13", source: "诗经", chapter: "秦风·蒹葭", quote: "蒹葭苍苍，白露为霜。", meaning: "秋水长天，清澄疏朗的古诗画面。", tags: ["清雅", "古意"] },
  { id: "sj-14", source: "诗经", chapter: "秦风·小戎", quote: "言念君子，温其如玉。", meaning: "品格温润如美玉，谦和而有光。", tags: ["温润", "书卷"] },
  { id: "sj-15", source: "诗经", chapter: "大雅·文王", quote: "穆穆文王，于缉熙敬止。", meaning: "光明磊落，敬慎自持。", tags: ["大气", "书卷"] },
  { id: "sj-16", source: "诗经", chapter: "大雅·抑", quote: "白圭之玷，尚可磨也。", meaning: "洁身自好，知错能改，砥砺品格。", tags: ["坚毅", "书卷"] },
  { id: "sj-17", source: "诗经", chapter: "大雅·荡", quote: "靡不有初，鲜克有终。", meaning: "勉励有始有终，做事踏实恒久。", tags: ["坚毅", "古意"] },
  { id: "sj-18", source: "诗经", chapter: "郑风·风雨", quote: "既见君子，云胡不夷。", meaning: "心境安然舒展，泰然自若。", tags: ["温润", "清雅"] },
  { id: "sj-19", source: "诗经", chapter: "邶风·凯风", quote: "凯风自南，吹彼棘心。", meaning: "和暖南风吹拂，象征温柔滋养与生机。", tags: ["温润", "明朗"] },
  { id: "sj-20", source: "诗经", chapter: "周颂·思文", quote: "思文后稷，克配彼天。", meaning: "文德深厚，胸怀宽广。", tags: ["大气", "古意"] },

  // ---- 楚辞 ----
  { id: "cc-1", source: "楚辞", chapter: "离骚", quote: "路漫漫其修远兮，吾将上下而求索。", meaning: "志向长远，不畏艰辛，勤于求知探索。", tags: ["坚毅", "大气"] },
  { id: "cc-2", source: "楚辞", chapter: "离骚", quote: "纷吾既有此内美兮，又重之以修能。", meaning: "既有内在美德，又勤于修习才能。", tags: ["书卷", "清雅"] },
  { id: "cc-3", source: "楚辞", chapter: "离骚", quote: "扈江离与辟芷兮，纫秋兰以为佩。", meaning: "以芳草兰芷为佩，寄托高洁清芳之志。", tags: ["清雅", "古意"] },
  { id: "cc-4", source: "楚辞", chapter: "九章·涉江", quote: "怀瑾握瑜兮，穷不知所示。", meaning: "怀藏美玉般的高洁品德与才学。", tags: ["书卷", "温润"] },
  { id: "cc-5", source: "楚辞", chapter: "九歌·云中君", quote: "与日月兮齐光。", meaning: "光明磊落，胸襟开阔。", tags: ["大气", "明朗"] },
  { id: "cc-6", source: "楚辞", chapter: "九歌·湘夫人", quote: "沅有芷兮澧有兰，思公子兮未敢言。", meaning: "芷兰芳馨，气质清雅含蓄。", tags: ["清雅", "古意"] },
  { id: "cc-7", source: "楚辞", chapter: "九歌·少司命", quote: "秋兰兮青青，绿叶兮紫茎。", meaning: "兰叶青翠生机盎然，清朗秀逸。", tags: ["清雅", "明朗"] },
  { id: "cc-8", source: "楚辞", chapter: "九辩", quote: "悲哉秋之为气也，萧瑟兮草木摇落而变衰。", meaning: "感怀四时流转，秋气清朗深邃。", tags: ["古意", "清雅"] },
  { id: "cc-9", source: "楚辞", chapter: "渔父", quote: "沧浪之水清兮，可以濯吾缨。", meaning: "水清自洁，心境澄明不受尘染。", tags: ["清雅", "书卷"] },
  { id: "cc-10", source: "楚辞", chapter: "远游", quote: "道可受兮，而不可传。", meaning: "重在亲身悟道与修持。", tags: ["古意", "书卷"] },

  // ---- 论语 ----
  { id: "ly-1", source: "论语", chapter: "雍也", quote: "质胜文则野，文胜质则史，文质彬彬，然后君子。", meaning: "内在质朴与外在文采相称，温润有度。", tags: ["书卷", "温润"] },
  { id: "ly-2", source: "论语", chapter: "雍也", quote: "知者乐水，仁者乐山。", meaning: "智者灵动如水，仁者沉稳如山。", tags: ["大气", "清雅"] },
  { id: "ly-3", source: "论语", chapter: "学而", quote: "礼之用，和为贵。", meaning: "处事重在和谐有度，温厚通达。", tags: ["温润", "大气"] },
  { id: "ly-4", source: "论语", chapter: "学而", quote: "学而时习之，不亦说乎。", meaning: "勤学常习，内心自得喜悦。", tags: ["书卷", "明朗"] },
  { id: "ly-5", source: "论语", chapter: "泰伯", quote: "士不可以不弘毅，任重而道远。", meaning: "气度弘大而意志坚毅，能担远任。", tags: ["坚毅", "大气"] },
  { id: "ly-6", source: "论语", chapter: "子罕", quote: "岁寒，然后知松柏之后凋也。", meaning: "逆境之中更显松柏般的定力与气节。", tags: ["坚毅", "古意"] },
  { id: "ly-7", source: "论语", chapter: "里仁", quote: "德不孤，必有邻。", meaning: "有德行的人从不孤单，自有同道相伴。", tags: ["温润", "坚毅"] },
  { id: "ly-8", source: "论语", chapter: "里仁", quote: "君子欲讷于言而敏于行。", meaning: "说话谨慎笃实，行动敏捷果断。", tags: ["坚毅", "书卷"] },
  { id: "ly-9", source: "论语", chapter: "子路", quote: "君子和而不同，小人同而不和。", meaning: "能与人和谐相处，同时保有独立判断。", tags: ["温润", "书卷"] },
  { id: "ly-10", source: "论语", chapter: "为政", quote: "温故而知新，可以为师矣。", meaning: "沉淀旧知而不断生发新见。", tags: ["书卷", "明朗"] },
  { id: "ly-11", source: "论语", chapter: "颜渊", quote: "君子敬而无失，与人恭而有礼。", meaning: "内心敬慎，待人谦恭有礼。", tags: ["温润", "古意"] },
  { id: "ly-12", source: "论语", chapter: "述而", quote: "志于道，据于德，依于仁，游于艺。", meaning: "立志大道，持守德仁，修习艺文。", tags: ["书卷", "大气"] },

  // ---- 周易 / 道德经 / 礼记 / 孟子 ----
  { id: "zy-1", source: "周易", chapter: "乾·象", quote: "天行健，君子以自强不息。", meaning: "如天体运行般刚健有力，自强进取。", tags: ["坚毅", "大气"] },
  { id: "zy-2", source: "周易", chapter: "坤·象", quote: "地势坤，君子以厚德载物。", meaning: "如大地宽厚包容，以德行承载万物。", tags: ["大气", "温润"] },
  { id: "zy-3", source: "周易", chapter: "谦·象", quote: "谦尊而光，卑而不可逾。", meaning: "谦虚之人反受敬重，品德自有光辉。", tags: ["温润", "书卷"] },
  { id: "zy-4", source: "周易", chapter: "泰·象", quote: "天地交而万物通也。", meaning: "气象通达舒泰，万物欣然生长。", tags: ["大气", "明朗"] },
  { id: "zy-5", source: "周易", chapter: "恒·象", quote: "君子以立不易方。", meaning: "确立方向后恒久坚持，不动摇。", tags: ["坚毅", "古意"] },
  { id: "zy-6", source: "周易", chapter: "革·象", quote: "君子豹变，其文蔚也。", meaning: "不断成长蜕变，文采渐趋丰蔚。", tags: ["书卷", "大气"] },
  { id: "zy-7", source: "周易", chapter: "渐·象", quote: "鸿渐于陆，其羽可用为仪。", meaning: "循序渐进，仪表端正可作表率。", tags: ["清雅", "古意"] },
  { id: "zy-8", source: "周易", chapter: "系辞上", quote: "一阴一阳之谓道。", meaning: "平衡生生，万物各得其宜。", tags: ["古意", "大气"] },
  { id: "dd-1", source: "道德经", chapter: "第八章", quote: "上善若水，水善利万物而不争。", meaning: "最高善行如水，润泽万物而不争强。", tags: ["温润", "清雅"] },
  { id: "dd-2", source: "道德经", chapter: "第十六章", quote: "致虚极，守静笃。", meaning: "心境清澄安静，笃守本心。", tags: ["清雅", "古意"] },
  { id: "dd-3", source: "道德经", chapter: "第三十三章", quote: "知人者智，自知者明。", meaning: "了解他人是智慧，看清自己是通明。", tags: ["书卷", "明朗"] },
  { id: "dd-4", source: "道德经", chapter: "第四十一章", quote: "大方无隅，大器晚成。", meaning: "真正格局宏大之人，厚积薄发。", tags: ["大气", "坚毅"] },
  { id: "lj-1", source: "礼记", chapter: "中庸", quote: "致中和，天地位焉，万物育焉。", meaning: "中正和谐，万物各安其位而生生不息。", tags: ["温润", "大气"] },
  { id: "lj-2", source: "礼记", chapter: "中庸", quote: "博学之，审问之，慎思之，明辨之，笃行之。", meaning: "求学与做事循序踏实，知行合一。", tags: ["书卷", "坚毅"] },
  { id: "lj-3", source: "礼记", chapter: "大学", quote: "大学之道，在明明德，在亲民，在止于至善。", meaning: "彰显光明美德，日日向善精进。", tags: ["大气", "书卷"] },
  { id: "lj-4", source: "礼记", chapter: "大学", quote: "静而后能安，安而后能虑，虑而后能得。", meaning: "心静方能安稳思考，进而有所收获。", tags: ["清雅", "温润"] },
  { id: "mz-1", source: "孟子", chapter: "公孙丑上", quote: "我善养吾浩然之气。", meaning: "涵养正直坦荡、光明充沛的胸襟。", tags: ["大气", "坚毅"] },
  { id: "mz-2", source: "孟子", chapter: "离娄上", quote: "诚者，天之道也；思诚者，人之道也。", meaning: "真诚是做人做事的根本准则。", tags: ["温润", "古意"] },
  { id: "zz-1", source: "庄子", chapter: "逍遥游", quote: "水击三千里，抟扶摇而上者九万里。", meaning: "气魄宏阔，志在远方高空。", tags: ["大气", "明朗"] },
  { id: "zz-2", source: "庄子", chapter: "天地", quote: "泰初有无，无有无名。", meaning: "格局辽远，溯本清源。", tags: ["古意", "清雅"] },

  // ---- 唐诗 ----
  { id: "ts-1", source: "唐诗", chapter: "王维·山居秋暝", quote: "明月松间照，清泉石上流。", meaning: "月色洒松、清泉漱石，澄澈宁静。", tags: ["清雅", "明朗"] },
  { id: "ts-2", source: "唐诗", chapter: "王勃·滕王阁序", quote: "落霞与孤鹜齐飞，秋水共长天一色。", meaning: "视野开阔壮丽，意境高朗。", tags: ["大气", "明朗"] },
  { id: "ts-3", source: "唐诗", chapter: "王勃·滕王阁序", quote: "星分翼轸，地接衡庐。", meaning: "山川星汉并举，稳重而有格局。", tags: ["大气", "古意"] },
  { id: "ts-4", source: "唐诗", chapter: "李白·行路难", quote: "长风破浪会有时，直挂云帆济沧海。", meaning: "乘风破浪，终有施展抱负之时。", tags: ["大气", "坚毅"] },
  { id: "ts-5", source: "唐诗", chapter: "李白·望庐山瀑布", quote: "飞流直下三千尺，疑是银河落九天。", meaning: "气象雄浑明丽，富有画面张力。", tags: ["大气", "明朗"] },
  { id: "ts-6", source: "唐诗", chapter: "杜甫·春夜喜雨", quote: "随风潜入夜，润物细无声。", meaning: "温和体贴，静默滋养他人。", tags: ["温润", "清雅"] },
  { id: "ts-7", source: "唐诗", chapter: "杜甫·望岳", quote: "会当凌绝顶，一览众山小。", meaning: "志向坚定，敢于攀登高峰。", tags: ["坚毅", "大气"] },
  { id: "ts-8", source: "唐诗", chapter: "王之涣·登鹳雀楼", quote: "欲穷千里目，更上一层楼。", meaning: "格局开阔，鼓励不断进取。", tags: ["大气", "明朗"] },
  { id: "ts-9", source: "唐诗", chapter: "刘禹锡·秋词", quote: "晴空一鹤排云上，便引诗情到碧霄。", meaning: "晴空昂扬，豁达明快。", tags: ["明朗", "大气"] },
  { id: "ts-10", source: "唐诗", chapter: "白居易·暮江吟", quote: "一道残阳铺水中，半江瑟瑟半江红。", meaning: "江水映霞，色泽温润宁静。", tags: ["温润", "清雅"] },
  { id: "ts-11", source: "唐诗", chapter: "孟郊·游子吟", quote: "谁言寸草心，报得三春晖。", meaning: "感念亲恩，温暖而有分量。", tags: ["温润", "明朗"] },
  { id: "ts-12", source: "唐诗", chapter: "张九龄·望月怀远", quote: "海上生明月，天涯共此时。", meaning: "辽阔清辉，寄托深情与格局。", tags: ["大气", "清雅"] },
  { id: "ts-13", source: "唐诗", chapter: "王维·竹里馆", quote: "独坐幽篁里，弹琴复长啸。", meaning: "竹林雅集，清逸自在。", tags: ["清雅", "书卷"] },
  { id: "ts-14", source: "唐诗", chapter: "孟浩然·春晓", quote: "夜来风雨声，花落知多少。", meaning: "春日清晨的自然生趣。", tags: ["明朗", "清雅"] },
  { id: "ts-15", source: "唐诗", chapter: "王维·送元二使安西", quote: "渭城朝雨浥轻尘，客舍青青柳色新。", meaning: "晨雨清尘，草木清新悦目。", tags: ["清雅", "明朗"] },

  // ---- 宋词与古文名篇 ----
  { id: "sc-1", source: "宋词", chapter: "苏轼·水调歌头", quote: "但愿人长久，千里共婵娟。", meaning: "祝愿平安长久，意境温柔开阔。", tags: ["温润", "大气"] },
  { id: "sc-2", source: "宋词", chapter: "苏轼·定风波", quote: "一蓑烟雨任平生。", meaning: "从容淡定，风雨中亦能安然前行。", tags: ["坚毅", "清雅"] },
  { id: "sc-3", source: "宋词", chapter: "苏轼·念奴娇", quote: "大江东去，浪淘尽，千古风流人物。", meaning: "江海浩荡，胸怀古今格局。", tags: ["大气", "古意"] },
  { id: "sc-4", source: "宋词", chapter: "苏轼·饮湖上初晴后雨", quote: "水光潋滟晴方好，山色空蒙雨亦奇。", meaning: "晴雨皆佳，心境明朗通透。", tags: ["明朗", "清雅"] },
  { id: "sc-5", source: "宋词", chapter: "辛弃疾·青玉案", quote: "众里寻他千百度，蓦然回首，那人却在，灯火阑珊处。", meaning: "沉静自持，不随波逐流。", tags: ["清雅", "书卷"] },
  { id: "sc-6", source: "宋词", chapter: "辛弃疾·西江月", quote: "稻花香里说丰年，听取蛙声一片。", meaning: "丰收安宁，质朴生机。", tags: ["明朗", "温润"] },
  { id: "sc-7", source: "宋词", chapter: "范仲淹·苏幕遮", quote: "碧云天，黄叶地，秋色连波，波上寒烟翠。", meaning: "天高水远，色泽清雅。", tags: ["清雅", "大气"] },
  { id: "gw-1", source: "岳阳楼记", chapter: "范仲淹", quote: "长烟一空，皓月千里，浮光跃金，静影沉璧。", meaning: "月色澄明，动静相宜，气象万千。", tags: ["清雅", "明朗"] },
  { id: "gw-2", source: "岳阳楼记", chapter: "范仲淹", quote: "先天下之忧而忧，后天下之乐而乐。", meaning: "心怀家国，格局宽大而有担当。", tags: ["大气", "坚毅"] },
  { id: "gw-3", source: "爱莲说", chapter: "周敦颐", quote: "出淤泥而不染，濯清涟而不妖。", meaning: "保持清白本心，洁净而不张扬。", tags: ["清雅", "坚毅"] },
  { id: "gw-4", source: "陋室铭", chapter: "刘禹锡", quote: "山不在高，有仙则名。水不在深，有龙则灵。", meaning: "重内在精神与气质，不慕浮华。", tags: ["书卷", "清雅"] },
  { id: "gw-5", source: "兰亭集序", chapter: "王羲之", quote: "天朗气清，惠风和畅。", meaning: "晴空朗润，微风和煦，寓意舒展顺遂。", tags: ["明朗", "清雅"] },
  { id: "gw-6", source: "兰亭集序", chapter: "王羲之", quote: "崇山峻岭，茂林修竹。", meaning: "山林清茂，气质挺拔修长。", tags: ["清雅", "大气"] },
  { id: "gw-7", source: "诫子书", chapter: "诸葛亮", quote: "非淡泊无以明志，非宁静无以致远。", meaning: "心境淡泊宁静，志向方能长远通达。", tags: ["书卷", "清雅"] },
  { id: "gw-8", source: "桃花源记", chapter: "陶渊明", quote: "芳草鲜美，落英缤纷。", meaning: "清新优美，如沐春风。", tags: ["清雅", "明朗"] },
  { id: "gw-9", source: "醉翁亭记", chapter: "欧阳修", quote: "林壑尤美，望之蔚然而深秀者。", meaning: "林木丰茂深秀，意境温厚。", tags: ["温润", "清雅"] },
  { id: "gw-10", source: "归去来兮辞", chapter: "陶渊明", quote: "木欣欣以向荣，泉涓涓而始流。", meaning: "万物蓬勃向荣，清泉初涌生机盎然。", tags: ["明朗", "温润"] },
];

/**
 * 根据名字用字与气质检索真实古典文献原句。
 * 优先返回同句命中 2 字及以上的原句，其次为单字命中+气质匹配；无命中则返回空数组，绝不杜撰。
 */
export function retrieveClassics({
  chars,
  style,
  limit = 2,
}: {
  chars: string[];
  style?: string;
  limit?: number;
}): ClassicCitation[] {
  const uniqueChars = Array.from(
    new Set(chars.map((ch) => ch.trim()).filter((ch) => ch.length > 0 && /\p{Script=Han}/u.test(ch))),
  );
  if (uniqueChars.length === 0 || limit <= 0) return [];

  const ranked: Array<{ score: number; verse: ClassicVerse; matchedChars: string[] }> = [];
  for (const verse of CLASSICS_CORPUS) {
    const matchedChars = uniqueChars.filter((ch) => verse.quote.includes(ch));
    if (matchedChars.length === 0) continue;

    let score = matchedChars.length >= 2 ? 100 + matchedChars.length * 25 : 20;
    if (style && style !== "不限" && verse.tags.includes(style)) score += 12;
    score += Math.max(0, 20 - verse.quote.length) * 0.2;
    ranked.push({ score, verse, matchedChars });
  }

  ranked.sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const out: ClassicCitation[] = [];
  for (const item of ranked) {
    const key = `${item.verse.source}|${item.verse.chapter}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      source: item.verse.source,
      chapter: item.verse.chapter,
      quote: item.verse.quote,
      meaning: item.verse.meaning,
      matchedChars: item.matchedChars,
    });
    if (out.length >= limit) break;
  }
  return out;
}
