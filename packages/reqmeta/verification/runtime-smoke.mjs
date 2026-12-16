// Imports the built package by name, the way a consumer would.
const reqmeta = await import('reqmeta');

if (typeof reqmeta !== 'object' || reqmeta === null) {
  throw new Error('reqmeta did not load as a module namespace');
}

console.log('runtime smoke ok');
