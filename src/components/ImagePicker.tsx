"use client";
import { useRef, useState } from "react";
import Icon from "./Icon";

async function compress(file: File, maxSide: number, square: boolean, quality: number): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = square ? Math.min(bmp.width, bmp.height) : 0;
  const sx = square ? (bmp.width - side) / 2 : 0, sy = square ? (bmp.height - side) / 2 : 0;
  const sw = square ? side : bmp.width, sh = square ? side : bmp.height;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const c = document.createElement("canvas");
  c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
  c.getContext("2d")!.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const toBlob = (type: string) => new Promise<Blob | null>((r) => c.toBlob(r, type, quality));
  const webp = await toBlob("image/webp");
  return webp && webp.type === "image/webp" ? webp : (await toBlob("image/jpeg"))!;
}

type Props = { name: string; required?: boolean; square?: boolean; maxSide?: number; initialSrc?: string; label?: string; camera?: boolean };

/** Camera or file in, small WebP out. The compressed file is what the form submits. */
export default function ImagePicker({ name, required, square = false, maxSide = 600, initialSrc, label = "Photo", camera = true }: Props) {
  const out = useRef<HTMLInputElement>(null);
  const outThumb = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState(initialSrc);
  const [info, setInfo] = useState("");
  const [err, setErr] = useState("");

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErr("");
    try {
      const blob = await compress(f, maxSide, square, 0.8);
      const file = new File([blob], `${name}.${blob.type === "image/webp" ? "webp" : "jpg"}`, { type: blob.type });
      const dt = new DataTransfer();
      dt.items.add(file);
      out.current!.files = dt.files;
      if (square) {
        // a tiny copy for lists
        const t = await compress(f, 96, true, 0.7);
        const dt2 = new DataTransfer();
        dt2.items.add(new File([t], `${name}_thumb.${t.type === "image/webp" ? "webp" : "jpg"}`, { type: t.type }));
        outThumb.current!.files = dt2.files;
      }
      setSrc(URL.createObjectURL(blob));
      setInfo(`${Math.round(blob.size / 1024)} KB`);
    } catch {
      setErr("That file could not be read as a picture. Try another.");
    }
  }

  return (
    <div>
      <span className="label">{label}{required && " (required)"}</span>
      <div className="flex items-center gap-4">
        <div className={`grid size-24 shrink-0 place-items-center overflow-hidden border border-line bg-canvas text-mute ${square ? "rounded-full" : "rounded-lg"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {src ? <img src={src} alt="" className="size-full object-cover" /> : <Icon name="camera" size={28} />}
        </div>
        <div className="flex flex-wrap gap-2">
          {camera && (
            <label className="btn btn-sm cursor-pointer"><Icon name="camera" size={16} />Take photo
              <input type="file" accept="image/*" capture="user" className="sr-only" onChange={onPick} />
            </label>
          )}
          <label className="btn btn-sm cursor-pointer">{camera ? "Upload" : "Choose file"}
            <input type="file" accept="image/*" className="sr-only" onChange={onPick} />
          </label>
        </div>
      </div>
      <input ref={out} type="file" name={name} className="sr-only" tabIndex={-1} aria-label={label} />
      {square && <input ref={outThumb} type="file" name={`${name}_thumb`} className="sr-only" tabIndex={-1} aria-hidden="true" />}
      {info && <p className="muted mt-1">Saved size {info}</p>}
      {err && <p role="alert" className="mt-1 text-sm text-bad">{err}</p>}
    </div>
  );
}
