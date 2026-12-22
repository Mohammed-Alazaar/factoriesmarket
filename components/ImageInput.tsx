"use client";
import { useState } from "react";
import { tr, type Lang } from "@/lib/i18n";

// The host accepts about 4 MB per form, so photos are made smaller in the browser before they are sent.
const FORM_LIMIT = 3.6 * 1024 * 1024;

const encode = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>((done) => c.toBlob(done, type, q));

/** Returns the photo at a size that fits `maxBytes`, or null when the browser can't read the file. */
async function shrink(file: File, maxSide: number, maxBytes: number): Promise<File | null> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  try {
    let scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size <= maxBytes) return file;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    for (let i = 0; i < 6; i++, scale *= 0.75) {
      canvas.width = Math.max(1, Math.round(bmp.width * scale));
      canvas.height = Math.max(1, Math.round(bmp.height * scale));
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      let blob = await encode(canvas, "image/webp", 0.82);
      // Browsers that can't write WebP return PNG, which is large for photos: use JPEG on white instead.
      if (blob && blob.type !== "image/webp" && (file.type !== "image/png" || blob.size > maxBytes)) {
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = "source-over";
        blob = await encode(canvas, "image/jpeg", 0.82);
      }
      if (blob && blob.size <= maxBytes) {
        const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
        return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${ext}`, { type: blob.type });
      }
    }
    return null;
  } finally {
    bmp.close();
  }
}

/** File input that shrinks photos before upload. With `pdf`, PDF files are accepted and sent as they are. */
export default function ImageInput({ lang, name, max = 1, pdf = false }: { lang: Lang; name: string; max?: number; pdf?: boolean }) {
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  async function onChange(input: HTMLInputElement) {
    const all = [...(input.files ?? [])];
    if (!all.length) return setNote(null);
    const working = tr(lang, "Preparing photos, one moment…", "جارٍ تجهيز الصور، لحظة من فضلك…");
    input.setCustomValidity(working); // holds back the submit until the photos are ready
    setNote({ text: working, bad: false });
    const problems: string[] = [];
    const out = new DataTransfer();
    let total = 0;
    try {
      if (all.length > max) problems.push(tr(lang, `Only the first ${max} files were kept.`, `تم الاحتفاظ بأول ${max} ملفات فقط.`));
      for (const file of all.slice(0, max)) {
        const isPdf = pdf && file.type === "application/pdf";
        // Documents stay larger so the text on them can be read.
        const ready = isPdf ? file : await shrink(file, pdf ? 2200 : 1600, pdf ? 1.1 * 1024 * 1024 : 600 * 1024);
        if (!ready) {
          problems.push(tr(lang, `"${file.name}" could not be read. Use a JPG, PNG or WebP photo.`, `تعذّرت قراءة "${file.name}". استخدم صورة JPG أو PNG أو WebP.`));
        } else if (total + ready.size > FORM_LIMIT || ready.size > 3 * 1024 * 1024) {
          problems.push(tr(lang, `"${file.name}" is too large and was left out. PDF files can be up to 3 MB.`, `الملف "${file.name}" كبير جداً ولم تتم إضافته. الحد الأقصى لملفات PDF هو 3 ميغابايت.`));
        } else {
          total += ready.size;
          out.items.add(ready);
        }
      }
      input.files = out.files;
    } catch {
      input.value = "";
      problems.push(tr(lang, "The photos could not be prepared. Please choose them again.", "تعذّر تجهيز الصور. يرجى اختيارها مرة أخرى."));
    } finally {
      input.setCustomValidity("");
    }
    const count = input.files?.length ?? 0;
    setNote({ text: [count ? tr(lang, `Ready to upload: ${count}.`, `جاهز للرفع: ${count}.`) : "", ...problems].filter(Boolean).join(" "), bad: problems.length > 0 });
  }
  return (
    <>
      <input type="file" name={name} accept={`image/jpeg,image/png,image/webp${pdf ? ",application/pdf" : ""}`} multiple={max > 1} onChange={(e) => void onChange(e.currentTarget)} />
      {note && <span className={note.bad ? "err" : "muted"} role="status">{note.text}</span>}
    </>
  );
}
