// Where each tech stack icon sits on assets/models/stack.ktx2: x, y, size.
export const atlas = [2048, 1024];
const large = ['android', 'flutter', 'javascript', 'php', 'apple'];
const small = ['java', 'kotlin', 'jetpackcompose', 'dart', 'react', 'vuejs', 'laravel', 'swift'];
export const cells = Object.fromEntries([
  ...large.map((n, i) => [n, [i % 4 * 512, (i >> 2) * 512, 512]]),
  ...small.map((n, i) => [n, [512 + i % 6 * 256, 512 + Math.floor(i / 6) * 256, 256]])
]);
