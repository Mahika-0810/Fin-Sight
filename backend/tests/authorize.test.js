'use strict';
process.env.NODE_ENV = 'test';
const { authorize } = require('../middleware/authorize');

const run = (user, ...roles) => {
  let result = 'called-next';
  authorize(...roles)({ user }, {}, (err) => { if (err) result = err.statusCode; });
  return result;
};

describe('authorize', () => {
  it('lets a matching role through', () => expect(run({ role: 'admin' }, 'admin')).toBe('called-next'));
  it('returns 403 for the wrong role', () => expect(run({ role: 'user' }, 'admin')).toBe(403));
  it('returns 403 when the role is missing', () => expect(run({}, 'admin')).toBe(403));
  it('returns 401 when nobody is logged in', () => expect(run(undefined, 'admin')).toBe(401));
  it('accepts any of several roles', () => expect(run({ role: 'user' }, 'admin', 'user')).toBe('called-next'));
});
