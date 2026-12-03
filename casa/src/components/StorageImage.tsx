import type { ImgHTMLAttributes } from "react";
import { useSignedStorageUrl } from "@/lib/storageUrl";

/**
 * An `<img>` for an address that may point into private storage.
 * Renders nothing until a loadable address is known.
 */
export function StorageImage({ src, alt = "", ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string | null | undefined }) {
  const resolved = useSignedStorageUrl(src);
  if (!resolved) return null;
  return <img src={resolved} alt={alt} {...rest} />;
}
