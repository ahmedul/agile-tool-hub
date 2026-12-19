# Release checklist

Keep the existing Next.js project. The game builds into both static routes. The rest of AgileToolHub requires the existing server runtime. Build with development dependencies available for flags and the existing host's font access. Run `npm run build` and `npm run start` for local production testing.

- [ ] Verify commercial permissions and the [budget](COSTS.md), including the existing site's costs. Set alerts and a spend limit after considering any pause impact on the rest of the site.
- [ ] Verify both routes, locale links, HTTPS, canonical host, clipboard, downloaded images, country credits and social previews. Check actual iOS and Android devices.
- [ ] Check privacy copy, local storage consent requirements and legal navigation for the relevant markets. Keep analytics and ads disabled until reviewed.
- [ ] Run throttled mobile Lighthouse and check field performance once traffic permits. Keep a known-good prior release and test rollback.
- [ ] Obtain explicit authorization before a remote push or production deployment.
- [ ] Online rankings: apply all three `supabase/migrations/*world_skill_battle*.sql` files in order to the Supabase project, set `NEXT_PUBLIC_WSB_ONLINE=1` (and optionally `WSB_MIN_PLAYERS`) in the host environment and rebuild, since the flag is baked into the static page. Play one game and confirm "Today's ranked game for …" and the world table. Then open the shared challenge link on another device and check the preview image in a messenger. To switch off, set the flag to 0 and rebuild.
