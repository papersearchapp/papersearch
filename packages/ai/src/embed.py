"""Offline segmentation and E5 mean pooling. The model directory is read-only."""
import json
import hashlib
from pathlib import Path
import re

settings = json.loads(Path("settings").read_text())
model = Path(settings["MODELS"]) / "e5"
revision = settings["MODEL_REVISION"]
enabled = (model / "model.onnx").is_file()
tokenizer = None
if enabled:
    try:
        from tokenizers import Tokenizer
        tokenizer = Tokenizer.from_file(str(model / "tokenizer.json"))
        tokenizer.no_truncation()
        tokenizer.no_padding()
    except Exception:
        Path("degraded").touch()


def hash_text(value):
    return hashlib.sha256(value.encode()).hexdigest()


def tokens(value):
    if tokenizer:
        return tokenizer.encode(value, add_special_tokens=False).offsets
    return [m.span() for m in re.finditer(r"\w{1,8}|[^\s\w]", value)]


def split(page):
    title = ""
    segments = []
    for block in page["blocks"]:
        if block["type"] == "heading":
            title = block["text"]
        for part in re.split(r"(?<=[.!?])\s+", block["text"]) if block["type"] == "paragraph" else [block["text"]]:
            offsets = tokens(part)
            for i in range(0, len(offsets), 300):
                value = part[offsets[i][0]:offsets[min(i+299, len(offsets)-1)][1]]
                segments.append((block["id"], value, title, len(tokens(value))))
    batch, size = [], 0
    for segment in segments:
        if batch and size + segment[3] > 340:
            yield batch
            tail = batch[-1]
            offsets = tokens(tail[1])
            overlap = tail[1][offsets[max(0, len(offsets)-40)][0]:]
            size = min(40, len(offsets))
            batch = [(tail[0], overlap, tail[2], size)]
        batch.append(segment)
        size += segment[3]
    if batch:
        yield batch


def encode(value):
    ids = tokenizer.encode(value).ids
    if len(ids) > 512:
        raise ValueError("context")
    data = np.array([ids], dtype=np.int64)
    feeds = {"input_ids": data, "attention_mask": np.ones_like(data),
             "token_type_ids": np.zeros_like(data)}
    output = session.run(None, {i.name: feeds[i.name] for i in session.get_inputs()})[0]
    vector = output[0].mean(axis=0) if output.ndim == 3 else output[0]
    if vector.shape != (384,):
        raise ValueError("dimensions")
    return (vector / np.linalg.norm(vector)).tolist()


chunks = []
seen = {}
cache = json.loads(Path("cache").read_text())
for page in json.loads(Path("blocks").read_text()):
    for batch in split(page):
        content = "\n".join(b[1] for b in batch)
        digest = hash_text(content)
        seen[digest] = seen.get(digest, 0) + 1
        chunks.append(dict(content=content, contentHash=digest, tokenCount=len(tokens(content)),
                           key=digest+"-"+str(seen[digest]), chunkIndex=len(chunks),
                           pageStart=page["number"], pageEnd=page["number"],
                           sectionTitle=batch[0][2], sourceBlockIds=list(dict.fromkeys(b[0] for b in batch))))
if tokenizer:
    try:
        session = None
        for c in chunks:
            key = revision + ":" + c["contentHash"]
            if key not in cache:
                if session is None:
                    import numpy as np
                    import onnxruntime as ort
                    options = ort.SessionOptions()
                    options.intra_op_num_threads = 2
                    session = ort.InferenceSession(str(model / "model.onnx"), options,
                                                   providers=["CPUExecutionProvider"])
                cache[key] = encode(("query: " if settings.get("query") else "passage: ") + c["content"])
            c.update(model="intfloat/multilingual-e5-small", version=revision,
                     vector=cache[key], dimensions=384)
    except Exception:
        Path("degraded").touch()
Path("chunks").write_text(json.dumps(chunks, allow_nan=False))
