export function buildUserInput(overrides = {}) {
  return {
    name: 'Demo User',
    email: 'demo@example.test',
    password: 'DemoPass!234',
    ...overrides,
  };
}
