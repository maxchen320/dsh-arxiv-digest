#!/usr/bin/env python3
"""
dsh-arxiv-digest · PDF 图文提取引擎
用法: python extract_pdf.py <pdf_path> <assets_dir> [--json-out <path>] [--max-figures 8]

能力:
  1. 全文提取(pymupdf4llm → Markdown, 供 LLM 深度解读)
  2. 高清插图提取(216 DPI):
     - 栅格图通道: 页面上大尺寸位图(过滤小图标/装饰)
     - 矢量图通道: PDF 矢量绘图聚类(matplotlib/绘制的架构图)
     - 图注锚定兜底: "Figure N" 下方无候选时, 向上扩展区域渲染
     - 文本密度过滤: 疑似表格/纯文本段(>150 词)不当作插图
  3. 图注关联: 就近匹配 "Figure N: ..." 行, 附带 caption
输出: <assets_dir>/extract.json + fig-*.png
"""
import json
import os
import re
import sys

import pymupdf

FIG_RE = re.compile(r"^(?:Figure|Fig\.?|图)\s*(\d+)", re.I)
MIN_RASTER_PX = 240          # 栅格图两边至少 240px, 过滤小图标
MIN_AREA_RATIO = 0.055       # 页面占比下限
MAX_AREA_RATIO = 0.93        # 铺满整页的边框/背景不算图
MAX_WORDS_IN_REGION = 150    # 文本词数过多 => 表格/正文, 不算插图
MERGE_MARGIN = 12            # 矢量路径聚类合并边距(pt)
ZOOM = 3.0                   # 216 DPI
MAX_FIG_WIDTH_PX = 2600      # 渲染宽度上限


def rect_area(r):
    return max(0.0, r[2] - r[0]) * max(0.0, r[3] - r[1])


def rects_overlap_grown(a, b, margin):
    return (a[0] - margin < b[2] and b[0] - margin < a[2]
            and a[1] - margin < b[3] and b[1] - margin < a[3])


def merge_rects(rects, margin=MERGE_MARGIN):
    rects = [list(r) for r in rects]
    changed = True
    while changed:
        changed = False
        out = []
        while rects:
            r = rects.pop()
            merged = False
            for o in out:
                if rects_overlap_grown(r, o, margin):
                    o[0] = min(o[0], r[0]); o[1] = min(o[1], r[1])
                    o[2] = max(o[2], r[2]); o[3] = max(o[3], r[3])
                    merged = True; changed = True
                    break
            if not merged:
                out.append(r)
        rects = out
    return rects


def page_lines(page):
    lines = []
    try:
        d = page.get_text("dict")
    except Exception:
        return lines
    for block in d.get("blocks", []):
        if block.get("type") != 0:
            continue
        for line in block.get("lines", []):
            text = "".join(s.get("text", "") for s in line.get("spans", [])).strip()
            if text:
                lines.append({"text": text, "bbox": list(line["bbox"])})
    return lines


def words_in_rect(page, rect):
    try:
        return len(page.get_text("words", clip=pymupdf.Rect(rect)))
    except Exception:
        return 0


def collect_candidates(page, pageno):
    """返回该页的候选插图矩形(合并后), 附来源"""
    pw, ph = page.rect.width, page.rect.height
    page_area = pw * ph
    cands = []

    # 1) 栅格图通道
    try:
        for info in page.get_image_info():
            w, h = int(info.get("width", 0)), int(info.get("height", 0))
            bbox = info.get("bbox")
            if not bbox or w < MIN_RASTER_PX or h < MIN_RASTER_PX:
                continue
            r = list(bbox)
            if rect_area(r) / page_area < MIN_AREA_RATIO * 0.7:
                continue
            cands.append({"rect": r, "source": "raster"})
    except Exception:
        pass

    # 2) 矢量图通道
    try:
        drawings = page.get_drawings()
        rects = []
        for d_ in drawings[:400]:
            r = d_.get("rect")
            if r is None:
                continue
            r = [r.x0, r.y0, r.x1, r.y1]
            ratio = rect_area(r) / page_area
            if ratio < MIN_AREA_RATIO or ratio > MAX_AREA_RATIO:
                continue
            # 细长分隔线/页眉线排除: 高或宽 < 8pt 且另一边超长
            rh, rw = r[3] - r[1], r[2] - r[0]
            if (rh < 8 and rw > pw * 0.8) or (rw < 8 and rh > ph * 0.8):
                continue
            rects.append(r)
        merged = merge_rects(rects)
        for r in merged:
            ratio = rect_area(r) / page_area
            if ratio < MIN_AREA_RATIO or ratio > MAX_AREA_RATIO:
                continue
            cands.append({"rect": r, "source": "vector"})
    except Exception:
        pass

    # 3) 图注锚定兜底
    caps = find_captions(page)
    for cap in caps:
        cb = cap["bbox"]
        overlapped = any(
            not (c["rect"][2] < cb[0] or c["rect"][0] > cb[2]
                 or c["rect"][3] < cb[1] - 160 or c["rect"][1] > cb[3] + 4)
            for c in cands
        )
        if overlapped:
            continue
        x0, x1 = 46.0, pw - 46.0
        y1 = max(cb[1] - 4, 60.0)
        y0 = max(60.0, cb[1] - 300.0)
        r = [x0, y0, x1, y1]
        if rect_area(r) / page_area >= MIN_AREA_RATIO:
            cands.append({"rect": r, "source": "caption-anchor"})

    # 合并相互重叠的候选(栅格可能在矢量簇内部)
    merged_all = []
    for c in cands:
        dup = False
        for m in merged_all:
            if rects_overlap_grown(c["rect"], m["rect"], 6):
                m["rect"] = [
                    min(m["rect"][0], c["rect"][0]), min(m["rect"][1], c["rect"][1]),
                    max(m["rect"][2], c["rect"][2]), max(m["rect"][3], c["rect"][3]),
                ]
                m["source"] = m["source"] + "+" + c["source"] if c["source"] not in m["source"] else m["source"]
                dup = True
                break
        if not dup:
            merged_all.append(c)
    return merged_all, caps


def find_captions(page):
    caps = []
    for ln in page_lines(page):
        m = FIG_RE.match(ln["text"])
        if m:
            caps.append({"num": int(m.group(1)), "text": ln["text"][:260], "bbox": ln["bbox"]})
    return caps


def attach_captions(figures, caps):
    for fig in figures:
        fr = fig["_rect"]
        best, best_d = None, 1e9
        for cap in caps:
            cb = cap["bbox"]
            # 图注通常在图下方; 允许上方 40pt
            dy = cb[1] - fr[3]
            if dy < -46 or dy > 170:
                continue
            xov = min(fr[2], cb[2]) - max(fr[0], cb[0])
            if xov < 40:
                continue
            if abs(dy) < best_d:
                best_d, best = abs(dy), cap
        fig["caption"] = best["text"] if best else ""
    return figures


def main():
    args = sys.argv[1:]
    if len(args) < 2:
        print("usage: extract_pdf.py <pdf> <assets_dir> [--json-out p] [--max-figures n]", file=sys.stderr)
        sys.exit(2)
    pdf_path, assets_dir = args[0], args[1]
    json_out = os.path.join(assets_dir, "extract.json")
    max_figures = 8
    if "--json-out" in args:
        json_out = args[args.index("--json-out") + 1]
    if "--max-figures" in args:
        max_figures = int(args[args.index("--max-figures") + 1])

    os.makedirs(assets_dir, exist_ok=True)
    doc = pymupdf.open(pdf_path)

    # ---- 1) 全文 Markdown ----
    text_md = ""
    try:
        import pymupdf4llm
        text_md = pymupdf4llm.to_markdown(doc)
    except Exception:
        try:
            text_md = "\n\n".join(p.get_text("text") for p in doc)
        except Exception:
            text_md = ""
    text_md = (text_md or "")[:500000]

    # ---- 2) 插图候选 ----
    figures = []
    for pageno in range(len(doc)):
        if len(figures) > max_figures * 3:
            break
        page = doc[pageno]
        cands, caps = collect_candidates(page, pageno)
        for c in cands:
            r = c["rect"]
            if words_in_rect(page, r) > MAX_WORDS_IN_REGION:
                continue  # 表格/正文密度
            zoom = ZOOM
            w_pt, h_pt = r[2] - r[0], r[3] - r[1]
            if w_pt * zoom > MAX_FIG_WIDTH_PX:
                zoom = max(1.6, MAX_FIG_WIDTH_PX / w_pt)
            try:
                pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=pymupdf.Rect(r))
            except Exception:
                continue
            if pix.width < 160 or pix.height < 120:
                continue
            idx = len(figures) + 1
            fname = f"fig-p{pageno + 1}-{idx}.png"
            pix.save(os.path.join(assets_dir, fname))
            figures.append({
                "file": fname, "page": pageno + 1, "source": c["source"],
                "width": pix.width, "height": pix.height,
                "area_pt": round(rect_area(r), 1),
                "caption": "", "_rect": r,
            })

    # ---- 3) 排序 / 截断 / 图注 ----
    figures.sort(key=lambda f: (-f["area_pt"], f["page"]))
    figures = figures[:max_figures]
    figures.sort(key=lambda f: (f["page"], f["_rect"][1]))
    all_caps = []
    for pageno in range(len(doc)):
        all_caps.extend(find_captions(doc[pageno]))
    attach_captions(figures, all_caps)
    for f in figures:
        if not f["caption"]:
            f["caption"] = f"Figure (page {f['page']}, {f['source']})"
        del f["_rect"]

    result = {"pages": len(doc), "text": text_md, "figures": figures}
    with open(json_out, "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False)
    print("OK pages=%d text=%d figures=%d -> %s" % (len(doc), len(text_md), len(figures), json_out))


if __name__ == "__main__":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass
    main()
