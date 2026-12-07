import { FanApiStore } from './store.js';
const store = new FanApiStore();
await store.load();
console.log(JSON.stringify(await store.sync(), null, 2));
