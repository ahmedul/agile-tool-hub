# Monthly operating model

Local play costs €0 in external services. No plan was purchased. The following is a planning scenario in USD before taxes, independent of AgileToolHub's actual bill. The game is static and needs no server calls during play. Assume one cold visit per player, 1 MB transferred and 35 CDN requests per visit. Returning traffic, picker use, crawlers, host traffic, rate limits and regional charges can change the total.

| Monthly players | Transfer | CDN requests | Illustrative total for static game on one Pro plan |
| ---: | ---: | ---: | ---: |
| 1,000 | 1 GB | 35,000 | $20 |
| 10,000 | 10 GB | 350,000 | $20 |
| 100,000 | 100 GB | 3.5 million | $20 |
| 1,000,000 | 1 TB | 35 million | $20 conditional on flat-rate coverage |

This assumes a single developer, the standard $20 monthly Pro hosting price, applicable flat-rate CDN, acceptable usage, and no billable extras. An already covered project may add $0. Verify the actual plan, eligibility and limits before relying on any estimate, especially the last two rows. Excludes compute, builds beyond the included allowance, database, domain, taxes and exchange rate. [Vercel pricing](https://vercel.com/pricing) lists Hobby at 100 GB and 1 million CDN requests. [Terms section 4](https://vercel.com/legal/terms) limits Hobby to personal or non-commercial use. Avoid relying on Hobby for a commercial launch.

For online play [Supabase pricing](https://supabase.com/pricing) lists 500 MB database space, 5 GB uncached egress and 5 GB cached egress on Free. Pro starts at $25 per month. Model 2 games per player at 1 KB of stored data each. A million players could add 2 GB before indexes per month. Re-evaluate retention, caching and budget before enabling writes. Never auto-upgrade.
