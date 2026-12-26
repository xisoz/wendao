// 黄历：lunar-javascript 本地计算。移植自 wx-autoreply/lib/xuan.js 的 huangli。
import { Solar } from "lunar-javascript";
import { bjToday, parseYmd, shiftDay, ymd } from "./date.ts";

export { bjToday, parseYmd, shiftDay, ymd };

export function huangli(date: { y: number; m: number; d: number }) {
  const { y, m, d } = date;
  const solar = Solar.fromYmd(y, m, d);
  const l = solar.getLunar();
  const jq: string = l.getJieQi();
  return {
    date: ymd(date),
    week: "日一二三四五六"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()],
    lunar: `${l.getMonthInChinese()}月${l.getDayInChinese()}`,
    ganzhi: { year: l.getYearInGanZhi() as string, month: l.getMonthInGanZhi() as string, day: l.getDayInGanZhi() as string },
    shengxiao: l.getYearShengXiao() as string,
    jieqi: jq || null,
    yi: l.getDayYi() as string[],
    ji: l.getDayJi() as string[],
    chong: `冲${l.getDayChongDesc()}`,
    sha: `煞${l.getDaySha()}`,
    tianshen: `${l.getDayTianShen()}（${l.getDayTianShenLuck()}）`,
    zhixing: `${l.getZhiXing()}日`,
    pengzu: [l.getPengZuGan() as string, l.getPengZuZhi() as string],
    xiu: `${l.getXiu()}宿（${l.getXiuLuck()}）`,
    nayin: l.getDayNaYin() as string,
    jishen: (l.getDayJiShen() as string[]).slice(0, 6),
    xiongsha: (l.getDayXiongSha() as string[]).slice(0, 6),
    basis: [
      "干支：年柱以立春换年，月柱以节换月，日柱按六十甲子连续纪日（lunar-javascript 计算）。",
      "宜忌：依《协纪辨方书》以建除十二值、神煞吉凶综合推出，各家通书略有出入。",
      "冲煞：日支所冲之生肖，煞方依日支三合局所克之方。",
      "值神：黄道六神（青龙、明堂、金匮、天德、玉堂、司命）为吉，黑道六神为凶。",
      "彭祖百忌：按日干、日支各一句的古代禁忌口诀，作民俗了解。",
    ],
  };
}
