import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { accepted, identified, invitation, members } from "../responses.server";
import { callApi } from "../runtime.server";

const workspace = z.strictObject({ spaceId: z.uuid() });

export const listMembers = createServerFn({ method: "GET" })
  .validator(workspace)
  .handler(({ data }) => callApi(`spaces/${data.spaceId}/members`, members));

export const inviteMember = createServerFn({ method: "POST" })
  .validator(workspace.extend({ email: z.string().trim().pipe(z.email()) }))
  .handler(({ data }) =>
    callApi(`spaces/${data.spaceId}/members`, invitation, { email: data.email })
  );

export const createWorkspace = createServerFn({ method: "POST" })
  .validator(z.strictObject({ name: z.string().trim().min(1).max(64) }))
  .handler(({ data }) => callApi("spaces", identified, data));

export const joinWorkspace = createServerFn({ method: "POST" })
  .validator(z.strictObject({ code: z.string().trim().pipe(z.uuid()) }))
  .handler(({ data }) => callApi("invites", accepted, data));
