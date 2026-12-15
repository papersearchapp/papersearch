import { detail, listing } from "@papersearch/contracts";
import { createServerFn } from "@tanstack/react-start";
import { identified } from "../responses.server";
import { callApi } from "../runtime.server";
import { documentId, retryInput, searchInput, uploadInput } from "./inputs";

export const listDocuments = createServerFn({ method: "GET" })
  .validator(searchInput)
  .handler(({ data }) =>
    callApi(
      `spaces/${data.spaceId}/documents?q=${encodeURIComponent(data.search)}`,
      listing
    )
  );

export const documentDetails = createServerFn({ method: "GET" })
  .validator(documentId)
  .handler(({ data }) =>
    callApi(`spaces/${data.spaceId}/documents/${data.id}/detail`, detail)
  );

export const deleteDocument = createServerFn({ method: "POST" })
  .validator(documentId)
  .handler(({ data }) =>
    callApi(
      `spaces/${data.spaceId}/documents/${data.id}/delete`,
      identified,
      {}
    )
  );

export const retryDocument = createServerFn({ method: "POST" })
  .validator(retryInput)
  .handler(({ data }) =>
    callApi(
      `spaces/${data.spaceId}/documents/${data.id}/retry?mode=${data.mode}`,
      identified,
      {}
    )
  );

export const uploadDocument = createServerFn({ method: "POST" })
  .validator(uploadInput)
  .handler(({ data }) => {
    const body = new FormData();
    body.set("file", data.file);
    return callApi(`spaces/${data.spaceId}/documents`, identified, body);
  });
