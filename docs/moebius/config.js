/* möbius public client config. These values are meant to be public (the anon key only allows
 * what Row Level Security permits). Secrets never go here. */
(function (root) {
  "use strict";
  root.MOEBIUS_CONFIG = {
    supabaseUrl: "https://iultvrecpphqkvumptla.supabase.co",
    supabaseAnonKey: "sb_publishable_N9Kxn6_ilFKEAUc5aqfs0w_2bY9mTy3", // anon public key from Supabase → Project Settings → API Keys
    functionsBase: "https://iultvrecpphqkvumptla.supabase.co/functions/v1"
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
