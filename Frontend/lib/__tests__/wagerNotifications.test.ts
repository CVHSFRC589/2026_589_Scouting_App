/// <reference types="jest" />

import { deliverWagerNotification, wagerMessage, type NotificationJob } from '../../../supabase/functions/resolve-wagers/notifications';

const job: NotificationJob = {
  wager_id: 'wager', user_id: 'user', match_key: '2026cass_qm12', match_number: 12,
  regional_code: '2026cass', outcome: 'won', wager_amount: 20, payout: 60,
  claim_id: 'claim', ticket_id: null, push_token: null, accepted_at: null,
};
const makeStore = () => ({ token: jest.fn().mockResolvedValue('ExponentPushToken[test]'), update: jest.fn().mockResolvedValue(undefined), removeToken: jest.fn().mockResolvedValue(undefined) });
const response = (data: unknown) => jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data }) }) as unknown as typeof fetch;

test('win message reports credited payout without falsely describing it as net profit', () => {
  expect(wagerMessage(job).body).toBe('QM12: 60 points credited from your 20-point wager.');
});
test('loss message reports the stake already deducted', () => {
  const message = wagerMessage({ ...job, outcome: 'lost', payout: 0 });
  expect(message.title).toBe('You lost your wager');
  expect(message.body).toContain('lost your 20-point wager');
});
test('accepted tickets are persisted for later receipt checking, not sent again', async () => {
  const store = makeStore();
  const request = response({ status: 'ok', id: 'ticket' });
  await deliverWagerNotification(job, store, request);
  expect(store.update).toHaveBeenCalledWith(job, expect.objectContaining({ ticket_id: 'ticket', push_token: 'ExponentPushToken[test]' }));
  const payload = JSON.parse((request as jest.Mock).mock.calls[0][1].body);
  expect(payload.data.wagerId).toBe('wager');
  expect(payload.channelId).toBe('default');
});
test('a successful receipt completes the job without another send or token lookup', async () => {
  const store = makeStore();
  const receiptJob = { ...job, ticket_id: 'ticket' };
  const request = response({ ticket: { status: 'ok' } });
  await deliverWagerNotification(receiptJob, store, request);
  expect((request as jest.Mock).mock.calls[0][0]).toContain('getReceipts');
  expect(store.token).not.toHaveBeenCalled();
  expect(store.update).toHaveBeenCalledWith(receiptJob, expect.objectContaining({ completed_at: expect.any(String) }));
});
test('network failures leave the job pending for retry', async () => {
  const store = makeStore();
  await deliverWagerNotification(job, store, jest.fn().mockRejectedValue(new Error('Offline')));
  expect(store.update).toHaveBeenCalledWith(job, { last_error: 'Offline' });
});
test('invalid device token is removed without deleting a newly registered replacement', async () => {
  const store = makeStore();
  await deliverWagerNotification(job, store, response({ status: 'error', details: { error: 'DeviceNotRegistered' } }));
  expect(store.removeToken).toHaveBeenCalledWith('user', 'ExponentPushToken[test]');
  expect(store.update).toHaveBeenCalledWith(job, expect.objectContaining({ completed_at: expect.any(String), last_error: 'DeviceNotRegistered' }));
});
test('no registered device skips the alert without failing wager settlement', async () => {
  const store = makeStore();
  store.token.mockResolvedValue(null);
  const request = response({});
  await deliverWagerNotification(job, store, request);
  expect(request).not.toHaveBeenCalled();
  expect(store.update).toHaveBeenCalledWith(job, expect.objectContaining({ last_error: 'No registered push token', completed_at: expect.any(String) }));
});
test('missing receipts stay pending for a later scheduled invocation', async () => {
  const store = makeStore();
  await deliverWagerNotification({ ...job, ticket_id: 'ticket', accepted_at: new Date().toISOString() }, store, response({}));
  expect(store.update).not.toHaveBeenCalled();
});
