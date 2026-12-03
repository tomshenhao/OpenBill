export const housePdfDiagnosticCopy = {
  en: {
    title: "Local AMI extraction diagnostics", enable: "Collect diagnostics on the next PDF upload",
    privacy: "The diagnostic report contains counts, relative positions and rule outcomes. Copy only the diagnostic report when sharing findings.",
    none: "No diagnostic report collected yet.", page: "PDF page", label: "Label detected",
    raw: "Direct match in PDF text items", layout: "Match after layout reconstruction", attempts: "Candidate observations",
    noPage: "No source page identified", same: "Same row", nearby: "Nearby row", offset: "horizontal offset in points",
    visible: "Visible in the confirmed review", export: "Privacy-safe diagnostic JSON", yes: "Yes", no: "No",
    item: "Text items", kept: "Positionable items", rows: "Visual rows", limited: "Direct label scan capped",
  },
  zh: {
    title: "本地 AMI 提取诊断", enable: "在下一次选择 PDF 文件时收集诊断信息",
    privacy: "诊断报告仅包含计数、相对位置和规则结果。分享时请只复制诊断报告。",
    none: "尚未收集诊断报告。", page: "PDF 页码", label: "检测到字段标签",
    raw: "在 PDF 文本项中直接匹配", layout: "在重建版面后匹配", attempts: "候选项观察次数",
    noPage: "未识别来源页", same: "同一行", nearby: "邻近行", offset: "水平偏移量（点）",
    visible: "在确认后的解读中显示", export: "隐私安全诊断 JSON", yes: "是", no: "否",
    item: "文本项", kept: "可定位文本项", rows: "重建行数", limited: "直接标签扫描达到上限",
  },
} as const;
