import type { m } from "../paraglide/messages.js";
import type { FeaturePage } from "./navigation";

type Message = keyof typeof m;
type Question = Exclude<Extract<Message, `faq_${string}`>, `${string}_answer`>;
type Step = [Message, Message];
interface Feature {
  guide: string;
  questions: Question[];
  related: FeaturePage[];
  steps: [Step, Step, Step];
}

export const features = {
  search: {
    guide: "search",
    steps: [
      ["fulltext", "fulltext_detail"],
      ["filename", "filename_detail"],
      ["keyword", "keyword_detail"],
    ],
    questions: ["faq_missing", "faq_ai", "faq_original"],
    related: ["scan", "review", "dates"],
  },
  dates: {
    guide: "search",
    steps: [
      ["issued", "issued_detail"],
      ["feature_due", "due_detail"],
      ["source", "source_detail"],
    ],
    questions: ["faq_date", "faq_original", "faq_missing"],
    related: ["review", "search", "upload"],
  },
  scan: {
    guide: "capture",
    steps: [
      ["workspace", "workspace_detail"],
      ["camera", "camera_detail"],
      ["files", "files_detail"],
    ],
    questions: ["faq_camera", "faq_formats", "faq_missing"],
    related: ["upload", "search", "spaces"],
  },
  upload: {
    guide: "pipeline",
    steps: [
      ["process_upload", "transfer_detail"],
      ["feature_ocr", "ocr_detail"],
      ["process_index", "index_detail"],
    ],
    questions: ["faq_formats", "faq_missing", "faq_ai"],
    related: ["scan", "search", "encryption"],
  },
  spaces: {
    guide: "architecture",
    steps: [
      ["workspace", "space_detail"],
      ["invite", "invite_detail"],
      ["join", "join_detail"],
    ],
    questions: ["faq_code", "faq_link", "faq_delete"],
    related: ["access", "privacy", "upload"],
  },
  review: {
    guide: "search",
    steps: [
      ["amount", "amount_detail"],
      ["feature_due", "review_date"],
      ["source", "review_source"],
    ],
    questions: ["faq_original", "faq_date", "faq_missing"],
    related: ["dates", "search", "scan"],
  },
  privacy: {
    guide: "architecture",
    steps: [
      ["object_store", "store_detail"],
      ["database", "database_detail"],
      ["models", "models_detail"],
    ],
    questions: ["faq_ai", "faq_read", "faq_backup"],
    related: ["access", "encryption", "pricing"],
  },
  access: {
    guide: "architecture",
    steps: [
      ["session", "session_detail"],
      ["membership", "membership_detail"],
      ["original", "file_detail"],
    ],
    questions: ["faq_link", "faq_code", "faq_read"],
    related: ["spaces", "privacy", "encryption"],
  },
  encryption: {
    guide: "backup",
    steps: [
      ["object_store", "store_detail"],
      ["key_backup", "key_detail"],
      ["restore", "restore_detail"],
    ],
    questions: ["faq_key", "faq_backup", "faq_read"],
    related: ["privacy", "access", "pricing"],
  },
  pricing: {
    guide: "hosting",
    steps: [
      ["compute", "compute_detail"],
      ["storage", "storage_detail"],
      ["copies", "copies_detail"],
    ],
    questions: ["faq_storage", "faq_ai", "faq_backup"],
    related: ["privacy", "encryption", "upload"],
  },
} as const satisfies Record<FeaturePage, Feature>;
