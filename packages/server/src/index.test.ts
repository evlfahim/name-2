import { describe, it, expect } from 'vitest';
import { createGameServer } from './index';

describe('server smoke test', () => {
  it('creates an http server and io instance', () => {
    const { httpServer, io } = createGameServer();
    expect(httpServer).toBeTruthy();
    expect(io).toBeTruthy();
    io.close();
    httpServer.close();
  });
});
