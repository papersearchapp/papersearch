import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { accepted, invitation, members } from "../responses.server";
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

export const joinWorkspace = createServerFn({ method: "POST" })
  .validator(z.strictObject({ code: z.string().trim().pipe(z.uuid()) }))
  .handler(({ data }) => callApi("invites", accepted, data));
