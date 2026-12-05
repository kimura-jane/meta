import { test } from 'node:test';
import assert from 'node:assert/strict';
import MetaServer from '../../party/server.ts';

const setup = (env = {}) => {
  const connections = [];
  const server = new MetaServer({env, getConnections: () => connections});
  const join = (id) => {
    const inbox = [], closures = [];
    const conn = {id, send: data => inbox.push(JSON.parse(data)), close: (...args) => closures.push(args)};
    connections.push(conn);
    server.onConnect(conn, {request: {url: 'https://staging.example.org/party/ios-beta'}});
    return {conn, inbox, closures};
  };
  const send = (conn, data) => server.onMessage(JSON.stringify(data), conn);
  return {server, join, send};
};
const environment = {IOS_STAGING_INVITE_ONLY: '1', HOST_PASSWORD: 'TEST-ONLY-host-phrase-not-live-1', ROOM_PASSWORD: 'TEST-ONLY-room-phrase-not-live-2'};

test('staging rejects connections unless both independent credentials are configured', () => {
  const {join} = setup({IOS_STAGING_INVITE_ONLY: '1'});
  const x = join('guest');
  assert.deepEqual(x.inbox, []);
  assert.equal(x.closures[0][0],1011);
});

test('staging remains private and accepts the configured invitation', () => {
  const {join,send,server} = setup(environment);
  const guest = join('guest');
  assert.equal(guest.inbox[0].authRequired, true);
  assert.ok(!guest.inbox.some(x => x.type === 'init'));
  send(guest.conn, {type: 'auth', password: environment.ROOM_PASSWORD});
  send(guest.conn, {type: 'requestInit'});
  assert.ok(guest.inbox.some(x => x.type === 'init'));
  const host = join('host');
  send(host.conn, {type: 'hostAuth', password: environment.HOST_PASSWORD});
  send(host.conn, {type: 'disableSecretMode'});
  assert.equal(server.secretMode, true);
  assert.ok(host.inbox.some(x => x.code === 'INVITE_ONLY'));
});

test('public server default behavior is unchanged outside staging', () => {
  const {join} = setup();
  const x = join('guest');
  assert.equal(x.inbox[0].authRequired, false);
  assert.ok(x.inbox.some(m => m.type === 'init'));
});
