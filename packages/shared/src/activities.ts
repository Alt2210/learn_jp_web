export { default as ROOM_RANDOM } from './data/room-random.json';
export const ACTIVITY_TIMING = {
  arrange: 1500,
  verb: 1600,
  locker: 1800,
  drawing: 1800,
  dictation: 2000,
  dialogue: 2000,
  reading: 1500,
  catch: 1000,
  runner: 0,
};
export const RUNNER_PHYSICS = {
  gravity: 1500,
  jumpForce: -600,
  obstacleSpeed: 300,
  playerSize: 50,
  playerX: 100,
  spawn: [1.2, 0.8, 0.6],
};
export const CATCH_PHYSICS = {
  basketWidth: 100,
  basketHeight: 50,
  itemWidth: 120,
  itemHeight: 60,
  spawn: [2, 1.5, 1],
  fallBase: 100,
  fallPerLevel: 50,
};
