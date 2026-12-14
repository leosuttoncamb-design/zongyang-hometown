/**
 * 拾趣配图的客户端预处理。
 *
 * 和 avatarImage.js 的区别：头像裁成 360 见方，这里要保留原比例——风景、路边小事
 * 裁成方块就没法看了。长边压到 1600px 再转 JPEG，手机直出的照片大多能从几 MB
 * 降到几百 KB，既压在服务端 2MB 的单图上限内，也不会让一条九图的请求撑爆
 * express 的 35mb 请求体。
 */

const MAX_EDGE = 1600;
const QUALITY = 0.85;

export async function fileToPostImageDataUrl(file) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('请选择图片文件');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('图片太大，请选择 12MB 以内的图片');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('图片读取失败'));
      img.src = objectUrl;
    });

    const { naturalWidth: w, naturalHeight: h } = image;
    if (!w || !h) throw new Error('图片读取失败');

    const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/jpeg', QUALITY);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
