/**
 * 把用户选中的图片裁成正方形、压到 360px 的 JPEG data URL。
 * 头像上传（顶栏账户面板、个性页）都走这里，保证两处行为一致。
 */
export async function fileToAvatarDataUrl(file) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('请选择图片文件');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('图片太大，请选择 6MB 以内的图片');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('图片读取失败'));
      img.src = imageUrl;
    });

    const size = 360;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const sx = (image.naturalWidth - side) / 2;
    const sy = (image.naturalHeight - side) / 2;
    ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
