// Metadata-only foreground notices. No message bodies, titles or author identities returned.
export function createMetadataNoticePoller(act) {
  let enabled = false,
    generation = 0,
    busy = false,
    prior = null;
  return Object.freeze({
    enable(consent) {
      enabled = consent === true;
      generation++;
      prior = null;
      return enabled;
    },
    disable() {
      enabled = false;
      generation++;
      prior = null;
    },
    async poll() {
      if (!enabled || busy) return { ok: false, code: 'unavailable' };
      busy = true;
      const g = generation;
      try {
        const r = await act('activity', []);
        if (
          !enabled ||
          g !== generation ||
          r?.ok !== true ||
          !Array.isArray(r.invitations) ||
          !Array.isArray(r.rooms)
        )
          throw Error();
        const next = new Map(r.rooms.map((x) => [x.room, { epoch: x.epoch, watermark: x.watermark }]));
        const ids = new Set(r.invitations);
        const newInvitations = prior !== null && [...ids].some((x) => !prior.ids.has(x));
        const newMessages =
          prior !== null &&
          [...next].some(([id, x]) => {
            const old = prior.rooms.get(id);
            return old && old.epoch === x.epoch && x.watermark > old.watermark;
          });
        // Preserve highest seen watermark across withdrawals within the same membership generation.
        for (const [id, x] of next) {
          const old = prior?.rooms.get(id);
          if (old?.epoch === x.epoch) x.watermark = Math.max(x.watermark, old.watermark);
        }
        prior = { ids, rooms: next };
        return { ok: true, newInvitations, newMessages };
      } catch (e) {
        return {
          ok: false,
          code:
            enabled && g === generation && ['rate-limited', 'transient'].includes(e?.code)
              ? e.code
              : 'unavailable',
        };
      } finally {
        busy = false;
      }
    },
  });
}
