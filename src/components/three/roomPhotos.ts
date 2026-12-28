import { getImageProps } from "next/image";
import * as T from "three";
import type { furnish } from "./cozyFurniture";
import { IS_DEV_MODE } from "./rigConfig";

export function roomImageUrl(url: string, compact: boolean) {
  if (!compact || IS_DEV_MODE || !/^\/images\/[^?#]+\.(png|jpe?g)$/i.test(url)) return url;
  // Use Next's 2x source for small frames. The texture's intrinsic aspect is preserved.
  return getImageProps({ src: url, alt: "", width: 384, height: 384 }).props.src;
}

function cover(tex: T.Texture<HTMLCanvasElement | HTMLImageElement>, aspect: number) {
  const ratio = tex.image.width / tex.image.height / aspect;
  tex.repeat.set(Math.min(1, 1 / ratio), Math.min(1, ratio));
  tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function roomPhotos({ photos, print }: ReturnType<typeof furnish>, compact: boolean) {
  const loader = new T.TextureLoader();
  const urls: string[] = [];
  const frames = photos.map((mesh) => {
    const material = mesh.material as T.MeshBasicMaterial;
    const { width, height } = mesh.geometry.parameters;
    const aspect = width / height;
    const fallback = cover(print.clone(), aspect);
    material.map = fallback;
    return { material, aspect, fallback };
  });
  let disposed = false;
  return {
    update(sources: string[] = []) {
      frames.forEach(({ material, aspect, fallback }, i) => {
        const url = sources[i] || "";
        if (urls[i] === url) return;
        urls[i] = url;
        if (material.map !== fallback) material.map?.dispose();
        material.map = fallback;
        if (!url) return;
        loader.load(roomImageUrl(url, compact), (tex) => {
          if (disposed || url !== urls[i]) {
            tex.dispose();
            return;
          }
          if (material.map !== fallback) material.map?.dispose();
          material.map = cover(tex, aspect);
        });
      });
    },
    dispose() {
      disposed = true;
      frames.forEach(({ fallback }) => fallback.dispose());
      print.dispose();
    },
  };
}
