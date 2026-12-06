# AI features in CampusConnect (Phase 7)

Everything here runs **on your own server** with scikit-learn and Pillow. There is no external AI
service, no API key, and no student text or photo leaves your deployment. These are classic
information-retrieval and machine-learning techniques — **not a large language model** — and the UI
says so wherever a suggestion appears. Every feature is a *suggestion*: nothing is applied or decided
without a person.

| Feature | Where | How it works | Honest limits |
|---|---|---|---|
| **Smart complaint categorisation** | Campus Fix → Report an issue | TF-IDF (words + character n-grams) → logistic regression, blended 60/40 with keyword rules. Trained on ~150 built-in examples **plus your college's own past complaints** (weighted double), refreshed automatically as complaints arrive. Complaints where the reporter simply accepted the AI's suggestion are *not* used for training, so it can't reinforce its own mistakes. Location, building and room come from rules (and your real hostel names); priority comes from transparent rules and always lists its reasons. | Only knows the 10 existing categories. Confidence is scaled down for sentences full of unfamiliar words, and a low-confidence result is shown as "not sure" — it never overwrites a category. Rules are English-only. |
| **Lost & Found matching** | ReConnect | Scores each candidate on description similarity (typo/synonym tolerant), category, place, timing, colour, and an optional photo bonus. Every match stores a breakdown shown as "Same category / Same colour / Same place…" and warnings such as "Different colour mentioned". Items that already have a possible match keep being compared, so a better report that arrives later isn't ignored. | Photo similarity is *perceptual hashing*: it recognises the same picture (resized, brighter, re-compressed), **not** the same object photographed differently. It can only add to a score, never subtract. Colour only counts when both reports name one. |
| **Smart search** | Top-bar search box → `/search` | Routes the problem to the right service (keyword rules + similarity to example sentences) and ranks live content you're allowed to see — FAQs, offices, announcements (respecting targeting), events, donations, food, lost/found, queues. | Ranking is text similarity, so it won't understand intent beyond the words and example phrases it has. Queries are not stored. |
| **Resource recommendation** | AccessBridge → Ask | The same router as search; paraphrases that share no keyword with a route can still reach it through the example-sentence layer. | Add example sentences in `apps/accessbridge/recommender.py` (`EXAMPLES`) to teach it your college's phrasing. |
| **Admin insights** | `/admin/insights` (administrators) | Computes real counts per module and turns them into plain sentences ("Water is the most common problem: 7 of 8 complaints…"). Includes how often the categoriser agreed with reporters who *didn't* use its suggestion. | Templated wording over exact numbers — it reports, it doesn't explain causes. The charts live on the admin Overview page. |

## Safety behaviour
If a search or support message contains wording that suggests self-harm, the app shows a care message
and routes to confidential support. The message text is configurable in `.env`
(`ACCESSBRIDGE_CRISIS_MESSAGE`); the default mentions India's 112 and Tele-MANAS 14416 — **verify and
change it for your region**.

## Measuring and tuning
* Every complaint stores what the categoriser suggested, so agreement with reporters is measured
  (admin insights). Suggestions the reporter applied are excluded, so the number isn't flattered.
* Matching weights and threshold: `apps/ai_services/matching.py` (`W_*`, `IMAGE_BONUS`, `THRESHOLD`).
* Seed examples and rules for complaints: `complaint_data.py` / `complaints.py`.
* The complaint model retrains in memory when the college's complaint count changes (cached up to
  10 minutes). Nothing is written to disk.
* AI endpoints are rate-limited (`ai: 60/minute` per user in `settings/base.py`).
