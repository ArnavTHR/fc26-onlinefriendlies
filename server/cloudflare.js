import { serve } from "./room.js";
import { d1 } from "./storage.js";
export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === "/api/draft")
      return serve(request, d1(env.DB));
    return env.ASSETS.fetch(request);
  },
};
