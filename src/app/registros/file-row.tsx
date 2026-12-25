import { Row } from "@/components/block";
import { Stamp } from "@/components/card";
import { Icon } from "@/components/icons";
import { Picture } from "@/components/picture";
import { PHOTO_STAND } from "@/components/stand";
import { fileMeta, storedKind } from "@/lib/files";

const PdfTile = () => (
  <Stamp size="size-12">
    <Icon name="pdf" size={20} />
    <span className="text-nav leading-none">PDF</span>
  </Stamp>
);

/** One file of a record, or of one that is being written: its picture, its whole name, what it is, and what may be done to it. */
export function FileRow({ name, type, size, thumb, href, trail }: { name: string; type: string | null; size: number | null; thumb: string | null; href?: string; trail: React.ReactNode }) {
  return (
    <Row
      href={href}
      out
      picture={storedKind(type) === "pdf" ? <PdfTile /> : <Picture src={thumb} stand={PHOTO_STAND} className="size-12 rounded-field" />}
      title={name}
      meta={fileMeta({ mime_type: type, size_bytes: size })}
      trail={<div className="relative z-over">{trail}</div>}
    />
  );
}
