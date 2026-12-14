import React from 'react';

/**
 * 站内图标。图形是 `public/icons/` 下的 PNG（256×256、透明底的线性图标）。
 *
 * 默认不是把图片贴上去，而是**拿它当蒙版**（CSS mask）、颜色取 currentColor ——
 * 同一个文件因此能在浅底、深底、彩色按钮里各自跟着文字变色，不必为每种底色
 * 各存一张图。需要保留原图配色（金色皇冠这类）时传 `original`。
 *
 * 尺寸一律由 className 给（`h-4 w-4` 等），和站内其它 svg 图标的用法保持一致。
 */
export default function Icon({ name, className = 'h-4 w-4', original = false, style }) {
  const url = `/icons/${name}.png`;

  if (original) {
    return <img src={url} alt="" aria-hidden="true" className={`shrink-0 object-contain ${className}`} style={style} />;
  }

  return (
    <span
      aria-hidden="true"
      className={`zy-icon ${className}`}
      style={{ '--zy-icon': `url("${url}")`, ...style }}
    />
  );
}
