import { IconCloudUpload, IconPaperclip, IconPhoto } from "@tabler/icons-react";
import { createFileRoute } from "@tanstack/react-router";
import { useContext } from "react";
import { LibraryContext } from "../../library/context";
import { ExampleCollection } from "../../library/example-collection";
import { m } from "../../paraglide/messages";

export const Route = createFileRoute("/_workspace/upload")({
  staticData: { section: "demoUpload" },
  component: Upload,
});
function Upload() {
  const state = useContext(LibraryContext);
  if (!state) {
    return null;
  }
  return (
    <>
      <section
        className={`mx-auto flex ${state.uploads.length ? "py-6" : "min-h-[68vh]"} max-w-[660px] flex-col items-center justify-center gap-[22px] text-center`}
      >
        <IconCloudUpload className="size-9" />
        <h2 className="text-[26px] font-[625] tracking-[-0.045em]">
          {m["upload.addToSpace"]({ space: state.spaceName })}
        </h2>
        <div className="flex flex-wrap justify-center gap-3">
          {[IconPhoto, IconPaperclip].map((Icon, i) => (
            <label
              className="border-line hover:bg-hover focus-within:ring-brand flex cursor-pointer items-center gap-2 rounded-xl border p-4 focus-within:ring-2"
              key={i ? m["upload.chooseFiles"]() : m["upload.galleryPhotos"]()}
            >
              <Icon />
              {i ? m["upload.chooseFiles"]() : m["upload.galleryPhotos"]()}
              <input
                accept={i ? undefined : "image/*"}
                className="sr-only"
                multiple
                onChange={(e) => {
                  state.previewFiles(e.target.files);
                  e.target.value = "";
                }}
                type="file"
              />
            </label>
          ))}
        </div>
        <p>{m["demo.demoHint"]()}</p>
      </section>
      {state.uploads.length > 0 && <ExampleCollection />}
    </>
  );
}
