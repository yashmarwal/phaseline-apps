"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { showWithHistory } from "@/lib/dialog-history";

/** Scales a decoded picture down (and crops it square if asked) into a small WebP, or JPEG where WebP is not supported. The picture is decoded once by the caller and reused for the thumbnail. */
async function compress(bmp: ImageBitmap, maxSide: number, square: boolean, quality: number): Promise<Blob> {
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

  const cam = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const nativeCam = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user"); // the selfie camera first, because most photos are of the person at the desk

  const stopCam = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };
  useEffect(() => stopCam, []);

  /** Opens the camera inside the page. Leaving for the phone's camera app can make the browser reload the form and lose it, so that is only the fallback. */
  async function startStream(mode: "user" | "environment") {
    stopCam();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      if (!cam.current?.open) { s.getTracks().forEach((t) => t.stop()); return; }
      stream.current = s;
      setFacing(mode);
      if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
    } catch {
      cam.current?.close();
      nativeCam.current?.click(); // camera blocked or missing: let the phone's own camera app take the picture
    }
  }

  async function openCam() {
    if (!navigator.mediaDevices?.getUserMedia) { nativeCam.current?.click(); return; }
    showWithHistory(cam.current);
    await startStream("user");
  }

  async function snap() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    const side = Math.min(v.videoWidth, v.videoHeight, 1024);
    c.width = c.height = side;
    c.getContext("2d")!.drawImage(v, (v.videoWidth - Math.min(v.videoWidth, v.videoHeight)) / 2, (v.videoHeight - Math.min(v.videoWidth, v.videoHeight)) / 2, Math.min(v.videoWidth, v.videoHeight), Math.min(v.videoWidth, v.videoHeight), 0, 0, side, side);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
    cam.current?.close();
    if (blob) await takeFile(new File([blob], "camera.jpg", { type: "image/jpeg" }));
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) await takeFile(f);
  }

  async function takeFile(f: File) {
    setErr("");
    let bmp: ImageBitmap | undefined;
    try {
      bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
      const blob = await compress(bmp, maxSide, square, 0.8);
      const file = new File([blob], `${name}.${blob.type === "image/webp" ? "webp" : "jpg"}`, { type: blob.type });
      const dt = new DataTransfer();
      dt.items.add(file);
      out.current!.files = dt.files;
      if (square) {
        // a tiny copy for lists
        const t = await compress(bmp, 96, true, 0.7);
        const dt2 = new DataTransfer();
        dt2.items.add(new File([t], `${name}_thumb.${t.type === "image/webp" ? "webp" : "jpg"}`, { type: t.type }));
        outThumb.current!.files = dt2.files;
      }
      setSrc(URL.createObjectURL(blob));
      setInfo(`${Math.round(blob.size / 1024)} KB`);
    } catch {
      setErr("That file could not be read as a picture. Try another.");
    } finally {
      bmp?.close();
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
            <>
              <button type="button" className="btn btn-sm" onClick={openCam}><Icon name="camera" size={16} />Take photo</button>
              <input ref={nativeCam} type="file" accept="image/*" capture="user" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onPick} />
            </>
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
      {camera && (
        <dialog ref={cam} className="sheet" closedby="any" aria-label="Take a photo" onClose={stopCam}>
          <div className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Take a photo</h2>
              <button type="button" className="btn btn-sm" aria-label="Close camera" onClick={() => cam.current?.close()}><Icon name="x" size={18} /></button>
            </div>
            <video ref={video} playsInline muted className={`mx-auto aspect-square w-full max-w-sm rounded-xl bg-canvas object-cover ${facing === "user" ? "[transform:scaleX(-1)]" : ""}`} />
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
              <button type="button" className="btn btn-primary" onClick={snap}><Icon name="camera" size={18} />Capture</button>
              <button type="button" className="btn" onClick={() => startStream(facing === "user" ? "environment" : "user")} aria-label={facing === "user" ? "Switch to the back camera" : "Switch to the front camera"}>{facing === "user" ? "Back camera" : "Front camera"}</button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
