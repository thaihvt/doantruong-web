"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import {
  Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Loader2, Quote, Redo2, Underline, Undo2, Upload, X,
} from "lucide-react";
import type { ActionState } from "./ActionForm";

async function upload(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Tải ảnh thất bại");
  return data.url;
}

function Toolbar({ editor, onImage, busy }: { editor: Editor; onImage: () => void; busy: boolean }) {
  const btn = (active: boolean) => `rounded-lg p-2 transition ${active ? "bg-brand-100 text-brand-700" : "text-slate-600 hover:bg-slate-100"}`;
  const c = editor.chain().focus();
  return (
    <div className="sticky top-16 z-10 flex flex-wrap gap-0.5 rounded-t-2xl border-b border-slate-200 bg-white/95 p-2 backdrop-blur">
      <button type="button" title="Đậm" className={btn(editor.isActive("bold"))} onClick={() => c.toggleBold().run()}><Bold className="h-4 w-4" /></button>
      <button type="button" title="Nghiêng" className={btn(editor.isActive("italic"))} onClick={() => c.toggleItalic().run()}><Italic className="h-4 w-4" /></button>
      <button type="button" title="Gạch chân" className={btn(editor.isActive("underline"))} onClick={() => c.toggleUnderline().run()}><Underline className="h-4 w-4" /></button>
      <span className="mx-1 w-px bg-slate-200" />
      <button type="button" title="Tiêu đề lớn" className={btn(editor.isActive("heading", { level: 2 }))} onClick={() => c.toggleHeading({ level: 2 }).run()}><Heading2 className="h-4 w-4" /></button>
      <button type="button" title="Tiêu đề nhỏ" className={btn(editor.isActive("heading", { level: 3 }))} onClick={() => c.toggleHeading({ level: 3 }).run()}><Heading3 className="h-4 w-4" /></button>
      <button type="button" title="Danh sách" className={btn(editor.isActive("bulletList"))} onClick={() => c.toggleBulletList().run()}><List className="h-4 w-4" /></button>
      <button type="button" title="Danh sách số" className={btn(editor.isActive("orderedList"))} onClick={() => c.toggleOrderedList().run()}><ListOrdered className="h-4 w-4" /></button>
      <button type="button" title="Trích dẫn" className={btn(editor.isActive("blockquote"))} onClick={() => c.toggleBlockquote().run()}><Quote className="h-4 w-4" /></button>
      <button type="button" title="Liên kết" className={btn(editor.isActive("link"))} onClick={() => {
        const prev = editor.getAttributes("link").href as string | undefined;
        const url = window.prompt("Địa chỉ liên kết (để trống để bỏ):", prev ?? "https://");
        if (url === null) return;
        if (!url) c.unsetLink().run();
        else c.extendMarkRange("link").setLink({ href: url }).run();
      }}><Link2 className="h-4 w-4" /></button>
      <button type="button" title="Chèn ảnh" className={btn(false)} onClick={onImage} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      </button>
      <span className="mx-1 w-px bg-slate-200" />
      <button type="button" title="Hoàn tác" className={btn(false)} onClick={() => c.undo().run()}><Undo2 className="h-4 w-4" /></button>
      <button type="button" title="Làm lại" className={btn(false)} onClick={() => c.redo().run()}><Redo2 className="h-4 w-4" /></button>
    </div>
  );
}

export default function PostEditor({ action, post, isAdmin }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  post?: { id: number; title: string; summary: string; coverImage: string; content: string; isPinned: boolean; status: number };
  isAdmin: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [content, setContent] = useState(post?.content ?? "");
  const [cover, setCover] = useState(post?.coverImage ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const imgInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false, autolink: true }, heading: { levels: [2, 3] } }), Image],
    content: post?.content ?? "",
    immediatelyRender: false,
    editorProps: { attributes: { class: "tiptap prose-post px-5 py-4" } },
    onUpdate: ({ editor }) => setContent(editor.getHTML()),
  });

  const doUpload = async (file: File | undefined, then: (url: string) => void) => {
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      then(await upload(file));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="grid gap-6 lg:grid-cols-[1fr_320px]" onSubmit={(e) => {
      e.preventDefault();
      if (pending || busy) return;
      const fd = new FormData(e.currentTarget);
      startTransition(() => formAction(fd));
    }}>
      {post && <input type="hidden" name="id" value={post.id} />}
      <input type="hidden" name="content" value={content} />
      <input type="hidden" name="coverImage" value={cover} />
      <div className="space-y-4">
        <input name="title" defaultValue={post?.title} placeholder="Tiêu đề bài viết" required
          className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-2xl font-bold outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100" />
        <textarea name="summary" defaultValue={post?.summary} rows={2} placeholder="Tóm tắt ngắn (không bắt buộc, hiển thị ở danh sách bài)" className="input" />
        <div className="card">
          {editor && <Toolbar editor={editor} busy={busy} onImage={() => imgInput.current?.click()} />}
          <EditorContent editor={editor} />
        </div>
        <input ref={imgInput} type="file" accept="image/*" hidden onChange={(e) => {
          doUpload(e.target.files?.[0], (url) => editor?.chain().focus().setImage({ src: url }).run());
          e.target.value = "";
        }} />
      </div>
      <aside className="space-y-4">
        <div className="card card-pad space-y-4 lg:sticky lg:top-24">
          <div>
            <span className="label">Ảnh bìa</span>
            {cover ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cover} alt="" className="aspect-video w-full rounded-xl object-cover" />
                <button type="button" onClick={() => setCover("")} className="absolute right-2 top-2 rounded-full bg-white/90 p-1 shadow" aria-label="Bỏ ảnh"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <button type="button" onClick={() => coverInput.current?.click()} disabled={busy}
                className="grid aspect-video w-full place-items-center rounded-xl border-2 border-dashed border-slate-300 text-sm text-slate-500 hover:border-brand-400 hover:text-brand-600">
                <span className="flex items-center gap-2">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Tải ảnh bìa</span>
              </button>
            )}
            <input ref={coverInput} type="file" accept="image/*" hidden onChange={(e) => { doUpload(e.target.files?.[0], setCover); e.target.value = ""; }} />
          </div>
          {isAdmin ? (
            <>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publish" defaultChecked={!post || post.status === 0} className="h-4 w-4 accent-brand-600" />Đăng công khai</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPinned" defaultChecked={post?.isPinned} className="h-4 w-4 accent-brand-600" />Ghim lên đầu trang chủ</label>
            </>
          ) : <p className="alert-info">Bài viết sẽ được gửi tới quản trị viên để duyệt trước khi đăng.</p>}
          {(err || state?.error) && <p className="alert-error">{err || state?.error}</p>}
          <button type="submit" className="btn-primary w-full" disabled={pending || busy}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}{isAdmin ? "Lưu bài viết" : "Gửi bài"}
          </button>
        </div>
      </aside>
    </form>
  );
}
