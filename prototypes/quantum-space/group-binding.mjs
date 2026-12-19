// Shared browser/server canonical operation encoding; no credentials or environment dependencies.
const operations = Object.freeze({
  create: 1,
  invite: 2,
  invitations: 0,
  accept: 1,
  decline: 1,
  remove: 2,
  leave: 1,
  rooms: 0,
  post: 3,
  read: 3,
  offerTransfer: 2,
  transferOffers: 0,
  acceptTransfer: 1,
  cancelTransfer: 1,
  declineTransfer: 1,
  withdraw: 2,
  moderate: 3,
  closeRoom: 2,
  appeal: 3,
  ownAppeals: 0,
  activity: 0,
  overview: 0,
  postOnce: 4,
  resolvePost: 1,
  checkPost: 1,
});
export function encodeGroupOperation(op, args) {
  if (
    typeof op !== 'string' ||
    !Object.hasOwn(operations, op) ||
    !Array.isArray(args) ||
    args.length !== operations[op]
  )
    throw Error('invalid operation');
  const normalized = args.map((v, i) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean' || Number.isSafeInteger(v))
      return v;
    if (
      op === 'read' &&
      i === 1 &&
      v &&
      Object.getPrototypeOf(v) === Object.prototype &&
      Object.keys(v).sort().join(',') === 'epoch,last,room' &&
      ['epoch', 'last', 'room'].every((k) => typeof v[k] === 'string')
    )
      return { room: v.room, epoch: v.epoch, last: v.last };
    throw Error('invalid argument');
  });
  const bytes = new TextEncoder().encode(JSON.stringify([op, normalized]));
  if (bytes.length > 20000) throw Error('oversize');
  return bytes;
}
