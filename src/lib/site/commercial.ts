export const COMMERCIAL = {
  wechat: (import.meta.env.VITE_CONTACT_WECHAT as string | undefined)?.trim() || "",
  xiaohongshu: (import.meta.env.VITE_CONTACT_XHS as string | undefined)?.trim() || "",
  serviceTitle: "需要结合父母生辰、家族辈分一对一精取？",
  serviceDesc:
    "工具先帮你把好音律、五行、典籍出处与避坑关；如需结合全家信息定制完整《命名说明书》，可联系问道人工精修。",
  hideLiuyao: import.meta.env.VITE_HIDE_LIUYAO === "true",
} as const;
