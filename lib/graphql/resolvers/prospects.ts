import "server-only";

import { registerProspect, type ProspectInput } from "@/lib/vtex/prospects";

// Request to buy (public). The mutation never throws for business failures; it
// returns an errorCode the form can show, mirroring faststore-usb2b6.
// Abuse protection (rate limit / captcha) belongs in front of /api/graphql:
// see docs/DEPLOY.md (Vercel Firewall rate-limit rule).

export const prospectResolvers = {
  Mutation: {
    registerProspect: async (_root: unknown, { input }: { input: ProspectInput }) => {
      const res = await registerProspect(input);
      return { ...res, invalidFields: res.invalidFields ?? null };
    },
  },
};
