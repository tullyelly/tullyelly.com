import { createHash } from "node:crypto";
import { z } from "zod";
import { executeVerifiedWrite, type ProtectedContext } from "./engine";

export const note = z.string().trim().min(1).max(500);
export const count = z.int().positive().max(2147483647);
export const lot = z.strictObject({ key: note, quantity: count.optional() });
export const dated = { on: z.iso.date(), subject: z.uuid(), stop: count };

const statements = {
  "experience.listen.save.v1": {
    save: "SELECT dojo.xp_listen_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt,r.digest=sha256(convert_to(p::text,'UTF8')) AND EXISTS (
 SELECT FROM dojo.xp_recording x JOIN dojo.xp_subject s ON s.id=x.subject
 WHERE s.id=(p->>'subject')::uuid AND s.canonical=p->>'key'
 AND (NOT (p ? 'newRecording') OR (s.display_name=p#>>'{newRecording,title}' AND x.artist=p#>>'{newRecording,artist}'
 AND x.edition IS NOT DISTINCT FROM (p#>>'{newRecording,edition}')
 AND x.release_key IS NOT DISTINCT FROM ('discogs:'||(p#>>'{newRecording,discogsRelease}'))
 AND NOT EXISTS(SELECT value::integer FROM jsonb_array_elements_text(p#>'{newRecording,credits}') EXCEPT SELECT tag_id FROM dojo.xp_subject_tag WHERE subject=s.id)))
 AND (p->>'action'='review' OR EXISTS (
 SELECT FROM dojo.xp_listen l JOIN dojo.xp_event e ON e.id=l.event
 WHERE l.event=(r.response->>'id')::uuid AND l.subject=s.id AND l.day=(p->>'on')::date AND e.stop=(p->>'stop')::integer
 AND l.medium IS NOT DISTINCT FROM (p->>'medium')))
 AND (NOT (p ? 'review') OR EXISTS (
 SELECT FROM dojo.xp_opinion o JOIN dojo.xp_revision v ON v.opinion=o.id JOIN dojo.xp_reviewer g ON g.id=o.reviewer
 WHERE o.subject=s.id AND o.kind='crates' AND v.revision=1 AND v.effective_on=(p->>'on')::date
 AND CASE WHEN p->>'action'='review' THEN o.event IS NULL AND o.id=(r.response->>'id')::uuid ELSE o.event=(r.response->>'id')::uuid END
 AND CASE WHEN p->'review' ? 'guest' THEN g.identity_kind='guest' AND g.id=(p#>>'{review,guest}')::uuid ELSE g.identity_kind='owner' END
 AND v.score IS NOT DISTINCT FROM (p#>>'{review,score}')::numeric AND v.verdict IS NOT DISTINCT FROM (p#>>'{review,replay}')
 AND v.assessment IS NOT DISTINCT FROM (p#>>'{review,words}')
 AND (SELECT value FROM dojo.xp_answer WHERE opinion=o.id AND revision=1 AND code='production') IS NOT DISTINCT FROM (p#>>'{review,production}')))
 ) AS verified FROM (SELECT $1::uuid request_id,$2::jsonb p) input LEFT JOIN dojo.xp_listen_receipt r USING(request_id)`,
  },
  "experience.build.save.v1": {
    save: "SELECT dojo.xp_build_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt,r.digest=sha256(convert_to(p::text,'UTF8')) AND EXISTS (
 SELECT FROM dojo.xp_build_change c JOIN dojo.xp_build b USING(event) JOIN dojo.xp_kit k USING(subject)
 WHERE c.request_id=r.request_id AND b.event=(r.response->>'id')::uuid AND b.subject=(p->>'subject')::uuid
 AND b.day=(p->>'on')::date AND k.lego_id=p->>'legoId' AND k.subset='lego'
 AND c.revision=coalesce((p#>>'{replace,revision}')::integer,0)+1 AND c.status=p->>'status'
 AND c.previous_bags IS NOT DISTINCT FROM (p#>>'{replace,expectedBags}') AND c.bags=p->>'bags'
 AND (b.bags=c.bags OR EXISTS(SELECT FROM dojo.xp_build_change n WHERE n.event=b.event AND n.revision>c.revision))
 AND NOT EXISTS(SELECT value FROM jsonb_array_elements_text(p->'participants') EXCEPT SELECT label FROM dojo.xp_build_participant WHERE event=b.event)
 AND NOT EXISTS(SELECT value FROM jsonb_array_elements_text(p->'images') EXCEPT SELECT path FROM dojo.xp_build_image WHERE event=b.event)
 AND NOT EXISTS(SELECT value FROM jsonb_array_elements_text(p->'themes') EXCEPT SELECT theme FROM dojo.xp_kit_theme WHERE subject=b.subject)
 AND CASE WHEN p ? 'review' THEN EXISTS (
 SELECT FROM dojo.xp_opinion o JOIN dojo.xp_revision v ON v.opinion=o.id
 WHERE o.id=c.opinion AND o.event=b.event AND v.revision=1
 AND v.score IS NOT DISTINCT FROM (p#>>'{review,score}')::numeric AND v.verdict IS NOT DISTINCT FROM (p#>>'{review,verdict}')
 AND (SELECT jsonb_object_agg(a.code,a.value) FROM dojo.xp_answer a WHERE a.opinion=o.id AND a.revision=1)
 IS NOT DISTINCT FROM nullif(p#>'{review,answers}','{}'::jsonb)) ELSE c.opinion IS NULL END
 ) AS verified FROM (SELECT $1::uuid request_id,$2::jsonb p) input LEFT JOIN dojo.xp_build_receipt r USING(request_id)`,
  },
  "experience.play.save.v1": {
    save: "SELECT dojo.xp_play_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt,r.digest=sha256(convert_to(p::text,'UTF8')) AND
 CASE WHEN p->>'action'='session' THEN EXISTS (
 SELECT FROM dojo.xp_play v JOIN dojo.xp_event e ON e.id=v.event LEFT JOIN dojo.xp_run x ON x.id=v.run
 WHERE v.event=(r.response->>'id')::uuid AND v.subject=(p->>'subject')::uuid
 AND v.day=(p->>'on')::date AND e.stop=(p->>'stop')::integer
 AND v.minutes IS NOT DISTINCT FROM (p->>'minutes')::integer
 AND v.completed IS NOT DISTINCT FROM (p->>'completed')::boolean
 AND v.platform IS NOT DISTINCT FROM (p->>'platform')
 AND v.achievement IS NOT DISTINCT FROM (p->>'achievement')
 AND v.progress IS NOT DISTINCT FROM (p->>'progress')
 AND CASE WHEN p ? 'newRun' THEN x.run_key=p->>'newRun' ELSE v.run IS NOT DISTINCT FROM (p->>'run')::uuid END
 AND ARRAY(SELECT label FROM dojo.xp_play_companion WHERE event=v.event ORDER BY label)
 =ARRAY(SELECT value FROM jsonb_array_elements_text(p->'companions') ORDER BY value))
 ELSE EXISTS (
 SELECT FROM dojo.xp_opinion o JOIN dojo.xp_revision v ON v.opinion=o.id JOIN dojo.xp_reviewer g ON g.id=o.reviewer
 WHERE o.id=(r.response->>'id')::uuid AND o.subject=(p->>'subject')::uuid AND o.event IS NULL AND o.kind='save-point'
 AND CASE WHEN p ? 'guest' THEN g.id=(p->>'guest')::uuid AND g.identity_kind='guest' ELSE g.identity_kind='owner' END
 AND v.revision=1+coalesce((p#>>'{change,expectedRevision}')::integer,0) AND v.effective_on=(p->>'on')::date
 AND v.score IS NOT DISTINCT FROM (p->>'score')::numeric AND v.verdict IS NOT DISTINCT FROM (p->>'verdict')
 AND (SELECT jsonb_object_agg(a.code,a.value) FROM dojo.xp_answer a WHERE a.opinion=o.id AND a.revision=v.revision)
 IS NOT DISTINCT FROM nullif(p->'answers','{}'::jsonb))
 END AS verified FROM (SELECT $1::uuid request_id,$2::jsonb p) input LEFT JOIN dojo.xp_play_receipt r USING(request_id)`,
  },
  "experience.postal.save.v1": {
    save: "SELECT dojo.xp_postal_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt,r.digest=sha256(convert_to(p::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_postal v JOIN dojo.xp_event e ON e.id=v.event
 JOIN dojo.xp_office o ON o.subject=v.subject JOIN dojo.xp_subject s ON s.id=v.subject
 WHERE v.event=(r.response->>'id')::uuid AND v.subject=(p->>'subject')::uuid
 AND v.day=(p->>'on')::date AND e.stop=(p->>'stop')::integer AND e.withdrawn_at IS NULL
 AND s.canonical=p->>'citySlug' AND o.state=p->>'state'
 AND (SELECT count(*) FROM dojo.xp_postal_trade WHERE visit=v.event)=jsonb_array_length(p->'trades')
 AND NOT EXISTS(SELECT FROM jsonb_array_elements(p->'trades') ref WHERE NOT EXISTS(
 SELECT FROM dojo.xp_postal_trade a JOIN dojo.xp_trade x ON x.subject=a.trade
 JOIN dojo.tcdb_trade t ON t.id=x.trade_pk
 WHERE a.visit=v.event AND a.trade=(ref->>'subject')::uuid AND t.trade_id=ref->>'tradeId'))
 ) AS verified FROM (SELECT $1::uuid request_id,$2::jsonb p) input LEFT JOIN dojo.xp_postal_receipt r USING(request_id)`,
  },
  "experience.antique.save.v1": {
    save: "SELECT dojo.xp_antique_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt,r.digest=sha256(convert_to(p::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_shopping v JOIN dojo.xp_event e ON e.id=v.event
 WHERE v.event=(r.response->>'id')::uuid AND v.subject=(p->>'subject')::uuid AND e.withdrawn_at IS NULL
 AND CASE WHEN p->>'action'='visit' THEN
 v.day=(p->>'on')::date AND e.stop=(p->>'stop')::integer AND v.purchased IS NOT DISTINCT FROM (p->>'purchased')::boolean
 AND v.specialty IS NOT DISTINCT FROM p->>'specialty'
 AND (SELECT count(*) FROM dojo.xp_find WHERE visit=v.event)=jsonb_array_length(p->'finds')
 AND NOT EXISTS(SELECT FROM jsonb_array_elements(p->'finds') WITH ORDINALITY AS items(item,n)
 LEFT JOIN dojo.xp_find f ON f.visit=v.event AND f.line=n
 WHERE f.title IS DISTINCT FROM item->>'title' OR f.booth IS DISTINCT FROM item->>'booth'
 OR f.acquired IS DISTINCT FROM (item->>'acquired')::boolean OR f.price IS DISTINCT FROM (item->>'price')::numeric
 OR f.currency IS DISTINCT FROM item->>'currency')
 ELSE v.event=(p->>'visit')::uuid AND EXISTS(SELECT FROM dojo.xp_find_link l
 WHERE l.visit=v.event AND l.line=(p->>'line')::integer AND l.linked_on=(p->>'on')::date
 AND l.related IS NOT DISTINCT FROM (p->>'related')::uuid AND l.gallery IS NOT DISTINCT FROM p->>'gallery') END
 ) AS verified FROM (SELECT $1::uuid request_id,$2::jsonb p) input LEFT JOIN dojo.xp_antique_receipt r USING(request_id)`,
  },

  "experience.meal.save.v1": {
    save: "SELECT dojo.xp_meal_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt,r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_meal m JOIN dojo.xp_event e ON e.id=m.event WHERE m.event=(r.response->>'id')::uuid
 AND m.subject=($2::jsonb->>'subject')::uuid AND m.day=($2::jsonb->>'on')::date AND e.stop=($2::jsonb->>'stop')::integer
 AND (SELECT count(*) FROM dojo.xp_diner WHERE meal=m.event)=jsonb_array_length($2::jsonb->'diners')
 AND (SELECT count(*) FROM dojo.xp_dish WHERE meal=m.event)=jsonb_array_length($2::jsonb->'dishes')
 AND (SELECT count(*) FROM dojo.xp_meal_photo WHERE meal=m.event)=jsonb_array_length($2::jsonb->'photos')
 ) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_meal_receipt r USING(request_id)`,
  },
  "card.lcs.save.v1": {
    save: "SELECT dojo.xp_lcs_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_visit v JOIN dojo.xp_shop_report s USING(event) WHERE v.event=(r.response->>'id')::uuid AND v.subject=($2::jsonb->>'subject')::uuid AND v.day=(r.response->>'on')::date AND s.venue=$2::jsonb->>'venue' AND (r.response->>'lot' IS NULL OR EXISTS(SELECT FROM dojo.xp_lot l WHERE l.visit=v.event AND l.id=(r.response->>'lot')::bigint))
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_lcs_receipt r USING(request_id)`,
  },
  "card.trade.save.v1": {
    save: "SELECT dojo.xp_trade_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_event e LEFT JOIN dojo.xp_milestone m ON m.event=e.id LEFT JOIN dojo.xp_processing a ON a.event=e.id WHERE e.id=(r.response->>'id')::uuid AND e.subject=($2::jsonb->>'subject')::uuid AND e.occurred_on=(r.response->>'on')::date AND coalesce(m.side,a.action)=$2::jsonb->>'action'
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_trade_receipt r USING(request_id)`,
  },
  "card.sets.save.v1": {
    save: "SELECT dojo.xp_sets_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_set_change c JOIN dojo.set_collector_snapshot s ON s.id=c.snapshot WHERE c.event=(r.response->>'id')::uuid AND s.snapshot_date=(r.response->>'on')::date AND c.previous_count IS NOT DISTINCT FROM ($2::jsonb->>'expected')::integer AND c.owned=CASE WHEN $2::jsonb->>'mode'='add' THEN c.previous_count ELSE 0 END+($2::jsonb->>'value')::integer
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_sets_receipt r USING(request_id)`,
  },
  "card.link.save.v1": {
    save: "SELECT dojo.xp_link_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
    read: `SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_batch b WHERE b.id=(r.response->>'id')::uuid AND b.lot=(r.response->>'lot')::bigint AND b.assigned IS NOT DISTINCT FROM ($2::jsonb->>'quantity')::integer AND EXISTS(SELECT FROM dojo.xp_set_allocation a WHERE a.batch=b.id AND a.snapshot=($2::jsonb->>'snapshot')::bigint AND $2::jsonb->>'family'='set' UNION ALL SELECT FROM dojo.xp_homie_allocation a WHERE a.batch=b.id AND a.snapshot=($2::jsonb->>'snapshot')::bigint AND $2::jsonb->>'family'='homie' UNION ALL SELECT FROM dojo.xp_clan_allocation a WHERE a.batch=b.id AND a.snapshot=($2::jsonb->>'snapshot')::bigint AND $2::jsonb->>'family'='clan' UNION ALL SELECT FROM dojo.xp_category_allocation a WHERE a.batch=b.id AND a.snapshot=($2::jsonb->>'snapshot')::bigint AND $2::jsonb->>'family'='category')
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_link_receipt r USING(request_id)`,
  },
} as const;
// Imported only by fixed operation adapters. No transport registration or runtime credentials.
export function defineCapture<T>(
  operation: keyof typeof statements,
  input: z.ZodType<T>,
) {
  const { save, read } = statements[operation];
  const envelope = z.strictObject({
    operation: z.literal(operation),
    requestId: z.uuid(),
    input,
  });
  async function execute(context: ProtectedContext, raw: unknown) {
    const request = envelope.parse(raw);
    if (!context.development) throw Error("DEVELOPMENT_ONLY");
    const { requestId } = request;
    const payload = JSON.stringify(request.input);
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(request))
      .digest("hex");
    const receipt = z.strictObject({
      ok: z.literal(true),
      requestId: z.literal(requestId),
      fingerprint: z.literal(fingerprint),
      id: z.uuid(),
      on: z.literal(z.object({ on: z.iso.date() }).parse(request.input).on),
      lot: z
        .string()
        .regex(/^[1-9]\d*$/)
        .nullable(),
      outcome: z.literal("saved"),
    });
    await context.authorize(true);
    await context.checkArtifact();
    context.audit({ operation, requestId, outcome: "attempt" });
    return executeVerifiedWrite(context, {
      operation,
      requestId,
      async save(db) {
        return receipt.parse(
          (await db.query(save, [requestId, payload, fingerprint])).rows[0]
            ?.result,
        );
      },
      async commitCheck(db) {
        await context.inspect(db);
      },
      async read() {
        await context.authorize(false);
        await context.checkArtifact();
        const db = await context.open();
        try {
          await db.query("BEGIN READ ONLY");
          await context.inspect(db);
          const row = (await db.query(read, [requestId, payload])).rows[0];
          if (
            !row ||
            !(row.receipt === null || (row.receipt && row.verified === true))
          )
            throw Error("RECONCILE");
          if (row.receipt !== null) receipt.parse(row.receipt);
          await db.query("COMMIT");
          return row;
        } finally {
          await db.end();
        }
      },
      verify(expected, observed) {
        if (
          !observed.verified ||
          JSON.stringify(receipt.parse(expected)) !==
            JSON.stringify(receipt.parse(observed.receipt))
        )
          throw Error("READBACK_MISMATCH");
      },
      audit: (r) => ({ id: r.id }),
    });
  }
  return { envelope, execute };
}
