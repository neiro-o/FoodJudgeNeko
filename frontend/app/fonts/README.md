# Web font subsets

## Answer numerals

`mtv2-answers.woff2` contains two original, equal-width glyphs for the answer
and AI badges. The font covers only 1 and 2. The badges keep their numeric
text for copying, assistive technology and fallback rendering.

## Handwriting

`mtv2-handwriting-subset.woff2` is a web-only subset generated from
LXGW WenKai Lite Regular v1.522. The upstream source is distributed under
the SIL Open Font License 1.1; the complete license is included in `OFL.txt`.

Upstream source:
https://github.com/lxgw/LxgwWenKai-Lite/releases/tag/v1.522

Source SHA-256:
`140c99ba4e28e817cec49bf82a0c5fcdc4fe633fb9dfda16d0ee8d59a8545f15`

The subset contains only the characters used by `.search-scribble`,
`.search-footer-note`, and `.auth-kicker`. If those strings change, regenerate
the subset from the licensed source and update this note.

## Noto Sans SC / Noto Serif SC

`noto-sans-sc-ui.woff2` and `noto-serif-sc-ui.woff2` are web-only variable-font
subsets generated from the Noto CJK SC variable fonts. They are built into the
app so `next build` does not depend on fonts.googleapis.com.

Upstream sources:

- https://github.com/notofonts/noto-cjk/raw/main/Sans/Variable/TTF/Subset/NotoSansSC-VF.ttf
- https://github.com/notofonts/noto-cjk/raw/main/Serif/Variable/TTF/Subset/NotoSerifSC-VF.ttf

Copyright notices from the fonts:

- Noto Sans SC: © 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'.
- Noto Serif SC: © 2017-2024 Adobe (http://www.adobe.com/).

Both are licensed under the SIL Open Font License 1.1; see `OFL-Noto.txt`.

The subsets contain the characters used by the frontend source. Characters
outside the subset (for example rare glyphs in user comments) fall back to the
next font in the CSS stack. Regenerate after adding UI text:

```bash
pyftsubset NotoSansSC-VF.ttf --text-file=ui-chars.txt --flavor=woff2 \
  --output-file=noto-sans-sc-ui.woff2 --layout-features='*' --no-hinting
pyftsubset NotoSerifSC-VF.ttf --text-file=ui-chars.txt --flavor=woff2 \
  --output-file=noto-serif-sc-ui.woff2 --layout-features='*' --no-hinting
```

## Interface type

Inter Latin v21 and Noto Sans SC v41 are variable WOFF2 files obtained from
[Google Fonts CSS2](https://developers.google.com/fonts/docs/css2) and served
locally. Both requests use `wght@400..900` and `display=swap`.
Inter covers Latin text and tabular numerals. Its license is in
`OFL-Inter.txt` (Copyright 2016 The Inter Project Authors).
Noto Sans SC uses the Noto license and notice above.

The Noto Sans SC core file uses the API's `text` parameter with these distinct
characters from the home, navigation and search screens.

```
掉心搜题查询用户排行榜统计中小美输入目关键词或粘贴评价内容后加空格和日期可精确索，如「外卖」最近上传积分与额度本周得当前论获赞你的胆子真是肥嘟！哦哟了选择结果不一致进去瞧缅怀团主播乐欧登录注册站点设置。
```

Keep the core unicode range in `type.css` synchronized with the CSS returned by
the API. The broader UI subset is a fallback for screens with additional text.
Only static interface copy was submitted to the font API. No user content or
runtime requests go to Google.

## MTV2 Titles

`mtv2-titles.woff2` combines six distinct glyphs from two SIL OFL 1.1
families. Both subsets were downloaded through the Google Fonts CSS2 API
using the indicated text. The unmodified outlines and advances share
1000 units per em and are repackaged with FontTools under a new name.

- [ZCOOL KuaiLe](https://fonts.google.com/specimen/ZCOOL+KuaiLe) v22 for 掉心心. See `OFL-ZCOOL-KuaiLe.txt`.
- [Ma Shan Zheng](https://fonts.google.com/specimen/Ma+Shan+Zheng) v18 for 小美搜题. See `OFL-Ma-Shan-Zheng.txt`.

Use only for brand text and the search heading at weight 400.
